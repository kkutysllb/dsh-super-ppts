import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const HOME = mkdtempSync(join(tmpdir(), 'ppts-gate-'))
process.env.HOME = HOME
delete process.env.DSH_HOME
delete process.env.QILIN_HOME

const { createTask, addArtifact, requireTask } = await import('../lib/tasks.js')
const { runTaskDone } = await import('../lib/tools.js')

const contract = {
  schemaVersion: 1, templateId: 'tpltest', sourceHash: 'sha256:h', parsedAt: 'x', status: 'parsed',
  levels: [{ level: '顶部标题', role: 'title', font: '微软雅黑', sizePt: 18, enforced: true, source: 'file' }],
  constraints: [], observed: { fonts: ['微软雅黑'], sizesPt: [9, 12, 18] },
  tolerances: { sizePt: 0.5, colorDeltaE: 3, lineSpacing: 0.05 },
  enforcement: { declared: 'strict', observed: 'advisory', exemptRatioWarn: 0.15 },
}

function setup(options = {}) {
  const ws = mkdtempSync(join(HOME, 'ws-'))
  const deck = join(ws, 'deck.pptx')
  writeFileSync(deck, 'fake')
  const outside = join(HOME, 'outside.pptx')
  writeFileSync(outside, 'fake')
  const task = createTask({
    title: 'T',
    status: 'building',
    brief: { topic: 't', format: 'pptx', ...(options.template === false ? {} : { templateId: 'tpltest', templateSource: 'user' }) },
    workspace: { id: 'ws1', name: 'WS', path: ws },
  })
  addArtifact(task.id, { type: 'pptx', path: options.outside ? outside : deck, status: 'ready' })
  return { task: requireTask(task.id), deck }
}

const record = { id: 'tpltest', name: 'T', description: '', file: '/tmp/tpltest.pptx', size: 1, uploadedAt: 'x' }
const findTemplate = () => record
const ensureOk = async () => contract
const ensureMissing = async () => ({ ...contract, status: 'missing', error: 'no rules' })

function checks(kind) {
  return async (_python, script) => {
    if (kind === 'pass') return { ok: true, stdout: JSON.stringify({ ok: true, items: [] }), stderr: '' }
    if (kind === 'fail' && script.endsWith('check_template_conformance.py')) {
      return { ok: false, stdout: JSON.stringify({ ok: false, items: [{ page: 1, shape: 'sp:title', role: 'title', check: 'sizePt', expected: 18, actual: 28, status: 'FAIL' }], summary: { fail: 1 } }), stderr: '' }
    }
    return { ok: true, stdout: JSON.stringify({ ok: true, items: [] }), stderr: '' }
  }
}

test('done blocked when template conformance fails', async () => {
  const { task } = setup()
  const result = await runTaskDone({ action: 'done', taskId: task.id }, { findTemplate, ensureContract: ensureOk, runCheck: checks('fail'), python: { cmd: '/usr/bin/python3', args: [] } })
  assert.equal(result.ok, false)
  assert.equal(result.code, 'qc-blocked')
  assert.ok(Array.isArray(result.blockers) && result.blockers.length === 1)
  assert.equal(requireTask(task.id).status, 'building')
})

test('done completes when all gates pass', async () => {
  const { task } = setup()
  const result = await runTaskDone({ action: 'done', taskId: task.id }, { findTemplate, ensureContract: ensureOk, runCheck: checks('pass'), python: { cmd: '/usr/bin/python3', args: [] } })
  assert.equal(result.ok, true)
  assert.equal(result.status, 'completed')
  assert.equal(requireTask(task.id).status, 'completed')
})

test('non-template task skips the gate', async () => {
  const { task } = setup({ template: false })
  let calls = 0
  const result = await runTaskDone({ action: 'done', taskId: task.id }, {
    findTemplate,
    ensureContract: async () => { calls += 1; return contract },
    runCheck: async () => { calls += 1; return { ok: true, stdout: '{}', stderr: '' } },
    python: { cmd: '/usr/bin/python3', args: [] },
  })
  assert.equal(result.ok, true)
  assert.equal(calls, 0)
})

test('artifact outside workspace is rejected', async () => {
  const { task } = setup({ outside: true })
  const result = await runTaskDone({ action: 'done', taskId: task.id }, { findTemplate, ensureContract: ensureOk, runCheck: checks('pass'), python: { cmd: '/usr/bin/python3', args: [] } })
  assert.equal(result.ok, false)
  assert.equal(result.code, 'invalid-artifact')
})

test('missing contract blocks done', async () => {
  const { task } = setup()
  const result = await runTaskDone({ action: 'done', taskId: task.id }, { findTemplate, ensureContract: ensureMissing, runCheck: checks('pass'), python: { cmd: '/usr/bin/python3', args: [] } })
  assert.equal(result.ok, false)
  assert.equal(result.code, 'contract-missing')
})

process.on('exit', () => rmSync(HOME, { recursive: true, force: true }))
