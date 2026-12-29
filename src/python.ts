/**
 * Python 解释器探测与执行（host 侧，零 npm 依赖）。
 *
 * 从 tools.ts 抽出：契约解析、模板一致性门、渲染都走同一套解释器解析，
 * 避免「Agent 能跑、宿主不能跑」。所有进程调用一律 execFile 参数数组、
 * 固定 cwd 到插件包根、显式 timeout 与 maxBuffer。
 */
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { packageRoot } from './paths.js'

export interface PythonCommand {
  cmd: string
  args: string[]
}

export interface PythonRunResult {
  ok: boolean
  stdout: string
  stderr: string
}

export const PYTHON_CANDIDATES: readonly PythonCommand[] = [
  { cmd: 'python3', args: [] },
  { cmd: '/usr/bin/python3', args: [] },
  { cmd: 'python', args: [] },
  { cmd: 'py', args: ['-3'] },
]

export function runOne(cmd: string, args: readonly string[], timeoutMs: number): Promise<PythonRunResult> {
  return new Promise((resolvePromise) => {
    // maxBuffer 显式放宽（默认 1MB）：--check / 渲染 / 契约解析输出超长时不至于误判失败
    // Windows 管道下 Python 默认按控制台代码页（GBK）输出，Node 按 UTF-8 解码会乱码：
    // 强制子进程 UTF-8（报告文案 / 契约 JSON 里的中文才读得对）
    const env = { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }
    execFile(cmd, [...args], { timeout: timeoutMs, cwd: packageRoot, maxBuffer: 10 * 1024 * 1024, env }, (error, stdout, stderr) => {
      resolvePromise({ ok: !error, stdout: String(stdout ?? ''), stderr: String(stderr ?? error?.message ?? '') })
    })
  })
}

/** 依次探测候选 Python，返回第一个可执行者。 */
export async function findPython(): Promise<PythonCommand | null> {
  for (const candidate of PYTHON_CANDIDATES) {
    const probe = await runOne(candidate.cmd, [...candidate.args, '--version'], 10_000)
    if (probe.ok && /python/i.test(probe.stdout + probe.stderr)) return candidate
  }
  return null
}

/**
 * 找第一个「能 import 指定模块」的解释器（如质检脚本需要 pptx）。
 * 与 findPython 分开：生成/渲染有自己的 venv 回落逻辑，质检门只认能跑脚本的解释器。
 */
export async function findPythonFor(modules: readonly string[]): Promise<PythonCommand | null> {
  const probeCode = modules.map(module => 'import ' + module).join('; ')
  for (const candidate of PYTHON_CANDIDATES) {
    const version = await runOne(candidate.cmd, [...candidate.args, '--version'], 10_000)
    if (!version.ok) continue
    const probe = await runOne(candidate.cmd, [...candidate.args, '-c', probeCode], 20_000)
    if (probe.ok) return candidate
  }
  return null
}

/**
 * 插件私有 venv 回落位：<QILIN_HOME|DSH_HOME|~/.dsh>/venvs/dsh-super-ppts/<解释器>。
 * ppts_check / vi_build 安装指引会把 pptx_designer 装进这个 venv——PATH 上的解释器
 * 都 import 不了引擎时，这里只要存在即可用。home 在调用时解析（测试可改 env）。
 * venv 内解释器位置随平台：Windows 是 Scripts/python.exe，POSIX 是 bin/python
 * （`python -m venv` 在两边的目录布局不同；写死 bin/python 会让 Windows 永远回落失败）。
 */
export const VENV_PYTHON_REL: readonly string[] = process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python']

export function engineVenvPython(home?: string): string {
  const root = home !== undefined && home.trim() !== ''
    ? resolve(home)
    : (() => {
      const fromEnv = process.env.QILIN_HOME ?? process.env.DSH_HOME
      if (fromEnv !== undefined && fromEnv.trim().length > 0) return resolve(fromEnv)
      return join(homedir(), '.dsh')
    })()
  return join(root, 'venvs', 'dsh-super-ppts', ...VENV_PYTHON_REL)
}

/**
 * 引擎解释器解析（vi_build / 需要 pptx_designer 的生成路径专用）：
 * ① 先按 findPythonFor(['pptx','pptx_designer']) 探测 PATH 候选；
 * ② 都不行时回落插件私有 venv（存在即可用——装没装引擎由脚本自身的报错暴露）。
 */
export async function findEnginePython(): Promise<PythonCommand | null> {
  const probed = await findPythonFor(['pptx', 'pptx_designer'])
  if (probed !== null) return probed
  const fallback = engineVenvPython()
  if (existsSync(fallback)) return { cmd: fallback, args: [] }
  return null
}

/**
 * pptx 质检/契约/备注解释器解析（只需 python-pptx，不需要引擎）：
 * ① 先按 findPythonFor(['pptx']) 探测 PATH 候选；
 * ② 都不行时回落插件私有 venv（存在即可用——缺依赖由脚本自身报错暴露）。
 * 只把 python-pptx 装进插件 venv 的机器上，PATH 探测会落空，必须走 venv 回落。
 */
export async function findPptxPython(): Promise<PythonCommand | null> {
  const probed = await findPythonFor(['pptx'])
  if (probed !== null) return probed
  const fallback = engineVenvPython()
  if (existsSync(fallback)) return { cmd: fallback, args: [] }
  return null
}

/** 用已解析的解释器执行脚本（args 不含解释器自身）。 */
export function runPython(python: PythonCommand, args: readonly string[], timeoutMs: number): Promise<PythonRunResult> {
  return runOne(python.cmd, [...python.args, ...args], timeoutMs)
}
