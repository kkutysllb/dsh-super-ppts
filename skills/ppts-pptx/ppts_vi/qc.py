# -*- coding: utf-8 -*-
"""QC 汇总：把引擎 StructuralQA 报告 + 预算问题 + 几何估算合成一份可 JSON 的报告。"""
from __future__ import annotations

from typing import Any, Mapping, Sequence

from . import engine

# 问题 → 修法（给 Agent 的返工路由：内容问题改文案，几何问题换版式，不缩字号）
FIX_HINTS: dict[str, str] = {
    "out_of_bounds": "几何越界：检查版式 box/grid 是否超出安全区；换版式或收窄盒子",
    "atom_outside_safe_area": "原子落在安全区外：收窄盒子或改版式",
    "small_text": "字号低于下限：这是主题/版式层问题，不要靠缩字号解决",
    "text_box_height": "文本框可能裁切：精炼该槽位文案或换容量更大的版式",
    "text_text_overlap": "文本互相重叠：检查版式几何（盒子间距）或缩短文案",
    "text_media_overlap": "文本压在图片上：确认是否刻意叠放；否则调整图文版式",
    "sample_text_leak": "模板样例文字泄漏：框架页有未被槽位认领的文本，补绑定或 clear",
    "adjacent_variant_repeat": "相邻页同一版式：换 variant（路由会自动轮换，检查 variant_id）",
    "insufficient_layout_variants": "整册版式变化不足：为同类页指定不同 variant",
    "content_prototype": "内容页误用原型克隆：内容页必须走原子构建计划",
    "delivery_origin_missing": "页面缺少交付来源标记：必须经 compile/compile_atomic 产出 spec",
    "content_model_missing": "内容页缺 content_model：由展开器 atomic_plan 产出",
    "relation_uncovered": "内容槽位未被任何原子表示：检查展开器绑定",
    "relation_binding_invalid": "关系绑定引用了不存在的原子：检查展开器",
    "editable_ratio": "可编辑形状比例偏低：避免贴图，改用原生形状/图表",
    "slide_count": "页数不符：检查 outline 页数与模板源页是否清理干净",
    "over_max_chars": "文案超预算：精炼到 limit 字以内（禁止缩字号）",
    "over_max_items": "条目超上限：删减，或改用容量更大的版式（同 family 其他 variant）",
    "under_min_items": "条目不足：补充到最少条数，或改用更稀疏的版式",
    "missing_required": "缺必填字段：补齐内容",
    "estimated_overflow": "按字号估算装不下：精炼文案或换版式（禁止缩字号）",
    "wrong_type": "字段类型不符：按 schema 给数组/对象/字符串",
    "under_min": "数值低于下限：start 从 1 起、progress 在 0–100",
    "over_max": "数值高于上限：start/end 不超过期间数、progress 不超过 100",
    "gantt_range": "甘特图范围越界：1≤start≤end≤期间数，progress 在 0–100",
    "code_lines_overflow": "代码行数超出本页上限：精炼代码或拆页",
}


def hint(code: str) -> str:
    return FIX_HINTS.get(code, "按报告定位后修版式或文案")


def _issue_dict(item: Any) -> dict[str, Any]:
    if isinstance(item, Mapping):
        return dict(item)
    slide = getattr(item, "slide", None)
    kind = getattr(item, "kind", None)
    severity = getattr(item, "severity", "warning")
    message = getattr(item, "message", str(item))
    return {"slide": slide, "kind": kind, "severity": severity, "message": message}


def structural_issues(report: Any) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for item in getattr(report, "fatal", []) or []:
        d = _issue_dict(item)
        d.setdefault("severity", "fatal")
        d["fix"] = hint(str(d.get("kind")))
        out.append(d)
    for item in getattr(report, "warnings", []) or []:
        d = _issue_dict(item)
        d.setdefault("severity", "warning")
        d["fix"] = hint(str(d.get("kind")))
        out.append(d)
    return out


def summarize(
    *,
    structural: Any,
    page_records: Sequence[Mapping[str, Any]],
    budget_issues: Sequence[Mapping[str, Any]],
    output: str,
) -> dict[str, Any]:
    issues = structural_issues(structural)
    fatal = [i for i in issues if i.get("severity") == "fatal"]
    warnings = [i for i in issues if i.get("severity") != "fatal"]
    if budget_issues:
        status = "NEEDS_REVISION"
    elif fatal:
        status = "FAIL"
    elif warnings:
        status = "PASS_WITH_WARNINGS"
    else:
        status = "PASS"
    return {
        "status": status,
        "output": output,
        "pages": [dict(p) for p in page_records],
        "budget_issues": [dict(i) for i in budget_issues],
        "structural": {
            "status": getattr(structural, "status", None),
            "slide_count": getattr(structural, "slide_count", None),
            "editable_ratio": getattr(structural, "editable_ratio", None),
            "fatal": fatal,
            "warnings": warnings,
        },
        "variants": [p.get("variant_id") for p in page_records if p.get("page_role") == "content"],
    }


__all__ = ["FIX_HINTS", "hint", "structural_issues", "summarize"]
