#!/usr/bin/env python3
# -*- coding: utf-8 -*-
r"""内置模板包构建器 + 质量门（模板 2.0 的真源工具）。

输入：skills/ppts-pptx/assets/themes/<id>.tokens.json（一个方向的唯一真源）
输出：skills/ppts-pptx/assets/builtin/<id>/
        base.pptx     母版(theme 槽位写穿) + 框架原型页 + chrome 参考页
        context.json  审校版 design_context（引擎 schema 1.0）
        meta.json     面板元数据（含 industries/styles/colorBucket/tone 筛选字段）
        thumbs/       逐页/逐版式缩略图（3 张框架页 + 每个版式 1 张）
        gate-report.json
      assets/builtin/index.json

质量门（发布前必须全绿）：
  coverage   核心 family 全覆盖
  contrast   语义色两两配对达标
  theme      OOXML clrScheme 12 槽 + fontScheme ea 槽
  ids        框架槽位 object_id 在 base.pptx 中存在
  ceiling    每个版式用「上限样例」渲染 → StructuralQA 0 fatal 0 warning
  floor      每个版式用「下限样例」渲染 → 0 fatal
  framework  封面/章节/封底样例渲染 → 0 fatal 0 warning，无样例文字泄漏
  leak       交付 deck 不含模板源页样例文字

用法：
    <venv-python> scripts/build-builtin-templates.py [--only <id>[,<id>...]] [--no-thumbs]
        [--variants] [--variants-only] [--variant-keys <key>[,<key>...]] [--thumbs-only] [--check-only]

  --only <id>      只处理指定主题 id（匹配 tokens["id"]，逗号分隔可多个；不是文件名）
  --no-thumbs      跳过缩略图，只看 8 道质量门（此时发布判定只看门）
  --variants       基包构建完后再构建全部派生变体（颜色变体 × 行业变体）
  --variants-only  只构建派生变体（要求基包已存在：先 base 后 variants）
  --variant-keys   配合 --variants/--variants-only：只构建指定 key 的变体（如 calm）
  --thumbs-only    只给已存在的基包补缺失缩略图并更新 meta.layouts / gate-report，
                   不重建 base.pptx / context.json（用于新增核心版式后给旧包补图）；
                   同时只对新版式补跑 ceiling/floor
  --check-only     只读演练：质量门 + 缩略图渲染到临时目录，不写包目录、不写 index.json
                   （--only 针对基包；忽略 --variants / --variants-only）

退出码与发布判定（fail-closed）：
  - 任一质量门失败，或（非 --no-thumbs 时）缩略图失败/缺渲染工具 → 该包不写入
    index.json（gate-report.publishable=false），main 退出码为 1；
  - --no-thumbs 时只看质量门；gate-report 不记录 thumbs，仅门全绿才可发布；
  - write_index() 只收录 gate-report.ok=true 且 thumbs 未失败（publishable!=false）的包。

渲染链探测（与 compiler/build_pptx.py、skills/ppts-pptx/scripts/render_pptx.py 同一口径）：
  soffice   : PATH → macOS/Linux 固定路径 → Windows Program Files / LOCALAPPDATA%\LibreOffice\program\soffice.exe
  pdftoppm  : PATH → macOS/Linux 固定路径 → Windows WinGet Poppler 包目录 / Program Files poppler
  缩略图失败会区分到底缺 soffice 还是 pdftoppm。

顺序：先 base（--only 不带 --variants-only）后 variants（--variants 或 --variants-only）。
     python3 scripts/build-builtin-templates.py --only builtin-consulting --variants
"""
from __future__ import annotations

import argparse
import glob as _glob
import hashlib
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile
from pathlib import Path

PACKAGE_ROOT = Path(__file__).resolve().parent.parent
SKILL = PACKAGE_ROOT / "skills" / "ppts-pptx"
ASSETS = SKILL / "assets"
THEMES = ASSETS / "themes"
BUILTIN = ASSETS / "builtin"
CORE_LAYOUTS = ASSETS / "layouts" / "core"
SAMPLES = ASSETS / "layouts" / "samples.json"
sys.path.insert(0, str(SKILL))

from ppts_vi import basepainter, builder, engine, layouts as layouts_mod, pack as pack_mod, theme, variants as variants_mod  # noqa: E402

REQUIRED_FAMILIES = {"agenda", "metrics", "chart", "process", "timeline", "compare", "cards", "bullets", "image-text", "quote", "statement", "table", "team", "matrix"}
OVERLAP_KINDS = {"text_text_overlap", "text_media_overlap", "text_box_height", "out_of_bounds", "small_text"}

# 渲染链探测（与 render_pptx.py / compiler/build_pptx.py 的 probe_soffice 保持同一口径）
SOFFICE_FALLBACKS = [
    "/Applications/LibreOffice.app/Contents/MacOS/soffice",           # macOS
    "/usr/local/bin/soffice", "/usr/bin/soffice",                      # Linux
    "/opt/libreoffice/program/soffice",                                # Linux (手动安装)
]
PDFTOPPM_FALLBACKS = [
    "/opt/homebrew/bin/pdftoppm",                                      # macOS (Apple Silicon brew)
    "/usr/local/bin/pdftoppm", "/usr/bin/pdftoppm",                    # Linux / Intel brew
]


def probe_soffice() -> str | None:
    found = shutil.which("soffice")
    if found:
        return found
    for candidate in SOFFICE_FALLBACKS:
        if os.path.isfile(candidate):
            return candidate
    if platform.system() == "Windows":
        for env_key in ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"):
            base = os.environ.get(env_key)
            if not base:
                continue
            candidate = os.path.join(base, "LibreOffice", "program", "soffice.exe")
            if os.path.isfile(candidate):
                return candidate
    return None


def probe_pdftoppm() -> str | None:
    found = shutil.which("pdftoppm")
    if found:
        return found
    for candidate in PDFTOPPM_FALLBACKS:
        if os.path.isfile(candidate):
            return candidate
    if platform.system() == "Windows":
        local = os.environ.get("LOCALAPPDATA")
        winget = os.path.join(local, "Microsoft", "WinGet", "Packages") if local else None
        if winget and os.path.isdir(winget):
            for pkg in sorted(os.listdir(winget)):
                if "poppler" not in pkg.lower():
                    continue
                for root, _dirs, files in os.walk(os.path.join(winget, pkg)):
                    if "pdftoppm.exe" in files:
                        return os.path.join(root, "pdftoppm.exe")
        for env_key in ("ProgramFiles", "ProgramFiles(x86)"):
            base = os.environ.get(env_key)
            if not base:
                continue
            for rel in (("poppler", "Library", "bin", "pdftoppm.exe"), ("poppler", "bin", "pdftoppm.exe")):
                candidate = os.path.join(base, *rel)
                if os.path.isfile(candidate):
                    return candidate
    return None


def render_tools() -> dict:
    soffice, pdftoppm = probe_soffice(), probe_pdftoppm()
    missing = [name for name, value in (("soffice", soffice), ("pdftoppm", pdftoppm)) if not value]
    return {"soffice": soffice, "pdftoppm": pdftoppm, "missing_tools": missing}


def missing_tools_message(tools: dict) -> str:
    """区分到底缺哪个工具，并列出已探测位置。"""
    parts = []
    if "soffice" in tools["missing_tools"]:
        parts.append("soffice（LibreOffice；已查 PATH、/Applications/LibreOffice.app、Program Files/LibreOffice 与 %LOCALAPPDATA%\\LibreOffice\\program\\soffice.exe）")
    if "pdftoppm" in tools["missing_tools"]:
        parts.append("pdftoppm（poppler；已查 PATH 与 WinGet Poppler 包目录）")
    hints = []
    if "soffice" in tools["missing_tools"]:
        hints.append("安装 LibreOffice（mac: brew install --cask libreoffice；Windows: winget install TheDocumentFoundation.LibreOffice）")
    if "pdftoppm" in tools["missing_tools"]:
        hints.append("安装 poppler（mac: brew install poppler；Windows: winget install oschwartz10612.Poppler）")
    return "缺渲染工具：" + "、".join(parts) + "。" + "；".join(hints) + "；或加 --no-thumbs 只跑质量门"


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


# ────────────────────────────── 样例 ──────────────────────────────

def merged_samples(tokens: dict, pack_dir: Path) -> dict:
    """全局 samples.json < tokens.samples < 包内 samples.json（变体读基包 samples.json）。"""
    samples = json.loads(SAMPLES.read_text(encoding="utf-8"))
    own = tokens.get("samples") or {}
    if own.get("framework"):
        samples = {**samples, "framework": {**(samples.get("framework") or {}), **own["framework"]}}
    if own.get("layouts"):
        merged = dict(samples.get("layouts") or {})
        for lid, override in own["layouts"].items():
            merged[lid] = {**merged.get(lid, {}), **override}
        samples = {**samples, "layouts": merged}
    local_samples = pack_dir / "samples.json"
    if not local_samples.is_file() and tokens.get("variantOf"):
        local_samples = BUILTIN / tokens["variantOf"] / "samples.json"
    if local_samples.is_file():
        local = json.loads(local_samples.read_text(encoding="utf-8"))
        if local.get("framework"):
            samples = {**samples, "framework": {**(samples.get("framework") or {}), **local["framework"]}}
        if local.get("layouts"):
            merged = dict(samples.get("layouts") or {})
            for lid, override in local["layouts"].items():
                merged[lid] = override
            samples = {**samples, "layouts": merged}
    return samples


# ────────────────────────────── 构建 ──────────────────────────────

def build_pack(tokens_path: Path, *, thumbs: bool = True, tokens: dict | None = None, variant: bool = False, check_only: bool = False) -> dict:
    tokens = tokens if tokens is not None else json.loads(tokens_path.read_text(encoding="utf-8"))
    pack_id = tokens["id"]
    real_dir = BUILTIN / pack_id
    work_dir = Path(tempfile.mkdtemp(prefix="ppts-check-")) / pack_id if check_only else real_dir
    work_dir.mkdir(parents=True, exist_ok=True)
    (work_dir / "layouts").mkdir(exist_ok=True)
    if check_only and real_dir.is_dir():
        # 只读演练：把包内特色版式复制进临时目录，便于 TemplatePack 加载（不改真实包目录）
        for src in (real_dir / "layouts").glob("*.json"):
            shutil.copyfile(src, work_dir / "layouts" / src.name)
        src_assets = real_dir / "assets"
        if src_assets.is_dir():
            shutil.copytree(src_assets, work_dir / "assets", dirs_exist_ok=True)

    # 1) base.pptx
    prs = basepainter.paint_base(tokens, tokens["framework"])
    base = work_dir / "base.pptx"
    prs.save(str(base))
    index_by_name = basepainter.shape_index_by_name(prs)
    fingerprint = sha256(base)

    # 2) context.json（审校版：全部由 token 确定性派生，object_id 按名称定位）
    ctx = theme.tokens_to_context(tokens)
    grammar = dict(tokens.get("visual_grammar") or {})
    grammar["safe_area"] = dict(tokens["layout_variant"]["safe_area"])
    context = engine.normalize_context({
        **ctx,
        "source": {"kind": "template", "template_path": f"skills/ppts-pptx/assets/builtin/{pack_id}/base.pptx",
                   "template_fingerprint": fingerprint, "extractor_version": "ppts_vi/1.0", "reviewed": True},
        "visual_grammar": grammar,
        "atom_styles": theme.atom_styles_from_tokens(tokens),
        "framework_pages": basepainter.framework_pages(tokens["framework"]),
        "content_slots": basepainter.framework_slots(tokens, tokens["framework"], index_by_name),
        "fixed_bases": basepainter.chrome_base(tokens["framework"], tokens, index_by_name),
        "locks": list(tokens.get("locks") or []),
        "ppts_platform_font": bool((tokens.get("typography") or {}).get("platform_font")),
        "acceptance": {"must_coverage": [], "thresholds": {}},
    })
    context.pop("diagnostics", None)
    (work_dir / "context.json").write_text(json.dumps(context, ensure_ascii=False, indent=2), encoding="utf-8")

    # 3) meta.json
    tpl = pack_mod.TemplatePack(work_dir, core_layouts_dir=CORE_LAYOUTS, variant_of=tokens.get("variantOf"))
    meta = {
        "id": pack_id,
        "name": tokens["name"],
        "description": tokens.get("description", ""),
        "scenario": tokens.get("scenario", ""),
        "tags": list(tokens.get("tags") or []),
        "accent": tokens.get("accent", ctx["semantic_roles"]["accent"]),
        "dark_mode": bool(ctx["dark_mode"]),
        "framework_roles": tpl.framework_roles(),
        "layouts": sorted(tpl.layouts.keys()),
        "families": sorted(tpl.layouts_by_family().keys()),
        "narratives": tokens.get("narratives") or {},
        "sample_pages": 3 + len(tpl.layouts),
        "engine": engine.require_engine(),
    }
    # 显式筛选字段（旧包 meta 没有这些键时，宿主按 tags/accent/dark_mode 回落旧逻辑）
    for key in ("industries", "styles"):
        value = tokens.get(key)
        if isinstance(value, list) and value:
            meta[key] = [str(item) for item in value if str(item or "").strip()]
    if tokens.get("colorBucket"):
        meta["colorBucket"] = str(tokens["colorBucket"])
    else:
        meta["colorBucket"] = variants_mod.color_bucket(str(meta["accent"]))
    meta["tone"] = str(tokens.get("tone") or ("dark" if ctx["dark_mode"] else "light"))
    if tokens.get("variantOf"):
        meta["variantOf"] = tokens["variantOf"]
        meta["variantKind"] = tokens.get("variantKind", "color")
    (work_dir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    # 4) 质量门 + 缩略图
    samples = merged_samples(tokens, real_dir if real_dir.is_dir() else work_dir)
    report = run_gates(tpl, samples, light=variant)
    thumbs_result = None
    if thumbs:
        thumbs_dir = None
        if check_only:
            thumbs_dir = work_dir / "thumbs"  # 临时目录里渲染，不写真实包目录
        thumbs_result = render_cover_thumb(tpl, samples, out_dir=thumbs_dir) if variant else render_thumbs(tpl, samples, out_dir=thumbs_dir)
        report["thumbs"] = thumbs_result
    report["publishable"] = bool(report["ok"] and (thumbs_result is None or thumbs_result.get("ok")))
    if not check_only:
        (real_dir / "gate-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    else:
        report["check_only_dir"] = str(work_dir)
    return report


# ────────────────────────────── 质量门 ──────────────────────────────

def _sample_image(pack_dir: Path) -> Path | None:
    """给图文版式一张示例图（程序生成，CC0）。"""
    path = pack_dir / "assets" / "sample-photo.png"
    path.parent.mkdir(exist_ok=True)
    if path.is_file():
        return path
    try:
        from PIL import Image, ImageDraw

        img = Image.new("RGB", (1200, 900), (27, 64, 111))
        draw = ImageDraw.Draw(img)
        for i in range(900):
            t = i / 900
            draw.line([(0, i), (1200, i)], fill=(int(27 + t * 30), int(64 + t * 90), int(111 + t * 120)))
        draw.rounded_rectangle([150, 200, 1050, 700], radius=40, outline=(255, 255, 255), width=6)
        draw.text((520, 430), "SAMPLE", fill=(255, 255, 255))
        img.save(path)
        (pack_dir / "assets" / "provenance.json").write_text(json.dumps({
            "sample-photo.png": {"provider": "generated", "creator": "dsh-super-ppts build script", "license": "CC0", "source": "programmatic gradient"}
        }, ensure_ascii=False, indent=2), encoding="utf-8")
        return path
    except Exception:
        return None


def _floor(sample: dict, schema: dict | None = None) -> dict:
    """下限样例：数组取到 schema 的 min 项（不是 1 项）、可选字段剔除。"""
    def walk(v, spec):
        if isinstance(v, dict) and isinstance(spec, dict):
            fields = spec.get("fields") if spec.get("type") == "object" else spec
            if not isinstance(fields, dict):
                fields = {}
            return {k: walk(x, fields.get(k, {})) for k, x in v.items() if not (fields.get(k) or {}).get("optional")}
        if isinstance(v, list):
            if isinstance(spec, dict) and spec.get("optional"):
                return []
            n = int(spec.get("min", 1)) if isinstance(spec, dict) else 1
            item_spec = spec.get("item") if isinstance(spec, dict) else None
            return [walk(x, item_spec) for x in v[: max(1, n)]] if v else []
        return v
    return walk(sample, schema or {})


def _issues_of(report: dict) -> list[dict]:
    s = report.get("structural") or {}
    return list(s.get("fatal") or []) + list(s.get("warnings") or [])


def _json_escaped(path: object) -> str:
    """把文件路径转成可安全嵌进 JSON 文本的形式（Windows 反斜杠转义）。"""
    return json.dumps(str(path))[1:-1]


def _gate_layout(tpl: pack_mod.TemplatePack, lid: str, layout: dict, samples: dict, tmp: Path, sample_image: Path | None) -> tuple[str, str, list[dict]]:
    """单个版式的 ceiling/floor 门（build_deck 写临时 pptx + StructuralQA，不依赖 soffice）。"""
    ceiling, floor, failures = "SKIP", "SKIP", []
    sample = dict((samples.get("layouts") or {}).get(lid) or {})
    if "__SAMPLE_IMAGE__" in json.dumps(sample, ensure_ascii=False):
        if sample_image is None:
            return ceiling, floor, failures
        sample = json.loads(json.dumps(sample, ensure_ascii=False).replace("__SAMPLE_IMAGE__", _json_escaped(sample_image)))
    page = {"page_role": "content", "page_goal": layout["family"], "layout": lid, "slots": sample}
    try:
        rep = builder.build_deck({"pages": [page]}, tpl, tmp / f"{lid}.ceiling.pptx")
        bad = [i for i in _issues_of(rep) if i.get("kind") in OVERLAP_KINDS or i.get("severity") == "fatal"]
        ceiling = "PASS" if rep["status"] == "PASS" and not bad else "FAIL"
        if ceiling == "FAIL":
            failures.append({"layout": lid, "gate": "ceiling", "issues": _issues_of(rep)[:6], "budget": rep.get("budget_issues", [])[:6]})
    except Exception as exc:
        ceiling = "ERROR"
        failures.append({"layout": lid, "gate": "ceiling", "error": f"{type(exc).__name__}: {exc}"})
    try:
        floor_slots = _floor(sample, layouts_mod.effective_slots(layout, layouts_mod.header_of(tpl.context)))
        rep = builder.build_deck({"pages": [{**page, "slots": floor_slots}]}, tpl, tmp / f"{lid}.floor.pptx")
        floor = "PASS" if rep["status"] in ("PASS", "PASS_WITH_WARNINGS") else "FAIL"
        if floor == "FAIL":
            failures.append({"layout": lid, "gate": "floor", "issues": _issues_of(rep)[:6], "budget": rep.get("budget_issues", [])[:6]})
    except Exception as exc:
        floor = "ERROR"
        failures.append({"layout": lid, "gate": "floor", "error": f"{type(exc).__name__}: {exc}"})
    return ceiling, floor, failures


def run_gates(tpl: pack_mod.TemplatePack, samples: dict, *, light: bool = False) -> dict:
    """8 道门（light=True 用于变体：几何与基包完全相同，跳过 ceiling/floor 与 coverage，只查本变体改动的主题/对比度/框架页）。"""
    gates: dict[str, object] = {}
    ctx = tpl.context
    roles = ctx["semantic_roles"]
    bg = roles["background"]

    # coverage
    families = set(tpl.layouts_by_family().keys())
    gates["coverage"] = {"ok": REQUIRED_FAMILIES <= families, "missing": sorted(REQUIRED_FAMILIES - families), "families": sorted(families)} if not light else {"ok": True, "inherited": "base pack"}

    # contrast
    pairs = {"ink/bg": (roles["ink"], bg), "muted/bg": (roles["muted"], bg), "on_primary/accent": (ctx["colors"].get("on-primary", "#FFFFFF"), roles["accent"]), "accent-text/surface": (roles.get("accent-text", roles["accent"]), roles["surface"])}
    for key in ("success", "warning", "danger"):
        if roles.get(key):
            pairs[f"{key}/bg"] = (roles[key], bg)
    raw = {k: theme.contrast_ratio(a, b) for k, (a, b) in pairs.items()}
    # 用未取整的原值判定（防止 4.4999 被 round 成 4.5 蒙混过关）
    contrasts = {k: round(v, 3) for k, v in raw.items()}
    gates["contrast"] = {"ok": all(v >= 4.5 for v in raw.values()), "ratios": contrasts, "min": 4.5}

    # theme slots
    gates["theme"] = check_theme(tpl.base_pptx)

    # ids
    names = set()
    prs = engine.open_presentation(tpl.base_pptx)
    for slide in prs.slides:
        for shape in slide.shapes:
            names.add(shape.name)
    missing_ids = [s["target"]["object_id"] for s in ctx.get("content_slots", []) if s.get("target", {}).get("object_id") not in names]
    index_drift = []
    ref_by_role = {p["role"]: int(p["reference_slide"]) for p in ctx.get("framework_pages", [])}
    for s in ctx.get("content_slots", []):
        idx = s.get("target", {}).get("shape_index")
        if idx is None:
            index_drift.append(f"{s['id']}@{s['page_role']}: no shape_index")
            continue
        slide = prs.slides[ref_by_role[s["page_role"]] - 1]
        actual = slide.shapes[idx].name if idx < len(slide.shapes) else None
        if actual != s["target"]["object_id"]:
            index_drift.append(f"{s['id']}@{s['page_role']}: index {idx} → {actual}")
    chrome = ctx.get("fixed_bases", {}).get("chrome", {})
    missing_chrome = [n for n in chrome.get("fixed_objects", []) if n not in names]
    gates["ids"] = {"ok": not missing_ids and not missing_chrome and not index_drift, "missing_slots": missing_ids, "missing_chrome": missing_chrome, "index_drift": index_drift}

    # ceiling / floor / framework / leak（在临时目录渲染）
    tmp = Path(tempfile.mkdtemp(prefix="ppts-gate-"))
    ceiling, floor, failures = {}, {}, []
    sample_image = _sample_image(tpl.directory) if not light else None
    for lid, layout in ([] if light else sorted(tpl.layouts.items())):
        ceiling[lid], floor[lid], fails = _gate_layout(tpl, lid, layout, samples, tmp, sample_image)
        failures.extend(fails)
    if light:
        gates["ceiling"] = {"ok": True, "skipped": "variant 复用基包版式几何"}
        gates["floor"] = {"ok": True, "skipped": "variant 复用基包版式几何"}
    else:
        gates["ceiling"] = {"ok": all(v in ("PASS", "SKIP") for v in ceiling.values()), "results": ceiling}
        gates["floor"] = {"ok": all(v in ("PASS", "SKIP", "NEEDS_REVISION") for v in floor.values()), "results": floor}

    fw = samples.get("framework") or {}
    pages = [{"page_role": role, "slots": fw.get(role, {})} for role in ("cover", "section", "closing")]
    try:
        rep = builder.build_deck({"pages": pages}, tpl, tmp / "framework.pptx")
        gates["framework"] = {"ok": rep["status"] == "PASS", "status": rep["status"], "issues": _issues_of(rep)}
    except Exception as exc:
        gates["framework"] = {"ok": False, "error": f"{type(exc).__name__}: {exc}"}

    # leak：用封面样例交付后，base.pptx 里的样例文字（KICKER/TITLE/SUBTITLE/META/00/‹#›）不得残留
    leaked = []
    out = tmp / "framework.pptx"
    if out.is_file():
        delivered = engine.open_presentation(out)
        texts = [sh.text.strip() for sl in delivered.slides for sh in sl.shapes if getattr(sh, "has_text_frame", False) and sh.text.strip()]
        for marker in ("KICKER", "SUBTITLE", "META"):
            if any(marker in t for t in texts):
                leaked.append(marker)
    gates["leak"] = {"ok": not leaked, "leaked": leaked}

    gates["ok"] = all(bool(g.get("ok")) for g in gates.values() if isinstance(g, dict))
    shutil.rmtree(tmp, ignore_errors=True)
    return {"pack": tpl.id, "ok": gates["ok"], "gates": gates, "failures": failures}


def check_theme(base: Path) -> dict:
    try:
        with zipfile.ZipFile(base) as zf:
            names = [n for n in zf.namelist() if n.startswith("ppt/theme/theme")]
            xml = zf.read(names[0]).decode("utf-8")
        scheme = re.search(r"<a:clrScheme.*?</a:clrScheme>", xml, re.S)
        body = scheme.group(0) if scheme else ""
        slots = re.findall(r"<a:(dk1|lt1|dk2|lt2|accent[1-6]|hlink|folHlink)>.*?<a:srgbClr val=\"([0-9A-F]{6})\"", body, re.S)
        ea = "<a:ea typeface=" in xml
        return {"ok": len(slots) == 12 and ea, "slots": len(slots), "ea_font": ea}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


# ────────────────────────────── 缩略图 ──────────────────────────────

def _run_with_retry(cmd: list[str], expect: str | None, *, glob_hint: str | None = None, attempts: int = 3) -> None:
    """LibreOffice/pdftoppm 偶发瞬态失败（并发/缓存竞态）：最多重试 attempts 次。"""
    last = ""
    for _ in range(attempts):
        res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, check=False, timeout=300)
        ok = res.returncode == 0
        if ok and expect is not None:
            ok = os.path.isfile(expect) and os.path.getsize(expect) > 0
        if ok and glob_hint is not None:
            ok = len(_glob.glob(str(Path(cmd[-1]).parent / glob_hint))) > 0
        if ok:
            return
        last = (res.stdout or "").strip()[-300:]
        time.sleep(0.6)
    raise RuntimeError(f"render failed after {attempts} attempts: {cmd[0]} :: {last}")


def _render_pages(tpl: pack_mod.TemplatePack, pages: list[dict], labels: list[str], out_dir: Path) -> dict:
    """把 pages 渲染为一套缩略图并写入 out_dir/<label>.jpg；返回 {ok,count,labels,missing_tools,error}。"""
    if not labels:
        return {"ok": True, "count": 0, "labels": []}
    tools = render_tools()
    if tools["missing_tools"]:
        return {"ok": False, "error": missing_tools_message(tools), "missing_tools": tools["missing_tools"], "labels": labels}
    soffice, pdftoppm = tools["soffice"], tools["pdftoppm"]
    tmp = Path(tempfile.mkdtemp(prefix="ppts-thumbs-"))
    try:
        builder.build_deck({"pages": pages}, tpl, tmp / "all.pptx", strict=False)
        _run_with_retry([soffice, "--headless", "--convert-to", "pdf", "--outdir", str(tmp), str(tmp / "all.pptx")], str(tmp / "all.pdf"))
        _run_with_retry([pdftoppm, "-jpeg", "-scale-to", "640", str(tmp / "all.pdf"), str(tmp / "pg")], None, glob_hint="pg-*.jpg")
        produced = sorted(tmp.glob("pg-*.jpg"), key=lambda p: int(p.stem.split("-")[-1]))
        if len(produced) < len(labels):
            return {"ok": False, "error": f"渲染输出不足：期望 {len(labels)} 页，实际 {len(produced)} 页", "labels": labels}
        out_dir.mkdir(parents=True, exist_ok=True)
        for label, img in zip(labels, produced):
            shutil.copyfile(img, out_dir / f"{label}.jpg")
        return {"ok": True, "count": len(labels), "labels": labels}
    except Exception as exc:
        return {"ok": False, "error": f"{type(exc).__name__}: {exc}", "labels": labels}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def _pages_and_labels(tpl: pack_mod.TemplatePack, samples: dict, only_labels: set[str] | None = None) -> tuple[list[dict], list[str]]:
    fw = samples.get("framework") or {}
    sample_image = _sample_image(tpl.directory)
    pages: list[dict] = []
    labels: list[str] = []
    for role in ("cover", "section", "closing"):
        label = f"framework-{role}"
        if only_labels is not None and label not in only_labels:
            continue
        pages.append({"page_role": role, "slots": fw.get(role, {})})
        labels.append(label)
    for lid, layout in sorted(tpl.layouts.items()):
        if only_labels is not None and lid not in only_labels:
            continue
        sample = dict((samples.get("layouts") or {}).get(lid) or {})
        if "__SAMPLE_IMAGE__" in json.dumps(sample, ensure_ascii=False) and sample_image is not None:
            sample = json.loads(json.dumps(sample, ensure_ascii=False).replace("__SAMPLE_IMAGE__", _json_escaped(sample_image)))
        if not sample:
            continue
        pages.append({"page_role": "content", "page_goal": layout["family"], "layout": lid, "slots": sample})
        labels.append(lid)
    return pages, labels


def all_thumb_labels(tpl: pack_mod.TemplatePack, samples: dict) -> list[str]:
    return _pages_and_labels(tpl, samples)[1]


def render_thumbs(tpl: pack_mod.TemplatePack, samples: dict, *, out_dir: Path | None = None, only_labels: set[str] | None = None) -> dict:
    """基包全量缩略图（3 框架 + 每个版式）；only_labels 时只渲染指定标签且不清理旧图。"""
    thumbs_dir = out_dir or (tpl.directory / "thumbs")
    if only_labels is None and out_dir is None:
        thumbs_dir.mkdir(exist_ok=True)
        for old in thumbs_dir.glob("*.jpg"):
            old.unlink()
    pages, labels = _pages_and_labels(tpl, samples, only_labels)
    result = _render_pages(tpl, pages, labels, thumbs_dir)
    if result.get("ok") and only_labels is None:
        result["count"] = len(labels)
    return result


def render_cover_thumb(tpl: pack_mod.TemplatePack, samples: dict, *, out_dir: Path | None = None) -> dict:
    """变体只需封面缩略图（版式缩略图与基包一致；宿主路由对缺失文件回退基包）。"""
    thumbs_dir = out_dir or (tpl.directory / "thumbs")
    cover = (samples.get("framework") or {}).get("cover") or {}
    result = _render_pages(tpl, [{"page_role": "cover", "slots": cover}], ["framework-cover"], thumbs_dir)
    if result.get("ok"):
        result["count"] = 1
    return result


# ────────────────────────────── 只补缺失缩略图（旧包加新版式） ──────────────────────────────

def append_missing_thumbs(tokens_path: Path, *, thumbs: bool = True) -> dict:
    """给已存在的基包补缺失缩略图 + 更新 meta.layouts/gate-report；不重建 base.pptx/context.json。

    新增核心版式后：旧包只需渲染新 layout 的缩略图（framework 与旧版式图保留原样），
    并对 gate-report 里缺席的版式补跑 ceiling/floor 门。
    """
    tokens = json.loads(tokens_path.read_text(encoding="utf-8"))
    pack_id = tokens["id"]
    out_dir = BUILTIN / pack_id
    if not (out_dir / "base.pptx").is_file() or not (out_dir / "context.json").is_file():
        return {"pack": pack_id, "ok": False, "error": f"{pack_id} 尚无 base.pptx/context.json，无法 --thumbs-only（先正常构建基包）", "gates": {}, "failures": [], "thumbs": {"ok": False, "error": "pack missing"}}
    tpl = pack_mod.TemplatePack(out_dir, core_layouts_dir=CORE_LAYOUTS)
    samples = merged_samples(tokens, out_dir)
    thumbs_dir = out_dir / "thumbs"
    thumbs_dir.mkdir(exist_ok=True)
    labels = all_thumb_labels(tpl, samples)
    missing_labels = {label for label in labels if not (thumbs_dir / f"{label}.jpg").is_file()}
    thumbs_result = None
    if thumbs:
        if missing_labels:
            pages, filtered = _pages_and_labels(tpl, samples, missing_labels)
            thumbs_result = render_thumbs(tpl, samples, only_labels=missing_labels)
        else:
            thumbs_result = {"ok": True, "count": 0, "labels": [], "note": "无缺失缩略图"}
        present = sum(1 for label in labels if (thumbs_dir / f"{label}.jpg").is_file())
        if thumbs_result.get("ok"):
            thumbs_result = {**thumbs_result, "ok": present >= len(labels), "count": present, "missing": sorted(label for label in labels if not (thumbs_dir / f"{label}.jpg").is_file())}
            if not thumbs_result["ok"]:
                thumbs_result["error"] = f"缩略图仍缺 {len(thumbs_result['missing'])} 张（见 missing）"
    # 更新 meta（只改布局快照字段，保留名称/主题等其余元数据）
    meta_path = out_dir / "meta.json"
    meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.is_file() else {"id": pack_id}
    meta["layouts"] = sorted(tpl.layouts.keys())
    meta["families"] = sorted(tpl.layouts_by_family().keys())
    meta["sample_pages"] = 3 + len(tpl.layouts)
    meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    # 已有变体只更新布局快照字段（缩略图沿用基包回退、封面已存在；不重建 base.pptx/context）
    synced_variants = 0
    for entry in sorted(os.listdir(BUILTIN)):
        if not entry.startswith(pack_id + "-") or entry == pack_id:
            continue
        vmeta_path = BUILTIN / entry / "meta.json"
        if not vmeta_path.is_file():
            continue
        try:
            vmeta = json.loads(vmeta_path.read_text(encoding="utf-8"))
        except Exception:
            continue
        if vmeta.get("variantOf") != pack_id:
            continue
        if vmeta.get("layouts") != meta["layouts"] or vmeta.get("families") != meta["families"] or vmeta.get("sample_pages") != meta["sample_pages"]:
            vmeta["layouts"] = list(meta["layouts"])
            vmeta["families"] = list(meta["families"])
            vmeta["sample_pages"] = meta["sample_pages"]
            vmeta_path.write_text(json.dumps(vmeta, ensure_ascii=False, indent=2), encoding="utf-8")
            synced_variants += 1
    # 更新 gate-report：只对新版式补 ceiling/floor
    report_path = out_dir / "gate-report.json"
    report = json.loads(report_path.read_text(encoding="utf-8")) if report_path.is_file() else run_gates(tpl, samples)
    gates = report.get("gates") or {}
    ceiling = dict((gates.get("ceiling") or {}).get("results") or {})
    floor = dict((gates.get("floor") or {}).get("results") or {})
    new_ids = [lid for lid in sorted(tpl.layouts) if lid not in ceiling and lid not in floor]
    failures = list(report.get("failures") or [])
    if new_ids:
        tmp = Path(tempfile.mkdtemp(prefix="ppts-gate-"))
        sample_image = _sample_image(out_dir)
        for lid in new_ids:
            layout = tpl.layouts[lid]
            c, f, fails = _gate_layout(tpl, lid, layout, samples, tmp, sample_image)
            ceiling[lid], floor[lid] = c, f
            failures.extend(fails)
        shutil.rmtree(tmp, ignore_errors=True)
    gates["ceiling"] = {"ok": all(v in ("PASS", "SKIP") for v in ceiling.values()), "results": dict(sorted(ceiling.items()))}
    gates["floor"] = {"ok": all(v in ("PASS", "SKIP", "NEEDS_REVISION") for v in floor.values()), "results": dict(sorted(floor.items()))}
    gates["ok"] = all(bool(g.get("ok")) for g in gates.values() if isinstance(g, dict))
    report["ok"] = gates["ok"]
    report["gates"] = gates
    report["failures"] = failures
    if thumbs_result is not None:
        report["thumbs"] = thumbs_result
    report["publishable"] = bool(report["ok"] and (report.get("thumbs") is None or report["thumbs"].get("ok")))
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    if synced_variants:
        report["variantsSynced"] = synced_variants
    return report


# ────────────────────────────── 入口 ──────────────────────────────

def write_index(verbose: bool = True) -> None:
    """只收录可发布包：gate-report.ok=true 且（无 thumbs 字段 或 thumbs.ok=true）且 publishable!=false。"""
    packs, skipped = [], []
    for entry in sorted(os.listdir(BUILTIN)):
        meta = BUILTIN / entry / "meta.json"
        if not meta.is_file():
            continue
        report_path = BUILTIN / entry / "gate-report.json"
        try:
            report = json.loads(report_path.read_text(encoding="utf-8")) if report_path.is_file() else None
        except Exception:
            report = None
        publishable = bool(report and report.get("ok") is True and report.get("publishable", True) is not False
                           and (report.get("thumbs") is None or bool(report["thumbs"].get("ok"))))
        if not publishable:
            skipped.append(entry)
            continue
        packs.append(json.loads(meta.read_text(encoding="utf-8")))
    (BUILTIN / "index.json").write_text(json.dumps({"schema": "ppts-builtin/2.0", "packs": packs}, ensure_ascii=False, indent=2), encoding="utf-8")
    if verbose and skipped:
        print(f"[builtin] index 跳过 {len(skipped)} 个不可发布包：{', '.join(skipped[:12])}" + (" …" if len(skipped) > 12 else ""))


def _format_gates(gates: dict) -> str:
    return " ".join(f"{k}={'ok' if v.get('ok') else 'FAIL'}" for k, v in gates.items() if isinstance(v, dict))


def main() -> int:
    parser = argparse.ArgumentParser(description="内置模板包构建器 + 质量门（fail-closed）")
    parser.add_argument("--only", help="只处理指定主题 id（如 builtin-exec-review；逗号分隔可多个；按 tokens.id 匹配，不是文件名）")
    parser.add_argument("--no-thumbs", action="store_true", help="跳过缩略图，只看 8 道质量门")
    parser.add_argument("--variants", action="store_true", help="基包构建后再构建全部派生变体（先 base 后 variants）")
    parser.add_argument("--variants-only", action="store_true", help="只构建派生变体（基包须已存在）")
    parser.add_argument("--variant-keys", help="只构建指定 key 的变体（逗号分隔，如 calm；配合 --variants/--variants-only 定向补变体）")
    parser.add_argument("--thumbs-only", action="store_true", help="只给已存在的基包补缺失缩略图并更新 meta.layouts/gate-report（不重建 base.pptx）")
    parser.add_argument("--check-only", action="store_true", help="只读演练：质量门 + 缩略图到临时目录，不写包目录与 index（仅基包）")
    args = parser.parse_args()
    BUILTIN.mkdir(parents=True, exist_ok=True)
    targets = sorted(THEMES.glob("*.tokens.json"))
    if args.only:
        wanted = {part.strip() for part in args.only.split(",") if part.strip()}
        targets = [p for p in targets if json.loads(p.read_text(encoding="utf-8"))["id"] in wanted]
        if not targets:
            available = ", ".join(json.loads(p.read_text(encoding="utf-8"))["id"] for p in sorted(THEMES.glob("*.tokens.json")))
            print(f"[builtin] ERROR: --only 未匹配任何主题 id：{args.only}（可用：{available}）")
            return 1
    overall = True

    if args.thumbs_only:
        for tokens_path in targets:
            report = append_missing_thumbs(tokens_path, thumbs=not args.no_thumbs)
            ok = bool(report.get("ok")) and (args.no_thumbs or bool((report.get("thumbs") or {}).get("ok")))
            overall = overall and ok
            print(f"[thumbs-only] {report['pack']}: {'PASS' if ok else 'FAIL'} | {_format_gates(report.get('gates') or {})} | thumbs={report.get('thumbs')}")
            for f in (report.get("failures") or [])[:6]:
                print("   -", json.dumps(f, ensure_ascii=False)[:400])
        write_index()
        print(f"[builtin] index → {BUILTIN / 'index.json'}")
        return 0 if overall else 1

    if args.check_only:
        for tokens_path in targets:
            report = build_pack(tokens_path, thumbs=not args.no_thumbs, check_only=True)
            ok = bool(report.get("ok")) and (args.no_thumbs or bool((report.get("thumbs") or {}).get("ok")))
            overall = overall and ok
            print(f"[check-only] {report['pack']}: {'PASS' if ok else 'FAIL'} | {_format_gates(report['gates'])}")
            if report.get("thumbs") is not None:
                print("   thumbs:", json.dumps(report["thumbs"], ensure_ascii=False)[:400])
            for f in report["failures"][:8]:
                print("   -", json.dumps(f, ensure_ascii=False)[:400])
            print(f"   临时产物（未写入包目录）：{report.get('check_only_dir')}")
        if args.variants or args.variants_only:
            print("[check-only] 仅验证基包：--variants/--variants-only 在 --check-only 下被忽略")
        print("[builtin] check-only：未写 index.json")
        return 0 if overall else 1

    if not args.variants_only:
        for tokens_path in targets:
            report = build_pack(tokens_path, thumbs=not args.no_thumbs)
            ok = bool(report.get("ok")) and (args.no_thumbs or bool((report.get("thumbs") or {}).get("ok")))
            overall = overall and ok
            print(f"[builtin] {report['pack']}: {'PASS' if ok else 'FAIL'} | {_format_gates(report['gates'])}" + ("" if args.no_thumbs else f" | thumbs={report.get('thumbs')}"))
            for f in report["failures"]:
                print("   -", json.dumps(f, ensure_ascii=False)[:400])
    if args.variants or args.variants_only:
        wanted_keys = {part.strip() for part in (args.variant_keys or "").split(",") if part.strip()}
        for tokens_path in targets:
            base = json.loads(tokens_path.read_text(encoding="utf-8"))
            vlist = variants_mod.all_variants(base)
            if wanted_keys:
                vlist = [vt for vt in vlist if vt.get("variantSuffix") in wanted_keys]
            ok_count, failed = 0, []
            for vt in vlist:
                rep = build_pack(tokens_path, thumbs=not args.no_thumbs, tokens=vt, variant=True)
                ok = bool(rep.get("ok")) and (args.no_thumbs or bool((rep.get("thumbs") or {}).get("ok")))
                if ok:
                    ok_count += 1
                else:
                    failed.append({"variant": vt["id"], "gates": {k: v.get("ok") for k, v in rep["gates"].items() if isinstance(v, dict)}, "failures": rep["failures"][:2], "thumbs": rep.get("thumbs")})
            overall = overall and not failed
            print(f"[variants] {base['id']}: {ok_count}/{len(vlist)} PASS" + ("" if not failed else " | FAIL " + json.dumps(failed, ensure_ascii=False)[:900]))
    write_index()
    print(f"[builtin] index → {BUILTIN / 'index.json'}")
    return 0 if overall else 1


if __name__ == "__main__":
    raise SystemExit(main())
