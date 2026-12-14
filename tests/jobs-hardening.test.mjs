import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const HOME = mkdtempSync(join(tmpdir(), 'ppts-jobs-hardening-'))
process.env.HOME = HOME
delete process.env.DSH_HOME
delete process.env.QILIN_HOME

const jobs = await import('../lib/jobs.js')
const routes = await import('../lib/routes.js')
const { contractContentHash } = await import('../lib/contracts.js')

function newJob(extra = {}) {
  return jobs.createJob({
    title: '加固测试',
    brief: { topic: '测试主题', format: 'pptx', ...(extra.brief || {}) },
    workspace: { id: 'w', name: 'w', path: HOME },
  })
}

function withPlan(jobId) {
  jobs.approveGate(jobId, 'G0')
  jobs.setJobPlan(jobId, {
    visualDirection: '克制、编辑感',
    summary: '一页结论 + 两页证据',
    pages: [
      { title: '结论', purpose: '先给结论', bullets: ['指标 A', '指标 B'], pageType: 'hero' },
      { title: '证据', purpose: '给出数据依据', bullets: ['图表'], pageType: 'chart' },
    ],
  })
  return jobs.approveGate(jobId, 'G1')
}

function addDeck(jobId, name = 'deck.pptx') {
  const deck = join(HOME, name)
  writeFileSync(deck, 'PK-deck-' + name)
  return jobs.addJobArtifact(jobId, { kind: 'pptx', path: deck })
}

function passMachineGates(jobId) {
  jobs.recordGateChecks(jobId, 'G2', [{ id: 'artifact', status: 'PASS' }])
  return jobs.recordGateChecks(jobId, 'G3', [{ id: 'structure', status: 'PASS' }, { id: 'typography', status: 'PASS' }])
}

function visualPass(job, id = 'render') {
  const pdfPath = join(HOME, 'deck.pdf')
  const pngPath = join(HOME, 'deck-1.png')
  writeFileSync(pdfPath, 'pdf-' + id)
  writeFileSync(pngPath, 'png-' + id)
  return jobs.recordVisualEvidence(job.id, [{
    id, status: 'PASS', revision: 1, sha256: job.artifacts.at(-1)?.sha256,
    evidence: { pdfPath, pngPaths: [pngPath], pages: 1 },
  }], [])
}

test('G1 requires a submitted plan and approves plan-backed work order', () => {
  const job = newJob()
  jobs.approveGate(job.id, 'G0')
  assert.throws(() => jobs.approveGate(job.id, 'G1'), /规划|大纲/)
  const planned = jobs.setJobPlan(job.id, {
    visualDirection: '冷静的编辑风',
    pages: [{ title: '封面', purpose: '定调', bullets: ['一句话'] }, { title: '结论', pageType: 'kpi' }],
  })
  assert.equal(planned.plan.outline.length, 2)
  assert.equal(planned.plan.outline[0].title, '封面')
  assert.equal(planned.plan.visualDirection, '冷静的编辑风')
  const approved = jobs.approveGate(job.id, 'G1')
  assert.equal(approved.gates.G1.status, 'approved')
  assert.ok(approved.workorders.some(item => item.stage === 'build' && item.role === 'builder'))
  assert.match(approved.workorders.find(item => item.role === 'planner').prompt, /action=plan/)
})

test('setJobPlan validates pages and requires G0', () => {
  const job = newJob()
  assert.throws(() => jobs.setJobPlan(job.id, { pages: [{ title: 'x' }] }), /G0/)
  jobs.approveGate(job.id, 'G0')
  assert.throws(() => jobs.setJobPlan(job.id, { pages: [] }), /页面|大纲/)
  assert.throws(() => jobs.setJobPlan(job.id, { pages: [{ title: '   ' }] }), /标题/)
})

test('gates cannot be approved out of order and machine gates enforce predecessors', () => {
  const job = newJob()
  assert.throws(() => jobs.approveGate(job.id, 'G1'), /G0|先通过/)
  assert.throws(() => jobs.approveGate(job.id, 'G4'), /G0|先通过/)
  assert.throws(() => jobs.approveGate(job.id, 'G5'), /G0|先通过/)
  jobs.approveGate(job.id, 'G0')
  assert.throws(() => jobs.approveGate(job.id, 'G5'), /G1|先通过/)
  assert.throws(() => jobs.recordGateChecks(job.id, 'G2', [{ id: 'artifact', status: 'PASS' }]), /G1|先通过/)
})

test('G4 and G5 require fresh visual evidence; G5 writes delivery manifest', () => {
  const job = newJob()
  withPlan(job.id)
  let current = addDeck(job.id)
  passMachineGates(job.id)
  assert.throws(() => jobs.approveGate(job.id, 'G4'), /渲染|视觉/)
  current = visualPass(jobs.requireJob(job.id))
  assert.equal(current.gates.G4.status, 'pending')
  jobs.approveGate(job.id, 'G4')
  current = jobs.recordVisualEvidence(job.id, [{
    id: 'render', status: 'PASS', revision: 1, sha256: jobs.requireJob(job.id).artifacts.at(-1).sha256,
    evidence: { pdfPath: join(HOME, 'deck.pdf'), pngPaths: [join(HOME, 'deck-1.png')], pages: 1 },
  }], [])
  jobs.approveGate(job.id, 'G4')
  const delivered = jobs.approveGate(job.id, 'G5')
  assert.equal(delivered.status, 'delivered')
  assert.ok(delivered.delivery && existsSync(delivered.delivery.manifestPath))
  const manifest = JSON.parse(readFileSync(delivered.delivery.manifestPath, 'utf8'))
  assert.equal(manifest.jobId, job.id)
  assert.equal(manifest.artifacts[0].kind, 'pptx')
  assert.match(manifest.artifacts[0].sha256, /^sha256:/)
  assert.ok(manifest.derived.some(item => item.kind === 'pdf'))
  assert.ok(manifest.derived.some(item => item.kind === 'png'))
  assert.equal(manifest.gates.G5.status, 'approved')
  assert.ok(manifest.plan.pages >= 2)
  assert.throws(() => addDeck(job.id, 'again.pptx'), /已交付/)
})

test('new primary artifact resets G2-G5; secondary artifact leaves gates intact', () => {
  const job = newJob()
  withPlan(job.id)
  addDeck(job.id, 'primary.pptx')
  passMachineGates(job.id)
  visualPass(jobs.requireJob(job.id))
  jobs.approveGate(job.id, 'G4')
  const before = jobs.requireJob(job.id)
  assert.equal(before.gates.G4.status, 'approved')
  const pdf = join(HOME, 'companion.pdf'); writeFileSync(pdf, 'pdf-bytes')
  const afterPdf = jobs.addJobArtifact(job.id, { kind: 'pdf', path: pdf })
  assert.equal(afterPdf.gates.G4.status, 'approved')
  const afterDeck = addDeck(job.id, 'rev2.pptx')
  assert.equal(afterDeck.artifacts.filter(item => item.kind === 'pptx').at(-1).revision, 2)
  for (const gateId of ['G2', 'G3', 'G4', 'G5']) assert.equal(afterDeck.gates[gateId].status, 'pending')
})

test('failed workorder can be retried with attempt incremented', () => {
  const job = newJob()
  const wo = jobs.createWorkOrder(job.id, { role: 'builder', stage: 'build', title: '生成', prompt: 'p' })
  jobs.claimWorkOrder(job.id, wo.id)
  jobs.failWorkOrder(job.id, wo.id, 'network')
  const retried = jobs.retryWorkOrder(job.id, wo.id)
  const next = retried.workorders.find(item => item.id === wo.id)
  assert.equal(next.status, 'queued')
  assert.equal(next.attempt, 2)
  assert.equal(next.result, undefined)
  assert.equal(next.startedAt, undefined)
  assert.throws(() => jobs.retryWorkOrder(job.id, wo.id), /queued|failed|只能/)
  assert.doesNotThrow(() => jobs.claimWorkOrder(job.id, wo.id))
})

test('repair exhaustion blocks and resetRepairCycles reopens one new round', () => {
  const job = newJob()
  withPlan(job.id)
  addDeck(job.id)
  jobs.recordGateChecks(job.id, 'G2', [{ id: 'artifact', status: 'PASS' }])
  for (let i = 1; i <= 3; i += 1) {
    const repaired = jobs.recordGateChecks(job.id, 'G3', [{ id: 'conformance', status: 'FAIL' }], [{ page: 1 }])
    const woId = repaired.nextAction.workOrderId
    jobs.claimWorkOrder(job.id, woId)
    jobs.completeWorkOrder(job.id, woId, { summary: 'tried' })
  }
  const blocked = jobs.recordGateChecks(job.id, 'G3', [{ id: 'conformance', status: 'FAIL' }], [{ page: 1 }])
  assert.equal(blocked.status, 'blocked')
  const reopened = jobs.resetRepairCycles(job.id)
  assert.notEqual(reopened.status, 'blocked')
  assert.equal(reopened.repairCycles, 0)
  assert.equal(reopened.nextAction.kind, 'gate')
  const again = jobs.recordGateChecks(job.id, 'G3', [{ id: 'conformance', status: 'FAIL' }], [{ page: 1 }])
  assert.equal(again.status, 'active')
  assert.equal(again.repairCycles, 1)
  assert.equal(again.nextAction.kind, 'workorder')
})

test('failed revision workorder does not block a fresh rejection workorder', () => {
  const job = newJob()
  withPlan(job.id)
  addDeck(job.id)
  passMachineGates(job.id)
  visualPass(jobs.requireJob(job.id))
  const rejected = jobs.rejectGate(job.id, 'G4', '第一版意见')
  const first = rejected.workorders.find(item => item.title.includes('G4 驳回意见'))
  assert.ok(first)
  jobs.claimWorkOrder(job.id, first.id)
  jobs.failWorkOrder(job.id, first.id, 'send-failed')
  const again = jobs.rejectGate(job.id, 'G4', '第二版意见')
  const revisionOrders = again.workorders.filter(item => item.title.includes('G4 驳回意见'))
  assert.ok(revisionOrders.length >= 2)
  const fresh = revisionOrders.at(-1)
  assert.notEqual(fresh.id, first.id)
  assert.equal(fresh.status, 'queued')
  assert.match(fresh.prompt, /第二版意见/)
})

test('machine gate evidence is host-only and UI-protected methods require a valid token', () => {
  const api = routes.buildPptsApiHandlers()
  assert.equal(api['gates.record'], undefined)
  assert.equal(api['artifacts.add'], undefined)
  assert.ok(routes.UI_PROTECTED_METHODS.has('gates.approve'))
  assert.ok(routes.UI_PROTECTED_METHODS.has('gates.reject'))
  assert.ok(routes.UI_PROTECTED_METHODS.has('contracts.set'))
  assert.ok(routes.UI_PROTECTED_METHODS.has('repairs.reset'))
  assert.equal(routes.isUiTokenValid('abc', 'abc'), true)
  assert.equal(routes.isUiTokenValid('abc', 'abcd'), false)
  assert.equal(routes.isUiTokenValid(undefined, 'abc'), false)
})

test('contracts.set validates and invalidates jobs for the template', async () => {
  const store = join(HOME, '.dsh', 'super-ppts')
  const tplDir = join(store, 'templates'); mkdirSync(tplDir, { recursive: true })
  const file = join(tplDir, 'tplx.pptx'); writeFileSync(file, 'PK-template-x')
  const { createHash } = await import('node:crypto')
  const hash = 'sha256:' + createHash('sha256').update(readFileSync(file)).digest('hex')
  writeFileSync(join(store, 'registry.json'), JSON.stringify({
    templates: [{ id: 'tplx', name: '模板X', description: '', file, size: 12, uploadedAt: 'x' }],
    defaultTemplate: null,
    prefs: { defaultFormat: 'ask', renderReview: 'deliverable-only', outputDir: '', styleNotes: '' },
  }, null, 2))
  const api = routes.buildPptsApiHandlers({ uiToken: 't' })
  const free = await api['contracts.set']({ id: 'tplx', mode: 'free' })
  assert.equal(free.contract.status, 'free')
  assert.equal(free.contract.mode, 'free')
  const manual = await api['contracts.set']({ id: 'tplx', levels: [
    { level: '顶部标题', role: 'title', font: '雅黑', sizePt: 18, color: '深红' },
    { level: '正文', role: 'body', font: '微软雅黑', sizePt: 12, lineSpacing: 1.5 },
  ] })
  assert.equal(manual.contract.status, 'parsed')
  assert.equal(manual.contract.levels.length, 2)
  assert.equal(manual.contract.levels[0].font, '微软雅黑')
  assert.equal(manual.contract.levels[0].color, '#8B0000')
  assert.ok(manual.contract.levels.every(item => item.source === 'user' && item.enforced === true))
  await assert.rejects(async () => await api['contracts.set']({ id: 'tplx', levels: [] }), /规则|levels/)
  const job = newJob({ brief: { templateId: 'tplx', templateSource: 'user' } })
  jobs.approveGate(job.id, 'G0')
  jobs.setJobPlan(job.id, { pages: [{ title: '封面' }], visualDirection: '克制' })
  jobs.approveGate(job.id, 'G1')
  addDeck(job.id, 'tpl-deck.pptx')
  passMachineGates(job.id)
  const invalidated = await api['contracts.set']({ id: 'tplx', mode: 'free' })
  assert.ok(invalidated.invalidated >= 1)
  const after = jobs.requireJob(job.id)
  assert.equal(after.gates.G3.status, 'pending')
  assert.equal(after.gates.G4.status, 'pending')
  assert.equal(after.gates.G5.status, 'pending')
  assert.equal(after.repairCycles, 0)
})

test('template file change after G4 approval invalidates G5 delivery', async () => {
  const store = join(HOME, '.dsh', 'super-ppts')
  const tplDir = join(store, 'templates'); mkdirSync(tplDir, { recursive: true })
  const file = join(tplDir, 'tplfresh.pptx'); writeFileSync(file, 'PK-fresh-template')
  const { createHash } = await import('node:crypto')
  const hash = 'sha256:' + createHash('sha256').update(readFileSync(file)).digest('hex')
  writeFileSync(join(store, 'registry.json'), JSON.stringify({
    templates: [{ id: 'tplfresh', name: '模板Fresh', description: '', file, size: 17, uploadedAt: 'x' }],
    defaultTemplate: null,
    prefs: { defaultFormat: 'ask', renderReview: 'deliverable-only', outputDir: '', styleNotes: '' },
  }, null, 2))
  const api = routes.buildPptsApiHandlers({ uiToken: 't' })
  const manual = await api['contracts.set']({ id: 'tplfresh', levels: [{ level: '顶部标题', role: 'title', font: '微软雅黑', sizePt: 18 }] })
  const contractHash = contractContentHash(manual.contract)
  const job = newJob({ brief: { templateId: 'tplfresh', templateSource: 'user' } })
  jobs.approveGate(job.id, 'G0')
  jobs.setJobPlan(job.id, { pages: [{ title: '封面' }], visualDirection: '克制' })
  jobs.approveGate(job.id, 'G1')
  const deck = join(HOME, 'fresh-deck.pptx'); writeFileSync(deck, 'PK-fresh-deck')
  jobs.addJobArtifact(job.id, { kind: 'pptx', path: deck })
  const sha = jobs.requireJob(job.id).artifacts.at(-1).sha256
  jobs.recordGateChecks(job.id, 'G2', [{ id: 'artifact', status: 'PASS', revision: 1, sha256: sha, contractHash }])
  jobs.recordGateChecks(job.id, 'G3', [{ id: 'structure', status: 'PASS', contractHash }, { id: 'typography', status: 'PASS', contractHash }, { id: 'conformance', status: 'PASS', contractHash }])
  const pdfPath = join(HOME, 'fresh.pdf'); const pngPath = join(HOME, 'fresh-1.png')
  writeFileSync(pdfPath, 'pdf'); writeFileSync(pngPath, 'png')
  jobs.recordVisualEvidence(job.id, [{ id: 'render', status: 'PASS', revision: 1, sha256: sha, contractHash, evidence: { pdfPath, pngPaths: [pngPath], pages: 1 } }], [])
  jobs.approveGate(job.id, 'G4')
  writeFileSync(file, 'PK-changed-template')
  assert.throws(() => jobs.approveGate(job.id, 'G5'), /模板文件已变更|契约/)
  assert.notEqual(jobs.requireJob(job.id).status, 'delivered')
})

test('artifact tampered after G4 approval blocks G5 delivery', () => {
  const job = newJob()
  withPlan(job.id)
  const deck = join(HOME, 'tamper-g5.pptx'); writeFileSync(deck, 'PK-original')
  jobs.addJobArtifact(job.id, { kind: 'pptx', path: deck })
  passMachineGates(job.id)
  visualPass(jobs.requireJob(job.id))
  jobs.approveGate(job.id, 'G4')
  writeFileSync(deck, 'PK-tampered')
  assert.throws(() => jobs.approveGate(job.id, 'G5'), /主产物文件|修改|哈希/)
  assert.notEqual(jobs.requireJob(job.id).status, 'delivered')
})

process.on('exit', () => rmSync(HOME, { recursive: true, force: true }))
