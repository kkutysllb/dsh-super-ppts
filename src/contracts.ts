/**
 * 模板排版契约（host 侧，零 npm 依赖）。
 *
 * 真源是 template_spec.py 从模板 .pptx 文字里解析出的 levelRules；本模块负责：
 * - 归一化：层级→role、字体别名、中文色名→hex、声明级/观察级；
 * - 缓存：<STORE_ROOT>/template-contracts/<templateId>.json（含源文件 hash）；
 * - 失效：模板文件 hash 变化即重新解析；
 * - 语义：状态 parsed / pending / missing / ambiguous / stale，缺失不静默回落。
 *
 * 业务门（ppts_task done）只接受 parsed 契约；其余状态必须给用户可执行的错误。
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { packageRoot } from './paths.js'
import { STORE_ROOT, type TemplateRecord } from './templates.js'
import { findPptxPython, runPython } from './python.js'

export type ContractStatus = 'pending' | 'parsed' | 'missing' | 'ambiguous' | 'stale' | 'free'

export interface ContractLevel {
  level: string
  role: string
  font?: string
  sizePt?: number
  lineSpacing?: number
  color?: string
  bold?: boolean
  enforced: boolean
  source: 'file' | 'observed' | 'user'
}

export interface ContractConstraint {
  text: string
  source: 'description' | 'style-notes'
}

export interface TemplateContract {
  schemaVersion: 1
  templateId: string
  sourceHash: string
  parsedAt: string
  status: ContractStatus
  /** enforce=按规则严格校验；free=用户显式选择自由设计（只跑通用结构/排版门）。 */
  mode?: 'enforce' | 'free'
  levels: ContractLevel[]
  constraints: ContractConstraint[]
  observed: { fonts: string[]; sizesPt: number[] }
  tolerances: { sizePt: number; colorDeltaE: number; lineSpacing: number }
  enforcement: { declared: 'strict'; observed: 'advisory'; exemptRatioWarn: number }
  error?: string
}

export interface TemplateSpec {
  ok: boolean
  levelRules: Array<{ level?: string; font?: string; sizePt?: number; lineSpacing?: number; color?: string; source?: string }>
  observed?: { fonts?: Record<string, number>; sizesPt?: Record<string, number>; minSizePt?: number }
  error?: string
}

export interface EnsureContractDeps {
  runSpec?: (file: string) => Promise<TemplateSpec>
}

const TEMPLATE_SPEC_SCRIPT = join(packageRoot, 'skills', 'ppts-pptx', 'scripts', 'template_spec.py')
const CONTRACTS_DIR = join(STORE_ROOT, 'template-contracts')
const TEMPLATE_ID_RE = /^[a-z0-9]{3,64}$/i

const FONT_ALIASES: Record<string, string> = {
  '雅黑': '微软雅黑',
  '微软雅黑': '微软雅黑',
  'microsoft yahei': '微软雅黑',
  'msyh': '微软雅黑',
  '宋体': '宋体',
  'simsun': '宋体',
  'arial': 'Arial',
  'calibri': 'Calibri',
  '等线': '等线',
  'dengxian': '等线',
}

const COLOR_NAMES: Record<string, string> = {
  '黑色': '#000000',
  '白色': '#FFFFFF',
  '深红': '#8B0000',
  '红色': '#FF0000',
  '深蓝': '#00008B',
  '蓝色': '#0000FF',
  '绿色': '#00B050',
  '黄色': '#FFFF00',
  '橙色': '#FFA500',
  '紫色': '#800080',
  '灰色': '#808080',
  '深灰': '#404040',
  '浅灰': '#D9D9D9',
}

const ROLE_BY_LABEL: Record<string, string> = {
  '顶部标题': 'title',
  '标题': 'title',
  '一级标题': 'title',
  '副标题': 'subtitle',
  '正文': 'body',
  '内容': 'body',
  '综述内容': 'body',
  '注释': 'footnote',
  '页脚': 'footnote',
  '来源': 'footnote',
  '页码': 'page-number',
  '图表标签': 'chart-label',
}

export function normalizeFont(value: string | undefined): string | undefined {
  if (typeof value !== 'string') return undefined
  const key = value.trim()
  if (key === '') return undefined
  return FONT_ALIASES[key] ?? FONT_ALIASES[key.toLowerCase()] ?? key
}

export function normalizeColor(value: string | undefined): string | undefined {
  if (typeof value !== 'string') return undefined
  const key = value.trim()
  if (key === '') return undefined
  const named = COLOR_NAMES[key]
  if (named !== undefined) return named
  const hex = key.startsWith('#') ? key.slice(1) : key
  return /^[0-9a-f]{6}$/i.test(hex) ? '#' + hex.toUpperCase() : undefined
}

function roleFor(level: string | undefined, index: number): string {
  const label = typeof level === 'string' ? level.trim() : ''
  const mapped = ROLE_BY_LABEL[label]
  if (mapped !== undefined) return mapped
  if (label !== '') return 'custom:' + label.replace(/[^a-z0-9\u4e00-\u9fa5]+/gi, '-').slice(0, 40)
  return 'custom:level-' + String(index + 1)
}

/** 把「模板描述 + 风格备注」拆成逐条硬性约束（tools.ts 与契约共用唯一实现）。 */
export function constraintsFrom(description?: string, styleNotes?: string): ContractConstraint[] {
  const out: ContractConstraint[] = []
  for (const [source, text] of [['description', description], ['style-notes', styleNotes]] as const) {
    if (typeof text !== 'string') continue
    for (const piece of text.split(/[。；;\n]+/)) {
      const item = piece.trim().replace(/^[，,、:：\s]+/, '')
      if (item.length >= 2) out.push({ text: item, source })
    }
  }
  return out
}

export function contractFile(templateId: string): string {
  const id = String(templateId ?? '').trim()
  if (!TEMPLATE_ID_RE.test(id)) throw new Error('非法模板 id：' + id)
  return join(CONTRACTS_DIR, id + '.json')
}

/** 契约内容指纹（不含 parsedAt）：模板规则/模式变化时用于让旧门证据失效。 */
export function contractContentHash(contract: TemplateContract): string {
  const basis = {
    schemaVersion: contract.schemaVersion,
    templateId: contract.templateId,
    sourceHash: contract.sourceHash,
    status: contract.status,
    mode: contract.mode ?? 'enforce',
    levels: contract.levels.map(level => ({
      level: level.level,
      role: level.role,
      font: level.font ?? null,
      sizePt: level.sizePt ?? null,
      lineSpacing: level.lineSpacing ?? null,
      color: level.color ?? null,
      bold: level.bold ?? null,
      enforced: level.enforced,
      source: level.source,
    })),
    constraints: contract.constraints.map(item => ({ text: item.text, source: item.source })),
    tolerances: contract.tolerances,
    enforcement: contract.enforcement,
  }
  return 'sha256:' + createHash('sha256').update(JSON.stringify(basis)).digest('hex')
}

export function readContract(templateId: string): TemplateContract | null {
  let file: string
  try {
    file = contractFile(templateId)
  } catch {
    return null
  }
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8'))
    if (raw === null || typeof raw !== 'object') return null
    if (raw.schemaVersion !== 1 || typeof raw.status !== 'string' || !Array.isArray(raw.levels)) return null
    return raw as TemplateContract
  } catch {
    return null
  }
}

function writeContract(contract: TemplateContract): void {
  mkdirSync(CONTRACTS_DIR, { recursive: true })
  const file = contractFile(contract.templateId)
  const tmp = file + '.tmp'
  writeFileSync(tmp, JSON.stringify(contract, null, 2) + '\n', 'utf8')
  renameSync(tmp, file)
}

function sourceHashOf(file: string): string {
  return 'sha256:' + createHash('sha256').update(readFileSync(file)).digest('hex')
}

export function normalizeSpec(input: {
  templateId: string
  sourceHash: string
  spec: TemplateSpec
  description?: string
  styleNotes?: string
}): TemplateContract {
  const base: TemplateContract = {
    schemaVersion: 1,
    templateId: input.templateId,
    sourceHash: input.sourceHash,
    parsedAt: new Date().toISOString(),
    status: 'parsed',
    mode: 'enforce',
    levels: [],
    constraints: constraintsFrom(input.description, input.styleNotes),
    observed: {
      fonts: Object.keys(input.spec?.observed?.fonts ?? {}),
      sizesPt: Object.keys(input.spec?.observed?.sizesPt ?? {})
        .map((key) => Number(key))
        .filter((value) => Number.isFinite(value)),
    },
    tolerances: { sizePt: 0.5, colorDeltaE: 3, lineSpacing: 0.05 },
    enforcement: { declared: 'strict', observed: 'advisory', exemptRatioWarn: 0.15 },
  }

  const rules = Array.isArray(input.spec?.levelRules) ? input.spec.levelRules : []
  if (input.spec?.ok === false || rules.length === 0) {
    base.status = 'missing'
    base.error = input.spec?.error ?? '模板没有可读的分层排版规则'
    return base
  }

  const seen = new Map<string, number>()
  const levels: ContractLevel[] = []
  rules.forEach((rule, index) => {
    const role = roleFor(rule.level, index)
    const sizePt = typeof rule.sizePt === 'number' && Number.isFinite(rule.sizePt) ? rule.sizePt : undefined
    const previous = seen.get(role)
    if (previous !== undefined && sizePt !== undefined && Math.abs(previous - sizePt) > 0.01) {
      base.status = 'ambiguous'
      base.error = '层级「' + String(rule.level ?? role) + '」出现冲突字号：' + previous + ' / ' + sizePt
    }
    if (sizePt !== undefined) seen.set(role, sizePt)
    levels.push({
      level: String(rule.level ?? role),
      role,
      font: normalizeFont(rule.font),
      sizePt,
      lineSpacing: typeof rule.lineSpacing === 'number' ? rule.lineSpacing : undefined,
      color: normalizeColor(rule.color),
      enforced: true,
      source: 'file',
    })
  })

  if (levels.every((level) => level.sizePt === undefined && level.font === undefined && level.color === undefined)) {
    base.status = 'missing'
    base.error = '模板规则没有可判定的字体/字号/颜色'
    return base
  }
  base.levels = levels
  return base
}

async function defaultRunSpec(file: string): Promise<TemplateSpec> {
  const python = await findPptxPython()
  if (python === null) throw new Error('未找到可导入 python-pptx 的 Python 3（已尝试 PATH 候选与插件 venv 回落）')
  const result = await runPython(python, [TEMPLATE_SPEC_SCRIPT, file, '--json'], 120_000)
  if (!result.ok) throw new Error('template_spec 失败：' + (result.stderr || result.stdout).slice(0, 2000))
  try {
    return JSON.parse(result.stdout) as TemplateSpec
  } catch (error) {
    throw new Error('template_spec 输出不是 JSON：' + String((error as Error)?.message ?? error))
  }
}

export async function ensureContract(record: TemplateRecord, deps: EnsureContractDeps = {}): Promise<TemplateContract> {
  if (!existsSync(record.file)) {
    const missing: TemplateContract = {
      schemaVersion: 1,
      templateId: record.id,
      sourceHash: '',
      parsedAt: new Date().toISOString(),
      status: 'missing',
      levels: [],
      constraints: constraintsFrom(record.description),
      observed: { fonts: [], sizesPt: [] },
      tolerances: { sizePt: 0.5, colorDeltaE: 3, lineSpacing: 0.05 },
      enforcement: { declared: 'strict', observed: 'advisory', exemptRatioWarn: 0.15 },
      error: '模板文件不存在：' + record.file,
    }
    writeContract(missing)
    return missing
  }

  const sourceHash = sourceHashOf(record.file)
  const cached = readContract(record.id)
  if (cached !== null && (cached.status === 'parsed' || cached.status === 'free') && cached.sourceHash === sourceHash) return cached

  let spec: TemplateSpec
  try {
    spec = await (deps.runSpec ?? defaultRunSpec)(record.file)
  } catch (error) {
    const failed: TemplateContract = {
      schemaVersion: 1,
      templateId: record.id,
      sourceHash,
      parsedAt: new Date().toISOString(),
      status: 'missing',
      levels: [],
      constraints: constraintsFrom(record.description),
      observed: { fonts: [], sizesPt: [] },
      tolerances: { sizePt: 0.5, colorDeltaE: 3, lineSpacing: 0.05 },
      enforcement: { declared: 'strict', observed: 'advisory', exemptRatioWarn: 0.15 },
      error: String((error as Error)?.message ?? error),
    }
    writeContract(failed)
    return failed
  }

  const contract = normalizeSpec({
    templateId: record.id,
    sourceHash,
    spec,
    description: record.description,
  })
  writeContract(contract)
  return contract
}

/* ── 用户裁决：手填层级规则 / 显式自由设计 ── */

export interface UserContractInput {
  mode?: 'enforce' | 'free'
  levels?: unknown[]
}

function normalizeUserLevel(raw: unknown, index: number): ContractLevel {
  if (raw === null || typeof raw !== 'object') throw new Error('levels[' + index + '] 必须是对象')
  const item = raw as Record<string, unknown>
  const levelName = typeof item.level === 'string' && item.level.trim() !== '' ? item.level.trim().slice(0, 80) : '层级 ' + (index + 1)
  const roleText = typeof item.role === 'string' ? item.role.trim() : ''
  const role = roleText !== '' && /^[a-z0-9][a-z0-9:_-]*$/i.test(roleText) ? roleText : roleFor(levelName, index)
  const font = normalizeFont(typeof item.font === 'string' ? item.font : undefined)
  const sizeRaw = item.sizePt
  const sizePt = typeof sizeRaw === 'number' && Number.isFinite(sizeRaw) && sizeRaw > 0 && sizeRaw <= 400 ? sizeRaw : undefined
  if (sizeRaw !== undefined && sizeRaw !== null && sizePt === undefined) throw new Error('levels[' + index + '].sizePt 必须是 0–400 的数字')
  const spacingRaw = item.lineSpacing
  const lineSpacing = typeof spacingRaw === 'number' && Number.isFinite(spacingRaw) && spacingRaw > 0 && spacingRaw <= 10 ? spacingRaw : undefined
  if (spacingRaw !== undefined && spacingRaw !== null && lineSpacing === undefined) throw new Error('levels[' + index + '].lineSpacing 必须是 0–10 的数字')
  const colorRaw = typeof item.color === 'string' ? item.color : undefined
  const color = normalizeColor(colorRaw)
  if (colorRaw !== undefined && colorRaw.trim() !== '' && color === undefined) throw new Error('levels[' + index + '].color 无法归一化：' + colorRaw)
  if (font === undefined && sizePt === undefined && lineSpacing === undefined && color === undefined) {
    throw new Error('levels[' + index + '] 至少要给出 font / sizePt / lineSpacing / color 之一')
  }
  return { level: levelName, role, font, sizePt, lineSpacing, color, enforced: true, source: 'user' }
}

/** 写入用户裁决后的契约（source=user 或 status=free）。写前校验模板文件存在。 */
export function writeUserContract(record: TemplateRecord, input: UserContractInput): TemplateContract {
  if (!existsSync(record.file)) throw new Error('模板文件不存在：' + record.file)
  const sourceHash = sourceHashOf(record.file)
  const existing = readContract(record.id)
  const base: TemplateContract = {
    schemaVersion: 1,
    templateId: record.id,
    sourceHash,
    parsedAt: new Date().toISOString(),
    status: 'parsed',
    mode: 'enforce',
    levels: existing?.levels ?? [],
    constraints: existing?.constraints ?? constraintsFrom(record.description),
    observed: existing?.observed ?? { fonts: [], sizesPt: [] },
    tolerances: existing?.tolerances ?? { sizePt: 0.5, colorDeltaE: 3, lineSpacing: 0.05 },
    enforcement: existing?.enforcement ?? { declared: 'strict', observed: 'advisory', exemptRatioWarn: 0.15 },
  }
  if (input.mode === 'free') {
    const contract: TemplateContract = { ...base, status: 'free', mode: 'free', levels: [], error: undefined }
    writeContract(contract)
    return contract
  }
  if (!Array.isArray(input.levels) || input.levels.length === 0) {
    throw new Error('levels 必须是非空的层级规则数组（或 mode=free 选择自由设计）')
  }
  if (input.levels.length > 60) throw new Error('levels 最多 60 条')
  const levels = input.levels.map((raw, index) => normalizeUserLevel(raw, index))
  const contract: TemplateContract = { ...base, status: 'parsed', mode: 'enforce', levels, error: undefined }
  writeContract(contract)
  return contract
}
