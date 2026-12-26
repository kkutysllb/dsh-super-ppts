import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const HOME = mkdtempSync(join(tmpdir(), 'ppts-browser-test-'))
process.env.HOME = HOME
delete process.env.DSH_HOME
delete process.env.QILIN_HOME
const jobs = await import('../lib/jobs.js')

async function loadPlaywright() {
  const candidates = [process.env.PLAYWRIGHT_MODULE, '/opt/homebrew/lib/node_modules/playwright/index.mjs', '/usr/local/lib/node_modules/playwright/index.mjs'].filter(Boolean)
  for (const candidate of candidates) {
    try { if (existsSync(candidate)) return await import(pathToFileURL(candidate).href) } catch { /* try next */ }
  }
  return null
}
const playwright = await loadPlaywright()

let server = null
let browser = null
let page = null
let baseUrl = ''

before(async () => {
  if (playwright === null) return
  const root = process.cwd()
  const files = {
    '/harness.html': [join(root, 'tests/browser/harness.html'), 'text/html; charset=utf-8'],
    '/harness.js': [join(root, 'tests/browser/harness.js'), 'application/javascript; charset=utf-8'],
    '/client.js': [join(root, 'lib/client.js'), 'application/javascript; charset=utf-8'],
    '/vendor/react.js': [join(root, 'node_modules/react/umd/react.production.min.js'), 'application/javascript; charset=utf-8'],
    '/vendor/react-dom.js': [join(root, 'node_modules/react-dom/umd/react-dom.production.min.js'), 'application/javascript; charset=utf-8'],
  }
  server = createServer((req, res) => {
    const path = (req.url || '/').split('?')[0]
    const entry = files[path]
    if (entry === undefined) { res.writeHead(404); res.end('not found'); return }
    res.writeHead(200, { 'content-type': entry[1] })
    res.end(readFileSync(entry[0]))
  })
  await new Promise(resolveListen => server.listen(0, '127.0.0.1', resolveListen))
  baseUrl = 'http://127.0.0.1:' + server.address().port + '/harness.html'
  try { browser = await playwright.chromium.launch({ channel: 'chrome', headless: true }) }
  catch { browser = await playwright.chromium.launch({ headless: true }) }
  page = await browser.newPage({ viewport: { width: 1280, height: 1000 } })
})

after(async () => {
  if (browser !== null) await browser.close()
  if (server !== null) await new Promise(resolveClose => server.close(resolveClose))
  rmSync(HOME, { recursive: true, force: true })
})

async function openHarness() {
  await page.goto(baseUrl)
  await page.waitForFunction(() => window.__clientReady === true, null, { timeout: 5000 })
}

function newJob(brief = {}) {
  return jobs.createJob({ title: '浏览器测试', brief: { topic: '季度复盘', format: 'pptx', ...brief }, workspace: { id: 'w', name: 'w', path: HOME } })
}
function advanceToG1(jobId) {
  const afterG0 = jobs.approveGate(jobId, 'G0')
  const woId = afterG0.nextAction.workOrderId
  jobs.claimWorkOrder(jobId, woId)
  jobs.completeWorkOrder(jobId, woId, { summary: 'planned' })
  return jobs.requireJob(jobId)
}
function plannedJob(jobId) {
  advanceToG1(jobId)
  return jobs.setJobPlan(jobId, {
    visualDirection: '克制编辑风',
    summary: '先结论后证据',
    pages: [{ title: '封面', purpose: '定调', bullets: ['一句话'] }, { title: '结论', pageType: 'kpi' }],
  })
}
function clickButton(key) {
  return page.evaluate((text) => {
    const button = Array.from(document.querySelectorAll('button')).find(item => item.textContent === text)
    if (!button) throw new Error('button not found: ' + text)
    if (button.disabled) throw new Error('button disabled: ' + text)
    button.click()
  }, key)
}

test('browser: DSH 0.3 module meta exposes CSS and host-managed style is reused', { skip: playwright === null ? 'Playwright Node module not installed' : false }, async () => {
  await openHarness()
  const result = await page.evaluate(() => {
    const registration = window.__clientRegistration
    const meta = typeof registration.meta === 'function' ? registration.meta() : null
    const css = meta && meta.stylesheets && meta.stylesheets['src/client/client.css']
      ? meta.stylesheets['src/client/client.css'].text({ asset: (ref) => ref })
      : ''
    const hostStyle = document.createElement('style')
    hostStyle.setAttribute('data-plugin', 'dsh-super-ppts')
    hostStyle.setAttribute('data-path', 'src/client/client.css')
    hostStyle.textContent = '.sp-panels{display:none}'
    document.head.appendChild(hostStyle)
    const H = window.__clientExports.__testHooks
    const cleanup = H.ensureStyles()
    return {
      hasMeta: !!meta,
      cssLength: css.length,
      hasPanelsRule: css.includes('.sp-panels{'),
      cleanupIsNull: cleanup === null,
      legacyStyleInjected: document.getElementById('dsh-super-ppts-styles') !== null,
      hostStyleCount: document.querySelectorAll('style[data-plugin="dsh-super-ppts"][data-path]').length,
      blocked: H.stylesBlocked(),
    }
  })
  assert.equal(result.hasMeta, true)
  assert.ok(result.cssLength > 1000)
  assert.equal(result.hasPanelsRule, true)
  assert.equal(result.cleanupIsNull, true)
  assert.equal(result.legacyStyleInjected, false)
  assert.equal(result.hostStyleCount, 1)
  assert.equal(result.blocked, false)
})

const skip = playwright === null ? 'Playwright Node module not installed' : false

test('browser: G1 approval is disabled without a plan and shows the hint', { skip }, async () => {
  await openHarness()
  const job = advanceToG1(newJob().id)
  await page.evaluate((j) => window.__harness.renderDetail(j), job)
  await page.waitForFunction(() => document.querySelectorAll('button').length > 0)
  const state = await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'))
    const approve = buttons.find(item => item.textContent === 'jobApprove')
    const reject = buttons.find(item => item.textContent === 'jobReject')
    return {
      approveDisabled: approve ? approve.disabled : null,
      approveCount: buttons.filter(item => item.textContent === 'jobApprove').length,
      rejectEnabled: reject ? !reject.disabled : null,
      body: document.body.textContent,
    }
  })
  assert.equal(state.approveDisabled, true)
  assert.equal(state.approveCount, 1)
  assert.equal(state.rejectEnabled, true)
  assert.match(state.body, /jobGateNeedPlan/)
})

test('browser: submitted plan is rendered and enables G1 approval', { skip }, async () => {
  await openHarness()
  const job = plannedJob(newJob().id)
  await page.evaluate((j) => window.__harness.renderDetail(j), job)
  await page.waitForFunction(() => document.querySelectorAll('button').length > 0)
  const state = await page.evaluate(() => {
    const approve = Array.from(document.querySelectorAll('button')).find(item => item.textContent === 'jobApprove')
    return { disabled: approve ? approve.disabled : null, body: document.body.textContent }
  })
  assert.equal(state.disabled, false)
  assert.match(state.body, /封面/)
  assert.match(state.body, /结论/)
  assert.match(state.body, /克制编辑风/)
  assert.match(state.body, /jobPlanTitle/)
})

test('browser: job detail polls jobs.get every 3s and re-renders updated plan', { skip }, async () => {
  await openHarness()
  const job = advanceToG1(newJob().id)
  const updated = jobs.setJobPlan(job.id, { visualDirection: '审核后的视觉方向', pages: [{ title: '轮询后出现的大纲页' }] })
  await page.evaluate(({ initial, update }) => {
    window.__apiResponder = function (method) { if (method === 'jobs.get') return update }
    window.__harness.renderDetail(initial)
  }, { initial: job, update: updated })
  await page.waitForFunction(() => document.body.textContent.includes('轮询后出现的大纲页'), null, { timeout: 6500 })
  const calls = await page.evaluate(() => window.__apiCalls.map(call => call.method))
  assert.ok(calls.includes('jobs.get'))
})

test('browser: failed work order retry button requeues and auto-dispatches', { skip }, async () => {
  await openHarness()
  const job = newJob()
  const wo = jobs.createWorkOrder(job.id, { role: 'builder', stage: 'build', title: '测试生成工单', prompt: 'p' })
  jobs.claimWorkOrder(job.id, wo.id)
  jobs.failWorkOrder(job.id, wo.id, 'send-failed')
  const beforeRetry = jobs.requireJob(job.id)
  const retried = jobs.retryWorkOrder(job.id, wo.id)
  const claimed = jobs.claimWorkOrder(job.id, wo.id)
  await page.evaluate(({ initial, retriedJob, claimedJob }) => {
    window.__apiResponder = function (method) {
      if (method === 'workorders.retry') return retriedJob
      if (method === 'workorders.claim') return claimedJob
      if (method === 'jobs.get') return retriedJob
      return undefined
    }
    window.__harness.renderDetail(initial)
  }, { initial: beforeRetry, retriedJob: retried, claimedJob: jobs.requireJob(job.id) })
  await page.waitForFunction(() => Array.from(document.querySelectorAll('button')).some(item => item.textContent === 'jobRetryWorkorder'))
  await clickButton('jobRetryWorkorder')
  await page.waitForFunction(() => window.__apiCalls.some(call => call.method === 'workorders.retry'), null, { timeout: 3000 })
  await page.waitForFunction(() => window.__apiCalls.some(call => call.method === 'workorders.claim'), null, { timeout: 3000 })
  await page.waitForFunction(() => window.__sendCalls.length >= 1, null, { timeout: 3000 })
  const state = await page.evaluate(() => ({ calls: window.__apiCalls.map(call => call.method), sends: window.__sendCalls }))
  assert.ok(state.calls.includes('workorders.retry'))
  assert.ok(state.calls.includes('workorders.claim'))
  assert.match(state.sends[0], /【流水线工单】/)
})

test('browser: template contract quick actions call contracts.set(mode=free)', { skip }, async () => {
  await openHarness()
  const job = advanceToG1(newJob({ templateId: 'tplx', templateName: '模板X', templateSource: 'user' }).id)
  await page.evaluate((j) => {
    window.__contract = { status: 'missing', levels: [], error: 'no rules' }
    window.__harness.renderDetail(j)
  }, job)
  await page.waitForFunction(() => Array.from(document.querySelectorAll('button')).some(item => item.textContent === 'jobContractFreeBtn'))
  await clickButton('jobContractFreeBtn')
  await page.waitForFunction(() => window.__apiCalls.some(call => call.method === 'contracts.set'), null, { timeout: 3000 })
  const call = await page.evaluate(() => window.__apiCalls.find(item => item.method === 'contracts.set'))
  assert.equal(call.body.id, 'tplx')
  assert.equal(call.body.mode, 'free')
})

test('browser: blocked job shows reset-repair action and calls repairs.reset', { skip }, async () => {
  await openHarness()
  const created = newJob()
  jobs.setJobStatus(created.id, 'blocked', 'test')
  const blocked = jobs.requireJob(created.id)
  const reopened = jobs.requireJob(created.id)
  reopened.status = 'waiting-user'; reopened.stage = 'conformance'; reopened.nextAction = { kind: 'gate', gateId: 'G3' }
  await page.evaluate(({ initial, next }) => {
    window.__repairsResetJob = next
    window.__harness.renderDetail(initial)
  }, { initial: blocked, next: reopened })
  await page.waitForFunction(() => Array.from(document.querySelectorAll('button')).some(item => item.textContent === 'jobResetRepair'))
  await clickButton('jobResetRepair')
  await page.waitForFunction(() => window.__apiCalls.some(call => call.method === 'repairs.reset'), null, { timeout: 3000 })
})

test('browser: real api() fetches UI session token and sends it on gates.approve', { skip }, async () => {
  await openHarness()
  const job = plannedJob(newJob().id)
  const approved = jobs.approveGate(job.id, 'G1')
  await page.evaluate(({ initial, next }) => {
    window.__network = []
    window.fetch = function (url, init) {
      var headers = (init && init.headers) || {}
      window.__network.push({ url: String(url), headers: headers, body: init && init.body })
      function reply(value) { return Promise.resolve({ status: 200, text: function () { return Promise.resolve(JSON.stringify({ ok: true, value: value })) } }) }
      if (String(url).indexOf('/ui.session') >= 0) return reply({ token: 'ui-tok-1' })
      if (String(url).indexOf('/gates.approve') >= 0) return reply(next)
      if (String(url).indexOf('/jobs.get') >= 0) return reply(next)
      if (String(url).indexOf('/workorders.claim') >= 0) return reply(next)
      return reply(next)
    }
    window.__harness.renderDetail(initial, { useRealApi: true })
  }, { initial: job, next: approved })
  await page.waitForFunction(() => Array.from(document.querySelectorAll('button')).some(item => item.textContent === 'jobApprove'))
  await clickButton('jobApprove')
  await page.waitForFunction(() => window.__network.some(call => call.url.indexOf('/gates.approve') >= 0), null, { timeout: 3000 })
  const network = await page.evaluate(() => window.__network)
  const sessionCall = network.find(call => call.url.indexOf('/ui.session') >= 0)
  const approveCall = network.find(call => call.url.indexOf('/gates.approve') >= 0)
  assert.ok(sessionCall, 'ui.session should be requested')
  assert.equal(sessionCall.headers['x-super-ppts-ui-token'], undefined)
  assert.equal(approveCall.headers['x-super-ppts-ui-token'], 'ui-tok-1')
  const body = JSON.parse(approveCall.body)
  assert.equal(body.jobId, job.id)
  assert.equal(body.gateId, 'G1')
})

// ── 内置模板包 2.0（p1-panel）：四维筛选 / 快速模式 / vi_build 报告区 ──

const PACK_A = {
  id: 'pack-a', name: 'PackA', description: '季度经营汇报',
  scenario: '季度经营汇报', tags: ['互联网', '暗色科技'], accent: '#2b5cff', dark_mode: true,
  // 宿主实际形状（p1-host 接线）：深浅色 / 引擎 / 版式都在 pack 里
  pack: {
    darkMode: true, engineMin: '1.0.0b11',
    layouts: [{ id: 'core-kpi', family: 'core', variantId: 'kpi-bar', title: 'KPI 页' }],
  },
}
const PACK_B = {
  id: 'pack-b', name: 'PackB', description: '教学课件',
  scenario: '教学课件', tags: ['教育', '简约手写'], accent: '#e0455a', dark_mode: false,
  engine: { min: '1.0.0b11' }, layouts: [],
}

async function pickerCards() {
  return page.evaluate(() => Array.from(document.querySelectorAll('.sp-tpl-card')).map(card => ({
    badges: Array.from(card.querySelectorAll('.sp-tpl-badge')).map(badge => badge.textContent),
    text: card.textContent,
  })))
}

async function selectDim(dim, value) {
  await page.evaluate(({ dim, value }) => {
    const select = document.querySelector('.sp-tpl-dim-select[data-dim="' + dim + '"]')
    if (!select) throw new Error('dim select missing: ' + dim)
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set
    setter.call(select, value)
    select.dispatchEvent(new Event('change', { bubbles: true }))
  }, { dim, value })
}

test('browser: builtin pack picker filters by industry/style/color and shows badges', { skip }, async () => {
  await openHarness()
  await page.evaluate(({ a, b }) => window.__harness.renderPicker([a, b], []), { a: PACK_A, b: PACK_B })
  await page.waitForFunction(() => document.querySelectorAll('.sp-tpl-card').length === 2)

  // 卡片：深浅色 / 引擎版本 / 版式数量徽标
  let cards = await pickerCards()
  // harness 的 t 是键回显 stub（不做字典查找）：徽标只断言种类与顺序
  assert.deepEqual(cards[0].badges, ['tplDark', 'tplEngineMin', 'tplLayoutCount'])
  assert.match(cards[0].text, /previewLayouts/)

  // 行业筛选：互联网 → 只剩 PackA
  await selectDim('industry', '互联网')
  await page.waitForFunction(() => document.querySelectorAll('.sp-tpl-card').length === 1)
  cards = await pickerCards()
  assert.match(cards[0].text, /PackA/)

  // 风格筛选叠加：简约手写 → 行业+风格交集为空 → 空态 + 清除筛选
  await selectDim('style', '简约手写')
  await page.waitForFunction(() => document.body.textContent.includes('tplFilterEmpty'))
  assert.equal((await pickerCards()).length, 0)
  await clickButton('tplFilterClear')
  await page.waitForFunction(() => document.querySelectorAll('.sp-tpl-card').length === 2)

  // 颜色筛选：蓝（accent #2b5cff 色相桶）→ 只剩 PackA；叠加行业后切红 → 交集为空 → 空态
  await selectDim('color', 'blue')
  await page.waitForFunction(() => document.querySelectorAll('.sp-tpl-card').length === 1)
  await selectDim('industry', '互联网')
  await page.waitForFunction(() => document.querySelectorAll('.sp-tpl-card').length === 1)
  await selectDim('color', 'red')
  await page.waitForFunction(() => document.body.textContent.includes('tplFilterEmpty'))
  await clickButton('tplFilterClear')
  await page.waitForFunction(() => document.querySelectorAll('.sp-tpl-card').length === 2)
  // 场景筛选：按场景 → PackB
  await selectDim('scenario', '教学课件')
  await page.waitForFunction(() => document.querySelectorAll('.sp-tpl-card').length === 1)
  cards = await pickerCards()
  assert.match(cards[0].text, /PackB/)
})

test('browser: fast mode toggle ships fastMode in the created brief', { skip }, async () => {
  await openHarness()
  await page.evaluate(() => {
    window.fetch = function (url) {
      function reply(value) { return Promise.resolve({ status: 200, text: () => Promise.resolve(JSON.stringify({ ok: true, value })) }) }
      if (String(url).indexOf('templates.list') >= 0) return reply({ templates: [], builtinTemplates: [], defaultTemplate: null, prefs: {} })
      return reply({})
    }
    window.__harness.renderNewTask()
  })
  await page.waitForFunction(() => document.querySelector('.sp-topic-input') !== null)
  await page.fill('.sp-topic-input', '快速模式主题')
  await page.click('.sp-fast-mode')
  const pressed = await page.evaluate(() => document.querySelector('.sp-fast-mode').getAttribute('aria-pressed'))
  assert.equal(pressed, 'true')
  await clickButton('startTask')
  await page.waitForFunction(() => (window.__createdInputs || []).length === 1)
  const on = await page.evaluate(() => window.__createdInputs[0].brief)
  assert.equal(on.fastMode, true)

  // 默认关闭：不带 fastMode 键
  await openHarness()
  await page.evaluate(() => {
    window.fetch = function (url) {
      function reply(value) { return Promise.resolve({ status: 200, text: () => Promise.resolve(JSON.stringify({ ok: true, value })) }) }
      if (String(url).indexOf('templates.list') >= 0) return reply({ templates: [], builtinTemplates: [], defaultTemplate: null, prefs: {} })
      return reply({})
    }
    window.__harness.renderNewTask()
  })
  await page.waitForFunction(() => document.querySelector('.sp-topic-input') !== null)
  await page.fill('.sp-topic-input', '普通主题')
  await clickButton('startTask')
  await page.waitForFunction(() => (window.__createdInputs || []).length === 1)
  const off = await page.evaluate(() => window.__createdInputs[0].brief)
  assert.equal('fastMode' in off, false)
})

const REPORT_FIXTURE = {
  status: 'PASS_WITH_WARNINGS',
  pages: [
    { index: 1, page_role: 'cover', layout_id: 'framework-cover', variant_id: 'cover-a', reason: '封面定调' },
    { index: 2, page_role: 'content', layout_id: 'core-kpi', variant_id: 'kpi-bar',
      issues: [{ code: 'CHARS_OVER', slot: 'body', message: '正文超预算', fix: '精简到 90 字内' }] },
  ],
  budget_issues: [{ code: 'WIDTH_OVER', slot: 'title', message: '标题溢出', fix: '缩短标题', page: 2 }],
  structural: {
    status: 'PASS_WITH_WARNINGS', slide_count: 5, editable_ratio: 0.98,
    fatal: [{ slide: 3, kind: 'no-text', message: '空文本页', fix: '补正文' }],
    warnings: [{ slide: 4, kind: 'small-font', message: '10pt 过小' }],
  },
}

test('browser: job detail renders vi_build report pages, budget and structural blocks', { skip }, async () => {
  await openHarness()
  const job = Object.assign(advanceToG1(newJob().id), { report: REPORT_FIXTURE })
  await page.evaluate((j) => window.__harness.renderDetail(j), job)
  await page.waitForFunction(() => document.body.textContent.includes('jobReportTitle'))
  const body = await page.evaluate(() => document.body.textContent)
  // 逐页版式：layout / variant / 逐页 issues
  assert.match(body, /framework-cover/)
  assert.match(body, /core-kpi/)
  assert.match(body, /kpi-bar/)
  assert.match(body, /CHARS_OVER/)
  // 预算问题与结构体检
  assert.match(body, /WIDTH_OVER/)
  assert.match(body, /PASS_WITH_WARNINGS/)
  assert.match(body, /0.98/)
  assert.match(body, /no-text/)
  assert.match(body, /small-font/)
})

test('browser: job detail degrades gracefully when the build report is missing', { skip }, async () => {
  await openHarness()
  const job = advanceToG1(newJob().id)
  await page.evaluate((j) => window.__harness.renderDetail(j), job)
  await page.waitForFunction(() => document.body.textContent.includes('jobReportTitle'))
  const body = await page.evaluate(() => document.body.textContent)
  assert.match(body, /jobReportEmpty/)
  assert.doesNotMatch(body, /jobActionFailed/)
})

// ── 用户模板包 v2.3.1（panel-review）：选择器 / 复制 / 转换 / 审校 / 设置页 ──

const USER_PACK = {
  id: 'up-abc123', name: '我的品牌包', description: '公司品牌风格', scenario: '经营汇报', tags: ['品牌'],
  accent: '#2b5cff', darkMode: true, kind: 'copy', copiedFrom: 'builtin-exec-review-light', source: 'custom',
  frameworkRoles: ['cover', 'closing'], layoutCount: 22, createdAt: '2026-12-26T00:00:00Z',
}

const REVIEW = {
  ok: true,
  pack: { id: 'up-abc123', name: '我的品牌包', description: '公司品牌风格', accent: '#2b5cff', darkMode: true,
    kind: 'copy', copiedFrom: 'builtin-exec-review-light', layouts: 22, frameworkRoles: ['cover'] },
  palette: { background: '#ffffff', surface: '#f5f5f5', ink: '#111111', muted: '#666666', border: '#dddddd',
    accent: '#2b5cff', 'accent-text': '#ffffff', on_primary: '#ffffff', success: '#2f9e6e', warning: '#e0a030', danger: '#e5484d' },
  typography: { heading: 'Source Han Serif', body: 'Source Han Sans', cjkFallback: 'PingFang SC' },
  header: [{ name: 'kicker', maxChars: 30, optional: true }, { name: 'title', maxChars: 28, optional: false }],
  locks: ['colors.background'],
  lockFields: ['colors.background', 'typography', 'colors.accent'],
  framework: [
    { role: 'cover', referenceSlide: 1, thumb: '/super-ppts/user-packs/thumb/up-abc123/framework-cover.jpg',
      slots: [{ id: 'cover.title', name: 'title', shapeIndex: 5, objectId: 'fw:cover:title', maxChars: 41,
        required: true, fontSize: 40, bounds: {}, placeholder: '原页文字前 60 字' }] },
  ],
  contentSlotsTotal: 3,
  contrast: { ok: true, min: 4.5, ratios: { 'ink/bg': 13.2, 'muted/bg': 5.5, 'on_primary/accent': 10.2 } },
  thumbBase: '/super-ppts/user-packs/thumb/up-abc123',
  editable: { paletteKeys: ['background', 'ink', 'accent'], lockFields: ['colors.background', 'typography', 'colors.accent'] },
}

async function setReactInput(selector, value) {
  await page.evaluate(({ selector, value }) => {
    const input = document.querySelector(selector)
    if (!input) throw new Error('input not found: ' + selector)
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }, { selector, value })
}

test('browser: picker shows user packs in my-templates group and picks source custom', { skip }, async () => {
  await openHarness()
  await page.evaluate(({ a, pack }) => window.__harness.renderPickerEx([a], [], [pack]), { a: PACK_A, pack: USER_PACK })
  await page.waitForFunction(() => document.querySelectorAll('.sp-tpl-card').length === 2)
  const cards = await pickerCards()
  const packCard = cards.find(card => card.text.includes('packSourceCustom'))
  assert.ok(packCard, 'user pack card should carry the custom-pack source badge')
  const thumbSrc = await page.evaluate(() => {
    const badge = Array.from(document.querySelectorAll('.sp-tpl-source')).find(item => item.textContent === 'packSourceCustom')
    const card = badge.closest('.sp-tpl-card')
    const img = card.querySelector('.sp-tpl-thumb-img')
    return img ? img.getAttribute('src') : null
  })
  assert.ok(thumbSrc && thumbSrc.includes('/super-ppts/user-packs/thumb/up-abc123/framework-cover.jpg'))
  // 搜索命中标签（tags 含「品牌」）
  await page.fill('.sp-tpl-search', '品牌')
  await page.waitForFunction(() => document.querySelectorAll('.sp-tpl-card').length === 1)
  await page.fill('.sp-tpl-search', '')
  await page.waitForFunction(() => document.querySelectorAll('.sp-tpl-card').length === 2)
  // 点击使用 → onPick 收到 source:'custom'
  await page.evaluate(() => {
    const badge = Array.from(document.querySelectorAll('.sp-tpl-source')).find(item => item.textContent === 'packSourceCustom')
    badge.closest('.sp-tpl-card').querySelector('.sp-tpl-use').click()
  })
  const picked = await page.evaluate(() => window.__picked)
  assert.equal(picked.id, 'up-abc123')
  assert.equal(picked.source, 'custom')
})

test('browser: builtin card copy-as-custom calls packs.copyBuiltin', { skip }, async () => {
  await openHarness()
  await page.evaluate((a) => {
    window.__apiCalls = []
    window.fetch = function (url, init) {
      const method = String(url).split('/api/')[1] || String(url)
      window.__apiCalls.push({ method, body: init && init.body ? JSON.parse(init.body) : {} })
      const value = { review: { pack: { id: 'copy-pack-1', name: 'PackA 副本', kind: 'copy' } } }
      return Promise.resolve({ status: 200, text: () => Promise.resolve(JSON.stringify({ ok: true, value })) })
    }
    window.__harness.renderPickerEx([a], [], [])
  }, PACK_A)
  await page.waitForFunction(() => document.querySelectorAll('.sp-tpl-card').length === 1)
  await page.click('.sp-tpl-copy')
  await page.waitForFunction(() => window.__apiCalls.some(call => call.method === 'packs.copyBuiltin'), null, { timeout: 3000 })
  const call = await page.evaluate(() => window.__apiCalls.find(item => item.method === 'packs.copyBuiltin'))
  assert.equal(call.body.builtinId, 'pack-a')
  // 成功提示出现
  await page.waitForFunction(() => document.body.textContent.includes('packCopied'))
})

test('browser: settings upload row convert-to-pack opens the review view', { skip }, async () => {
  await openHarness()
  await page.evaluate(({ a, review }) => {
    window.__templatesList = {
      templates: [{ id: 'tpl-up', name: '上传模板', description: '', size: 1024, uploadedAt: '2026-12-26T00:00:00Z' }],
      builtinTemplates: [a], userPacks: [], defaultTemplate: null, prefs: {},
    }
    window.__apiResponder = function (method) {
      if (method === 'packs.fromTemplate') return { review, packs: [] }
      return undefined
    }
    window.__harness.renderSettings()
  }, { a: PACK_A, review: REVIEW })
  await page.waitForFunction(() => document.querySelector('.sp-tpl-convert') !== null)
  await page.click('.sp-tpl-convert')
  await page.waitForFunction(() => document.querySelector('.sp-pack-review') !== null, null, { timeout: 3000 })
  await page.waitForFunction(() => window.__apiCalls.some(call => call.method === 'packs.fromTemplate'), null, { timeout: 3000 })
  const call = await page.evaluate(() => window.__apiCalls.find(item => item.method === 'packs.fromTemplate'))
  assert.equal(call.body.templateId, 'tpl-up')
  const state = await page.evaluate(() => ({
    palette: document.querySelector('[data-palette-key="accent"]') !== null,
    slot: document.querySelector('[data-slot-id="cover.title"][data-slot-field="name"]') !== null,
    lock: document.querySelector('[data-lock="colors.background"]') !== null,
    frameImg: (document.querySelector('.sp-pack-frame-img') || {}).src || '',
    name: (document.querySelector('.sp-pack-name-input') || {}).value || '',
  }))
  assert.equal(state.palette, true)
  assert.equal(state.slot, true)
  assert.equal(state.lock, true)
  assert.ok(state.frameImg.includes('/super-ppts/user-packs/thumb/up-abc123/framework-cover.jpg'))
  assert.equal(state.name, '我的品牌包')
})

test('browser: review view saves changed palette/slots/locks via packs.patch and verifies', { skip }, async () => {
  await openHarness()
  await page.evaluate((review) => window.__harness.renderReview(review), REVIEW)
  await page.waitForFunction(() => document.querySelector('.sp-pack-review') !== null)
  // 改动：槽位名 / 字符上限 / 必填取消 / accent 颜色 / 勾选 colors.accent 锁
  await setReactInput('[data-slot-id="cover.title"][data-slot-field="name"]', 'heading')
  await setReactInput('[data-slot-id="cover.title"][data-slot-field="maxChars"]', '30')
  await page.click('[data-slot-id="cover.title"][data-slot-field="required"]')
  await setReactInput('[data-palette-key="accent"]', '#112233')
  await page.click('[data-lock="colors.accent"]')
  await clickButton('save')
  await page.waitForFunction(() => window.__apiCalls.some(call => call.method === 'packs.patch'), null, { timeout: 3000 })
  const patchCall = await page.evaluate(() => window.__apiCalls.find(item => item.method === 'packs.patch'))
  assert.equal(patchCall.body.id, 'up-abc123')
  assert.deepEqual(patchCall.body.patch.locks, ['colors.background', 'colors.accent'])
  assert.equal(patchCall.body.patch.palette.accent, '#112233')
  assert.equal(patchCall.body.patch.slots.length, 1)
  assert.equal(patchCall.body.patch.slots[0].id, 'cover.title')
  assert.equal(patchCall.body.patch.slots[0].name, 'heading')
  assert.equal(patchCall.body.patch.slots[0].maxChars, 30)
  assert.equal(patchCall.body.patch.slots[0].required, false)
  // 校验：packs.verify + 结果展示
  await page.waitForFunction(() => {
    const button = document.querySelector('.sp-pack-verify')
    return button !== null && button.disabled === false
  }, null, { timeout: 3000 })
  await clickButton('packVerifyBtn')
  await page.waitForFunction(() => window.__apiCalls.some(call => call.method === 'packs.verify'), null, { timeout: 3000 })
  await page.waitForFunction(() => document.body.textContent.includes('packVerifyFormat'))
})

test('browser: settings pack list renders and delete calls packs.delete', { skip }, async () => {
  await openHarness()
  await page.evaluate(({ a, pack }) => {
    window.__templatesList = { templates: [], builtinTemplates: [a], userPacks: [pack], defaultTemplate: null, prefs: {} }
    window.__harness.renderSettings()
  }, { a: PACK_A, pack: USER_PACK })
  await page.waitForFunction(() => document.querySelector('.sp-pack-review-btn') !== null)
  const body = await page.evaluate(() => document.body.textContent)
  assert.match(body, /我的品牌包/)
  assert.match(body, /packKindCopy/)
  page.once('dialog', dialog => dialog.accept())
  await page.click('.sp-pack-delete-btn')
  await page.waitForFunction(() => window.__apiCalls.some(call => call.method === 'packs.delete'), null, { timeout: 3000 })
  const call = await page.evaluate(() => window.__apiCalls.find(item => item.method === 'packs.delete'))
  assert.equal(call.body.id, 'up-abc123')
})

test('browser: builtin pack cards load host pack cover thumb (/thumbs/framework-cover.jpg), legacy shape keeps old route', { skip }, async () => {
  await openHarness()
  const packA = Object.assign({}, PACK_A, {
    id: 'builtin-bp-roadshow-education', name: '融资路演 · 教育行业', accent: '#B45309',
    thumb: '/super-ppts/templates/builtin-thumb/builtin-bp-roadshow-education/thumbs/framework-cover.jpg',
  })
  await page.evaluate(({ a, b }) => window.__harness.renderPicker([a, b], []), { a: packA, b: PACK_B })
  await page.waitForFunction(() => document.querySelectorAll('.sp-tpl-card').length === 2)
  const srcs = await page.evaluate(() => Array.from(document.querySelectorAll('.sp-tpl-card')).map(card => Array.from(card.querySelectorAll('img.sp-tpl-thumb-img')).map(img => img.getAttribute('src'))))
  assert.ok(srcs[0].some(src => src === '/super-ppts/templates/builtin-thumb/builtin-bp-roadshow-education/thumbs/framework-cover.jpg'), 'uses host pack thumb route: ' + JSON.stringify(srcs[0]))
  assert.ok(!srcs[0].some(src => src === '/super-ppts/templates/builtin-thumb/builtin-bp-roadshow-education'), 'must not use legacy old-form URL when host thumb is present')
  assert.equal(srcs[0].length, 1, 'no extra placeholder img for pack entries')
  // 旧形状（无 item.thumb）：回落旧样例路由，保持兼容
  assert.ok(srcs[1].some(src => src === '/super-ppts/templates/builtin-thumb/pack-b'), 'legacy fallback route kept: ' + JSON.stringify(srcs[1]))
})
