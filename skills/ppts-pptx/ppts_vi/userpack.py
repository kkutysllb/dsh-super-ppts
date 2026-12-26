# -*- coding: utf-8 -*-
"""用户模板包（User Pack）：上传 .pptx 转换 / 内置包复制 / 审校 / 补丁 / 校验。

存储：<DSH_HOME>/super-ppts/user-packs/<id>/（宿主传入 out-dir）
    base.pptx  context.json  meta.json  layouts/*.json(可选)  samples.json(可选)  thumbs/*.jpg(可选)
与内置模板包同一 schema（ppts-builtin/2.0 的 pack 同构），走同一 vi_build 管线。

审校（review）返回：pack / palette / typography / locks / header / framework[role, slots] / contrast。
补丁（patch）只改 context.json + meta.json（不改 base.pptx）：
    palette 语义色 / typography / locks / slots(name, maxChars, required) / meta 文本字段。
注意：修改 palette/typography 只影响新生成的内容页（core 版式 + atom_styles）；框架页原型
（base.pptx 里的母版页）保持不变——这是「锁」语义。
"""
from __future__ import annotations

import copy
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path
from typing import Any, Mapping

from . import basepainter, budget, engine, layouts as layouts_mod, theme, variants

CORE_LAYOUTS_DIR = Path(__file__).resolve().parent.parent / "assets" / "layouts" / "core"
HEX_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
DEFAULT_HEADER = {
    "atoms": [
        {"id": "kicker", "kind": "text", "bind": "slots.kicker", "style_ref": "kicker", "box": [0.8, 0.55, 11.7, 0.4], "optional": True},
        {"id": "title", "kind": "text", "bind": "slots.title", "style_ref": "title", "box": [0.8, 0.95, 11.7, 0.85]},
        {"id": "title.rule", "kind": "rect", "style_ref": "rule.accent", "box": [0.8, 1.84, 0.6, 0.05]},
    ],
    "slots": {
        "kicker": {"type": "string", "max_chars": 30, "optional": True, "desc": "页眉小标签"},
        "title": {"type": "string", "max_chars": 28, "desc": "结论式标题"},
    },
}
SAFE_AREA = {"left": 0.7, "top": 0.45, "width": 11.93, "height": 6.55}
ALLOWED_ATOM_KINDS = ["text", "multiline_text", "rect", "shape", "native_chart", "code_block", "photo_panel", "image"]
LOCK_FIELDS = ["colors.background", "typography", "colors.accent"]
PATCH_PALETTE_KEYS = ["background", "surface", "ink", "muted", "border", "accent", "accent-text", "on_primary", "success", "warning", "danger"]
CONTRAST_PAIRS = ["ink/bg", "muted/bg", "on_primary/accent", "accent-text/surface", "success/bg", "warning/bg", "danger/bg"]


class UserPackError(ValueError):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code


# ────────────────────────────── 通用工具 ──────────────────────────────

def _sha256(path: str | Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _read_json(path: str | Path) -> dict[str, Any]:
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


def _prepare_out_dir(out_dir: str | Path, pack_id: str) -> Path:
    """准备用户包输出目录：只清理本包自己的产物（base/context/meta/samples/layouts/thumbs），
    发现里面有别的包目录/其它 meta.id 时拒绝清空——防宿主把 --out-dir 误传为 user-packs 根。"""
    out = Path(out_dir)
    if out.exists():
        if not out.is_dir():
            raise UserPackError("bad-request", f"输出路径不是目录：{out}")
        allowed_dirs = {"thumbs", "layouts"}
        strangers = [child.name for child in out.iterdir() if child.is_dir() and child.name not in allowed_dirs]
        if strangers:
            raise UserPackError("bad-request", f"out-dir 含非本包产物目录（拒绝清空）：{', '.join(sorted(strangers)[:5])}；应指向 <user-packs>/<id>")
        meta_file = out / "meta.json"
        if meta_file.is_file():
            try:
                existing_id = _read_json(meta_file).get("id")
            except Exception:
                existing_id = None
            if existing_id not in (None, pack_id):
                raise UserPackError("bad-request", f"out-dir 内已有其它模板包（{existing_id}），拒绝覆盖")
        shutil.rmtree(out)
    out.mkdir(parents=True, exist_ok=True)
    return out


def _write_json(path: str | Path, data: Any) -> None:
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
        fh.write("\n")


def contrast_report(context: Mapping[str, Any]) -> dict[str, Any]:
    roles = context.get("semantic_roles") or {}
    colors = context.get("colors") or {}
    pairs = {
        "ink/bg": (roles.get("ink"), roles.get("background")),
        "muted/bg": (roles.get("muted"), roles.get("background")),
        "on_primary/accent": (colors.get("on-primary", "#FFFFFF"), roles.get("accent")),
        "accent-text/surface": (roles.get("accent-text") or roles.get("accent"), roles.get("surface")),
        "success/bg": (roles.get("success") or roles.get("accent"), roles.get("background")),
        "warning/bg": (roles.get("warning") or roles.get("accent"), roles.get("background")),
        "danger/bg": (roles.get("danger") or roles.get("accent"), roles.get("background")),
    }
    ratios: dict[str, float] = {}
    raw_ok = True
    for key, (fg, bg) in pairs.items():
        try:
            ratio = theme.contrast_ratio(str(fg), str(bg))
        except Exception:
            ratio = 0.0
        ratios[key] = round(ratio, 3)
        if ratio < 4.5:
            raw_ok = False
    return {"ok": raw_ok, "ratios": ratios, "min": 4.5}


def _core_layout_meta() -> tuple[list[str], list[str]]:
    lib = layouts_mod.load_layout_dir(CORE_LAYOUTS_DIR)
    families = sorted({layout["family"] for layout in lib.values()})
    return sorted(lib.keys()), families


# ────────────────────────────── 从 context/meta 推导 tokens ──────────────────────────────

def tokens_from_context(context: Mapping[str, Any], meta: Mapping[str, Any]) -> dict[str, Any]:
    roles = dict(context.get("semantic_roles") or {})
    colors = dict(context.get("colors") or {})
    typo = dict(context.get("typography") or {})
    return {
        "accent": roles.get("accent") or colors.get("primary") or "#2F6FEB",
        "dark_mode": bool(context.get("dark_mode", False)),
        "palette": {
            "primary": roles.get("data-series-1") or roles.get("accent") or colors.get("primary") or "#2F6FEB",
            "accent": roles.get("accent") or "#2F6FEB",
            "accent_text": roles.get("accent-text") or roles.get("accent") or "#2F6FEB",
            "on_primary": colors.get("on-primary", "#FFFFFF"),
            "bg": roles.get("background") or "#FFFFFF",
            "surface": roles.get("surface") or roles.get("background") or "#FFFFFF",
            "ink": roles.get("ink") or "#111827",
            "muted": roles.get("muted") or "#6B7280",
            "border": roles.get("border") or "#E5E7EB",
        },
        "semantic_roles": {**roles},
        "typography": {
            "heading": typo.get("heading") or theme.platform_cjk_font(),
            "body": typo.get("body") or theme.platform_cjk_font(),
            "cjk_fallback": typo.get("cjk_fallback") or theme.platform_cjk_font(),
            **({"mono": typo["mono"]} if typo.get("mono") else {}),
        },
        "type_scale": dict(context.get("ppts_type_scale") or theme.TYPE_SCALE),
        "decoration": dict(context.get("decoration") or {}),
        "layout_variant": dict(context.get("layout_variant") or {}),
        "locks": copy.deepcopy(list(context.get("locks") or [])),
    }


def _apply_context_from_tokens(context: dict[str, Any], tokens: Mapping[str, Any], *, typography_explicit: bool = False) -> None:
    """把 tokens 重新写回 context：语义色/字体/atom_styles/header（不动框架页与槽位）。"""
    fresh = theme.tokens_to_context(tokens)
    colors = dict(context.get("colors") or {})
    colors.update(fresh["colors"])
    context["colors"] = colors
    context["semantic_roles"] = fresh["semantic_roles"]
    context["typography"] = fresh["typography"]
    context["dark_mode"] = bool(fresh["dark_mode"])
    if "decoration" in fresh:
        context["decoration"] = fresh["decoration"]
    context["atom_styles"] = theme.atom_styles_from_tokens(tokens)
    if typography_explicit:
        context["ppts_platform_font"] = False


# ────────────────────────────── 审校数据 ──────────────────────────────

def build_review(pack_dir: str | Path, *, pack_id: str | None = None) -> dict[str, Any]:
    pack_dir = Path(pack_dir)
    meta = _read_json(pack_dir / "meta.json")
    context = _read_json(pack_dir / "context.json")
    pid = pack_id or str(meta.get("id") or pack_dir.name)
    roles = context.get("semantic_roles") or {}
    colors = context.get("colors") or {}
    typo = context.get("typography") or {}
    palette = {
        "background": roles.get("background", "#FFFFFF"),
        "surface": roles.get("surface", "#FFFFFF"),
        "ink": roles.get("ink", "#111827"),
        "muted": roles.get("muted", "#6B7280"),
        "border": roles.get("border", "#E5E7EB"),
        "accent": roles.get("accent", "#2F6FEB"),
        "accent-text": roles.get("accent-text", roles.get("accent", "#2F6FEB")),
        "on_primary": colors.get("on-primary", "#FFFFFF"),
        "success": roles.get("success") or roles.get("accent", "#15803D"),
        "warning": roles.get("warning") or roles.get("accent", "#A16207"),
        "danger": roles.get("danger") or roles.get("accent", "#B91C1C"),
    }
    header_slots = ((context.get("layout_variant") or {}).get("header") or {}).get("slots") or {}
    header = [
        {"name": str(name), "maxChars": spec.get("max_chars"), "optional": bool(spec.get("optional", False))}
        for name, spec in header_slots.items() if isinstance(spec, Mapping)
    ]
    slots_by_role: dict[str, list[dict[str, Any]]] = {}
    content_total = 0
    for slot in context.get("content_slots") or []:
        if not isinstance(slot, Mapping):
            continue
        role = str(slot.get("page_role", "content"))
        if role == "content":
            content_total += 1
            continue
        target = slot.get("target") or {}
        slots_by_role.setdefault(role, []).append({
            "id": str(slot.get("id")),
            "name": str(slot.get("name") or slot.get("id")),
            "shapeIndex": target.get("shape_index"),
            "objectId": target.get("object_id"),
            "maxChars": slot.get("max_chars"),
            "required": bool(slot.get("required", True)),
            "fontSize": slot.get("font_size"),
            "bounds": slot.get("bounds"),
            "placeholder": None,
        })
    # 读 base.pptx 取每个槽位的占位文字（供审校辨识对应哪个文本框）
    try:
        prs = engine.open_presentation(pack_dir / "base.pptx")
        framework_pages = sorted(
            [p for p in (context.get("framework_pages") or []) if isinstance(p, Mapping) and p.get("reference_slide")],
            key=lambda p: int(p["reference_slide"]),
        )
        for page in framework_pages:
            ref = int(page["reference_slide"])
            role = str(page.get("role"))
            if ref < 1 or ref > len(prs.slides):
                continue
            slide = prs.slides[ref - 1]
            for item in slots_by_role.get(role, []):
                idx = item.get("shapeIndex")
                if isinstance(idx, int) and 0 <= idx < len(slide.shapes):
                    shape = slide.shapes[idx]
                    if getattr(shape, "has_text_frame", False):
                        item["placeholder"] = (shape.text or "").strip()[:60]
    except Exception:
        pass
    framework_pages = sorted(
        [p for p in (context.get("framework_pages") or []) if isinstance(p, Mapping) and p.get("reference_slide")],
        key=lambda p: int(p["reference_slide"]),
    )
    base = f"/super-ppts/user-packs/thumb/{pid}"
    framework = [
        {
            "role": str(page.get("role")),
            "referenceSlide": int(page["reference_slide"]),
            "thumb": f"{base}/framework-{page.get('role')}.jpg",
            "slots": slots_by_role.get(str(page.get("role")), []),
        }
        for page in framework_pages
    ]
    locks = [str(lock.get("field")) for lock in (context.get("locks") or []) if isinstance(lock, Mapping) and lock.get("mode") == "template-locked"]
    return {
        "ok": True,
        "pack": {
            "id": pid,
            "name": meta.get("name", pid),
            "description": meta.get("description", ""),
            "scenario": meta.get("scenario", ""),
            "tags": list(meta.get("tags") or []),
            "accent": meta.get("accent") or palette["accent"],
            "darkMode": bool(context.get("dark_mode", False)),
            "kind": meta.get("kind", "converted"),
            "copiedFrom": meta.get("copiedFrom"),
            "layouts": int(meta.get("layoutCount") or len(meta.get("layouts") or [])),
            "frameworkRoles": [page["role"] for page in framework],
        },
        "palette": palette,
        "typography": {
            "heading": typo.get("heading", ""),
            "body": typo.get("body", ""),
            "cjkFallback": typo.get("cjk_fallback", ""),
        },
        "header": header,
        "locks": locks,
        "lockFields": list(LOCK_FIELDS),
        "framework": framework,
        "contentSlotsTotal": content_total,
        "contrast": contrast_report(context),
        "thumbBase": base,
        "editable": {
            "paletteKeys": list(PATCH_PALETTE_KEYS),
            "lockFields": list(LOCK_FIELDS),
        },
    }


def pack_summary(pack_dir: str | Path) -> dict[str, Any]:
    """列表用摘要（不读 base.pptx，轻量）。"""
    pack_dir = Path(pack_dir)
    meta = _read_json(pack_dir / "meta.json")
    context = _read_json(pack_dir / "context.json")
    roles = context.get("semantic_roles") or {}
    return {
        "id": meta.get("id", pack_dir.name),
        "name": meta.get("name", pack_dir.name),
        "description": meta.get("description", ""),
        "scenario": meta.get("scenario", ""),
        "tags": list(meta.get("tags") or []),
        "accent": meta.get("accent") or roles.get("accent", "#2F6FEB"),
        "darkMode": bool(context.get("dark_mode", False)),
        "kind": meta.get("kind", "converted"),
        "copiedFrom": meta.get("copiedFrom"),
        "source": "user",
        "frameworkRoles": list(meta.get("framework_roles") or []),
        "layouts": list(meta.get("layouts") or []),
        "layoutCount": int(meta.get("layoutCount") or len(meta.get("layouts") or [])),
        "createdAt": meta.get("createdAt"),
    }


# ────────────────────────────── 转换：上传 .pptx → 用户模板包 ──────────────────────────────

def _hex(color: Any) -> str | None:
    try:
        return "#" + str(color).upper() if color is not None else None
    except Exception:
        return None


def _shape_fill_hex(shape: Any) -> str | None:
    try:
        from pptx.enum.dml import MSO_FILL_TYPE

        fill = shape.fill
        if fill.type == MSO_FILL_TYPE.SOLID:
            rgb = fill.fore_color.rgb
            return _hex(rgb)
    except Exception:
        return None
    return None


def _run_color_hex(run: Any) -> str | None:
    try:
        if run.font.color.type is not None:
            return _hex(run.font.color.rgb)
    except Exception:
        return None
    return None


def infer_tokens(prs: Any, *, pack_id: str, name: str, description: str, scenario: str, tags: list[str]) -> dict[str, Any]:
    """从用户 deck 推断主题 token（背景/墨色/弱化色/强调色/字体/dark_mode），全部按对比度校正。"""
    sw, sh = prs.slide_width, prs.slide_height
    slide_area = float(sw) * float(sh) or 1.0
    bg_votes: Counter[str] = Counter()
    text_weights: Counter[str] = Counter()
    fill_weights: Counter[str] = Counter()
    font_all: Counter[str] = Counter()
    font_big: Counter[str] = Counter()
    for slide in prs.slides:
        try:
            fill = slide.background.fill
            from pptx.enum.dml import MSO_FILL_TYPE

            if fill.type == MSO_FILL_TYPE.SOLID and fill.fore_color.rgb is not None:
                bg_votes[_hex(fill.fore_color.rgb) or "#FFFFFF"] += slide_area
        except Exception:
            pass
        for shape in slide.shapes:
            try:
                area = float(shape.width or 0) * float(shape.height or 0)
            except Exception:
                area = 0.0
            fill_hex = _shape_fill_hex(shape)
            if fill_hex:
                if area >= 0.35 * slide_area:
                    bg_votes[fill_hex] += area
                elif area > 0:
                    fill_weights[fill_hex] += area
            if getattr(shape, "has_text_frame", False):
                for para in shape.text_frame.paragraphs:
                    for run in para.runs:
                        text = run.text.strip()
                        if not text:
                            continue
                        size = float(run.font.size.pt) if run.font.size is not None else 14.0
                        weight = len(text) * max(8.0, size)
                        color = _run_color_hex(run)
                        if color:
                            text_weights[color] += weight
                        fname = run.font.name
                        if fname:
                            font_all[fname] += len(text)
                            if size >= 24:
                                font_big[fname] += len(text)
    bg = bg_votes.most_common(1)[0][0] if bg_votes else "#FFFFFF"
    dark = theme._lum(bg) < 0.4
    platform = theme.platform_cjk_font()
    if text_weights:
        ink_cand = text_weights.most_common(1)[0][0]
    else:
        ink_cand = "#FFFFFF" if dark else "#111827"
    ink = variants.ensure_contrast(ink_cand, bg, 4.5)
    second = next((c for c, _ in text_weights.most_common(6) if c != ink_cand), None)
    muted_cand = second or variants.mix(ink_cand, bg, 0.38)
    muted = variants.ensure_contrast(muted_cand, bg, 4.5)
    # surface：优先取面积最大的非背景实色（卡片底），否则由背景派生
    surface_cand = fill_weights.most_common(1)[0][0] if fill_weights else None
    if surface_cand and surface_cand != bg and theme.contrast_ratio(surface_cand, bg) <= 1.8:
        surface = surface_cand
    else:
        surface = variants.mix(bg, "#FFFFFF", 0.07) if dark else variants.mix(bg, ink, 0.04)
    border = variants.mix(bg, "#FFFFFF", 0.22) if dark else variants.mix(bg, ink, 0.14)

    def _hls(hex_color: str) -> tuple[float, float, float]:
        import colorsys

        r, g, b = variants._hex_to_rgb(hex_color)
        h, l, s = colorsys.rgb_to_hls(r, g, b)
        return h, l, s

    def saturated(hex_color: str, min_s: float = 0.4) -> bool:
        _, l, s = _hls(hex_color)
        return s >= min_s and 0.18 <= l <= 0.8

    # 强调色：排除 背景/表面/墨色/弱化色 后，优先「最饱和 + 出现次数多」的装饰色（条/线/徽标）
    excluded = {bg, surface, ink, muted}
    fill_counts: Counter[str] = Counter()
    accent_candidates: list[tuple[float, float, str]] = []
    for candidate, weight in fill_weights.most_common(24):
        if candidate in excluded or not saturated(candidate, 0.45):
            continue
        _, _, s = _hls(candidate)
        accent_candidates.append((s, weight, candidate))
    accent = None
    if accent_candidates:
        accent_candidates.sort(key=lambda item: (round(item[0], 2), item[1]), reverse=True)
        accent = accent_candidates[0][2]
    if accent is None:
        for candidate, _ in text_weights.most_common(12):
            if candidate not in excluded and saturated(candidate, 0.4):
                accent = candidate
                break
    accent = accent or ("#3B82F6" if dark else "#2F6FEB")
    accent, on_primary = variants.ensure_accent_foreground(accent, None)
    accent_text_raw = variants.mix(accent, "#FFFFFF" if dark else "#000000", 0.3)
    accent_text = variants.ensure_contrast(accent_text_raw, surface, 4.5)
    success = variants.ensure_contrast("#34D399" if dark else "#15803D", bg, 4.5)
    warning = variants.ensure_contrast("#FBBF24" if dark else "#A16207", bg, 4.5)
    danger = variants.ensure_contrast("#FF8C8C" if dark else "#B91C1C", bg, 4.5)
    heading = font_big.most_common(1)[0][0] if font_big else (font_all.most_common(1)[0][0] if font_all else platform)
    body = font_all.most_common(1)[0][0] if font_all else platform
    tags = [t for t in tags if t]
    if dark and "深色" not in tags and len(tags) < 4:
        tags.append("深色")
    if not dark and "浅色" not in tags and len(tags) < 4:
        tags.append("浅色")
    return {
        "id": pack_id,
        "name": name,
        "description": description,
        "scenario": scenario,
        "tags": tags,
        "accent": accent,
        "dark_mode": dark,
        "palette": {
            "primary": accent, "accent": accent, "accent_text": accent_text, "on_primary": on_primary,
            "bg": bg, "surface": surface, "ink": ink, "muted": muted, "border": border,
        },
        "semantic_roles": {
            "background": bg, "surface": surface, "ink": ink, "muted": muted, "border": border,
            "accent": accent, "accent-text": accent_text, "data-series-1": accent,
            "data-series-2": accent_text, "data-series-3": success, "data-series-4": muted,
            "data-series-5": ink, "data-series-6": warning,
            "success": success, "warning": warning, "danger": danger,
        },
        "typography": {"heading": heading, "body": body, "cjk_fallback": platform},
        "type_scale": dict(theme.TYPE_SCALE),
        "decoration": {"top_bar": False, "cover_ghost": False, "card_radius": True, "card_outline": False, "panel_fill": "surface"},
        "layout_variant": {"name": "user", "safe_area": dict(SAFE_AREA), "content_top": 2.2, "header": copy.deepcopy(DEFAULT_HEADER)},
        "locks": [{"field": "colors.background", "mode": "template-locked"}],
    }


def _text_shapes(slide: Any) -> list[tuple[int, Any, str, float]]:
    out: list[tuple[int, Any, str, float]] = []
    for idx, shape in enumerate(slide.shapes):
        if not getattr(shape, "has_text_frame", False):
            continue
        text = (shape.text or "").strip()
        if not text:
            continue
        size = 0.0
        for para in shape.text_frame.paragraphs:
            for run in para.runs:
                if run.text.strip() and run.font.size is not None:
                    size = max(size, float(run.font.size.pt))
        out.append((idx, shape, text, size or 18.0))
    return out


def _detect_framework_roles(prs: Any) -> list[tuple[str, int]]:
    """启发式框架页识别：首张=cover，末张=closing（>1 张），中间最稀疏的大字页=section。"""
    n = len(prs.slides)
    if n == 0:
        return []
    roles: list[tuple[str, int]] = [("cover", 1)]
    if n >= 2:
        roles.append(("closing", n))
    if n >= 4:
        best: tuple[int, int] | None = None
        for num in range(2, n):
            shapes = _text_shapes(prs.slides[num - 1])
            if not shapes:
                continue
            total = sum(len(text) for _, _, text, _ in shapes)
            biggest = max(size for _, _, _, size in shapes)
            if total <= 12 and biggest >= 32 and (best is None or total < best[1]):
                best = (num, total)
        if best is not None:
            roles.append(("section", best[0]))
    roles.sort(key=lambda item: item[1])
    return roles


def _framework_slots_for_slide(slide: Any, role: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """把框架页每个非空文本框变成槽位（严格契约下全部被认领）。返回 (content_slots_entries, slot_views)."""
    texts = sorted(_text_shapes(slide), key=lambda item: (-item[3], item[0]))
    if role == "cover":
        base_names = ["title", "subtitle", "kicker", "meta"]
    elif role == "section":
        base_names = ["number", "title", "subtitle", "meta"]
    else:
        base_names = ["title", "subtitle", "body", "meta"]
    entries: list[dict[str, Any]] = []
    used: set[str] = set()
    for order, (idx, shape, text, size) in enumerate(texts):
        if order < len(base_names) and base_names[order] not in used:
            name = base_names[order]
        else:
            k = order + 1
            name = f"text{k}"
            while name in used:
                k += 1
                name = f"text{k}"
        used.add(name)
        left = float(shape.left or 0) / 914400.0
        top = float(shape.top or 0) / 914400.0
        width = float(shape.width or 0) / 914400.0
        height = float(shape.height or 0) / 914400.0
        width = max(0.4, width)
        height = max(0.3, height)
        max_chars = budget.max_chars(max(0.2, width - 0.2), max(0.15, height - 0.1), size)
        entries.append({
            "id": f"{role}.{name}",
            "name": name,
            "page_role": role,
            "target": {"shape_index": idx, "object_id": f"fw:{role}:{name}"},
            "bounds": {"left": round(left, 3), "top": round(top, 3), "width": round(width, 3), "height": round(height, 3)},
            "font_size": round(size, 1),
            "max_chars": int(max_chars),
            "required": order == 0,
        })
    return entries, []


def _render_pptx_pages(pptx_path: Path, out_dir: Path, pages: dict[int, str]) -> bool:
    """把指定页渲染为 jpg（best-effort）：soffice 一次转换 + pdftoppm 逐页。pages={slide_no: 输出文件名}。"""
    if not pages:
        return True
    soffice = shutil.which("soffice") or ("/Applications/LibreOffice.app/Contents/MacOS/soffice" if os.path.exists("/Applications/LibreOffice.app/Contents/MacOS/soffice") else None)
    pdftoppm = shutil.which("pdftoppm")
    if not soffice or not pdftoppm:
        return False
    tmp = Path(tempfile.mkdtemp(prefix="ppts-up-"))
    try:
        for _ in range(2):
            res = subprocess.run([soffice, "--headless", "--convert-to", "pdf", "--outdir", str(tmp), str(pptx_path)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, timeout=300, check=False)
            pdf = tmp / (pptx_path.stem + ".pdf")
            if res.returncode == 0 and pdf.is_file():
                break
        if not pdf.is_file():
            return False
        out_dir.mkdir(parents=True, exist_ok=True)
        for page_no, filename in pages.items():
            prefix = tmp / f"p{page_no}"
            subprocess.run([pdftoppm, "-jpeg", "-scale-to", "640", "-f", str(page_no), "-l", str(page_no), str(pdf), str(prefix)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=120, check=False)
            produced = sorted(tmp.glob(f"p{page_no}-*.jpg"))
            if produced:
                shutil.copyfile(produced[0], out_dir / filename)
        return True
    except Exception:
        return False
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def convert_pptx(
    pptx_path: str | Path,
    out_dir: str | Path,
    *,
    pack_id: str,
    name: str,
    description: str = "",
    scenario: str = "",
    tags: list[str] | None = None,
    render_thumbs: bool = True,
) -> dict[str, Any]:
    """上传 .pptx → 用户模板包（框架页识别 + 槽位推导 + 调色板推断 + 追加 chrome 参考页）。"""
    pptx_path = Path(pptx_path)
    if not pptx_path.is_file():
        raise UserPackError("not-found", f"源 PPTX 不存在：{pptx_path}")
    if not re.fullmatch(r"[a-z0-9-]+", pack_id):
        raise UserPackError("bad-request", f"非法包 id：{pack_id}")
    out_dir = _prepare_out_dir(out_dir, pack_id)
    prs = engine.open_presentation(pptx_path)
    tokens = infer_tokens(
        prs,
        pack_id=pack_id,
        name=name or pptx_path.stem,
        description=description or "上传模板转换（框架页 + 调色板推断，可在审校中调整）",
        scenario=scenario or "自定义模板",
        tags=list(tags or []),
    )
    roles = _detect_framework_roles(prs)
    content_slots: list[dict[str, Any]] = []
    framework_pages: list[dict[str, Any]] = []
    for role, slide_no in roles:
        slide = prs.slides[slide_no - 1]
        entries, _ = _framework_slots_for_slide(slide, role)
        content_slots.extend(entries)
        framework_pages.append({"id": role, "role": role, "reference_slide": slide_no, "text_contract": {"strict": True}})
    # 追加 chrome 固定视觉层参考页（背景 + 页码字段）
    ctx_roles = theme.tokens_to_context(tokens)["semantic_roles"]
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    basepainter.rect(slide, [0, 0, 13.333, 7.5], ctx_roles["background"], name="chrome:bg")
    basepainter.slide_number(slide, [12.1, 7.02, 0.55, 0.3], 11, ctx_roles["muted"], font=theme.resolve_typography(tokens).get("body"), name="chrome:page-number")
    chrome_no = len(prs.slides)
    base_pptx = out_dir / "base.pptx"
    prs.save(str(base_pptx))
    fingerprint = _sha256(base_pptx)
    context = _context_from_parts(tokens, pack_id=pack_id, base_pptx=base_pptx, framework_pages=framework_pages, content_slots=content_slots, chrome_slide=chrome_no, template_path=str(pptx_path), fingerprint=fingerprint, extractor="ppts_vi/userpack/1.0", reviewed=False)
    _write_json(out_dir / "context.json", context)
    core_layouts, families = _core_layout_meta()
    meta = {
        "id": pack_id,
        "name": tokens["name"],
        "description": tokens["description"],
        "scenario": tokens["scenario"],
        "tags": tokens["tags"],
        "accent": tokens["accent"],
        "dark_mode": bool(tokens["dark_mode"]),
        "framework_roles": [role for role, _ in roles],
        "layouts": core_layouts,
        "families": families,
        "layoutCount": len(core_layouts),
        "engine": engine.require_engine(),
        "source": "user",
        "kind": "converted",
        "createdAt": _now_iso(),
    }
    _write_json(out_dir / "meta.json", meta)
    if render_thumbs:
        _render_pptx_pages(base_pptx, out_dir / "thumbs", {slide_no: f"framework-{role}.jpg" for role, slide_no in roles})
    return build_review(out_dir)


def _context_from_parts(
    tokens: Mapping[str, Any],
    *,
    pack_id: str,
    base_pptx: Path,
    framework_pages: list[dict[str, Any]],
    content_slots: list[dict[str, Any]],
    chrome_slide: int | None,
    template_path: str,
    fingerprint: str,
    extractor: str,
    reviewed: bool,
    fixed_objects: list[str] | None = None,
) -> dict[str, Any]:
    ctx = theme.tokens_to_context(tokens)
    fixed_index: list[int] = []
    shape_names = fixed_objects or ["chrome:bg", "chrome:page-number"]
    if chrome_slide is not None:
        prs = engine.open_presentation(base_pptx)
        if 1 <= chrome_slide <= len(prs.slides):
            slide = prs.slides[chrome_slide - 1]
            by_name = {shape.name: idx for idx, shape in enumerate(slide.shapes)}
            if all(name in by_name for name in shape_names):
                fixed_index = [int(by_name[name]) for name in shape_names]
    fixed_bases = {}
    if chrome_slide is not None and fixed_index:
        fixed_bases["chrome"] = {
            "safe_to_clone": True,
            "reference_slide": chrome_slide,
            "fixed_shape_indices": fixed_index,
            "fixed_objects": list(shape_names),
            "removed_objects": [],
            "unsupported_objects": [],
        }
    grammar = {
        "allowed_atom_kinds": list(ALLOWED_ATOM_KINDS),
        "safe_area": dict((ctx.get("layout_variant") or {}).get("safe_area") or SAFE_AREA),
        "forbidden_zones": [],
        "min_font_size": 11,
    }
    context = engine.normalize_context({
        **ctx,
        "source": {"kind": "template", "template_path": template_path, "template_fingerprint": fingerprint, "extractor_version": extractor, "reviewed": bool(reviewed)},
        "visual_grammar": grammar,
        "atom_styles": theme.atom_styles_from_tokens(tokens),
        "framework_pages": framework_pages,
        "content_slots": content_slots,
        "fixed_bases": fixed_bases,
        "locks": copy.deepcopy(list(tokens.get("locks") or [])),
        "ppts_platform_font": bool((tokens.get("typography") or {}).get("platform_font")),
        "ppts_type_scale": dict(tokens.get("type_scale") or theme.TYPE_SCALE),
        "acceptance": {"must_coverage": [], "thresholds": {}},
    })
    context.pop("diagnostics", None)
    return context


def _now_iso() -> str:
    from datetime import datetime, timezone

    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


# ────────────────────────────── 复制：内置包 → 用户自定义包 ──────────────────────────────

def copy_builtin_pack(src_dir: str | Path, out_dir: str | Path, *, pack_id: str, name: str) -> dict[str, Any]:
    src_dir = Path(src_dir)
    out_dir = Path(out_dir)
    if not (src_dir / "meta.json").is_file() or not (src_dir / "base.pptx").is_file():
        raise UserPackError("not-found", f"内置模板包不完整：{src_dir}")
    if not re.fullmatch(r"[a-z0-9-]+", pack_id):
        raise UserPackError("bad-request", f"非法包 id：{pack_id}")
    src_meta = _read_json(src_dir / "meta.json")
    src_context = _read_json(src_dir / "context.json")
    variant_of = src_meta.get("variantOf")
    base_dir = (src_dir.parent / variant_of) if isinstance(variant_of, str) and (src_dir.parent / variant_of).is_dir() else None
    out_dir = _prepare_out_dir(out_dir, pack_id)
    shutil.copyfile(src_dir / "base.pptx", out_dir / "base.pptx")
    shutil.copyfile(src_dir / "context.json", out_dir / "context.json")
    # 版式：自带 layouts/（含变体继承基包的特色页）完整拷贝，用户包自包含
    (out_dir / "layouts").mkdir(exist_ok=True)
    copied_layouts: set[str] = set()
    for donor in [base_dir, src_dir]:
        if donor is None or not (donor / "layouts").is_dir():
            continue
        for layout_file in sorted((donor / "layouts").glob("*.json")):
            if layout_file.name in copied_layouts:
                continue
            shutil.copyfile(layout_file, out_dir / "layouts" / layout_file.name)
            copied_layouts.add(layout_file.name)
    # samples（EOF）
    for donor in [base_dir, src_dir]:
        if donor is not None and (donor / "samples.json").is_file():
            if not (out_dir / "samples.json").is_file() or donor == src_dir:
                shutil.copyfile(donor / "samples.json", out_dir / "samples.json")
    # 缩略图：变体先从基包补齐，再叠自己的封面
    (out_dir / "thumbs").mkdir(exist_ok=True)
    for donor in [base_dir, src_dir]:
        if donor is None or not (donor / "thumbs").is_dir():
            continue
        for jpg in sorted((donor / "thumbs").glob("*.jpg")):
            shutil.copyfile(jpg, out_dir / "thumbs" / jpg.name)
    tokens = tokens_from_context(src_context, src_meta)
    meta = {
        "id": pack_id,
        "name": name or (str(src_meta.get("name", src_dir.name)) + " 副本"),
        "description": src_meta.get("description", ""),
        "scenario": src_meta.get("scenario", ""),
        "tags": list(src_meta.get("tags") or []),
        "accent": src_meta.get("accent") or tokens["palette"]["accent"],
        "dark_mode": bool(src_context.get("dark_mode", False)),
        "framework_roles": list(src_meta.get("framework_roles") or [r.get("role") for r in (src_context.get("framework_pages") or []) if isinstance(r, Mapping)]),
        "layouts": list(src_meta.get("layouts") or []),
        "families": list(src_meta.get("families") or []),
        "layoutCount": len([n for n in copied_layouts]) + 19 if copied_layouts else 19,
        "narratives": src_meta.get("narratives") or {},
        "engine": engine.require_engine(),
        "source": "user",
        "kind": "copy",
        "copiedFrom": src_meta.get("id") or src_dir.name,
        "createdAt": _now_iso(),
    }
    # 有效版式数：核心 + 包内 layouts
    core_layouts, families = _core_layout_meta()
    effective = dict(layouts_mod.load_layout_dir(CORE_LAYOUTS_DIR))
    effective.update(layouts_mod.load_layout_dir(out_dir / "layouts"))
    meta["layouts"] = sorted(effective.keys())
    meta["families"] = sorted({layout["family"] for layout in effective.values()})
    meta["layoutCount"] = len(effective)
    _write_json(out_dir / "meta.json", meta)
    return build_review(out_dir)


# ────────────────────────────── 补丁：审校保存 ──────────────────────────────

def apply_patch(pack_dir: str | Path, patch: Mapping[str, Any]) -> dict[str, Any]:
    pack_dir = Path(pack_dir)
    if not (pack_dir / "context.json").is_file() or not (pack_dir / "meta.json").is_file():
        raise UserPackError("not-found", "模板包不存在或不完整")
    meta = _read_json(pack_dir / "meta.json")
    context = _read_json(pack_dir / "context.json")
    patch = dict(patch or {})
    tokens = tokens_from_context(context, meta)
    palette_patch = patch.get("palette") or {}
    typo_patch = patch.get("typography") or {}
    typography_explicit = False
    if isinstance(palette_patch, Mapping):
        roles = tokens["semantic_roles"]
        p = tokens["palette"]
        key_map = {
            "background": ("bg", "background"), "surface": ("surface", "surface"), "ink": ("ink", "ink"),
            "muted": ("muted", "muted"), "border": ("border", "border"), "accent": ("accent", "accent"),
            "accent-text": ("accent_text", "accent-text"), "on_primary": ("on_primary", None),
            "success": (None, "success"), "warning": (None, "warning"), "danger": (None, "danger"),
        }
        for key, value in palette_patch.items():
            if key not in key_map or value is None:
                continue
            if not isinstance(value, str) or not HEX_RE.match(value.strip()):
                raise UserPackError("bad-request", f"颜色 {key} 非法（需 #RRGGBB）：{value!r}")
            hex_value = value.strip().upper()
            pal_key, role_key = key_map[key]
            if pal_key:
                p[pal_key] = hex_value
            if role_key:
                roles[role_key] = hex_value
        # 强调色变化时同步 data-series-1
        roles["data-series-1"] = roles.get("accent") or p["accent"]
    if isinstance(typo_patch, Mapping):
        for key, target in (("heading", "heading"), ("body", "body"), ("cjkFallback", "cjk_fallback"), ("cjk_fallback", "cjk_fallback")):
            value = typo_patch.get(key)
            if value is not None:
                if not isinstance(value, str) or not value.strip() or len(value) > 80:
                    raise UserPackError("bad-request", f"字体名非法：{value!r}")
                tokens["typography"][target] = value.strip()
                typography_explicit = True
    _apply_context_from_tokens(context, tokens, typography_explicit=typography_explicit)
    # locks
    if "locks" in patch and patch.get("locks") is not None:
        if not isinstance(patch["locks"], list):
            raise UserPackError("bad-request", "locks 必须为数组")
        locks = []
        for field in patch["locks"]:
            if field not in LOCK_FIELDS:
                raise UserPackError("bad-request", f"不支持的锁字段：{field}（可用 {', '.join(LOCK_FIELDS)}）")
            locks.append({"field": str(field), "mode": "template-locked"})
        context["locks"] = locks
        tokens["locks"] = locks
    # slots
    slots_patch = patch.get("slots") or []
    if slots_patch and not isinstance(slots_patch, list):
        raise UserPackError("bad-request", "slots 必须为数组")
    content_slots = context.get("content_slots") or []
    by_id = {str(s.get("id")): s for s in content_slots if isinstance(s, Mapping)}
    for item in slots_patch or []:
        if not isinstance(item, Mapping):
            continue
        slot_id = str(item.get("id", ""))
        slot = by_id.get(slot_id)
        if slot is None:
            raise UserPackError("bad-request", f"未知槽位：{slot_id}")
        role = str(slot.get("page_role", "content"))
        new_name = item.get("name")
        if new_name is not None:
            if not isinstance(new_name, str) or not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{0,24}", new_name.strip()):
                raise UserPackError("bad-request", f"槽位名非法（字母开头，字母/数字/下划线）：{new_name!r}")
            clean = new_name.strip()
            if clean != slot.get("name"):
                if any(str(other.get("name")) == clean for other in content_slots if other is not slot and other.get("page_role") == role):
                    raise UserPackError("bad-request", f"同一页角色下槽位名重复：{clean}")
                new_id = f"{role}.{clean}" if role else clean
                old_id = slot_id
                if new_id != old_id and new_id in by_id:
                    raise UserPackError("bad-request", f"槽位 id 冲突：{new_id}")
                slot["name"] = clean
                slot["id"] = new_id
                target = slot.get("target") or {}
                if isinstance(target, Mapping) and str(target.get("object_id", "")).startswith("fw:"):
                    target["object_id"] = f"fw:{role}:{clean}"
                    slot["target"] = target
                by_id.pop(old_id, None)
                by_id[new_id] = slot
        if "maxChars" in item and item["maxChars"] is not None:
            try:
                value = int(item["maxChars"])
            except (TypeError, ValueError):
                raise UserPackError("bad-request", f"maxChars 非法：{item['maxChars']!r}")
            if value < 1 or value > 400:
                raise UserPackError("bad-request", "maxChars 需在 1..400")
            slot["max_chars"] = value
        if "required" in item and item["required"] is not None:
            slot["required"] = bool(item["required"])
    context["content_slots"] = content_slots
    # meta fields
    for field, limit in (("name", 80), ("description", 240), ("scenario", 80)):
        if field in patch and patch[field] is not None:
            if not isinstance(patch[field], str):
                raise UserPackError("bad-request", f"{field} 必须为字符串")
            meta[field] = patch[field].strip()[:limit]
    if "tags" in patch and patch["tags"] is not None:
        if not isinstance(patch["tags"], list):
            raise UserPackError("bad-request", "tags 必须为数组")
        meta["tags"] = [str(t).strip()[:20] for t in patch["tags"] if str(t).strip()][:8]
    meta["accent"] = (context.get("semantic_roles") or {}).get("accent") or meta.get("accent")
    meta["dark_mode"] = bool(context.get("dark_mode", False))
    meta["updatedAt"] = _now_iso()
    _write_json(pack_dir / "context.json", context)
    _write_json(pack_dir / "meta.json", meta)
    return build_review(pack_dir)


# ────────────────────────────── 校验：小样构建 ──────────────────────────────

def verify_pack(pack_dir: str | Path) -> dict[str, Any]:
    pack_dir = Path(pack_dir)
    from . import builder, pack as pack_mod

    review = build_review(pack_dir)
    result: dict[str, Any] = {"ok": True, "status": "PASS", "fatal": [], "warnings": [], "contrast": review["contrast"]}
    try:
        tpl = pack_mod.TemplatePack(pack_dir, core_layouts_dir=CORE_LAYOUTS_DIR)
    except Exception as exc:
        return {**result, "ok": False, "status": "ERROR", "error": f"{type(exc).__name__}: {exc}"}
    pages = []
    for role_page in review["framework"]:
        role = role_page["role"]
        slots = {slot["name"]: (slot.get("placeholder") or "") for slot in role_page["slots"]}
        pages.append({"page_role": role, "slots": slots})
    if not pages:
        return {**result, "ok": False, "status": "ERROR", "error": "无框架页可校验"}
    tmp = Path(tempfile.mkdtemp(prefix="ppts-upverify-"))
    try:
        report = builder.build_deck({"pages": pages}, tpl, tmp / "verify.pptx", strict=False)
        structural = report.get("structural") or {}
        fatal = structural.get("fatal") or []
        warnings = structural.get("warnings") or []
        result.update({"status": report.get("status", "UNKNOWN"), "fatal": fatal[:8], "warnings": warnings[:8], "fatalCount": len(fatal), "warningCount": len(warnings)})
        # 对比度不阻断校验状态（审校提示），但记入
        result["ok"] = len(fatal) == 0
    except Exception as exc:
        result.update({"ok": False, "status": "ERROR", "error": f"{type(exc).__name__}: {exc}"})
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return result


__all__ = [
    "CONTRAST_PAIRS",
    "CORE_LAYOUTS_DIR",
    "LOCK_FIELDS",
    "PATCH_PALETTE_KEYS",
    "UserPackError",
    "apply_patch",
    "build_review",
    "contrast_report",
    "convert_pptx",
    "copy_builtin_pack",
    "pack_summary",
    "tokens_from_context",
    "verify_pack",
]
