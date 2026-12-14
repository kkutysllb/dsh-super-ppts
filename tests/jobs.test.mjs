import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const HOME = mkdtempSync(join(tmpdir(), 'ppts-jobs-'))
process.env.HOME = HOME
delete process.env.DSH_HOME
delete process.env.QILIN_HOME

const jobs = await import('../lib/jobs.js')

function newJob() {
  return jobs.createJob({
    title: '季度复盘',
    brief: { topic: 't', format: 'pptx' },
    workspace: { id: 'w', name: 'w', path: HOME },
  })
}

function submitPlan(jobId) {
  jobs.approveGate(jobId, 'G0')
  return jobs.setJobPlan(jobId, { pages: [{ title: '封面' }, { title: '结论' }], visualDirection: '克制编辑风' })
}

function addVisualPass(jobId) {
  const job = jobs.requireJob(jobId)
  const pdfPath = join(HOME, 'companion.pdf'); const pngPath = join(HOME, 'page-1.png')
  writeFileSync(pdfPath, 'pdf'); writeFileSync(pngPath, 'png')
  return jobs.recordVisualEvidence(jobId, [{
    id: 'render', status: 'PASS', revision: 1, sha256: job.artifacts.at(-1).sha256,
    evidence: { pdfPath, pngPaths: [pngPath], pages: 1 },
  }], [])
}

test('create job initializes six gates and next action G0', () => {
  const job = newJob()
  assert.equal(job.stage, 'brief')
  assert.equal(job.status, 'active')
  assert.deepEqual(Object.keys(job.gates), ['G0', 'G1', 'G2', 'G3', 'G4', 'G5'])
  assert.equal(job.gates.G0.kind, 'user')
  assert.equal(job.gates.G3.kind, 'machine')
  assert.equal(job.nextAction.kind, 'gate')
  assert.equal(job.nextAction.gateId, 'G0')
})

test('user gates advance stages; machine gates cannot be approved by user', () => {
  const job = newJob()
  jobs.approveGate(job.id, 'G0')
  assert.equal(jobs.requireJob(job.id).stage, 'plan')
  assert.equal(jobs.requireJob(job.id).nextAction.kind, 'workorder')
  jobs.setJobPlan(job.id, { pages: [{ title: '封面' }], visualDirection: '克制编辑风' })
  jobs.approveGate(job.id, 'G1')
  assert.equal(jobs.requireJob(job.id).stage, 'build')
  assert.equal(jobs.requireJob(job.id).nextAction.kind, 'workorder')
  assert.throws(() => jobs.approveGate(job.id, 'G2'), /机器闸门/)
})

test('G2 pass advances to conformance; G3 failure creates a repair workorder', () => {
  const job = newJob()
  submitPlan(job.id); jobs.approveGate(job.id, 'G1')
  jobs.recordGateChecks(job.id, 'G2', [{ id: 'structure', status: 'PASS' }])
  assert.equal(jobs.requireJob(job.id).stage, 'conformance')
  const repaired = jobs.recordGateChecks(job.id, 'G3', [{ id: 'conformance', status: 'FAIL' }], [{ page: 1, shape: 'sp:title', expected: 18, actual: 28 }])
  assert.equal(repaired.repairCycles, 1)
  const repair = repaired.workorders.find((item) => item.title.startsWith('修复'))
  assert.ok(repair)
  assert.equal(repair.role, 'builder')
  assert.equal(repaired.nextAction.kind, 'workorder')
  assert.equal(jobs.requireJob(job.id).stage, 'build')
})

test('three repair cycles then blocked', () => {
  const job = newJob()
  submitPlan(job.id); jobs.approveGate(job.id, 'G1')
  jobs.recordGateChecks(job.id, 'G2', [{ id: 'structure', status: 'PASS' }])
  for (let i = 1; i <= 3; i += 1) {
    const repaired = jobs.recordGateChecks(job.id, 'G3', [{ id: 'conformance', status: 'FAIL' }], [{ page: 1 }])
    assert.equal(repaired.repairCycles, i)
    const wo = repaired.nextAction.workOrderId
    jobs.claimWorkOrder(job.id, wo)
    jobs.completeWorkOrder(job.id, wo, { summary: 'fixed' })
  }
  const blocked = jobs.recordGateChecks(job.id, 'G3', [{ id: 'conformance', status: 'FAIL' }], [{ page: 1 }])
  assert.equal(blocked.status, 'blocked')
  assert.equal(blocked.stage, 'blocked')
  assert.equal(blocked.gates.G3.status, 'blocked')
  assert.equal(blocked.nextAction.kind, 'blocked')
})

test('G3 pass closes stale repair workorders and advances to G4', () => {
  const job = newJob()
  submitPlan(job.id); jobs.approveGate(job.id, 'G1')
  jobs.recordGateChecks(job.id, 'G2', [{ id: 'structure', status: 'PASS' }])
  const repaired = jobs.recordGateChecks(job.id, 'G3', [{ id: 'conformance', status: 'FAIL' }], [{ page: 1 }])
  const woId = repaired.workorders.find((item) => item.title.startsWith('修复')).id
  const passed = jobs.recordGateChecks(job.id, 'G3', [{ id: 'conformance', status: 'PASS' }])
  assert.equal(passed.gates.G3.status, 'passed')
  assert.equal(passed.workorders.find(item => item.id === woId).status, 'cancelled')
  assert.equal(passed.nextAction.kind, 'gate')
  assert.equal(passed.nextAction.gateId, 'G4')
})

test('workorders dedupe and serialize', () => {
  const job = newJob()
  const a = jobs.createWorkOrder(job.id, { role: 'builder', stage: 'build', title: '生成', prompt: 'p' })
  const again = jobs.createWorkOrder(job.id, { role: 'builder', stage: 'build', title: '生成', prompt: 'p' })
  assert.equal(a.id, again.id)
  const b = jobs.createWorkOrder(job.id, { role: 'builder', stage: 'build', title: '生成 2', prompt: 'p' })
  jobs.claimWorkOrder(job.id, a.id)
  assert.throws(() => jobs.claimWorkOrder(job.id, b.id), /串行/)
  jobs.completeWorkOrder(job.id, a.id)
  jobs.claimWorkOrder(job.id, b.id)
  assert.equal(jobs.requireJob(job.id).workorders.find(item => item.id === b.id).status, 'running')
})

test('builtin template prompts skip ppts_contract', () => {
  const job = jobs.createJob({
    title: 'Builtin',
    brief: { topic: 't', format: 'pptx', templateId: 'builtin-tech-sharing', templateName: '技术架构分享', templateSource: 'builtin' },
    workspace: { id: 'w', name: 'w', path: '/tmp' },
  })
  const plan = jobs.approveGate(job.id, 'G0')
  const planWo = plan.workorders.find((item) => item.role === 'planner')
  assert.ok(planWo.prompt.includes('内置模板'))
  assert.ok(!planWo.prompt.includes('先调用 ppts_contract'))
  jobs.setJobPlan(job.id, { pages: [{ title: '封面' }], visualDirection: '克制编辑风' })
  const build = jobs.approveGate(job.id, 'G1')
  const buildWo = build.workorders.find((item) => item.role === 'builder')
  assert.ok(buildWo.prompt.includes('内置模板'))
  assert.ok(!buildWo.prompt.includes('先调用 ppts_contract'))
})

test('user rejection creates a revision work order and returns to build', () => {
  const job = newJob()
  submitPlan(job.id); jobs.approveGate(job.id, 'G1')
  jobs.recordGateChecks(job.id, 'G2', [{ id: 'structure', status: 'PASS' }])
  jobs.recordGateChecks(job.id, 'G3', [{ id: 'conformance', status: 'PASS' }])
  const rejected = jobs.rejectGate(job.id, 'G4', '第 3 页图表与结论不一致；标题字号统一 18pt')
  assert.equal(rejected.gates.G4.status, 'rejected')
  assert.equal(rejected.gates.G4.note, '第 3 页图表与结论不一致；标题字号统一 18pt')
  assert.equal(rejected.stage, 'build')
  assert.equal(rejected.nextAction.kind, 'workorder')
  const revision = rejected.workorders.find((item) => item.title.includes('G4 驳回意见'))
  assert.ok(revision)
  assert.ok(revision.prompt.includes('第 3 页图表与结论不一致'))
  assert.equal(revision.role, 'builder')
})

test('job model is persisted', () => {
  const job = jobs.createJob({ title: 'M', brief: { topic: 't', format: 'pptx' }, workspace: { id: 'w', name: 'w', path: '/tmp' }, model: { provider: 'deepseek', model: 'deepseek-chat', label: 'DeepSeek · Chat' } })
  assert.equal(job.model.provider, 'deepseek')
  assert.equal(jobs.requireJob(job.id).model.model, 'deepseek-chat')
})

test('job materials are recorded on the job', () => {
  const job = newJob()
  const next = jobs.addJobMaterial(job.id, { name: '数据.xlsx', size: 123, path: '/tmp/x.xlsx', status: 'ready' })
  assert.equal(next.materials.length, 1)
  assert.equal(next.materials[0].name, '数据.xlsx')
  assert.equal(jobs.requireJob(job.id).materials.length, 1)
})

test('artifacts bump revision, stale old ones, invalidate later gates', () => {
  const job = newJob()
  const deck = join(HOME, 'deck.pptx'); writeFileSync(deck, 'deck')
  jobs.addJobArtifact(job.id, { kind: 'pptx', path: deck, producedBy: 'builder' })
  const second = jobs.addJobArtifact(job.id, { kind: 'pptx', path: deck, producedBy: 'builder' })
  assert.equal(second.artifacts.length, 2)
  assert.equal(second.artifacts[1].revision, 2)
  assert.equal(second.artifacts[0].status, 'stale')
  assert.equal(second.artifacts[1].sha256.startsWith('sha256:'), true)
  assert.equal(second.gates.G3.status, 'pending')
})

test('G5 approval delivers the job only with fresh visual evidence and writes a manifest', () => {
  const job = newJob()
  submitPlan(job.id); jobs.approveGate(job.id, 'G1')
  const deck = join(HOME, 'final.pptx'); writeFileSync(deck, 'PK-final-deck')
  jobs.addJobArtifact(job.id, { kind: 'pptx', path: deck })
  jobs.recordGateChecks(job.id, 'G2', [{ id: 'artifact', status: 'PASS' }])
  jobs.recordGateChecks(job.id, 'G3', [{ id: 'conformance', status: 'PASS' }])
  addVisualPass(job.id)
  jobs.approveGate(job.id, 'G4')
  const delivered = jobs.approveGate(job.id, 'G5')
  assert.equal(delivered.status, 'delivered')
  assert.equal(delivered.nextAction.kind, 'none')
  assert.ok(delivered.delivery && delivered.delivery.manifestPath.endsWith('manifest.json'))
})

process.on('exit', () => rmSync(HOME, { recursive: true, force: true }))
