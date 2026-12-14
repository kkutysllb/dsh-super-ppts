import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const HOME = mkdtempSync(join(tmpdir(), 'ppts-pipeline-qc-'))
process.env.HOME = HOME
delete process.env.DSH_HOME
delete process.env.QILIN_HOME

const jobs = await import('../lib/jobs.js')
const { contractContentHash } = await import('../lib/contracts.js')
const { runJobQc } = await import('../lib/job-qc.js')
const { runPptxQc, GENERIC_MIN_SIZE_PT } = await import('../lib/qc.js')
const { checkHtmlFile } = await import('../lib/html-qc.js')

const STORE = join(HOME, '.dsh', 'super-ppts')
function sha(path) { return 'sha256:' + createHash('sha256').update(readFileSync(path)).digest('hex') }
function writeTemplate(id, bytes = 'PK-template') {
  mkdirSync(join(STORE, 'templates'), { recursive: true })
  const file = join(STORE, 'templates', id + '.pptx')
  writeFileSync(file, bytes)
  return { id, name: id, description: '', file, size: bytes.length, uploadedAt: 'x' }
}
function baseContract(record, extra = {}) {
  return {
    schemaVersion: 1, templateId: record.id, sourceHash: sha(record.file), parsedAt: 'x', status: 'parsed', mode: 'enforce',
    levels: [{ level: '顶部标题', role: 'title', font: '微软雅黑', sizePt: 18, enforced: true, source: 'file' }],
    constraints: [], observed: { fonts: ['微软雅黑'], sizesPt: [18] },
    tolerances: { sizePt: 0.5, colorDeltaE: 3, lineSpacing: 0.05 },
    enforcement: { declared: 'strict', observed: 'advisory', exemptRatioWarn: 0.15 },
    ...extra,
  }
}
function writeCache(contract) {
  mkdirSync(join(STORE, 'template-contracts'), { recursive: true })
  writeFileSync(join(STORE, 'template-contracts', contract.templateId + '.json'), JSON.stringify(contract, null, 2))
}
function planAndGate(jobId) {
  jobs.approveGate(jobId, 'G0')
  jobs.setJobPlan(jobId, { pages: [{ title: '封面' }, { title: '数据页', pageType: 'chart' }], visualDirection: '克制编辑风' })
  jobs.approveGate(jobId, 'G1')
}
function createJob(brief = {}) {
  return jobs.createJob({ title: 'QC', brief: { topic: 't', format: 'pptx', ...brief }, workspace: { id: 'w', name: 'w', path: HOME } })
}
function writeDeck(name, bytes = 'PK-real-deck') {
  const file = join(HOME, name); writeFileSync(file, bytes); return file
}
function renderStub(outDir, pages = 2) {
  return async () => {
    mkdirSync(outDir, { recursive: true })
    const pdfPath = join(outDir, 'deck.pdf'); writeFileSync(pdfPath, 'pdf')
    const pngPaths = []
    for (let i = 1; i <= pages; i += 1) { const p = join(outDir, 'deck-' + i + '.png'); writeFileSync(p, 'png'); pngPaths.push(p) }
    return { ok: true, pdfPath, pngPaths }
  }
}
function qcStub(checks, extra = {}) {
  return async (input) => ({ ok: true, checks, blockers: [], reports: [], slideCount: 2, ...extra, __input: input })
}

test('runPptxQc generic mode runs structure + typography(min-size) and skips conformance', async () => {
  const calls = []
  const result = await runPptxQc({
    deckPath: join(HOME, 'x.pptx'), qcDir: join(HOME, 'qc-direct'), contract: null,
    deps: {
      python: { cmd: 'python3', args: [] },
      runCheck: async (_py, script, args) => {
        calls.push({ script, args })
        const id = script.endsWith('validate_pptx.py') ? 'structure' : 'typography'
        const payload = id === 'structure'
          ? { ok: true, items: [{ status: 'PASS', check: '幻灯片部件 3 页', detail: '' }] }
          : { ok: true, items: [{ status: 'PASS', check: 'min', detail: 'ok' }] }
        return { ok: true, stdout: JSON.stringify(payload), stderr: '' }
      },
    },
  })
  assert.equal(result.ok, true)
  assert.equal(calls.length, 2)
  assert.equal(calls.some(c => c.script.endsWith('check_template_conformance.py')), false)
  assert.ok(calls[1].args.includes('--min-size-pt'))
  assert.ok(calls[1].args.includes(String(GENERIC_MIN_SIZE_PT)))
  assert.equal(result.slideCount, 3)
  assert.deepEqual(result.checks.map(c => c.id), ['structure', 'typography'])
})

test('builtin template job runs structure + typography (not skipped) and binds evidence hashes', async () => {
  const job = createJob({ templateId: 'builtin-tech-sharing', templateName: '技术分享', templateSource: 'builtin' })
  planAndGate(job.id)
  const deck = writeDeck('builtin-deck.pptx'); jobs.addJobArtifact(job.id, { kind: 'pptx', path: deck })
  let seenInput = null
  let seenOutDir = null
  const stub = qcStub([
    { id: 'structure', status: 'PASS', reportPath: 's.json' },
    { id: 'typography', status: 'PASS', reportPath: 't.json' },
  ])
  const outcome = await runJobQc(job.id, {
    runQc: async (input) => { seenInput = input; seenOutDir = input.qcDir; return stub(input) },
    renderDeck: renderStub(join(HOME, 'noop'), 2),
  })
  assert.equal(seenInput.contract, null)
  const after = outcome.job
  assert.equal(after.gates.G2.status, 'passed')
  assert.equal(after.gates.G3.status, 'passed')
  assert.deepEqual(after.gates.G3.checks.map(c => c.id), ['structure', 'typography'])
  assert.equal(after.gates.G3.checks[0].revision, 1)
  assert.match(after.gates.G3.checks[0].sha256, /^sha256:/)
  const sha12 = after.artifacts.at(-1).sha256.slice(7, 19)
  assert.match(seenOutDir, new RegExp('qc/r1-' + sha12 + '-generic$'))
  assert.equal(after.gates.G4.status, 'pending')
  assert.equal(after.gates.G4.checks[0].id, 'render')
  assert.equal(after.gates.G4.checks[0].status, 'PASS')
  assert.equal(after.gates.G4.checks[0].evidence.pages, 2)
})

test('user-template job runs conformance with contractHash and reports under evidence id', async () => {
  const record = writeTemplate('tpltest')
  const contract = baseContract(record)
  writeCache(contract)
  const job = createJob({ templateId: 'tpltest', templateName: '模板', templateSource: 'user' })
  planAndGate(job.id)
  const deck = writeDeck('tpl-deck.pptx'); jobs.addJobArtifact(job.id, { kind: 'pptx', path: deck })
  let seen = null
  const outcome = await runJobQc(job.id, {
    findTemplate: () => record, ensureContract: async () => contract,
    runQc: async (input) => { seen = input; return { ok: true, checks: [
      { id: 'structure', status: 'PASS', reportPath: 's' }, { id: 'typography', status: 'PASS', reportPath: 't' },
      { id: 'conformance', status: 'PASS', reportPath: 'c' }], blockers: [], reports: [], slideCount: 2 } },
    renderDeck: renderStub(join(HOME, 'r-user'), 2),
  })
  assert.equal(seen.contract.templateId, 'tpltest')
  const hash = contractContentHash(contract)
  const after = outcome.job
  assert.equal(after.gates.G3.status, 'passed')
  assert.ok(after.gates.G3.checks.every(c => c.contractHash === hash))
  assert.match(seen.qcDir, new RegExp('r1-' + after.artifacts.at(-1).sha256.slice(7, 19) + '-' + hash.slice(7, 15) + '$'))
  assert.ok(!after.workorders.some(w => w.title.startsWith('修复')))
})

test('free-design template job runs generic gate only but binds contractHash', async () => {
  const record = writeTemplate('tplfree')
  const contract = baseContract(record, { status: 'free', mode: 'free', levels: [] })
  writeCache(contract)
  const job = createJob({ templateId: 'tplfree', templateName: '自由模板', templateSource: 'user' })
  planAndGate(job.id)
  const deck = writeDeck('free-deck.pptx'); jobs.addJobArtifact(job.id, { kind: 'pptx', path: deck })
  let seenContract = 'unset'
  const outcome = await runJobQc(job.id, {
    findTemplate: () => record, ensureContract: async () => contract,
    runQc: async (input) => { seenContract = input.contract; return { ok: true, checks: [{ id: 'structure', status: 'PASS' }, { id: 'typography', status: 'PASS' }], blockers: [], reports: [], slideCount: 2 } },
    renderDeck: renderStub(join(HOME, 'r-free'), 2),
  })
  assert.equal(seenContract, null)
  assert.equal(outcome.job.gates.G3.status, 'passed')
  assert.equal(outcome.job.gates.G3.checks[0].contractHash, contractContentHash(contract))
})

test('missing template contract blocks at G3 with manual action and no repair workorder', async () => {
  const record = writeTemplate('tplmiss')
  const parsed = baseContract(record); writeCache(parsed)
  const job = createJob({ templateId: 'tplmiss', templateName: '坏模板', templateSource: 'user' })
  planAndGate(job.id)
  const deck = writeDeck('miss-deck.pptx'); jobs.addJobArtifact(job.id, { kind: 'pptx', path: deck })
  const outcome = await runJobQc(job.id, {
    findTemplate: () => record,
    ensureContract: async () => baseContract(record, { status: 'missing', levels: [], error: '没有可读规则' }),
    runQc: async () => { throw new Error('must not run QC when contract missing') },
  })
  const after = outcome.job
  assert.equal(outcome.code, 'contract-missing')
  assert.equal(after.gates.G3.status, 'rejected')
  assert.equal(after.gates.G3.actionRequired, 'contract')
  assert.equal(after.status, 'waiting-user')
  assert.equal(after.nextAction.kind, 'manual')
  assert.equal(after.nextAction.reason, 'contract')
  assert.equal(after.workorders.some(w => w.title.startsWith('修复')), false)
  assert.equal(after.repairCycles, 0)
})

test('QC failure schedules repair; render failure blocks G4 and PNG mismatch blocks G4', async () => {
  const job = createJob({ templateId: 'builtin-tech-sharing', templateSource: 'builtin' })
  planAndGate(job.id)
  jobs.addJobArtifact(job.id, { kind: 'pptx', path: writeDeck('fail-deck.pptx') })
  const failed = await runJobQc(job.id, {
    runQc: async () => ({ ok: false, checks: [{ id: 'typography', status: 'FAIL', reportPath: 't' }], blockers: [{ check: 'typography', detail: 'too small' }], reports: [], slideCount: 2 }),
    renderDeck: async () => { throw new Error('should not render failed QC') },
  })
  assert.equal(failed.job.gates.G3.status, 'rejected')
  assert.ok(failed.job.workorders.some(w => w.title.startsWith('修复机器门问题 #1')))
  // finish the repair workorder, then fail render → G4 evidence FAIL, approveGate G4 blocked
  const wo = failed.job.nextAction.workOrderId
  jobs.claimWorkOrder(job.id, wo); jobs.completeWorkOrder(job.id, wo, { summary: 'fixed' })
  const second = await runJobQc(job.id, {
    runQc: async () => ({ ok: true, checks: [{ id: 'structure', status: 'PASS' }, { id: 'typography', status: 'PASS' }], blockers: [], reports: [], slideCount: 2 }),
    renderDeck: async () => ({ ok: false, error: 'no soffice' }),
  })
  assert.equal(second.code, 'visual-failed')
  assert.equal(second.job.gates.G3.status, 'passed')
  assert.equal(second.job.gates.G4.checks[0].status, 'FAIL')
  assert.throws(() => jobs.approveGate(job.id, 'G4'), /视觉证据|渲染/)
  const third = await runJobQc(job.id, {
    runQc: async () => ({ ok: true, checks: [{ id: 'structure', status: 'PASS' }, { id: 'typography', status: 'PASS' }], blockers: [], reports: [], slideCount: 2 }),
    renderDeck: renderStub(join(HOME, 'r-mismatch'), 1),
  })
  assert.equal(third.code, 'visual-failed')
  assert.match(third.message, /数量.*不一致/)
})

test('HTML check rejects external script and missing html; accepts Google Fonts', () => {
  const good = join(HOME, 'good.html')
  writeFileSync(good, '<!doctype html><html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans"><style>@import url(\'https://fonts.googleapis.com/css2?family=Noto+Serif\');</style></head><body><h1>x</h1><script>window.x=1</script></body></html>')
  const ok = checkHtmlFile(good); assert.equal(ok.ok, true); assert.ok(ok.items.some(i => i.id === 'html-self-contained' && i.status === 'PASS'))
  const bad = join(HOME, 'bad.html')
  writeFileSync(bad, '<!doctype html><html><body><script src="https://cdn.example.com/a.js"></script><img src="https://x.test/a.png"></body></html>')
  const failed = checkHtmlFile(bad); assert.equal(failed.ok, false)
  assert.ok(failed.blockers.some(b => b.check === 'html-self-contained' && /script/.test(b.detail)))
  assert.equal(checkHtmlFile(join(HOME, 'nope.html')).ok, false)
  const empty = join(HOME, 'empty.html'); writeFileSync(empty, '   ')
  assert.equal(checkHtmlFile(empty).ok, false)
})

test('HTML job end-to-end: static G3 → screenshot G4 → approve G4/G5 manifest', async () => {
  const job = createJob({ format: 'html' })
  planAndGate(job.id)
  const html = join(HOME, 'deck.html')
  writeFileSync(html, '<!doctype html><html><body><h1>Hello</h1></body></html>')
  jobs.addJobArtifact(job.id, { kind: 'html', path: html })
  let shotPath = null
  const outcome = await runJobQc(job.id, {
    screenshotHtml: async ({ outPath }) => { mkdirSync(join(outPath, '..'), { recursive: true }); writeFileSync(outPath, 'png'); shotPath = outPath; return { ok: true, screenshotPath: outPath } },
  })
  const after = outcome.job
  assert.equal(after.gates.G2.status, 'passed')
  assert.equal(after.gates.G3.status, 'passed')
  assert.equal(after.gates.G3.checks.every(c => c.status === 'PASS'), true)
  assert.equal(after.gates.G4.checks[0].id, 'html-screenshot')
  assert.equal(after.gates.G4.checks[0].status, 'PASS')
  assert.ok(existsSync(shotPath))
  assert.equal(after.status, 'active')
  jobs.approveGate(job.id, 'G4')
  const delivered = jobs.approveGate(job.id, 'G5')
  assert.equal(delivered.status, 'delivered')
  const manifest = JSON.parse(readFileSync(delivered.delivery.manifestPath, 'utf8'))
  assert.equal(manifest.format, 'html')
  assert.equal(manifest.artifacts[0].kind, 'html')
  assert.ok(manifest.derived.some(d => d.kind === 'png' && d.path.endsWith('screenshot.png')))
})

test('HTML job with external script fails G3 and creates repair workorder; missing html fails G2', async () => {
  const job = createJob({ format: 'html' })
  planAndGate(job.id)
  const html = join(HOME, 'bad.html')
  writeFileSync(html, '<!doctype html><html><body><script src="https://cdn.example.com/a.js"></script></body></html>')
  jobs.addJobArtifact(job.id, { kind: 'html', path: html })
  const outcome = await runJobQc(job.id, { screenshotHtml: async () => { throw new Error('should not screenshot') } })
  assert.equal(outcome.job.gates.G3.status, 'rejected')
  assert.ok(outcome.job.workorders.some(w => w.title.startsWith('修复机器门问题 #1')))
  const empty = createJob({ format: 'html' })
  planAndGate(empty.id)
  const missing = await runJobQc(empty.id, {})
  assert.equal(missing.code, 'no-artifact')
  assert.equal(missing.job.gates.G2.status, 'rejected')
})

test('artifact changed after registration fails G2 with artifact-changed', async () => {
  const job = createJob({ templateId: 'builtin-tech-sharing', templateSource: 'builtin' })
  planAndGate(job.id)
  const deck = writeDeck('changed.pptx', 'v1'); jobs.addJobArtifact(job.id, { kind: 'pptx', path: deck })
  writeFileSync(deck, 'tampered')
  const outcome = await runJobQc(job.id, {})
  assert.equal(outcome.code, 'artifact-changed')
  assert.equal(outcome.job.gates.G2.status, 'rejected')
  assert.match(outcome.message, /修改|哈希/)
})

process.on('exit', () => rmSync(HOME, { recursive: true, force: true }))
