/**
 * PPTX 机器门执行器（host 侧）：结构 → 排版 → 模板一致性。
 *
 * 从 tools.ts 抽出，供 ppts_task done 与 Job 流水线共用，避免两份脚本参数漂移。
 * 只做「跑固定脚本 + 落报告 + 汇总 checks/blockers」，不读 Agent 自述。
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { packageRoot } from './paths.js'
import { findPptxPython, runPython, type PythonCommand } from './python.js'
import type { TemplateContract } from './contracts.js'

export const VALIDATE_SCRIPT = join(packageRoot, 'skills', 'ppts-pptx', 'scripts', 'validate_pptx.py')
export const TYPOGRAPHY_SCRIPT = join(packageRoot, 'skills', 'ppts-pptx', 'scripts', 'check_typography.py')
export const CONFORMANCE_SCRIPT = join(packageRoot, 'skills', 'ppts-pptx', 'scripts', 'check_template_conformance.py')

export type QcCheckStatus = 'PASS' | 'FAIL' | 'UNVERIFIED' | 'WARN' | 'ERROR'

export interface QcCheck {
  id: string
  status: QcCheckStatus
  reportPath: string
  detail?: string
  /** 该检查项的失败条目（与 QcResult.blockers 同一份；PASS 时为空数组）。 */
  blockers: unknown[]
}

export interface QcResult {
  ok: boolean
  checks: QcCheck[]
  blockers: unknown[]
  reports: string[]
  error?: string
  /** 结构报告解析出的幻灯片页数（供 G4 PNG 数量核对）。 */
  slideCount?: number
}

/** 内置模板/无模板的通用排版门：只卡明显不可读的极小字号，不做字体白名单。 */
export const GENERIC_MIN_SIZE_PT = 8

export interface QcRunDeps {
  python?: PythonCommand
  runCheck?: (python: PythonCommand, script: string, args: string[], timeoutMs: number) => Promise<{ ok: boolean; stdout: string; stderr: string }>
}

function parseJsonReport(text: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(text)
    return parsed !== null && typeof parsed === 'object' ? parsed as Record<string, unknown> : null
  } catch {
    return null
  }
}

function failedItems(report: Record<string, unknown> | null, statuses: readonly string[]): unknown[] {
  const items = report !== null && Array.isArray(report.items) ? report.items : []
  return items.filter(item => item !== null && typeof item === 'object' && statuses.includes(String((item as { status?: unknown }).status)))
}

/**
 * 对一个 PPTX 跑三道机器门。qcDir 由调用方给出（task 或 job 的证据目录）。
 * 任何脚本失败/报告不可读 → ERROR，不静默 PASS。
 */
export async function runPptxQc(input: {
  deckPath: string
  /** 用户模板契约；builtin/无模板/自由设计传 null → 只跑结构 + 通用排版门。 */
  contract?: TemplateContract | null
  qcDir: string
  deps?: QcRunDeps
  genericMinSizePt?: number
  /** 直接指定 template_spec JSON 路径（typography --spec）；与 contract 的 spec 派生二选一。 */
  specPath?: string
  /** typography 阈值覆写（ppts_qc）：最小字号/字体白名单/最大配色数。 */
  minSizePt?: number
  fonts?: string[]
  maxColors?: number
}): Promise<QcResult> {
  const deps = input.deps ?? {}
  const python = deps.python ?? await findPptxPython()
  if (python === null) {
    return { ok: false, checks: [], blockers: [], reports: [], error: '未找到可导入 python-pptx 的 Python 3（已尝试 PATH 候选与插件 venv 回落）' }
  }
  mkdirSync(input.qcDir, { recursive: true })
  const contract = input.contract ?? null
  const reports: string[] = []
  let contractPath = ''
  let typographySpecPath = input.specPath !== undefined && input.specPath.trim() !== '' ? input.specPath : ''
  if (contract !== null) {
    contractPath = join(input.qcDir, 'contract.json')
    writeFileSync(contractPath, JSON.stringify(contract, null, 2) + '\n', 'utf8')
    reports.push(contractPath)
    if (typographySpecPath === '') {
      typographySpecPath = join(input.qcDir, 'typography-spec.json')
      writeFileSync(typographySpecPath, JSON.stringify({
        levelRules: contract.levels.map(level => ({
          level: level.level, font: level.font, sizePt: level.sizePt,
          lineSpacing: level.lineSpacing, color: level.color,
        })),
      }, null, 2) + '\n', 'utf8')
      reports.push(typographySpecPath)
    }
  }

  const runCheck = deps.runCheck ?? ((cmd: PythonCommand, script: string, args: string[], timeoutMs: number) => runPython(cmd, [script, ...args], timeoutMs))
  const typographyArgs: string[] = [input.deckPath]
  if (typographySpecPath !== '') typographyArgs.push('--spec', typographySpecPath)
  if (typeof input.minSizePt === 'number' && Number.isFinite(input.minSizePt)) {
    typographyArgs.push('--min-size-pt', String(input.minSizePt))
  } else if (typographySpecPath === '') {
    typographyArgs.push('--min-size-pt', String(input.genericMinSizePt ?? GENERIC_MIN_SIZE_PT))
  }
  for (const font of input.fonts ?? []) {
    if (typeof font === 'string' && font.trim() !== '') typographyArgs.push('--font', font.trim())
  }
  if (typeof input.maxColors === 'number' && Number.isFinite(input.maxColors)) {
    typographyArgs.push('--max-colors', String(input.maxColors))
  }
  typographyArgs.push('--json')
  const specs: Array<{ id: string; script: string; args: string[]; failStatuses: readonly string[] }> = [
    { id: 'structure', script: VALIDATE_SCRIPT, args: [input.deckPath, '--json'], failStatuses: ['FAIL'] },
    {
      id: 'typography', script: TYPOGRAPHY_SCRIPT,
      args: typographyArgs,
      failStatuses: ['FAIL'],
    },
  ]
  if (contract !== null) {
    specs.push({ id: 'conformance', script: CONFORMANCE_SCRIPT, args: [input.deckPath, '--contract', contractPath, '--json'], failStatuses: ['FAIL', 'UNVERIFIED'] })
  }
  const checks: QcCheck[] = []
  const blockers: unknown[] = []
  let slideCount: number | undefined
  for (const spec of specs) {
    const result = await runCheck(python, spec.script, spec.args, 180_000)
    const reportPath = join(input.qcDir, spec.id + '.json')
    writeFileSync(reportPath, result.stdout, 'utf8')
    reports.push(reportPath)
    const parsed = parseJsonReport(result.stdout)
    if (spec.id === 'structure' && parsed !== null && slideCount === undefined) {
      const items = Array.isArray(parsed.items) ? parsed.items : []
      for (const item of items) {
        const record = item !== null && typeof item === 'object' ? item as { check?: unknown; detail?: unknown } : {}
        const text = String(record.check ?? '') + ' ' + String(record.detail ?? '')
        const match = /幻灯片部件\s*(\d+)\s*页/.exec(text)
        if (match) { slideCount = Number(match[1]); break }
      }
    }
    if (!result.ok || parsed === null || parsed.ok === false) {
      const items = failedItems(parsed, spec.failStatuses)
      const checkBlockers: unknown[] = items.length > 0
        ? items
        : [{ check: spec.id, detail: (result.stderr || result.stdout || '检查失败').slice(0, 2000) }]
      blockers.push(...checkBlockers)
      checks.push({ id: spec.id, status: parsed === null ? 'ERROR' : 'FAIL', reportPath, blockers: checkBlockers })
    } else {
      checks.push({ id: spec.id, status: 'PASS', reportPath, blockers: [] })
    }
  }
  return { ok: blockers.length === 0, checks, blockers, reports, ...(slideCount !== undefined ? { slideCount } : {}) }
}
