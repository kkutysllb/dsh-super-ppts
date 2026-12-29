# -*- coding: utf-8 -*-
"""版式路由（纯计算，查表不自由发挥）。

page_goal → family（查表）→ 该 family 的候选版式 → 预算能装下的优先 →
variant 轮换（同 family 用过的变体靠后，防「二十页同一结构连排」）。
映射失败 = needs-input：由上层换 goal 或显式指定 layout，绝不猜。
"""
from __future__ import annotations

import re
from typing import Any, Mapping, Sequence

from . import budget

# goal 词表（中英混搜，子串匹配）。顺序即优先级：先命中先用。
FAMILY_GOALS: dict[str, list[str]] = {
    "agenda": ["agenda", "overview", "outline", "目录", "议程", "概览"],
    "metrics": ["metric", "kpi", "results", "numbers", "指标", "数据卡", "关键数字", "结果"],
    "chart": ["trend", "distribution", "share", "breakdown", "chart", "趋势", "占比", "分布", "走势", "结构"],
    "funnel": ["funnel", "conversion", "漏斗", "转化漏斗", "流失", "管道"],
    "pyramid": ["pyramid", "layered", "金字塔", "层级", "层次"],
    "table": ["table", "schedule", "budget", "pricing", "pricing-tiers", "排期", "预算", "报价", "表格", "清单", "定价", "套餐", "档位"],
    "process": ["process", "steps", "workflow", "how-it-works", "流程", "步骤", "工作流", "路径", "方法"],
    "timeline": ["timeline", "history", "milestone", "roadmap", "plan", "gantt", "时间线", "里程碑", "历程", "规划", "计划", "甘特", "路线图", "排期", "进度计划"],
    "compare": ["compare", "versus", "option", "before", "after", "tradeoff", "before-after", "对比", "方案", "前后", "前后对比", "改造前后", "优劣", "选择"],
    "matrix": ["matrix", "swot", "quadrant", "2x2", "矩阵", "象限", "诊断", "格局", "战略分析", "态势", "优势劣势"],
    "image-text": ["image", "photo", "case", "story", "product", "scene", "图文", "案例", "产品", "场景", "配图"],
    "quote": ["quote", "insight", "principle", "viewpoint", "quote-wall", "testimonial", "引言", "观点", "原则", "金句", "引用墙", "证言", "口碑", "客户之声"],
    "statement": ["statement", "big-idea", "transition", "summary", "takeaway", "宣言", "结论", "主张", "过渡", "总结", "收束"],
    "team": ["team", "speaker", "organization", "团队", "讲师", "组织", "成员"],
    "code": ["code", "demo", "api", "代码", "示例", "演示"],
    "persona": ["persona", "画像", "用户画像", "客户画像", "人物画像"],
    "cards": ["feature", "pillar", "aspect", "capabilit", "highlight", "亮点", "特性", "支柱", "维度", "方面", "策略"],
    "bullets": ["content", "point", "explain", "reason", "background", "要点", "说明", "原因", "背景", "介绍", "内容"],
}

_GOAL_ALIASES = {
    "data": "metrics",
    "数字": "metrics",
    "architecture": "process",
    "架构": "process",
}


def _blank(value: Any) -> bool:
    return value is None or (isinstance(value, str) and not value.strip()) or (isinstance(value, (list, dict, tuple)) and not value)


class RouteError(LookupError):
    """映射失败：需要上层（Agent/用户）给 goal 补词或显式指定 layout。"""

    def __init__(self, page_goal: str, candidates: Sequence[str], reason: str | None = None):
        self.page_goal = page_goal
        self.candidates = list(candidates)
        text = reason or f"page_goal「{page_goal}」无法映射到任何版式 family；可用：{', '.join(self.candidates) or '（版式库为空）'}"
        super().__init__(text)


def normalize_goal(goal: str | None) -> str:
    text = (goal or "").strip().lower()
    text = re.sub(r"[\s_\-/]+", " ", text)
    return _GOAL_ALIASES.get(text, text)


def family_for(goal: str | None) -> str | None:
    text = normalize_goal(goal)
    if not text:
        return None
    for family, words in FAMILY_GOALS.items():
        if any(w in text for w in words):
            return family
    return None


def capacity_issues(layout: Mapping[str, Any], values: Mapping[str, Any] | None, header: Mapping[str, Any] | None = None) -> list[dict[str, Any]]:
    from . import layouts as layouts_mod

    return budget.check_slots(layouts_mod.effective_slots(layout, header), values)


def pick_variant(candidates: Sequence[Mapping[str, Any]], recent_variants: Sequence[str]) -> list[Mapping[str, Any]]:
    """同 family 刚用过的变体排到最后（确定性轮换）。"""
    recent = set(recent_variants[-1:])  # 只避开「相邻」重复，与引擎 validate_variant_sequence 口径一致
    fresh = [c for c in candidates if c.get("variant_id") not in recent]
    return fresh or list(candidates)


def route(
    page_goal: str | None,
    layouts_by_family: Mapping[str, Sequence[Mapping[str, Any]]],
    *,
    values: Mapping[str, Any] | None = None,
    recent_variants: Sequence[str] = (),
    explicit_layout: str | None = None,
    all_layouts: Mapping[str, Mapping[str, Any]] | None = None,
    header: Mapping[str, Any] | None = None,
) -> tuple[Mapping[str, Any], list[dict[str, Any]], str]:
    """返回 (layout, 预算问题列表, 选择理由)。找不到 family 抛 RouteError。"""
    if explicit_layout:
        layout = (all_layouts or {}).get(explicit_layout)
        if layout is None:
            raise RouteError(explicit_layout, list((all_layouts or {}).keys()))
        return layout, capacity_issues(layout, values, header), f"显式指定 {explicit_layout}"
    family = family_for(page_goal)
    if family is None:
        raise RouteError(page_goal or "", sorted(layouts_by_family.keys()))
    candidates = list(layouts_by_family.get(family) or [])
    if not candidates:
        raise RouteError(page_goal or "", sorted(layouts_by_family.keys()))
    # 版式声明的必需槽位（如图文页要求 image）缺失时，不选它；family 内无可用版式则明确拒绝
    values = values or {}
    usable = [c for c in candidates if all(not _blank(values.get(r)) for r in (c.get("requires") or []))]
    if not usable:
        missing = sorted({r for c in candidates for r in (c.get("requires") or []) if _blank(values.get(r))})
        raise RouteError(page_goal or "", sorted(layouts_by_family.keys()), reason=f"family「{family}」的版式都要求槽位 {missing}，请补充素材或改用其他 page_goal")
    candidates = usable
    ordered = pick_variant(candidates, recent_variants)
    scored = []
    for layout in ordered:
        issues = capacity_issues(layout, values, header)
        scored.append((len(issues), len(ordered) - ordered.index(layout), layout, issues))
    scored.sort(key=lambda item: (item[0], -item[1]))
    best_count, _, best, best_issues = scored[0]
    reason = f"goal「{page_goal}」→ {family}/{best.get('variant_id')}" + ("" if not best_count else f"（仍有 {best_count} 项预算问题）")
    return best, best_issues, reason


__all__ = ["FAMILY_GOALS", "RouteError", "capacity_issues", "family_for", "normalize_goal", "pick_variant", "route"]
