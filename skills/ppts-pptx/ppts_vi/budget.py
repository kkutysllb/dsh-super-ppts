# -*- coding: utf-8 -*-
"""内容预算（纯计算）。

立场：预算在**渲染前**判定；超额让模型改写精炼或拆页，而不是缩字号。
引擎的 max_chars 只在框架页（VIBuildSession）路径生效，内容页由本模块兜底。

两种检查：
- schema 级：max_chars / min-max 数量 / 必填；
- 几何级：按字宽估算（CJK 1em、拉丁 0.5–0.6em）行数是否装得下盒子（供展开器调用）。
"""
from __future__ import annotations

import math
import unicodedata
from typing import Any, Mapping

LINE_SPACING = 1.25  # 中文正文行距（PPTX 文本框），与 design-tokens 1.2–1.4 一致


def is_cjk(ch: str) -> bool:
    code = ord(ch)
    return (
        0x4E00 <= code <= 0x9FFF
        or 0x3400 <= code <= 0x4DBF
        or 0x3000 <= code <= 0x303F  # CJK 标点
        or 0xFF00 <= code <= 0xFFEF  # 全角标点
        or 0xF900 <= code <= 0xFAFF
    )


def text_em(text: str) -> float:
    """文本宽度（em）：CJK/全角 1.0，大写与数字 0.6，小写 0.5，空白 0.3。"""
    total = 0.0
    for ch in str(text):
        if is_cjk(ch):
            total += 1.0
        elif ch.isspace():
            total += 0.3
        elif ch.isupper() or ch.isdigit():
            total += 0.6
        elif unicodedata.east_asian_width(ch) in ("W", "F"):
            total += 1.0
        else:
            total += 0.5
    return total


def lines_needed(text: str, font_pt: float, width_in: float) -> int:
    if not text:
        return 0
    usable_pt = max(1.0, width_in * 72)
    per_line = max(1.0, usable_pt / max(1.0, float(font_pt)))
    return max(1, math.ceil(text_em(text) / per_line))


def fits(text: str, font_pt: float, width_in: float, height_in: float, line_spacing: float = LINE_SPACING) -> bool:
    lines = lines_needed(text, font_pt, width_in)
    needed_in = lines * float(font_pt) * line_spacing / 72
    return needed_in <= height_in + 0.02


def max_chars(width_in: float, height_in: float, font_pt: float, *, lines: int | None = None, cjk_only: bool = True) -> int:
    """按盒子几何与字号反推可容纳字数（按 CJK 全宽估，保守）。"""
    per_line = max(1.0, (width_in * 72) / max(1.0, float(font_pt)))
    if lines is None:
        lines = max(1, int((height_in * 72) // (float(font_pt) * LINE_SPACING)))
    return max(1, int(per_line * lines)) if cjk_only else max(1, int(per_line * lines * 1.6))


def _issue(code: str, path: str, message: str, **extra: Any) -> dict[str, Any]:
    return {"code": code, "slot": path, "message": message, **extra}


def check_slots(schema: Mapping[str, Any] | None, values: Mapping[str, Any] | None, *, path: str = "") -> list[dict[str, Any]]:
    """按 schema 校验填充值。返回问题列表（空 = 通过）。"""
    issues: list[dict[str, Any]] = []
    schema = schema or {}
    values = values or {}
    for name, spec in schema.items():
        if not isinstance(spec, Mapping):
            continue
        full = f"{path}{name}"
        value = values.get(name)
        optional = bool(spec.get("optional"))
        if value is None or (isinstance(value, str) and not value.strip()) or (isinstance(value, (list, dict)) and not value):
            if not optional:
                issues.append(_issue("missing_required", full, f"缺少必填字段「{name}」", field=name))
            continue
        kind = spec.get("type", "string")
        if kind == "string":
            limit = spec.get("max_chars")
            text = str(value)
            if limit is not None and len(text) > int(limit):
                issues.append(_issue("over_max_chars", full, f"「{name}」{len(text)} 字，超出预算 {limit} 字（请精炼，不要缩字号）", field=name, actual=len(text), limit=int(limit)))
        elif kind == "array":
            if not isinstance(value, (list, tuple)):
                issues.append(_issue("wrong_type", full, f"「{name}」应为数组", field=name))
                continue
            lo, hi = spec.get("min"), spec.get("max")
            if lo is not None and len(value) < int(lo):
                issues.append(_issue("under_min_items", full, f"「{name}」至少 {lo} 项，现 {len(value)} 项", field=name, actual=len(value), limit=int(lo)))
            if hi is not None and len(value) > int(hi):
                issues.append(_issue("over_max_items", full, f"「{name}」最多 {hi} 项，现 {len(value)} 项（可删减或改用容量更大的版式）", field=name, actual=len(value), limit=int(hi)))
            item_schema = spec.get("item")
            if isinstance(item_schema, Mapping):
                for i, item in enumerate(value):
                    sub = {item_schema} if isinstance(item_schema, str) else item_schema
                    if isinstance(item, Mapping):
                        issues.extend(check_slots(sub, item, path=f"{full}[{i}]."))
                    elif isinstance(item, str) and isinstance(item_schema, Mapping) and item_schema.get("max_chars"):
                        issues.extend(check_slots({"": item_schema}, {"": item}, path=f"{full}[{i}]"))
        elif kind == "object":
            if isinstance(value, Mapping) and isinstance(spec.get("fields"), Mapping):
                issues.extend(check_slots(spec["fields"], value, path=f"{full}."))
        elif kind == "number":
            if isinstance(value, bool) or not isinstance(value, (int, float)):
                issues.append(_issue("wrong_type", full, f"「{name}」应为数字", field=name))
                continue
            lo, hi = spec.get("min"), spec.get("max")
            if lo is not None and float(value) < float(lo):
                issues.append(_issue("under_min", full, f"「{name}」不能小于 {lo}（现 {value}）", field=name, actual=value, limit=lo))
            if hi is not None and float(value) > float(hi):
                issues.append(_issue("over_max", full, f"「{name}」不能大于 {hi}（现 {value}）", field=name, actual=value, limit=hi))
        elif kind == "boolean":
            if not isinstance(value, bool):
                issues.append(_issue("wrong_type", full, f"「{name}」应为布尔值", field=name))
    return issues


def total_chars(values: Mapping[str, Any] | None) -> int:
    def walk(v: Any) -> int:
        if isinstance(v, str):
            return len(v)
        if isinstance(v, Mapping):
            return sum(walk(x) for x in v.values())
        if isinstance(v, (list, tuple)):
            return sum(walk(x) for x in v)
        return 0
    return walk(values)


__all__ = ["LINE_SPACING", "check_slots", "fits", "is_cjk", "lines_needed", "max_chars", "text_em", "total_chars"]
