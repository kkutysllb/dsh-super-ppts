#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""vi_build：模板包 + outline JSON → 原生可编辑 PPTX + QC 报告。

用法：
    python3 vi_build.py --pack <模板包目录> --outline <outline.json> --output <deck.pptx> \
        [--report <report.json>] [--lenient] [--core-layouts <dir>] [--check-only]

退出码：0 = PASS / PASS_WITH_WARNINGS；2 = NEEDS_REVISION（预算或几何问题，改文案后重跑）；
1 = FAIL（StructuralQA fatal）。stdout 输出报告 JSON（compact）。

outline JSON：
    {"title": "...", "pages": [
      {"page_role": "cover", "slots": {"kicker": "...", "title": "...", "subtitle": "..."}},
      {"page_role": "content", "page_goal": "metrics", "slots": {"kicker": "...", "title": "...", "items": [...]},
       "source_refs": ["material-1"], "layout": "kpi-row-3"}   # layout 可省略，由 page_goal 路由
    ]}
"""
from __future__ import annotations

import argparse
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

from ppts_vi import builder, pack as pack_mod  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="模板包 + outline → PPTX")
    parser.add_argument("--pack", required=True, help="模板包目录")
    parser.add_argument("--outline", required=True, help="outline JSON 文件")
    parser.add_argument("--output", help="输出 PPTX 路径（--check-only 时可省略）")
    parser.add_argument("--report", help="报告 JSON 落盘路径")
    parser.add_argument("--lenient", action="store_true", help="有问题也渲染，交给 StructuralQA")
    parser.add_argument("--check-only", action="store_true", help="只做预算/几何预检，不渲染")
    parser.add_argument("--core-layouts", help="核心版式库目录（默认 assets/layouts/core）")
    args = parser.parse_args()

    with open(args.outline, "r", encoding="utf-8") as fh:
        outline = json.load(fh)
    try:
        tpl = pack_mod.TemplatePack(args.pack, core_layouts_dir=args.core_layouts)
    except pack_mod.PackError as exc:
        print(json.dumps({"status": "FAIL", "error": str(exc)}, ensure_ascii=False))
        return 1
    try:
        if args.check_only:
            records = []
            recent = []
            for index, page in enumerate(outline.get("pages") or [], start=1):
                record = builder.probe_page(tpl, index, page, recent)
                records.append(record)
                if record.get("variant_id"):
                    recent.append(record["variant_id"])
            issues = [{**i, "page": r["index"]} for r in records for i in r["issues"]]
            report = {"status": "NEEDS_REVISION" if issues else "PASS", "pages": records, "budget_issues": issues, "output": None}
        else:
            if not args.output:
                parser.error("--output 必填（除非 --check-only）")
            report = builder.build_deck(outline, tpl, args.output, strict=not args.lenient)
    except Exception as exc:  # 引擎契约错误 / 渲染错误：结构化回报而不是栈
        report = {"status": "FAIL", "error": f"{type(exc).__name__}: {exc}", "output": args.output}
    text = json.dumps(report, ensure_ascii=False, default=str)
    if args.report:
        os.makedirs(os.path.dirname(os.path.abspath(args.report)), exist_ok=True)
        with open(args.report, "w", encoding="utf-8") as fh:
            fh.write(text)
    print(text)
    return {"PASS": 0, "PASS_WITH_WARNINGS": 0, "NEEDS_REVISION": 2}.get(report.get("status"), 1)


if __name__ == "__main__":
    raise SystemExit(main())
