import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs as parseExportArgs, pageUrl, outName } from '../skills/ppts-html/scripts/export_html.js'
import { parseArgs as parseQcArgs, scanStatic, extractReport } from '../skills/ppts-html/scripts/qc_html.js'

/**
 * HTML 质检与导出脚本契约（零依赖，不启动真实浏览器）：
 *  - qc_html.js 静态规则用 fixture 字符串（写临时目录，不触碰存储根）
 *  - 三个新形态模板必须通过 qc_html.js 静态扫描（--no-browser）
 *  - export_html.js --page / --all-pages 参数解析（import 纯函数，不启动浏览器）
 */

const ROOT = process.cwd()
const QC = join(ROOT, 'skills', 'ppts-html', 'scripts', 'qc_html.js')
const FORMS = join(ROOT, 'skills', 'ppts-html', 'forms')
const NEW_FORMS = ['scroll-story', 'data-dashboard', 'interactive-quiz']
const PREVIEW_LIMIT = 300 * 1024

function fixture(opts = {}) {
  const o = Object.assign({ lang: 'zh-CN', title: '质检夹具', style: true, data: true, head: '', body: '' }, opts)
  const htmlOpen = o.lang === null ? '<html>' : '<html lang="' + o.lang + '">'
  const title = o.title === null ? '' : '<title>' + o.title + '</title>\n'
  const style = o.style ? '<style>@media (prefers-reduced-motion: reduce){*{animation:none!important}}</style>\n' : ''
  const data = o.data ? '<script type="application/json" id="ppts-data">{"meta":{"title":"fixture"}}</script>\n' : ''
  return '<!doctype html>\n' + htmlOpen + '\n<head>\n<meta charset="utf-8">\n' + title
    + '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
    + '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC&display=swap">\n'
    + style + o.head + '</head>\n<body>\n<main><h1>标题</h1><p>正文</p></main>\n' + o.body + '\n' + data + '</body>\n</html>'
}

function withTempHtml(html, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'sp-html-qc-test-'))
  try {
    const file = join(dir, 'fixture.html')
    writeFileSync(file, html, 'utf8')
    return fn(file, dir)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function runQc(args) {
  try {
    const stdout = execFileSync(process.execPath, [QC, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    return { code: 0, report: JSON.parse(stdout), stderr: '' }
  } catch (e) {
    let report = null
    try { report = JSON.parse(String(e.stdout || '')) } catch (e2) { report = null }
    return { code: e.status, report, stderr: String(e.stderr || '') }
  }
}

test('qc_html 静态：合法夹具通过（含无尾斜杠 preconnect 与 Google Fonts）', () => {
  const html = fixture()
  const r = scanStatic(html)
  assert.equal(r.ok, true, JSON.stringify(r.errors))
  assert.equal(r.external.count, 0)
  assert.equal(r.emojiIcons.count, 0)
  assert.equal(r.reducedMotion, true)
  assert.equal(r.lang, 'zh-CN')
  assert.equal(r.pptsData, true)
  assert.equal(r.title, '质检夹具')
  assert.equal(r.warnings.length, 0)
})

test('qc_html CLI：--no-browser 只跑静态，exit 0，runtime=skipped', () => withTempHtml(fixture(), (file) => {
  const { code, report } = runQc([file, '--no-browser', '--json'])
  assert.equal(code, 0)
  assert.equal(report.ok, true)
  assert.equal(report.static.ok, true)
  assert.equal(report.runtime.status, 'skipped')
  assert.equal(report.runtime.ok, true)
  assert.equal(report.static.errors.length, 0)
}))

test('qc_html 静态：非白名单外链（CDN/相对脚本/外链样式）判 error；data: 图片放行', () => {
  const html = fixture({
    body: '<script src="https://cdn.tailwindcss.com"></script>\n<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/x.css">\n<script src="./app.js"></script>\n<img src="data:image/png;base64,AAAA" alt="ok">'
  })
  const r = scanStatic(html)
  assert.equal(r.ok, false)
  assert.equal(r.external.count, 3)
  assert.deepEqual(r.external.violations.map(v => v.tag), ['script', 'link', 'script'])
  assert.ok(r.external.violations.some(v => v.url === 'https://cdn.tailwindcss.com'))
  assert.ok(r.external.violations.some(v => v.url === './app.js'))
  const err = r.errors.find(e => e.rule === 'external')
  assert.ok(err)
  withTempHtml(html, (file) => {
    const { code, report } = runQc([file, '--no-browser', '--json'])
    assert.equal(code, 1)
    assert.equal(report.ok, false)
    assert.ok(report.static.errors.some(e => e.rule === 'external'))
  })
})

test('qc_html 静态：emoji 作图标判 error；正文里的 emoji 不拦', () => {
  const bad = fixture({ body: '<button class="icon-btn"><i class="icon">🔥</i></button>' })
  const rb = scanStatic(bad)
  assert.equal(rb.ok, false)
  assert.equal(rb.emojiIcons.count, 1)
  assert.ok(rb.errors.some(e => e.rule === 'emoji-icon'))
  withTempHtml(bad, (file) => {
    const { code, report } = runQc([file, '--no-browser', '--json'])
    assert.equal(code, 1)
    assert.equal(report.static.emojiIcons.count, 1)
  })

  const okHtml = fixture({ body: '<p>完成 🎉</p><span class="icon">ok</span>' })
  const ro = scanStatic(okHtml)
  assert.equal(ro.emojiIcons.count, 0)
  assert.equal(ro.ok, true)
})

test('qc_html 静态：缺 prefers-reduced-motion 为 warning，--strict 才失败', () => {
  const html = fixture({ style: false })
  const r = scanStatic(html)
  assert.equal(r.ok, true)
  assert.equal(r.reducedMotion, false)
  assert.ok(r.warnings.some(w => w.rule === 'reduced-motion'))
  withTempHtml(html, (file) => {
    const plain = runQc([file, '--no-browser', '--json'])
    assert.equal(plain.code, 0)
    assert.equal(plain.report.ok, true)
    const strict = runQc([file, '--no-browser', '--strict', '--json'])
    assert.equal(strict.code, 1)
    assert.equal(strict.report.ok, false)
    assert.equal(strict.report.strict, true)
  })
})

test('qc_html 静态：缺 lang / 缺 title / 占位 title 判 error', () => {
  const noLang = scanStatic(fixture({ lang: null }))
  assert.equal(noLang.ok, false)
  assert.ok(noLang.errors.some(e => e.rule === 'lang'))
  const noTitle = scanStatic(fixture({ title: null }))
  assert.equal(noTitle.ok, false)
  assert.ok(noTitle.errors.some(e => e.rule === 'title'))
  const placeholder = scanStatic(fixture({ title: 'TODO 改这里' }))
  assert.equal(placeholder.ok, false)
  assert.ok(placeholder.errors.some(e => e.rule === 'title'))
})

test('qc_html 静态：缺 ppts-data 为 warning；--strict 失败', () => {
  const html = fixture({ data: false })
  const r = scanStatic(html)
  assert.equal(r.pptsData, false)
  assert.equal(r.ok, true)
  assert.ok(r.warnings.some(w => w.rule === 'ppts-data'))
  withTempHtml(html, (file) => {
    const strict = runQc([file, '--no-browser', '--strict', '--json'])
    assert.equal(strict.code, 1)
    assert.equal(strict.report.ok, false)
  })
})

test('qc_html CLI：--json <文件> 写报告并回显 JSON', () => withTempHtml(fixture(), (file, dir) => {
  const out = join(dir, 'qc-report.json')
  const { code, report } = runQc([file, '--no-browser', '--json', out])
  assert.equal(code, 0)
  assert.equal(report.ok, true)
  assert.equal(existsSync(out), true)
  const disk = JSON.parse(readFileSync(out, 'utf8'))
  assert.equal(disk.ok, true)
  assert.equal(disk.runtime.status, 'skipped')
  assert.equal(disk.static.pptsData, true)
}))

test('qc_html：extractReport 兼容属性顺序与 HTML 序列化', () => {
  const dom = '<html><body><script type="application/json" id="__qc_report">{"ok":true,"n":2}</script></body></html>'
  assert.deepEqual(extractReport(dom, '__qc_report'), { ok: true, n: 2 })
  const reversed = '<html><body><script id="__qc_report" type="application/json">{"ok":false}</script></body></html>'
  assert.deepEqual(extractReport(reversed), { ok: false })
  assert.equal(extractReport('<html></html>'), null)
})

test('三个新形态模板：静态扫描全绿（外链/emoji/reduced-motion/lang/title/ppts-data）', () => {
  for (const form of NEW_FORMS) {
    const template = join(FORMS, form, 'assets', 'template.html')
    assert.equal(existsSync(template), true, '缺少模板: ' + template)
    const html = readFileSync(template, 'utf8')
    const r = scanStatic(html)
    assert.equal(r.ok, true, form + ' static errors: ' + JSON.stringify(r.errors))
    assert.equal(r.external.count, 0, form + ' 存在外链')
    assert.equal(r.emojiIcons.count, 0, form + ' 存在 emoji 图标')
    assert.equal(r.reducedMotion, true, form + ' 缺 reduced-motion')
    assert.equal(r.pptsData, true, form + ' 缺 ppts-data')
    assert.equal(r.lang, 'zh-CN', form + ' lang')
    assert.ok(r.title && r.title.length > 0, form + ' title')
    assert.deepEqual(r.warnings, [], form + ' 存在 warning: ' + JSON.stringify(r.warnings))
    const { code, report } = runQc([template, '--no-browser', '--json'])
    assert.equal(code, 0, form + ' CLI exit')
    assert.equal(report.ok, true, form + ' CLI ok')
    assert.equal(report.runtime.status, 'skipped')
  }
})

test('三个新形态：预览图 ≥3 张、单张 ≤300KB、SKILL 引用存在', () => {
  for (const form of NEW_FORMS) {
    const dir = join(FORMS, form)
    const assets = join(dir, 'assets')
    const previews = readdirSync(assets).filter(f => /^preview-.*\.png$/.test(f))
    assert.ok(previews.length >= 3, form + ' 预览图不足 3 张: ' + previews.join(','))
    for (const p of previews) {
      const size = statSync(join(assets, p)).size
      assert.ok(size > 0 && size <= PREVIEW_LIMIT, form + '/' + p + ' 超过 300KB: ' + size)
    }
    const skill = readFileSync(join(dir, 'SKILL.md'), 'utf8')
    assert.ok(/交付前 checklist/.test(skill), form + ' SKILL 缺交付前 checklist')
    assert.ok(skill.includes('references/data-schema.md'), form + ' SKILL 缺 data-schema 引用')
    for (const p of previews) assert.ok(skill.includes('assets/' + p), form + ' SKILL 未引用预览 ' + p)
    for (const p of ['SKILL.md', 'assets/template.html', 'references/data-schema.md']) {
      assert.equal(existsSync(join(dir, p)), true, form + ' 缺文件 ' + p)
    }
  }
})

test('export_html.js：--page 参数解析（import 纯函数，不启动浏览器）', () => {
  const d = parseExportArgs(['page.html'])
  assert.equal(d.file, 'page.html')
  assert.equal(d.page, null)
  assert.equal(d.allPages, null)
  assert.equal(d.width, 1920)
  assert.equal(d.height, 1080)
  assert.equal(d.budget, 8000)

  const p = parseExportArgs(['page.html', '--page', '3', '--png', 'out.png'])
  assert.equal(p.page, 3)
  assert.equal(p.png, 'out.png')
  assert.equal(p.file, 'page.html')

  const pdf = parseExportArgs(['--pdf', 'deck.pdf', '--page', '2', '--width', '1280', '--height', '720', '--budget', '9000', 'page.html'])
  assert.equal(pdf.pdf, 'deck.pdf')
  assert.equal(pdf.page, 2)
  assert.equal(pdf.width, 1280)
  assert.equal(pdf.height, 720)
  assert.equal(pdf.budget, 9000)
  assert.equal(pdf.file, 'page.html')

  assert.throws(() => parseExportArgs(['page.html', '--page', '0']), /页码/)
  assert.throws(() => parseExportArgs(['page.html', '--page', '-1']), /页码/)
  assert.throws(() => parseExportArgs(['page.html', '--page', 'abc']), /页码/)
  assert.throws(() => parseExportArgs(['page.html', '--page']), /页码/)
  assert.throws(() => parseExportArgs(['page.html', '--width', 'nope']), /正数/)
  assert.throws(() => parseExportArgs(['page.html', '--png']), /输出路径/)
})

test('export_html.js：--all-pages / 未知参数 / pageUrl / outName', () => {
  const a = parseExportArgs(['page.html', '--all-pages', 'qc/pages'])
  assert.equal(a.allPages, 'qc/pages')
  const b = parseExportArgs(['page.html', '--all-pages'])
  assert.equal(b.allPages, true)
  const u = parseExportArgs(['--unknown-flag', 'page.html', '--all-pages', 'dir'])
  assert.deepEqual(u.unknown, ['unknown-flag'])
  assert.equal(u.file, 'page.html')

  assert.equal(pageUrl('file:///D:/x/page.html', 3), 'file:///D:/x/page.html#p=3')
  assert.equal(pageUrl('file:///D:/x/page.html', null), 'file:///D:/x/page.html')
  assert.equal(outName('deck', 1, 6), 'deck-p01.png')
  assert.equal(outName('deck', 10, 120), 'deck-p010.png')
  assert.equal(outName('deck', 1, 1), 'deck-p01.png')
})

test('qc_html.js：参数解析（--json 可带 .json 路径 / --no-browser / --strict）', () => {
  const a = parseQcArgs(['page.html', '--json', 'report.json', '--no-browser', '--strict'])
  assert.equal(a.file, 'page.html')
  assert.equal(a.json, true)
  assert.equal(a.jsonPath, 'report.json')
  assert.equal(a.noBrowser, true)
  assert.equal(a.strict, true)
  const b = parseQcArgs(['page.html', '--json', '--no-browser'])
  assert.equal(b.json, true)
  assert.equal(b.jsonPath, null)
  assert.equal(b.file, 'page.html')
  const c = parseQcArgs(['--strict', 'page.html', '--weird'])
  assert.equal(c.strict, true)
  assert.deepEqual(c.unknown, ['weird'])
  assert.equal(c.file, 'page.html')
})
