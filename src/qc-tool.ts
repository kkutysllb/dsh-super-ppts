/**
 * ppts_qc：一次调用跑 PPTX 三道机器门（结构 → 排版 → 模板一致性）。
 * 复用 qc.ts 的 runPptxQc（与 ppts_task done / Job 流水线同一 runner），不复制检查逻辑。
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { runPptxQc, type QcResult } from './qc.js'
import type { TemplateContract } from './contracts.js'
import { definePptsTool, jsonRender, asRecord, isNonEmptyString, type DshToolDefinition } from './tool-utils.js'

export const QC_TOOL_CODES = ['bad-args', 'not-found', 'python-missing', 'missing-dependency', 'qc-blocked', 'io-error'] as const

export interface PptsQcParams {
  /** 待检查的 .pptx 绝对路径（或相对当前工作目录）。 */
  pptxPath: string
  /** 可选：模板契约 JSON 路径；给了就跑模板一致性门（并派生 typography spec）。 */
  contractPath?: string
  /** 可选：template_spec.py 产出的 JSON 路径（直接喂给 check_typography --spec）。 */
  specPath?: string
  /** 可选：排版最小字号阈值（pt，>0）。 */
  minSizePt?: number
  /** 可选：字体白名单（单个或多个，逗号分隔）。 */
  font?: string
  /** 可选：允许的最大配色数（正整数）。 */
  maxColors?: number
}

export interface PptsQcCheck {
  id: string
  status: string
  blockers: unknown[]
  reportPath: string
}

export interface PptsQcResult {
  ok: boolean
  code?: string
  message: string
  checks: PptsQcCheck[]
  blockers?: unknown[]
  reports: string[]
  slideCount?: number
}

export interface PptsQcDeps {
  /** 注入 runner（测试用）；缺省 qc.ts 的 runPptxQc。 */
  runQc?: (input: Parameters<typeof runPptxQc>[0]) => Promise<QcResult>
}

function readContractPath(contractPath: string): { contract?: TemplateContract; error?: { code: string; message: string } } {
  const file = resolve(contractPath)
  if (!existsSync(file) || !statSync(file).isFile()) {
    return { error: { code: 'not-found', message: '契约文件不存在：' + file } }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    return { error: { code: 'bad-args', message: '契约文件不是可读 JSON：' + String((error as Error)?.message ?? error) } }
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { error: { code: 'bad-args', message: '契约文件必须是 JSON 对象：' + file } }
  }
  const record = parsed as Record<string, unknown>
  if (record.schemaVersion !== 1 || typeof record.status !== 'string' || !Array.isArray(record.levels)) {
    return { error: { code: 'bad-args', message: '契约文件缺少 schemaVersion/status/levels（不是 template_contract）：' + file } }
  }
  return { contract: record as unknown as TemplateContract }
}

function readSpecPath(specPath: string): { error?: { code: string; message: string } } {
  const file = resolve(specPath)
  if (!existsSync(file) || !statSync(file).isFile()) {
    return { error: { code: 'not-found', message: 'spec 文件不存在：' + file } }
  }
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'))
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { error: { code: 'bad-args', message: 'spec 文件必须是 JSON 对象：' + file } }
    }
  } catch (error) {
    return { error: { code: 'bad-args', message: 'spec 文件不是可读 JSON：' + String((error as Error)?.message ?? error) } }
  }
  return {}
}

function emptyFailure(code: string, message: string, reports: string[] = []): PptsQcResult {
  return { ok: false, code, message, checks: [], reports }
}

/** 核心实现（deps 可注入；execute 用缺省 deps）。 */
export async function runQcTool(params: PptsQcParams, deps: PptsQcDeps = {}): Promise<PptsQcResult> {
  const raw = asRecord(params)
  if (!isNonEmptyString(raw.pptxPath)) return emptyFailure('bad-args', 'pptxPath 必填（待检查的 .pptx 路径）')
  const pptxPath = resolve(raw.pptxPath)
  if (!existsSync(pptxPath) || !statSync(pptxPath).isFile()) {
    return emptyFailure('not-found', 'PPTX 文件未找到：' + pptxPath)
  }
  if (extname(pptxPath).toLowerCase() !== '.pptx') {
    return emptyFailure('bad-args', '不是 .pptx 文件：' + pptxPath + '（ppts_qc 只检查 PPTX）')
  }
  let contract: TemplateContract | null = null
  if (raw.contractPath !== undefined) {
    if (!isNonEmptyString(raw.contractPath)) return emptyFailure('bad-args', 'contractPath 必须是非空字符串')
    const loaded = readContractPath(raw.contractPath)
    if (loaded.error !== undefined) return emptyFailure(loaded.error.code, loaded.error.message)
    contract = loaded.contract ?? null
  }
  let specPath: string | undefined
  if (raw.specPath !== undefined) {
    if (!isNonEmptyString(raw.specPath)) return emptyFailure('bad-args', 'specPath 必须是非空字符串')
    const spec = readSpecPath(raw.specPath)
    if (spec.error !== undefined) return emptyFailure(spec.error.code, spec.error.message)
    specPath = resolve(raw.specPath)
  }
  let minSizePt: number | undefined
  if (raw.minSizePt !== undefined) {
    const value = Number(raw.minSizePt)
    if (typeof raw.minSizePt !== 'number' || !Number.isFinite(value) || value <= 0) {
      return emptyFailure('bad-args', 'minSizePt 必须是 >0 的数字（pt）')
    }
    minSizePt = value
  }
  let fonts: string[] | undefined
  if (raw.font !== undefined) {
    if (typeof raw.font !== 'string') return emptyFailure('bad-args', 'font 必须是字符串（多个用逗号分隔）')
    fonts = raw.font.split(/[,，]/).map(item => item.trim()).filter(item => item !== '')
    if (fonts.length === 0) return emptyFailure('bad-args', 'font 不能为空字符串')
  }
  let maxColors: number | undefined
  if (raw.maxColors !== undefined) {
    const value = Number(raw.maxColors)
    if (typeof raw.maxColors !== 'number' || !Number.isInteger(value) || value < 1) {
      return emptyFailure('bad-args', 'maxColors 必须是 ≥1 的整数')
    }
    maxColors = value
  }
  const qcDir = join(dirname(pptxPath), 'qc_review')
  const runner = deps.runQc ?? runPptxQc
  let qc: QcResult
  try {
    qc = await runner({
      deckPath: pptxPath,
      contract,
      qcDir,
      ...(specPath !== undefined ? { specPath } : {}),
      ...(minSizePt !== undefined ? { minSizePt } : {}),
      ...(fonts !== undefined ? { fonts } : {}),
      ...(maxColors !== undefined ? { maxColors } : {}),
    })
  } catch (error) {
    return emptyFailure('io-error', '机器质检执行失败：' + String((error as Error)?.message ?? error))
  }
  const checks: PptsQcCheck[] = qc.checks.map(check => ({
    id: check.id,
    status: check.status,
    blockers: Array.isArray(check.blockers) ? check.blockers : [],
    reportPath: check.reportPath,
  }))
  if (qc.error !== undefined) {
    const code = /Python/i.test(qc.error) ? 'python-missing' : 'io-error'
    return { ok: false, code, message: qc.error, checks, reports: qc.reports, ...(qc.slideCount !== undefined ? { slideCount: qc.slideCount } : {}) }
  }
  const slideCount = qc.slideCount !== undefined ? { slideCount: qc.slideCount } : {}
  if (!qc.ok) {
    return {
      ok: false,
      code: 'qc-blocked',
      message: '机器门未通过：' + String(qc.blockers.length) + ' 项。请按 blockers 修正生成脚本后重跑。',
      checks,
      blockers: qc.blockers,
      reports: qc.reports,
      ...slideCount,
    }
  }
  return {
    ok: true,
    message: '机器门通过（' + String(checks.length) + ' 项）',
    checks,
    blockers: [],
    reports: qc.reports,
    ...slideCount,
  }
}

const outputSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    code: { type: 'string', enum: [...QC_TOOL_CODES], description: '失败码：qc-blocked=有检查项未过（按 blockers 返工）；其余见描述' },
    message: { type: 'string' },
    checks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'structure / typography / conformance' },
          status: { type: 'string', enum: ['PASS', 'FAIL', 'WARN', 'UNVERIFIED', 'ERROR'] },
          blockers: { type: 'array', items: { type: 'object' } },
          reportPath: { type: 'string' },
        },
        required: ['id', 'status', 'blockers', 'reportPath'],
        additionalProperties: true,
      },
    },
    blockers: { type: 'array', items: { type: 'object' }, description: '失败项原始结构（汇总），供修生成脚本' },
    reports: { type: 'array', items: { type: 'string' }, description: '本次门生成的报告/契约副本路径' },
    slideCount: { type: 'number', description: '结构报告解析出的幻灯片页数' },
  },
  required: ['ok', 'message', 'checks', 'reports'],
}

export const pptsQcTool: DshToolDefinition = definePptsTool({
  name: 'ppts_qc',
  description:
    '对已生成的 PPTX 跑机器质检：结构 validate_pptx → 排版 check_typography → 给了 contractPath 时模板一致性 check_template_conformance；' +
    '返回逐项 checks（{id,status,blockers[],reportPath}）、blockers 与 reports。生成后、登记产物或 done 前自检用；交付级任务须 ok:true，' +
    '未过返回 ok:false + code=qc-blocked（按 blockers 返工）。不替代 ppts_render 的逐页视觉复核。' +
    '失败 code：bad-args / not-found / python-missing / missing-dependency / qc-blocked / io-error。',
  parameters: {
    type: 'object',
    properties: {
      pptxPath: { type: 'string', description: '待检查的 .pptx 绝对路径（或相对当前工作目录）' },
      contractPath: { type: 'string', description: '可选：模板契约 JSON 路径；给了就跑模板一致性门（并派生排版 spec）' },
      specPath: { type: 'string', description: '可选：template_spec.py 产出的 JSON 路径（直接作为排版的 --spec）' },
      minSizePt: { type: 'number', description: '可选：排版最小字号阈值（pt，>0）；不给且无 spec 时用通用底线 8pt' },
      font: { type: 'string', description: '可选：字体白名单（多个用逗号分隔）' },
      maxColors: { type: 'number', description: '可选：允许的最大配色数（≥1 整数）' },
    },
    required: ['pptxPath'],
    additionalProperties: false,
  },
  output: { schema: outputSchema, render: jsonRender },
  timeoutMs: 600_000,
  execute: async (args: PptsQcParams) => runQcTool(args),
})
