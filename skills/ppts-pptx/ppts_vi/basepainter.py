# -*- coding: utf-8 -*-
"""base.pptx 绘制器：用主题 token 画出母版 + 框架原型页 + 固定视觉层参考页。

立场：
- 形状按命名约定命名（fw:<role>:<slot> / chrome:<n>），context.json 用 object_id 定位槽位，
  不依赖易漂移的 shape 索引；
- 颜色用显式 RGB（变体 = 换 token 重画，确定性），同时把语义色/字体写穿 OOXML theme 槽位，
  用户在 PowerPoint/WPS 里仍可整体换主题色；
- 文本 run 显式写 a:ea 字体（CJK fallback），禁用阴影继承。
"""
from __future__ import annotations

import uuid
from typing import Any, Mapping, Sequence

from . import theme as theme_mod

SLIDE_W = 13.333
SLIDE_H = 7.5


def _in(v: float):
    from pptx.util import Emu

    return Emu(int(round(float(v) * 914400)))


def _rgb(hex_color: str):
    from pptx.dml.color import RGBColor

    return RGBColor.from_string(hex_color.lstrip("#").upper())


def _set_alpha(shape, alpha: float) -> None:
    from lxml import etree
    from pptx.oxml.ns import qn

    try:
        solid = shape.fill._xPr.find(qn("a:solidFill"))
        clr = solid.find(qn("a:srgbClr"))
        node = etree.SubElement(clr, qn("a:alpha"))
        node.set("val", str(int(max(0.0, min(1.0, alpha)) * 100000)))
    except Exception:
        pass


def new_presentation():
    from pptx import Presentation
    from pptx.util import Emu

    prs = Presentation()
    prs.slide_width = Emu(int(SLIDE_W * 914400))
    prs.slide_height = Emu(int(SLIDE_H * 914400))
    return prs


def add_slide(prs):
    return prs.slides.add_slide(prs.slide_layouts[6])


def rect(sl, box: Sequence[float], fill: str | None, *, line: str | None = None, line_w: float = 1.0, radius: bool = False, alpha: float | None = None, name: str | None = None, rot: float | None = None):
    from pptx.enum.shapes import MSO_SHAPE

    kind = MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE
    shp = sl.shapes.add_shape(kind, _in(box[0]), _in(box[1]), _in(box[2]), _in(box[3]))
    if radius:
        try:
            shp.adjustments[0] = 0.08
        except Exception:
            pass
    if fill is None:
        shp.fill.background()
    else:
        shp.fill.solid()
        shp.fill.fore_color.rgb = _rgb(fill)
        if alpha is not None:
            _set_alpha(shp, alpha)
    if line is None:
        shp.line.fill.background()
    else:
        shp.line.color.rgb = _rgb(line)
        shp.line.width = _in(line_w / 72)
    shp.shadow.inherit = False
    if rot is not None:
        shp.rotation = rot
    if name:
        shp.name = name
    return shp


def oval(sl, box: Sequence[float], fill: str | None, *, line: str | None = None, line_w: float = 1.0, name: str | None = None):
    from pptx.enum.shapes import MSO_SHAPE

    shp = sl.shapes.add_shape(MSO_SHAPE.OVAL, _in(box[0]), _in(box[1]), _in(box[2]), _in(box[3]))
    if fill is None:
        shp.fill.background()
    else:
        shp.fill.solid()
        shp.fill.fore_color.rgb = _rgb(fill)
    if line is None:
        shp.line.fill.background()
    else:
        shp.line.color.rgb = _rgb(line)
        shp.line.width = _in(line_w / 72)
    shp.shadow.inherit = False
    if name:
        shp.name = name
    return shp


def _style_run(run, size_pt: float, color: str, bold: bool, font: str | None, italic: bool = False) -> None:
    from pptx.oxml.ns import qn
    from pptx.util import Pt

    f = run.font
    f.size = Pt(float(size_pt))
    f.bold = bool(bold)
    f.italic = bool(italic)
    f.color.rgb = _rgb(color)
    if font:
        f.name = font
        rPr = run._r.get_or_add_rPr()
        for tag in ("a:ea", "a:cs"):
            for old in rPr.findall(qn(tag)):
                rPr.remove(old)
            el = rPr.makeelement(qn(tag), {"typeface": font})
            rPr.append(el)


def text(sl, box: Sequence[float], content: str, size_pt: float, color: str, *, bold: bool = False, align: str = "left", font: str | None = None, name: str | None = None, anchor: str = "top", wrap: bool = True, line_spacing: float | None = None) -> Any:
    """文本框。box=[left, top, width, height]（英寸）。anchor: top|middle|bottom。"""
    from pptx.enum.text import MSO_ANCHOR, PP_ALIGN

    tb = sl.shapes.add_textbox(_in(box[0]), _in(box[1]), _in(box[2]), _in(box[3]))
    tf = tb.text_frame
    tf.word_wrap = bool(wrap)
    tf.margin_left = tf.margin_right = _in(0.05)
    tf.margin_top = tf.margin_bottom = _in(0.02)
    tf.vertical_anchor = {"top": MSO_ANCHOR.TOP, "middle": MSO_ANCHOR.MIDDLE, "bottom": MSO_ANCHOR.BOTTOM}[anchor]
    p = tf.paragraphs[0]
    p.alignment = {"left": PP_ALIGN.LEFT, "center": PP_ALIGN.CENTER, "right": PP_ALIGN.RIGHT}[align]
    if line_spacing:
        p.line_spacing = float(line_spacing)
    run = p.add_run()
    run.text = content
    _style_run(run, size_pt, color, bold, font)
    if name:
        tb.name = name
    return tb


def slide_number(sl, box: Sequence[float], size_pt: float, color: str, *, font: str | None = None, name: str | None = None) -> Any:
    """页码字段（<a:fld type="slidenum">）：复制到每页后按页序号显示。"""
    from pptx.enum.text import PP_ALIGN
    from pptx.oxml.ns import qn

    tb = text(sl, box, "", size_pt, color, align="right", font=font, name=name)
    p = tb.text_frame.paragraphs[0]
    fld = p._p.makeelement(qn("a:fld"), {"id": "{" + str(uuid.uuid4()).upper() + "}", "type": "slidenum"})
    rPr = fld.makeelement(qn("a:rPr"), {"lang": "zh-CN", "sz": str(int(size_pt * 100)), "b": "0"})
    solid = fld.makeelement(qn("a:solidFill"), {})
    clr = solid.makeelement(qn("a:srgbClr"), {"val": color.lstrip("#").upper()})
    solid.append(clr)
    rPr.append(solid)
    for tag in ("a:latin", "a:ea"):
        rPr.append(rPr.makeelement(qn(tag), {"typeface": font or "PingFang SC"}))
    fld.append(rPr)
    t = fld.makeelement(qn("a:t"), {})
    t.text = "‹#›"
    fld.append(t)
    p._p.append(fld)
    p.alignment = PP_ALIGN.RIGHT
    return tb


# ────────────────────────────── 框架页 ──────────────────────────────

def _fonts(tokens: Mapping[str, Any]) -> tuple[str | None, str | None]:
    """显式字体对：run 级写 latin+ea，不依赖主题字体（LibreOffice 对主题级 CJK 字体会回退宋体）。"""
    typo = theme_mod.resolve_typography(tokens)
    return typo.get("heading"), typo.get("body")


def paint_base(tokens: Mapping[str, Any], framework_spec: Mapping[str, Any]) -> Any:
    """按 token + 框架规格画 base.pptx（返回 python-pptx Presentation）。"""
    ctx = theme_mod.tokens_to_context(tokens)
    roles = ctx["semantic_roles"]
    bg, surface, ink, muted, accent, border = roles["background"], roles["surface"], roles["ink"], roles["muted"], roles["accent"], roles["border"]
    heading_font, body_font = _fonts(tokens)
    deco = tokens.get("decoration") or {}
    prs = new_presentation()
    full = [0, 0, SLIDE_W, SLIDE_H]
    top_bar = deco.get("top_bar", True)
    bar_h = float(deco.get("top_bar_height", 0.08))

    # 1) 封面
    s = add_slide(prs)
    rect(s, full, bg, name="fw:cover:bg")
    if top_bar:
        rect(s, [0, 0, SLIDE_W, bar_h], accent, name="fw:cover:bar")
    if deco.get("cover_ghost", True):
        for i, (x, y, w, h) in enumerate(((10.6, 0.9, 2.4, 2.4), (11.4, 3.6, 1.6, 1.6), (9.9, 5.6, 2.9, 0.9))):
            rect(s, [x, y, w, h], accent, radius=True, alpha=0.10, name=f"fw:cover:ghost{i}")
    text(s, [0.8, 1.55, 9.5, 0.45], "KICKER", 12, muted, bold=True, font=body_font, name="fw:cover:kicker")
    text(s, [0.8, 2.05, 11.7, 1.7], "TITLE", 40, ink, bold=True, font=heading_font, name="fw:cover:title", line_spacing=1.15)
    rect(s, [0.8, 3.9, 1.0, 0.06], accent, name="fw:cover:rule")
    text(s, [0.8, 4.15, 10.5, 0.8], "SUBTITLE", 18, muted, font=body_font, name="fw:cover:subtitle", line_spacing=1.25)
    text(s, [0.8, 6.55, 11.7, 0.4], "META", 12, muted, font=body_font, name="fw:cover:meta")

    # 2) 章节页
    s = add_slide(prs)
    rect(s, full, bg, name="fw:section:bg")
    if top_bar:
        rect(s, [0, 0, SLIDE_W, bar_h], accent, name="fw:section:bar")
    rect(s, [0, 0, 0.18, SLIDE_H], accent, name="fw:section:side")
    text(s, [0.8, 1.75, 4.5, 1.8], "00", 96, accent, bold=True, font=heading_font, name="fw:section:number")
    text(s, [0.8, 3.7, 11.7, 1.3], "TITLE", 36, ink, bold=True, font=heading_font, name="fw:section:title")
    rect(s, [0.8, 5.0, 0.8, 0.05], muted, name="fw:section:rule", alpha=0.6)

    # 3) 封底
    s = add_slide(prs)
    rect(s, full, bg, name="fw:closing:bg")
    if top_bar:
        rect(s, [0, SLIDE_H - bar_h, SLIDE_W, bar_h], accent, name="fw:closing:bar")
    text(s, [0.8, 2.7, 11.73, 1.3], "TITLE", 44, ink, bold=True, align="center", font=heading_font, name="fw:closing:title")
    rect(s, [6.17, 4.1, 1.0, 0.06], accent, name="fw:closing:rule")
    text(s, [0.8, 4.35, 11.73, 0.7], "SUBTITLE", 18, muted, align="center", font=body_font, name="fw:closing:subtitle")

    # 4) 内容页固定视觉层（chrome）：背景 + 顶栏 + 页码
    s = add_slide(prs)
    rect(s, full, bg, name="chrome:bg")
    if top_bar:
        rect(s, [0, 0, SLIDE_W, bar_h], accent, name="chrome:bar")
    slide_number(s, [12.1, 7.02, 0.55, 0.3], 11, muted, font=body_font, name="chrome:page-number")

    theme_mod.apply_theme_xml(prs, tokens)
    return prs


def shape_index_by_name(prs: Any) -> dict[int, dict[str, int]]:
    """{slide_number: {shape_name: shape_index}}——base.pptx 是确定性绘制，索引稳定。"""
    out: dict[int, dict[str, int]] = {}
    for number, slide in enumerate(prs.slides, start=1):
        out[number] = {shape.name: i for i, shape in enumerate(slide.shapes)}
    return out


def framework_slots(tokens: Mapping[str, Any], framework_spec: Mapping[str, Any], index_by_name: Mapping[int, Mapping[str, int]] | None = None) -> list[dict[str, Any]]:
    """按框架规格生成 content_slots。

    target 同时带 shape_index 与 object_id：引擎的严格文本契约只按 shape_index 追踪「已认领」
    文本框，object_id 供质量门核对索引→名称一致（防绘制顺序漂移）。
    max_chars 由几何与字号反推（再取作者上限）。
    """
    from . import budget

    heading_font, body_font = _fonts(tokens)
    order = {"cover": 1, "section": 2, "closing": 3}
    slots: list[dict[str, Any]] = []
    for page in framework_spec.get("pages", []):
        role = page["role"]
        for slot in page.get("slots", []):
            box, size = slot["box"], float(slot["size"])
            limit = budget.max_chars(float(box[2]) - 0.2, float(box[3]) - 0.1, size, lines=int(slot.get("lines", 1)))
            cap = slot.get("cap")
            if cap is not None:
                limit = min(limit, int(cap))
            object_id = f"fw:{role}:{slot['id']}"
            # 引擎 adapter.render 按 slot id 取第一个匹配项、不分 role：id 必须全局唯一 → <role>.<name>
            entry = {
                "id": f"{role}.{slot['id']}",
                "name": slot["id"],
                "page_role": role,
                "target": {"object_id": object_id},
                "bounds": {"left": box[0], "top": box[1], "width": box[2], "height": box[3]},
                "font_size": size,
                "max_chars": int(limit),
                "required": bool(slot.get("required", True)),
            }
            if slot.get("optional"):
                entry["required"] = False
            if index_by_name and role in order:
                slide_map = index_by_name.get(order[role], {})
                if object_id in slide_map:
                    entry["target"]["shape_index"] = int(slide_map[object_id])
            slots.append(entry)
    return slots


def framework_pages(framework_spec: Mapping[str, Any]) -> list[dict[str, Any]]:
    """框架页清单：role → reference_slide（与 paint_base 的页序一致：1 封面 2 章节 3 封底）。"""
    order = {"cover": 1, "section": 2, "closing": 3}
    return [
        {"id": page["role"], "role": page["role"], "reference_slide": order[page["role"]], "text_contract": {"strict": True}}
        for page in framework_spec.get("pages", [])
        if page["role"] in order
    ]


def chrome_objects(tokens: Mapping[str, Any]) -> list[str]:
    """chrome 参考页上实际绘制的形状名（按 paint_base 的绘制顺序）。

    top_bar 关闭时只有背景与页码——索引必须随之收缩，否则引擎 fixed_base 会抛
    shape index is unavailable（策略：与 paint_base 共用同一判据）。
    """
    deco = (tokens or {}).get("decoration") or {}
    names = ["chrome:bg"]
    if deco.get("top_bar", True):
        names.append("chrome:bar")
    names.append("chrome:page-number")
    return names


def chrome_base(framework_spec: Mapping[str, Any], tokens: Mapping[str, Any] | None = None, index_by_name: Mapping[int, Mapping[str, int]] | None = None) -> dict[str, Any]:
    """固定视觉层：第 4 页的背景、顶栏（可选）、页码（按名称核对，不用手写索引）。"""
    objects = chrome_objects(tokens or {})
    if index_by_name and 4 in index_by_name:
        slide_map = index_by_name[4]
        missing = [n for n in objects if n not in slide_map]
        if not missing:
            indices = [int(slide_map[n]) for n in objects]
        else:
            indices = None
    else:
        indices = None
    return {
        "chrome": {
            "safe_to_clone": True,
            "reference_slide": 4,
            "fixed_shape_indices": indices if indices is not None else list(range(len(objects))),
            "fixed_objects": objects,
            "removed_objects": [],
            "unsupported_objects": [],
        }
    }


__all__ = ["SLIDE_H", "SLIDE_W", "chrome_base", "chrome_objects", "framework_pages", "framework_slots", "new_presentation", "paint_base", "rect", "shape_index_by_name", "slide_number", "text"]
