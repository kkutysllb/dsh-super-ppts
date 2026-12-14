import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const HOME = mkdtempSync(join(tmpdir(), 'ppts-job-qc-'))
process.env.HOME = HOME
delete process.env.DSH_HOME
delete process.env.QILIN_HOME

const jobs = await import('../lib/jobs.js')
const { runJobQc } = await import('../lib/job-qc.js')
const STORE = join(HOME, '.dsh', 'super-ppts')

const templateRecord = { id: 'tplt', name: 'T', description: '', file: join(STORE, 'templates', 'tplt.pptx'), size: 1, uploadedAt: 'x' }
const contract = {
  schemaVersion: 1, templateId: 'tplt', sourceHash: 'sha256:template-hash', parsedAt: 'x', status: 'parsed', mode: 'enforce',
  levels: [{ level: '顶部标题', role: 'title', font: '微软雅黑', sizePt: 18, enforced: true, source: 'file' }],
  constraints: [], observed: { fonts: ['微软雅黑'], sizesPt: [18] },
  tolerances: { sizePt: 0.5, colorDeltaE: 3, lineSpacing: 0.05 },
  enforcement: { declared: 'strict', observed: 'advisory', exemptRatioWarn: 0.15 },
}

function seedUserTemplate() {
  mkdirSync(join(STORE, 'templates'), { recursive: true })
  mkdirSync(join(STORE, 'template-contracts'), { recursive: true })
  writeFileSync(templateRecord.file, 'PK-template-t')
  writeFileSync(join(STORE, 'template-contracts', 'tplt.json'), JSON.stringify(contract, null, 2))
}

function setup(options = {}) {
  const job = jobs.createJob({
    title: 'T',
    brief: { topic: 't', format: 'pptx', ...(options.template === false ? {} : { templateId: 'tplt', templateSource: 'user' }) },
    workspace: { id: 'w', name: 'w', path: HOME },
  })
  jobs.approveGate(job.id, 'G0')
  jobs.setJobPlan(job.id, { pages: [{ title: '封面' }], visualDirection: '克制' })
  if (options.template !== false) seedUserTemplate()
  jobs.approveGate(job.id, 'G1')
  if (options.artifact !== false) {
    const deck = join(HOME, 'deck.pptx'); writeFileSync(deck, 'PK-real-deck')
    jobs.addJobArtifact(job.id, { kind: 'pptx', path: deck })
  }
  return jobs.requireJob(job.id)
}

function renderStub(outDir) {
  return async () => {
    mkdirSync(outDir, { recursive: true })
    const pdfPath = join(outDir, 'deck.pdf'); writeFileSync(pdfPath, 'pdf')
    const pngPath = join(outDir, 'deck-1.png'); writeFileSync(pngPath, 'png')
    return { ok: true, pdfPath, pngPaths: [pngPath] }
  }
}

const deps = (kind, extra = {}) => ({
  findTemplate: () => templateRecord,
  ensureContract: async () => contract,
  runQc: async () => kind === 'pass'
    ? { ok: true, slideCount: 1, checks: [
        { id: 'structure', status: 'PASS', reportPath: 'structure.json' },
        { id: 'typography', status: 'PASS', reportPath: 'typography.json' },
        { id: 'conformance', status: 'PASS', reportPath: 'conformance.json' },
      ], blockers: [], reports: [] }
    : { ok: false, slideCount: 1, checks: [{ id: 'conformance', status: 'FAIL', reportPath: 'conformance.json' }], blockers: [{ page: 1, role: 'title', expected: 18, actual: 28 }], reports: [] },
  renderDeck: renderStub(join(HOME, 'render-' + kind)),
  ...extra,
})

test('qc pass marks G2/G3 passed, records render evidence, and advances to G4', async () => {
  const job = setup()
  const outcome = await runJobQc(job.id, deps('pass'))
  assert.equal(outcome.job.gates.G2.status, 'passed')
  assert.equal(outcome.job.gates.G3.status, 'passed')
  assert.equal(outcome.job.gates.G4.status, 'pending')
  assert.equal(outcome.job.gates.G4.checks[0].id, 'render')
  assert.equal(outcome.job.gates.G4.checks[0].status, 'PASS')
  assert.equal(outcome.job.stage, 'visual')
  assert.equal(outcome.job.nextAction.gateId, 'G4')
  assert.ok(!outcome.job.workorders.some(w => w.title.startsWith('修复')))
})

test('qc fail rejects G3 and creates a repair workorder', async () => {
  const job = setup()
  const outcome = await runJobQc(job.id, deps('fail'))
  assert.equal(outcome.job.gates.G3.status, 'rejected')
  assert.equal(outcome.job.repairCycles, 1)
  assert.ok(outcome.job.workorders.some(w => w.title.startsWith('修复机器门问题')))
  assert.equal(outcome.job.nextAction.kind, 'workorder')
})

test('missing artifact rejects G2 without throwing', async () => {
  const job = setup({ artifact: false })
  const outcome = await runJobQc(job.id, deps('pass'))
  assert.equal(outcome.code, 'no-artifact')
  assert.equal(outcome.job.gates.G2.status, 'rejected')
})

test('non-template job still runs structure + typography instead of skipping G3', async () => {
  const job = setup({ template: false })
  let seenContract = 'unset'
  const outcome = await runJobQc(job.id, {
    runQc: async (input) => {
      seenContract = input.contract
      return { ok: true, slideCount: 1, checks: [
        { id: 'structure', status: 'PASS', reportPath: 'structure.json' },
        { id: 'typography', status: 'PASS', reportPath: 'typography.json' },
      ], blockers: [], reports: [] }
    },
    renderDeck: renderStub(join(HOME, 'render-non-template')),
  })
  assert.equal(seenContract, null)
  assert.equal(outcome.job.gates.G2.status, 'passed')
  assert.equal(outcome.job.gates.G3.status, 'passed')
  assert.deepEqual(outcome.job.gates.G3.checks.map(c => c.id), ['structure', 'typography'])
  assert.equal(outcome.job.stage, 'visual')
})

process.on('exit', () => rmSync(HOME, { recursive: true, force: true }))
