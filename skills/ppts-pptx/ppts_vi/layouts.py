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
    x = _Expander(layout, values, styles)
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
