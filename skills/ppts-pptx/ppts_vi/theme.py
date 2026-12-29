# -*- coding: utf-8 -*-
"""主题 token → 引擎 design_context 片段；OOXML theme 槽位写穿；对比度。

token 文件（assets/themes/<id>.tokens.json）是一个方向的唯一真源：
语义色、字体对、字号层级、装饰开关、框架页构图提示。模板包由它派生。
"""
from __future__ import annotations

from typing import Any, Mapping

from . import budget

# 字号阶梯（pt）：CJK 友好，最小 11pt（= 引擎 visual_grammar.min_font_size）
TYPE_SCALE = {"display": 40, "title": 28, "subtitle": 18, "heading": 16, "body": 14, "caption": 12, "micro": 11}

FONT_KEYS = ("heading", "body", "mono", "cjk_fallback")
MONO_FONT_DEFAULT = "Consolas"


def extra_atom_styles(scale: Mapping[str, int] | None = None, heading: str | None = None, body: str | None = None, mono: str | None = None) -> dict[str, Any]:
    """新版式（funnel / pyramid / gantt / persona / quote_wall / swot / code）的命名样式。

    """
    s = {**TYPE_SCALE, **(scale or {})}
    h = {"font_name": heading} if heading else {}
    b = {"font_name": body} if body else {}
    m = {"font_name": mono or MONO_FONT_DEFAULT}
    return {
        # funnel / pyramid 色带
        "band.bg": {"kind": "shape", "shape_type": "RECTANGLE", "fill": "accent"},
        "band.outline": {"kind": "shape", "shape_type": "RECTANGLE", "fill": "background", "line": "accent"},
        "band.label": {"font_size": s["caption"], "bold": True, "color": "on_primary", "align": "left", **h},
        "band.label.center": {"font_size": s["caption"], "bold": True, "color": "on_primary", "align": "center", **h},
        "band.value": {"font_size": s["heading"], "bold": True, "color": "on_primary", "align": "right", **h},
        "band.note": {"font_size": s["micro"], "bold": False, "color": "on_primary", "align": "left", **b},
        "band.label.ink": {"font_size": s["caption"], "bold": True, "color": "text_dark", "align": "left", **h},
        "band.value.ink": {"font_size": s["heading"], "bold": True, "color": "text_dark", "align": "right", **h},
        "band.note.ink": {"font_size": s["micro"], "bold": False, "color": "text_muted", "align": "left", **b},
        # gantt
        "gantt.period": {"font_size": s["micro"], "bold": True, "color": "text_muted", "align": "center", **h},
        "gantt.task": {"font_size": s["caption"], "bold": True, "color": "text_dark", "align": "left", **h},
        "gantt.owner": {"font_size": s["micro"], "bold": False, "color": "text_muted", "align": "left", **b},
        "gantt.bar": {"kind": "shape", "shape_type": "ROUNDED_RECTANGLE", "fill": "accent"},
        "gantt.bar.progress": {"kind": "rect", "fill": "on_primary"},
        "gantt.grid": {"kind": "rect", "fill": "border"},
        # persona
        "persona.name": {"font_size": s["heading"], "bold": True, "color": "text_dark", "align": "left", **h},
        "persona.role": {"font_size": s["caption"], "bold": True, "color": "accent-text", "align": "left", **b},
        "persona.tagline": {"font_size": s["body"], "bold": False, "color": "text_muted", "align": "left", **b},
        # quote wall
        "quote.wall.mark": {"font_size": 24, "bold": True, "color": "accent", "align": "left", **h},
        "quote.wall.text": {"font_size": s["body"], "bold": True, "color": "text_dark", "align": "left", **h},
        "quote.wall.attr": {"font_size": s["caption"], "bold": False, "color": "text_muted", "align": "left", **b},
        # code
        "code.panel": {"kind": "shape", "shape_type": "RECTANGLE", "fill": "surface", "line": "border"},
        "code.line": {"font_size": s["caption"], "bold": False, "color": "text_dark", "align": "left", **m},
        "code.lineno": {"font_size": s["caption"], "bold": False, "color": "text_muted", "align": "right", **m},
        "code.lang": {"font_size": s["caption"], "bold": True, "color": "accent-text", "align": "right", **b},
        # pricing tiers
        "price.name": {"font_size": s["heading"], "bold": True, "color": "text_dark", "align": "left", **h},
        "price.name.on": {"font_size": s["heading"], "bold": True, "color": "on_primary", "align": "left", **h},
        "price.value": {"font_size": 24, "bold": True, "color": "accent-text", "align": "left", **h},
        "price.value.on": {"font_size": 24, "bold": True, "color": "on_primary", "align": "left", **h},
        "price.unit": {"font_size": s["micro"], "bold": False, "color": "text_muted", "align": "left", **b},
        "price.unit.on": {"font_size": s["micro"], "bold": False, "color": "on_primary", "align": "left", **b},
        "price.feature": {"font_size": s["caption"], "bold": False, "color": "text_body", "align": "left", **b},
        "price.feature.on": {"font_size": s["caption"], "bold": False, "color": "on_primary", "align": "left", **b},
        "price.badge.bg": {"kind": "shape", "shape_type": "RECTANGLE", "fill": "accent"},
        "price.badge.bg.on": {"kind": "shape", "shape_type": "RECTANGLE", "fill": "on_primary"},
        "price.badge": {"font_size": s["caption"], "bold": True, "color": "on_primary", "align": "center", **h},
        "price.badge.on": {"font_size": s["caption"], "bold": True, "color": "accent", "align": "center", **h},
        "price.marker": {"kind": "rect", "fill": "accent"},
        "price.marker.on": {"kind": "rect", "fill": "on_primary"},
        # gallery
        "gallery.caption": {"font_size": s["caption"], "bold": False, "color": "text_muted", "align": "center", **b},
    }


def fallback_extra_atom_styles() -> dict[str, Any]:
    """旧包 context.json 里没有新版式命名样式时的兜底（角色色由引擎按当前主题解析）。"""
    return extra_atom_styles()


def tokens_to_context(tokens: Mapping[str, Any]) -> dict[str, Any]:
    """token → {colors, semantic_roles, typography, dark_mode, decoration, layout_variant}。"""
    roles = dict(tokens.get("semantic_roles") or {})
    colors = dict(tokens.get("colors") or {})
    palette = tokens.get("palette") or {}
    # 允许 token 用简写 palette（primary/accent/bg/surface/ink/muted/border）声明
    primary = palette.get("primary") or roles.get("data-series-1") or colors.get("primary") or "#1D78FA"
    mapping = {
        "background": palette.get("bg") or roles.get("background") or colors.get("background", "#FFFFFF"),
        "surface": palette.get("surface") or roles.get("surface") or colors.get("surface", "#F5F5F5"),
        "ink": palette.get("ink") or roles.get("ink") or colors.get("foreground", colors.get("text_dark", "#111827")),
        "muted": palette.get("muted") or roles.get("muted") or colors.get("muted-foreground", colors.get("text_muted", "#6B7280")),
        "border": palette.get("border") or roles.get("border") or colors.get("border", "#E5E7EB"),
        "accent": palette.get("accent") or roles.get("accent") or primary,
        "data-series-1": roles.get("data-series-1") or primary,
        "accent-text": palette.get("accent_text") or roles.get("accent-text") or palette.get("accent") or roles.get("accent") or primary,
    }
    for key in ("data-series-2", "data-series-3", "data-series-4", "data-series-5", "data-series-6", "success", "warning", "danger"):
        if roles.get(key):
            mapping[key] = roles[key]
    mapping.setdefault("success", tokens.get("success") or mapping["accent"])
    mapping.setdefault("warning", tokens.get("warning") or mapping["accent"])
    mapping.setdefault("danger", tokens.get("danger") or mapping["accent"])
    colors.update({"primary": primary, "on-primary": palette.get("on_primary", "#FFFFFF"), "secondary": roles.get("accent-secondary") or mapping["accent"]})
    colors["accent-text"] = mapping["accent-text"]
    typography = resolve_typography(tokens)
    scale = {**TYPE_SCALE, **(tokens.get("type_scale") or {})}
    return {
        "colors": colors,
        "semantic_roles": mapping,
        "typography": typography,
        "dark_mode": bool(tokens.get("dark_mode", False)),
        "decoration": dict(tokens.get("decoration") or {}),
        "layout_variant": dict(tokens.get("layout_variant") or {}),
        "type_scale": scale,
    }


def atom_styles_from_tokens(tokens: Mapping[str, Any]) -> dict[str, Any]:
    """生成版式库引用的全部命名样式（版式骨架只引用名字，取值随主题变）。"""
    ctx = tokens_to_context(tokens)
    scale = ctx["type_scale"]
    heading_font = ctx["typography"].get("heading")
    body_font = ctx["typography"].get("body")
    h = {"font_name": heading_font} if heading_font else {}
    b = {"font_name": body_font} if body_font else {}
    deco = tokens.get("decoration") or {}
    radius_shape = "ROUNDED_RECTANGLE" if deco.get("card_radius", True) else "RECTANGLE"
    panel_fill = deco.get("panel_fill", "surface")
    panel_line = deco.get("panel_line", "border") if deco.get("card_outline", True) else None
    styles: dict[str, Any] = {
        # 文本层级
        "kicker": {"font_size": scale["caption"], "bold": True, "color": "muted", "align": "left", **h},
        "title": {"font_size": scale["title"], "bold": True, "color": "text_dark", "align": "left", **h},
        "title.center": {"font_size": scale["title"], "bold": True, "color": "text_dark", "align": "center", **h},
        "subtitle": {"font_size": scale["subtitle"], "bold": False, "color": "text_muted", "align": "left", **b},
        "subtitle.center": {"font_size": scale["subtitle"], "bold": False, "color": "text_muted", "align": "center", **b},
        "body": {"font_size": scale["body"], "bold": False, "color": "text_body", "align": "left", **b},
        "caption": {"font_size": scale["caption"], "bold": False, "color": "text_muted", "align": "left", **b},
        "caption.center": {"font_size": scale["caption"], "bold": False, "color": "text_muted", "align": "center", **b},
        "display": {"font_size": scale["display"], "bold": True, "color": "text_dark", "align": "left", **h},
        "display.center": {"font_size": scale["display"], "bold": True, "color": "text_dark", "align": "center", **h},
        "statement": {"font_size": scale["display"], "bold": True, "color": "text_dark", "align": "left", **h},
        "statement.center": {"font_size": scale["display"], "bold": True, "color": "text_dark", "align": "center", **h},
        # 面板与线条
        "panel.card": {"kind": "shape", "shape_type": radius_shape, "fill": panel_fill, "line": panel_line},
        "panel.flat": {"kind": "rect", "fill": panel_fill},
        "panel.accent": {"kind": "shape", "shape_type": radius_shape, "fill": "accent"},
        "panel.bg": {"kind": "rect", "fill": "background"},
        "panel.outlined": {"kind": "shape", "shape_type": radius_shape, "fill": "background", "line": "accent"},
        "rule.accent": {"kind": "rect", "fill": "accent"},
        "rule.line": {"kind": "rect", "fill": "border"},
        "rule.muted": {"kind": "rect", "fill": "muted"},
        # KPI
        "kpi.number": {"font_size": 30, "bold": True, "color": "accent-text", "align": "left", **h},
        "kpi.number.ink": {"font_size": 30, "bold": True, "color": "text_dark", "align": "left", **h},
        "kpi.label": {"font_size": scale["caption"], "bold": False, "color": "text_muted", "align": "left", **b},
        "kpi.trend": {"font_size": scale["micro"], "bold": True, "color": "success", "align": "left", **b},
        "kpi.trend.down": {"font_size": scale["micro"], "bold": True, "color": "destructive", "align": "left", **b},
        # 卡片
        "card.heading": {"font_size": scale["heading"], "bold": True, "color": "text_dark", "align": "left", **h},
        "card.heading.accent": {"font_size": scale["heading"], "bold": True, "color": "accent-text", "align": "left", **h},
        "card.body": {"font_size": scale["body"], "bold": False, "color": "text_body", "align": "left", **b},
        "card.caption": {"font_size": scale["caption"], "bold": False, "color": "text_muted", "align": "left", **b},
        # 列表 / 步骤
        "bullet.marker": {"kind": "shape", "shape_type": "OVAL", "fill": "accent"},
        "bullet.text": {"font_size": scale["body"], "bold": False, "color": "text_body", "align": "left", **b},
        "bullet.heading": {"font_size": scale["heading"], "bold": True, "color": "text_dark", "align": "left", **h},
        "step.badge": {"kind": "shape", "shape_type": "OVAL", "fill": "accent"},
        "step.badge.ink": {"kind": "shape", "shape_type": "OVAL", "fill": "text_dark"},
        "step.number": {"font_size": scale["caption"], "bold": True, "color": "on_primary", "align": "center", **h},
        "step.number.ink": {"font_size": scale["caption"], "bold": True, "color": "background", "align": "center", **h},
        "step.title": {"font_size": scale["heading"], "bold": True, "color": "text_dark", "align": "left", **h},
        "step.body": {"font_size": scale["caption"], "bold": False, "color": "text_muted", "align": "left", **b},
        "flow.arrow": {"kind": "shape", "shape_type": "RIGHT_ARROW", "fill": "accent"},
        "flow.chevron": {"kind": "shape", "shape_type": "CHEVRON", "fill": "accent"},
        # 时间线
        "timeline.dot": {"kind": "shape", "shape_type": "OVAL", "fill": "accent"},
        "timeline.dot.outline": {"kind": "shape", "shape_type": "OVAL", "fill": "background", "line": "accent"},
        "timeline.date": {"font_size": scale["caption"], "bold": True, "color": "accent-text", "align": "center", **h},
        "timeline.label": {"font_size": scale["caption"], "bold": True, "color": "text_dark", "align": "center", **b},
        "timeline.body": {"font_size": scale["micro"], "bold": False, "color": "text_muted", "align": "center", **b},
        # 引用
        "quote.mark": {"font_size": 48, "bold": True, "color": "accent", "align": "left", **h},
        "quote.text": {"font_size": scale["subtitle"], "bold": True, "color": "text_dark", "align": "left", **h},
        "quote.text.center": {"font_size": scale["subtitle"], "bold": True, "color": "text_dark", "align": "center", **h},
        "quote.attr": {"font_size": scale["caption"], "bold": False, "color": "text_muted", "align": "left", **b},
        "quote.attr.center": {"font_size": scale["caption"], "bold": False, "color": "text_muted", "align": "center", **b},
        # 表格
        "table.header.bg": {"kind": "rect", "fill": "accent"},
        "table.header": {"font_size": scale["caption"], "bold": True, "color": "on_primary", "align": "left", **h},
        "table.header.center": {"font_size": scale["caption"], "bold": True, "color": "on_primary", "align": "center", **h},
        "table.cell.bg": {"kind": "rect", "fill": "surface"},
        "table.cell": {"font_size": scale["caption"], "bold": False, "color": "text_body", "align": "left", **b},
        "table.cell.center": {"font_size": scale["caption"], "bold": False, "color": "text_body", "align": "center", **b},
        # 团队
        "avatar.circle": {"kind": "shape", "shape_type": "OVAL", "fill": "surface", "line": "border"},
        "avatar.circle.accent": {"kind": "shape", "shape_type": "OVAL", "fill": "accent"},
        "avatar.initials": {"font_size": scale["subtitle"], "bold": True, "color": "accent-text", "align": "center", **h},
        "avatar.initials.ink": {"font_size": scale["subtitle"], "bold": True, "color": "on_primary", "align": "center", **h},
        "avatar.name": {"font_size": scale["heading"], "bold": True, "color": "text_dark", "align": "center", **h},
        "avatar.role": {"font_size": scale["caption"], "bold": False, "color": "text_muted", "align": "center", **b},
        # 矩阵 / 对比
        "matrix.header": {"font_size": scale["heading"], "bold": True, "color": "on_primary", "align": "center", **h},
        "matrix.header.bg": {"kind": "rect", "fill": "accent"},
        "matrix.header.bg.alt": {"kind": "rect", "fill": "text_dark"},
        "matrix.cell.heading": {"font_size": scale["body"], "bold": True, "color": "text_dark", "align": "left", **h},
        "matrix.cell.body": {"font_size": scale["caption"], "bold": False, "color": "text_body", "align": "left", **b},
        # 图表
        "chart.caption": {"font_size": scale["caption"], "bold": False, "color": "text_muted", "align": "left", **b},
        "chart.takeaway": {"font_size": scale["body"], "bold": True, "color": "text_dark", "align": "left", **b},
    }
    styles.update(extra_atom_styles(scale, heading_font, body_font, ctx["typography"].get("mono")))
    return styles


def platform_cjk_font() -> str:
    """按平台选可用的黑体：CJK 回退必须显式，否则渲染器会回退到宋体。"""
    import platform

    system = platform.system()
    if system == "Darwin":
        return "PingFang SC"
    if system == "Windows":
        return "Microsoft YaHei"
    for candidate in ("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc", "/usr/share/fonts/noto-cjk/NotoSansCJK-Regular.ttc"):
        import os

        if os.path.exists(candidate):
            return "Noto Sans CJK SC"
    return "Noto Sans CJK SC"


def resolve_typography(tokens: Mapping[str, Any]) -> dict[str, str]:
    """tokens.typography.platform_font 为真时，heading/body/cjk_fallback 全部取平台黑体；
    否则按 token 显式值（cjk_fallback 缺省补平台字体）。"""
    typo = dict(tokens.get("typography") or {})
    if typo.pop("platform_font", False):
        face = platform_cjk_font()
        return {"heading": face, "body": face, "cjk_fallback": face}
    typo.setdefault("cjk_fallback", platform_cjk_font())
    return {k: v for k, v in typo.items() if k in FONT_KEYS and v}


def platform_typography_override() -> dict[str, str]:
    face = platform_cjk_font()
    return {"heading": face, "body": face, "cjk_fallback": face}


def _lum(hex_color: str) -> float:
    value = hex_color.lstrip("#")
    if len(value) == 3:
        value = "".join(ch * 2 for ch in value)
    channels = [int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    linear = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def contrast_ratio(a: str, b: str) -> float:
    la, lb = _lum(a), _lum(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


def theme_xml(blob: bytes, tokens: Mapping[str, Any]) -> bytes:
    """把语义色与字体写穿 OOXML theme 槽位：clrScheme 12 槽 + fontScheme major/minor（latin/ea/cs）。

    用户之后在 PowerPoint/WPS 里「换主题色」才能全局生效；LibreOffice 同样按 schemeClr 渲染。
    """
    from lxml import etree

    root = etree.fromstring(blob)
    ns = {
        "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    }
    ctx = tokens_to_context(tokens)
    roles, colors = ctx["semantic_roles"], ctx["colors"]
    dark = ctx["dark_mode"]
    # Office 深色模板惯例：Background 1 永远是背景、Text 1 永远是墨色（clrMap bg1→lt1, tx1→dk1）
    mapping = {
        "dk1": roles["ink"],
        "lt1": roles["background"],
        "dk2": roles["surface"],
        "lt2": roles["ink"] if dark else roles["surface"],
        "accent1": roles["accent"],
        "accent2": roles.get("data-series-2") or roles["data-series-1"],
        "accent3": roles.get("data-series-3") or roles["muted"],
        "accent4": roles.get("data-series-4") or roles["border"],
        "accent5": roles.get("data-series-5") or roles["data-series-1"],
        "accent6": roles.get("data-series-6") or roles["accent"],
        "hlink": roles["data-series-1"],
        "folHlink": roles.get("data-series-3") or roles["muted"],
    }
    scheme = root.find(".//a:clrScheme", ns)
    if scheme is not None:
        for slot, hex_color in mapping.items():
            node = scheme.find(f"a:{slot}", ns)
            if node is None:
                continue
            for child in list(node):
                node.remove(child)
            srgb = etree.SubElement(node, "{http://schemas.openxmlformats.org/drawingml/2006/main}srgbClr")
            srgb.set("val", hex_color.lstrip("#").upper())
    fonts = root.find(".//a:fontScheme", ns)
    if fonts is not None:
        typo = ctx["typography"]
        for tag, key in (("majorFont", "heading"), ("minorFont", "body")):
            node = fonts.find(f"a:{tag}", ns)
            if node is None:
                continue
            face = typo.get(key)
            if not face:
                continue
            for sub in ("latin", "ea", "cs"):
                child = node.find(f"a:{sub}", ns)
                if child is None:
                    child = etree.SubElement(node, "{http://schemas.openxmlformats.org/drawingml/2006/main}" + sub)
                child.set("typeface", face if sub != "ea" else (typo.get("cjk_fallback") or face))
    return etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)


def apply_theme_xml(prs: Any, tokens: Mapping[str, Any]) -> bool:
    """给 python-pptx 演示文稿的主题部件写入 token；返回是否成功。"""
    try:
        from pptx.opc.constants import RELATIONSHIP_TYPE as RT

        part = prs.slide_master.part.part_related_by(RT.THEME)
        part._blob = theme_xml(part.blob, tokens)
        return True
    except Exception:
        return False


__all__ = ["FONT_KEYS", "MONO_FONT_DEFAULT", "TYPE_SCALE", "apply_theme_xml", "atom_styles_from_tokens", "contrast_ratio", "extra_atom_styles", "fallback_extra_atom_styles", "platform_cjk_font", "platform_typography_override", "resolve_typography", "theme_xml", "tokens_to_context"]
