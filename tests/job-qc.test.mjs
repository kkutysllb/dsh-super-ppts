import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const HOME = mkdtempSync(join(tmpdir(), 'ppts-job-qc-'))
process.env.HOME = HOME
delete process.env.DSH_HOME
delete process.env.QILIN_HOME

const jobs = await import('../lib/jobs.js')
const { runJobQc } = await import('../lib/job-qc.js')

const contract = {
  schemaVersion: 1, templateId: 'tpltest', sourceHash: 'sha256:h', parsedAt: 'x', status: 'parsed',
  levels: [{ level: '顶部标题', role: 'title', font: '微软雅黑', sizePt: 18, enforced: true, source: 'file' }],
  constraints: [], observed: { fonts: ['微软雅黑'], sizesPt: [18] },
  tolerances: { sizePt: 0.5, colorDeltaE: 3, lineSpacing: 0.05 },
  enforcement: { declared: 'strict', observed: 'advisory', exemptRatioWarn: 0.15 },
}

function setup(options = {}) {
  const job = jobs.createJob({
    title: 'T',
    brief: { topic: 't', format: 'pptx', ...(options.template === false ? {} : { templateId: 'tpltest', templateSource: 'user' }) },
    workspace: { id: 'w', name: 'w', path: HOME },
  })
  jobs.approveGate(job.id, 'G0')
  jobs.approveGate(job.id, 'G1')
  if (options.artifact !== false) {
    const deck = join(HOME, 'deck.pptx'); writeFileSync(deck, 'x')
    jobs.addJobArtifact(job.id, { kind: 'pptx', path: deck })
  }
  return jobs.requireJob(job.id)
}

const deps = (kind) => ({
  findTemplate: () => ({ id: 'tpltest', name: 'T', description: '', file: join(HOME, 'deck.pptx'), size: 1, uploadedAt: 'x' }),
  ensureContract: async () => contract,
  runQc: async () => kind === 'pass'
    ? { ok: true, checks: [
        { id: 'structure', status: 'PASS', reportPath: 'structure.json' },
        { id: 'typography', status: 'PASS', reportPath: 'typography.json' },
        { id: 'conformance', status: 'PASS', reportPath: 'conformance.json' },
      ], blockers: [], reports: [] }
    : { ok: false, checks: [{ id: 'conformance', status: 'FAIL', reportPath: 'conformance.json' }], blockers: [{ page: 1, role: 'title', expected: 18, actual: 28 }], reports: [] },
  python: { cmd: '/usr/bin/python3', args: [] },
})

test('qc pass marks G2/G3 passed and advances to visual', async () => {
  const job = setup()
  const outcome = await runJobQc(job.id, deps('pass'))
  assert.equal(outcome.job.gates.G2.status, 'passed')
  assert.equal(outcome.job.gates.G3.status, 'passed')
  assert.equal(outcome.job.stage, 'visual')
  assert.equal(outcome.job.nextAction.gateId, 'G4')
})

test('qc fail rejects G3 and creates repair workorder', async () => {
  const job = setup()
  const outcome = await runJobQc(job.id, deps('fail'))
  assert.equal(outcome.job.gates.G3.status, 'rejected')
  assert.equal(outcome.job.repairCycles, 1)
  assert.ok(outcome.job.workorders.some((item) => item.title.startsWith('修复')))
  assert.equal(outcome.job.nextAction.kind, 'workorder')
})

test('missing artifact rejects G2 without throwing', async () => {
  const job = setup({ artifact: false })
  const outcome = await runJobQc(job.id, deps('pass'))
  assert.equal(outcome.code, 'no-artifact')
  assert.equal(outcome.job.gates.G2.status, 'rejected')
})

test('non-template job skips conformance and passes G3', async () => {
  const job = setup({ template: false })
  const outcome = await runJobQc(job.id, deps('fail'))
  assert.equal(outcome.job.gates.G2.status, 'passed')
  assert.equal(outcome.job.gates.G3.status, 'passed')
  assert.equal(outcome.job.stage, 'visual')
})

process.on('exit', () => rmSync(HOME, { recursive: true, force: true }))
