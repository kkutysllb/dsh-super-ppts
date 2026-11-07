import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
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

test('gates.record G3 failure returns job with repair workorder', () => {
  const job = createJob()
  api['gates.approve']({ jobId: job.id, gateId: 'G0' })
  api['gates.approve']({ jobId: job.id, gateId: 'G1' })
  api['gates.record']({ jobId: job.id, gateId: 'G2', checks: [{ id: 'structure', status: 'PASS' }] })
  const repaired = api['gates.record']({ jobId: job.id, gateId: 'G3', checks: [{ id: 'conformance', status: 'FAIL' }], blockers: [{ page: 1 }] })
  assert.equal(repaired.repairCycles, 1)
  assert.equal(repaired.nextAction.kind, 'workorder')
})

test('artifacts.add computes revision and gates.record validates checks', () => {
  const job = createJob()
  const deck = join(HOME, 'deck.pptx'); writeFileSync(deck, 'x')
  api['artifacts.add']({ jobId: job.id, kind: 'pptx', path: deck })
  const artifacts = api['artifacts.list']({ jobId: job.id }).artifacts
  assert.equal(artifacts[0].revision, 1)
  assert.throws(() => api['gates.record']({ jobId: job.id, gateId: 'G2' }), /checks/)
})

test('unknown job is not found', () => {
  assert.throws(() => api['jobs.get']({ id: 'job-deadbeef' }), /不存在/)
})

process.on('exit', () => rmSync(HOME, { recursive: true, force: true }))
