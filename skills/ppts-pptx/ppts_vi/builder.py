# -*- coding: utf-8 -*-
"""builder：outline → 原生可编辑 PPTX（双策略）。

流程：打开 base.pptx → 逐页预检（预算 + 几何估算）→ 逐页渲染
（框架页 compile / 内容页 compile_atomic）→ VIBuildDelivery 删模板源页并跑
StructuralQA → 报告。

strict（默认）：任一页有问题就**不渲染**，返回 NEEDS_REVISION + 逐页问题，让上游
（Agent/LLM）改写文案或换 goal 后重跑——这是「超预算改文案而非缩字号」的落点。
lenient：照常渲染，交给 StructuralQA 抓。
"""
from __future__ import annotations

from pathlib import Path
from typing import Any, Mapping, Sequence

from . import budget, engine, layouts as layouts_mod, pack as pack_mod, qc, router


class BuildError(ValueError):
    pass


class _EmptyReport:
    status = "not_run"
    fatal: list = []
    warnings: list = []
    slide_count = 0
    editable_ratio = None


def _with_fixes(issues: Sequence[Mapping[str, Any]]) -> list[dict[str, Any]]:
    out = []
    for issue in issues:
        item = dict(issue)
        item.setdefault("fix", qc.hint(str(item.get("code"))))
        out.append(item)
    return out


def probe_page(pack: pack_mod.TemplatePack, index: int, page: Mapping[str, Any], recent_variants: Sequence[str]) -> dict[str, Any]:
    """渲染前预检：预算（schema 级）+ 几何（估算）+ 路由。不产生任何文件。"""
    role = str(page.get("page_role") or "content")
    slots = dict(page.get("slots") or {})
    header = layouts_mod.header_of(pack.context)
    record: dict[str, Any] = {"index": index, "page_role": role, "source_refs": list(page.get("source_refs") or [])}
    if role != "content" and role in set(pack.framework_roles()):
        record["issues"] = _with_fixes(_framework_issues(pack, role, slots))
        return record
    # page_goal 缺省时，page_role 若本身就是 family 名（如 "agenda"/"metrics"）则直接当作 goal
    goal = page.get("page_goal") or (role if role in router.FAMILY_GOALS else "")
    record["page_goal"] = goal
    record["chars"] = budget.total_chars(slots)
    try:
        layout, issues, reason = router.route(
            goal,
            pack.layouts_by_family(),
            values=slots,
            recent_variants=recent_variants,
            explicit_layout=page.get("layout"),
            all_layouts=pack.layouts,
            header=header,
        )
    except router.RouteError as exc:
        record["issues"] = [{"code": "route_failed", "slot": "page_goal", "message": str(exc), "fix": qc.hint("route_failed")}]
        return record
    expansion = layouts_mod.expand(layout, slots, pack.atom_styles(), header=header)
    record.update({
        "layout_id": layout["id"],
        "variant_id": layout["variant_id"],
        "reason": reason,
        "issues": _with_fixes(list(issues) + list(expansion["issues"])),
    })
    return record


def _framework_issues(pack: pack_mod.TemplatePack, role: str, values: Mapping[str, Any]) -> list[dict[str, Any]]:
    issues = budget.check_slots(pack.framework_slot_schema(role), values)
    for slot in pack.context.get("content_slots", []):
        if not isinstance(slot, Mapping) or slot.get("page_role") != role or not isinstance(slot.get("bounds"), Mapping):
            continue
        value = values.get(str(slot.get("name") or slot["id"]))
        if not value:
            continue
        b = slot["bounds"]
        style = slot.get("text_style") or {}
        font = float(style.get("font_size") or slot.get("font_size") or 28)
        limit = budget.max_chars(float(b["width"]) - 0.2, float(b["height"]) - 0.1, font)
        if len(str(value)) > limit:
            issues.append({"code": "estimated_overflow", "slot": str(slot["id"]), "message": f"框架槽位「{slot['id']}」{len(str(value))} 字，按 {font:g}pt 上限约 {limit} 字，请精炼"})
    return issues


def render_page(pack: pack_mod.TemplatePack, adapter, delivery, page: Mapping[str, Any], record: Mapping[str, Any], *, lenient: bool) -> None:
    role = record["page_role"]
    if record["issues"] and not lenient:
        return
    if role != "content" and role in set(pack.framework_roles()):
        spec = engine.compile_framework(adapter, role, pack.framework_slot_values(role, dict(page.get("slots") or {})), page_goal=str(page.get("page_goal") or ""))
    else:
        if "layout_id" not in record:
            return
        layout = pack.layouts[record["layout_id"]]
        plan = layouts_mod.atomic_plan(layout, dict(page.get("slots") or {}), pack.atom_styles(), fixed_base_id=pack.fixed_base_id(layout), header=layouts_mod.header_of(pack.context))
        spec = engine.compile_content(adapter, plan, page_goal=record.get("page_goal") or "")
    engine.delivery_add(delivery, spec)


def build_deck(
    outline: Mapping[str, Any],
    pack: pack_mod.TemplatePack,
    output: str | Path,
    *,
    strict: bool = True,
    check_overlaps: bool = True,
    assets: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    engine.require_engine()
    pages = list(outline.get("pages") or [])
    if not pages:
        raise BuildError("outline.pages 为空")
    output = str(output)

    # 第一遍：预检（纯计算，不碰引擎渲染）
    records: list[dict[str, Any]] = []
    recent_variants: list[str] = []
    for index, page in enumerate(pages, start=1):
        record = probe_page(pack, index, page, recent_variants)
        records.append(record)
        if record.get("variant_id") and record["page_role"] == "content":
            recent_variants.append(record["variant_id"])
    flat_issues = [{**issue, "page": record["index"]} for record in records for issue in record["issues"]]
    if strict and flat_issues:
        return qc.summarize(structural=_EmptyReport(), page_records=records, budget_issues=flat_issues, output="")

    # 第二遍：渲染 + 交付（删模板源页 + StructuralQA）
    Path(output).parent.mkdir(parents=True, exist_ok=True)
    prs = engine.open_presentation(pack.base_pptx)
    context = pack.context
    from . import theme as theme_mod

    typography_locked = any(isinstance(lock, dict) and lock.get("field") == "typography" and lock.get("mode") == "template-locked" for lock in (context.get("locks") or []))
    overrides: dict[str, Any] = {}
    # 旧包 context.json 的 atom_styles 是构建时快照：新版式命名样式在渲染期补齐（不改包文件），
    # 这样 16 个既有基包无需在 Windows 重建也能使用新增核心版式。
    styles_now = dict(context.get("atom_styles") or {})
    missing_styles = {k: v for k, v in theme_mod.fallback_extra_atom_styles().items() if k not in styles_now}
    if missing_styles:
        overrides["atom_styles"] = {**missing_styles, **styles_now}
    if context.get("ppts_platform_font") and not typography_locked:
        overrides["typography"] = theme_mod.platform_typography_override()
    if overrides:
        context = engine.merge_vi_context(context, overrides)
    adapter = engine.make_adapter(context, assets=assets)
    delivery = engine.new_delivery(prs, adapter)
    for page, record in zip(pages, records):
        render_page(pack, adapter, delivery, page, record, lenient=not strict)
        if not record["issues"]:
            record["rendered"] = True
    structural = engine.delivery_finalize(delivery, output, sample_texts=pack.sample_texts(), check_overlaps=check_overlaps)
    return qc.summarize(structural=structural, page_records=records, budget_issues=flat_issues, output=output)


__all__ = ["BuildError", "build_deck", "probe_page", "render_page"]
