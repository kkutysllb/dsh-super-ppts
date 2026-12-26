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
        for path in themes:
            base = json.loads(path.read_text(encoding="utf-8"))
            vs = V.all_variants(base)
            self.assertEqual(len(vs), 9, base["id"])
            self.assertEqual(len({t["id"] for t in vs}), 9)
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

        self.assertEqual(len(V.COLOR_VARIANTS), 2)
        self.assertEqual(len(V.INDUSTRIES), 7)
        self.assertEqual(len(V.COLOR_VARIANTS) * 16 + 16, 48)
        self.assertGreaterEqual(16 * (1 + len(V.COLOR_VARIANTS) + len(V.INDUSTRIES)), 100)


if __name__ == "__main__":
    unittest.main()