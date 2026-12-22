import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'

/**
 * headless Chrome 启动器契约（export_html.js / shot.js）：
 * 每次调用必须使用独立的 --user-data-dir，不得共享用户默认 Chrome profile。
 *
 * 背景：默认 profile 被另一个 Chrome 实例占用时（用户正开着 Chrome、Chrome 原地升级后
 * 旧实例仍在、或并行跑的另一个 headless），新进程会在 ProcessSingleton 处直接中止
 * （exit 21："Failed to create a ProcessSingleton… Aborting now to avoid profile corruption"），
 * 不产出任何文件——冒烟里「export_html：PDF + PNG 双产物落盘」偶发失败的根因。
 *
 * 用 BROWSER_PATH 指向记录 argv 的桩浏览器，不依赖真 Chrome。
 */
const root = process.cwd()
const exportScript = join(root, 'skills', 'ppts-html', 'scripts', 'export_html.js')
const shotScript = join(root, 'skills', 'ppts-html', 'forms', 'video-shots', 'scripts', 'shot.js')
const skipOnWindows = process.platform === 'win32' // 桩浏览器依赖 shebang + chmod

function makeStubBrowser(dir) {
  const argvLog = join(dir, 'argv.jsonl')
  const stub = join(dir, 'stub-browser.mjs')
  writeFileSync(stub, [
    '#!/usr/bin/env node',
    "import { appendFileSync, writeFileSync } from 'node:fs'",
    'const argv = process.argv.slice(2)',
    "appendFileSync(process.env.SP_STUB_ARGV_LOG, JSON.stringify(argv) + '\\n')",
    'for (const a of argv) {',
    "  if (a.startsWith('--print-to-pdf=')) writeFileSync(a.slice('--print-to-pdf='.length), '%PDF-stub')",
    "  if (a.startsWith('--screenshot=')) writeFileSync(a.slice('--screenshot='.length), 'png-stub')",
    '}',
  ].join('\n'))
  chmodSync(stub, 0o755)
  return { env: { ...process.env, BROWSER_PATH: stub, SP_STUB_ARGV_LOG: argvLog }, argvLog }
}

function readCalls(log) {
  return readFileSync(log, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line))
}

function userDataDir(argv) {
  const flag = argv.find(a => a.startsWith('--user-data-dir='))
  return flag ? flag.slice('--user-data-dir='.length) : null
}

function withTempDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'sp-launcher-test-'))
  try {
    return fn(dir)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

test('export_html.js：每次调用独立 --user-data-dir（tmp 下、互不相同、用后清理）', { skip: skipOnWindows }, () => withTempDir(dir => {
  const stub = makeStubBrowser(dir)
  const page = join(dir, 'page.html')
  writeFileSync(page, '<!doctype html><html><body><h1>launcher</h1></body></html>')
  const out = execFileSync('node', [exportScript, page, '--pdf', join(dir, 'deck.pdf'), '--png', join(dir, 'deck.png')], { env: stub.env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  assert.match(out, /saved: .*deck\.pdf/)
  assert.match(out, /saved: .*deck\.png/)

  const calls = readCalls(stub.argvLog)
  assert.equal(calls.length, 2, 'PDF 与 PNG 各启动一次浏览器')
  const dirs = calls.map(userDataDir)
  for (const [i, d] of dirs.entries()) {
    assert.ok(d, `第 ${i + 1} 次启动缺少 --user-data-dir（会共享用户默认 Chrome profile）`)
    assert.ok(d.startsWith(tmpdir()), `--user-data-dir 不在临时目录下：${d}`)
    assert.equal(existsSync(d), false, `临时 profile 未清理：${d}`)
  }
  assert.notEqual(dirs[0], dirs[1], '两次调用必须使用不同的 profile 目录')
  assert.ok(calls[0].some(a => a.startsWith('--print-to-pdf=')) && calls[1].some(a => a.startsWith('--screenshot=')))
}))

test('lib/render.js：宿主 Chrome headless 回退同样使用独立临时 profile 并清理', () => {
  const built = readFileSync(join(root, 'lib', 'render.js'), 'utf8')
  const chromeArgs = built.match(/'--headless=new'[\s\S]*?url\]/)
  assert.ok(chromeArgs, '未找到 Chrome headless 回退的参数数组')
  assert.match(chromeArgs[0], /'--user-data-dir=' \+ chromeProfile/)
  assert.match(built, /mkdtempSync\(join\(tmpdir\(\), 'sp-render-profile-'\)\)/)
  assert.match(built, /rmSync\(chromeProfile, \{ recursive: true, force: true \}\)/)
})

test('shot.js：截图启动使用独立 --user-data-dir 并清理', { skip: skipOnWindows }, () => withTempDir(dir => {
  const stub = makeStubBrowser(dir)
  const page = join(dir, 'shot.html')
  // shot.js 要求页面含虚拟时钟底盘 __startPlayback（否则直接退出，不会启动浏览器）
  writeFileSync(page, '<!doctype html><html><body><script>var startReal=realPerf();function __startPlayback(){}</script></body></html>')
  const out = execFileSync('node', [shotScript, page, '1000', join(dir, 'frame.png')], { env: stub.env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], cwd: dir })
  assert.match(out, /saved: /)

  const calls = readCalls(stub.argvLog)
  assert.equal(calls.length, 1)
  const d = userDataDir(calls[0])
  assert.ok(d, 'shot.js 启动浏览器缺少 --user-data-dir（会共享用户默认 Chrome profile）')
  assert.ok(d.startsWith(tmpdir()), `--user-data-dir 不在临时目录下：${d}`)
  assert.equal(existsSync(d), false, `临时 profile 未清理：${d}`)
}))
