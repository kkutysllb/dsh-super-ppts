import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const HOME = mkdtempSync(join(tmpdir(), 'ppts-user-pack-'))
process.env.DSH_HOME = HOME
delete process.env.QILIN_HOME

const up = await import('../lib/userpacks.js')
const routes = await import('../lib/routes.js')
const jobs = await import('../lib/jobs.js')
const jobQc = await import('../lib/job-qc.js')
const tpl = await import('../lib/templates.js')
const toolsMod = await import('../lib/tools.js')

/* ── 测试夹具：手写一个完整的用户包目录 ── */

function makePack(id, opts = {}) {
  const dir = join(up.USER_PACKS_ROOT, id)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'base.pptx'), 'PK-fake')
  writeFileSync(join(dir, 'context.json'), JSON.stringify({
    dark_mode: opts.dark === true,
    content_slots: [
      { page_role: 'cover', name: 'title', max_chars: 30, required: true },
      { page_role: 'cover', name: 'kicker', max_chars: 20, optional: true },
    ],
    layout_variant: { header: { slots: { title: { max_chars: 28 }, kicker: { optional: true } } } },
  }))
  writeFileSync(join(dir, 'meta.json'), JSON.stringify({
    id,
    name: opts.name ?? '我的包',
    description: '描述',
    scenario: '场景',
    tags: ['标签A'],
    accent: '#112233',
    dark_mode: opts.dark === true,
    kind: opts.kind ?? 'converted',
    copiedFrom: opts.copiedFrom ?? null,
    framework_roles: ['cover', 'closing'],
    layouts: opts.layouts ?? ['kpi-row-3', 'my-layout'],
    layoutCount: (opts.layouts ?? ['kpi-row-3', 'my-layout']).length,
    createdAt: opts.createdAt ?? '2026-01-01T00:00:00Z',
  }))
  mkdirSync(join(dir, 'layouts'), { recursive: true })
  writeFileSync(join(dir, 'layouts', 'my-layout.json'), JSON.stringify({ family: 'cards', variant_id: 'my-v', title: '我的版式', goals: ['kpi', 'cards'] }))
  return dir
}

const okReview = { ok: true, review: { pack: { id: 'x' } } }
const okVerify = { ok: true, verify: { ok: true, status: 'PASS', fatal: [], warnings: [] } }

/** 注入式 CLI mock：记录调用参数并按序返回预设响应。 */
function cliMock(responses) {
  const calls = []
  const runCli = async (python, args) => {
    calls.push(args)
    const next = Array.isArray(responses) ? responses[calls.length - 1] : responses
    return typeof next === 'function' ? next(args) : next
  }
  return { calls, deps: { findEngine: async () => ({ cmd: 'python3', args: [] }), runCli } }
}

/* ── 列表与定位 ── */

test('listUserPacks returns [] before any pack exists', () => {
  assert.deepEqual(up.listUserPacks(), [])
})

test('listUserPacks projects meta.json summaries and skips invalid dirs', () => {
  makePack('my-pack')
  makePack('dark-pack', { dark: true, kind: 'copy', copiedFrom: 'builtin-exec-review', name: '深色副本', createdAt: '2025-01-01T00:00:00Z' })
  // 坏 id（大写/下划线）与不完整目录（缺 base.pptx）都不算包
  mkdirSync(join(up.USER_PACKS_ROOT, 'Bad_ID'), { recursive: true })
  mkdirSync(join(up.USER_PACKS_ROOT, 'half-pack'), { recursive: true })
  writeFileSync(join(up.USER_PACKS_ROOT, 'half-pack', 'meta.json'), '{}')
  const packs = up.listUserPacks()
  assert.equal(packs.length, 2)
  const mine = packs.find((item) => item.id === 'my-pack')
  assert.equal(mine.name, '我的包')
  assert.equal(mine.source, 'user')
  assert.equal(mine.darkMode, false)
  assert.equal(mine.kind, 'converted')
  assert.deepEqual(mine.frameworkRoles, ['cover', 'closing'])
  assert.deepEqual(mine.layouts, ['kpi-row-3', 'my-layout'])
  assert.equal(mine.layoutCount, 2)
  const dark = packs.find((item) => item.id === 'dark-pack')
  assert.equal(dark.darkMode, true)
  assert.equal(dark.kind, 'copy')
  assert.equal(dark.copiedFrom, 'builtin-exec-review')
  assert.ok(packs[0].id === 'dark-pack', 'sorted by createdAt')
})

test('findUserPackDirectory validates id and pack completeness', () => {
  assert.equal(up.findUserPackDirectory('my-pack'), join(up.USER_PACKS_ROOT, 'my-pack'))
  assert.equal(up.findUserPackDirectory('Bad_ID'), null)
  assert.equal(up.findUserPackDirectory('half-pack'), null)
  assert.equal(up.findUserPackDirectory('../escape'), null)
  assert.equal(up.findUserPackDirectory('missing-pack'), null)
})

/* ── pack 投影与缩略图路由 ── */

test('userPackPackInfo builds BuiltinPack shape from meta/context/layouts', () => {
  const pack = up.userPackPackInfo('my-pack')
  assert.ok(pack)
  assert.equal(pack.directory, join(up.USER_PACKS_ROOT, 'my-pack'))
  assert.equal(pack.layouts.length, 2)
  const mine = pack.layouts.find((item) => item.id === 'my-layout')
  assert.equal(mine.family, 'cards')
  assert.equal(mine.variantId, 'my-v')
  assert.equal(mine.title, '我的版式')
  assert.deepEqual(mine.goals, ['kpi', 'cards'])
  assert.equal(mine.thumb, '/super-ppts/user-packs/thumb/my-pack/my-layout.jpg')
  const core = pack.layouts.find((item) => item.id === 'kpi-row-3')
  assert.ok(core, 'core layout JSON falls back to the core layout library')
  assert.deepEqual(pack.frameworkRoles, ['cover', 'closing'])
  assert.equal(pack.frameworkSlots.cover.title.maxChars, 30)
  assert.equal(pack.frameworkSlots.cover.title.optional, undefined)
  assert.equal(pack.frameworkSlots.cover.kicker.optional, true)
  assert.equal(pack.headerSlots.title.maxChars, 28)
  assert.equal(pack.headerSlots.kicker.optional, true)
  assert.equal(pack.darkMode, false)
  assert.ok(pack.samplesPath.endsWith('samples.json'))
  assert.deepEqual(pack.narratives, {})
  assert.equal(up.userPackPackInfo('missing-pack'), null)
  assert.equal(up.userPackPackInfo('Bad_ID'), null)
})

test('resolveUserPackThumbPath whitelists id/file.jpg and rejects traversal', () => {
  const ok = up.resolveUserPackThumbPath('my-pack/framework-cover.jpg')
  assert.equal(ok, join(up.USER_PACKS_ROOT, 'my-pack', 'thumbs', 'framework-cover.jpg'))
  assert.equal(up.resolveUserPackThumbPath('../secrets/x.jpg'), null)
  assert.equal(up.resolveUserPackThumbPath('my-pack/../../escape.jpg'), null)
  assert.equal(up.resolveUserPackThumbPath('my-pack/UPPER.JPG'), null)
  assert.equal(up.resolvePackThumbPath ?? undefined, undefined)
  assert.equal(up.resolveUserPackThumbPath('my-pack/sub/x.jpg'), null)
  assert.equal(up.resolveUserPackThumbPath('my-pack'), null)
  assert.equal(up.resolveUserPackThumbPath('bad id/x.jpg'), null)
})

/* ── CLI 运行器 ── */

test('runUserPackCli parses the last JSON line and passes ok:false through as a coded error', async () => {
  const mock = cliMock([
    { ok: true, stdout: 'warning: noise\n{"ok":true,"review":{"pack":{"id":"x"}}}\n', stderr: '' },
    { ok: true, stdout: '{"ok":false,"error":"非法补丁","code":"bad-request"}\n', stderr: '' },
  ])
  const parsed = await up.runUserPackCli(['review', '--pack', '/tmp/x'], mock.deps)
  assert.deepEqual(parsed, okReview)
  assert.equal(mock.calls[0][0], 'review')
  await assert.rejects(
    () => up.runUserPackCli(['patch', '--pack', '/tmp/x', '--patch', '-'], mock.deps),
    (error) => error instanceof up.UserPackCliError && error.code === 'bad-request',
  )
})

test('runUserPackCli maps unknown codes to internal and unparseable output to internal error', async () => {
  const internal = cliMock({ ok: true, stdout: '{"ok":false,"error":"boom","code":"weird"}\n', stderr: '' })
  await assert.rejects(
    () => up.runUserPackCli(['review', '--pack', '/x'], internal.deps),
    (error) => error.code === 'internal',
  )
  const garbage = cliMock({ ok: true, stdout: 'traceback boom', stderr: '' })
  await assert.rejects(
    () => up.runUserPackCli(['review', '--pack', '/x'], garbage.deps),
    (error) => error.code === 'internal',
  )
  const noEngine = { deps: { findEngine: async () => null } }
  await assert.rejects(
    () => up.runUserPackCli(['review', '--pack', '/x'], noEngine.deps),
    (error) => error.code === 'environment',
  )
})

/* ── copy / convert ── */

test('copyBuiltinToUserPack derives a unique copy-<short>-<4hex> id and passes the builtin dir', async () => {
  const mock = cliMock(() => ({ ok: true, stdout: JSON.stringify(okReview) + '\n', stderr: '' }))
  const review = await up.copyBuiltinToUserPack('builtin-exec-review', { name: '我的副本' }, mock.deps)
  assert.deepEqual(review, { pack: { id: 'x' } })
  const args = mock.calls[0]
  assert.equal(args[0], 'copy')
  const from = args[args.indexOf('--from') + 1]
  assert.ok(from.endsWith(join('builtin', 'builtin-exec-review')))
  const outDir = args[args.indexOf('--out-dir') + 1]
  const id = args[args.indexOf('--id') + 1]
  assert.equal(outDir, join(up.USER_PACKS_ROOT, id), 'CLI 输出目录必须是 user-packs/<id>（不是共享根，避免清空整个 user-packs）')
  assert.match(id, /^copy-exec-review-[0-9a-f]{4}$/)
  assert.equal(args[args.indexOf('--name') + 1], '我的副本')
})

test('copyBuiltinToUserPack rejects unknown builtin ids with not-found', async () => {
  await assert.rejects(
    () => up.copyBuiltinToUserPack('builtin-nope', {}, cliMock([]).deps),
    (error) => error.code === 'not-found',
  )
})

test('convertTemplateToUserPack resolves the uploaded template file and default name', async () => {
  const templateId = 't' + Date.now().toString(36) + 'u'
  mkdirSync(tpl.TEMPLATE_DIR, { recursive: true })
  const file = join(tpl.TEMPLATE_DIR, templateId + '.pptx')
  writeFileSync(file, 'PK-fake')
  tpl.saveRegistry({
    templates: [{ id: templateId, name: '年报模板', description: '', file, size: 7, uploadedAt: '2026-01-01T00:00:00Z' }],
    defaultTemplate: null,
    prefs: { ...tpl.PREFS_DEFAULTS },
  })
  const mock = cliMock(() => ({ ok: true, stdout: JSON.stringify(okReview) + '\n', stderr: '' }))
  const review = await up.convertTemplateToUserPack(templateId, {}, mock.deps)
  assert.deepEqual(review, { pack: { id: 'x' } })
  const args = mock.calls[0]
  assert.equal(args[0], 'convert')
  assert.equal(args[args.indexOf('--pptx') + 1], file)
  assert.match(args[args.indexOf('--id') + 1], /^up-[0-9a-f]{6}$/)
  assert.equal(args[args.indexOf('--name') + 1], '年报模板 模板包')
  // 显式 name 覆盖默认
  const named = cliMock(() => ({ ok: true, stdout: JSON.stringify(okReview) + '\n', stderr: '' }))
  await up.convertTemplateToUserPack(templateId, { name: '改名' }, named.deps)
  assert.equal(named.calls[0][named.calls[0].indexOf('--name') + 1], '改名')
  await assert.rejects(
    () => up.convertTemplateToUserPack('no-such-template', {}, cliMock([]).deps),
    (error) => error.code === 'not-found',
  )
})

/* ── review / patch / verify / delete ── */

test('getUserPackReview / verifyUserPack / patchUserPack route through the CLI', async () => {
  const mock = cliMock([
    { ok: true, stdout: JSON.stringify(okReview) + '\n', stderr: '' },
    { ok: true, stdout: JSON.stringify(okVerify) + '\n', stderr: '' },
    (args) => {
      // patch 经临时文件传递：断言文件内容与负载一致
      const patchFile = args[args.indexOf('--patch') + 1]
      const payload = JSON.parse(readFileSync(patchFile, 'utf8'))
      assert.deepEqual(payload, { palette: { accent: '#ff0000' }, locks: ['typography'] })
      return { ok: true, stdout: JSON.stringify(okReview) + '\n', stderr: '' }
    },
  ])
  assert.deepEqual(await up.getUserPackReview('my-pack', mock.deps), { pack: { id: 'x' } })
  assert.deepEqual(await up.verifyUserPack('my-pack', mock.deps), { ok: true, status: 'PASS', fatal: [], warnings: [] })
  assert.deepEqual(
    await up.patchUserPack('my-pack', { palette: { accent: '#ff0000' }, locks: ['typography'] }, mock.deps),
    { pack: { id: 'x' } },
  )
  assert.equal(mock.calls[0][0], 'review')
  assert.equal(mock.calls[1][0], 'verify')
  assert.equal(mock.calls[2][0], 'patch')
  // CLI 报告的包不存在 → not-found 透传
  await assert.rejects(() => up.getUserPackReview('missing-pack', mock.deps), (error) => error.code === 'not-found')
  await assert.rejects(
    () => up.patchUserPack('my-pack', [1, 2], mock.deps),
    (error) => error.code === 'bad-request',
  )
})

test('deleteUserPack removes only whitelisted ids and is idempotent', () => {
  mkdirSync(join(up.USER_PACKS_ROOT, 'doomed'), { recursive: true })
  writeFileSync(join(up.USER_PACKS_ROOT, 'doomed', 'base.pptx'), 'PK')
  up.deleteUserPack('doomed')
  assert.equal(existsSync(join(up.USER_PACKS_ROOT, 'doomed')), false)
  up.deleteUserPack('doomed')
  assert.throws(() => up.deleteUserPack('Bad_ID'), (error) => error.code === 'bad-request')
})

/* ── 路由面（packs.* / templates.list） ── */

function payloadError(handler, payload) {
  return Promise.resolve().then(() => handler(payload)).then(
    () => { throw new Error('expected rejection') },
    (error) => error,
  )
}

test('packs.* handlers wrap user pack operations with the {ok,value} envelope contract', async () => {
  const mock = cliMock(() => ({ ok: true, stdout: JSON.stringify(okReview) + '\n', stderr: '' }))
  const handlers = routes.buildPptsApiHandlers({ userPackDeps: mock.deps })
  const listed = handlers['packs.list']({})
  assert.deepEqual(listed, { packs: up.listUserPacks() })
  const got = await handlers['packs.get']({ id: 'my-pack' })
  assert.ok(got.review)
  const copied = await handlers['packs.copyBuiltin']({ builtinId: 'builtin-exec-review' })
  assert.ok(copied.review)
  assert.ok(Array.isArray(copied.packs))
  assert.match(mock.calls[mock.calls.length - 1][mock.calls[mock.calls.length - 1].indexOf('--id') + 1], /^copy-/)
  const patched = await handlers['packs.patch']({ id: 'my-pack', patch: { name: '新名' } })
  assert.ok(patched.review)
  assert.equal(mock.calls[mock.calls.length - 1][0], 'patch')
  // 错误映射：缺参 bad-request / 不存在 not-found / CLI bad-request 透传
  const missing = await payloadError(handlers['packs.get'], {})
  assert.equal(missing.code, 'bad-request')
  const notFound = await payloadError(handlers['packs.get'], { id: 'missing-pack' })
  assert.equal(notFound.code, 'not-found')
  assert.equal(notFound.status, 404)
  const badPatch = await payloadError(handlers['packs.patch'], { id: 'my-pack', patch: 'x' })
  assert.equal(badPatch.code, 'bad-request')
  const cliBad = cliMock({ ok: true, stdout: '{"ok":false,"error":"非法色值","code":"bad-request"}\n', stderr: '' })
  const badHandlers = routes.buildPptsApiHandlers({ userPackDeps: cliBad.deps })
  const cliErr = await payloadError(badHandlers['packs.patch'], { id: 'my-pack', patch: { palette: { accent: 'zzz' } } })
  assert.equal(cliErr.code, 'bad-request')
  // verify + delete
  const verifyMock = cliMock({ ok: true, stdout: JSON.stringify(okVerify) + '\n', stderr: '' })
  const vHandlers = routes.buildPptsApiHandlers({ userPackDeps: verifyMock.deps })
  const verified = await vHandlers['packs.verify']({ id: 'my-pack' })
  assert.ok(verified.verify.status === 'PASS')
  mkdirSync(join(up.USER_PACKS_ROOT, 'route-doomed'), { recursive: true })
  writeFileSync(join(up.USER_PACKS_ROOT, 'route-doomed', 'base.pptx'), 'PK')
  const deleted = vHandlers['packs.delete']({ id: 'route-doomed' })
  assert.ok(Array.isArray(deleted.packs))
  assert.equal(existsSync(join(up.USER_PACKS_ROOT, 'route-doomed')), false)
})

test('templates.list includes userPacks alongside builtinTemplates', () => {
  const handlers = routes.buildPptsApiHandlers({})
  const value = handlers['templates.list']({})
  assert.ok(Array.isArray(value.builtinTemplates))
  assert.ok(Array.isArray(value.userPacks))
  assert.ok(value.userPacks.some((item) => item.id === 'my-pack' && item.source === 'user'))
})

/* ── ppts_templates 工具面 ── */

test('runTemplates detail resolves user packs by id and exact name', () => {
  const byId = toolsMod.runTemplates({ action: 'detail', id: 'my-pack' })
  assert.equal(byId.ok, true)
  assert.equal(byId.template.source, 'user')
  assert.equal(byId.template.kind, 'custom-pack')
  assert.ok(byId.pack && byId.pack.frameworkSlots)
  assert.ok(byId.pack.directory.endsWith('my-pack'))
  assert.equal(byId.userPack.id, 'my-pack')
  assert.ok(byId.path.endsWith('base.pptx'))
  const byName = toolsMod.runTemplates({ action: 'detail', id: '我的包' })
  assert.equal(byName.ok, true)
  assert.equal(byName.userPack.id, 'my-pack')
  const list = toolsMod.runTemplates({ action: 'list' })
  assert.ok(list.userPacks.some((item) => item.id === 'dark-pack'))
})

/* ── 管线：isUserPackJob / isFastModeJob ── */

function newJob(templateSource, templateId, fastMode = false) {
  return jobs.createJob({
    title: '用户包生成',
    brief: { topic: 't', format: 'pptx', templateId, templateName: '我的包', templateSource, ...(fastMode ? { fastMode: true } : {}) },
    workspace: { id: 'w', name: 'w', path: HOME },
  })
}

test('isUserPackJob matches templateSource=custom only; isFastModeJob covers both pack kinds', () => {
  const custom = newJob('custom', 'my-pack')
  const builtin = newJob('builtin', 'builtin-exec-review')
  const userTpl = newJob('user', 't123')
  const none = newJob(undefined, null)
  assert.equal(jobs.isUserPackJob(custom), true)
  assert.equal(jobs.isUserPackJob(builtin), false)
  assert.equal(jobs.isUserPackJob(userTpl), false)
  assert.equal(jobs.isUserPackJob(none), false)
  assert.equal(jobs.isFastModeJob(custom), false)
  assert.equal(jobs.isFastModeJob(newJob('custom', 'my-pack', true)), true)
  assert.equal(jobs.isFastModeJob(newJob('builtin', 'builtin-exec-review', true)), true)
  assert.equal(jobs.isFastModeJob(newJob('user', 't123', true)), false)
})

function planWithSlots(jobId) {
  jobs.approveGate(jobId, 'G0')
  return jobs.setJobPlan(jobId, {
    pages: [
      { title: '封面', page_role: 'cover', slots: { title: '收入增长 18%' } },
      { title: '关键指标', layout: 'my-layout', slots: { title: '收入增长 18%' } },
    ],
    visualDirection: '用户包 VI',
  })
}

const passViBuild = async ({ outputPath, reportPath }) => {
  writeFileSync(outputPath, 'PK-deck-bytes')
  writeFileSync(reportPath, JSON.stringify({ status: 'PASS', pages: [], budget_issues: [], structural: { status: 'PASS', fatal: [], warnings: [] } }))
  return { ok: true, stdout: '', stderr: '' }
}

function renderMock(dir) {
  return async () => {
    mkdirSync(dir, { recursive: true })
    const pdfPath = join(dir, 'deck.pdf')
    const pngPath = join(dir, 'deck-1.png')
    writeFileSync(pdfPath, 'pdf')
    writeFileSync(pngPath, 'png')
    return { ok: true, pdfPath, pngPaths: [pngPath] }
  }
}

test('runJobQc custom pack: NEEDS_REVISION fails G3 and dispatches a repair workorder', async () => {
  const job = newJob('custom', 'my-pack')
  planWithSlots(job.id)
  jobs.approveGate(job.id, 'G1')
  let packDir = null
  const outcome = await jobQc.runJobQc(job.id, {
    findEngine: async () => ({ cmd: 'python3', args: [] }),
    runViBuild: async (input) => {
      packDir = input.packDirectory
      return { ok: false, stdout: JSON.stringify({ status: 'NEEDS_REVISION', pages: [], budget_issues: [{ code: 'overflow', slot: 'title', message: '超字数' }], structural: { status: 'NEEDS_REVISION', fatal: [], warnings: [] } }), stderr: '' }
    },
    renderDeck: async () => { throw new Error('must not render a failed build') },
  })
  assert.equal(packDir, join(up.USER_PACKS_ROOT, 'my-pack'), 'vi_build targets the user pack directory')
  assert.equal(outcome.code, 'qc-blocked')
  assert.equal(outcome.job.gates.G3.status, 'rejected')
  assert.equal(outcome.job.repairCycles, 1)
  const repair = outcome.job.workorders.find((item) => item.title.startsWith('修复'))
  assert.ok(repair, 'repair workorder dispatched')
  assert.ok(repair.prompt.includes('overflow'))
})

test('runJobQc custom pack: PASS registers host artifacts and stops at G4', async () => {
  const job = newJob('custom', 'my-pack')
  planWithSlots(job.id)
  jobs.approveGate(job.id, 'G1')
  const outcome = await jobQc.runJobQc(job.id, {
    findEngine: async () => ({ cmd: 'python3', args: [] }),
    runViBuild: passViBuild,
    renderDeck: renderMock(join(HOME, 'up-render')),
  })
  const after = outcome.job
  assert.equal(after.gates.G3.status, 'passed')
  assert.equal(after.artifacts.find((item) => item.kind === 'pptx').producedBy, 'host')
  assert.equal(after.gates.G4.checks[0].status, 'PASS')
  assert.equal(after.nextAction.gateId, 'G4')
})

test('runJobQc custom pack fastMode auto-approves G4/G5 and delivers', async () => {
  const job = newJob('custom', 'my-pack', true)
  planWithSlots(job.id)
  jobs.approveGate(job.id, 'G1')
  const outcome = await jobQc.runJobQc(job.id, {
    findEngine: async () => ({ cmd: 'python3', args: [] }),
    runViBuild: passViBuild,
    renderDeck: renderMock(join(HOME, 'up-fast-render')),
  })
  const after = outcome.job
  assert.equal(after.status, 'delivered')
  assert.equal(after.gates.G4.approvedBy, 'fast-mode')
  assert.equal(after.gates.G5.approvedBy, 'fast-mode')
  assert.ok(after.artifacts.some((item) => item.kind === 'pdf'))
})

test('runJobQc custom pack with missing pack blocks G3 as environment, no repair', async () => {
  const job = newJob('custom', 'ghost-pack')
  planWithSlots(job.id)
  jobs.approveGate(job.id, 'G1')
  const outcome = await jobQc.runJobQc(job.id, {
    findEngine: async () => ({ cmd: 'python3', args: [] }),
    runViBuild: passViBuild,
    renderDeck: renderMock(join(HOME, 'up-ghost-render')),
  })
  assert.equal(outcome.code, 'qc-error')
  assert.equal(outcome.job.gates.G3.status, 'rejected')
  assert.equal(outcome.job.gates.G3.actionRequired, 'environment')
  assert.ok(outcome.message.includes('user-packs/ghost-pack'))
  assert.equal(outcome.job.workorders.some((item) => item.title.startsWith('修复')), false)
})

test('custom pack jobs never take the user-template contract path (G1 approve needs no contract)', () => {
  const job = newJob('custom', 'my-pack')
  jobs.approveGate(job.id, 'G0')
  jobs.setJobPlan(job.id, { pages: [{ title: '页', slots: {} }], visualDirection: 'x' })
  const approved = jobs.approveGate(job.id, 'G1')
  assert.equal(approved.gates.G1.status, 'approved')
  const builder = approved.workorders.find((item) => item.role === 'builder')
  assert.ok(builder.prompt.includes('自定义模板包（用户模板包）'))
  assert.ok(builder.prompt.includes('vi_build'))
})

process.on('exit', () => rmSync(HOME, { recursive: true, force: true }))
