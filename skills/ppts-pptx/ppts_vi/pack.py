# -*- coding: utf-8 -*-
"""模板包加载。

一个模板包目录：
    <id>/
    ├── base.pptx      母版（theme 槽位写穿）+ 框架原型页 + 固定视觉层参考页
    ├── context.json   审校版 design_context（引擎 schema 1.0）
    ├── layouts/*.json 该模板的特色内容页版式（可选）
    ├── meta.json      面板元数据 + 标签 + 叙事套装
    ├── assets/        装饰/图标/示例图（带 provenance）
    └── thumbs/        逐版式缩略图（构建脚本生成）

核心版式库（assets/layouts/core）与主题无关，所有包共享；包内 layouts 覆盖同名核心版式。
"""
from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Any, Mapping

from . import layouts as layouts_mod

CORE_LAYOUTS_DIR = Path(__file__).resolve().parent.parent / "assets" / "layouts" / "core"


class PackError(ValueError):
    pass


class TemplatePack:
    def __init__(self, directory: str | Path, *, core_layouts_dir: str | Path | None = None, variant_of: str | None = None):
        self.directory = Path(directory)
        self.id = self.directory.name
        self.meta = self._read_json(self.directory / "meta.json") if (self.directory / "meta.json").is_file() else {}
        self.context = self._read_json(self.directory / "context.json")
        self.base_pptx = self.directory / "base.pptx"
        if not self.base_pptx.is_file():
            raise PackError(f"{self.id}: 缺 base.pptx")
        core_dir = Path(core_layouts_dir) if core_layouts_dir else CORE_LAYOUTS_DIR
        merged: dict[str, dict[str, Any]] = dict(layouts_mod.load_layout_dir(core_dir))
        # 变体继承基包的模板特色页（包内 layouts/）；自有 layouts/ 再覆盖
        base_id = variant_of or (self.meta.get("variantOf") if isinstance(self.meta.get("variantOf"), str) else None)
        if base_id and re.fullmatch(r"[a-z0-9-]+", base_id):
            base_layouts = layouts_mod.load_layout_dir(self.directory.parent / base_id / "layouts")
            merged.update(base_layouts)
        merged.update(layouts_mod.load_layout_dir(self.directory / "layouts"))
        self.layouts = merged
        self.name = self.meta.get("name") or self.id

    @staticmethod
    def _read_json(path: Path) -> dict[str, Any]:
        if not path.is_file():
            raise PackError(f"缺文件 {path}")
        with open(path, "r", encoding="utf-8") as fh:
            return json.load(fh)

    # ── 框架页 ──
    def framework_roles(self) -> list[str]:
        return [item.get("role") for item in self.context.get("framework_pages", []) if isinstance(item, Mapping) and item.get("role")]

    def framework_slot_schema(self, role: str) -> dict[str, Any]:
        """把 content_slots（引擎字段）转成预算层认识的 schema。"""
        schema: dict[str, Any] = {}
        for slot in self.context.get("content_slots", []):
            if not isinstance(slot, Mapping) or slot.get("page_role") != role:
                continue
            spec: dict[str, Any] = {"type": "string", "slot_id": str(slot["id"])}
            if slot.get("max_chars") is not None:
                spec["max_chars"] = int(slot["max_chars"])
            if slot.get("required", True) is False:
                spec["optional"] = True
            schema[str(slot.get("name") or slot["id"])] = spec
        return schema

    def framework_slot_values(self, role: str, values: Mapping[str, Any]) -> dict[str, str]:
        """短名 → 全局唯一 slot id；未提供的可选槽位绑空串（严格契约下不能留模板样例文字）。"""
        schema = self.framework_slot_schema(role)
        out: dict[str, str] = {}
        for short, spec in schema.items():
            value = values.get(short)
            out[str(spec["slot_id"])] = "" if value is None else str(value)
        return out

    def slot_geometry(self, role: str) -> dict[str, dict[str, float]]:
        """框架槽位的几何（供几何级溢出估算）。"""
        out = {}
        for slot in self.context.get("content_slots", []):
            if isinstance(slot, Mapping) and slot.get("page_role") == role and isinstance(slot.get("bounds"), Mapping):
                b = slot["bounds"]
                out[str(slot.get("name") or slot["id"])] = {k: float(b[k]) for k in ("left", "top", "width", "height")}
        return out

    # ── 内容页 ──
    def layouts_by_family(self) -> dict[str, list[dict[str, Any]]]:
        out: dict[str, list[dict[str, Any]]] = {}
        for layout in self.layouts.values():
            out.setdefault(layout["family"], []).append(layout)
        return out

    def atom_styles(self) -> dict[str, Any]:
        return dict(self.context.get("atom_styles") or {})

    def safe_area(self) -> dict[str, float]:
        from . import grid

        return grid.safe_box(self.context)

    def min_font_size(self) -> float:
        value = (self.context.get("visual_grammar") or {}).get("min_font_size")
        return float(value) if value is not None else 11.0

    def fixed_base_id(self, layout: Mapping[str, Any]) -> str | None:
        return layout.get("fixed_base") or None

    # ── 样例文字（防泄漏） ──
    _PLACEHOLDER_WORDS = {"TITLE", "SUBTITLE", "KICKER", "META"}

    def sample_texts(self) -> list[str]:
        """框架原型页的样例文字。跳过通用占位符（TITLE/00 等）——它们会以子串形式
        误伤正常文案（如 100%、8,000）；真正残留的未认领框架文字由严格文本契约在
        compile_framework 时拦截（unowned framework text shapes）。

        用户转换包（kind=converted）原型文字就是用户内容本身，用户照抄原标题/结语是
        合法用法，不做样例泄漏比对（仍受严格文本契约约束）。"""
        if self.meta.get("kind") == "converted":
            return []
        texts: list[str] = []
        try:
            from . import engine

            prs = engine.open_presentation(self.base_pptx)
        except Exception:
            return texts
        try:
            # 只取框架原型页（chrome 参考页的页码字段会随 fixed_base 复制到每页，不算泄漏）
            reference = {int(p.get("reference_slide")) for p in self.context.get("framework_pages", []) if isinstance(p, Mapping) and p.get("reference_slide")}
            for number, slide in enumerate(prs.slides, start=1):
                if number not in reference:
                    continue
                for shape in slide.shapes:
                    if not (getattr(shape, "has_text_frame", False) and shape.text.strip()):
                        continue
                    value = shape.text.strip()
                    if len(value) <= 2 or value.upper() in self._PLACEHOLDER_WORDS:
                        continue
                    texts.append(value)
        finally:
            try:
                prs.close()
            except Exception:
                pass
        return texts

    def summary(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "directory": str(self.directory),
            "framework_roles": self.framework_roles(),
            "layouts": sorted(self.layouts.keys()),
            "families": sorted(self.layouts_by_family().keys()),
            "tags": self.meta.get("tags", []),
            "scenario": self.meta.get("scenario", ""),
        }


def discover(root: str | Path, *, core_layouts_dir: str | Path | None = None) -> list[TemplatePack]:
    root = Path(root)
    out: list[TemplatePack] = []
    if not root.is_dir():
        return out
    for entry in sorted(os.listdir(root)):
        candidate = root / entry
        if (candidate / "context.json").is_file():
            out.append(TemplatePack(candidate, core_layouts_dir=core_layouts_dir))
    return out


__all__ = ["CORE_LAYOUTS_DIR", "PackError", "TemplatePack", "discover"]
