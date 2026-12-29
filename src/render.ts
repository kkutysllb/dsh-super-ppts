/**
 * 宿主渲染证据：PPTX → PDF/PNG（render_pptx.py）与 HTML → PNG（Playwright CLI / Chrome headless）。
 * 只调用固定脚本/固定参数数组，不拼 shell；全部失败显式返回 error，不静默放行。
 */
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { packageRoot } from './paths.js'
import { findPython } from './python.js'

export interface RenderDeckInput { deckPath: string; outDir: string }
export interface RenderDeckOutcome { ok: boolean; pdfPath?: string; pngPaths?: string[]; outDir?: string; error?: string; log?: string }
export interface ScreenshotOutcome { ok: boolean; screenshotPath?: string; error?: string }

interface RunResult { ok: boolean; stdout: string; stderr: string }

function run(cmd: string, args: readonly string[], timeoutMs: number): Promise<RunResult> {
  return new Promise(resolvePromise => {
    execFile(cmd, [...args], { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
      resolvePromise({ ok: !error, stdout: String(stdout ?? ''), stderr: String(stderr ?? error?.message ?? '') })
    })
  })
}

export async function renderPptxDeck(input: RenderDeckInput): Promise<RenderDeckOutcome> {
  const python = await findPython()
  if (python === null) return { ok: false, error: '未找到可用的 Python 3，无法渲染 PPTX' }
  const outDir = resolve(input.outDir)
  mkdirSync(outDir, { recursive: true })
  const script = join(packageRoot, 'skills', 'ppts-pptx', 'scripts', 'render_pptx.py')
  const result = await run(python.cmd, [...python.args, script, resolve(input.deckPath), '--out', outDir], 360_000)
  const log = (result.stdout + '\n' + result.stderr).trim().slice(-1000)
  if (!result.ok) return { ok: false, error: '渲染失败：' + (result.stderr || result.stdout || 'render_pptx 退出非 0').trim().slice(-1500), log }
  const base = basename(input.deckPath, extname(input.deckPath))
  const pdfPath = join(outDir, base + '.pdf')
  if (!existsSync(pdfPath) || statSync(pdfPath).size === 0) return { ok: false, error: '渲染未产出可读 PDF：' + pdfPath, log }
  const pngPaths = readdirSync(outDir)
    .filter(name => name.startsWith(base) && name.toLowerCase().endsWith('.png'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map(name => join(outDir, name))
    .filter(file => existsSync(file) && statSync(file).size > 0)
  if (pngPaths.length === 0) return { ok: false, error: '渲染未产出非空 PNG（pdftoppm 可能失败）', log }
  return { ok: true, pdfPath, pngPaths, outDir, log }
}

/** HTML 截图：优先 playwright CLI（含系统 Chrome channel），再回退 macOS Chrome headless。 */
export async function screenshotHtml(input: { htmlPath: string; outPath: string }): Promise<ScreenshotOutcome> {
  if (!existsSync(input.htmlPath)) return { ok: false, error: 'HTML 文件不存在：' + input.htmlPath }
  mkdirSync(dirname(input.outPath), { recursive: true })
  const url = pathToFileURL(resolve(input.htmlPath)).href
  const attempts: Array<{ cmd: string; args: string[] }> = []
  const cli = process.env.SUPER_PPTS_PLAYWRIGHT || 'playwright'
  for (const command of [...new Set([cli, '/opt/homebrew/bin/playwright', '/usr/local/bin/playwright'])]) {
    attempts.push({ cmd: command, args: ['screenshot', '--wait-for-timeout', '800', '--viewport-size', '1280,720', '--channel', 'chrome', url, input.outPath] })
    attempts.push({ cmd: command, args: ['screenshot', '--wait-for-timeout', '800', '--viewport-size', '1280,720', url, input.outPath] })
  }
  const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  // headless Chrome 用独立临时 profile：共享用户默认 profile 时，被另一 Chrome 实例占用
  // 即 ProcessSingleton 中止（exit 21、不产文件），G4 截图证据会无端失败。
  const chromeProfile = existsSync(chrome) ? mkdtempSync(join(tmpdir(), 'sp-render-profile-')) : null
  if (chromeProfile) {
    attempts.push({ cmd: chrome, args: ['--headless=new', '--disable-gpu', '--user-data-dir=' + chromeProfile, '--no-first-run', '--hide-scrollbars', '--window-size=1280,720', '--screenshot=' + input.outPath, url] })
  }
  const errors: string[] = []
  try {
    for (const attempt of attempts) {
      try {
        const result = await run(attempt.cmd, attempt.args, 60_000)
        if (result.ok && existsSync(input.outPath) && statSync(input.outPath).size > 0) {
          return { ok: true, screenshotPath: input.outPath }
        }
        errors.push(attempt.cmd + ': ' + (result.stderr || result.stdout || 'no screenshot').trim().split('\n').slice(0, 2).join(' ').slice(0, 300))
      } catch (error) {
        errors.push(attempt.cmd + ': ' + String((error as Error)?.message ?? error).slice(0, 200))
      }
    }
    return { ok: false, error: 'HTML 截图失败（需要 Playwright CLI 或 Chrome headless）：' + errors.slice(0, 4).join(' | ') }
  } finally {
    if (chromeProfile) rmSync(chromeProfile, { recursive: true, force: true })
  }
}
