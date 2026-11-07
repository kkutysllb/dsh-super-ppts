import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const HOME = mkdtempSync(join(tmpdir(), 'ppts-job-tool-'))
process.env.HOME = HOME
delete process.env.DSH_HOME
delete process.env.QILIN_HOME

const jobs = await import('../lib/jobs.js')
const { pptsJobTool } = await import('../lib/tools.js')

function setup() {
  const job = jobs.createJob({ title: 'T', brief: { topic: 't', format: 'pptx' }, workspace: { id: 'w', name: 'w', path: HOME } })
  const wo = jobs.createWorkOrder(job.id, { role: 'builder', stage: 'build', title: '生成', prompt: 'p' })
  return { job, wo }
}

test('ppts_job get/claim/complete', async () => {
  const { job, wo } = setup()
  const got = await pptsJobTool.execute({ action: 'get', jobId: job.id })
  assert.equal(got.ok, true)
  assert.equal(got.job.id, job.id)
  const claimed = await pptsJobTool.execute({ action: 'claim', jobId: job.id, workOrderId: wo.id })
  assert.equal(claimed.job.workorders[0].status, 'running')
  const done = await pptsJobTool.execute({ action: 'complete', jobId: job.id, workOrderId: wo.id, summary: 'ok' })
  assert.equal(done.job.workorders[0].status, 'done')
})

test('ppts_job artifact and fail', async () => {
  const { job, wo } = setup()
  const deck = join(HOME, 'deck.pptx'); writeFileSync(deck, 'x')
  const art = await pptsJobTool.execute({ action: 'artifact', jobId: job.id, kind: 'pptx', path: deck })
  assert.equal(art.job.artifacts.length, 1)
  const claimed = await pptsJobTool.execute({ action: 'claim', jobId: job.id, workOrderId: wo.id })
  assert.equal(claimed.ok, true)
  const failed = await pptsJobTool.execute({ action: 'fail', jobId: job.id, workOrderId: wo.id, reason: 'nope' })
  assert.equal(failed.job.workorders[0].status, 'failed')
})

test('ppts_job unknown job is ok:false', async () => {
  const result = await pptsJobTool.execute({ action: 'get', jobId: 'job-deadbeef' })
  assert.equal(result.ok, false)
  assert.match(result.message, /不存在/)
})

process.on('exit', () => rmSync(HOME, { recursive: true, force: true }))
