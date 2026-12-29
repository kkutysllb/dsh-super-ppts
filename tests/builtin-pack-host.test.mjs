import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { isolateHome } from './_home.mjs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resolve } from 'node:path'

const HOME = isolateHome('ppts-builtin-pack-')

/** 计数一律由仓库真源推导：index.json（包清单）/ themes 目录（基包数）/ core 版式目录（核心版式数）。 */
function builtinAssetsRoot() {
  const list = bt.loadBuiltinTemplates()
  const sample = list.find(item => item.pack) ?? list[0]
  return resolve(sample.pack.directory, '..')
}
function readIndex() {
  return JSON.parse(readFileSync(resolve(builtinAssetsRoot(), 'index.json'), 'utf8'))
}
function coreLayoutIds() {
  return readdirSync(resolve(builtinAssetsRoot(), '..', 'layouts', 'core')).filter(name => name.endsWith('.json')).map(name => name.replace(/\.json$/, '')).sort()
}
function themeBaseCount() {
  return readdirSync(resolve(builtinAssetsRoot(), '..', 'themes')).filter(name => name.endsWith('.tokens.json')).length
}
function featureLayoutCount(packDir) {
  try { return readdirSync(join(packDir, 'layouts')).filter(name => name.endsWith('.json')).length } catch { return 0 }
}

const bt = await import('../lib/builtin-templates.js')
const routes = await import('../lib/routes.js')
const pythonMod = await import('../lib/python.js')
const jobs = await import('../lib/jobs.js')
const jobQc = await import('../lib/job-qc.js')

/* ── index.json 加载与回落 ── */

test('loadBuiltinTemplates merges pack projection from assets/builtin/index.json', () => {
  const list = bt.loadBuiltinTemplates()
  assert.ok(list.length >= 16)
  const exec = list.find((item) => item.id === 'builtin-exec-review')
  assert.ok(exec, 'builtin-exec-review should exist')
  assert.ok(exec.pack, 'pack projection should be attached when the pack exists on disk')
  assert.ok(exec.pack.directory.endsWith('builtin-exec-review'))
  assert.ok(existsSync(join(exec.pack.directory, 'base.pptx')))
  assert.ok(exec.pack.layouts.length >= 19)
  const kpi = exec.pack.layouts.find((item) => item.id === 'kpi-row-3')
  assert.ok(kpi)
  assert.equal(kpi.family, 'metrics')
  assert.equal(kpi.thumb, '/super-ppts/templates/builtin-thumb/builtin-exec-review/thumbs/kpi-row-3.jpg')
  assert.deepEqual(exec.pack.frameworkRoles, ['cover', 'section', 'closing'])
  assert.equal(exec.pack.frameworkSlots.cover.title.maxChars, 32)
  assert.equal(exec.pack.frameworkSlots.cover.title.optional, undefined)
  assert.equal(exec.pack.frameworkSlots.cover.kicker.optional, true)
  assert.equal(exec.pack.headerSlots.title.maxChars, 28)
  assert.equal(exec.pack.darkMode, true)
  assert.equal(exec.pack.engineMin, '1.0.0b11')
  assert.ok(exec.pack.samplesPath.endsWith('samples.json'))
  assert.ok(exec.pack.narratives['quarterly-review'])
  assert.equal(exec.thumb, '/super-ppts/templates/builtin-thumb/builtin-exec-review/thumbs/framework-cover.jpg')
})

test('builtinTemplatesFromIndex falls back to hardcoded entries on missing/corrupt index', () => {
  for (const text of [null, '', 'not-json', JSON.stringify({ schema: 'legacy' }), JSON.stringify({ schema: 'ppts-builtin/2.0', packs: 'x' })]) {
    const list = bt.builtinTemplatesFromIndex(text)
    assert.equal(list.length, bt.BUILTIN_TEMPLATES.length)
    assert.ok(list.every((item) => item.pack === undefined), 'fallback entries carry no pack')
  }
})

test('builtinTemplatesFromIndex merges index packs onto matching hardcoded entries by id', () => {
  const raw = JSON.stringify({
    schema: 'ppts-builtin/2.0',
    packs: [{ id: 'builtin-exec-review', name: '硬编码名兜底', layouts: [], families: [], framework_roles: ['cover'], narratives: {}, dark_mode: false, engine: { min: '1.0.0b11' } }],
  })
  const list = bt.builtinTemplatesFromIndex(raw)
  assert.equal(list.length, bt.BUILTIN_TEMPLATES.length)
  const merged = list.find((item) => item.id === 'builtin-exec-review')
  assert.ok(merged && merged.pack, 'pack attaches when base.pptx exists on disk')
  assert.equal(merged.name, '高管经营汇报', 'hardcoded metadata stays the display source of truth')
  // 磁盘上没有 base.pptx 的 index 独有包：不追加（pack 是 vi_build 路径的前提）
  const rawMissing = JSON.stringify({
    schema: 'ppts-builtin/2.0',
    packs: [{ id: 'builtin-brand-new', name: '新包', layouts: [], families: [], framework_roles: [], narratives: {}, dark_mode: false, engine: { min: 'x' } }],
  })
  assert.equal(bt.builtinTemplatesFromIndex(rawMissing).length, bt.BUILTIN_TEMPLATES.length)
})

/* ── builtin-thumb 路由白名单 ── */

test('resolveBuiltinThumbPath whitelists pack thumbs and rejects traversal', () => {
  const ok = routes.resolveBuiltinThumbPath('builtin-exec-review/thumbs/framework-cover.jpg')
  assert.ok(ok.endsWith(join('assets', 'builtin', 'builtin-exec-review', 'thumbs', 'framework-cover.jpg')))
  const layout = routes.resolveBuiltinThumbPath('builtin-exec-review/thumbs/kpi-row-3.jpg')
  assert.ok(layout.endsWith('kpi-row-3.jpg'))
  assert.equal(routes.resolveBuiltinThumbPath('../secrets/thumbs/x.jpg'), null)
  assert.equal(routes.resolveBuiltinThumbPath('builtin-exec-review/thumbs/..%2f..%2f.jpg'), null)
  assert.equal(routes.resolveBuiltinThumbPath('builtin-exec-review/other/kpi-row-3.jpg'), null)
  assert.equal(routes.resolveBuiltinThumbPath('builtin-exec-review/thumbs/UPPER.JPG'), null)
  assert.equal(routes.resolveBuiltinThumbPath('builtin-exec-review/thumbs/sub/dir.jpg'), null)
  // 旧形态：样例 deck <id>[-N].jpg
  const legacy = routes.resolveBuiltinThumbPath('builtin-exec-review', 2)
  assert.ok(legacy.endsWith('builtin-exec-review-2.jpg'))
  assert.equal(routes.resolveBuiltinThumbPath('bad id', 1), null)
  assert.equal(routes.resolveBuiltinThumbPath('builtin-exec-review', 0), null)
})

/* ── findEnginePython 回落 ── */

test('engineVenvPython resolves from QILIN_HOME/DSH_HOME/~/.dsh', () => {
  const rel = pythonMod.VENV_PYTHON_REL
  process.env.QILIN_HOME = '/tmp/qilin-home'
  assert.equal(pythonMod.engineVenvPython(), join(resolve('/tmp/qilin-home'), 'venvs', 'dsh-super-ppts', ...rel))
  delete process.env.QILIN_HOME
  process.env.DSH_HOME = '/tmp/dsh-home'
  assert.equal(pythonMod.engineVenvPython(), join(resolve('/tmp/dsh-home'), 'venvs', 'dsh-super-ppts', ...rel))
  delete process.env.DSH_HOME
  assert.ok(pythonMod.engineVenvPython().includes(join('venvs', 'dsh-super-ppts', ...rel)))
})

test('findEnginePython falls back to the plugin venv when PATH probing misses', async () => {
  const venvRoot = mkdtempSync(join(tmpdir(), 'ppts-engine-venv-'))
  const venvPython = join(venvRoot, 'venvs', 'dsh-super-ppts', 'bin', 'python')
  mkdirSync(join(venvRoot, 'venvs', 'dsh-super-ppts', 'bin'), { recursive: true })
  writeFileSync(venvPython, '#!/bin/sh\nexit 0\n', { mode: 0o755 })
  process.env.DSH_HOME = venvRoot
  const found = await pythonMod.findEnginePython()
  process.env.DSH_HOME = ''
  assert.ok(found, 'engine python must resolve (PATH probe or venv fallback)')
  assert.ok(found.cmd.length > 0)
  rmSync(venvRoot, { recursive: true, force: true })
})

/* ── vi_build 报告 → 闸门状态映射 ── */

function newBuiltinJob(fastMode) {
  return jobs.createJob({
    title: '内置包生成',
    brief: { topic: 't', format: 'pptx', templateId: 'builtin-exec-review', templateName: '高管经营汇报', templateSource: 'builtin', ...(fastMode ? { fastMode: true } : {}) },
    workspace: { id: 'w', name: 'w', path: HOME },
  })
}

function planWithSlots(jobId) {
  jobs.approveGate(jobId, 'G0')
  return jobs.setJobPlan(jobId, {
    pages: [
      { title: '封面', page_role: 'cover', slots: { title: '收入增长 18%', subtitle: '三个信号' } },
      { title: '关键指标', layout: 'kpi-row-3', slots: { kicker: '关键指标', title: '收入增长 18%', items: [{ number: '+18%', label: '收入' }, { number: '-2.4pt', label: '利润率' }, { number: '+32%', label: '华东' }] } },
    ],
    visualDirection: '深藏蓝克制',
  })
}

const outlineShape = (job) => jobQc.outlineFromPlan(job)

test('outlineFromPlan maps plan pages to vi_build outline', () => {
  const job = newBuiltinJob(false)
  planWithSlots(job.id)
  const outline = outlineShape(jobs.requireJob(job.id))
  assert.equal(outline.pages.length, 2)
  assert.equal(outline.pages[0].page_role, 'cover')
  assert.equal(outline.pages[0].layout, undefined)
  assert.equal(outline.pages[1].page_role, 'content')
  assert.equal(outline.pages[1].layout, 'kpi-row-3')
  // 缺 slots → null（宿主派 outline 修复工单）
  jobs.setJobPlan(job.id, { pages: [{ title: '无槽位' }], visualDirection: 'x' })
  assert.equal(outlineShape(jobs.requireJob(job.id)), null)
})

test('NEEDS_REVISION report fails G3 and dispatches a repair workorder (no artifact)', async () => {
  const job = newBuiltinJob(false)
  planWithSlots(job.id)
  jobs.approveGate(job.id, 'G1')
  let calls = 0
  const outcome = await jobQc.runJobQc(job.id, {
    findEngine: async () => ({ cmd: 'python3', args: [] }),
    runViBuild: async () => {
      calls += 1
      return { ok: false, stdout: JSON.stringify({ status: 'NEEDS_REVISION', pages: [], budget_issues: [{ code: 'overflow', slot: 'title', message: '超字数' }], structural: { status: 'NEEDS_REVISION', fatal: [], warnings: [] } }), stderr: '' }
    },
    renderDeck: async () => { throw new Error('must not render failed build') },
  })
  assert.equal(calls, 1)
  assert.equal(outcome.code, 'qc-blocked')
  assert.equal(outcome.job.gates.G3.status, 'rejected')
  assert.equal(outcome.job.repairCycles, 1)
  assert.equal(outcome.job.artifacts.length, 0)
  const repair = outcome.job.workorders.find((item) => item.title.startsWith('修复'))
  assert.ok(repair, 'repair workorder dispatched')
  assert.ok(repair.prompt.includes('overflow'))
  assert.equal(outcome.job.nextAction.kind, 'workorder')
})

test('PASS report registers host pptx+report, passes G2/G3 and stops at G4 (normal mode)', async () => {
  const job = newBuiltinJob(false)
  planWithSlots(job.id)
  jobs.approveGate(job.id, 'G1')
  const deckPath = join(HOME, 'vi-deck.pptx')
  const renderDir = join(HOME, 'vi-render')
  mkdirSync(renderDir, { recursive: true })
  const pdfPath = join(renderDir, 'deck.pdf')
  const pngPath = join(renderDir, 'deck-1.png')
  const outcome = await jobQc.runJobQc(job.id, {
    findEngine: async () => ({ cmd: 'python3', args: [] }),
    runViBuild: async ({ outputPath, reportPath }) => {
      writeFileSync(outputPath, 'PK-deck-bytes')
      writeFileSync(reportPath, JSON.stringify({ status: 'PASS_WITH_WARNINGS', pages: [], budget_issues: [], structural: { status: 'PASS_WITH_WARNINGS', fatal: [], warnings: [{ code: 'wide' }] } }))
      return { ok: true, stdout: '', stderr: '' }
    },
    renderDeck: async () => {
      writeFileSync(pdfPath, 'pdf')
      writeFileSync(pngPath, 'png')
      return { ok: true, pdfPath, pngPaths: [pngPath] }
    },
  })
  const after = outcome.job
  assert.equal(after.gates.G2.status, 'passed')
  assert.equal(after.gates.G3.status, 'passed')
  const viCheck = after.gates.G3.checks.find((item) => item.id === 'vi-build')
  assert.ok(viCheck)
  assert.equal(viCheck.status, 'WARN', 'warnings recorded but not blocking')
  const pptx = after.artifacts.find((item) => item.kind === 'pptx')
  const report = after.artifacts.find((item) => item.kind === 'report')
  assert.ok(pptx && report)
  assert.equal(pptx.producedBy, 'host')
  assert.equal(after.viBuild.status, 'PASS_WITH_WARNINGS')
  assert.equal(after.viBuild.revision, pptx.revision)
  assert.equal(after.gates.G4.status, 'pending')
  assert.equal(after.gates.G4.checks[0].id, 'render')
  assert.equal(after.gates.G4.checks[0].status, 'PASS')
  assert.equal(after.gates.G4.checks[0].sha256, pptx.sha256)
  assert.equal(after.nextAction.kind, 'gate')
  assert.equal(after.nextAction.gateId, 'G4')
})

test('fastMode auto-approves G4/G5 after PASS and delivers with pdf artifact', async () => {
  const job = newBuiltinJob(true)
  planWithSlots(job.id)
  jobs.approveGate(job.id, 'G1')
  const renderDir = join(HOME, 'fast-render')
  mkdirSync(renderDir, { recursive: true })
  const pdfPath = join(renderDir, 'fast.pdf')
  const pngPath = join(renderDir, 'fast-1.png')
  const outcome = await jobQc.runJobQc(job.id, {
    findEngine: async () => ({ cmd: 'python3', args: [] }),
    runViBuild: async ({ outputPath, reportPath }) => {
      writeFileSync(outputPath, 'PK-fast-deck')
      writeFileSync(reportPath, JSON.stringify({ status: 'PASS', pages: [], budget_issues: [], structural: { status: 'PASS', fatal: [], warnings: [] } }))
      return { ok: true, stdout: '', stderr: '' }
    },
    renderDeck: async () => {
      writeFileSync(pdfPath, 'pdf')
      writeFileSync(pngPath, 'png')
      return { ok: true, pdfPath, pngPaths: [pngPath] }
    },
  })
  const after = outcome.job
  assert.equal(after.status, 'delivered')
  assert.equal(after.gates.G4.approvedBy, 'fast-mode')
  assert.equal(after.gates.G5.approvedBy, 'fast-mode')
  assert.ok(after.artifacts.some((item) => item.kind === 'pdf'))
  assert.ok(after.delivery && after.delivery.manifestPath.endsWith('manifest.json'))
  assert.ok(existsSync(after.delivery.manifestPath))
})

test('missing pack directory blocks G3 with environment action, no repair', async () => {
  const job = jobs.createJob({
    title: '缺包',
    brief: { topic: 't', format: 'pptx', templateId: 'builtin-nonexistent-pack', templateSource: 'builtin' },
    workspace: { id: 'w', name: 'w', path: HOME },
  })
  planWithSlots(job.id)
  jobs.approveGate(job.id, 'G1')
  // builtin-nonexistent-pack 没有 base.pptx → pack 解析失败；但该 id 不在硬编码表 →
  // outline 仍在，走 vi_build 路径需要 pack 缺失分支：用 slots outline 触发。
  const outcome = await jobQc.runJobQc(job.id, { findEngine: async () => ({ cmd: 'python3', args: [] }) })
  assert.equal(outcome.code, 'qc-error')
  assert.equal(outcome.job.gates.G3.status, 'rejected')
  assert.equal(outcome.job.gates.G3.actionRequired, 'environment')
  assert.equal(outcome.job.workorders.some((item) => item.title.startsWith('修复')), false)
})


test('plan page aliases: page_goal → pageType, pageRole → pageRole (SKILL.md outline 形状兼容)', () => {
  const job = newBuiltinJob(false)
  jobs.approveGate(job.id, 'G0')
  jobs.setJobPlan(job.id, {
    pages: [
      { title: '封面', pageRole: 'cover', slots: { title: '收入增长 18%' } },
      { title: '收入趋势', page_goal: 'trend', slots: { title: '收入连续四季增长' } },
    ],
    visualDirection: '深藏蓝克制',
  })
  const outline = outlineShape(jobs.requireJob(job.id))
  assert.equal(outline.pages[0].page_role, 'cover')
  assert.equal(outline.pages[1].page_goal, 'trend')
  assert.equal(outline.pages[1].page_role, 'content')
})


test('variant packs: index exposes variantOf; thumb route falls back to base pack for missing layout thumbs', () => {
  const list = bt.loadBuiltinTemplates()
  const variant = list.find((item) => item.id === 'builtin-exec-review-light')
  assert.ok(variant, 'variant pack appears in builtin list (index-only pack)')
  assert.ok(variant.pack)
  assert.equal(variant.pack.variantOf, 'builtin-exec-review')
  assert.equal(variant.pack.variantKind, 'color')
  const cover = routes.resolveBuiltinThumbPath('builtin-exec-review-light/thumbs/framework-cover.jpg')
  assert.ok(cover && cover.includes(join('builtin-exec-review-light', 'thumbs', 'framework-cover.jpg')), 'own cover thumb')
  const layoutThumb = routes.resolveBuiltinThumbPath('builtin-exec-review-light/thumbs/kpi-row-3.jpg')
  assert.ok(layoutThumb && layoutThumb.includes(join('builtin-exec-review', 'thumbs', 'kpi-row-3.jpg')), 'falls back to base pack layout thumb')
  const sectionThumb = routes.resolveBuiltinThumbPath('builtin-exec-review-light/thumbs/framework-section.jpg')
  assert.ok(sectionThumb && sectionThumb.includes(join('builtin-exec-review', 'thumbs', 'framework-section.jpg')), 'falls back for framework-section')
})


test('feature layouts: base packs carry core + template-specific layouts; variants inherit them and read JSON from base pack', () => {
  const list = bt.loadBuiltinTemplates()
  const coreCount = coreLayoutIds().length
  const base = list.find((item) => item.id === 'builtin-exec-review')
  const featureCount = featureLayoutCount(base.pack.directory)
  assert.ok(featureCount >= 3, 'exec-review carries template-specific layouts')
  assert.equal(base.pack.layouts.length, coreCount + featureCount, coreCount + ' core + ' + featureCount + ' feature')
  for (const coreId of coreLayoutIds()) assert.ok(base.pack.layouts.some((item) => item.id === coreId), 'core layout projected: ' + coreId)
  const feat = base.pack.layouts.find((item) => item.id === 'exr-verdict-signals')
  assert.ok(feat, 'feature layout in base pack')
  assert.equal(feat.family, 'cards')
  assert.ok(feat.title.length > 0, 'feature layout title read from pack-local layouts JSON')
  const variant = list.find((item) => item.id === 'builtin-exec-review-light')
  assert.equal(variant.pack.layouts.length, coreCount + featureCount, 'variant inherits base feature layouts and core layouts')
  const vfeat = variant.pack.layouts.find((item) => item.id === 'exr-verdict-signals')
  assert.ok(vfeat && vfeat.title === feat.title && vfeat.family === 'cards', 'variant reads feature layout JSON from base pack')
  const thumb = routes.resolveBuiltinThumbPath('builtin-exec-review-light/thumbs/exr-verdict-signals.jpg')
  assert.ok(thumb && thumb.includes(join('builtin-exec-review', 'thumbs', 'exr-verdict-signals.jpg')))
  const allBase = list.filter((item) => item.pack && !item.pack.variantOf)
  assert.equal(allBase.length, themeBaseCount(), '基包数 = themes/*.tokens.json 数')
  for (const item of allBase) {
    const expected = coreCount + featureLayoutCount(item.pack.directory)
    assert.equal(item.pack.layouts.length, expected, item.id + ' has ' + expected + ' layouts')
  }
})

test('builtin thumbnails: every indexed pack exposes a real cover thumb route; variant fallback SVG inherits base sketch', () => {
  const list = bt.loadBuiltinTemplates()
  const index = readIndex()
  const indexIds = index.packs.map((pack) => pack.id)
  assert.equal(list.length, indexIds.length, '内置模板数 = index.json 包数')
  for (const id of indexIds) assert.ok(list.some((item) => item.id === id), 'index pack projected: ' + id)
  let thumbs = 0
  for (const item of list) {
    assert.equal(typeof item.thumb, 'string', item.id + ' has thumb route')
    assert.ok(item.thumb.startsWith('/super-ppts/templates/builtin-thumb/'), item.id + ' thumb prefix')
    const rest = item.thumb.slice('/super-ppts/templates/builtin-thumb/'.length)
    assert.match(rest, /^[a-z0-9-]+\/thumbs\/framework-cover\.jpg$/)
    const file = routes.resolveBuiltinThumbPath(rest)
    assert.ok(file && existsSync(file), item.id + ' cover thumb exists on disk: ' + rest)
    thumbs += 1
  }
  assert.equal(thumbs, list.length, '每个包都有封面缩略图路由')
  const baseIds = new Set(index.packs.filter((pack) => !pack.variantOf).map((pack) => pack.id))
  assert.equal(baseIds.size, themeBaseCount(), '基包数 = themes/*.tokens.json 数')
  const variantCounts = [...baseIds].map((id) => index.packs.filter((pack) => pack.variantOf === id).length)
  assert.ok(variantCounts.every((count) => count === variantCounts[0]), '每个基包的变体数一致')
  assert.equal(list.length, baseIds.size * (1 + variantCounts[0]), '包总数 = 基包数 × (1 + 每基包变体数)')
  // 旧形状（无 item.thumb 的兜底条目）仍走旧样例路由
  const legacy = routes.resolveBuiltinThumbPath('builtin-exec-review')
  assert.ok(legacy && existsSync(legacy) && legacy.includes('builtin-thumbs'))
  // 变体兜底示意：继承基包手绘 VI SVG（不是一块纯色矩形）
  const minimal = JSON.stringify({ schema: 'ppts-builtin/2.0', packs: [{
    id: 'builtin-bp-roadshow-education', name: '融资路演 · 教育行业', description: 'x', scenario: '商业计划', tags: ['教育'],
    accent: '#B45309', families: ['metrics'], layouts: ['kpi-row-3'], framework_roles: ['cover'],
    variantOf: 'builtin-bp-roadshow', variantKind: 'industry',
  }] })
  const rebuilt = bt.builtinTemplatesFromIndex(minimal)
  const base = bt.loadBuiltinTemplates().find((item) => item.id === 'builtin-bp-roadshow')
  const variant = rebuilt.find((item) => item.id === 'builtin-bp-roadshow-education')
  assert.ok(variant, 'variant entry synthesized from index')
  assert.equal(variant.thumbSvg, base.thumbSvg, 'variant fallback inherits base VI sketch')
  assert.ok(variant.thumbSvg.includes('<text'), 'fallback is not a flat color block')
})

test('filter fields: explicit industries/styles/colorBucket/tone from meta; old packs fall back to tag/accent/dark_mode derivation', () => {
  const list = bt.loadBuiltinTemplates()
  const consulting = list.find((item) => item.id === 'builtin-consulting')
  assert.ok(consulting, 'new pack builtin-consulting present')
  assert.deepEqual(consulting.industries, ['咨询', '企业服务', '战略'])
  assert.deepEqual(consulting.styles, ['商务', '专业', '克制'])
  assert.equal(consulting.colorBucket, 'orange')
  assert.equal(consulting.tone, 'light')
  assert.equal(consulting.pack.colorBucket, 'orange')
  assert.equal(consulting.pack.tone, 'light')
  const finance = list.find((item) => item.id === 'builtin-consulting-finance')
  assert.ok(finance, 'consulting industry variant present')
  assert.ok(finance.industries.includes('金融'), 'industry variant adds its industry')
  assert.equal(finance.tone, 'dark')
  assert.equal(finance.pack.variantKind, 'industry')
  const themeCount = themeBaseCount()
  for (const pack of readIndex().packs) {
    const item = list.find((entry) => entry.id === pack.id)
    assert.ok(item, pack.id)
    assert.ok(Array.isArray(item.industries) && item.industries.length > 0, pack.id + ' has industries')
    assert.ok(Array.isArray(item.styles), pack.id + ' has styles array')
    assert.ok(item.industries.length + item.styles.length > 0, pack.id + ' has tag-derived filter values')
    assert.match(item.colorBucket, /^(blue|red|green|orange|purple|neutral)$/, pack.id + ' colorBucket')
    assert.match(item.tone, /^(light|dark)$/, pack.id + ' tone')
    assert.equal(item.pack.colorBucket, item.colorBucket, pack.id + ' pack/template colorBucket aligned')
  }
  assert.equal(readIndex().packs.length % themeCount, 0, 'index 包数应是基包数的整数倍（每基包同构变体）')
  const exec = list.find((item) => item.id === 'builtin-exec-review')
  assert.ok(exec.styles.includes('商务'))
  assert.ok(exec.industries.includes('数据'), '旧包 tags 按风格词表回落：数据归行业')
  assert.equal(exec.colorBucket, 'blue')
  assert.equal(exec.tone, 'dark')
  // 无 index 的硬编码兜底同样带推导字段
  const fallback = bt.builtinTemplatesFromIndex(null)
  assert.equal(fallback.length, bt.BUILTIN_TEMPLATES.length)
  for (const item of fallback) {
    assert.ok(Array.isArray(item.industries), item.id + ' fallback industries')
    assert.ok(Array.isArray(item.styles), item.id + ' fallback styles')
    assert.match(item.colorBucket, /^(blue|red|green|orange|purple|neutral)$/, item.id + ' fallback colorBucket')
  }
})

process.on('exit', () => rmSync(HOME, { recursive: true, force: true }))
