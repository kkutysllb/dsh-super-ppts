/**
 * v2.3.3 工具新能力回归：模板精简投影/推荐、渲染结构化输出、ppts_qc 参数装配、
 * ppts_speaker_notes 真脚本集成（环境缺 python-pptx 时自动跳过）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { isolateHome } from './_home.mjs'

const HOME = isolateHome('ppts-tools-new-')
const store = join(HOME, '.dsh', 'super-ppts')
const templatesDir = join(store, 'templates')
mkdirSync(templatesDir, { recursive: true })
const tplFile = join(templatesDir, 'tplstyle.pptx')
writeFileSync(tplFile, 'style-template-bytes')
writeFileSync(join(store, 'registry.json'), JSON.stringify({
  templates: [{ id: 'tplstyle', name: '公司通用模板', description: '标题用微软雅黑。正文 16 号。', file: tplFile, size: 19, uploadedAt: '2026-11-07T00:00:00.000Z' }],
  defaultTemplate: 'tplstyle',
  prefs: { defaultFormat: 'pptx', renderReview: 'deliverable-only', outputDir: '', styleNotes: '配色不超过三种。字体统一微软雅黑' },
}, null, 2))

const { packageRoot, runTemplates, runRender, pptsTemplatesTool } = await import('../lib/tools.js')
const { loadBuiltinTemplates } = await import('../lib/builtin-templates.js')
const { runPptxQc } = await import('../lib/qc.js')
const { pptsQcTool } = await import('../lib/qc-tool.js')
const { pptsSpeakerNotesTool } = await import('../lib/speaker-notes.js')
const { assertOutputMatchesSchema, sanitizeToolOutput } = await import('../lib/tool-utils.js')

test('ppts_templates list：内置模板精简投影（去 thumbSvg/pack、保留选型字段），detail 全量', () => {
  const list = runTemplates({})
  assert.equal(list.ok, true)
  assert.ok(Array.isArray(list.builtinTemplates) && list.builtinTemplates.length >= 4)
  for (const entry of list.builtinTemplates) {
    assert.equal(entry.source, 'builtin')
    assert.equal(typeof entry.id, 'string')
    assert.equal(typeof entry.name, 'string')
    assert.equal(typeof entry.description, 'string')
    assert.equal(typeof entry.scenario, 'string')
    assert.ok(Array.isArray(entry.tags))
    assert.equal(typeof entry.ratio, 'string')
    assert.equal(typeof entry.accent, 'string')
    assert.equal(typeof entry.darkMode, 'boolean')
    assert.equal(entry.thumbSvg, undefined, 'list 不得带 thumbSvg')
    assert.equal(entry.pack, undefined, 'list 不得带 pack 细节')
    assert.equal(entry.frameworkSlots, undefined)
    assert.equal(entry.layouts, undefined)
  }
  const rawBuiltins = loadBuiltinTemplates()
  assert.ok(rawBuiltins.some(item => typeof item.thumbSvg === 'string' && item.thumbSvg.includes('<svg')))
  const listJson = JSON.stringify(list)
  assert.equal(listJson.includes('<svg'), false, 'list 输出不应含 SVG 源码')
  assert.ok(JSON.stringify(list.builtinTemplates).length < JSON.stringify(rawBuiltins).length)

  const detailBuiltin = runTemplates({ action: 'detail', id: 'builtin-exec-review' })
  assert.equal(detailBuiltin.ok, true)
  assert.equal(detailBuiltin.template.source, 'builtin')
  assert.ok(detailBuiltin.template.pack !== undefined)
  assert.ok(Array.isArray(detailBuiltin.template.pack.layouts) && detailBuiltin.template.pack.layouts.length > 0)
  assert.ok(detailBuiltin.template.pack.frameworkSlots !== undefined)
  assert.equal(typeof detailBuiltin.template.thumbSvg, 'string')
  assert.ok(listJson.length > 0)
  assertOutputMatchesSchema(pptsTemplatesTool.output.schema, sanitizeToolOutput(detailBuiltin, pptsTemplatesTool.output.schema))
})

test('ppts_templates：templates 条目补 source=user，constraints 不再重复全局风格备注', () => {
  const list = runTemplates({})
  assert.equal(list.ok, true)
  const entry = list.templates.find(item => item.id === 'tplstyle')
  assert.ok(entry !== undefined)
  assert.equal(entry.source, 'user')
  assert.deepEqual(entry.constraints, ['标题用微软雅黑', '正文 16 号'])
  assert.deepEqual(list.globalConstraints, ['配色不超过三种', '字体统一微软雅黑'])
  for (const item of list.templates) {
    assert.equal(item.constraints.some(text => text.includes('配色不超过三种')), false, '全局约束不应重复进每个模板条目')
  }
  const detail = runTemplates({ action: 'detail', id: 'tplstyle' })
  assert.equal(detail.ok, true)
  assert.equal(detail.template.source, 'user')
  assert.deepEqual(detail.globalConstraints, ['配色不超过三种', '字体统一微软雅黑'])
  assert.equal(detail.prefs.styleNotes.includes('配色不超过三种'), true)
  assertOutputMatchesSchema(pptsTemplatesTool.output.schema, sanitizeToolOutput(list, pptsTemplatesTool.output.schema))
})

test('ppts_templates recommend：确定性、按场景/行业/受众/深色排序并给理由', () => {
  const first = runTemplates({ action: 'recommend', scenario: '季度汇报', industry: '制造', audience: '高管', tone: '克制' })
  const second = runTemplates({ action: 'recommend', scenario: '季度汇报', industry: '制造', audience: '高管', tone: '克制' })
  assert.equal(first.ok, true)
  assert.deepEqual(first.recommendations, second.recommendations, '同一输入必须确定性同结果')
  assert.ok(first.recommendations.length > 0 && first.recommendations.length <= 3)
  assert.ok(first.recommendations[0].id.startsWith('builtin-exec-review'), '季度汇报→exec-review 系（含制造业行业变体）')
  assert.ok(first.recommendations[0].reasons.some(reason => reason.includes('制造') || reason.includes('汇报')))
  for (const item of first.recommendations) {
    assert.ok(item.reasons.length > 0, item.id + ' 必须有非空理由')
    assert.equal(typeof item.score, 'number')
    assert.ok(!('thumbSvg' in item) && !('pack' in item))
  }
  for (let i = 1; i < first.recommendations.length; i += 1) {
    assert.ok(first.recommendations[i - 1].score >= first.recommendations[i].score, '必须按得分降序')
  }

  const healthcare = runTemplates({ action: 'recommend', industry: '医疗' })
  assert.equal(healthcare.recommendations[0].id, 'builtin-healthcare')
  const roadshow = runTemplates({ action: 'recommend', audience: '投资人' })
  assert.equal(roadshow.recommendations[0].id, 'builtin-bp-roadshow')
  const dark = runTemplates({ action: 'recommend', scenario: '数据大屏', dark: true })
  assert.equal(dark.recommendations[0].id, 'builtin-dark-dashboard')
  assert.equal(dark.recommendations[0].darkMode, true)

  const limited = runTemplates({ action: 'recommend', scenario: '汇报', limit: 1 })
  assert.equal(limited.recommendations.length, 1)
  const clamped = runTemplates({ action: 'recommend', scenario: '汇报', limit: 99 })
  assert.ok(clamped.recommendations.length <= 5)

  const empty = runTemplates({ action: 'recommend' })
  assert.equal(empty.ok, true)
  assert.equal(empty.recommendations[0].id, 'builtin-minimal')
  assert.match(empty.recommendations[0].reasons[0], /回退/)
  assert.ok(empty.gaps.includes('未提供使用场景或主题'))
  assert.ok(empty.gaps.includes('未提供受众'))
  assert.match(empty.hint, /候选/)
  assertOutputMatchesSchema(pptsTemplatesTool.output.schema, sanitizeToolOutput(first, pptsTemplatesTool.output.schema))
  assertOutputMatchesSchema(pptsTemplatesTool.output.schema, sanitizeToolOutput(empty, pptsTemplatesTool.output.schema))
})

test('ppts_render：outDir 缺省 render_review、显式目录透传；结构化字段齐全', async () => {
  const ws = mkdtempSync(join(HOME, 'render-'))
  const deck = join(ws, 'deck.pptx')
  writeFileSync(deck, 'fake-pptx')
  let seenOutDir = null
  const stub = async (input) => {
    seenOutDir = input.outDir
    return { ok: true, outDir: input.outDir, pdfPath: join(input.outDir, 'deck.pdf'), pngPaths: [join(input.outDir, 'deck-1.png')], log: 'tail' }
  }
  const defaulted = await runRender({ pptxPath: deck }, { renderDeck: stub })
  assert.equal(defaulted.ok, true)
  assert.equal(seenOutDir, join(ws, 'render_review'))
  assert.equal(defaulted.outDir, join(ws, 'render_review'))
  assert.equal(defaulted.pdfPath, join(ws, 'render_review', 'deck.pdf'))
  assert.deepEqual(defaulted.pngPaths, [join(ws, 'render_review', 'deck-1.png')])
  assert.equal(defaulted.pageCount, 1)
  assert.equal(defaulted.output, 'tail')
  const explicitDir = mkdtempSync(join(HOME, 'render-out-'))
  const explicit = await runRender({ pptxPath: deck, outDir: explicitDir }, { renderDeck: stub })
  assert.equal(seenOutDir, explicitDir)
  assert.equal(explicit.outDir, explicitDir)
})

test('runPptxQc：typography 阈值透传（minSizePt/font/maxColors）与 specPath/contract 组合', async () => {
  const ws = mkdtempSync(join(HOME, 'qc-args-'))
  const deck = join(ws, 'deck.pptx')
  writeFileSync(deck, 'fake-pptx')
  const specPath = join(ws, 'spec.json')
  writeFileSync(specPath, JSON.stringify({ levelRules: [{ level: '标题', font: '微软雅黑', sizePt: 18 }] }))
  const calls = []
  const runCheck = async (_py, script, args) => {
    calls.push({ script, args })
    return { ok: true, stdout: JSON.stringify({ ok: true, items: [] }), stderr: '' }
  }
  const generic = await runPptxQc({
    deckPath: deck, qcDir: join(ws, 'qc1'), contract: null,
    minSizePt: 12, fonts: ['微软雅黑', 'Arial'], maxColors: 3,
    deps: { python: { cmd: 'python', args: [] }, runCheck },
  })
  assert.equal(generic.ok, true)
  assert.deepEqual(generic.checks.map(item => item.id), ['structure', 'typography'])
  assert.deepEqual(generic.checks.map(item => item.blockers), [[], []])
  const typoArgs = calls.find(item => item.script.endsWith('check_typography.py')).args
  assert.equal(typoArgs.includes('--min-size-pt'), true)
  assert.equal(typoArgs[typoArgs.indexOf('--min-size-pt') + 1], '12')
  assert.equal(typoArgs.filter(item => item === '--font').length, 2)
  assert.equal(typoArgs[typoArgs.indexOf('--max-colors') + 1], '3')
  assert.equal(typoArgs.includes('--spec'), false)

  calls.length = 0
  const withSpec = await runPptxQc({
    deckPath: deck, qcDir: join(ws, 'qc2'),
    contract: {
      schemaVersion: 1, templateId: 'tpl', sourceHash: 'sha256:x', parsedAt: 'x', status: 'parsed', mode: 'enforce',
      levels: [{ level: '标题', role: 'title', font: '微软雅黑', sizePt: 18, enforced: true, source: 'file' }],
      constraints: [], observed: { fonts: [], sizesPt: [] },
      tolerances: { sizePt: 0.5, colorDeltaE: 3, lineSpacing: 0.05 },
      enforcement: { declared: 'strict', observed: 'advisory', exemptRatioWarn: 0.15 },
    },
    specPath,
    deps: { python: { cmd: 'python', args: [] }, runCheck },
  })
  assert.equal(withSpec.ok, true)
  assert.deepEqual(withSpec.checks.map(item => item.id), ['structure', 'typography', 'conformance'])
  const specTypo = calls.find(item => item.script.endsWith('check_typography.py')).args
  assert.equal(specTypo[specTypo.indexOf('--spec') + 1], specPath, '显式 specPath 优先于由契约派生的 spec')
  const conformance = calls.find(item => item.script.endsWith('check_template_conformance.py')).args
  assert.equal(conformance[conformance.indexOf('--contract') + 1], join(ws, 'qc2', 'contract.json'))
  const failed = await runPptxQc({
    deckPath: deck, qcDir: join(ws, 'qc3'), contract: null,
    deps: {
      python: { cmd: 'python', args: [] },
      runCheck: async (_py, script) => script.endsWith('validate_pptx.py')
        ? { ok: false, stdout: JSON.stringify({ ok: false, items: [{ status: 'FAIL', check: 'shape', detail: '缺标题' }] }), stderr: '' }
        : { ok: true, stdout: JSON.stringify({ ok: true, items: [] }), stderr: '' },
    },
  })
  assert.equal(failed.ok, false)
  assert.equal(failed.checks[0].blockers.length, 1)
  assert.equal(failed.blockers.length, 1)
})

test('ppts_qc 真脚本集成：对样例 deck 跑结构+排版并落报告（缺 python-pptx 时跳过）', async (t) => {
  const ws = mkdtempSync(join(HOME, 'qc-real-'))
  const deck = join(ws, 'deck.pptx')
  copyFileSync(join(packageRoot, 'demos', 'pptx-demo.pptx'), deck)
  const result = await pptsQcTool.execute({ pptxPath: deck })
  assertOutputMatchesSchema(pptsQcTool.output.schema, result)
  if (result.ok === false && (result.code === 'python-missing' || result.code === 'missing-dependency')) {
    t.skip('环境缺 python-pptx：' + result.message.slice(0, 80))
    return
  }
  assert.equal(result.checks.length, 2, '无契约时只跑 structure + typography')
  assert.deepEqual(result.checks.map(item => item.id), ['structure', 'typography'])
  assert.equal(typeof result.ok, 'boolean')
  for (const check of result.checks) {
    assert.ok(existsSync(check.reportPath), '报告应落盘：' + check.reportPath)
    assert.ok(check.reportPath.includes('qc_review'))
  }
  assert.ok(result.reports.length >= 2)
  if (result.ok === false) assert.equal(result.code, 'qc-blocked')
  if (!result.ok) assert.ok(result.blockers.length > 0)
})

test('ppts_speaker_notes 真脚本集成：写入备注并另存 .notes.pptx（缺 python-pptx 时跳过）', async (t) => {
  const ws = mkdtempSync(join(HOME, 'notes-real-'))
  const deck = join(ws, 'deck.pptx')
  copyFileSync(join(packageRoot, 'demos', 'pptx-demo.pptx'), deck)
  const result = await pptsSpeakerNotesTool.execute({ pptxPath: deck, notes: [{ page: 1, text: '开场只讲结论，30 秒内说完。' }] })
  assertOutputMatchesSchema(pptsSpeakerNotesTool.output.schema, result)
  if (result.ok === false && (result.code === 'python-missing' || result.code === 'missing-dependency')) {
    t.skip('环境缺 python-pptx：' + result.message.slice(0, 80))
    return
  }
  assert.equal(result.ok, true, result.message)
  assert.equal(result.pagesWritten, 1)
  assert.equal(result.validated, true)
  assert.ok(result.totalPages >= 1)
  assert.equal(result.outputPath, join(ws, 'deck.notes.pptx'))
  assert.ok(existsSync(result.outputPath), '另存的 .notes.pptx 应存在')
  assert.ok(!existsSync(join(ws, 'deck.notes.notes.pptx')))
  assert.equal(readFileSync(deck).length > 0, true)
})

process.on('exit', () => rmSync(HOME, { recursive: true, force: true }))
