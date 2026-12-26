#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""user_pack：用户模板包 CLI（convert / copy / review / patch / verify / list）。

宿主（src/userpacks.ts）以专属引擎解释器调用，所有子命令 stdout 末行输出 JSON：
    convert --pptx <src.pptx> --out-dir <dir> --id <id> --name <名称> [--description ..] [--scenario ..] [--tags a,b]
    copy    --from <内置包目录> --out-dir <dir> --id <id> [--name <名称>]
    review  --pack <dir>
    patch   --pack <dir> --patch <patch.json>       （或 --patch - 从 stdin 读）
    verify  --pack <dir>
退出码：0 = ok；2 = 业务/校验错误（stdout 仍输出 JSON，含 ok:false/error/code）；1 = 未预期异常。
"""
from __future__ import annotations

import argparse
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

from ppts_vi import userpack  # noqa: E402


def _emit(payload: dict, code: int) -> int:
    print(json.dumps(payload, ensure_ascii=False, default=str))
    return code


def main() -> int:
    parser = argparse.ArgumentParser(description="用户模板包：转换/复制/审校/补丁/校验")
    sub = parser.add_subparsers(dest="cmd", required=True)
    p_conv = sub.add_parser("convert")
    p_conv.add_argument("--pptx", required=True)
    p_conv.add_argument("--out-dir", required=True)
    p_conv.add_argument("--id", required=True)
    p_conv.add_argument("--name", required=True)
    p_conv.add_argument("--description", default="")
    p_conv.add_argument("--scenario", default="")
    p_conv.add_argument("--tags", default="")
    p_conv.add_argument("--no-thumbs", action="store_true")
    p_copy = sub.add_parser("copy")
    p_copy.add_argument("--from", dest="src", required=True)
    p_copy.add_argument("--out-dir", required=True)
    p_copy.add_argument("--id", required=True)
    p_copy.add_argument("--name", default="")
    p_rev = sub.add_parser("review")
    p_rev.add_argument("--pack", required=True)
    p_patch = sub.add_parser("patch")
    p_patch.add_argument("--pack", required=True)
    p_patch.add_argument("--patch", required=True)
    p_ver = sub.add_parser("verify")
    p_ver.add_argument("--pack", required=True)
    args = parser.parse_args()
    try:
        if args.cmd == "convert":
            tags = [t.strip() for t in args.tags.split(",") if t.strip()]
            review = userpack.convert_pptx(args.pptx, args.out_dir, pack_id=args.id, name=args.name, description=args.description, scenario=args.scenario, tags=tags, render_thumbs=not args.no_thumbs)
            return _emit({"ok": True, "review": review}, 0)
        if args.cmd == "copy":
            review = userpack.copy_builtin_pack(args.src, args.out_dir, pack_id=args.id, name=args.name)
            return _emit({"ok": True, "review": review}, 0)
        if args.cmd == "review":
            return _emit({"ok": True, "review": userpack.build_review(args.pack)}, 0)
        if args.cmd == "patch":
            if args.patch == "-":
                patch = json.load(sys.stdin)
            else:
                if not os.path.isfile(args.patch):
                    return _emit({"ok": False, "error": f"patch 文件不存在：{args.patch}", "code": "not-found"}, 2)
                with open(args.patch, "r", encoding="utf-8") as fh:
                    patch = json.load(fh)
            review = userpack.apply_patch(args.pack, patch)
            return _emit({"ok": True, "review": review}, 0)
        if args.cmd == "verify":
            return _emit({"ok": True, "verify": userpack.verify_pack(args.pack)}, 0)
    except userpack.UserPackError as exc:
        return _emit({"ok": False, "error": str(exc), "code": exc.code}, 2)
    except Exception as exc:  # noqa: BLE001 - 结构化回报
        return _emit({"ok": False, "error": f"{type(exc).__name__}: {exc}", "code": "internal"}, 1)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
