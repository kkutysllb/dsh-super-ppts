import json
import os
import subprocess
import sys
import tempfile
import unittest

from pptx import Presentation
from pptx.util import Pt
from pptx.dml.color import RGBColor

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = os.path.abspath(os.path.join(HERE, '..', '..', 'skills', 'ppts-pptx', 'scripts', 'check_template_conformance.py'))

CONTRACT = {
    'schemaVersion': 1,
    'templateId': 'tpl-test',
    'sourceHash': 'sha256:test',
    'status': 'parsed',
    'levels': [
        {'level': '顶部标题', 'role': 'title', 'font': '微软雅黑', 'sizePt': 18, 'color': '#8B0000', 'enforced': True, 'source': 'file'},
        {'level': '综述内容', 'role': 'body', 'font': '微软雅黑', 'sizePt': 12, 'enforced': True, 'source': 'file'},
    ],
    'observed': {'fonts': ['微软雅黑'], 'sizesPt': [9, 10, 12, 18, 21]},
    'tolerances': {'sizePt': 0.5, 'colorDeltaE': 3, 'lineSpacing': 0.05},
}


def make_deck(path, title_pt, body_pt, title_name='sp:title', body_name='sp:body',
              title_font='微软雅黑', body_font='微软雅黑', title_inherit=False):
    prs = Presentation()
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    t = slide.shapes.add_textbox(0, 0, 8000000, 800000)
    t.name = title_name
    r = t.text_frame.paragraphs[0].add_run()
    r.text = '标题'
    if not title_inherit:
        r.font.size = Pt(title_pt)
    r.font.name = title_font
    r.font.color.rgb = RGBColor(0x8B, 0x00, 0x00)
    b = slide.shapes.add_textbox(0, 1000000, 8000000, 2000000)
    b.name = body_name
    r2 = b.text_frame.paragraphs[0].add_run()
    r2.text = '正文'
    r2.font.size = Pt(body_pt)
    r2.font.name = body_font
    prs.save(path)


class ConformanceTest(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.tmp = self.tmpdir.name

    def tearDown(self):
        self.tmpdir.cleanup()

    def run_check(self, deck):
        contract_path = os.path.join(self.tmp, 'contract.json')
        with open(contract_path, 'w', encoding='utf-8') as f:
            json.dump(CONTRACT, f, ensure_ascii=False)
        return subprocess.run(
            [sys.executable, SCRIPT, deck, '--contract', contract_path, '--json'],
            capture_output=True,
            text=True,
        )

    def test_correct_sizes_pass(self):
        deck = os.path.join(self.tmp, 'ok.pptx')
        make_deck(deck, 18, 12)
        p = self.run_check(deck)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertTrue(json.loads(p.stdout)['ok'])

    def test_wrong_sizes_fail(self):
        deck = os.path.join(self.tmp, 'bad.pptx')
        make_deck(deck, 28, 20)
        p = self.run_check(deck)
        self.assertEqual(p.returncode, 1, p.stdout + p.stderr)
        data = json.loads(p.stdout)
        self.assertFalse(data['ok'])
        self.assertTrue(any(i['role'] == 'title' and i['status'] == 'FAIL' for i in data['items']))

    def test_hierarchy_swap_fails(self):
        deck = os.path.join(self.tmp, 'swap.pptx')
        make_deck(deck, 12, 18)
        p = self.run_check(deck)
        self.assertEqual(p.returncode, 1, p.stdout + p.stderr)

    def test_untagged_is_unverified(self):
        deck = os.path.join(self.tmp, 'untagged.pptx')
        make_deck(deck, 18, 12, title_name='TextBox 1', body_name='TextBox 2')
        p = self.run_check(deck)
        self.assertEqual(p.returncode, 1, p.stdout + p.stderr)
        self.assertGreater(json.loads(p.stdout)['summary']['unverified'], 0)

    def test_decoration_skipped(self):
        deck = os.path.join(self.tmp, 'deco.pptx')
        make_deck(deck, 18, 12, title_name='sp:decoration', body_name='sp:body')
        p = self.run_check(deck)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)

    def test_font_alias_passes(self):
        deck = os.path.join(self.tmp, 'alias.pptx')
        make_deck(deck, 18, 12, title_font='雅黑', body_font='雅黑')
        p = self.run_check(deck)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)

    def test_inherited_title_fails(self):
        deck = os.path.join(self.tmp, 'inherit.pptx')
        make_deck(deck, 18, 12, title_inherit=True)
        p = self.run_check(deck)
        self.assertEqual(p.returncode, 1, p.stdout + p.stderr)


if __name__ == '__main__':
    unittest.main()
