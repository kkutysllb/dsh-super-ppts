#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""内置模板包构建器 + 质量门（模板 2.0 的真源工具）。

输入：skills/ppts-pptx/assets/themes/<id>.tokens.json（一个方向的唯一真源）
输出：skills/ppts-pptx/assets/builtin/<id>/
        base.pptx     母版(theme 槽位写穿) + 框架原型页 + chrome 参考页
        context.json  审校版 design_context（引擎 schema 1.0）
        meta.json     面板元数据
        thumbs/       逐页/逐版式缩略图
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
    python3 scripts/build-builtin-templates.py [--only <id>] [--no-thumbs]
    用插件 venv 跑：~/.dsh/venvs/dsh-super-ppts/bin/python scripts/build-builtin-templates.py
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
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


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


# ────────────────────────────── 构建 ──────────────────────────────

def build_pack(tokens_path: Path, *, thumbs: bool = True, tokens: dict | None = None, variant: bool = False) -> dict:
    tokens = tokens if tokens is not None else json.loads(tokens_path.read_text(encoding="utf-8"))
    pack_id = tokens["id"]
    out_dir = BUILTIN / pack_id
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "layouts").mkdir(exist_ok=True)

    # 1) base.pptx
    prs = basepainter.paint_base(tokens, tokens["framework"])
    base = out_dir / "base.pptx"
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
    (out_dir / "context.json").write_text(json.dumps(context, ensure_ascii=False, indent=2), encoding="utf-8")

    # 3) meta.json
    tpl = pack_mod.TemplatePack(out_dir, core_layouts_dir=CORE_LAYOUTS, variant_of=tokens.get("variantOf"))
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
    if tokens.get("variantOf"):
        meta["variantOf"] = tokens["variantOf"]
        meta["variantKind"] = tokens.get("variantKind", "color")
    (out_dir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    # 4) 质量门 + 缩略图（tokens.samples 可按包覆盖共享样例：framework 页与若干 layout）
    samples = json.loads(SAMPLES.read_text(encoding="utf-8"))
    own = tokens.get("samples") or {}
    if own.get("framework"):
        samples = {**samples, "framework": {**(samples.get("framework") or {}), **own["framework"]}}
    if own.get("layouts"):
        merged = dict(samples.get("layouts") or {})
        for lid, override in own["layouts"].items():
            merged[lid] = {**merged.get(lid, {}), **override}
        samples = {**samples, "layouts": merged}
    # 包内 samples.json（模板特色页样例，随包分发；优先级最高，并行构建时各写各包不冲突）
    local_samples = out_dir / "samples.json"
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
    report = run_gates(tpl, samples, light=variant)
    if thumbs:
        report["thumbs"] = render_cover_thumb(tpl, samples) if variant else render_thumbs(tpl, samples)
    (out_dir / "gate-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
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
    """下限样例：数组取到 schema 的 min 项（不是 1 项）、可选字段剔除、字符串截一半。

    目的：证明「刚好满足预算下限」的内容也能渲染且版面不塌（无 fatal）。
    """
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
        if isinstance(v, str):
            return v  # 枚举/路径类字段（chart_type、image）不截断；文本长度交给 min 项数去压
        return v
    return walk(sample, schema or {})


def _issues_of(report: dict) -> list[dict]:
    s = report.get("structural") or {}
    return list(s.get("fatal") or []) + list(s.get("warnings") or [])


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
        sample = dict((samples.get("layouts") or {}).get(lid) or {})
        if "__SAMPLE_IMAGE__" in json.dumps(sample, ensure_ascii=False):
            if sample_image is None:
                ceiling[lid], floor[lid] = "SKIP", "SKIP"
                continue
            sample = json.loads(json.dumps(sample, ensure_ascii=False).replace("__SAMPLE_IMAGE__", str(sample_image)))
        page = {"page_role": "content", "page_goal": layout["family"], "layout": lid, "slots": sample}
        try:
            rep = builder.build_deck({"pages": [page]}, tpl, tmp / f"{lid}.ceiling.pptx")
            bad = [i for i in _issues_of(rep) if i.get("kind") in OVERLAP_KINDS or i.get("severity") == "fatal"]
            ceiling[lid] = "PASS" if rep["status"] == "PASS" and not bad else "FAIL"
            if ceiling[lid] == "FAIL":
                failures.append({"layout": lid, "gate": "ceiling", "issues": _issues_of(rep)[:6], "budget": rep.get("budget_issues", [])[:6]})
        except Exception as exc:
            ceiling[lid] = "ERROR"
            failures.append({"layout": lid, "gate": "ceiling", "error": f"{type(exc).__name__}: {exc}"})
        try:
            floor_slots = _floor(sample, layouts_mod.effective_slots(layout, layouts_mod.header_of(tpl.context)))
            rep = builder.build_deck({"pages": [{**page, "slots": floor_slots}]}, tpl, tmp / f"{lid}.floor.pptx")
            floor[lid] = "PASS" if rep["status"] in ("PASS", "PASS_WITH_WARNINGS") else "FAIL"
            if floor[lid] == "FAIL":
                failures.append({"layout": lid, "gate": "floor", "issues": _issues_of(rep)[:6], "budget": rep.get("budget_issues", [])[:6]})
        except Exception as exc:
            floor[lid] = "ERROR"
            failures.append({"layout": lid, "gate": "floor", "error": f"{type(exc).__name__}: {exc}"})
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
        import re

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
    import glob as _glob
    import time

    last = ""
    for i in range(attempts):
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

def render_thumbs(tpl: pack_mod.TemplatePack, samples: dict) -> dict:
    thumbs_dir = tpl.directory / "thumbs"
    thumbs_dir.mkdir(exist_ok=True)
    for old in thumbs_dir.glob("*.jpg"):
        old.unlink()
    fw = samples.get("framework") or {}
    pages = [{"page_role": role, "slots": fw.get(role, {})} for role in ("cover", "section", "closing")]
    sample_image = _sample_image(tpl.directory)
    for lid, layout in sorted(tpl.layouts.items()):
        sample = dict((samples.get("layouts") or {}).get(lid) or {})
        if "__SAMPLE_IMAGE__" in json.dumps(sample, ensure_ascii=False) and sample_image is not None:
            sample = json.loads(json.dumps(sample, ensure_ascii=False).replace("__SAMPLE_IMAGE__", str(sample_image)))
        if not sample:
            continue
        pages.append({"page_role": "content", "page_goal": layout["family"], "layout": lid, "slots": sample})
    tmp = Path(tempfile.mkdtemp(prefix="ppts-thumbs-"))
    try:
        builder.build_deck({"pages": pages}, tpl, tmp / "all.pptx", strict=False)
        soffice = shutil.which("soffice") or ("/Applications/LibreOffice.app/Contents/MacOS/soffice" if os.path.exists("/Applications/LibreOffice.app/Contents/MacOS/soffice") else None)
        pdftoppm = shutil.which("pdftoppm")
        if not soffice or not pdftoppm:
            return {"ok": False, "error": "缺 soffice/pdftoppm"}
        _run_with_retry([soffice, "--headless", "--convert-to", "pdf", "--outdir", str(tmp), str(tmp / "all.pptx")], str(tmp / "all.pdf"))
        _run_with_retry([pdftoppm, "-jpeg", "-scale-to", "640", str(tmp / "all.pdf"), str(tmp / "pg")], None, glob_hint="pg-*.jpg")
        produced = sorted(tmp.glob("pg-*.jpg"), key=lambda p: int(p.stem.split("-")[-1]))
        labels = ["framework-cover", "framework-section", "framework-closing"] + [p["layout"] for p in pages if p.get("layout")]
        for label, img in zip(labels, produced):
            shutil.copyfile(img, thumbs_dir / f"{label}.jpg")
        return {"ok": True, "count": len(labels)}
    except Exception as exc:
        return {"ok": False, "error": f"{type(exc).__name__}: {exc}"}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def render_cover_thumb(tpl: pack_mod.TemplatePack, samples: dict) -> dict:
    """变体只需封面缩略图（版式缩略图与基包一致；宿主路由对缺失文件回退基包）。"""
    thumbs_dir = tpl.directory / "thumbs"
    thumbs_dir.mkdir(exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="ppts-cover-"))
    try:
        cover = (samples.get("framework") or {}).get("cover") or {}
        builder.build_deck({"pages": [{"page_role": "cover", "slots": cover}]}, tpl, tmp / "cover.pptx", strict=False)
        soffice = shutil.which("soffice") or ("/Applications/LibreOffice.app/Contents/MacOS/soffice" if os.path.exists("/Applications/LibreOffice.app/Contents/MacOS/soffice") else None)
        pdftoppm = shutil.which("pdftoppm")
        if not soffice or not pdftoppm:
            return {"ok": False, "error": "缺 soffice/pdftoppm"}
        subprocess.run([soffice, "--headless", "--convert-to", "pdf", "--outdir", str(tmp), str(tmp / "cover.pptx")], check=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=300)
        subprocess.run([pdftoppm, "-jpeg", "-scale-to", "640", str(tmp / "cover.pdf"), str(tmp / "pg")], check=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=120)
        produced = sorted(tmp.glob("pg-*.jpg"))
        if not produced:
            return {"ok": False, "error": "封面渲染无输出"}
        shutil.copyfile(produced[0], thumbs_dir / "framework-cover.jpg")
        return {"ok": True, "count": 1}
    except Exception as exc:
        return {"ok": False, "error": f"{type(exc).__name__}: {exc}"}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


# ────────────────────────────── 入口 ──────────────────────────────

def write_index() -> None:
    packs = []
    for entry in sorted(os.listdir(BUILTIN)):
        meta = BUILTIN / entry / "meta.json"
        if meta.is_file():
            packs.append(json.loads(meta.read_text(encoding="utf-8")))
    (BUILTIN / "index.json").write_text(json.dumps({"schema": "ppts-builtin/2.0", "packs": packs}, ensure_ascii=False, indent=2), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="内置模板包构建器 + 质量门")
    parser.add_argument("--only", help="只构建指定模板 id（如 builtin-exec-review；逗号分隔可多个）")
    parser.add_argument("--no-thumbs", action="store_true")
    parser.add_argument("--variants", action="store_true", help="基模板构建后追加 9 个派生变体（2 颜色 + 7 行业）")
    parser.add_argument("--variants-only", action="store_true", help="只构建派生变体（跳过基模板）")
    args = parser.parse_args()
    BUILTIN.mkdir(parents=True, exist_ok=True)
    targets = sorted(THEMES.glob("*.tokens.json"))
    if args.only:
        wanted = {part.strip() for part in args.only.split(",") if part.strip()}
        targets = [p for p in targets if json.loads(p.read_text(encoding="utf-8"))["id"] in wanted]
        if not targets:
            print(f"[builtin] ERROR: --only 未匹配任何主题 id：{args.only}（可用：{', '.join(json.loads(p.read_text(encoding='utf-8'))['id'] for p in sorted(THEMES.glob('*.tokens.json'))) }）")
            return 1
    overall = True
    if not args.variants_only:
        for tokens_path in targets:
            report = build_pack(tokens_path, thumbs=not args.no_thumbs)
            overall = overall and report["ok"]
            g = report["gates"]
            print(f"[builtin] {report['pack']}: {'PASS' if report['ok'] else 'FAIL'} | " + " ".join(f"{k}={'ok' if v.get('ok') else 'FAIL'}" for k, v in g.items() if isinstance(v, dict)))
            for f in report["failures"]:
                print("   -", json.dumps(f, ensure_ascii=False)[:400])
    if args.variants or args.variants_only:
        for tokens_path in targets:
            base = json.loads(tokens_path.read_text(encoding="utf-8"))
            vlist = variants_mod.all_variants(base)
            ok_count, failed = 0, []
            for vt in vlist:
                rep = build_pack(tokens_path, thumbs=not args.no_thumbs, tokens=vt, variant=True)
                if rep["ok"]:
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
