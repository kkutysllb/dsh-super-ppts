# -*- coding: utf-8 -*-
"""12 栏网格与几何工具（纯计算，不依赖引擎）。

所有几何单位为英寸，画布固定 13.333×7.5（16:9）——与引擎 VI 边界校验一致。
"""
from __future__ import annotations

from typing import Mapping, Sequence

SLIDE_W = 13.333
SLIDE_H = 7.5
Box = dict  # {"left","top","width","height"}


def box(left: float, top: float, width: float, height: float) -> Box:
    return {"left": round(float(left), 4), "top": round(float(top), 4), "width": round(float(width), 4), "height": round(float(height), 4)}


def from_list(value: Sequence[float]) -> Box:
    return box(*value)


def safe_box(context: Mapping | None = None, margin: float = 0.65) -> Box:
    """内容安全区：优先 visual_grammar.safe_area，否则整幅减统一边距。"""
    grammar = (context or {}).get("visual_grammar") or {}
    area = grammar.get("safe_area")
    if isinstance(area, Mapping) and all(k in area for k in ("left", "top", "width", "height")):
        return box(area["left"], area["top"], area["width"], area["height"])
    return box(margin, 0.5, SLIDE_W - 2 * margin, SLIDE_H - 1.0)


def inset(target: Box, dx: float, dy: float) -> Box:
    return box(target["left"] + dx, target["top"] + dy, max(0.05, target["width"] - 2 * dx), max(0.05, target["height"] - 2 * dy))


def split_cols(target: Box, weights: Sequence[float], gap: float) -> list[Box]:
    total = float(sum(weights))
    usable = target["width"] - gap * (len(weights) - 1)
    out, x = [], target["left"]
    for w in weights:
        width = usable * float(w) / total
        out.append(box(x, target["top"], width, target["height"]))
        x += width + gap
    return out


def split_rows(target: Box, heights: Sequence[float], gap: float) -> list[Box]:
    """按给定高度自上而下切分（高度按比例缩放到可用高度）。"""
    usable = target["height"] - gap * (len(heights) - 1)
    total = float(sum(heights)) or 1.0
    out, y = [], target["top"]
    for h in heights:
        height = usable * float(h) / total
        out.append(box(target["left"], y, target["width"], height))
        y += height + gap
    return out


def grid_boxes(area: Box, n: int, *, cols=None, max_cols: int | None = None, gap: float = 0.25, min_cell_w: float | None = None) -> list[Box]:
    """把区域切成 n 个等大格子（先按行排）。cols='auto' 时在 max_cols 与最小格宽约束下取尽量少的行。"""
    n = int(n)
    if n <= 0:
        return []
    if cols in (None, "auto"):
        upper = max_cols or n
        chosen = n
        for c in range(1, upper + 1):
            width = (area["width"] - gap * (c - 1)) / c
            if min_cell_w is not None and width < min_cell_w:
                break
            chosen = c
        if chosen == 0:
            chosen = 1
        cols = chosen
    cols = max(1, min(int(cols), n))
    rows = -(-n // cols)
    cell_w = (area["width"] - gap * (cols - 1)) / cols
    cell_h = (area["height"] - gap * (rows - 1)) / rows
    out = []
    for i in range(n):
        r, c = divmod(i, cols)
        out.append(box(area["left"] + c * (cell_w + gap), area["top"] + r * (cell_h + gap), cell_w, cell_h))
    return out


def align_h(area: Box, boxes: Sequence[Box], align: str = "left") -> list[Box]:
    """在一行内按对齐方式重排多个盒子（盒子保持自身宽度）。"""
    if not boxes:
        return []
    gap = boxes[1]["left"] - boxes[0]["left"] - boxes[0]["width"] if len(boxes) > 1 else 0
    total = sum(b["width"] for b in boxes) + gap * (len(boxes) - 1)
    if align == "center":
        x = area["left"] + (area["width"] - total) / 2
    elif align == "right":
        x = area["left"] + area["width"] - total
    else:
        x = area["left"]
    out = []
    for b in boxes:
        out.append(box(x, b["top"], b["width"], b["height"]))
        x += b["width"] + gap
    return out


def band(area: Box, index: int, count: int, *, gap: float = 0.0) -> Box:
    """第 index 行（count 行均分、行间留 gap）的全宽盒子；越界自动夹到首/末行。"""
    n = max(1, int(count))
    i = max(0, min(int(index), n - 1))
    height = (area["height"] - gap * (n - 1)) / n
    return box(area["left"], area["top"] + i * (height + gap), area["width"], height)


def centered(target: Box, width: float) -> Box:
    """在 target 宽度内水平居中、给定宽度的盒子（宽度夹到 [0.05, target.width]）。"""
    w = max(0.05, min(float(target["width"]), float(width)))
    return box(target["left"] + (target["width"] - w) / 2, target["top"], w, target["height"])


def frac(area: Box, ratio: float) -> float:
    """按占比取宽/高（夹到 0..1）；funnel/pyramid 的带宽与 slide 无关，只算长度。"""
    return max(0.0, min(1.0, float(ratio)))


__all__ = ["SLIDE_H", "SLIDE_W", "align_h", "band", "box", "centered", "frac", "from_list", "grid_boxes", "inset", "safe_box", "split_cols", "split_rows"]
