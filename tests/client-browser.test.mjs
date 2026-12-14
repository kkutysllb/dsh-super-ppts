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
