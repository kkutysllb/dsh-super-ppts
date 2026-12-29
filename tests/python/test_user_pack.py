# -*- coding: utf-8 -*-
"""用户模板包契约测试（userpack.py）：合成上传 deck 转换、内置包复制、审校补丁、校验。

运行：~/.dsh/venvs/dsh-super-ppts/bin/python tests/python/test_user_pack.py
"""
from __future__ import annotations

import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SKILL = ROOT / "skills" / "ppts-pptx"
sys.path.insert(0, str(SKILL))

from ppts_vi import engine, pack as pack_mod, theme, userpack  # noqa: E402

BUILTIN = SKILL / "assets" / "builtin"
HAS_ENGINE = engine.installed_version() is not None and engine._parse_version(engine.installed_version()) >= engine._parse_version(engine.MIN_ENGINE_VERSION)


def _rgb(hex_color: str):
    from pptx.dml.color import RGBColor

    return RGBColor.from_string(hex_color.lstrip("#").upper())


def _make_upload_deck(path: Path) -> None:
    from pptx import Presentation
    from pptx.enum.shapes import MSO_SHAPE
    from pptx.util import Emu, Inches, Pt

    prs = Presentation()
    prs.slide_width = Emu(int(13.333 * 914400))
    prs.slide_height = Emu(int(7.5 * 914400))
    blank = prs.slide_layouts[6]

    def rect(slide, x, y, w, h, color, shape=MSO_SHAPE.RECTANGLE):
        shp = slide.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
        shp.fill.solid()
        shp.fill.fore_color.rgb = _rgb(color)
        shp.line.fill.background()
        return shp

    def text(slide, x, y, w, h, content, size, color, bold=False):
        tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
        tf = tb.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        run = p.add_run()
        run.text = content
        run.font.size = Pt(size)
        run.font.bold = bold
        run.font.name = "PingFang SC"
        run.font.color.rgb = _rgb(color)
        return tb

    # slide 1: cover (dark navy bg + orange accent bar + white title + gray subtitle)
    s = prs.slides.add_slide(blank)
    rect(s, 0, 0, 13.333, 7.5, "#12263A")
    rect(s, 0.8, 1.4, 1.2, 0.06, "#E4572E")
    text(s, 0.8, 2.0, 11.0, 1.2, "年度经营复盘与下季计划", 36, "#FFFFFF", bold=True)
    text(s, 0.8, 3.9, 10.0, 0.6, "增长质量改善，但利润承压", 18, "#A9B8CC")
    # slide 2: content
    s = prs.slides.add_slide(blank)
    rect(s, 0, 0, 13.333, 7.5, "#12263A")
    text(s, 0.8, 0.8, 11.0, 0.8, "三条关键结论与行动建议", 28, "#FFFFFF", bold=True)
    for i, line in enumerate(["华东区域收入领跑全国", "毛利率承压需优化成本", "应收周转环比改善"]):
        text(s, 0.9, 2.2 + i * 0.7, 10.0, 0.5, line, 16, "#D7E0EA")
    # slide 3: closing
    s = prs.slides.add_slide(blank)
    rect(s, 0, 0, 13.333, 7.5, "#12263A")
    text(s, 2.0, 2.8, 9.33, 1.0, "谢谢 · 欢迎讨论", 40, "#FFFFFF", bold=True)
    text(s, 2.0, 4.0, 9.33, 0.6, "数据口径与明细见附录", 16, "#A9B8CC")
    prs.save(str(path))


@unittest.skipUnless(HAS_ENGINE, "需要 pptx-designer 引擎")
class UserPackTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="ppts-up-test-"))

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_convert_review_and_verify(self):
        deck = self.tmp / "upload.pptx"
        _make_upload_deck(deck)
        out = self.tmp / "pack"
        review = userpack.convert_pptx(deck, out, pack_id="up-test01", name="上传模板", render_thumbs=False)
        self.assertEqual(review["pack"]["kind"], "converted")
        self.assertTrue(review["pack"]["darkMode"])
        self.assertEqual(review["palette"]["background"].upper(), "#12263A")
        self.assertEqual(review["palette"]["ink"].upper(), "#FFFFFF")
        self.assertEqual(review["palette"]["accent"].upper(), "#E4572E")
        self.assertTrue(review["contrast"]["ok"], review["contrast"])
        roles = [f["role"] for f in review["framework"]]
        self.assertEqual(roles, ["cover", "closing"])
        cover_slots = {s["name"]: s for s in review["framework"][0]["slots"]}
        self.assertEqual(cover_slots["title"]["placeholder"][:4], "年度经营")
        self.assertTrue(cover_slots["title"]["required"])
        self.assertFalse(cover_slots["subtitle"]["required"])
        self.assertIn("header", review)
        self.assertEqual(review["locks"], ["colors.background"])
        # 包结构：base.pptx/context.json/meta.json
        for name in ("base.pptx", "context.json", "meta.json"):
            self.assertTrue((out / name).is_file(), name)
        # 框架页 + 追加了 chrome 页
        prs = engine.open_presentation(out / "base.pptx")
        self.assertEqual(len(prs.slides), 4)
        ctx = json.loads((out / "context.json").read_text(encoding="utf-8"))
        self.assertEqual(ctx["fixed_bases"]["chrome"]["reference_slide"], 4)
        # 校验
        v = userpack.verify_pack(out)
        self.assertTrue(v["ok"], v.get("error", v.get("status")))
        self.assertEqual(v["fatalCount"], 0)

    def test_patch_edits_palette_slots_locks_and_rejects_bad(self):
        deck = self.tmp / "upload.pptx"
        _make_upload_deck(deck)
        out = self.tmp / "pack"
        userpack.convert_pptx(deck, out, pack_id="up-test02", name="上传模板", render_thumbs=False)
        review = userpack.apply_patch(out, {
            "name": "我的品牌模板",
            "description": "改色后",
            "palette": {"accent": "#2F6FEB", "accent-text": "#5B86F7"},
            "typography": {"heading": "PingFang SC", "body": "PingFang SC"},
            "locks": ["colors.background", "typography"],
            "slots": [{"id": "cover.title", "name": "headline", "maxChars": 24, "required": True}],
        })
        self.assertEqual(review["pack"]["name"], "我的品牌模板")
        self.assertEqual(review["palette"]["accent"].upper(), "#2F6FEB")
        self.assertEqual(review["locks"], ["colors.background", "typography"])
        slot = review["framework"][0]["slots"][0]
        self.assertEqual(slot["name"], "headline")
        self.assertEqual(slot["id"], "cover.headline")
        self.assertEqual(slot["maxChars"], 24)
        meta = json.loads((out / "meta.json").read_text(encoding="utf-8"))
        self.assertEqual(meta["name"], "我的品牌模板")
        self.assertEqual(meta["accent"].upper(), "#2F6FEB")
        # context 中 atom_styles 已按新强调色重建；字体锁记录
        ctx = json.loads((out / "context.json").read_text(encoding="utf-8"))
        self.assertEqual(ctx["atom_styles"]["kpi.number"]["color"], "accent-text")
        self.assertIn("typography", [l["field"] for l in ctx["locks"]])
        # 校验仍通过
        v = userpack.verify_pack(out)
        self.assertTrue(v["ok"], v.get("error", v.get("status")))
        # 非法输入拒绝
        with self.assertRaises(userpack.UserPackError) as cm:
            userpack.apply_patch(out, {"palette": {"accent": "red"}})
        self.assertEqual(cm.exception.code, "bad-request")
        with self.assertRaises(userpack.UserPackError):
            userpack.apply_patch(out, {"slots": [{"id": "nope", "maxChars": 10}]})
        with self.assertRaises(userpack.UserPackError):
            userpack.apply_patch(out, {"locks": ["colors.nope"]})
        with self.assertRaises(userpack.UserPackError) as cm2:
            userpack.apply_patch(out, {"slots": [{"id": "closing.subtitle", "name": "title"}]})
        self.assertEqual(cm2.exception.code, "bad-request")

    def test_copy_builtin_and_variant(self):
        src = BUILTIN / "builtin-exec-review"
        out = self.tmp / "copy-base"
        review = userpack.copy_builtin_pack(src, out, pack_id="copy-exec-a1b2", name="高管经营汇报 副本")
        self.assertEqual(review["pack"]["kind"], "copy")
        self.assertEqual(review["pack"]["copiedFrom"], "builtin-exec-review")
        # 版式数随核心版式库演进（19→26 + 每包 3 特色页），从源包 meta 推导而非写死
        src_meta = json.loads((src / "meta.json").read_text(encoding="utf-8"))
        self.assertEqual(review["pack"]["layouts"], len(src_meta["layouts"]))
        self.assertEqual(review["pack"]["frameworkRoles"], ["cover", "section", "closing"])
        self.assertTrue(review["contrast"]["ok"])
        self.assertEqual(len(list((out / "layouts").glob("*.json"))), 3)
        self.assertTrue((out / "thumbs" / "framework-cover.jpg").is_file())
        self.assertTrue((out / "samples.json").is_file())
        v = userpack.verify_pack(out)
        self.assertTrue(v["ok"], v.get("error", v.get("status")))
        # 变体复制：继承基包特色页 + 拥有自己的配色与封面
        vsrc = BUILTIN / "builtin-exec-review-light"
        vout = self.tmp / "copy-variant"
        vreview = userpack.copy_builtin_pack(vsrc, vout, pack_id="copy-exec-light-c3d4", name="浅色版 副本")
        vsrc_meta = json.loads((vsrc / "meta.json").read_text(encoding="utf-8"))
        self.assertEqual(vreview["pack"]["layouts"], len(vsrc_meta["layouts"]))
        self.assertNotIn("variantOf", json.loads((vout / "meta.json").read_text(encoding="utf-8")))
        self.assertEqual(len(list((vout / "layouts").glob("*.json"))), 3)
        self.assertEqual(vreview["palette"]["background"].upper(), "#EFF0F3")
        # 变体缩略图从基包补齐
        self.assertTrue((vout / "thumbs" / "exr-verdict-signals.jpg").is_file())
        self.assertTrue((vout / "thumbs" / "framework-section.jpg").is_file())
        vv = userpack.verify_pack(vout)
        self.assertTrue(vv["ok"], vv.get("error", vv.get("status")))
        # pack 可被 TemplatePack 加载（相邻版式轮换等核心能力可用）
        tpl = pack_mod.TemplatePack(vout)
        out_meta = json.loads((out / "meta.json").read_text(encoding="utf-8"))
        self.assertEqual(len(tpl.layouts), len(out_meta["layouts"]))

    def test_refuses_to_wipe_foreign_out_dir(self):
        # 防「out-dir 误传为 user-packs 根」：含其它包目录/其它 meta.id 时拒绝清空
        root = self.tmp / 'packs-root'
        (root / 'existing-pack').mkdir(parents=True)
        with self.assertRaises(userpack.UserPackError) as cm:
            _make_upload_deck(self.tmp / 'd.pptx')
            userpack.convert_pptx(self.tmp / 'd.pptx', root, pack_id='up-x', name='x', render_thumbs=False)
        self.assertEqual(cm.exception.code, 'bad-request')
        self.assertTrue((root / 'existing-pack').is_dir(), '既有包目录必须保留')
        other = self.tmp / 'other-pack'
        userpack.convert_pptx(self.tmp / 'd.pptx', other, pack_id='up-own', name='own', render_thumbs=False)
        # 同一包覆盖重建允许
        userpack.convert_pptx(self.tmp / 'd.pptx', other, pack_id='up-own', name='own2', render_thumbs=False)
        # 目录内已有其它 meta.id → 拒绝
        with self.assertRaises(userpack.UserPackError):
            userpack.convert_pptx(self.tmp / 'd.pptx', other, pack_id='up-other', name='x', render_thumbs=False)

    def test_copy_missing_source_raises(self):
        with self.assertRaises(userpack.UserPackError):
            userpack.copy_builtin_pack(self.tmp / "nope", self.tmp / "x", pack_id="copy-x", name="x")


if __name__ == "__main__":
    unittest.main()
