# -*- coding: utf-8 -*-
"""ppts_vi 契约测试：引擎兼容层 / 预算 / 路由 / 展开器 / 模板包 / 端到端构建 / CLI。

运行：~/.dsh/venvs/dsh-super-ppts/bin/python -m pytest tests/python/test_ppts_vi.py -q
或：  python3 tests/python/test_ppts_vi.py
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SKILL = ROOT / "skills" / "ppts-pptx"
sys.path.insert(0, str(SKILL))

from ppts_vi import budget, engine, grid, layouts as L, pack as P, router, theme  # noqa: E402

PACK_DIR = SKILL / "assets" / "builtin" / "builtin-exec-review"
SAMPLES = json.loads((SKILL / "assets" / "layouts" / "samples.json").read_text(encoding="utf-8"))
HAS_ENGINE = engine.installed_version() is not None and engine._parse_version(engine.installed_version()) >= engine._parse_version(engine.MIN_ENGINE_VERSION)
HAS_PACK = (PACK_DIR / "context.json").is_file()


class EngineCompatTests(unittest.TestCase):
    def test_version_parsing(self):
        self.assertLess(engine._parse_version("1.0.0b10"), engine._parse_version("1.0.0b11"))
        self.assertLess(engine._parse_version("1.0.0b11"), engine._parse_version("1.0.0rc1"))
        self.assertLess(engine._parse_version("1.0.0rc1"), engine._parse_version("1.0.0"))
        self.assertEqual(engine._parse_version("nope"), (0, 0, 0, 3, 0))

    def test_require_engine(self):
        if not HAS_ENGINE:
            with self.assertRaises(engine.EngineError):
                engine.require_engine()
            self.skipTest("engine not installed")
        info = engine.require_engine()
        self.assertEqual(info["min"], engine.MIN_ENGINE_VERSION)

    def test_public_surface(self):
        for name in engine.__all__:
            self.assertTrue(hasattr(engine, name), name)


class BudgetTests(unittest.TestCase):
    def test_cjk_width_and_lines(self):
        self.assertGreater(budget.text_em("中文"), budget.text_em("ab"))
        self.assertEqual(budget.lines_needed("一二三四五六七八九十" * 2, 20, 3.0), 2)  # 3in=216pt/20pt≈10.8 字/行

    def test_max_chars_follows_geometry(self):
        self.assertEqual(budget.max_chars(2.0, 0.5, 20), 7)  # 144pt/20 = 7.2 → 7；一行
        self.assertGreater(budget.max_chars(2.0, 1.0, 20), budget.max_chars(2.0, 0.5, 20))

    def test_check_slots(self):
        schema = {"title": {"type": "string", "max_chars": 4}, "items": {"type": "array", "min": 2, "max": 3, "item": {"type": "string", "max_chars": 3}}, "note": {"type": "string", "optional": True}}
        ok = budget.check_slots(schema, {"title": "四字标题", "items": ["ab", "cd"]})
        self.assertEqual(ok, [])
        bad = budget.check_slots(schema, {"title": "太长的标题啊", "items": ["a"]})
        codes = {i["code"] for i in bad}
        self.assertEqual(codes, {"over_max_chars", "under_min_items"})
        self.assertEqual(budget.check_slots(schema, {"title": "x", "items": ["a", "b"], "extra": 1}), [])


class RouterTests(unittest.TestCase):
    def test_family_for(self):
        self.assertEqual(router.family_for("metrics"), "metrics")
        self.assertEqual(router.family_for("关键指标"), "metrics")
        self.assertEqual(router.family_for("架构"), "process")
        self.assertIsNone(router.family_for("zzz"))

    def test_route_respects_requires_and_rotates(self):
        lib = L.load_layout_dir(SKILL / "assets" / "layouts" / "core")
        by_family = {}
        for layout in lib.values():
            by_family.setdefault(layout["family"], []).append(layout)
        with self.assertRaises(router.RouteError):
            router.route("图文案例", by_family, values={"points": ["a", "b"]}, all_layouts=lib)  # 无 image 素材：明确拒绝而非硬选
        layout2, _, _ = router.route("图文案例", by_family, values={"points": ["a", "b"], "image": "/tmp/x.png"}, all_layouts=lib)
        self.assertEqual(layout2["id"], "image-right")
        first, _, _ = router.route("要点", by_family, values={"items": ["a", "b", "c", "d"]}, all_layouts=lib)
        second, _, _ = router.route("要点", by_family, values={"items": ["a", "b", "c", "d"]}, recent_variants=[first["variant_id"]], all_layouts=lib)
        self.assertNotEqual(first["variant_id"], second["variant_id"], "相邻同 family 必须轮换 variant")
        with self.assertRaises(router.RouteError):
            router.route("zzz", by_family)


class ExpanderTests(unittest.TestCase):
    def test_grid_repeat_and_relations(self):
        styles = theme.atom_styles_from_tokens({"palette": {"bg": "#1B2F57", "surface": "#27406F", "ink": "#FFF", "muted": "#8FA8D9", "accent": "#3B5FD9", "border": "#3B5488"}, "typography": {"platform_font": True}})
        layout = L.load_layout(SKILL / "assets" / "layouts" / "core" / "kpi-row-3.json")
        header = {"atoms": [{"id": "title", "kind": "text", "bind": "slots.title", "style_ref": "title", "box": [0.8, 0.95, 11.7, 0.85]}], "slots": {"title": {"type": "string", "max_chars": 28}}, "safe_area": {"left": 0.7, "top": 0.45, "width": 11.93, "height": 6.55}, "content_top": 2.2}
        values = {"title": "收入增长 18%", "items": [{"number": "+18%", "label": "营业收入"}, {"number": "-2pt", "label": "利润率"}, {"number": "+32%", "label": "华东"}]}
        result = L.expand(layout, values, styles, header=header)
        numbers = [a for a in result["atoms"] if a["id"].endswith(".number")]
        self.assertEqual(len(numbers), 3)
        xs = sorted(a["geometry"]["left"] for a in numbers)
        self.assertTrue(xs[1] > xs[0] and xs[2] > xs[1], "网格 repeat 应横向排布")
        slots = {r["slot"] for r in result["relations"]}
        self.assertIn("title", slots)
        self.assertIn("items", slots)
        bound = {b["relation_id"] for b in result["relation_bindings"]}
        self.assertEqual(bound, {f"slot:{s}" for s in slots}, "每个关系必须被绑定（引擎 relation_uncovered 是 fatal）")
        self.assertEqual(result["issues"], [])

    def test_estimated_overflow_is_reported_not_shrunk(self):
        styles = theme.atom_styles_from_tokens({"typography": {"platform_font": True}})
        layout = {"id": "t", "family": "x", "variant_id": "v", "goals": [], "slots": {}, "atoms": [{"id": "title", "kind": "text", "bind": "slots.title", "style_ref": "title", "box": [0.8, 0.95, 4.0, 0.5]}]}
        result = L.expand(layout, {"title": "这是一个明显装不下的小盒子标题文案很长很长"}, styles)
        self.assertEqual([i["code"] for i in result["issues"]], ["estimated_overflow"])

    def test_platform_typography(self):
        typo = theme.resolve_typography({"typography": {"platform_font": True}})
        self.assertEqual(typo["heading"], typo["cjk_fallback"])
        self.assertEqual(theme.contrast_ratio("#000000", "#FFFFFF"), 21.0)


NEW_CORE_LAYOUTS = ["funnel-4", "pyramid-4", "gantt-h", "swot-2x2", "persona-1", "quote-wall-6", "code-block"]
STYLES_NEW = theme.atom_styles_from_tokens({"typography": {"heading": "Microsoft YaHei", "body": "Microsoft YaHei", "cjk_fallback": "PingFang SC"}})
SAFE = {"left": 0.7, "top": 0.45, "width": 11.93, "height": 6.55}


def _load_core(lid: str) -> dict:
    return L.load_layout(SKILL / "assets" / "layouts" / "core" / f"{lid}.json")


class NewLayoutMacroTests(unittest.TestCase):
    """6 个新核心版式 + code-block 的宏几何：不溢出、文本不重叠、在安全区内、无越界 issue。"""

    def _expand(self, lid: str, values: dict | None = None):
        layout = _load_core(lid)
        sample = SAMPLES["layouts"][lid] if values is None else values
        return layout, L.expand(layout, sample, STYLES_NEW)

    def test_samples_fit_budget_and_safe_area(self):
        for lid in NEW_CORE_LAYOUTS:
            layout, result = self._expand(lid)
            self.assertEqual(result["issues"], [], lid)
            self.assertEqual(budget.check_slots(L.effective_slots(layout, None), SAMPLES["layouts"][lid]), [], lid)
            for atom in result["atoms"]:
                g = atom["geometry"]
                self.assertGreaterEqual(g["left"], SAFE["left"] - 1e-6, f"{lid}:{atom['id']} left")
                self.assertGreaterEqual(g["top"], SAFE["top"] - 1e-6, f"{lid}:{atom['id']} top")
                self.assertLessEqual(g["left"] + g["width"], SAFE["left"] + SAFE["width"] + 1e-6, f"{lid}:{atom['id']} right")
                self.assertLessEqual(g["top"] + g["height"], SAFE["top"] + SAFE["height"] + 1e-6, f"{lid}:{atom['id']} bottom")
            bound = {b["relation_id"] for b in result["relation_bindings"]}
            self.assertEqual(bound, {f"slot:{r['slot']}" for r in result["relations"]}, lid)

    def test_text_atoms_do_not_overlap(self):
        def overlap(a, b):
            return (max(a["left"], b["left"]) < min(a["left"] + a["width"], b["left"] + b["width"]) - 1e-6
                    and max(a["top"], b["top"]) < min(a["top"] + a["height"], b["top"] + b["height"]) - 1e-6)
        for lid in NEW_CORE_LAYOUTS:
            _, result = self._expand(lid)
            texts = [a for a in result["atoms"] if a["kind"] in {"text", "multiline_text"}]
            for i in range(len(texts)):
                for j in range(i + 1, len(texts)):
                    self.assertFalse(overlap(texts[i]["geometry"], texts[j]["geometry"]), f"{lid}: {texts[i]['id']} × {texts[j]['id']}")

    def test_funnel_and_pyramid_widths(self):
        _, funnel = self._expand("funnel-4")
        bands = [a["geometry"] for a in funnel["atoms"] if a["id"].endswith(".band")]
        widths = [b["width"] for b in bands]
        self.assertEqual(len(widths), 4)
        self.assertTrue(all(widths[i] >= widths[i + 1] for i in range(len(widths) - 1)), f"漏斗自上而下应收窄：{widths}")
        _, pyramid = self._expand("pyramid-4")
        pbands = [a["geometry"] for a in pyramid["atoms"] if a["id"].endswith(".band")]
        pwidths = [b["width"] for b in pbands]
        self.assertTrue(all(pwidths[i] <= pwidths[i + 1] for i in range(len(pwidths) - 1)), f"金字塔顶层应最窄：{pwidths}")
        # 居中：每条色带水平中心一致
        centers = [round(b["left"] + b["width"] / 2, 2) for b in pbands]
        self.assertEqual(len(set(centers)), 1, centers)

    def test_gantt_bars_progress_and_range(self):
        layout = _load_core("gantt-h")
        good = SAMPLES["layouts"]["gantt-h"]
        result = L.expand(layout, good, STYLES_NEW)
        bars = [a["geometry"] for a in result["atoms"] if a["id"].endswith(".bar")]
        self.assertEqual(len(bars), len(good["gantt"]["tasks"]))
        for a, b in zip(bars, bars[1:]):
            self.assertFalse(max(a["top"], b["top"]) < min(a["top"] + a["height"], b["top"] + b["height"]) - 1e-6, "任务条不应重叠")
        involved = {r["slot"] for r in result["relations"]}
        self.assertIn("gantt", involved)
        bad = {"title": "越界测试", "gantt": {"periods": ["P1", "P2", "P3"], "tasks": [
            {"name": "A", "start": 2, "end": 5}, {"name": "B", "start": 3, "end": 1, "progress": 150}]}}
        issues = budget.check_slots(L.effective_slots(layout, None), bad)
        codes = {i["code"] for i in issues}
        self.assertTrue({"over_max", "gantt_range"} <= codes or "over_max" in codes, codes)
        bad_result = L.expand(layout, bad, STYLES_NEW)
        self.assertIn("gantt_range", {i["code"] for i in bad_result["issues"]})
        for atom in bad_result["atoms"]:
            g = atom["geometry"]
            self.assertLessEqual(g["left"] + g["width"], SAFE["left"] + SAFE["width"] + 1e-6, atom["id"])

    def test_persona_and_quote_wall_and_code(self):
        _, persona = self._expand("persona-1")
        ids = {a["id"] for a in persona["atoms"]}
        self.assertIn("persona.avatar", ids)
        self.assertEqual(sum(1 for i in ids if ".pains-" in i and i.endswith(".text")), 3)
        self.assertEqual(sum(1 for i in ids if ".gains-" in i and i.endswith(".text")), 3)
        _, wall = self._expand("quote-wall-6")
        panels = [a for a in wall["atoms"] if a["id"].endswith(".panel")]
        self.assertEqual(len(panels), 6)
        _, code = self._expand("code-block")
        kinds = {a["id"]: a for a in code["atoms"]}
        self.assertIn("code.lineno", kinds)
        self.assertEqual(kinds["code.lineno"]["kind"], "multiline_text")
        self.assertEqual(kinds["code.code"]["style"].get("font_name"), "Consolas")
        self.assertEqual(kinds["code.panel"]["style"].get("fill"), "surface")
        self.assertEqual(len(kinds["code.code"]["data"]), len(SAMPLES["layouts"]["code-block"]["code"].split("\n")))
        # 行数超限：宏报 code_lines_overflow 并裁剪
        long_code = "\n".join(f"line_{i}()" for i in range(30))
        too_long = L.expand(_load_core("code-block"), {"code": long_code, "language": "Python"}, STYLES_NEW)
        self.assertIn("code_lines_overflow", {i["code"] for i in too_long["issues"]})
        self.assertLessEqual(len([a for a in too_long["atoms"] if a["id"] == "code.code"][0]["data"]), 14)

    def test_router_new_families_and_code_layout(self):
        lib = L.load_layout_dir(SKILL / "assets" / "layouts" / "core")
        by_family = {}
        for layout in lib.values():
            by_family.setdefault(layout["family"], []).append(layout)
        cases = {
            "代码示例": "code", "API demo": "code",
            "漏斗": "funnel", "conversion funnel": "funnel",
            "金字塔": "pyramid", "用户画像": "persona",
            "甘特图": "timeline", "路线图": "timeline",
            "SWOT": "matrix", "引用墙": "quote",
        }
        for goal, family in cases.items():
            self.assertEqual(router.family_for(goal), family, goal)
            layout, _, _ = router.route(goal, by_family, all_layouts=lib)
            self.assertEqual(layout["family"], family, goal)
        self.assertEqual(router.family_for("代码"), "code")
        self.assertTrue(by_family.get("code"), "code family 必须有可路由的版式")

    def test_number_and_boolean_budget_rules(self):
        schema = {"n": {"type": "number", "min": 1, "max": 6}, "flag": {"type": "boolean", "optional": True}}
        self.assertEqual(budget.check_slots(schema, {"n": 3}), [])
        self.assertEqual({i["code"] for i in budget.check_slots(schema, {"n": 9})}, {"over_max"})
        self.assertEqual({i["code"] for i in budget.check_slots(schema, {"n": 0})}, {"under_min"})
        self.assertEqual({i["code"] for i in budget.check_slots(schema, {"n": "3"})}, {"wrong_type"})
        self.assertEqual({i["code"] for i in budget.check_slots(schema, {"n": 2, "flag": "yes"})}, {"wrong_type"})


@unittest.skipUnless(HAS_ENGINE and HAS_PACK, "需要引擎与已构建的 exec-review 模板包")
class EndToEndTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pack = P.TemplatePack(PACK_DIR)
        cls.tmp = tempfile.TemporaryDirectory()

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_pack_shape(self):
        self.assertEqual(self.pack.framework_roles(), ["cover", "section", "closing"])
        self.assertTrue({"metrics", "chart", "process"} <= set(self.pack.layouts_by_family()))
        ids = [s["id"] for s in self.pack.context["content_slots"]]
        self.assertEqual(len(ids), len(set(ids)), "框架槽位 id 必须全局唯一（引擎按 id 取首个匹配）")

    def test_samples_build_pass(self):
        from ppts_vi import builder

        pages = [{"page_role": r, "slots": SAMPLES["framework"][r]} for r in ("cover", "section", "closing")]
        pages.append({"page_role": "content", "page_goal": "metrics", "slots": SAMPLES["layouts"]["kpi-row-3"]})
        pages.append({"page_role": "content", "page_goal": "流程", "slots": SAMPLES["layouts"]["process-h-4"]})
        pages.append({"page_role": "content", "page_goal": "趋势", "slots": SAMPLES["layouts"]["chart-takeaway"]})
        out = Path(self.tmp.name) / "deck.pptx"
        report = builder.build_deck({"pages": pages}, self.pack, out)
        self.assertEqual(report["status"], "PASS", json.dumps(report["structural"], ensure_ascii=False)[:800])
        self.assertTrue(out.is_file())
        self.assertEqual(report["structural"]["slide_count"], 6)
        self.assertEqual(len(report["variants"]), 3)

    def test_strict_blocks_over_budget_without_rendering(self):
        from ppts_vi import builder

        pages = [{"page_role": "content", "page_goal": "metrics", "layout": "kpi-row-3", "slots": {"title": "x", "items": [{"number": "1", "label": "a"}] * 4}}]
        out = Path(self.tmp.name) / "never.pptx"
        report = builder.build_deck({"pages": pages}, self.pack, out)
        self.assertEqual(report["status"], "NEEDS_REVISION")
        self.assertFalse(out.exists(), "strict 模式下有问题不得落盘")
        self.assertIn("over_max_items", {i["code"] for i in report["budget_issues"]})

    def test_cli_exit_codes(self):
        outline = Path(self.tmp.name) / "outline.json"
        outline.write_text(json.dumps({"pages": [
            {"page_role": "cover", "slots": SAMPLES["framework"]["cover"]},
            {"page_role": "content", "page_goal": "指标", "slots": SAMPLES["layouts"]["kpi-row-3"]},
        ]}, ensure_ascii=False), encoding="utf-8")
        out = Path(self.tmp.name) / "cli.pptx"
        cmd = [sys.executable, str(SKILL / "scripts" / "vi_build.py"), "--pack", str(PACK_DIR), "--outline", str(outline), "--output", str(out)]
        run = subprocess.run(cmd, capture_output=True, text=True, check=False)
        self.assertEqual(run.returncode, 0, run.stdout[-600:] + run.stderr[-600:])
        self.assertEqual(json.loads(run.stdout.strip().splitlines()[-1])["status"], "PASS")
        bad = Path(self.tmp.name) / "bad.json"
        bad.write_text(json.dumps({"pages": [{"page_role": "content", "page_goal": "指标", "slots": {"title": "这是一条远远超过二十八字预算的标题用来验证预算门会不会在渲染前拦截掉"}}]}, ensure_ascii=False), encoding="utf-8")
        run2 = subprocess.run(cmd[:4] + ["--outline", str(bad)] + cmd[6:], capture_output=True, text=True, check=False)
        self.assertEqual(run2.returncode, 2)
        self.assertEqual(json.loads(run2.stdout.strip().splitlines()[-1])["status"], "NEEDS_REVISION")


class VariantTests(unittest.TestCase):
    def test_all_variants_pass_contrast_for_every_base(self):
        from ppts_vi import variants as V

        themes = sorted((SKILL / "assets" / "themes").glob("*.tokens.json"))
        self.assertGreaterEqual(len(themes), 16, "16 个基模板 token 应齐全")
        expected = len(V.COLOR_VARIANTS) + len(V.INDUSTRIES)
        for path in themes:
            base = json.loads(path.read_text(encoding="utf-8"))
            vs = V.all_variants(base)
            self.assertEqual(len(vs), expected, base["id"])
            self.assertEqual(len({t["id"] for t in vs}), expected)
            for t in vs:
                ctx = theme.tokens_to_context(t)
                r = ctx["semantic_roles"]
                checks = {
                    "ink/bg": (r["ink"], r["background"]),
                    "muted/bg": (r["muted"], r["background"]),
                    "on_primary/accent": (ctx["colors"]["on-primary"], r["accent"]),
                    "accent-text/surface": (r["accent-text"], r["surface"]),
                    "success/bg": (r["success"], r["background"]),
                    "warning/bg": (r["warning"], r["background"]),
                    "danger/bg": (r["danger"], r["background"]),
                }
                for k, (a, b) in checks.items():
                    self.assertGreaterEqual(theme.contrast_ratio(a, b), 4.5, f"{t['id']} {k} {a} on {b}")
                self.assertEqual(t["variantOf"], base["id"])

    def test_variant_counts(self):
        from ppts_vi import variants as V

        base_ids = {json.loads(p.read_text(encoding="utf-8"))["id"] for p in sorted((SKILL / "assets" / "themes").glob("*.tokens.json"))}
        base_count = len(base_ids)
        color_keys = [item["key"] for item in V.COLOR_VARIANTS]
        industry_keys = [item["key"] for item in V.INDUSTRIES]
        self.assertIn("tone", color_keys)
        self.assertIn("vivid", color_keys)
        self.assertIn("calm", color_keys, "低饱和 calm 色变体应已注册")
        self.assertEqual(len(color_keys), len(set(color_keys)))
        self.assertEqual(len(industry_keys), len(set(industry_keys)))
        variants_per_base = len(color_keys) + len(industry_keys)
        total = base_count * (1 + variants_per_base)
        self.assertGreaterEqual(total, 160, "扩容只增不减")
        index_file = SKILL / "assets" / "builtin" / "index.json"
        self.assertTrue(index_file.is_file(), "index.json 应已生成")
        index = json.loads(index_file.read_text(encoding="utf-8"))
        pack_ids = {pack["id"] for pack in index.get("packs", [])}
        self.assertEqual(len(pack_ids), total, "包总数 = 基包数 × (1 + 颜色变体数 + 行业数)")
        for path in sorted((SKILL / "assets" / "themes").glob("*.tokens.json")):
            base = json.loads(path.read_text(encoding="utf-8"))
            self.assertIn(base["id"], pack_ids)
            for variant in V.all_variants(base):
                self.assertIn(variant["id"], pack_ids, "index 应含变体 " + variant["id"])


if __name__ == "__main__":
    unittest.main()
