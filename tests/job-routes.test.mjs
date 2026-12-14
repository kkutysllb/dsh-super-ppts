import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const HOME = mkdtempSync(join(tmpdir(), 'ppts-job-routes-'))
process.env.HOME = HOME
delete process.env.DSH_HOME
delete process.env.QILIN_HOME

const { buildPptsApiHandlers } = await import('../lib/routes.js')
const api = buildPptsApiHandlers()

function createJob() {
  return api['jobs.create']({ title: '季度复盘', brief: { topic: 't', format: 'pptx' }, workspace: { id: 'w', name: 'w', path: HOME } })
}

test('jobs.create / get / list', () => {
  const job = createJob()
  assert.match(job.id, /^job-[0-9a-f]+$/)
  assert.equal(api['jobs.get']({ id: job.id }).id, job.id)
  assert.ok(api['jobs.list']({}).jobs.some(item => item.id === job.id))
})

test('gates.approve advances user gates and rejects machine gates', () => {
  const job = createJob()
  const next = api['gates.approve']({ jobId: job.id, gateId: 'G0' })
  assert.equal(next.stage, 'plan')
  assert.throws(() => api['gates.approve']({ jobId: job.id, gateId: 'G2' }), /机器闸门/)
})

test('workorders create/list/claim/complete through routes', () => {
  const job = createJob()
  const wo = api['workorders.create']({ jobId: job.id, role: 'builder', stage: 'build', title: '生成', prompt: 'p' })
  assert.equal(api['workorders.list']({ jobId: job.id }).workorders.length, 1)
  api['workorders.claim']({ jobId: job.id, workOrderId: wo.id })
  api['workorders.complete']({ jobId: job.id, workOrderId: wo.id, result: { summary: 'ok' } })
  assert.equal(api['workorders.list']({ jobId: job.id }).workorders[0].status, 'done')
})

test('gates.record and artifacts.add are no longer exposed; machine evidence is host-only', async () => {
  assert.equal(api['gates.record'], undefined)
  assert.equal(api['artifacts.add'], undefined)
  const jobs = await import('../lib/jobs.js')
  const job = createJob()
  api['gates.approve']({ jobId: job.id, gateId: 'G0' })
  jobs.setJobPlan(job.id, { pages: [{ title: '封面' }], visualDirection: '克制' })
  api['gates.approve']({ jobId: job.id, gateId: 'G1' })
  jobs.recordGateChecks(job.id, 'G2', [{ id: 'structure', status: 'PASS' }])
  const repaired = jobs.recordGateChecks(job.id, 'G3', [{ id: 'conformance', status: 'FAIL' }], [{ page: 1 }])
  assert.equal(repaired.repairCycles, 1)
  assert.equal(repaired.nextAction.kind, 'workorder')
  const deck = join(HOME, 'deck.pptx'); writeFileSync(deck, 'x')
  jobs.addJobArtifact(job.id, { kind: 'pptx', path: deck })
  const artifacts = jobs.requireJob(job.id).artifacts
  assert.equal(artifacts[0].revision, 1)
  assert.ok(artifacts[0].sha256)
})

test('workorders.retry and repairs.reset routes are wired', async () => {
  const job = createJob()
  const wo = api['workorders.create']({ jobId: job.id, role: 'builder', stage: 'build', title: '生成', prompt: 'p' })
  api['workorders.claim']({ jobId: job.id, workOrderId: wo.id })
  api['workorders.fail']({ jobId: job.id, workOrderId: wo.id, reason: 'x' })
  const retried = api['workorders.retry']({ jobId: job.id, workOrderId: wo.id })
  assert.equal(retried.workorders.find(item => item.id === wo.id).status, 'queued')
  assert.equal(retried.workorders.find(item => item.id === wo.id).attempt, 2)
  api['workorders.claim']({ jobId: job.id, workOrderId: wo.id })
  api['workorders.fail']({ jobId: job.id, workOrderId: wo.id, reason: 'x' })
  const reset = api['repairs.reset']({ jobId: job.id })
  assert.equal(reset.repairCycles, 0)
})

test('unknown job is not found', () => {
  assert.throws(() => api['jobs.get']({ id: 'job-deadbeef' }), /不存在/)
})

test('contracts.get returns the cached template contract', async () => {
  const store = join(HOME, '.dsh', 'super-ppts')
  const templates = join(store, 'templates')
  const contracts = join(store, 'template-contracts')
  mkdirSync(templates, { recursive: true })
  mkdirSync(contracts, { recursive: true })
  const file = join(templates, 'tpltest.pptx')
  writeFileSync(file, 'bytes')
  const hash = 'sha256:' + createHash('sha256').update('bytes').digest('hex')
  writeFileSync(join(store, 'registry.json'), JSON.stringify({
    templates: [{ id: 'tpltest', name: 'T', description: '', file, size: 5, uploadedAt: 'x' }],
    defaultTemplate: null,
    prefs: { defaultFormat: 'ask', renderReview: 'deliverable-only', outputDir: '', styleNotes: '' },
  }, null, 2))
  writeFileSync(join(contracts, 'tpltest.json'), JSON.stringify({
    schemaVersion: 1, templateId: 'tpltest', sourceHash: hash, parsedAt: 'x', status: 'parsed',
    levels: [{ level: '顶部标题', role: 'title', font: '微软雅黑', sizePt: 18, enforced: true, source: 'file' }],
    constraints: [], observed: { fonts: ['微软雅黑'], sizesPt: [18] },
    tolerances: { sizePt: 0.5, colorDeltaE: 3, lineSpacing: 0.05 },
    enforcement: { declared: 'strict', observed: 'advisory', exemptRatioWarn: 0.15 },
  }, null, 2))
  const value = await api['contracts.get']({ id: 'tpltest' })
  assert.equal(value.contract.levels[0].role, 'title')
  assert.equal(value.contract.status, 'parsed')
})

process.on('exit', () => rmSync(HOME, { recursive: true, force: true }))
