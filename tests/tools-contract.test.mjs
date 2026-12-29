/**
 * DSH 0.4 成功返回值契约回归门（ToolOutputError 防线）：
 * 逐工具逐 action 跑成功与失败路径：返回值必须无损 JSON（无 undefined）、
 * 通过 sanitizeToolOutput + assertOutputMatchesSchema（DSH 子集校验）。
 * 存储根用 isolateHome() 隔离；不依赖真 Python/soffice（新工具用注入 deps）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isolateHome } from './_home.mjs'

const HOME = isolateHome('ppts-tools-contract-')
const store = join(HOME, '.dsh', 'super-ppts')
const templates = join(store, 'templates')
const contracts = join(store, 'template-contracts')
mkdirSync(templates, { recursive: true })
mkdirSync(contracts, { recursive: true })

function writeTemplate(id, bytes, description) {
  const file = join(templates, id + '.pptx')
  writeFileSync(file, bytes)
  return {
    record: { id, name: '模板-' + id, description, file, size: bytes.length, uploadedAt: '2026-11-07T00:00:00.000Z' },
    hash: 'sha256:' + createHash('sha256').update(bytes).digest('hex'),
  }
}
const parsedTpl = writeTemplate('tpltest', 'fake-pptx-bytes', '标题用微软雅黑。正文 16 号。')
const noneTpl = writeTemplate('tplnone', 'none-pptx-bytes', '')
const missingTpl = writeTemplate('tplmissing', 'missing-pptx-bytes', '')

function writeContract(id, sourceHash, status, levels = []) {
  writeFileSync(join(contracts, id + '.json'), JSON.stringify({
    schemaVersion: 1, templateId: id, sourceHash, parsedAt: '2026-11-07T00:00:00.000Z', status,
    ...(status === 'parsed' ? { mode: 'enforce' } : {}),
    levels,
    constraints: [],
    observed: { fonts: ['微软雅黑'], sizesPt: [9, 12, 18] },
    tolerances: { sizePt: 0.5, colorDeltaE: 3, lineSpacing: 0.05 },
    enforcement: { declared: 'strict', observed: 'advisory', exemptRatioWarn: 0.15 },
    ...(status === 'missing' ? { error: '模板没有可读的分层排版规则' } : {}),
  }, null, 2))
}
writeContract('tpltest', parsedTpl.hash, 'parsed', [
  { level: '顶部标题', role: 'title', font: '微软雅黑', sizePt: 18, color: '#8B0000', enforced: true, source: 'file' },
])
writeContract('tplmissing', missingTpl.hash, 'missing')

writeFileSync(join(store, 'registry.json'), JSON.stringify({
  templates: [parsedTpl.record, noneTpl.record, missingTpl.record],
  defaultTemplate: 'tpltest',
  prefs: { defaultFormat: 'ask', renderReview: 'deliverable-only', outputDir: '', styleNotes: '配色不超过三种。字体统一微软雅黑' },
}, null, 2))

const { sanitizeToolOutput, assertOutputMatchesSchema, validateToolOutput } = await import('../lib/tool-utils.js')
const toolsMod = await import('../lib/tools.js')
const { pptsQcTool, runQcTool } = await import('../lib/qc-tool.js')
const { pptsSpeakerNotesTool, runSpeakerNotes } = await import('../lib/speaker-notes.js')
const tasksMod = await import('../lib/tasks.js')
const jobsMod = await import('../lib/jobs.js')

const tools = [
  toolsMod.pptsCheckTool, toolsMod.pptsRenderTool, toolsMod.pptsTemplatesTool, toolsMod.pptsContractTool,
  toolsMod.pptsJobTool, toolsMod.pptsTaskTool, pptsQcTool, pptsSpeakerNotesTool,
]

function noUndefined(value, label) {
  const json = JSON.stringify(value)
  assert.equal(typeof json, 'string', label + ': 必须可 JSON 序列化')
  const roundtrip = JSON.parse(json)
  assert.deepEqual(roundtrip, value, label + ': JSON 往返必须无损')
  const scan = (node, path) => {
    if (node === null || typeof node !== 'object') return
    if (Array.isArray(node)) { node.forEach((item, index) => scan(item, path + '[' + index + ']')); return }
    for (const [key, child] of Object.entries(node)) {
      assert.notEqual(child, undefined, path + '.' + key + ' 不得为 undefined')
      scan(child, path + '.' + key)
    }
  }
  scan(value, 'value')
}

/** execute 输出直接校验（execute 内部已按自身 schema 净化）。 */
function assertToolOutput(tool, value, label) {
  noUndefined(value, label)
  const violations = validateToolOutput(tool.output.schema, value)
  assert.deepEqual(violations, [], label + ': ' + violations.join('; '))
  assertOutputMatchesSchema(tool.output.schema, value)
  // 净化幂等：已净化的值再净化不变
  assert.deepEqual(sanitizeToolOutput(value, tool.output.schema), value, label + ': 净化应幂等')
}

/** 顶层实际返回键必须都在 output.schema.properties 里声明（PTC 类型可见性）。 */
function assertDeclaredKeys(tool, value, label) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return
  const properties = tool.output.schema.properties ?? {}
  for (const key of Object.keys(value)) {
    assert.ok(Object.prototype.hasOwnProperty.call(properties, key), label + ': 返回键 ' + key + ' 未在 output.schema 声明')
  }
}

async function runOk(tool, args, label) {
  const result = await tool.execute(args)
  assertToolOutput(tool, result, label)
  assertDeclaredKeys(tool, result, label)
  return result
}

async function runFail(tool, args, expectCode, label) {
  const result = await tool.execute(args)
  assertToolOutput(tool, result, label)
  assertDeclaredKeys(tool, result, label)
  assert.equal(result.ok, false, label + ': 应为失败信封')
  if (expectCode !== undefined) assert.equal(result.code, expectCode, label + ': code 应为 ' + expectCode + '（实际 ' + result.code + '）')
  assert.equal(typeof result.message, 'string', label + ': message 必须为字符串')
  return result
}

test('净化：去 undefined 属性、object/array 字段的 null 改省略键、JSON 往返无损', () => {
  const schema = {
    type: 'object',
    properties: {
      ok: { type: 'boolean' },
      contract: { type: 'object' },
      list: { type: 'array', items: { type: 'string' } },
      note: { type: 'string' },
      child: { type: 'object', properties: { arr: { type: 'array' }, value: { type: 'string' } } },
    },
    required: ['ok'],
  }
  const dirty = {
    ok: true,
    contract: null,
    list: null,
    note: undefined,
    child: { arr: null, value: 'x', drop: undefined },
    extra: undefined,
  }
  const clean = sanitizeToolOutput(dirty, schema)
  assert.deepEqual(clean, { ok: true, child: { value: 'x' } })
  noUndefined(clean, 'clean')
  assert.deepEqual(validateToolOutput(schema, clean), [])
  // 未净化（保留 null）必须被校验器拒绝：证明校验器有鉴别力
  const rawViolations = validateToolOutput(schema, { ok: true, contract: null, list: null })
  assert.ok(rawViolations.some(item => item.includes('contract')))
  assert.ok(rawViolations.some(item => item.includes('list')))
  // 显式 undefined 属性必须被校验器拒绝（DSH snapshot 规则）
  assert.ok(validateToolOutput({ type: 'object', properties: { a: { type: 'string' } } }, { a: undefined }).length > 0)
  // oneOf / enum / required / additionalProperties / items
  assert.deepEqual(validateToolOutput({ oneOf: [{ type: 'string' }, { type: 'number' }] }, 'x'), [])
  assert.ok(validateToolOutput({ type: 'string', enum: ['a', 'b'] }, 'c').length > 0)
  assert.ok(validateToolOutput({ type: 'object', properties: { a: { type: 'string' } }, required: ['a'] }, {}).length > 0)
  assert.ok(validateToolOutput({ type: 'object', properties: {}, additionalProperties: false }, { b: 1 }).length > 0)
  assert.ok(validateToolOutput({ type: 'array', items: { type: 'number' } }, [1, 'x']).length > 0)
  assert.throws(() => assertOutputMatchesSchema({ type: 'object' }, null), /does not match schema/)
})

test('全部工具：host=independent、output.schema 为声明 object、描述 ≤450 字', () => {
  for (const tool of tools) {
    assert.equal(tool.host, 'independent', tool.name)
    assert.equal(tool.output.schema.type, 'object', tool.name)
    assert.ok(tool.description.length <= 450, tool.name + ' 描述过长：' + tool.description.length)
    assert.equal(typeof tool.output.render, 'function', tool.name)
  }
  const names = tools.map(tool => tool.name).sort()
  assert.deepEqual(names, ['ppts_check', 'ppts_contract', 'ppts_job', 'ppts_qc', 'ppts_render', 'ppts_speaker_notes', 'ppts_task', 'ppts_templates'])
})


test('全部工具 parameters/output.schema 处于 DSH 受支持子集（单一 type/合法关键字/required 已声明/enum 标量）', () => {
  const ALLOWED = new Set(['type', 'properties', 'required', 'additionalProperties', 'items', 'enum', 'const', 'oneOf', 'description', 'title', 'default', 'examples'])
  const TYPES = new Set(['object', 'array', 'string', 'number', 'integer', 'boolean', 'null', 'json'])
  const violations = []
  const walk = (node, path) => {
    if (node === null || typeof node !== 'object' || Array.isArray(node)) { violations.push(path + ' 必须是 schema 对象'); return }
    for (const key of Object.keys(node)) {
      if (!ALLOWED.has(key)) violations.push(path + '.' + key + ' 不是 DSH 子集关键字')
    }
    if (Array.isArray(node.type)) violations.push(path + '.type 不得为数组')
    else if (node.type !== undefined && !TYPES.has(node.type)) violations.push(path + '.type 非法：' + node.type)
    if (node.oneOf !== undefined) {
      if (!Array.isArray(node.oneOf) || node.oneOf.length < 2) violations.push(path + '.oneOf 至少两个分支')
      for (const sibling of ['type', 'properties', 'required', 'items', 'enum', 'const', 'additionalProperties']) {
        if (node[sibling] !== undefined) violations.push(path + '.oneOf 不得与 ' + sibling + ' 并列')
      }
      node.oneOf.forEach((branch, index) => walk(branch, path + '.oneOf[' + index + ']'))
    }
    if (node.properties !== undefined) {
      if (node.type !== 'object') violations.push(path + '.properties 只能用于 object')
      for (const [key, child] of Object.entries(node.properties)) walk(child, path + '.properties.' + key)
    }
    if (node.required !== undefined) {
      if (!Array.isArray(node.required) || !node.required.every(item => typeof item === 'string')) violations.push(path + '.required 必须是字符串数组')
      else for (const key of node.required) {
        if (node.properties === undefined || !Object.prototype.hasOwnProperty.call(node.properties, key)) {
          violations.push(path + '.required 含未声明属性 ' + key)
        }
      }
    }
    if (node.additionalProperties !== undefined && typeof node.additionalProperties !== 'boolean') {
      violations.push(path + '.additionalProperties 必须是布尔')
    }
    if (node.items !== undefined) {
      if (node.type !== 'array') violations.push(path + '.items 只能用于 array')
      walk(node.items, path + '.items')
    }
    if (node.enum !== undefined) {
      if (!Array.isArray(node.enum) || node.enum.length === 0) violations.push(path + '.enum 必须非空')
      else if (node.type === 'object' || node.type === 'array') violations.push(path + '.enum 不能用于 object/array')
      else if (node.type !== undefined) {
        const scalarOk = node.enum.every(item => (node.type === 'string' && typeof item === 'string') || (node.type === 'boolean' && typeof item === 'boolean') || ((node.type === 'number' || node.type === 'integer') && typeof item === 'number'))
        if (!scalarOk) violations.push(path + '.enum 元素类型必须与 type 一致')
      }
    }
    if (node.const !== undefined && node.enum !== undefined && !node.enum.includes(node.const)) {
      violations.push(path + '.const 必须属于 enum')
    }
  }
  for (const tool of tools) {
    walk(tool.parameters, tool.name + '.parameters')
    walk(tool.output.schema, tool.name + '.output.schema')
  }
  assert.deepEqual(violations, [], violations.slice(0, 10).join('; '))
})

/* ── ppts_check ── */
test('ppts_check：成功或环境缺失路径均输出合规', async () => {
  const result = await runOk(toolsMod.pptsCheckTool, {}, 'ppts_check {}')
  assert.equal(typeof result.ok, 'boolean')
  if (result.ok === false) assert.ok(['python-missing', 'missing-dependency'].includes(result.code))
  // 失败信封 fixture（缺依赖）同样满足 schema
  const fixture = sanitizeToolOutput({ ok: false, code: 'missing-dependency', message: '编译桥缺失', report: '', junk: undefined }, toolsMod.pptsCheckTool.output.schema)
  assertOutputMatchesSchema(toolsMod.pptsCheckTool.output.schema, fixture)
})

/* ── ppts_render ── */
test('ppts_render：成功（注入渲染器）与失败路径', async () => {
  const ws = mkdtempSync(join(HOME, 'ws-render-'))
  const deck = join(ws, 'deck.pptx')
  writeFileSync(deck, 'fake-pptx')
  const rendered = await toolsMod.runRender({ pptxPath: deck }, {
    renderDeck: async (input) => ({
      ok: true, outDir: input.outDir, pdfPath: join(input.outDir, 'deck.pdf'),
      pngPaths: [join(input.outDir, 'deck-1.png'), join(input.outDir, 'deck-2.png')], log: 'ok log',
    }),
  })
  noUndefined(rendered, 'runRender success')
  assertOutputMatchesSchema(toolsMod.pptsRenderTool.output.schema, sanitizeToolOutput(rendered, toolsMod.pptsRenderTool.output.schema))
  assert.equal(rendered.ok, true)
  assert.equal(rendered.pageCount, 2)
  assert.equal(rendered.pngPaths.length, 2)
  assert.ok(rendered.outDir.endsWith('render_review'))
  assert.ok(rendered.pdfPath.endsWith('deck.pdf'))

  const failedRender = await toolsMod.runRender({ pptxPath: deck }, { renderDeck: async () => ({ ok: false, error: '渲染失败：soffice 崩溃' }) })
  assert.equal(failedRender.ok, false)
  assertOutputMatchesSchema(toolsMod.pptsRenderTool.output.schema, sanitizeToolOutput(failedRender, toolsMod.pptsRenderTool.output.schema))

  await runFail(toolsMod.pptsRenderTool, {}, 'bad-args', 'ppts_render 缺 pptxPath')
  await runFail(toolsMod.pptsRenderTool, { pptxPath: join(ws, 'nope.pptx') }, 'not-found', 'ppts_render 文件不存在')
  await runFail(toolsMod.pptsRenderTool, { pptxPath: deck, outDir: join(ws, 'no-such-dir') }, 'bad-args', 'ppts_render outDir 不存在')
  const notDir = join(ws, 'file-not-dir.txt')
  writeFileSync(notDir, 'x')
  await runFail(toolsMod.pptsRenderTool, { pptxPath: deck, outDir: notDir }, 'bad-args', 'ppts_render outDir 不是目录')
})

/* ── ppts_templates ── */
test('ppts_templates：list/detail/history/recommend 成功与失败路径', async () => {
  const list = await runOk(toolsMod.pptsTemplatesTool, {}, 'templates list')
  assert.equal(list.ok, true)
  assert.ok(list.templates.every(item => item.source === 'user'))
  assert.ok(list.builtinTemplates.length >= 4)
  assert.ok(list.builtinTemplates.every(item => item.thumbSvg === undefined && item.pack === undefined))
  const detail = await runOk(toolsMod.pptsTemplatesTool, { action: 'detail', id: 'tpltest' }, 'templates detail user')
  assert.equal(detail.template.source, 'user')
  assert.equal(detail.template.contract.status, 'parsed')
  const detailBuiltin = await runOk(toolsMod.pptsTemplatesTool, { action: 'detail', id: 'builtin-minimal' }, 'templates detail builtin')
  assert.ok(detailBuiltin.template.pack !== undefined)
  const history = await runOk(toolsMod.pptsTemplatesTool, { action: 'history' }, 'templates history')
  assert.equal(history.ok, true)
  const rec = await runOk(toolsMod.pptsTemplatesTool, { action: 'recommend', scenario: '季度汇报', industry: '制造', audience: '高管', tone: '克制' }, 'templates recommend')
  assert.equal(rec.ok, true)
  assert.ok(rec.recommendations.length > 0 && rec.recommendations[0].reasons.length > 0)
  const empty = await runOk(toolsMod.pptsTemplatesTool, { action: 'recommend' }, 'templates recommend empty')
  assert.equal(empty.ok, true)
  assert.ok(empty.gaps.length >= 1)

  await runFail(toolsMod.pptsTemplatesTool, { action: 'detail' }, 'bad-args', 'templates detail 缺 id')
  await runFail(toolsMod.pptsTemplatesTool, { action: 'detail', id: '不存在-tpl' }, 'not-found', 'templates detail 不存在')
  await runFail(toolsMod.pptsTemplatesTool, { action: 'histroy' }, 'bad-args', 'templates 未知 action（不静默降级 list）')
  await runFail(toolsMod.pptsTemplatesTool, { action: 'recommend', scenario: 42 }, 'bad-args', 'templates recommend scenario 非字符串')
  await runFail(toolsMod.pptsTemplatesTool, { action: 'recommend', dark: 'yes' }, 'bad-args', 'templates recommend dark 非布尔')
  await runFail(toolsMod.pptsTemplatesTool, { action: 'recommend', limit: 'x' }, 'bad-args', 'templates recommend limit 非数字')
})

/* ── ppts_contract ── */
test('ppts_contract：status 未物化不返回 null/undefined；get/ensure 成功与失败路径', async () => {
  const statusNone = await runOk(toolsMod.pptsContractTool, { action: 'status', id: 'tplnone' }, 'contract status 未物化')
  assert.equal(statusNone.ok, true)
  assert.equal(statusNone.contractStatus, 'none')
  assert.equal(Object.prototype.hasOwnProperty.call(statusNone, 'contract'), false, '未物化时不得返回 contract 键')
  assert.equal(Object.prototype.hasOwnProperty.call(statusNone, 'contractPath'), false, '未物化时不得返回 contractPath 键')

  const statusParsed = await runOk(toolsMod.pptsContractTool, { action: 'status', id: 'tpltest' }, 'contract status 已物化')
  assert.equal(statusParsed.contractStatus, 'parsed')
  assert.equal(statusParsed.contract.levels[0].role, 'title')
  assert.equal(statusParsed.mode, 'enforce')

  const get = await runOk(toolsMod.pptsContractTool, { action: 'get', id: '模板-tpltest' }, 'contract get by name')
  assert.equal(get.ok, true)
  assert.equal(get.levels[0].sizePt, 18)
  assert.ok(get.observed.fonts.includes('微软雅黑'))

  const ensure = await runOk(toolsMod.pptsContractTool, { action: 'ensure', id: 'tpltest' }, 'contract ensure 复用缓存')
  assert.equal(ensure.ok, true)
  assert.equal(ensure.contract.status, 'parsed')

  await runFail(toolsMod.pptsContractTool, { action: 'get', id: 'nope' }, 'not-found', 'contract 模板不存在')
  await runFail(toolsMod.pptsContractTool, { action: 'get' }, 'bad-args', 'contract 缺 id')
  await runFail(toolsMod.pptsContractTool, { action: 'bogus', id: 'tpltest' }, 'bad-args', 'contract 未知 action')

  const blockedMissing = await runOk(toolsMod.pptsContractTool, { action: 'status', id: 'tplmissing' }, 'contract missing status')
  assert.equal(blockedMissing.ok, true)
  assert.equal(blockedMissing.contractStatus, 'missing')
  const notReady = await runFail(toolsMod.pptsContractTool, { action: 'get', id: 'tplmissing' }, 'state-conflict', 'contract missing get → state-conflict')
  assert.equal(notReady.contractStatus, 'missing')
  assert.equal(typeof notReady.error, 'string')
})

/* ── ppts_task ── */
test('ppts_task：逐 action 成功与失败路径（含 stageKey enum/pages 校验）', async () => {
  const workspace = join(HOME, 'ws-task')
  mkdirSync(workspace, { recursive: true })
  const task = tasksMod.createTask({
    title: '桥接测试', brief: { topic: 't', format: 'pptx' }, workspace: { id: 'w', name: 'w', path: workspace },
  })
  const id = task.id

  const staged = await runOk(toolsMod.pptsTaskTool, { action: 'stage', taskId: id, stageKey: 'analyzing', stageIndex: 1, stageTotal: 4, detail: '读素材' }, 'task stage')
  assert.equal(staged.ok, true)
  assert.equal(tasksMod.loadTask(id).status, 'analyzing')
  await runFail(toolsMod.pptsTaskTool, { action: 'stage', taskId: id, stageKey: 'buiding' }, 'bad-args', 'task stage 未知 stageKey')
  await runFail(toolsMod.pptsTaskTool, { action: 'stage', taskId: id, stageKey: 'building', stageIndex: 0 }, 'bad-args', 'task stage stageIndex<1')
  await runFail(toolsMod.pptsTaskTool, { action: 'stage', taskId: id, stageKey: 'building', stageTotal: 1.5 }, 'bad-args', 'task stage stageTotal 非整数')

  const outlined = await runOk(toolsMod.pptsTaskTool, { action: 'outline', taskId: id, pages: [{ title: '结论' }, { title: '指标' }] }, 'task outline')
  assert.equal(outlined.status, 'waiting-outline')
  assert.equal(outlined.pageCount, 2)
  await runFail(toolsMod.pptsTaskTool, { action: 'outline', taskId: id, pages: 'not-an-array' }, 'bad-args', 'task outline pages 非数组')
  await runFail(toolsMod.pptsTaskTool, { action: 'outline', taskId: id, pages: [] }, 'bad-args', 'task outline pages 空数组')
  assert.equal(tasksMod.loadTask(id).outlineVersion, outlined.outlineVersion, '非法 pages 不得落盘脏状态')

  const artifact = await runOk(toolsMod.pptsTaskTool, { action: 'artifact', taskId: id, artifactType: 'pptx', artifactPath: join(workspace, 'deck.pptx') }, 'task artifact')
  assert.equal(artifact.ok, true)
  await runFail(toolsMod.pptsTaskTool, { action: 'artifact', taskId: id, artifactType: 'exe', artifactPath: '/x' }, 'bad-args', 'task artifact 非法类型')
  await runFail(toolsMod.pptsTaskTool, { action: 'artifact', taskId: id, artifactType: 'pptx' }, 'bad-args', 'task artifact 缺 path')

  await tasksMod.writeMaterial(id, '数据.txt', (async function* () { yield Buffer.from('hello') })(), 1024 * 1024)
  const material = tasksMod.loadTask(id).materials[0]
  const materialReady = await runOk(toolsMod.pptsTaskTool, { action: 'material', taskId: id, materialId: material.id, materialStatus: 'ready' }, 'task material ready')
  assert.equal(materialReady.materialStatus, 'ready')
  const materialError = await runOk(toolsMod.pptsTaskTool, { action: 'material', taskId: id, materialId: material.id, materialStatus: 'error', detail: '编码不支持' }, 'task material error')
  assert.equal(materialError.materialStatus, 'error')
  await runFail(toolsMod.pptsTaskTool, { action: 'material', taskId: id, materialId: material.id, materialStatus: 'bogus' }, 'bad-args', 'task material 非法 status')
  await runFail(toolsMod.pptsTaskTool, { action: 'material', taskId: id, materialId: 'm000000000', materialStatus: 'ready' }, 'not-found', 'task material 未知素材')
  await runFail(toolsMod.pptsTaskTool, { action: 'material', taskId: id }, 'bad-args', 'task material 缺 materialId')

  const needs = await runOk(toolsMod.pptsTaskTool, { action: 'needs-input', taskId: id, question: '口径？' }, 'task needs-input')
  assert.equal(needs.status, 'needs-input')
  await runFail(toolsMod.pptsTaskTool, { action: 'needs-input', taskId: id }, 'bad-args', 'task needs-input 缺 question')

  const failed = await runOk(toolsMod.pptsTaskTool, { action: 'fail', taskId: id, reason: '渲染失败' }, 'task fail')
  assert.equal(failed.status, 'failed')
  await runFail(toolsMod.pptsTaskTool, { action: 'fail', taskId: id }, 'bad-args', 'task fail 缺 reason')

  const done = await runOk(toolsMod.pptsTaskTool, { action: 'done', taskId: id }, 'task done 非模板')
  assert.equal(done.ok, true)
  assert.equal(done.status, 'completed')
  await runFail(toolsMod.pptsTaskTool, { action: 'done', taskId: 'nope-done-0' }, 'not-found', 'task done 未知任务')

  // 模板任务 done：契约可用但无产物 → no-artifact（模板门失败码仍进 schema 枚举）
  const templateTask = tasksMod.createTask({
    title: '模板门', brief: { topic: 't', format: 'pptx', templateId: 'tpltest', templateSource: 'user' },
    workspace: { id: 'w', name: 'w', path: workspace },
  })
  const gateFail = await runFail(toolsMod.pptsTaskTool, { action: 'done', taskId: templateTask.id }, 'no-artifact', 'task done 模板无产物')
  assert.deepEqual(gateFail.blockers, [])
  assert.deepEqual(gateFail.reports, [])
  assert.equal(tasksMod.loadTask(templateTask.id).status !== 'completed', true)

  const got = await runOk(toolsMod.pptsTaskTool, { action: 'get', taskId: id }, 'task get')
  assert.equal(got.status, 'completed')
  await runFail(toolsMod.pptsTaskTool, { action: 'get', taskId: 'nope-000000' }, 'not-found', 'task get 未知任务')
  await runFail(toolsMod.pptsTaskTool, { action: 'nope', taskId: id }, 'bad-args', 'task 未知 action')
  await runFail(toolsMod.pptsTaskTool, { action: 'get' }, 'bad-args', 'task 缺 taskId')
})

/* ── ppts_job ── */
test('ppts_job：逐 action 成功与失败路径', async () => {
  const ws = join(HOME, 'ws-job')
  mkdirSync(ws, { recursive: true })
  const deck = join(ws, 'deck.pptx')
  writeFileSync(deck, 'x')
  const job = jobsMod.createJob({ title: 'T', brief: { topic: 't', format: 'pptx' }, workspace: { id: 'w', name: 'w', path: ws } })
  const wo = jobsMod.createWorkOrder(job.id, { role: 'builder', stage: 'build', title: '生成', prompt: 'p' })

  const got = await runOk(toolsMod.pptsJobTool, { action: 'get', jobId: job.id }, 'job get')
  assert.equal(got.job.id, job.id)
  await runFail(toolsMod.pptsJobTool, { action: 'get', jobId: 'job-deadbeef' }, 'not-found', 'job get 不存在')
  await runFail(toolsMod.pptsJobTool, { action: 'get' }, 'bad-args', 'job 缺 jobId')
  await runFail(toolsMod.pptsJobTool, { action: 'bogus', jobId: job.id }, 'bad-args', 'job 未知 action')

  const claimed = await runOk(toolsMod.pptsJobTool, { action: 'claim', jobId: job.id, workOrderId: wo.id }, 'job claim')
  assert.equal(claimed.job.workorders[0].status, 'running')
  await runFail(toolsMod.pptsJobTool, { action: 'claim', jobId: job.id }, 'bad-args', 'job claim 缺 workOrderId')
  await runFail(toolsMod.pptsJobTool, { action: 'claim', jobId: job.id, workOrderId: 'wo-nope' }, 'not-found', 'job claim 工单不存在')
  const completed = await runOk(toolsMod.pptsJobTool, { action: 'complete', jobId: job.id, workOrderId: wo.id, summary: 'ok' }, 'job complete')
  assert.equal(completed.job.workorders[0].status, 'done')

  const failed = await runOk(toolsMod.pptsJobTool, { action: 'fail', jobId: job.id, workOrderId: wo.id, reason: 'nope' }, 'job fail')
  assert.equal(failed.ok, true)
  await runFail(toolsMod.pptsJobTool, { action: 'fail', jobId: job.id, workOrderId: wo.id }, 'bad-args', 'job fail 缺 reason')

  const artifact = await runOk(toolsMod.pptsJobTool, { action: 'artifact', jobId: job.id, kind: 'pptx', path: deck }, 'job artifact')
  assert.equal(artifact.job.artifacts.length, 1)
  await runFail(toolsMod.pptsJobTool, { action: 'artifact', jobId: job.id, kind: 'exe', path: deck }, 'bad-args', 'job artifact 非法 kind')
  await runFail(toolsMod.pptsJobTool, { action: 'artifact', jobId: job.id, kind: 'pptx' }, 'bad-args', 'job artifact 缺 path')

  jobsMod.approveGate(job.id, 'G0')
  const planned = await runOk(toolsMod.pptsJobTool, {
    action: 'plan', jobId: job.id, visualDirection: '冷静编辑风',
    pages: [{ title: '封面', purpose: '定调', bullets: ['一句话'] }, { title: '结论', pageType: 'kpi' }],
  }, 'job plan')
  assert.equal(planned.job.plan.outline.length, 2)
  await runFail(toolsMod.pptsJobTool, { action: 'plan', jobId: job.id, visualDirection: 'x', pages: 'bad' }, 'bad-args', 'job plan pages 非数组')
  await runFail(toolsMod.pptsJobTool, { action: 'plan', jobId: job.id, pages: [] }, 'bad-args', 'job plan 缺 visualDirection')
})

/* ── ppts_qc ── */
test('ppts_qc：入参校验 + 注入 runner 的成功/阻断/错误路径', async () => {
  const ws = mkdtempSync(join(HOME, 'ws-qc-'))
  const deck = join(ws, 'deck.pptx')
  writeFileSync(deck, 'fake-pptx')
  const contractFile = join(ws, 'contract.json')
  writeFileSync(contractFile, JSON.stringify({ schemaVersion: 1, templateId: 'tpltest', status: 'parsed', levels: [], constraints: [], observed: { fonts: [], sizesPt: [] } }))
  const specFile = join(ws, 'spec.json')
  writeFileSync(specFile, JSON.stringify({ levelRules: [{ level: '标题', font: '微软雅黑', sizePt: 18 }] }))
  const badJson = join(ws, 'bad.json')
  writeFileSync(badJson, '{oops')
  const notContract = join(ws, 'not-contract.json')
  writeFileSync(notContract, JSON.stringify({ hello: 1 }))

  await runFail(pptsQcTool, {}, 'bad-args', 'qc 缺 pptxPath')
  await runFail(pptsQcTool, { pptxPath: join(ws, 'nope.pptx') }, 'not-found', 'qc 文件不存在')
  await runFail(pptsQcTool, { pptxPath: contractFile }, 'bad-args', 'qc 非 pptx')
  await runFail(pptsQcTool, { pptxPath: deck, contractPath: join(ws, 'nope.json') }, 'not-found', 'qc contractPath 不存在')
  await runFail(pptsQcTool, { pptxPath: deck, contractPath: badJson }, 'bad-args', 'qc contractPath 坏 JSON')
  await runFail(pptsQcTool, { pptxPath: deck, contractPath: notContract }, 'bad-args', 'qc contractPath 非契约')
  await runFail(pptsQcTool, { pptxPath: deck, specPath: join(ws, 'nope.json') }, 'not-found', 'qc specPath 不存在')
  await runFail(pptsQcTool, { pptxPath: deck, specPath: badJson }, 'bad-args', 'qc specPath 坏 JSON')
  await runFail(pptsQcTool, { pptxPath: deck, minSizePt: 0 }, 'bad-args', 'qc minSizePt<=0')
  await runFail(pptsQcTool, { pptxPath: deck, maxColors: 0 }, 'bad-args', 'qc maxColors<1')
  await runFail(pptsQcTool, { pptxPath: deck, font: '' }, 'bad-args', 'qc font 空串')

  const seen = []
  const okRunner = async (input) => {
    seen.push(input)
    return {
      ok: true,
      checks: [
        { id: 'structure', status: 'PASS', reportPath: join(input.qcDir, 'structure.json'), blockers: [] },
        { id: 'typography', status: 'PASS', reportPath: join(input.qcDir, 'typography.json'), blockers: [] },
        { id: 'conformance', status: 'PASS', reportPath: join(input.qcDir, 'conformance.json'), blockers: [] },
      ],
      blockers: [], reports: [join(input.qcDir, 'structure.json')], slideCount: 3,
    }
  }
  const pass = await runQcTool({ pptxPath: deck, contractPath: contractFile, specPath: specFile, minSizePt: 10, font: '微软雅黑, Arial', maxColors: 4 }, { runQc: okRunner })
  assert.equal(pass.ok, true)
  assert.equal(pass.checks.length, 3)
  assert.equal(pass.slideCount, 3)
  assert.equal(seen[0].contract.status, 'parsed')
  assert.equal(seen[0].specPath, specFile)
  assert.equal(seen[0].minSizePt, 10)
  assert.deepEqual(seen[0].fonts, ['微软雅黑', 'Arial'])
  assert.equal(seen[0].maxColors, 4)
  assert.equal(seen[0].qcDir, join(ws, 'qc_review'))
  noUndefined(pass, 'qc pass')
  assertOutputMatchesSchema(pptsQcTool.output.schema, sanitizeToolOutput(pass, pptsQcTool.output.schema))

  const blockedRunner = async (input) => ({
    ok: false,
    checks: [{ id: 'conformance', status: 'FAIL', reportPath: join(input.qcDir, 'conformance.json'), blockers: [{ check: 'conformance', detail: 'sp:title size 28 != 18' }] }],
    blockers: [{ check: 'conformance', detail: 'sp:title size 28 != 18' }],
    reports: [join(input.qcDir, 'conformance.json')],
  })
  const blocked = await runQcTool({ pptxPath: deck }, { runQc: blockedRunner })
  assert.equal(blocked.ok, false)
  assert.equal(blocked.code, 'qc-blocked')
  assert.equal(blocked.checks[0].blockers.length, 1)
  assert.equal(blocked.blockers.length, 1)
  assertOutputMatchesSchema(pptsQcTool.output.schema, sanitizeToolOutput(blocked, pptsQcTool.output.schema))

  const pythonRunner = async () => ({ ok: false, checks: [], blockers: [], reports: [], error: '未找到可导入 python-pptx 的 Python 3（已尝试 PATH 候选与插件 venv 回落）' })
  const noPython = await runQcTool({ pptxPath: deck }, { runQc: pythonRunner })
  assert.equal(noPython.ok, false)
  assert.equal(noPython.code, 'python-missing')
  assertOutputMatchesSchema(pptsQcTool.output.schema, sanitizeToolOutput(noPython, pptsQcTool.output.schema))

  const ioRunner = async () => ({ ok: false, checks: [], blockers: [], reports: [], error: '脚本崩溃' })
  const ioErr = await runQcTool({ pptxPath: deck }, { runQc: ioRunner })
  assert.equal(ioErr.code, 'io-error')
  assertOutputMatchesSchema(pptsQcTool.output.schema, sanitizeToolOutput(ioErr, pptsQcTool.output.schema))
})

/* ── ppts_speaker_notes ── */
test('ppts_speaker_notes：入参校验 + 注入解释器的成功/失败路径', async () => {
  const ws = mkdtempSync(join(HOME, 'ws-notes-'))
  const deck = join(ws, 'deck.pptx')
  writeFileSync(deck, 'fake-pptx')
  const notesFile = join(ws, 'notes.json')
  writeFileSync(notesFile, JSON.stringify({ '1': '开场只讲结论' }))
  const badNotes = join(ws, 'bad-notes.json')
  writeFileSync(badNotes, '{oops')
  const emptyNotes = join(ws, 'empty-notes.json')
  writeFileSync(emptyNotes, '{}')
  const txtFile = join(ws, 'notes.txt')
  writeFileSync(txtFile, 'x')

  await runFail(pptsSpeakerNotesTool, {}, 'bad-args', 'notes 缺 pptxPath')
  await runFail(pptsSpeakerNotesTool, { pptxPath: join(ws, 'nope.pptx'), notes: [{ page: 1, text: 'x' }] }, 'not-found', 'notes 文件不存在')
  await runFail(pptsSpeakerNotesTool, { pptxPath: txtFile, notes: [{ page: 1, text: 'x' }] }, 'bad-args', 'notes 非 pptx')
  await runFail(pptsSpeakerNotesTool, { pptxPath: deck }, 'bad-args', 'notes 缺 notes/notesPath')
  await runFail(pptsSpeakerNotesTool, { pptxPath: deck, notes: [{ page: 1, text: 'x' }], notesPath: notesFile }, 'bad-args', 'notes 与 notesPath 同给')
  await runFail(pptsSpeakerNotesTool, { pptxPath: deck, notes: [] }, 'bad-args', 'notes 空数组')
  await runFail(pptsSpeakerNotesTool, { pptxPath: deck, notes: [{ page: 0, text: 'x' }] }, 'bad-args', 'notes page<1')
  await runFail(pptsSpeakerNotesTool, { pptxPath: deck, notes: [{ page: 1.5, text: 'x' }] }, 'bad-args', 'notes page 非整数')
  await runFail(pptsSpeakerNotesTool, { pptxPath: deck, notes: [{ page: 1, text: 'x' }, { page: 1, text: 'y' }] }, 'bad-args', 'notes 页码重复')
  await runFail(pptsSpeakerNotesTool, { pptxPath: deck, notes: [{ page: 1, text: '  ' }] }, 'bad-args', 'notes text 为空')
  await runFail(pptsSpeakerNotesTool, { pptxPath: deck, notes: [{ page: 1, text: 'x' }], inPlace: 'yes' }, 'bad-args', 'notes inPlace 非布尔')
  await runFail(pptsSpeakerNotesTool, { pptxPath: deck, notesPath: join(ws, 'nope.json') }, 'not-found', 'notesPath 不存在')
  await runFail(pptsSpeakerNotesTool, { pptxPath: deck, notesPath: badNotes }, 'bad-args', 'notesPath 坏 JSON')
  await runFail(pptsSpeakerNotesTool, { pptxPath: deck, notesPath: emptyNotes }, 'bad-args', 'notesPath 空对象')
  await runFail(pptsSpeakerNotesTool, { pptxPath: deck, notesPath: txtFile }, 'bad-args', 'notesPath 非 json')

  // 成功：inPlace=true（产物即原 deck，存在）；脚本参数含 --notes 与 --in-place
  const calls = []
  const stubPython = { cmd: 'python', args: [] }
  const okInPlace = await runSpeakerNotes({ pptxPath: deck, notes: [{ page: 1, text: '开场' }, { page: 3, text: '收尾' }], inPlace: true }, {
    findPptx: async () => stubPython,
    runPython: async (_py, args) => {
      calls.push(args)
      const idx = args.indexOf('--notes')
      const payload = JSON.parse(readFileSync(args[idx + 1], 'utf8'))
      assert.deepEqual(payload, { '1': '开场', '3': '收尾' })
      return { ok: true, stdout: '[notes] 已写入 2 页备注（共 5 页）：' + deck + '\n[notes] 写入后结构校验：PASS', stderr: '' }
    },
  })
  assert.equal(okInPlace.ok, true)
  assert.equal(okInPlace.outputPath, deck)
  assert.equal(okInPlace.pagesWritten, 2)
  assert.equal(okInPlace.totalPages, 5)
  assert.equal(okInPlace.validated, true)
  assert.ok(calls[0].includes('--in-place'))
  assert.equal(calls[0].includes('--out'), false)
  noUndefined(okInPlace, 'notes inPlace')
  assertOutputMatchesSchema(pptsSpeakerNotesTool.output.schema, sanitizeToolOutput(okInPlace, pptsSpeakerNotesTool.output.schema))

  // 成功：默认另存 <deck>.notes.pptx（脚本产出该文件）
  const outExpected = join(ws, 'deck.notes.pptx')
  const okCopy = await runSpeakerNotes({ pptxPath: deck, notesPath: notesFile }, {
    findPptx: async () => stubPython,
    runPython: async (_py, args) => {
      const idx = args.indexOf('--notes')
      assert.equal(args[idx + 1], notesFile)
      writeFileSync(outExpected, 'written-notes-pptx')
      return { ok: true, stdout: '[notes] 已写入 1 页备注（共 5 页）：' + outExpected + '\n[notes] 写入后结构校验：PASS', stderr: '' }
    },
  })
  assert.equal(okCopy.ok, true)
  assert.equal(okCopy.outputPath, outExpected)
  assert.equal(okCopy.pagesWritten, 1)
  assertOutputMatchesSchema(pptsSpeakerNotesTool.output.schema, sanitizeToolOutput(okCopy, pptsSpeakerNotesTool.output.schema))

  // 失败分类
  const runFailStub = async (runner, findPptx = async () => stubPython) => runSpeakerNotes({ pptxPath: deck, notes: [{ page: 1, text: 'x' }], inPlace: true }, { findPptx, runPython: runner })
  const noPy = await runFailStub(null, async () => null)
  assert.equal(noPy.ok, false)
  assert.equal(noPy.code, 'python-missing')
  assertOutputMatchesSchema(pptsSpeakerNotesTool.output.schema, sanitizeToolOutput(noPy, pptsSpeakerNotesTool.output.schema))

  const outOfRange = await runFailStub(async () => ({ ok: false, stdout: '', stderr: '[notes] ERROR: 页码越界（deck 共 2 页）：[5]' }))
  assert.equal(outOfRange.code, 'bad-args')
  const noModule = await runFailStub(async () => ({ ok: false, stdout: '', stderr: '缺 python-pptx（pptx-designer 环境自带）' }))
  assert.equal(noModule.code, 'missing-dependency')
  const invalid = await runFailStub(async () => ({ ok: false, stdout: '', stderr: '[notes] ERROR: 写入备注后结构校验未通过——产物不要交付' }))
  assert.equal(invalid.code, 'qc-blocked')
  assert.equal(invalid.outputPath, deck, '校验失败时已写出的产物路径应回传')
  const io = await runFailStub(async () => ({ ok: false, stdout: '', stderr: 'boom' }))
  assert.equal(io.code, 'io-error')
  for (const [label, value] of [['bad-args', outOfRange], ['missing-dependency', noModule], ['qc-blocked', invalid], ['io-error', io]]) {
    assertOutputMatchesSchema(pptsSpeakerNotesTool.output.schema, sanitizeToolOutput(value, pptsSpeakerNotesTool.output.schema))
  }
})

process.on('exit', () => rmSync(HOME, { recursive: true, force: true }))
