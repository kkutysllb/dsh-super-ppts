# -*- coding: utf-8 -*-
"""ppts_vi —— 内置模板 2.0 的薄层（插件自带，随包分发）。

站在引擎 pptx-designer 的 VI Build 子系统之上，补齐引擎没有的三件事：
  1. 内容页预算检查（引擎 max_chars 只在框架页路径生效）；
  2. 版式库（JSON 骨架 → 引擎 atomic_build_plan 的确定性展开，含网格 repeat 与宏组件）；
  3. 版式路由（page_goal → family 查表 + variant 轮换防连排）。
另给引擎 API 一层稳定封装（engine 模块），引擎 beta 漂移时只改一处。

唯一允许 import pptx_designer 的模块是 ppts_vi.engine；builder 在函数内惰性导入它。
"""
from . import budget, grid, layouts, pack, qc, router, theme  # noqa: F401

__all__ = ["budget", "grid", "layouts", "pack", "qc", "router", "theme"]
