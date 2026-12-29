# -*- coding: utf-8 -*-
"""版式库：JSON 骨架 → 引擎 atomic_build_plan 的确定性展开。

一个版式 = 两份契约：
- slots：LLM 的**输入契约**（字段、类型、max_chars、min/max）；
- atoms：引擎的**渲染契约**（几何、style_ref、绑定、网格 repeat、宏组件）。
LLM 永远不碰 atoms。几何由这里算，字号来自主题 atom_styles。

宏组件（kpi_card / card / bullet / step / quote / panel_list / avatar / table / matrix_cell / timeline_item / statement）
在展开时变成原生原子（text / rect / shape / native_chart），所以字级完全受主题控制，
不吃引擎内置卡片的固定字号。
"""
from __future__ import annotations

import copy
import json
import math
import re
from pathlib import Path
from typing import Any, Mapping, Sequence

from . import budget, grid

LAYOUT_SCHEMA = "ppts-layout/1.0"
PRIMITIVE_KINDS = {"text", "multiline_text", "rect", "shape", "native_chart", "code_block", "image", "photo_panel"}
TEXT_INSET_X = 0.2   # python-pptx 文本框默认左右内边距 0.1in
TEXT_INSET_Y = 0.1   # 上下 0.05in


class LayoutError(ValueError):
    pass


# ────────────────────────────── 加载与校验 ──────────────────────────────

def load_layout(path: str | Path) -> dict[str, Any]:
    with open(path, "r", encoding="utf-8") as fh:
        layout = json.load(fh)
    problems = validate_layout(layout)
    if problems:
        raise LayoutError(f"{path}: {'; '.join(problems)}")
    return layout


def load_layout_dir(directory: str | Path) -> dict[str, dict[str, Any]]:
    out: dict[str, dict[str, Any]] = {}
    directory = Path(directory)
    if not directory.is_dir():
        return out
    for path in sorted(directory.glob("*.json")):
        layout = load_layout(path)
        out[layout["id"]] = layout
    return out


def validate_layout(layout: Mapping[str, Any]) -> list[str]:
    problems: list[str] = []
    for key in ("id", "family", "variant_id", "goals", "slots", "atoms"):
        if key not in layout:
            problems.append(f"缺字段 {key}")
    if problems:
        return problems
    if layout.get("schema", LAYOUT_SCHEMA) != LAYOUT_SCHEMA:
        problems.append(f"schema 应为 {LAYOUT_SCHEMA}")
    if not isinstance(layout["goals"], list):
        problems.append("goals 应为数组")
    if not isinstance(layout["slots"], dict):
        problems.append("slots 应为对象")
    if not isinstance(layout["atoms"], list) or not layout["atoms"]:
        problems.append("atoms 应为非空数组")
    for i, atom in enumerate(layout["atoms"]):
        if not isinstance(atom, Mapping):
            problems.append(f"atoms[{i}] 应为对象")
            continue
        if "macro" in atom:
            continue
        if atom.get("kind") not in PRIMITIVE_KINDS:
            problems.append(f"atoms[{i}].kind 非法：{atom.get('kind')}")
        if "bind" not in atom and "literal" not in atom and atom.get("kind") not in {"rect", "shape"}:
            problems.append(f"atoms[{i}] 缺 bind")
        if "box" not in atom and "grid" not in atom:
            problems.append(f"atoms[{i}] 缺 box/grid")
    return problems


# ────────────────────────────── 取值 ──────────────────────────────

def resolve_path(values: Mapping[str, Any], path: str | None) -> Any:
    """'slots.title' / 'slots.items' → 值；顶层槽位名即 slots 下一级。"""
    if not path:
        return None
    parts = [p for p in str(path).split(".") if p]
    if parts and parts[0] == "slots":
        parts = parts[1:]
    node: Any = values
    for part in parts:
        if isinstance(node, Mapping) and part in node:
            node = node[part]
        else:
            return None
    return node


def top_slot(path: str | None) -> str | None:
    parts = [p for p in str(path or "").split(".") if p]
    if parts and parts[0] == "slots":
        parts = parts[1:]
    return parts[0] if parts else None


def _empty(value: Any) -> bool:
    return value is None or (isinstance(value, str) and not value.strip()) or (isinstance(value, (list, dict, tuple)) and not value)


# ────────────────────────────── 展开器 ──────────────────────────────

class _Expander:
    def __init__(self, layout: Mapping[str, Any], values: Mapping[str, Any], styles: Mapping[str, Any]):
        self.layout = layout
        self.values = dict(values or {})
        self.styles = dict(styles or {})
        self.atoms: list[dict[str, Any]] = []
        self.issues: list[dict[str, Any]] = []
        self.relations: dict[str, set[str]] = {}

    # 公共：登记一个原子
    def emit(self, atom_id: str, kind: str, bounds: Mapping[str, float], *, style_ref: str | None = None, style: Mapping[str, Any] | None = None, data: Any = None, z: int = 0, slot: str | None = None, check_fit: bool = True) -> dict[str, Any]:
        merged_style: dict[str, Any] = {}
        if style_ref:
            base = self.styles.get(style_ref)
            if base is None:
                raise LayoutError(f"atom_styles 缺少 {style_ref}（版式 {self.layout.get('id')}）")
            merged_style.update(copy.deepcopy(base))
        if style:
            merged_style.update(copy.deepcopy(dict(style)))
        atom = {
            "id": atom_id,
            "kind": kind,
            "geometry": dict(bounds),
            "z_index": z,
        }
        if merged_style:
            atom["style_ref"] = style_ref
            atom["style"] = merged_style
        if data is not None:
            atom["data"] = data
        if kind in {"text", "multiline_text"} and data and check_fit:
            self._check_fit(atom_id, str(data) if kind == "text" else "\n".join(map(str, data)), bounds, merged_style)
        self.atoms.append(atom)
        if slot:
            self.relations.setdefault(slot, set()).add(atom_id)
        return atom

    def _check_fit(self, atom_id: str, text: str, bounds: Mapping[str, float], style: Mapping[str, Any]) -> None:
        font = float(style.get("font_size", 14))
        width = float(bounds["width"]) - TEXT_INSET_X
        height = float(bounds["height"]) - TEXT_INSET_Y
        if width <= 0 or height <= 0:
            self.issues.append({"code": "degenerate_box", "atom": atom_id, "message": f"{atom_id} 几何退化"})
            return
        total_h = 0.0
        for line in text.split("\n"):
            lines = budget.lines_needed(line, font, width)
            total_h += lines * font * budget.LINE_SPACING / 72
        if total_h > height + 0.03:
            self.issues.append({
                "code": "estimated_overflow",
                "atom": atom_id,
                "message": f"{atom_id}：按 {font:g}pt 估算需 {total_h:.2f}in，盒高 {height:.2f}in（请精炼文案或换版式，不要缩字号）",
                "needed_in": round(total_h, 2),
                "box_in": round(height, 2),
            })

    # 原子
    def primitive(self, spec: Mapping[str, Any]) -> None:
        kind = spec["kind"]
        value = resolve_path(self.values, spec.get("bind"))
        optional = bool(spec.get("optional"))
        if "literal" in spec:
            value = spec["literal"]
        if _empty(value):
            if kind in {"rect", "shape"} and not spec.get("bind"):
                value = True
            elif optional:
                return
            else:
                self.issues.append({"code": "missing_required", "slot": spec.get("bind"), "message": f"原子 {spec['id']} 的绑定 {spec.get('bind')} 为空"})
                return
        bounds = grid.from_list(spec["box"]) if "box" in spec else grid.safe_box()
        slot = top_slot(spec.get("bind"))
        data: Any = value
        if kind in {"rect", "shape"} and not spec.get("bind"):
            data = None
        if kind == "multiline_text" and isinstance(value, str):
            data = [line for line in value.split("\n") if line.strip()]
        if kind in {"image", "photo_panel"} and isinstance(value, Mapping):
            data = value.get("path") or value.get("url")
        if "literal" in spec:
            data = spec["literal"]
        self.emit(spec["id"], kind, bounds, style_ref=spec.get("style_ref"), style=spec.get("style"), data=data, z=int(spec.get("z", 0)), slot=slot)

    # 宏
    def macro(self, spec: Mapping[str, Any]) -> None:
        name = spec["macro"]
        handler = MACROS.get(name)
        if handler is None:
            raise LayoutError(f"未知宏 {name}（版式 {self.layout.get('id')}）")
        handler(self, spec)

    def boxes_for(self, spec: Mapping[str, Any], n: int) -> list[dict[str, float]]:
        cfg = spec.get("grid") or {}
        area = grid.from_list(cfg.get("box") or spec["box"])
        cols = cfg.get("cols", "auto")
        if isinstance(cols, str) and cols.isdigit():
            cols = int(cols)
        return grid.grid_boxes(area, n, cols=cols, max_cols=cfg.get("max_cols"), gap=float(cfg.get("gap", 0.25)), min_cell_w=cfg.get("min_cell_w"))

    def items(self, spec: Mapping[str, Any]) -> list[Any]:
        value = resolve_path(self.values, spec.get("bind"))
        if _empty(value):
            if spec.get("optional"):
                return []
            self.issues.append({"code": "missing_required", "slot": spec.get("bind"), "message": f"宏 {spec['id']} 的绑定 {spec.get('bind')} 为空"})
            return []
        if not isinstance(value, (list, tuple)):
            value = [value]
        return list(value)

    def field(self, item: Any, key: str | None) -> Any:
        if key is None:
            return None
        if isinstance(item, Mapping):
            return item.get(key)
        return item if key == "value" else None

    def style(self, name: str, overrides: Mapping[str, Any] | None = None) -> tuple[str, dict[str, Any]]:
        return name, dict(overrides or {})


def _rows(area: dict[str, float], heights: Sequence[float], gap: float) -> list[dict[str, float]]:
    return grid.split_rows(area, heights, gap)


# ── 宏实现 ──────────────────────────────────────────────

def _pad(b: dict[str, float], dx: float, dy: float) -> dict[str, float]:
    return grid.inset(b, dx, dy)


def macro_kpi_card(x: _Expander, spec: Mapping[str, Any]) -> None:
    items = x.items(spec)
    boxes = x.boxes_for(spec, len(items))
    fields = spec.get("fields") or {}
    pad = 0.22
    for i, (item, b) in enumerate(zip(items, boxes)):
        aid = f"{spec['id']}-{i}"
        x.emit(f"{aid}.panel", "shape", b, style_ref="panel.card", z=0, slot=top_slot(spec.get("bind")))
        bar = grid.box(b["left"], b["top"], b["width"], 0.07)
        x.emit(f"{aid}.bar", "rect", bar, style_ref="rule.accent", z=1)
        inner = _pad(b, pad, 0.18)
        number = x.field(item, fields.get("number", "number")) or ""
        label = x.field(item, fields.get("label", "label")) or ""
        trend = x.field(item, fields.get("trend", "trend")) or ""
        up = x.field(item, fields.get("trend_up", "trend_up"))
        up = True if up is None else bool(up)
        num_style = "kpi.number" if (fields.get("number_accent", True)) else "kpi.number.ink"
        x.emit(f"{aid}.number", "text", grid.box(inner["left"], inner["top"], inner["width"], 0.62), style_ref=num_style, data=str(number), z=2)
        label_h = inner["height"] - 0.62 - (0.3 if trend else 0) - 0.1
        x.emit(f"{aid}.label", "text", grid.box(inner["left"], inner["top"] + 0.66, inner["width"], max(0.3, label_h)), style_ref="kpi.label", data=str(label), z=2)
        if trend:
            x.emit(f"{aid}.trend", "text", grid.box(inner["left"], inner["top"] + inner["height"] - 0.32, inner["width"], 0.3), style_ref="kpi.trend" if up else "kpi.trend.down", data=str(trend), z=2, style={"align": "left"})


def macro_card(x: _Expander, spec: Mapping[str, Any]) -> None:
    items = x.items(spec)
    boxes = x.boxes_for(spec, len(items))
    fields = spec.get("fields") or {}
    pad = 0.25
    for i, (item, b) in enumerate(zip(items, boxes)):
        aid = f"{spec['id']}-{i}"
        x.emit(f"{aid}.panel", "shape", b, style_ref=spec.get("panel_style", "panel.card"), z=0, slot=top_slot(spec.get("bind")))
        inner = _pad(b, pad, 0.22)
        heading = x.field(item, fields.get("heading", "heading")) or ""
        body = x.field(item, fields.get("body", "body")) or ""
        number = x.field(item, fields.get("number", "number"))
        top = inner["top"]
        if number:
            x.emit(f"{aid}.num", "text", grid.box(inner["left"], top, inner["width"], 0.5), style_ref="kicker", data=str(number), z=2)
            top += 0.5
        x.emit(f"{aid}.heading", "text", grid.box(inner["left"], top, inner["width"], 0.42), style_ref=spec.get("heading_style", "card.heading"), data=str(heading), z=2)
        if body:
            x.emit(f"{aid}.body", "text", grid.box(inner["left"], top + 0.46, inner["width"], max(0.3, inner["top"] + inner["height"] - top - 0.5)), style_ref="card.body", data=str(body), z=2)


def macro_bullet(x: _Expander, spec: Mapping[str, Any]) -> None:
    items = x.items(spec)
    area = grid.from_list((spec.get("grid") or {}).get("box") or spec["box"])
    cfg = spec.get("grid") or {}
    cols = int(cfg.get("cols", 1))
    rows = math.ceil(len(items) / cols) if items else 0
    gap = float(cfg.get("gap", 0.18))
    cells = grid.grid_boxes(area, len(items), cols=cols, gap=gap)
    rows = math.ceil(len(items) / cols) if items else 0
    max_row = float(cfg.get("max_row", 0.85))
    row_h = min(max_row, (area["height"] - gap * (rows - 1)) / rows) if rows else max_row
    for i, c in enumerate(cells):
        r, _ = divmod(i, cols)
        c["height"] = round(row_h, 4)
        c["top"] = round(area["top"] + r * (row_h + gap), 4)
    marker = 0.12
    for i, (item, b) in enumerate(zip(items, cells)):
        aid = f"{spec['id']}-{i}"
        is_obj = isinstance(item, Mapping)
        heading = x.field(item, "heading" if is_obj else "value") or ""
        body = x.field(item, "body") if is_obj else None
        r, _ = divmod(i, cols)
        x.emit(f"{aid}.marker", "shape", grid.box(b["left"], b["top"] + 0.11, marker, marker), style_ref="bullet.marker", z=1, slot=top_slot(spec.get("bind")))
        tx = b["left"] + marker + 0.18
        tw = b["width"] - marker - 0.18
        if body:
            x.emit(f"{aid}.heading", "text", grid.box(tx, b["top"], tw, 0.42), style_ref="bullet.heading", data=str(heading), z=2)
            x.emit(f"{aid}.body", "text", grid.box(tx, b["top"] + 0.44, tw, max(0.3, b["height"] - 0.48)), style_ref="card.body", data=str(body), z=2)
        else:
            x.emit(f"{aid}.text", "text", grid.box(tx, b["top"], tw, b["height"]), style_ref="bullet.text", data=str(heading), z=2)


def macro_step(x: _Expander, spec: Mapping[str, Any]) -> None:
    items = x.items(spec)
    boxes = x.boxes_for(spec, len(items))
    fields = spec.get("fields") or {}
    pad = 0.22
    for i, (item, b) in enumerate(zip(items, boxes)):
        aid = f"{spec['id']}-{i}"
        if spec.get("panel", True):
            x.emit(f"{aid}.panel", "shape", b, style_ref=spec.get("panel_style", "panel.card"), z=0, slot=top_slot(spec.get("bind")))
        inner = _pad(b, pad, 0.2)
        number = x.field(item, fields.get("number", "number")) or f"{i + 1:02d}"
        title = x.field(item, fields.get("title", "title")) or ""
        body = x.field(item, fields.get("body", "body")) or ""
        d = 0.42
        x.emit(f"{aid}.badge", "shape", grid.box(inner["left"], inner["top"], d, d), style_ref=spec.get("badge_style", "step.badge"), z=1)
        x.emit(f"{aid}.num", "text", grid.box(inner["left"], inner["top"] + 0.08, d, 0.28), style_ref=spec.get("number_style", "step.number"), data=str(number), z=2)
        x.emit(f"{aid}.title", "text", grid.box(inner["left"], inner["top"] + d + 0.1, inner["width"], 0.42), style_ref="step.title", data=str(title), z=2)
        if body:
            x.emit(f"{aid}.body", "text", grid.box(inner["left"], inner["top"] + d + 0.54, inner["width"], max(0.3, inner["height"] - d - 0.6)), style_ref="step.body", data=str(body), z=2)
        if spec.get("arrows") and i < len(boxes) - 1:
            nb = boxes[i + 1]
            same_row = abs(nb["top"] - b["top"]) < 0.01
            if same_row:
                gap_w = nb["left"] - (b["left"] + b["width"])
                aw = max(0.18, min(0.42, gap_w * 0.7))
                x.emit(f"{aid}.arrow", "shape", grid.box(b["left"] + b["width"] + (gap_w - aw) / 2, b["top"] + b["height"] / 2 - 0.11, aw, 0.22), style_ref="flow.arrow", z=1)


def macro_timeline_item(x: _Expander, spec: Mapping[str, Any]) -> None:
    """横向时间线：轴线由宏自己画，line_y 是点/线/标签的单一真源（日期在上、标签与说明在下）。"""
    items = x.items(spec)
    boxes = x.boxes_for(spec, len(items))
    if not boxes:
        return
    fields = spec.get("fields") or {}
    area = grid.from_list((spec.get("grid") or {}).get("box") or spec["box"])
    cy = float(spec.get("line_y", area["top"] + area["height"] * 0.45))
    x.emit(f"{spec['id']}.line", "rect", grid.box(area["left"], cy - 0.015, area["width"], 0.03), style_ref="rule.line", z=0)
    d = 0.22
    for i, (item, b) in enumerate(zip(items, boxes)):
        aid = f"{spec['id']}-{i}"
        date = x.field(item, fields.get("date", "date")) or ""
        label = x.field(item, fields.get("label", "label")) or ""
        body = x.field(item, fields.get("body", "body")) or ""
        cx = b["left"] + b["width"] / 2
        x.emit(f"{aid}.dot", "shape", grid.box(cx - d / 2, cy - d / 2, d, d), style_ref="timeline.dot", z=2, slot=top_slot(spec.get("bind")))
        if date:
            x.emit(f"{aid}.date", "text", grid.box(cx - b["width"] / 2, cy - 0.55, b["width"], 0.35), style_ref="timeline.date", data=str(date), z=2, style={"align": "center"})
        if label:
            x.emit(f"{aid}.label", "text", grid.box(cx - b["width"] / 2, cy + 0.25, b["width"], 0.38), style_ref="timeline.label", data=str(label), z=2, style={"align": "center"})
        if body:
            x.emit(f"{aid}.body", "text", grid.box(cx - b["width"] / 2, cy + 0.66, b["width"], 0.45), style_ref="timeline.body", data=str(body), z=2, style={"align": "center"})


def macro_quote(x: _Expander, spec: Mapping[str, None] | Mapping[str, Any]) -> None:
    value = resolve_path(x.values, spec.get("bind"))
    if _empty(value):
        if spec.get("optional"):
            return
        x.issues.append({"code": "missing_required", "slot": spec.get("bind"), "message": f"宏 {spec['id']} 的绑定 {spec.get('bind')} 为空"})
        return
    text = value.get("text", "") if isinstance(value, Mapping) else str(value)
    attr = value.get("attr", "") if isinstance(value, Mapping) else ""
    b = grid.from_list(spec["box"])
    center = bool(spec.get("center"))
    slot = top_slot(spec.get("bind"))
    # 引号码 48pt：盒高 1.0in 才不被裁切估算判溢出；居中版式引号在正文正上方，左版式在正文左侧
    mark_x = b["left"] + b["width"] / 2 - 0.5 if center else b["left"]
    x.emit(f"{spec['id']}.mark", "text", grid.box(mark_x, b["top"] - 0.05, 1.0, 1.0), style_ref="quote.mark", data="“", z=1, check_fit=False, style={"align": "center" if center else "left"})
    tx = b["left"] if center else b["left"] + 1.05
    tw = b["width"] if center else b["width"] - 1.05
    text_top = b["top"] + (0.85 if center else 0.15)
    x.emit(f"{spec['id']}.text", "text", grid.box(tx, text_top, tw, b["height"] - (0.85 if center else 0.15) - (0.5 if attr else 0.1)), style_ref="quote.text.center" if center else "quote.text", data=str(text), z=2, slot=slot)
    if attr:
        x.emit(f"{spec['id']}.attr", "text", grid.box(tx, b["top"] + b["height"] - 0.5, tw, 0.35), style_ref="quote.attr.center" if center else "quote.attr", data=f"— {attr}" if attr else "", z=2)


def macro_panel_list(x: _Expander, spec: Mapping[str, Any]) -> None:
    value = resolve_path(x.values, spec.get("bind"))
    if _empty(value) or not isinstance(value, Mapping):
        x.issues.append({"code": "missing_required", "slot": spec.get("bind"), "message": f"宏 {spec['id']} 需要对象 {{heading, points[]}}"})
        return
    b = grid.from_list(spec["box"])
    slot = top_slot(spec.get("bind"))
    x.emit(f"{spec['id']}.panel", "shape", b, style_ref=spec.get("panel_style", "panel.card"), z=0, slot=slot)
    inner = _pad(b, 0.3, 0.25)
    heading = value.get("heading", "")
    points = [p for p in (value.get("points") or []) if p]
    x.emit(f"{spec['id']}.heading", "text", grid.box(inner["left"], inner["top"], inner["width"], 0.5), style_ref=spec.get("heading_style", "card.heading"), data=str(heading), z=2)
    x.emit(f"{spec['id']}.heading.rule", "rect", grid.box(inner["left"], inner["top"] + 0.56, 0.5, 0.05), style_ref="rule.accent", z=1)
    list_top = inner["top"] + 0.78
    list_area = grid.box(inner["left"], list_top, inner["width"], max(0.3, inner["top"] + inner["height"] - list_top))
    sub = {"id": spec["id"], "bind": None, "macro": "bullet", "optional": True, "grid": {"box": [list_area["left"], list_area["top"], list_area["width"], list_area["height"]], "cols": 1, "gap": 0.22, "max_row": 0.6}}
    saved = x.values
    x.values = {**(saved or {}), "__points__": points}
    sub["bind"] = "__points__"
    macro_bullet(x, sub)
    x.values = saved


def macro_avatar(x: _Expander, spec: Mapping[str, Any]) -> None:
    items = x.items(spec)
    boxes = x.boxes_for(spec, len(items))
    fields = spec.get("fields") or {}
    for i, (item, b) in enumerate(zip(items, boxes)):
        aid = f"{spec['id']}-{i}"
        name = x.field(item, fields.get("name", "name")) or ""
        role = x.field(item, fields.get("role", "role")) or ""
        initials = x.field(item, fields.get("initials", "initials")) or (name[:1] if name else "")
        d = min(1.1, b["width"] * 0.6, b["height"] * 0.55)
        cx = b["left"] + b["width"] / 2
        accent = bool(spec.get("accent"))
        x.emit(f"{aid}.circle", "shape", grid.box(cx - d / 2, b["top"], d, d), style_ref="avatar.circle.accent" if accent else "avatar.circle", z=0, slot=top_slot(spec.get("bind")))
        x.emit(f"{aid}.initials", "text", grid.box(cx - d / 2, b["top"] + d / 2 - 0.22, d, 0.44), style_ref="avatar.initials.ink" if accent else "avatar.initials", data=str(initials), z=2, style={"align": "center"})
        x.emit(f"{aid}.name", "text", grid.box(b["left"], b["top"] + d + 0.15, b["width"], 0.38), style_ref="avatar.name", data=str(name), z=2, style={"align": "center"})
        if role:
            x.emit(f"{aid}.role", "text", grid.box(b["left"], b["top"] + d + 0.55, b["width"], 0.32), style_ref="avatar.role", data=str(role), z=2, style={"align": "center"})


def macro_table(x: _Expander, spec: Mapping[str, Any]) -> None:
    value = resolve_path(x.values, spec.get("bind"))
    if not isinstance(value, Mapping) or not value.get("columns"):
        x.issues.append({"code": "missing_required", "slot": spec.get("bind"), "message": f"宏 {spec['id']} 需要 {{columns[], rows[][]}}"})
        return
    columns = list(value["columns"])
    rows = [list(r) for r in (value.get("rows") or [])]
    b = grid.from_list(spec["box"])
    slot = top_slot(spec.get("bind"))
    n_rows = len(rows) + 1
    row_h = b["height"] / n_rows
    col_ws = grid.split_cols(b, [1] * len(columns), 0)
    for c, w in enumerate(col_ws):
        x.emit(f"{spec['id']}.h{c}.bg", "rect", grid.box(w["left"], b["top"], w["width"], row_h), style_ref="table.header.bg", z=0)
        x.emit(f"{spec['id']}.h{c}", "text", grid.box(w["left"] + 0.12, b["top"] + 0.04, w["width"] - 0.24, row_h - 0.08), style_ref="table.header", data=str(columns[c]), z=1, slot=slot)
    for r, row in enumerate(rows):
        y = b["top"] + row_h * (r + 1)
        for c, w in enumerate(col_ws):
            cell = row[c] if c < len(row) else ""
            x.emit(f"{spec['id']}.r{r}c{c}.bg", "rect", grid.box(w["left"], y, w["width"], row_h), style_ref="table.cell.bg" if r % 2 == 0 else "panel.bg", z=0)
            x.emit(f"{spec['id']}.r{r}c{c}", "text", grid.box(w["left"] + 0.12, y + 0.04, w["width"] - 0.24, row_h - 0.08), style_ref="table.cell", data=str(cell), z=1, slot=slot)


def macro_matrix_cell(x: _Expander, spec: Mapping[str, Any]) -> None:
    items = x.items(spec)
    boxes = x.boxes_for(spec, len(items))
    fields = spec.get("fields") or {}
    for i, (item, b) in enumerate(zip(items, boxes)):
        aid = f"{spec['id']}-{i}"
        heading = x.field(item, fields.get("heading", "heading")) or ""
        body = x.field(item, fields.get("body", "body")) or ""
        x.emit(f"{aid}.panel", "shape", b, style_ref=spec.get("panel_style", "panel.outlined"), z=0, slot=top_slot(spec.get("bind")))
        inner = _pad(b, 0.22, 0.18)
        x.emit(f"{aid}.heading", "text", grid.box(inner["left"], inner["top"], inner["width"], 0.4), style_ref="matrix.cell.heading", data=str(heading), z=2)
        if body:
            x.emit(f"{aid}.body", "text", grid.box(inner["left"], inner["top"] + 0.44, inner["width"], max(0.3, inner["height"] - 0.5)), style_ref="matrix.cell.body", data=str(body), z=2)


def macro_statement(x: _Expander, spec: Mapping[str, Any]) -> None:
    value = resolve_path(x.values, spec.get("bind"))
    if _empty(value):
        x.issues.append({"code": "missing_required", "slot": spec.get("bind"), "message": f"宏 {spec['id']} 的绑定为空"})
        return
    b = grid.from_list(spec["box"])
    center = bool(spec.get("center"))
    sub = resolve_path(x.values, spec.get("sub_bind"))
    x.emit(f"{spec['id']}.rule", "rect", grid.box(b["left"], b["top"], 0.6, 0.06), style_ref="rule.accent", z=1)
    x.emit(f"{spec['id']}.text", "text", grid.box(b["left"], b["top"] + 0.25, b["width"], b["height"] - (0.8 if sub else 0.3)), style_ref="statement.center" if center else "statement", data=str(value), z=2, slot=top_slot(spec.get("bind")))
    if sub:
        x.emit(f"{spec['id']}.sub", "text", grid.box(b["left"], b["top"] + b["height"] - 0.5, b["width"], 0.4), style_ref="subtitle", data=str(sub), z=2, slot=top_slot(spec.get("sub_bind")))


def _first_number(value: Any, default: float = 0.0) -> float:
    """从「+18%」「12,800 万元」这类展示值里取首个数字；取不到用 default。"""
    match = re.search(r"-?\d+(?:[.,]\d+)?", str(value if value is not None else "").replace(",", ""))
    if not match:
        return default
    try:
        return float(match.group(0))
    except ValueError:
        return default


def macro_funnel(x: _Expander, spec: Mapping[str, Any]) -> None:
    """漏斗：居中色带，宽度随 value 数字缩小（最窄 36%，保证 label 放得下）。"""
    items = x.items(spec)
    if not items:
        return
    fields = spec.get("fields") or {}
    area = grid.from_list(spec["box"])
    gap = float(spec.get("gap", 0.14))
    slot = top_slot(spec.get("bind"))
    n = len(items)
    row_h = (area["height"] - gap * (n - 1)) / n
    values = [max(0.0, _first_number(x.field(it, fields.get("value", "value")))) for it in items]
    peak = max(values) or 1.0
    for i, it in enumerate(items):
        aid = f"{spec['id']}-{i}"
        width = area["width"] * (0.36 + 0.64 * (values[i] / peak))
        band = grid.centered(grid.box(area["left"], area["top"] + i * (row_h + gap), area["width"], row_h), width)
        x.emit(f"{aid}.band", "shape", band, style_ref="band.bg", z=0, slot=slot)
        label = str(x.field(it, fields.get("label", "label")) or "")
        value = str(x.field(it, fields.get("value", "value")) or "")
        note = str(x.field(it, fields.get("note", "note")) or "")
        x.emit(f"{aid}.label", "text", grid.box(band["left"] + 0.12, band["top"] + 0.04, max(0.8, band["width"] * 0.45 - 0.14), 0.32), style_ref="band.label", data=label, z=1)
        if note:
            x.emit(f"{aid}.note", "text", grid.box(band["left"] + 0.12, band["top"] + 0.36, max(0.8, band["width"] * 0.45 - 0.14), 0.3), style_ref="band.note", data=note, z=1)
        x.emit(f"{aid}.value", "text", grid.box(band["left"] + band["width"] * 0.45, band["top"] + 0.06, max(0.8, band["width"] * 0.55 - 0.14), max(0.32, row_h - 0.12)), style_ref="band.value", data=value, z=1)


def macro_pyramid(x: _Expander, spec: Mapping[str, Any]) -> None:
    """金字塔：顶层最窄的居中色带（accent 与描边交替），label 左 / body 右。"""
    items = x.items(spec)
    if not items:
        return
    fields = spec.get("fields") or {}
    area = grid.from_list(spec["box"])
    gap = float(spec.get("gap", 0.12))
    slot = top_slot(spec.get("bind"))
    n = len(items)
    row_h = (area["height"] - gap * (n - 1)) / n
    for i, it in enumerate(items):
        aid = f"{spec['id']}-{i}"
        ratio = i / (n - 1) if n > 1 else 1.0
        width = area["width"] * (0.46 + 0.54 * ratio)
        band = grid.centered(grid.box(area["left"], area["top"] + i * (row_h + gap), area["width"], row_h), width)
        filled = i % 2 == 0
        x.emit(f"{aid}.band", "shape", band, style_ref="band.bg" if filled else "band.outline", z=0, slot=slot)
        suffix = "" if filled else ".ink"
        label = str(x.field(it, fields.get("label", "label")) or "")
        body = str(x.field(it, fields.get("body", "body")) or "")
        box_h = max(0.32, row_h - 0.12)
        x.emit(f"{aid}.label", "text", grid.box(band["left"] + 0.12, band["top"] + 0.06, max(0.8, band["width"] * 0.42 - 0.14), box_h), style_ref=f"band.label{suffix}", data=label, z=1)
        if body:
            x.emit(f"{aid}.body", "text", grid.box(band["left"] + band["width"] * 0.42, band["top"] + 0.06, max(0.8, band["width"] * 0.58 - 0.14), box_h), style_ref="band.note.ink" if not filled else "band.note", style={"align": "left"}, data=body, z=1)


def macro_swot(x: _Expander, spec: Mapping[str, Any]) -> None:
    """SWOT 2×2：四张卡片（accent 标题）+ 可选结论行由布局另挂文本原子。"""
    items = x.items(spec)
    boxes = x.boxes_for(spec, len(items))
    fields = spec.get("fields") or {}
    for i, (item, b) in enumerate(zip(items, boxes)):
        aid = f"{spec['id']}-{i}"
        heading = x.field(item, fields.get("heading", "heading")) or ""
        body = x.field(item, fields.get("body", "body")) or ""
        x.emit(f"{aid}.panel", "shape", b, style_ref=spec.get("panel_style", "panel.card"), z=0, slot=top_slot(spec.get("bind")))
        inner = _pad(b, 0.26, 0.2)
        x.emit(f"{aid}.bar", "rect", grid.box(inner["left"], inner["top"], 0.45, 0.05), style_ref="rule.accent", z=1)
        x.emit(f"{aid}.heading", "text", grid.box(inner["left"], inner["top"] + 0.12, inner["width"], 0.42), style_ref="card.heading.accent", data=str(heading), z=2)
        if body:
            x.emit(f"{aid}.body", "text", grid.box(inner["left"], inner["top"] + 0.62, inner["width"], max(0.3, inner["height"] - 0.66)), style_ref="matrix.cell.body", data=str(body), z=2)


def macro_gantt(x: _Expander, spec: Mapping[str, Any]) -> None:
    """甘特：左任务名 + 顶部期间头 + 网格 + 色条/进度覆盖 + 右侧负责人列。"""
    value = resolve_path(x.values, spec.get("bind"))
    if not isinstance(value, Mapping):
        x.issues.append({"code": "missing_required", "slot": spec.get("bind"), "message": f"宏 {spec['id']} 需要对象 {{periods[], tasks[], takeaway?}}"})
        return
    periods = [str(p) for p in (value.get("periods") or []) if p]
    tasks = [t for t in (value.get("tasks") or []) if isinstance(t, Mapping)]
    if not periods or not tasks:
        x.issues.append({"code": "missing_required", "slot": spec.get("bind"), "message": f"宏 {spec['id']} 的 periods/tasks 为空"})
        return
    area = grid.from_list(spec["box"])
    slot = top_slot(spec.get("bind"))
    n = len(periods)
    label_w = float(spec.get("label_w", 2.8))
    owner_w = float(spec.get("owner_w", 1.0)) if spec.get("owner_w", 1.0) else 0.0
    head_h = float(spec.get("head_h", 0.42))
    bar_left = area["left"] + label_w
    bar_w = area["width"] - label_w - owner_w
    col_w = bar_w / n
    bar_top = area["top"] + head_h
    bar_h_all = area["height"] - head_h
    rows = len(tasks)
    row_h = bar_h_all / max(1, rows)
    # 顶部期间头 + 竖向网格线
    for j, period in enumerate(periods):
        px = bar_left + j * col_w
        x.emit(f"{spec['id']}.p{j}", "text", grid.box(px, area["top"], col_w, head_h - 0.04), style_ref="gantt.period", data=period, z=1, style={"align": "center"})
        if j > 0:
            x.emit(f"{spec['id']}.grid{j}", "rect", grid.box(px - 0.005, bar_top, 0.01, bar_h_all), style_ref="gantt.grid", z=0)
    x.emit(f"{spec['id']}.grid0", "rect", grid.box(bar_left, bar_top, bar_w, 0.012), style_ref="gantt.grid", z=0)
    for i, task in enumerate(tasks):
        y = bar_top + i * row_h
        name = str(task.get("name") or "")
        owner = str(task.get("owner") or "")
        start_raw, end_raw = task.get("start"), task.get("end")
        try:
            start = int(start_raw if start_raw is not None else 1)
            end = int(end_raw if end_raw is not None else start)
        except (TypeError, ValueError):
            start, end = 1, 1
        if start < 1 or start > n or end < 1 or end > n or end < start:
            x.issues.append({"code": "gantt_range", "slot": spec.get("bind"), "message": f"任务「{name}」的 start={start_raw} / end={end_raw} 越界（期间数 {n}，要求 1≤start≤end≤{n}）"})
            start = max(1, min(n, start)); end = max(start, min(n, end))
        try:
            progress = float(task.get("progress") if task.get("progress") is not None else 0)
        except (TypeError, ValueError):
            progress = 0.0
        if progress < 0 or progress > 100:
            x.issues.append({"code": "gantt_range", "slot": spec.get("bind"), "message": f"任务「{name}」的 progress={task.get('progress')} 越界（0–100）"})
            progress = max(0.0, min(100.0, progress))
        row_box_h = min(0.4, max(0.32, row_h - 0.1))
        x.emit(f"{spec['id']}-{i}.name", "text", grid.box(area["left"], y + (row_h - row_box_h) / 2, label_w - 0.12, row_box_h), style_ref="gantt.task", data=name, z=1, slot=slot)
        bx = bar_left + (start - 1) * col_w
        bw = (end - start + 1) * col_w - 0.06
        bar_top_y = y + row_h / 2 - 0.15
        x.emit(f"{spec['id']}-{i}.bar", "shape", grid.box(bx + 0.03, bar_top_y, max(0.1, bw), 0.3), style_ref="gantt.bar", z=2)
        if progress > 0:
            pw = max(0.04, (bw - 0.02) * min(progress, 100.0) / 100.0)
            x.emit(f"{spec['id']}-{i}.progress", "rect", grid.box(bx + 0.04, bar_top_y + 0.16, min(pw, max(0.04, bw - 0.02)), 0.12), style_ref="gantt.bar.progress", z=3)
        if owner and owner_w > 0:
            x.emit(f"{spec['id']}-{i}.owner", "text", grid.box(bar_left + bar_w + 0.08, y + (row_h - row_box_h) / 2, owner_w - 0.08, row_box_h), style_ref="gantt.owner", data=owner, z=1)


def macro_persona(x: _Expander, spec: Mapping[str, Any]) -> None:
    """人物卡：左头像/照片 + 姓名角色定位，右侧「痛点 / 期望」两栏要点。"""
    persona = resolve_path(x.values, spec.get("bind"))
    if not isinstance(persona, Mapping):
        x.issues.append({"code": "missing_required", "slot": spec.get("bind"), "message": f"宏 {spec['id']} 需要对象 persona {{name, role?, tagline?, initials?, image?}}"})
        return
    slot = top_slot(spec.get("bind"))
    box = grid.from_list(spec["box"])
    x.emit(f"{spec['id']}.panel", "shape", box, style_ref=spec.get("panel_style", "panel.card"), z=0, slot=slot)
    avatar = 1.25
    ax = box["left"] + (box["width"] - avatar) / 2
    ay = box["top"] + 0.3
    image = persona.get("image")
    if image:
        x.emit(f"{spec['id']}.photo", "photo_panel", grid.box(ax, ay, avatar, avatar), style_ref=None, style=None, data=str(image), z=1)
    else:
        x.emit(f"{spec['id']}.avatar", "shape", grid.box(ax, ay, avatar, avatar), style_ref="avatar.circle.accent", z=1)
        initials = str(persona.get("initials") or str(persona.get("name") or "")[:1])
        x.emit(f"{spec['id']}.initials", "text", grid.box(ax, ay + avatar / 2 - 0.26, avatar, 0.52), style_ref="avatar.initials.ink", data=initials, z=2, style={"align": "center"})
    tw = max(0.8, box["width"] - 0.6)
    tx = box["left"] + 0.3
    name = str(persona.get("name") or "")
    role = str(persona.get("role") or "")
    tagline = str(persona.get("tagline") or "")
    x.emit(f"{spec['id']}.name", "text", grid.box(tx, ay + avatar + 0.06, tw, 0.44), style_ref="persona.name", data=name, z=2, style={"align": "center"})
    if role:
        x.emit(f"{spec['id']}.role", "text", grid.box(tx, ay + avatar + 0.52, tw, 0.38), style_ref="persona.role", data=role, z=2, style={"align": "center"})
    if tagline:
        tag_top = ay + avatar + 0.98
        tag_h = max(0.5, box["top"] + box["height"] - 0.28 - tag_top)
        x.emit(f"{spec['id']}.tagline", "text", grid.box(tx, tag_top, tw, tag_h), style_ref="persona.tagline", data=tagline, z=2)
    # 右侧两栏
    right_left = box["left"] + box["width"] + 0.26
    right_w = grid.SLIDE_W - 0.8 - right_left
    gap = 0.26
    col_w = (right_w - gap) / 2
    for key, literal, label in (("pains", spec.get("pains_label", "痛点"), "pains"), ("gains", spec.get("gains_label", "期望"), "gains")):
        col = grid.box(right_left + (0 if key == "pains" else col_w + gap), box["top"], col_w, box["height"])
        x.emit(f"{spec['id']}.{label}.panel", "shape", col, style_ref=spec.get("list_style", "panel.outlined"), z=0)
        inner = _pad(col, 0.26, 0.22)
        x.emit(f"{spec['id']}.{label}.heading", "text", grid.box(inner["left"], inner["top"], inner["width"], 0.42), style_ref="card.heading.accent", data=literal, z=2)
        x.emit(f"{spec['id']}.{label}.rule", "rect", grid.box(inner["left"], inner["top"] + 0.5, 0.45, 0.05), style_ref="rule.accent", z=1)
        points = [str(p) for p in (resolve_path(x.values, spec.get(f"{key}_bind")) or []) if p]
        list_top = inner["top"] + 0.7
        list_h = max(0.3, inner["top"] + inner["height"] - list_top)
        count = max(1, len(points))
        row_gap = 0.14
        row_h = (list_h - row_gap * (count - 1)) / count
        for k, point in enumerate(points):
            y = list_top + k * (row_h + row_gap)
            x.emit(f"{spec['id']}.{label}-{k}.marker", "shape", grid.box(inner["left"], y + 0.11, 0.12, 0.12), style_ref="bullet.marker", z=1)
            x.emit(f"{spec['id']}.{label}-{k}.text", "text", grid.box(inner["left"] + 0.3, y, max(0.8, inner["width"] - 0.3), max(0.32, row_h)), style_ref="bullet.text", data=point, z=2)


def macro_quote_wall(x: _Expander, spec: Mapping[str, Any]) -> None:
    """引用墙：3–6 条证言卡片（4 条走 2×2，其余 3 列），大引号 + 正文 + 署名。"""
    items = x.items(spec)
    if not items:
        return
    fields = spec.get("fields") or {}
    n = len(items)
    cols = 2 if n == 4 else 3
    area = grid.from_list(spec["box"])
    gap = float(spec.get("gap", 0.26))
    rows = math.ceil(n / cols)
    cell_w = (area["width"] - gap * (cols - 1)) / cols
    cell_h = (area["height"] - gap * (rows - 1)) / rows
    slot = top_slot(spec.get("bind"))
    for i, item in enumerate(items):
        r, c = divmod(i, cols)
        b = grid.box(area["left"] + c * (cell_w + gap), area["top"] + r * (cell_h + gap), cell_w, cell_h)
        aid = f"{spec['id']}-{i}"
        text = str(x.field(item, fields.get("text", "text")) or "")
        attr = str(x.field(item, fields.get("attr", "attr")) or "")
        x.emit(f"{aid}.panel", "shape", b, style_ref=spec.get("panel_style", "panel.card"), z=0, slot=slot)
        inner = _pad(b, 0.24, 0.18)
        x.emit(f"{aid}.mark", "text", grid.box(inner["left"], inner["top"] - 0.02, 0.7, 0.52), style_ref="quote.wall.mark", data="“", z=1, check_fit=False)
        attr_h = 0.36 if attr else 0.0
        text_top = inner["top"] + 0.5
        text_h = max(0.3, inner["top"] + inner["height"] - text_top - (attr_h + 0.06 if attr else 0))
        x.emit(f"{aid}.text", "text", grid.box(inner["left"], text_top, inner["width"], text_h), style_ref="quote.wall.text", data=text, z=2)
        if attr:
            x.emit(f"{aid}.attr", "text", grid.box(inner["left"], inner["top"] + inner["height"] - attr_h, inner["width"], attr_h), style_ref="quote.wall.attr", data=f"— {attr}", z=2)


def macro_code_panel(x: _Expander, spec: Mapping[str, Any]) -> None:
    """代码页：浅底面板 + 等宽代码行 + 行号槽 + 语言标签（多行文本，可编辑）。"""
    code = resolve_path(x.values, spec.get("bind"))
    if _empty(code):
        x.issues.append({"code": "missing_required", "slot": spec.get("bind"), "message": f"宏 {spec['id']} 的绑定 {spec.get('bind')} 为空"})
        return
    lines = str(code).replace("\r\n", "\n").replace("\r", "\n").split("\n")
    while lines and not lines[-1].strip():
        lines.pop()
    if not lines:
        lines = [""]
    b = grid.from_list(spec["box"])
    slot = top_slot(spec.get("bind"))
    line_h = 12 * budget.LINE_SPACING / 72  # caption 12pt 等宽单行高度
    lang = resolve_path(x.values, spec.get("language_bind")) if spec.get("language_bind") else spec.get("language")
    pad_top = 0.42 if lang else 0.16
    lineno_w = 0.55
    max_lines = max(1, int((b["height"] - pad_top - 0.1) // line_h))
    if len(lines) > max_lines:
        x.issues.append({"code": "code_lines_overflow", "slot": slot, "message": f"代码 {len(lines)} 行超出本页上限 {max_lines} 行（请精炼或拆页）"})
        lines = lines[:max_lines]
    x.emit(f"{spec['id']}.panel", "shape", b, style_ref="code.panel", z=0, slot=slot)
    if lang:
        x.emit(f"{spec['id']}.lang", "text", grid.box(b["left"] + 0.14, b["top"] + 0.07, 2.6, 0.3), style_ref="code.lang", style={"align": "left"}, data=str(lang), z=1, check_fit=False)
    code_top = b["top"] + pad_top
    block_h = len(lines) * line_h + 0.1
    x.emit(f"{spec['id']}.lineno", "multiline_text", grid.box(b["left"] + 0.14, code_top, lineno_w, block_h), style_ref="code.lineno", data=[str(k + 1) for k in range(len(lines))], z=1)
    x.emit(f"{spec['id']}.code", "multiline_text", grid.box(b["left"] + 0.14 + lineno_w + 0.06, code_top, max(1.0, b["width"] - 0.3 - lineno_w - 0.06), block_h), style_ref="code.line", data=lines, z=1)


def macro_issue_tree(x: _Expander, spec: Mapping[str, Any]) -> None:
    """议题树：顶部根节点 + 连线 + 三列分支（每支 heading + 2–3 条要点）。"""
    root = resolve_path(x.values, spec.get("root_bind"))
    branches = resolve_path(x.values, spec.get("branches_bind"))
    if _empty(root):
        x.issues.append({"code": "missing_required", "slot": spec.get("root_bind"), "message": f"宏 {spec['id']} 的根节点 {spec.get('root_bind')} 为空"})
        return
    if not isinstance(branches, (list, tuple)) or not branches:
        x.issues.append({"code": "missing_required", "slot": spec.get("branches_bind"), "message": f"宏 {spec['id']} 的分支 {spec.get('branches_bind')} 为空"})
        return
    area = grid.from_list(spec["box"])
    slot = top_slot(spec.get("branches_bind")) or top_slot(spec.get("root_bind"))
    root_h = 0.72
    x.emit(f"{spec['id']}.root.panel", "shape", grid.box(area["left"], area["top"], area["width"], root_h), style_ref="panel.accent", z=0, slot=slot)
    x.emit(f"{spec['id']}.root", "text", grid.box(area["left"] + 0.2, area["top"] + 0.09, area["width"] - 0.4, root_h - 0.12), style_ref="band.value", style={"align": "center", "font_size": 20}, data=str(root), z=1)
    n = len(branches)
    gap = 0.3
    col_w = (area["width"] - gap * (n - 1)) / n
    cols = [grid.box(area["left"] + i * (col_w + gap), area["top"] + root_h + 0.36, col_w, max(0.6, area["height"] - root_h - 0.36)) for i in range(n)]
    centers = [c["left"] + c["width"] / 2 for c in cols]
    cy = area["top"] + root_h
    x.emit(f"{spec['id']}.trunk", "rect", grid.box(area["left"] + area["width"] / 2 - 0.015, cy, 0.03, 0.18), style_ref="rule.muted", z=0)
    x.emit(f"{spec['id']}.spread", "rect", grid.box(centers[0], cy + 0.17, centers[-1] - centers[0], 0.03), style_ref="rule.muted", z=0)
    for i, (branch, col) in enumerate(zip(branches, cols)):
        aid = f"{spec['id']}-{i}"
        x.emit(f"{aid}.stub", "rect", grid.box(centers[i] - 0.015, cy + 0.19, 0.03, 0.16), style_ref="rule.muted", z=0)
        x.emit(f"{aid}.panel", "shape", col, style_ref=spec.get("panel_style", "panel.card"), z=0)
        inner = _pad(col, 0.24, 0.2)
        heading = str(x.field(branch, "heading") or "")
        points = [str(p) for p in (x.field(branch, "points") or []) if p]
        x.emit(f"{aid}.heading", "text", grid.box(inner["left"], inner["top"], inner["width"], 0.42), style_ref="card.heading.accent", data=heading, z=2)
        x.emit(f"{aid}.rule", "rect", grid.box(inner["left"], inner["top"] + 0.48, 0.45, 0.05), style_ref="rule.accent", z=1)
        list_top = inner["top"] + 0.66
        list_h = max(0.3, inner["top"] + inner["height"] - list_top)
        count = max(1, len(points))
        r_gap = 0.12
        row_h = (list_h - r_gap * (count - 1)) / count
        for k, point in enumerate(points):
            y = list_top + k * (row_h + r_gap)
            x.emit(f"{aid}-{k}.marker", "shape", grid.box(inner["left"], y + 0.1, 0.12, 0.12), style_ref="bullet.marker", z=1)
            x.emit(f"{aid}-{k}.text", "text", grid.box(inner["left"] + 0.3, y, max(0.8, inner["width"] - 0.3), max(0.32, row_h)), style_ref="card.body", data=point, z=2)


def macro_pricing_tiers(x: _Expander, spec: Mapping[str, Any]) -> None:
    """定价档位：2–4 张档位卡（highlight 用 accent 填充 + on_primary 文字）。"""
    items = x.items(spec)
    if not items:
        return
    boxes = x.boxes_for(spec, len(items))
    fields = spec.get("fields") or {}
    slot = top_slot(spec.get("bind"))
    for i, (item, b) in enumerate(zip(items, boxes)):
        aid = f"{spec['id']}-{i}"
        hi = bool(x.field(item, fields.get("highlight", "highlight")))
        x.emit(f"{aid}.panel", "shape", b, style_ref="panel.accent" if hi else spec.get("panel_style", "panel.card"), z=0, slot=slot)
        sfx = ".on" if hi else ""
        inner = _pad(b, 0.24, 0.2)
        name = str(x.field(item, fields.get("name", "name")) or "")
        price = str(x.field(item, fields.get("price", "price")) or "")
        unit = str(x.field(item, fields.get("unit", "unit")) or "")
        badge = str(x.field(item, fields.get("badge", "badge")) or "")
        features = [str(f) for f in (x.field(item, fields.get("features", "features")) or []) if f]
        x.emit(f"{aid}.name", "text", grid.box(inner["left"], inner["top"], inner["width"], 0.4), style_ref=f"price.name{sfx}", data=name, z=2)
        if badge:
            x.emit(f"{aid}.badge.bg", "shape", grid.box(inner["left"], inner["top"] + 0.46, 0.9, 0.3), style_ref="price.badge.bg.on" if hi else "price.badge.bg", z=1)
            x.emit(f"{aid}.badge", "text", grid.box(inner["left"] + 0.05, inner["top"] + 0.48, 0.8, 0.28), style_ref="price.badge.on" if hi else "price.badge", data=badge, z=2, check_fit=False)
        x.emit(f"{aid}.price", "text", grid.box(inner["left"], inner["top"] + 0.82, inner["width"], 0.56), style_ref=f"price.value{sfx}", data=price, z=2)
        if unit:
            x.emit(f"{aid}.unit", "text", grid.box(inner["left"], inner["top"] + 1.36, inner["width"], 0.3), style_ref=f"price.unit{sfx}", data=unit, z=2)
        x.emit(f"{aid}.rule", "rect", grid.box(inner["left"], inner["top"] + 1.74, inner["width"], 0.02), style_ref="rule.muted", z=1)
        list_top = inner["top"] + 1.9
        list_h = max(0.3, inner["top"] + inner["height"] - list_top)
        count = max(1, len(features))
        r_gap = 0.1
        row_h = (list_h - r_gap * (count - 1)) / count
        for k, feature in enumerate(features):
            y = list_top + k * (row_h + r_gap)
            x.emit(f"{aid}-{k}.marker", "rect", grid.box(inner["left"], y + 0.12, 0.1, 0.1), style_ref="price.marker.on" if hi else "price.marker", z=1)
            x.emit(f"{aid}-{k}.text", "text", grid.box(inner["left"] + 0.24, y, max(0.8, inner["width"] - 0.24), max(0.32, row_h)), style_ref=f"price.feature{sfx}", data=feature, z=2)


def macro_gallery(x: _Expander, spec: Mapping[str, Any]) -> None:
    """图库网格：2–4 张照片 + 可选图注（requires: images 由路由层保证素材存在）。"""
    items = x.items(spec)
    if not items:
        return
    fields = spec.get("fields") or {}
    boxes = x.boxes_for(spec, len(items))
    slot = top_slot(spec.get("bind"))
    for i, (item, b) in enumerate(zip(items, boxes)):
        aid = f"{spec['id']}-{i}"
        image = x.field(item, fields.get("image", "image")) if isinstance(item, Mapping) else item
        caption = str(x.field(item, fields.get("caption", "caption")) or "") if isinstance(item, Mapping) else ""
        if _empty(image):
            x.issues.append({"code": "missing_required", "slot": spec.get("bind"), "message": f"宏 {spec['id']} 第 {i + 1} 张图片缺 image 路径"})
            continue
        cap_h = 0.36 if caption else 0.0
        photo_h = max(0.4, b["height"] - cap_h - (0.08 if caption else 0))
        frame = grid.box(b["left"], b["top"], b["width"], photo_h)
        x.emit(f"{aid}.frame", "shape", frame, style_ref="panel.card", z=0, slot=slot)
        x.emit(f"{aid}.photo", "photo_panel", grid.inset(frame, 0.08, 0.08), z=1, data=str(image))
        if caption:
            x.emit(f"{aid}.bar", "rect", grid.box(b["left"] + 0.06, b["top"] + photo_h + 0.02, 0.5, 0.04), style_ref="rule.accent", z=1)
            x.emit(f"{aid}.caption", "text", grid.box(b["left"], b["top"] + b["height"] - cap_h, b["width"], cap_h), style_ref="gallery.caption", data=caption, z=1)


MACROS = {
    "kpi_card": macro_kpi_card,
    "card": macro_card,
    "bullet": macro_bullet,
    "step": macro_step,
    "timeline_item": macro_timeline_item,
    "quote": macro_quote,
    "panel_list": macro_panel_list,
    "avatar": macro_avatar,
    "table": macro_table,
    "matrix_cell": macro_matrix_cell,
    "statement": macro_statement,
    "funnel": macro_funnel,
    "pyramid": macro_pyramid,
    "swot": macro_swot,
    "gantt": macro_gantt,
    "persona": macro_persona,
    "quote_wall": macro_quote_wall,
    "code_panel": macro_code_panel,
    "issue_tree": macro_issue_tree,
    "pricing_tiers": macro_pricing_tiers,
    "gallery": macro_gallery,
}


def header_of(context: Mapping[str, Any] | None) -> dict[str, Any] | None:
    """主题的标准页眉：layout_variant.header = {atoms, slots, content_top}；附带安全区供垂直居中使用。"""
    variant = (context or {}).get("layout_variant") or {}
    header = variant.get("header")
    if not isinstance(header, Mapping) or not header.get("atoms"):
        return None
    out = dict(header)
    out["safe_area"] = dict(((context or {}).get("visual_grammar") or {}).get("safe_area") or variant.get("safe_area") or {})
    out.setdefault("content_top", float(variant.get("content_top", 2.1)))
    return out


def effective_slots(layout: Mapping[str, Any], header: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """预算层看到的完整 schema：页眉槽位（主题定义）+ 版式自身槽位。"""
    slots: dict[str, Any] = {}
    if layout.get("header") and header:
        slots.update(header.get("slots") or {})
    slots.update(layout.get("slots") or {})
    return slots


def expand(layout: Mapping[str, Any], values: Mapping[str, Any], styles: Mapping[str, Any], header: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """版式 + 填充值 → {atoms, relations, relation_bindings, issues}。

    layout.header 为真时先铺主题页眉原子（kicker/title），其几何与样式来自主题 token。
    """
    from . import theme as theme_mod

    # 旧包 context.json 的 atom_styles 是构建时快照（没有新版式命名样式）：用兜底样式补齐，
    # 新包则由 theme.atom_styles_from_tokens 写入完整版本（这里以包内样式为准）。
    effective_styles = {**theme_mod.fallback_extra_atom_styles(), **dict(styles or {})}
    x = _Expander(layout, values, effective_styles)
    header_count = 0
    if layout.get("header") and header and header.get("atoms"):
        for spec in header["atoms"]:
            x.primitive(spec)
        header_count = len(x.atoms)
    for spec in layout["atoms"]:
        if "macro" in spec:
            x.macro(spec)
        else:
            x.primitive(spec)
    if layout.get("valign") == "middle" and len(x.atoms) > header_count:
        # 低密度版式：把内容组在「页眉下沿(content_top) → 安全区下沿」之间垂直居中
        content_top = float(header.get("content_top", 2.1)) if header else None
        if content_top is not None:
            area = grid.safe_box({"visual_grammar": {"safe_area": (header or {}).get("safe_area")}})
            top = min(a["geometry"]["top"] for a in x.atoms[header_count:])
            bottom = max(a["geometry"]["top"] + a["geometry"]["height"] for a in x.atoms[header_count:])
            dy = ((content_top + area["top"] + area["height"]) - (bottom - top)) / 2 - top
            if dy > 0:
                for a in x.atoms[header_count:]:
                    a["geometry"]["top"] = round(a["geometry"]["top"] + dy, 4)
    relations = [{"id": f"slot:{slot}", "slot": slot} for slot in x.relations]
    bindings = [{"relation_id": f"slot:{slot}", "atom_ids": sorted(ids)} for slot, ids in x.relations.items()]
    return {"atoms": x.atoms, "relations": relations, "relation_bindings": bindings, "issues": x.issues}


def atomic_plan(layout: Mapping[str, Any], values: Mapping[str, Any], styles: Mapping[str, Any], *, fixed_base_id: str | None = None, header: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """直接产出引擎 compile_atomic 需要的 atomic_build_plan（含 content_model）。"""
    result = expand(layout, values, styles, header=header)
    plan: dict[str, Any] = {
        "atoms": result["atoms"],
        "variant_id": layout["variant_id"],
        "layout_id": layout["id"],
        "content_model": {"relations": result["relations"], "layout": layout["id"]},
        "relation_bindings": result["relation_bindings"],
    }
    base = fixed_base_id or layout.get("fixed_base")
    if base:
        plan["base_id"] = base
    return plan


__all__ = [
    "LAYOUT_SCHEMA",
    "LayoutError",
    "MACROS",
    "PRIMITIVE_KINDS",
    "atomic_plan",
    "effective_slots",
    "expand",
    "header_of",
    "load_layout",
    "load_layout_dir",
    "resolve_path",
    "top_slot",
    "validate_layout",
]
