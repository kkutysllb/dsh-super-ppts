# -*- coding: utf-8 -*-
"""模板变体派生（颜色变体 × 行业变体）。

基模板 × (3 颜色变体 + 7 行业变体)：tone/vivid/calm + 金融/科技/教育/政务/医疗/消费/制造；
变体复用基包的版式库（几何不变），只替换主题 token，因此构建只需轻门 + 封面缩略图。

颜色变体（每基模板 3 个）：
  - 浅色版/深色版：深浅反相（dark↔light），配色按对比度自动校正；
  - 强调色版：强调色色相旋转 +150°（保持亮度），on_primary/accent_text 自动重算。
  - 柔和版（calm）：强调色与 muted 混合 35%（低饱和），其余按对比度自动校正。
行业变体（7 个固定行业配色）：金融 / 科技 / 教育 / 政务 / 医疗 / 消费 / 制造。
"""
from __future__ import annotations

import colorsys
import copy
from typing import Any, Mapping

from . import theme

COLOR_VARIANTS: list[dict[str, str]] = [
    {"key": "tone", "name": "浅色版", "kind": "color"},
    {"key": "vivid", "name": "强调色版", "kind": "color"},
    {"key": "calm", "name": "柔和版", "kind": "color"},
]

INDUSTRIES: list[dict[str, Any]] = [
    {"key": "finance", "name": "金融行业", "tag": "金融", "dark_mode": True,
     "palette": {"bg": "#0F1B33", "surface": "#172644", "ink": "#FFFFFF", "muted": "#A9B8D6", "border": "#2C3F66", "accent": "#D4A24E", "accent_text": "#F0CD88", "on_primary": "#1A122E", "success": "#5BD9A0", "warning": "#FBBF24", "danger": "#FF8C8C"}},
    {"key": "tech", "name": "科技行业", "tag": "科技", "dark_mode": True,
     "palette": {"bg": "#0B1220", "surface": "#131C2E", "ink": "#FFFFFF", "muted": "#9DB0CC", "border": "#22314D", "accent": "#22D3EE", "accent_text": "#67E8F9", "on_primary": "#06121E", "success": "#34D399", "warning": "#FBBF24", "danger": "#FB7185"}},
    {"key": "education", "name": "教育行业", "tag": "教育", "dark_mode": False,
     "palette": {"bg": "#FBF6EC", "surface": "#FFFFFF", "ink": "#3A2A12", "muted": "#6B5E48", "border": "#E6DCC8", "accent": "#B45309", "accent_text": "#92400E", "on_primary": "#FFFFFF", "success": "#15803D", "warning": "#A16207", "danger": "#B91C1C"}},
    {"key": "government", "name": "政务行业", "tag": "政务", "dark_mode": False,
     "palette": {"bg": "#FBF5EF", "surface": "#FFFFFF", "ink": "#3A2A1E", "muted": "#6B5644", "border": "#E5D8CC", "accent": "#C7351F", "accent_text": "#A52A17", "on_primary": "#FFFFFF", "success": "#1E6B3A", "warning": "#A15C07", "danger": "#B91C1C"}},
    {"key": "healthcare", "name": "医疗行业", "tag": "医疗", "dark_mode": False,
     "palette": {"bg": "#F0FAF9", "surface": "#FFFFFF", "ink": "#0F4F4A", "muted": "#3F6E69", "border": "#C8E8E4", "accent": "#0E7C72", "accent_text": "#0B6E66", "on_primary": "#FFFFFF", "success": "#15803D", "warning": "#A16207", "danger": "#B91C1C"}},
    {"key": "consumer", "name": "消费行业", "tag": "消费", "dark_mode": False,
     "palette": {"bg": "#FFFFFF", "surface": "#FFF5F6", "ink": "#1A1114", "muted": "#6B555C", "border": "#F0D9DD", "accent": "#C42A45", "accent_text": "#B4233D", "on_primary": "#FFFFFF", "success": "#15803D", "warning": "#B45309", "danger": "#B91C1C"}},
    {"key": "manufacturing", "name": "制造行业", "tag": "制造", "dark_mode": True,
     "palette": {"bg": "#1F2A30", "surface": "#2A373F", "ink": "#FFFFFF", "muted": "#B8C6CD", "border": "#3C4C56", "accent": "#F59E0B", "accent_text": "#FCD34D", "on_primary": "#1B2428", "success": "#34D399", "warning": "#FBBF24", "danger": "#FF8C8C"}},
]


# ────────────────────────────── 颜色工具 ──────────────────────────────

def _hex_to_rgb(value: str) -> tuple[float, float, float]:
    v = value.lstrip("#")
    if len(v) == 3:
        v = "".join(ch * 2 for ch in v)
    return tuple(int(v[i:i + 2], 16) / 255.0 for i in (0, 2, 4))  # type: ignore[return-value]


def _rgb_to_hex(rgb: tuple[float, float, float]) -> str:
    return "#%02X%02X%02X" % tuple(max(0, min(255, round(c * 255))) for c in rgb)


def mix(a: str, b: str, ratio: float) -> str:
    """ratio=0 → a；ratio=1 → b。"""
    ra, rb = _hex_to_rgb(a), _hex_to_rgb(b)
    return _rgb_to_hex(tuple(ra[i] + (rb[i] - ra[i]) * ratio for i in range(3)))  # type: ignore[arg-type]


def rotate_hue(color: str, deg: float) -> str:
    r, g, b = _hex_to_rgb(color)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    h = (h + deg / 360.0) % 1.0
    l = max(0.32, min(0.68, l))
    return _rgb_to_hex(colorsys.hls_to_rgb(h, l, max(0.35, s)))


def ensure_contrast(color: str, against: str, minimum: float = 4.5) -> str:
    """沿「远离背景明度」方向逐步调整亮度直到对比度达标（确定性，最多 60 步）。"""
    if theme.contrast_ratio(color, against) >= minimum:
        return color.upper()
    lum_bg = theme.contrast_ratio("#000000", against) > theme.contrast_ratio("#FFFFFF", against)
    target = "#05070A" if lum_bg else "#FFFFFF"
    for step in range(1, 61):
        candidate = mix(color, target, step / 60.0)
        if theme.contrast_ratio(candidate, against) >= minimum:
            return candidate.upper()
    return target


def pick_on_primary(accent: str, preferred: str | None = None) -> str:
    """accent 上的前景：白或深色，取对比更高者（≥4.5 优先，保留 preferred 若达标）。"""
    if preferred and theme.contrast_ratio(preferred, accent) >= 4.5:
        return preferred.upper()
    white = theme.contrast_ratio("#FFFFFF", accent)
    dark = theme.contrast_ratio("#0F172A", accent)
    return "#FFFFFF" if white >= dark else "#0F172A"


def color_bucket(accent: str) -> str:
    """强调色 → 色相桶（blue/red/green/orange/purple/neutral；与客户端筛选同一口径）。"""
    r, g, b = _hex_to_rgb(accent)
    hi, lo = max(r, g, b), min(r, g, b)
    if hi <= 0:
        return "neutral"
    if (hi - lo) / hi < 0.15 or hi < 0.08:
        return "neutral"
    delta = hi - lo
    if hi == r:
        hue = 60 * (((g - b) / delta) % 6)
    elif hi == g:
        hue = 60 * ((b - r) / delta + 2)
    else:
        hue = 60 * ((r - g) / delta + 4)
    if hue < 0:
        hue += 360
    if hue < 20 or hue >= 330:
        return "red"
    if hue < 65:
        return "orange"
    if hue < 170:
        return "green"
    if hue < 260:
        return "blue"
    return "purple"


def ensure_accent_foreground(accent: str, preferred: str | None = None, minimum: float = 4.5) -> tuple[str, str]:
    """保证 accent 上至少有一种前景（白/深）对比 ≥ minimum。

    有些明度落在死区（白字、深字都不到 4.5，如 #EE226D）——沿明度微调到最近可读带，
    保持色相一致（变异最小）。返回 (accent, on_primary)。
    """
    if preferred and theme.contrast_ratio(preferred, accent) >= minimum:
        return accent.upper(), preferred.upper()
    white, dark = theme.contrast_ratio("#FFFFFF", accent), theme.contrast_ratio("#0F172A", accent)
    if max(white, dark) >= minimum:
        return accent.upper(), ("#FFFFFF" if white >= dark else "#0F172A")
    best = (accent, "#FFFFFF" if white >= dark else "#0F172A")
    for step in range(1, 61):
        darker = mix(accent, "#000000", step / 60.0)
        if theme.contrast_ratio("#FFFFFF", darker) >= minimum:
            best = (darker, "#FFFFFF")
            break
        lighter = mix(accent, "#FFFFFF", step / 60.0)
        if theme.contrast_ratio("#0F172A", lighter) >= minimum:
            best = (lighter, "#0F172A")
            break
    return best[0].upper(), best[1].upper()


def _roles_of(base: Mapping[str, Any]) -> dict[str, str]:
    roles = dict(base.get("semantic_roles") or {})
    palette = base.get("palette") or {}
    colors = base.get("colors") or {}
    merged = {
        "background": roles.get("background") or palette.get("bg") or colors.get("background") or "#FFFFFF",
        "surface": roles.get("surface") or palette.get("surface") or colors.get("surface") or "#FFFFFF",
        "ink": roles.get("ink") or palette.get("ink") or colors.get("text_dark") or "#111827",
        "muted": roles.get("muted") or palette.get("muted") or colors.get("muted-foreground") or "#6B7280",
        "border": roles.get("border") or palette.get("border") or colors.get("border") or "#E5E7EB",
        "accent": roles.get("accent") or palette.get("accent") or colors.get("primary") or "#1D78FA",
        "accent-text": roles.get("accent-text") or palette.get("accent_text") or roles.get("accent") or palette.get("accent") or "#1D78FA",
        "on_primary": palette.get("on_primary") or colors.get("on-primary") or "#FFFFFF",
        "success": roles.get("success") or palette.get("success") or "#15803D",
        "warning": roles.get("warning") or palette.get("warning") or "#A16207",
        "danger": roles.get("danger") or palette.get("danger") or "#B91C1C",
        "primary": roles.get("data-series-1") or colors.get("primary") or roles.get("accent") or palette.get("accent") or "#1D78FA",
    }
    return merged


def _tokens_from_roles(base: Mapping[str, Any], roles: Mapping[str, str], dark_mode: bool, *, suffix: str, name_suffix: str, kind: str, tag: str | None = None) -> dict[str, Any]:
    tokens = copy.deepcopy(dict(base))
    tokens["id"] = f"{base['id']}-{suffix}"
    tokens["name"] = f"{base.get('name', base['id'])} · {name_suffix}"
    tokens["description"] = f"{base.get('description', '')}（{name_suffix}）".strip()
    tokens["dark_mode"] = bool(dark_mode)
    tokens["accent"] = roles["accent"]
    tokens["palette"] = {
        "primary": roles["primary"], "accent": roles["accent"], "accent_text": roles["accent-text"], "on_primary": roles["on_primary"],
        "bg": roles["background"], "surface": roles["surface"], "ink": roles["ink"], "muted": roles["muted"], "border": roles["border"],
    }
    semantic = {
        "background": roles["background"], "surface": roles["surface"], "ink": roles["ink"], "muted": roles["muted"], "border": roles["border"],
        "accent": roles["accent"], "accent-text": roles["accent-text"], "data-series-1": roles["primary"],
        "data-series-2": roles["accent-text"], "data-series-3": roles["success"], "data-series-4": roles["muted"],
        "data-series-5": roles["ink"], "data-series-6": roles["warning"],
        "success": roles["success"], "warning": roles["warning"], "danger": roles["danger"],
    }
    keep_series = base.get("semantic_roles") or {}
    for key in ("data-series-2", "data-series-3", "data-series-4", "data-series-5", "data-series-6"):
        if key in keep_series and kind == "color":
            semantic[key] = keep_series[key]
    tokens["semantic_roles"] = semantic
    # 模板锁里含 colors.background / typography 时保留；变体自身仍需被引擎当模板（locks 不变）
    tags = [t for t in (tokens.get("tags") or []) if t]
    if tag and tag not in tags:
        tags.append(tag)
    tokens["tags"] = tags
    industries = [t for t in (tokens.get("industries") or []) if t]
    if kind == "industry" and tag:
        industries = [tag] + [t for t in industries if t != tag]
    if industries:
        tokens["industries"] = industries
    tokens["colorBucket"] = color_bucket(roles["accent"])
    tokens["tone"] = "dark" if dark_mode else "light"
    tokens["variantOf"] = base["id"]
    tokens["variantKind"] = kind
    tokens["variantSuffix"] = suffix
    if kind == "industry":
        tokens["scenario"] = f"{tag or name_suffix.replace('行业', '')} · {base.get('scenario', '')}".strip(" ·")
    else:
        tokens["scenario"] = base.get("scenario", "")
    return tokens


# ────────────────────────────── 派生 ──────────────────────────────

def derive_color_variant(base: Mapping[str, Any], key: str) -> dict[str, Any]:
    """颜色变体：tone=深浅反相；vivid=强调色色相旋转。"""
    base_roles = _roles_of(base)
    dark = bool(base.get("dark_mode", False))
    if key == "tone":
        if dark:
            new_bg = mix(base_roles["background"], "#FFFFFF", 0.93)
            new_surface = mix(base_roles["surface"], "#FFFFFF", 0.9)
            new_border = mix(base_roles["border"], "#FFFFFF", 0.55)
            new_ink = mix(base_roles["background"], "#000000", 0.75)
            new_muted = ensure_contrast(mix(base_roles["muted"], "#000000", 0.5), new_bg)
            new_surface = ensure_contrast(new_surface, new_bg, 1.05) if theme.contrast_ratio(new_surface, new_bg) < 1.05 else new_surface
            # 深→浅：强调色作为文字需压深，色块填充保留 accent
            accent_text = ensure_contrast(mix(base_roles["accent"], "#000000", 0.25), new_surface)
            roles = {
                **base_roles,
                "background": new_bg, "surface": new_surface, "border": new_border, "ink": new_ink, "muted": new_muted,
                "accent-text": accent_text,
                "primary": base_roles["accent"],
            }
            roles["success"] = ensure_contrast(mix(base_roles["success"], "#000000", 0.25), new_bg)
            roles["warning"] = ensure_contrast(mix(base_roles["warning"], "#000000", 0.35), new_bg)
            roles["danger"] = ensure_contrast(mix(base_roles["danger"], "#000000", 0.25), new_bg)
            return _tokens_from_roles(base, roles, False, suffix="light", name_suffix="浅色版", kind="color")
        # light → dark
        new_bg = mix(base_roles["ink"], "#000000", 0.55)
        new_surface = mix(new_bg, "#FFFFFF", 0.08)
        new_border = mix(new_bg, "#FFFFFF", 0.22)
        new_ink = "#FFFFFF"
        new_muted = ensure_contrast(mix(base_roles["muted"], "#FFFFFF", 0.45), new_bg)
        accent_text = ensure_contrast(mix(base_roles["accent"], "#FFFFFF", 0.35), new_surface)
        roles = {
            **base_roles,
            "background": new_bg, "surface": new_surface, "border": new_border, "ink": new_ink, "muted": new_muted,
            "accent-text": accent_text,
            "primary": base_roles["accent"],
        }
        roles["success"] = ensure_contrast(mix(base_roles["success"], "#FFFFFF", 0.35), new_bg)
        roles["warning"] = ensure_contrast(mix(base_roles["warning"], "#FFFFFF", 0.35), new_bg)
        roles["danger"] = ensure_contrast(mix(base_roles["danger"], "#FFFFFF", 0.35), new_bg)
        roles["on_primary"] = pick_on_primary(base_roles["accent"], base_roles["on_primary"])
        return _tokens_from_roles(base, roles, True, suffix="dark", name_suffix="深色版", kind="color")
    if key == "vivid":
        accent, on_primary = ensure_accent_foreground(rotate_hue(base_roles["accent"], 150), None)
        if dark:
            accent_text = ensure_contrast(mix(accent, "#FFFFFF", 0.35), base_roles["surface"])
        else:
            accent_text = ensure_contrast(mix(accent, "#000000", 0.25), base_roles["surface"])
        roles = {**base_roles, "accent": accent, "accent-text": accent_text, "on_primary": on_primary, "primary": accent}
        for key in ("success", "warning", "danger"):
            roles[key] = ensure_contrast(roles[key], base_roles["background"])
        return _tokens_from_roles(base, roles, dark, suffix="vivid", name_suffix="强调色版", kind="color")
    if key == "calm":
        accent, on_primary = ensure_accent_foreground(mix(base_roles["accent"], base_roles["muted"], 0.35), None)
        if dark:
            accent_text = ensure_contrast(mix(accent, "#FFFFFF", 0.35), base_roles["surface"])
        else:
            accent_text = ensure_contrast(mix(accent, "#000000", 0.25), base_roles["surface"])
        roles = {**base_roles, "accent": accent, "accent-text": accent_text, "on_primary": on_primary, "primary": accent}
        for role_key in ("success", "warning", "danger"):
            roles[role_key] = ensure_contrast(roles[role_key], base_roles["background"])
        return _tokens_from_roles(base, roles, dark, suffix="calm", name_suffix="柔和版", kind="color")
    raise KeyError(f"unknown color variant: {key}")


def derive_industry_variant(base: Mapping[str, Any], industry: Mapping[str, Any]) -> dict[str, Any]:
    p = dict(industry["palette"])
    roles = {
        "background": p["bg"], "surface": p["surface"], "ink": p["ink"], "muted": p["muted"], "border": p["border"],
        "accent": p["accent"], "accent-text": p["accent_text"], "primary": p["accent"],
        "on_primary": p["on_primary"], "success": p["success"], "warning": p["warning"], "danger": p["danger"],
    }
    # 自动校正（保证任何行业配色都过 4.5）
    roles["muted"] = ensure_contrast(roles["muted"], roles["background"])
    roles["ink"] = ensure_contrast(roles["ink"], roles["background"])
    roles["accent-text"] = ensure_contrast(roles["accent-text"], roles["surface"])
    for key in ("success", "warning", "danger"):
        roles[key] = ensure_contrast(roles[key], roles["background"])
    roles["accent"], roles["on_primary"] = ensure_accent_foreground(roles["accent"], roles["on_primary"])
    return _tokens_from_roles(base, roles, bool(industry["dark_mode"]), suffix=industry["key"], name_suffix=industry["name"], kind="industry", tag=industry.get("tag"))


def all_variants(base: Mapping[str, Any]) -> list[dict[str, Any]]:
    """一个基模板的全部变体（len(COLOR_VARIANTS) 颜色 + len(INDUSTRIES) 行业；当前 3 + 7 = 10）。"""
    out = [derive_color_variant(base, item["key"]) for item in COLOR_VARIANTS]
    out += [derive_industry_variant(base, item) for item in INDUSTRIES]
    return out


__all__ = ["COLOR_VARIANTS", "INDUSTRIES", "all_variants", "color_bucket", "derive_color_variant", "derive_industry_variant", "ensure_accent_foreground", "ensure_contrast", "mix", "pick_on_primary", "rotate_hue"]
