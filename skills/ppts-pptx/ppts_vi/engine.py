# -*- coding: utf-8 -*-
"""引擎兼容封装：唯一允许 import pptx_designer 的模块。

设计立场：
- 惰性导入：没有引擎也能 import 本包做纯计算（预算/路由/校验）；
- 版本门：低于 MIN_ENGINE_VERSION 一律 EngineTooOld，并给出升级命令；
- 稳定函数面：上层只认这里的名字；引擎改名/改签名时抛 EngineContractError，
  而不是让 AttributeError 在业务代码深处炸开。
"""
from __future__ import annotations

import importlib
import importlib.metadata as _md
import re
import sys
from pathlib import Path
from typing import Any, Mapping, Sequence

MIN_ENGINE_VERSION = "1.0.0b11"
_STAGE = {"a": 0, "b": 1, "rc": 2}


class EngineError(RuntimeError):
    """引擎不可用 / 版本不符 / 契约漂移的基类。"""


class EngineUnavailable(EngineError):
    pass


class EngineTooOld(EngineError):
    pass


class EngineContractError(EngineError):
    pass


def _parse_version(text: str) -> tuple[int, int, int, int, int]:
    m = re.match(r"\s*v?(\d+)\.(\d+)\.(\d+)(?:(a|b|rc)(\d+))?", text or "")
    if not m:
        return (0, 0, 0, 3, 0)
    stage = _STAGE.get(m.group(4) or "", 3)
    return (int(m.group(1)), int(m.group(2)), int(m.group(3)), stage, int(m.group(5) or 0))


def installed_version() -> str | None:
    try:
        return _md.version("pptx-designer")
    except _md.PackageNotFoundError:
        return None


def require_engine() -> dict[str, str]:
    """版本门：返回 {version, min}；不满足时抛带修法的异常。"""
    version = installed_version()
    if version is None:
        raise EngineUnavailable(
            "pptx-designer 未安装。执行：python3 <包根>/compiler/build_pptx.py --ensure-deps"
        )
    if _parse_version(version) < _parse_version(MIN_ENGINE_VERSION):
        py = sys.executable or "python3"
        raise EngineTooOld(
            f"pptx-designer {version} 低于最低版本 {MIN_ENGINE_VERSION}（VI Build 子系统所需）。"
            f"执行：{py} -m pip install -U pptx-designer>={MIN_ENGINE_VERSION}"
        )
    return {"version": version, "min": MIN_ENGINE_VERSION}


def _mod(name: str):
    try:
        return importlib.import_module(name)
    except ImportError as exc:
        raise EngineContractError(
            f"引擎模块缺失：{name}（引擎 API 漂移或安装不完整）"
        ) from exc


def _call(fn, *args, what: str, **kwargs):
    try:
        return fn(*args, **kwargs)
    except (AttributeError, TypeError) as exc:
        raise EngineContractError(f"引擎契约漂移（{what}）：{exc}") from exc


def extract_context(pptx_path: str | Path) -> dict[str, Any]:
    """引擎自动抽取（只是起点，必须审校后才能用）。"""
    require_engine()
    root = _mod("pptx_designer")
    return dict(_call(root.extract_design_context, str(pptx_path), what="extract_design_context"))


def normalize_context(context: Mapping[str, Any] | None) -> dict[str, Any]:
    return dict(_call(_mod("pptx_designer.enterprise.vi_context").normalize_design_context, context, what="normalize_design_context"))


def merge_context(*contexts: Mapping[str, Any] | None) -> dict[str, Any]:
    return dict(_call(_mod("pptx_designer.enterprise.vi_context").merge_design_context, *contexts, what="merge_design_context"))


def merge_vi_context(template_context: Mapping[str, Any], *overrides: Mapping[str, Any] | None) -> dict[str, Any]:
    """在模板锁约束下合并覆写（锁定的字段不会被后续输入改动）。"""
    return dict(_call(_mod("pptx_designer.enterprise.vi_context").merge_vi_design_context, template_context, *overrides, what="merge_vi_design_context"))


def make_adapter(context: Mapping[str, Any], assets: Mapping[str, Any] | None = None):
    require_engine()
    return _call(_mod("pptx_designer.enterprise.vi_adapter").VITemplateAdapter, context, assets=assets, what="VITemplateAdapter")


def open_presentation(path: str | Path):
    require_engine()
    return _call(_mod("pptx").Presentation, str(path), what="python-pptx Presentation")


def compile_framework(adapter, page_role: str, slots: Mapping[str, Any], page_goal: str = "") -> dict[str, Any]:
    """框架页：克隆审校原型页 + 槽位重绑（严格文本契约）。"""
    return dict(_call(adapter.compile, page_role=page_role, page_goal=page_goal, content={"slots": dict(slots)}, what="adapter.compile"))


def compile_content(adapter, atomic_build_plan: Mapping[str, Any], page_goal: str = "") -> dict[str, Any]:
    """内容页：Build 自有的原子构建计划，在 VI 约束下编译。"""
    return dict(_call(
        adapter.compile_atomic,
        page_role="content",
        atomic_build_plan=dict(atomic_build_plan),
        page_goal=page_goal,
        what="adapter.compile_atomic",
    ))


def new_delivery(presentation, adapter):
    return _call(_mod("pptx_designer.enterprise.vi_delivery").VIBuildDelivery, presentation, adapter, what="VIBuildDelivery")


def delivery_add(delivery, spec: Mapping[str, Any]):
    return _call(delivery.add, spec, what="VIBuildDelivery.add")


def delivery_finalize(
    delivery,
    path: str | Path,
    *,
    sample_texts: Sequence[str] = (),
    check_overlaps: bool = True,
    edge_tolerance_in: float = 0.02,
):
    """删模板源页、落盘、跑 StructuralQA；引擎在 fail 时抛 ValueError，这里转成结构化报告。"""
    try:
        return delivery.finalize(
            Path(path),
            sample_texts=list(sample_texts),
            check_overlaps=check_overlaps,
            edge_tolerance_in=edge_tolerance_in,
        )
    except ValueError as exc:
        if "QA failed" not in str(exc):
            raise
        return structural_qa(
            path,
            plans=delivery.plans,
            sample_texts=sample_texts,
            check_overlaps=check_overlaps,
            edge_tolerance_in=edge_tolerance_in,
        )


def structural_qa(
    path: str | Path,
    *,
    expected_slides: int | None = None,
    plans: Sequence[Mapping[str, Any]] | None = None,
    sample_texts: Sequence[str] = (),
    min_font_size_pt: float = 11,
    check_overlaps: bool = True,
    edge_tolerance_in: float = 0.02,
):
    require_engine()
    return _call(
        _mod("pptx_designer.qa").run_structural_qa,
        str(path),
        expected_slides=expected_slides,
        vi_plans=[dict(p) for p in (plans or [])] or None,
        sample_texts=list(sample_texts),
        min_font_size_pt=min_font_size_pt,
        check_overlaps=check_overlaps,
        edge_tolerance_in=edge_tolerance_in,
        what="run_structural_qa",
    )


def variant_violations(plans: Sequence[Mapping[str, Any]]) -> list[str]:
    return list(_call(_mod("pptx_designer.enterprise.vi_context").validate_variant_sequence, plans, what="validate_variant_sequence"))


def report_to_dict(report) -> dict[str, Any]:
    """StructuralQAReport → 可 JSON 的字典。"""
    import dataclasses

    try:
        return dataclasses.asdict(report)
    except TypeError:
        return {
            "status": getattr(report, "status", None),
            "fatal": [str(item) for item in getattr(report, "fatal", [])],
            "warnings": [str(item) for item in getattr(report, "warnings", [])],
        }


__all__ = [
    "MIN_ENGINE_VERSION",
    "EngineContractError",
    "EngineError",
    "EngineTooOld",
    "EngineUnavailable",
    "compile_content",
    "compile_framework",
    "delivery_add",
    "delivery_finalize",
    "extract_context",
    "installed_version",
    "make_adapter",
    "merge_context",
    "merge_vi_context",
    "new_delivery",
    "normalize_context",
    "open_presentation",
    "report_to_dict",
    "require_engine",
    "structural_qa",
    "variant_violations",
]
