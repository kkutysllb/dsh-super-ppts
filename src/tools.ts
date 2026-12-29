/**
 * dsh-super-ppts 原生 Agent 工具（host 侧）。
 *
 * 工具面与技能层分工：工具只做查询/状态桥/机器执行，生成工作流由技能层编排。
 * - ppts_check     ：环境自检（Python 3 / pptx-designer / 渲染链）。
 * - ppts_render    ：PPTX → PDF → PNG 渲染验收（复用 render.ts 的 renderPptxDeck）。
 * - ppts_templates ：模板库/偏好/画像/推荐（设置页数据的 agent 侧读取面）。
 * - ppts_contract  ：未转换上传模板的排版契约（只读/物化）。
 * - ppts_task      ：演示任务状态桥（阶段/大纲闸门/产物/失败/完成门）。
 * - ppts_job       ：Job 流水线工单桥（plan/claim/complete/fail/artifact/get）。
 * （ppts_qc / ppts_speaker_notes 见 qc-tool.ts / speaker-notes.ts，同经 index.ts 注册。）
 *
 * 注册形态：dsh tools registry 的 raw definition（plain object，parameters 与
 * output.schema 均为 JSON Schema；output.render 返回 content-block 数组）。
 * 不 import @deepseek-ai/dsh-tools（defineTool）——保持零 npm 依赖红线。
 * 所有工具经 definePptsTool 封装：host:'independent'，execute 返回前按自身
 * output.schema 做无损净化（DSH 0.4 成功返回值契约，禁 undefined / 容器字段 null）。
 */
import { existsSync, statSync } from 'node:fs'
import { dirname, extname, resolve, sep } from 'node:path'
import { packageRoot } from './paths.js'
import {
  TemplateStoreError,
  loadRegistry,
  type PptsPrefs,
  type TemplateRecord,
} from './templates.js'
import { findBuiltinTemplate, loadBuiltinTemplates, type BuiltinTemplate } from './builtin-templates.js'
import { listUserPacks, userPackPackInfo, type UserPackSummary } from './userpacks.js'
import { findPython, runOne } from './python.js'
import { runPptxQc, type QcRunDeps } from './qc.js'
import { addJobArtifact, claimWorkOrder, completeWorkOrder, failWorkOrder, requireJob, setJobPlan } from './jobs.js'
import { contractFile, constraintsFrom, ensureContract, readContract, type TemplateContract } from './contracts.js'
import {
  TaskStoreError,
  addArtifact,
  appendEvent,
  requireTask,
  saveOutline,
  taskDir,
  type TaskRecord,
  setMaterialStatus,
  setStatus,
  summarizeHistory,
  updateTask,
  type OutlinePage,
  type TaskHistoryInsights,
  type TaskStatus,
} from './tasks.js'
import { renderPptxDeck } from './render.js'
import {
  definePptsTool,
  fail,
  jsonRender,
  asRecord,
  isNonEmptyString,
  type ErrorCode,
} from './tool-utils.js'

export { packageRoot }
export type { DshToolDefinition } from './tool-utils.js'
export { findPython } from './python.js'

const COMPILER_SCRIPT = resolve(packageRoot, 'compiler', 'build_pptx.py')

const TOOL_CODES = ['bad-args', 'not-found', 'state-conflict', 'missing-dependency', 'python-missing', 'qc-blocked', 'io-error'] as const

/* ── ppts_check：环境自检 ── */

export interface PptsCheckResult {
  ok: boolean
  code?: ErrorCode
  message: string
  report?: string
}

/** 环境自检：委托 compiler/build_pptx.py --check 输出统一报告。 */
export async function runCheck(): Promise<PptsCheckResult> {
  const python = await findPython()
  if (!python) {
    return fail('python-missing', '未找到可用的 Python 3（已尝试 py -3 / python3 / python）。请安装 Python 3.10+ 后重试。') as PptsCheckResult
  }
  if (!existsSync(COMPILER_SCRIPT)) {
    return fail('missing-dependency', '编译桥缺失：' + COMPILER_SCRIPT) as PptsCheckResult
  }
  const result = await runOne(python.cmd, [...python.args, COMPILER_SCRIPT, '--check'], 120_000)
  const report = (result.stdout + '\n' + result.stderr).trim()
  return {
    ok: result.ok,
    ...(result.ok ? {} : { code: 'missing-dependency' as const }),
    message: result.ok ? '环境自检完成' : '环境自检发现问题（详见 report，可按建议修复后重试）',
    report,
  }
}

/* ── ppts_render：渲染验收（复用 render.ts 的 renderPptxDeck） ── */

export interface PptsRenderParams {
  /** 待验收的 PPTX 绝对路径或相对当前工作目录的路径。 */
  pptxPath: string
  /** PNG 输出目录，缺省为 PPTX 同目录下 ./render_review/。 */
  outDir?: string
}

export interface PptsRenderResult {
  ok: boolean
  code?: ErrorCode
  message: string
  outDir?: string
  pdfPath?: string
  pngPaths?: string[]
  pageCount?: number
  output?: string
}

export interface PptsRenderDeps {
  /** 注入渲染器（测试用）；缺省 render.ts 的 renderPptxDeck。 */
  renderDeck?: typeof renderPptxDeck
}

/** 渲染验收：PPTX → PDF → PNG，供视觉复核与返工。 */
export async function runRender(params: PptsRenderParams, deps: PptsRenderDeps = {}): Promise<PptsRenderResult> {
  const raw = asRecord(params)
  if (!isNonEmptyString(raw.pptxPath)) return fail('bad-args', 'pptxPath 必填（待验收的 .pptx 路径）') as PptsRenderResult
  const pptxPath = resolve(raw.pptxPath)
  if (!existsSync(pptxPath) || !statSync(pptxPath).isFile()) {
    return fail('not-found', 'PPTX 文件未找到：' + pptxPath) as PptsRenderResult
  }
  if (extname(pptxPath).toLowerCase() !== '.pptx') {
    return fail('bad-args', '不是 .pptx 文件：' + pptxPath) as PptsRenderResult
  }
  // outDir 护栏（security-audit-host M5 纵深防御，起子进程前判定）：必须是
  // 已存在的目录。渲染文件名由 PPTX 基名决定（<base>.pdf/.png），输出位置
  // 本就是 Agent 的能力面（信任边界），这里收窄的是被诱导时的爆炸半径——
  // 不给「顺手在任意路径现造目录」留面（cron spool / autostart 之类敏感
  // 目录不会被现造）。缺省输出（PPTX 同目录 render_review/）不受影响。
  let outDir: string | null = null
  if (raw.outDir !== undefined) {
    if (!isNonEmptyString(raw.outDir)) return fail('bad-args', 'outDir 必须是非空字符串（已存在的目录）') as PptsRenderResult
    const candidate = resolve(raw.outDir)
    try {
      if (!statSync(candidate).isDirectory()) {
        return fail('bad-args', '输出目录不是目录：' + candidate + '（outDir 必须是已存在的目录）') as PptsRenderResult
      }
      outDir = candidate
    } catch {
      return fail('bad-args', '输出目录不存在：' + candidate + '（outDir 必须是已存在的目录，请先创建）') as PptsRenderResult
    }
  }
  const targetOut = outDir ?? resolve(dirname(pptxPath), 'render_review')
  const renderDeck = deps.renderDeck ?? renderPptxDeck
  let outcome: Awaited<ReturnType<typeof renderPptxDeck>>
  try {
    outcome = await renderDeck({ deckPath: pptxPath, outDir: targetOut })
  } catch (error) {
    return fail('io-error', '渲染失败：' + String((error as Error)?.message ?? error).slice(-500)) as PptsRenderResult
  }
  if (!outcome.ok) {
    const error = outcome.error ?? '渲染失败'
    const code: ErrorCode = /未找到可用的 Python/.test(error)
      ? 'python-missing'
      : /未找到|脚本缺失|soffice|pdftoppm/.test(error)
        ? 'missing-dependency'
        : 'io-error'
    return fail(code, '渲染失败：' + error.replace(/^渲染失败：/, '').slice(-500), outcome.log ? { output: outcome.log } : {}) as PptsRenderResult
  }
  const pngPaths = outcome.pngPaths ?? []
  return {
    ok: true,
    message: '渲染完成，请逐页复核 PNG 后决定交付或返工',
    outDir: outcome.outDir ?? targetOut,
    pdfPath: outcome.pdfPath ?? '',
    pngPaths,
    pageCount: pngPaths.length,
    ...(outcome.log !== undefined && outcome.log !== '' ? { output: outcome.log } : {}),
  }
}

/* ── ppts_templates：模板库与生成偏好（设置页数据的 agent 侧读取面） ── */

export interface PptsTemplatesParams {
  /** list=全部模板+偏好（默认）；detail=单条模板全量；history=生成画像；recommend=按场景/行业/受众/基调推荐候选。 */
  action?: 'list' | 'detail' | 'history' | 'recommend'
  /** action=detail 时必填：模板 id 或名称（名称精确匹配，不区分大小写）。 */
  id?: string
  /** recommend：使用场景（如 季度汇报/融资路演/教学培训/技术分享/产品发布）。 */
  scenario?: string
  /** recommend：行业或领域（如 医疗/政务/制造/教育/电商/金融/能源）。 */
  industry?: string
  /** recommend：受众（如 高管/客户/学生/投资人/同行工程师）。 */
  audience?: string
  /** recommend：风格基调（如 克制/活力/庄重/极简/深色）。 */
  tone?: string
  /** recommend：偏好深色（true）或浅色（false）主题。 */
  dark?: boolean
  /** recommend：返回条数（1–5，缺省 3；超界夹紧）。 */
  limit?: number
}

interface TemplateToolEntry {
  id: string
  source: 'user'
  name: string
  description: string
  /** .pptx 绝对路径（模板化生成直接用作基底）。 */
  path: string
  sizeMb: number
  uploadedAt: string
  isDefault: boolean
  /** 该模板自身描述拆出的硬性约束（全局风格备注约束不重复放进每个条目，见 globalConstraints）。 */
  constraints: string[]
  /** 模板排版契约状态；none = 尚未解析。 */
  contract: { status: TemplateContract['status'] | 'none'; path?: string; hash?: string }
}

export interface TemplateRecommendation {
  id: string
  name: string
  source: 'builtin' | 'user' | 'user-pack'
  scenario?: string
  tags: string[]
  accent?: string
  darkMode: boolean
  ratio?: string
  score: number
  reasons: string[]
  path?: string
  thumb?: string
  layoutCount?: number
  isDefault?: boolean
}

function sizeMbOf(record: TemplateRecord): number {
  return Math.round((record.size / 1024 / 1024) * 100) / 100
}

function contractSummaryOf(record: TemplateRecord): TemplateToolEntry['contract'] {
  const contract = readContract(record.id)
  // 未物化/无路径时不返回 null（DSH 0.4 成功返回值里 string 字段不得为 null）：省略键。
  if (contract === null) return { status: 'none' }
  let path: string | null = null
  try { path = contractFile(record.id) } catch { path = null }
  return {
    status: contract.status,
    ...(path !== null ? { path } : {}),
    ...(contract.sourceHash !== '' ? { hash: contract.sourceHash } : {}),
  }
}

/** 按 id 或名称查用户模板（大小写不敏感；供 detail / ppts_contract 共用）。 */
export function findUserTemplate(key: string): TemplateRecord | null {
  const wanted = String(key ?? '').trim()
  if (wanted === '') return null
  const lowered = wanted.toLowerCase()
  return loadRegistry().templates.find(
    item => item.id === wanted || item.name.toLowerCase() === lowered,
  ) ?? null
}

function toToolEntry(record: TemplateRecord, defaultId: string | null): TemplateToolEntry {
  return {
    id: record.id,
    source: 'user',
    name: record.name,
    description: record.description,
    path: record.file,
    sizeMb: sizeMbOf(record),
    uploadedAt: record.uploadedAt,
    isDefault: record.id === defaultId,
    constraints: constraintsFrom(record.description).map(item => item.text),
    contract: contractSummaryOf(record),
  }
}

/** 全局风格备注拆出的硬性约束（顶层给一次，不在每个模板条目重复）。 */
function globalConstraintsOf(styleNotes: string): string[] {
  return constraintsFrom(undefined, styleNotes).map(item => item.text)
}

/**
 * 内置模板的列表精简投影（选型必需字段）：去 thumbSvg、去 pack 细节（layouts/
 * frameworkSlots 等留给 detail），保留 id/name/description/scenario/tags/ratio/
 * accent/darkMode/variantOf/source/path/layoutCount 等。
 */
export function leanBuiltinEntry(template: BuiltinTemplate): Record<string, unknown> {
  return {
    id: template.id,
    source: 'builtin',
    name: template.name,
    description: template.description,
    scenario: template.scenario,
    tags: template.tags,
    ratio: template.ratio,
    accent: template.accent,
    samplePages: template.samplePages,
    darkMode: template.pack?.darkMode ?? false,
    industries: template.industries ?? [],
    styles: template.styles ?? [],
    ...(template.colorBucket !== undefined ? { colorBucket: template.colorBucket } : {}),
    ...(template.tone !== undefined ? { tone: template.tone } : {}),
    ...(template.thumb !== undefined ? { thumb: template.thumb } : {}),
    ...(template.pack !== undefined
      ? {
          path: template.pack.directory + '/base.pptx',
          layoutCount: template.pack.layouts.length,
          engineMin: template.pack.engineMin,
        }
      : {}),
    ...(template.pack?.variantOf !== undefined ? { variantOf: template.pack.variantOf } : {}),
    ...(template.pack?.variantKind !== undefined ? { variantKind: template.pack.variantKind } : {}),
  }
}

/**
 * 内置模板的工具面全量投影（detail 用）：元数据 + pack（layouts（含 thumb 路由）/
 * framework 槽位 schema / samples / narratives / engineMin）。path 指向包内 base.pptx。
 */
export function builtinToolEntry(template: BuiltinTemplate): Record<string, unknown> {
  return {
    id: template.id,
    source: 'builtin',
    name: template.name,
    description: template.description,
    scenario: template.scenario,
    tags: template.tags,
    ratio: template.ratio,
    accent: template.accent,
    samplePages: template.samplePages,
    thumb: template.thumb,
    thumbSvg: template.thumbSvg,
    darkMode: template.pack?.darkMode ?? false,
    path: template.pack === undefined ? null : template.pack.directory + '/base.pptx',
    ...(template.pack !== undefined
      ? {
          layoutCount: template.pack.layouts.length,
          ...(template.pack.variantOf !== undefined ? { variantOf: template.pack.variantOf } : {}),
          ...(template.pack.variantKind !== undefined ? { variantKind: template.pack.variantKind } : {}),
          pack: {
            directory: template.pack.directory,
            layouts: template.pack.layouts,
            frameworkRoles: template.pack.frameworkRoles,
            frameworkSlots: template.pack.frameworkSlots,
            headerSlots: template.pack.headerSlots,
            darkMode: template.pack.darkMode,
            engineMin: template.pack.engineMin,
            narratives: template.pack.narratives,
            samplesPath: template.pack.samplesPath,
          },
        }
      : {}),
  }
}

/* ── 模板推荐（纯规则、确定性、零依赖） ── */

const RECOMMEND_SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ['汇报', '周报', '月报', '述职', '复盘', '经营', '季度', '总结', 'exec-review', 'weekly-report'],
  ['路演', '融资', '商业计划', 'bp', 'bp-roadshow', '投资', '投资人'],
  ['发布', '产品', '宣讲', '新品', 'product-launch'],
  ['技术', '架构', '方案评审', '工程', '研发', '科技', 'tech-sharing', 'engineering'],
  ['教学', '培训', '课程', '课件', '教育', '学生', 'teaching', 'academic'],
  ['学术', '答辩', '论文', '开题', '毕业', '科研', 'academic'],
  ['医疗', '健康', '科普', '医院', 'healthcare'],
  ['政务', '党建', '政府', '庄重', 'government'],
  ['电商', '运营', '大促', '促销', 'ecommerce'],
  ['品牌', '营销', '活动', '策划', '故事', '叙事', 'marketing', 'editorial', 'minimal'],
  ['数据', '大屏', '监控', '看板', '指标', 'kpi', 'dashboard', 'dark-dashboard'],
  ['绿色', 'esg', '可持续', '环保', '披露'],
  ['制造', '工程', '项目', '进度', '蓝图', 'engineering'],
  ['深色', '暗色', 'dark'],
  ['极简', '留白', '简约', '现代', 'minimal'],
  ['高管', '管理层', '领导', 'exec-review', '经营'],
  ['客户', 'product-launch', '营销', 'marketing', '产品'],
  ['同行', '工程师', 'tech-sharing', '技术', '架构'],
]

const AUDIENCE_HINTS: Record<string, readonly string[]> = {
  '高管': ['exec-review', '经营', '汇报', '高管'],
  '管理层': ['exec-review', '经营', '汇报'],
  '领导': ['exec-review', '经营', '汇报'],
  '客户': ['product-launch', 'marketing', '营销', '品牌'],
  '投资人': ['bp-roadshow', '融资', '路演'],
  '学生': ['teaching', '教学', '教育'],
  '同行': ['tech-sharing', '技术', '架构'],
  '工程师': ['tech-sharing', '技术', '架构'],
}

interface RecommendCandidate {
  id: string
  name: string
  description: string
  scenario: string
  tags: string[]
  accent: string
  darkMode: boolean
  source: 'builtin' | 'user' | 'user-pack'
  ratio?: string
  path?: string
  thumb?: string
  layoutCount?: number
  isDefault?: boolean
}

function tokenizeForRecommend(text: string): string[] {
  const out = new Set<string>()
  const raw = text.toLowerCase()
  for (const part of raw.split(/[\s,，。；;、/|!！?？:：()（）\[\]【】"'“”‘’]+/)) {
    const piece = part.trim()
    if (piece === '') continue
    if (/^[a-z0-9-]+$/.test(piece)) {
      if (piece.length >= 2) out.add(piece)
      continue
    }
    if (piece.length >= 2) out.add(piece)
    const joined = piece.replace(/[^\u4e00-\u9fa5a-z0-9]/g, '')
    if (joined.length >= 2) {
      for (let index = 0; index + 2 <= joined.length; index += 1) out.add(joined.slice(index, index + 2))
    }
  }
  return [...out]
}

function expandRecommendTerms(text: string): string[] {
  const base = tokenizeForRecommend(text)
  const lower = text.toLowerCase()
  const expanded = new Set(base)
  for (const group of RECOMMEND_SYNONYM_GROUPS) {
    const hit = group.some(term => lower.includes(term.toLowerCase()) || base.includes(term.toLowerCase()))
    if (hit) for (const term of group) expanded.add(term.toLowerCase())
  }
  return [...expanded].filter(term => term.length >= 2)
}

function collectRecommendCandidates(): RecommendCandidate[] {
  const out: RecommendCandidate[] = []
  for (const template of loadBuiltinTemplates()) {
    out.push({
      id: template.id,
      name: template.name,
      description: template.description,
      scenario: template.scenario,
      tags: template.tags,
      accent: template.accent,
      darkMode: template.pack?.darkMode ?? false,
      source: 'builtin',
      ratio: template.ratio,
      ...(template.pack !== undefined
        ? { path: template.pack.directory + '/base.pptx', layoutCount: template.pack.layouts.length }
        : {}),
      ...(template.thumb !== undefined ? { thumb: template.thumb } : {}),
    })
  }
  const registry = loadRegistry()
  for (const record of registry.templates) {
    out.push({
      id: record.id,
      name: record.name,
      description: record.description,
      scenario: '',
      tags: [],
      accent: '',
      darkMode: false,
      source: 'user',
      path: record.file,
      isDefault: record.id === registry.defaultTemplate,
    })
  }
  for (const pack of listUserPacks()) {
    const info = userPackPackInfo(pack.id)
    out.push({
      id: pack.id,
      name: pack.name,
      description: pack.description,
      scenario: pack.scenario,
      tags: pack.tags,
      accent: pack.accent,
      darkMode: pack.darkMode,
      source: 'user-pack',
      ...(info !== null ? { path: info.directory + '/base.pptx', layoutCount: info.layouts.length } : {}),
    })
  }
  return out
}

function scoreRecommendCandidate(
  candidate: RecommendCandidate,
  ctx: { terms: string[]; audienceKeywords: string[]; dark?: boolean },
): { score: number; reasons: string[] } {
  let score = 0
  const reasons: string[] = []
  const scenarioText = candidate.scenario.toLowerCase()
  const tags = candidate.tags.map(tag => tag.toLowerCase())
  const descText = (candidate.description + ' ' + candidate.name + ' ' + candidate.id).toLowerCase()
  for (const term of ctx.terms) {
    if (scenarioText !== '' && scenarioText.includes(term)) {
      score += 3
      reasons.push('场景命中「' + term + '」')
    }
    if (tags.some(tag => tag !== '' && tag.includes(term))) {
      score += 2
      reasons.push('标签命中「' + term + '」')
    }
    if (descText.includes(term)) {
      score += 1
      reasons.push('描述命中「' + term + '」')
    }
  }
  if (ctx.audienceKeywords.length > 0) {
    const haystack = candidate.id + ' ' + candidate.name + ' ' + scenarioText + ' ' + tags.join(' ')
    if (ctx.audienceKeywords.some(keyword => haystack.includes(keyword.toLowerCase()))) {
      score += 1
      reasons.push('受众匹配')
    }
  }
  if (typeof ctx.dark === 'boolean' && candidate.darkMode === ctx.dark) {
    score += 1
    reasons.push(ctx.dark ? '深色主题匹配' : '浅色主题匹配')
  }
  return { score, reasons: [...new Set(reasons)].slice(0, 6) }
}

const RECOMMEND_SOURCE_RANK: Record<RecommendCandidate['source'], number> = { builtin: 0, 'user-pack': 1, user: 2 }

function toRecommendationItem(candidate: RecommendCandidate, score: number, reasons: string[]): TemplateRecommendation {
  return {
    id: candidate.id,
    name: candidate.name,
    source: candidate.source,
    ...(candidate.scenario !== '' ? { scenario: candidate.scenario } : {}),
    tags: candidate.tags,
    ...(candidate.accent !== '' ? { accent: candidate.accent } : {}),
    darkMode: candidate.darkMode,
    ...(candidate.ratio !== undefined ? { ratio: candidate.ratio } : {}),
    score: Math.round(score * 100) / 100,
    reasons,
    ...(candidate.path !== undefined ? { path: candidate.path } : {}),
    ...(candidate.thumb !== undefined ? { thumb: candidate.thumb } : {}),
    ...(candidate.layoutCount !== undefined ? { layoutCount: candidate.layoutCount } : {}),
    ...(candidate.isDefault === true ? { isDefault: true } : {}),
  }
}

export interface PptsTemplatesResult {
  ok: boolean
  code?: ErrorCode
  message: string
  count?: number
  defaultTemplate?: TemplateToolEntry
  prefs?: PptsPrefs
  globalConstraints?: string[]
  templates?: TemplateToolEntry[]
  builtinTemplates?: Record<string, unknown>[]
  userPacks?: UserPackSummary[]
  template?: TemplateToolEntry | Record<string, unknown>
  pack?: unknown
  userPack?: UserPackSummary
  path?: string
  history?: TaskHistoryInsights
  recommendations?: TemplateRecommendation[]
  gaps?: string[]
  hint?: string
}

function recommendTemplates(params: Record<string, unknown>, styleNotes: string): PptsTemplatesResult {
  const texts: string[] = []
  for (const key of ['scenario', 'industry', 'audience', 'tone'] as const) {
    const value = params[key]
    if (value !== undefined && typeof value !== 'string') return fail('bad-args', key + ' 必须是字符串') as PptsTemplatesResult
    if (typeof value === 'string' && value.trim() !== '') texts.push(value.trim())
  }
  if (params.dark !== undefined && typeof params.dark !== 'boolean') {
    return fail('bad-args', 'dark 必须是布尔值（true=深色主题）') as PptsTemplatesResult
  }
  let limit = 3
  if (params.limit !== undefined) {
    if (typeof params.limit !== 'number' || !Number.isFinite(params.limit)) {
      return fail('bad-args', 'limit 必须是数字（1–5）') as PptsTemplatesResult
    }
    limit = Math.min(5, Math.max(1, Math.round(params.limit)))
  }
  const scenarioText = typeof params.scenario === 'string' ? params.scenario.trim() : ''
  const industryText = typeof params.industry === 'string' ? params.industry.trim() : ''
  const audienceText = typeof params.audience === 'string' ? params.audience.trim() : ''
  const query = texts.join(' ')
  const terms = expandRecommendTerms(query)
  const audienceKeywords: string[] = []
  if (audienceText !== '') {
    for (const [key, keywords] of Object.entries(AUDIENCE_HINTS)) {
      if (audienceText.includes(key)) audienceKeywords.push(...keywords)
    }
  }
  const dark = typeof params.dark === 'boolean' ? params.dark : undefined
  const candidates = collectRecommendCandidates()
  const scored = candidates.map(candidate => {
    const result = scoreRecommendCandidate(candidate, { terms, audienceKeywords, dark })
    return { candidate, score: result.score, reasons: result.reasons }
  })
  const gaps: string[] = []
  if (scenarioText === '' && industryText === '' && audienceText === '' && query === '') {
    gaps.push('未提供使用场景或主题')
  }
  if (audienceText === '') gaps.push('未提供受众')
  const positive = scored.filter(item => item.score > 0).sort((left, right) => {
    if (right.score !== left.score) return right.score - left.score
    const rank = RECOMMEND_SOURCE_RANK[left.candidate.source] - RECOMMEND_SOURCE_RANK[right.candidate.source]
    if (rank !== 0) return rank
    return left.candidate.id.localeCompare(right.candidate.id)
  })
  let recommendations: TemplateRecommendation[]
  if (positive.length === 0) {
    const fallback = candidates.find(item => item.id === 'builtin-minimal')
      ?? candidates.find(item => item.source === 'builtin')
      ?? candidates[0]
    recommendations = fallback === undefined
      ? []
      : [toRecommendationItem(fallback, 0, ['无明确匹配，回退中性模板'])]
  } else {
    const top = positive.slice(0, limit)
    recommendations = top.map(item => toRecommendationItem(item.candidate, item.score, item.reasons.length > 0 ? item.reasons : ['综合匹配']))
    if (scenarioText !== '' && industryText === '' && positive.length >= 2 && positive[0].score - positive[1].score <= 1) {
      gaps.push('可补充行业以缩小候选')
    }
  }
  const names = recommendations.map(item => item.name).slice(0, 3).join(' / ')
  return {
    ok: true,
    message: recommendations.length === 0
      ? '模板库为空，没有可推荐的候选'
      : '推荐 ' + String(recommendations.length) + ' 个候选：' + names,
    recommendations,
    gaps,
    hint: '推荐只是候选，最终模板由用户确认；不要替用户拍板（可把 reasons 展示给用户）',
  }
}

/** 模板库查询：list/detail/history/recommend。 */
export function runTemplates(params: PptsTemplatesParams = {}): PptsTemplatesResult {
  try {
    const raw = asRecord(params)
    const action = raw.action === undefined ? 'list' : raw.action
    if (action !== 'list' && action !== 'detail' && action !== 'history' && action !== 'recommend') {
      return fail('bad-args', '未知 action：' + String(raw.action) + '（支持 list/detail/history/recommend）') as PptsTemplatesResult
    }
    const registry = loadRegistry()
    if (action === 'history') {
      const insights = summarizeHistory()
      return {
        ok: true,
        message: insights.total === 0
          ? '生成画像为空（还没有演示任务历史）'
          : '生成画像（近 ' + String(insights.total) + ' 个任务）：常用形态 ' + (insights.byFormat.pptx > insights.byFormat.html ? 'PPTX' : 'HTML') + '，大纲返工率 ' + String(Math.round(insights.outlineReworkRate * 100)) + '%',
        history: insights,
        hint: '画像只反映历史，作 Brief 确认时的默认值提案（交付形态/模板/风格）；用户当下的明确要求永远优先于历史偏好',
      }
    }
    if (action === 'recommend') {
      return recommendTemplates(raw, registry.prefs.styleNotes)
    }
    if (action === 'detail') {
      const key = String(raw.id ?? '').trim()
      if (key === '') return fail('bad-args', 'action=detail 需要 id（模板 id 或名称）') as PptsTemplatesResult
      const lowered = key.toLowerCase()
      const record = registry.templates.find(
        item => item.id === key || item.name.toLowerCase() === lowered,
      )
      if (!record) {
        // 内置模板（builtin-* id 或精确名）走 pack 投影；与用户模板不冲突（id 形态不同）。
        const builtin = findBuiltinTemplate(key)
          ?? loadBuiltinTemplates().find(item => item.name.toLowerCase() === lowered)
          ?? null
        if (builtin !== null) {
          return { ok: true, message: '内置模板「' + builtin.name + '」', template: builtinToolEntry(builtin) }
        }
        // 用户模板包（v2.3.1）：按 id 或精确名称查；返回 pack 投影 + base.pptx 路径。
        const userPacks = listUserPacks()
        const userPack = userPacks.find(item => item.id === key || item.name.toLowerCase() === lowered) ?? null
        if (userPack !== null) {
          const pack = userPackPackInfo(userPack.id)
          return {
            ok: true,
            message: '自定义模板包「' + userPack.name + '」（用户模板包；生成走宿主 vi_build 槽位路径，不需要 ppts_contract）',
            template: {
              id: userPack.id,
              name: userPack.name,
              description: userPack.description,
              source: 'user',
              kind: 'custom-pack',
              scenario: userPack.scenario,
              tags: userPack.tags,
              accent: userPack.accent,
              darkMode: userPack.darkMode,
              layouts: userPack.layoutCount,
            },
            pack,
            userPack,
            ...(pack !== null ? { path: pack.directory + '/base.pptx' } : {}),
          }
        }
        return fail('not-found', '模板不存在：' + key + '（用 action=list 查看全部）') as PptsTemplatesResult
      }
      return {
        ok: true,
        message: '模板「' + record.name + '」',
        template: toToolEntry(record, registry.defaultTemplate),
        prefs: registry.prefs,
        globalConstraints: globalConstraintsOf(registry.prefs.styleNotes),
      }
    }
    const templates = registry.templates.map(item => toToolEntry(item, registry.defaultTemplate))
    const userPacks = listUserPacks()
    const result: PptsTemplatesResult = {
      ok: true,
      message: templates.length === 0 ? '模板库为空' : '共 ' + String(templates.length) + ' 个模板',
      count: templates.length,
      prefs: registry.prefs,
      globalConstraints: globalConstraintsOf(registry.prefs.styleNotes),
      templates,
      builtinTemplates: loadBuiltinTemplates().map(leanBuiltinEntry),
      userPacks,
    }
    // 未设置默认模板时字段整体缺省（dsh-tools schema 子集不支持 type 数组，
    // defaultTemplate 声明为 object，不能落 null；isDefault 标志始终可判断）。
    const defaultEntry = templates.find(item => item.isDefault)
    if (defaultEntry) result.defaultTemplate = defaultEntry
    if (templates.length === 0) {
      result.hint = '模板库为空：请到 Web 设置页「演示文稿」上传 .pptx 模板并命名；之后用户即可说「按模板名制作」'
    }
    return result
  } catch (error) {
    const message = error instanceof TemplateStoreError ? error.message : String(error)
    return fail('io-error', '模板库读取失败：' + message) as PptsTemplatesResult
  }
}

const templatesOutputProperties: Record<string, unknown> = {
  ok: { type: 'boolean' },
  code: { type: 'string', enum: ['bad-args', 'not-found', 'io-error'] },
  message: { type: 'string' },
  count: { type: 'number' },
  defaultTemplate: {
    type: 'object',
    description: '默认模板条目；未设置默认时本字段不出现（templates[].isDefault 亦可判断）',
    properties: {
      id: { type: 'string' }, source: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' },
      path: { type: 'string' }, sizeMb: { type: 'number' }, uploadedAt: { type: 'string' }, isDefault: { type: 'boolean' },
      constraints: { type: 'array', items: { type: 'string' } },
      contract: {
        type: 'object',
        properties: { status: { type: 'string' }, path: { type: 'string' }, hash: { type: 'string' } },
        additionalProperties: true,
      },
    },
    additionalProperties: true,
  },
  prefs: {
    type: 'object',
    properties: {
      defaultFormat: { type: 'string' }, renderReview: { type: 'string' }, outputDir: { type: 'string' }, styleNotes: { type: 'string' },
    },
    additionalProperties: true,
  },
  globalConstraints: { type: 'array', items: { type: 'string' }, description: '全局风格备注拆出的硬性约束（每个模板条目只放自身描述约束，不重复）' },
  templates: { type: 'array', items: { type: 'object' }, description: '用户上传模板条目（source=user）' },
  builtinTemplates: { type: 'array', items: { type: 'object' }, description: '插件内置模板精简投影（source=builtin；去 thumbSvg/pack 细节，detail 取全量）' },
  userPacks: { type: 'array', items: { type: 'object' }, description: '用户模板包摘要（source=user，自定义模板包；生成走宿主 vi_build 槽位路径）' },
  template: { type: 'object', description: 'detail：单条模板（内置全量 pack/用户模板/用户包摘要）' },
  pack: { type: 'object', description: 'detail 命中用户模板包时的包投影（frameworkSlots/headerSlots/layouts 等）' },
  userPack: { type: 'object', description: 'detail 命中用户模板包时的 UserPackSummary' },
  path: { type: 'string', description: 'detail 命中用户模板包时的 base.pptx 路径' },
  history: { type: 'object', description: 'action=history：生成画像（总量/成败、形态与模板分布、风格取值、大纲返工率、最近主题）' },
  recommendations: {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        id: { type: 'string' }, name: { type: 'string' },
        source: { type: 'string', enum: ['builtin', 'user', 'user-pack'] },
        scenario: { type: 'string' }, tags: { type: 'array', items: { type: 'string' } },
        accent: { type: 'string' }, darkMode: { type: 'boolean' }, ratio: { type: 'string' },
        score: { type: 'number' }, reasons: { type: 'array', items: { type: 'string' } },
        path: { type: 'string' }, thumb: { type: 'string' }, layoutCount: { type: 'number' }, isDefault: { type: 'boolean' },
      },
      required: ['id', 'name', 'source', 'tags', 'darkMode', 'score', 'reasons'],
      additionalProperties: true,
    },
    description: 'action=recommend：按得分降序的候选（含 score 与 reasons；仅供用户确认）',
  },
  gaps: { type: 'array', items: { type: 'string' }, description: 'action=recommend：还缺的决策信息，供向用户追问' },
  hint: { type: 'string' },
}

/* ── ppts_contract：未转换上传模板的排版契约（只读/物化） ── */

export interface PptsContractParams {
  /** get=读取（无缓存时物化）；ensure=强制物化；status=只看状态。 */
  action?: 'get' | 'ensure' | 'status'
  /** 模板 id 或名称（精确，不区分大小写）。 */
  id: string
}

const contractOutputProperties: Record<string, unknown> = {
  ok: { type: 'boolean' },
  code: { type: 'string', enum: ['bad-args', 'not-found', 'state-conflict', 'python-missing', 'missing-dependency', 'io-error'] },
  message: { type: 'string' },
  contract: {
    type: 'object',
    description: '模板契约（levels/constraints/observed/status/mode/error 等）；status 未物化时不出现',
    properties: {
      schemaVersion: { type: 'number' }, templateId: { type: 'string' }, sourceHash: { type: 'string' },
      parsedAt: { type: 'string' }, status: { type: 'string' }, mode: { type: 'string' },
      levels: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            level: { type: 'string' }, role: { type: 'string' }, font: { type: 'string' },
            sizePt: { type: 'number' }, lineSpacing: { type: 'number' }, color: { type: 'string' },
            bold: { type: 'boolean' }, enforced: { type: 'boolean' }, source: { type: 'string' },
          },
          additionalProperties: true,
        },
      },
      constraints: {
        type: 'array',
        items: { type: 'object', properties: { text: { type: 'string' }, source: { type: 'string' } }, additionalProperties: true },
      },
      observed: {
        type: 'object',
        properties: { fonts: { type: 'array', items: { type: 'string' } }, sizesPt: { type: 'array', items: { type: 'number' } } },
        additionalProperties: true,
      },
      tolerances: { type: 'object' }, enforcement: { type: 'object' }, error: { type: 'string' },
    },
    additionalProperties: true,
  },
  contractPath: { type: 'string' },
  contractStatus: { type: 'string' },
  mode: { type: 'string', description: 'enforce=按规则严格校验；free=用户显式选择自由设计' },
  error: { type: 'string', description: '契约不可用时的原因（status 非 parsed/free 时出现）' },
  observed: {
    type: 'object',
    description: '从模板观察到的字体/字号（advisory）',
    properties: { fonts: { type: 'array', items: { type: 'string' } }, sizesPt: { type: 'array', items: { type: 'number' } } },
    additionalProperties: true,
  },
  levels: { type: 'array', items: { type: 'object' }, description: '层级规则数组（role/font/sizePt/lineSpacing/color）' },
  constraints: { type: 'array', items: { type: 'object' }, description: '约束（{text,source}）' },
}

/* ── ppts_task：演示任务状态桥（面板 Agent 之间唯一的显式状态通道） ── */

export interface PptsTaskParams {
  action: 'stage' | 'outline' | 'artifact' | 'material' | 'needs-input' | 'fail' | 'done' | 'get'
  /** 任务 id（由工作台创建任务时写入 Brief 的「任务 ID」）。 */
  taskId: string
  /** action=stage：阶段键（analyzing / planning / building / reviewing）。 */
  stageKey?: string
  stageIndex?: number
  stageTotal?: number
  /** action=stage：阶段说明；action=material：读取失败原因（error 文案）。 */
  detail?: string
  /** action=outline：页面结构（标题必填，其余可选）。 */
  pages?: OutlinePage[]
  /** action=artifact：产物类型与路径。 */
  artifactType?: 'pptx' | 'pdf' | 'html'
  artifactPath?: string
  /** action=material：素材 id（Brief 内嵌素材清单中的 id）。 */
  materialId?: string
  /** action=material：读取结果——ready=已读通，error=读失败（原因走 detail）。 */
  materialStatus?: 'ready' | 'error'
  /** action=needs-input：需要用户回答的具体问题。 */
  question?: string
  /** action=fail：失败阶段与原因。 */
  reason?: string
}

export interface PptsTaskResult {
  ok: boolean
  code?: string
  message: string
  taskId?: string
  status?: TaskStatus
  outlineVersion?: number
  confirmedOutlineVersion?: number
  pageCount?: number
  /** action=material：被更新的素材 id 与其新状态（回执，便于 Agent 核对）。 */
  materialId?: string
  materialStatus?: 'ready' | 'error'
  /** done 门失败时的稳定错误码（contract-missing / no-artifact / invalid-artifact / qc-error / qc-blocked）或统一失败码。 */
  blockers?: unknown[]
  /** 本次门生成的报告路径。 */
  reports?: string[]
}

/** 阶段键 → 任务状态（面板据此渲染阶段时间线）。completed 刻意不在表内——
 *  它不是「进行中的阶段」，只能由 action=done 显式到达。 */
const STAGE_STATUS: Record<string, TaskStatus> = {
  analyzing: 'analyzing',
  planning: 'analyzing',
  building: 'building',
  reviewing: 'reviewing',
}

const STAGE_KEYS = ['analyzing', 'planning', 'building', 'reviewing'] as const
const TASK_ACTIONS = ['stage', 'outline', 'artifact', 'material', 'needs-input', 'fail', 'done', 'get'] as const
const JOB_ACTIONS = ['get', 'claim', 'complete', 'fail', 'artifact', 'plan'] as const
const ARTIFACT_KINDS = ['pptx', 'pdf', 'html', 'png', 'report', 'script'] as const

function mapStoreError(error: unknown): { code: ErrorCode; message: string } {
  const code = String((error as { code?: unknown })?.code ?? '')
  if (code === 'not-found') return { code: 'not-found', message: String((error as Error)?.message ?? error) }
  if (code === 'conflict') return { code: 'state-conflict', message: String((error as Error)?.message ?? error) }
  if (code === 'bad-request') return { code: 'bad-args', message: String((error as Error)?.message ?? error) }
  if (code === 'fs-error') return { code: 'io-error', message: String((error as Error)?.message ?? error) }
  return { code: 'io-error', message: String((error as Error)?.message ?? error) }
}

/** 任务状态桥：Agent 上报阶段/大纲/产物/补充/失败，或读取当前确认状态。 */
export function runTask(params: PptsTaskParams): PptsTaskResult {
  const raw = asRecord(params)
  const taskId = String(raw.taskId ?? '').trim()
  const action = raw.action
  if (!(TASK_ACTIONS as readonly string[]).includes(String(action))) {
    // 未知 action 不再静默等同 get：拼错时返回一份「任务状态」会被 Agent 当成上报成功
    // （例如把 outline 写成 outlines），而这恰恰是最需要立刻失败、而不是看起来成功的时刻。
    return fail('bad-args', '未知 action：' + String(action) + '（支持 stage/outline/artifact/material/needs-input/fail/done/get）') as PptsTaskResult
  }
  if (taskId === '') return fail('bad-args', '缺少 taskId（取工作台 Brief 中的「任务 ID」）') as PptsTaskResult
  try {
    const task = requireTask(taskId)
    switch (action) {
      case 'stage': {
        const key = String(raw.stageKey ?? '').trim()
        if (key === '') return fail('bad-args', 'action=stage 需要 stageKey（analyzing/planning/building/reviewing）') as PptsTaskResult
        if (!(STAGE_KEYS as readonly string[]).includes(key)) {
          return fail('bad-args', '未知 stageKey：' + key + '（支持 analyzing/planning/building/reviewing）') as PptsTaskResult
        }
        let index = 0
        if (raw.stageIndex !== undefined) {
          const value = Number(raw.stageIndex)
          if (!Number.isInteger(value) || value < 1) return fail('bad-args', 'stageIndex 必须是 ≥1 的整数') as PptsTaskResult
          index = value
        }
        let total = 0
        if (raw.stageTotal !== undefined) {
          const value = Number(raw.stageTotal)
          if (!Number.isInteger(value) || value < 1) return fail('bad-args', 'stageTotal 必须是 ≥1 的整数') as PptsTaskResult
          total = value
        }
        const next = updateTask(taskId, {
          stage: {
            key,
            index,
            total,
            ...(raw.detail !== undefined ? { detail: String(raw.detail) } : {}),
          },
        })
        const mapped = STAGE_STATUS[key]
        const withStatus = mapped === undefined ? next : setStatus(taskId, mapped)
        return {
          ok: true,
          message: '阶段已上报：' + key,
          taskId,
          status: withStatus.status,
          outlineVersion: withStatus.outlineVersion,
          confirmedOutlineVersion: withStatus.confirmedOutlineVersion ?? 0,
        }
      }
      case 'outline': {
        if (!Array.isArray(raw.pages)) return fail('bad-args', 'action=outline 需要 pages 数组（每页 {title,purpose?,bullets?,pageType?}）') as PptsTaskResult
        if (raw.pages.length === 0) return fail('bad-args', 'action=outline 的 pages 至少需要一页') as PptsTaskResult
        const saved = saveOutline(taskId, raw.pages as OutlinePage[])
        return {
          ok: true,
          message: '大纲已记录（v' + String(saved.outlineVersion) + '，' + String(saved.outline?.pages.length ?? 0) + ' 页）。'
            + '请立即停止后续生成，等待用户在工作台确认大纲后再继续（不要先生成 PPTX/HTML）。',
          taskId,
          status: saved.status,
          outlineVersion: saved.outlineVersion,
          confirmedOutlineVersion: saved.confirmedOutlineVersion ?? 0,
          pageCount: saved.outline?.pages.length ?? 0,
        }
      }
      case 'artifact': {
        const type = raw.artifactType
        const path = String(raw.artifactPath ?? '').trim()
        if (type !== 'pptx' && type !== 'pdf' && type !== 'html') {
          return fail('bad-args', 'action=artifact 需要 artifactType（pptx / pdf / html）') as PptsTaskResult
        }
        if (path === '') return fail('bad-args', 'action=artifact 需要 artifactPath') as PptsTaskResult
        const saved = addArtifact(taskId, { type, path, status: 'ready' })
        return { ok: true, message: '产物已登记：' + type + ' → ' + path, taskId, status: saved.status }
      }
      case 'material': {
        const materialId = String(raw.materialId ?? '').trim()
        if (materialId === '') return fail('bad-args', 'action=material 需要 materialId（Brief 内嵌素材清单中的 id）') as PptsTaskResult
        const materialStatus = raw.materialStatus
        if (materialStatus !== 'ready' && materialStatus !== 'error') {
          return fail('bad-args', 'action=material 需要 materialStatus（ready = 已读通 / error = 读失败）') as PptsTaskResult
        }
        const saved = setMaterialStatus(
          taskId,
          materialId,
          materialStatus,
          raw.detail === undefined ? undefined : String(raw.detail),
        )
        const name = saved.materials.find(item => item.id === materialId)?.name ?? materialId
        return {
          ok: true,
          message: materialStatus === 'error'
            ? '素材读取失败已记录：' + name + '（用户可在工作台重试或删除该素材后继续）'
            : '素材已读通：' + name,
          taskId,
          status: saved.status,
          materialId,
          materialStatus,
        }
      }
      case 'needs-input': {
        const question = String(raw.question ?? '').trim()
        if (question === '') return fail('bad-args', 'action=needs-input 需要 question') as PptsTaskResult
        appendEvent(taskId, 'needs-input', question)
        const saved = setStatus(taskId, 'needs-input')
        return { ok: true, message: '已请求用户补充：' + question, taskId, status: saved.status }
      }
      case 'fail': {
        const reason = String(raw.reason ?? '').trim()
        if (reason === '') return fail('bad-args', 'action=fail 需要 reason') as PptsTaskResult
        // 先转失败状态再压原因：setStatus 自身会追加一条「状态 → failed」事件，
        // 若反序则原因不是最后一条——面板「最近事件」直接展示原因更有用。
        setStatus(taskId, 'failed')
        const failed = appendEvent(taskId, 'fail', reason)
        return { ok: true, message: '已记录失败：' + reason + '（可重试当前阶段）', taskId, status: failed.status }
      }
      case 'done': {
        // 模板任务：直接调用 runTask 不能绕过一致性门（工具层走 runTaskDone）。
        const templateId = task.brief.templateId
        if (typeof templateId === 'string' && templateId !== '' && task.brief.templateSource !== 'builtin') {
          return {
            ok: false,
            code: 'qc-required',
            message: '模板任务必须通过模板一致性门后完成：请经 ppts_task 工具调用 action=done（宿主会先跑结构/排版/一致性检查）。',
            taskId,
            status: task.status,
          }
        }
        // 非模板 / builtin：保持既有行为（completed 的唯一入口）。
        const saved = setStatus(taskId, 'completed')
        return {
          ok: true,
          message: '任务已标记完成（产物请确认已用 artifact 动作登记）',
          taskId,
          status: saved.status,
          outlineVersion: saved.outlineVersion,
        }
      }
      case 'get': {
        return {
          ok: true,
          message: task.status === 'waiting-outline'
            ? '大纲尚未确认：请等待用户在工作台确认后再继续生成。'
            : '任务状态：' + task.status,
          taskId,
          status: task.status,
          outlineVersion: task.outlineVersion,
          confirmedOutlineVersion: task.confirmedOutlineVersion ?? 0,
          pageCount: task.outline?.pages.length ?? 0,
        }
      }
      default:
        return fail('bad-args', '未知 action：' + String(action)) as PptsTaskResult
    }
  } catch (error) {
    const mapped = mapStoreError(error)
    return fail(mapped.code, '任务状态桥失败：' + mapped.message) as PptsTaskResult
  }
}

/* ── 模板一致性硬门（ppts_task done 的前置） ── */

export interface TemplateGateDeps extends QcRunDeps {
  findTemplate?: (id: string) => TemplateRecord | null
  ensureContract?: (record: TemplateRecord) => Promise<TemplateContract>
  /** 证据目录；缺省 <taskDir>/qc。 */
  qcDir?: string
}

export type TemplateGateResult =
  | { ok: true; skipped: boolean; reports: string[] }
  | { ok: false; code: 'contract-missing' | 'no-artifact' | 'invalid-artifact' | 'qc-error' | 'qc-blocked'; message: string; blockers: unknown[]; reports: string[] }

/**
 * 对模板任务跑结构 → 排版 → 模板一致性三道机器门。
 * 未使用用户模板 / builtin 模板 → skipped；其余状态一律显式失败，不静默放行。
 */
export async function runTemplateGate(task: TaskRecord, deps: TemplateGateDeps = {}): Promise<TemplateGateResult> {
  const templateId = task.brief.templateId
  if (typeof templateId !== 'string' || templateId === '' || task.brief.templateSource === 'builtin') {
    return { ok: true, skipped: true, reports: [] }
  }
  const record = (deps.findTemplate ?? findUserTemplate)(templateId)
  if (record === null) {
    return { ok: false, code: 'contract-missing', message: '模板不存在或已删除：' + templateId + '；请重新选择模板或改用「不使用模板」', blockers: [], reports: [] }
  }
  const contract = await (deps.ensureContract ?? ensureContract)(record)
  if (contract.status !== 'parsed') {
    return {
      ok: false,
      code: 'contract-missing',
      message: '模板契约不可用（' + contract.status + '）：' + (contract.error ?? '请补充模板规范后重试'),
      blockers: [], reports: [],
    }
  }

  const artifact = [...task.artifacts].reverse().find(item => item.type === 'pptx' && item.status === 'ready')
  if (artifact === undefined) {
    return { ok: false, code: 'no-artifact', message: '任务还没有已登记的 pptx 产物；请先用 action=artifact 登记 PPTX 路径', blockers: [], reports: [] }
  }
  const artifactPath = resolve(artifact.path)
  const workspace = String(task.workspace?.path ?? '').trim()
  if (!existsSync(artifactPath) || !statSync(artifactPath).isFile() || extname(artifactPath).toLowerCase() !== '.pptx') {
    return { ok: false, code: 'invalid-artifact', message: '产物不是可读的 .pptx 文件：' + artifactPath, blockers: [], reports: [] }
  }
  if (workspace !== '') {
    const root = resolve(workspace)
    if (artifactPath !== root && !artifactPath.startsWith(root + sep)) {
      return { ok: false, code: 'invalid-artifact', message: '产物路径不在任务工作区内：' + artifactPath, blockers: [], reports: [] }
    }
  }

  const qc = await runPptxQc({
    deckPath: artifactPath,
    contract,
    qcDir: deps.qcDir ?? resolve(taskDir(task.id), 'qc'),
    deps: { python: deps.python, runCheck: deps.runCheck },
  })
  if (qc.error !== undefined) {
    return { ok: false, code: 'qc-error', message: qc.error, blockers: [], reports: qc.reports }
  }
  const summary = qc.ok ? '模板一致性门通过' : '模板一致性门未通过：' + String(qc.blockers.length) + ' 项'
  appendEvent(task.id, 'qc', summary)
  if (!qc.ok) {
    return {
      ok: false,
      code: 'qc-blocked',
      message: summary + '。请按 blockers 修正生成脚本（或打 sp:<role> 标签）后重新登记产物并重试。',
      blockers: qc.blockers,
      reports: qc.reports,
    }
  }
  return { ok: true, skipped: false, reports: qc.reports }
}

/** action=done 的工具层入口：先过门，再 completed。 */
export async function runTaskDone(params: PptsTaskParams, deps: TemplateGateDeps = {}): Promise<PptsTaskResult> {
  const raw = asRecord(params)
  const taskId = String(raw.taskId ?? '').trim()
  if (taskId === '') return fail('bad-args', '缺少 taskId（取工作台 Brief 中的「任务 ID」）') as PptsTaskResult
  try {
    const task = requireTask(taskId)
    if (task.status === 'completed') {
      return { ok: true, message: '任务已是 completed', taskId, status: task.status }
    }
    const gate = await runTemplateGate(task, deps)
    if (!gate.ok) {
      return { ok: false, code: gate.code, message: gate.message, taskId, status: task.status, blockers: gate.blockers, reports: gate.reports }
    }
    const saved = setStatus(taskId, 'completed')
    return {
      ok: true,
      message: gate.skipped ? '任务已完成（未使用用户模板，跳过模板一致性门）' : '任务已完成：模板一致性门通过',
      taskId,
      status: saved.status,
      outlineVersion: saved.outlineVersion,
      reports: gate.reports,
    }
  } catch (error) {
    const mapped = mapStoreError(error)
    return fail(mapped.code, '任务完成门失败：' + mapped.message) as PptsTaskResult
  }
}

/* ── ppts_job：Job 流水线工单桥（Agent 侧） ── */

export interface PptsJobParams {
  action: 'get' | 'claim' | 'complete' | 'fail' | 'artifact' | 'plan'
  jobId: string
  workOrderId?: string
  /** plan：规划摘要；complete：交付摘要。 */
  summary?: string
  reason?: string
  kind?: 'pptx' | 'pdf' | 'html' | 'png' | 'report' | 'script'
  path?: string
  /** plan：逐页规划 {title,purpose?,bullets[],pageType?}[]（模板包可带 page_role/layout/slots）。 */
  pages?: Record<string, unknown>[]
  /** plan：视觉方向。 */
  visualDirection?: string
}

/* ── 工具定义（raw definition；统一 definePptsTool 封装） ── */

export const pptsCheckTool = definePptsTool({
  name: 'ppts_check',
  description:
    'dsh-super-ppts 环境自检：探测 Python 3.10+ / pptx-designer 库 / PPTX 渲染验收链（soffice + pdftoppm）。' +
    '生成 PPTX 前先调用；ok:false 时先读 report 再按其中提示处理（缺 pptx-designer 按提示跑 build_pptx.py --ensure-deps），不要重复空跑。' +
    '失败 code：python-missing / missing-dependency / io-error。',
  parameters: { type: 'object', properties: {}, required: [], additionalProperties: false },
  output: {
    schema: {
      type: 'object',
      properties: {
        ok: { type: 'boolean' },
        code: { type: 'string', enum: ['python-missing', 'missing-dependency', 'io-error'] },
        message: { type: 'string' },
        report: { type: 'string' },
      },
      required: ['ok', 'message'],
    },
    render: jsonRender,
  },
  timeoutMs: 180_000,
  isConcurrencySafe: () => true,
  execute: async () => runCheck(),
})

export const pptsRenderTool = definePptsTool({
  name: 'ppts_render',
  description:
    'PPTX 渲染验收：经 LibreOffice + poppler 把 PPTX 转 PDF 与逐页 PNG，供视觉复核与返工；' +
    '交付级 PPTX 在宣告完成前必须调用并逐页复核。成功返回 outDir、pdfPath、pngPaths[]、pageCount（output 为裁剪日志）；' +
    'outDir 缺省为 PPTX 同目录 render_review/，显式给出时必须是已存在目录。不替代 ppts_qc 的机器门。' +
    '失败 code：bad-args / not-found / python-missing / missing-dependency / io-error。',
  parameters: {
    type: 'object',
    properties: {
      pptxPath: { type: 'string', description: '待验收的 PPTX 绝对路径（或相对当前工作目录）' },
      outDir: { type: 'string', description: '可选：PNG 输出目录，缺省为 PPTX 同目录下 render_review/；必须是已存在的目录' },
    },
    required: ['pptxPath'],
    additionalProperties: false,
  },
  output: {
    schema: {
      type: 'object',
      properties: {
        ok: { type: 'boolean' },
        code: { type: 'string', enum: ['bad-args', 'not-found', 'python-missing', 'missing-dependency', 'io-error'] },
        message: { type: 'string' },
        outDir: { type: 'string', description: '渲染产物所在目录（绝对路径）' },
        pdfPath: { type: 'string', description: '渲染出的 PDF 绝对路径' },
        pngPaths: { type: 'array', items: { type: 'string' }, description: '逐页 PNG 绝对路径（按页序）' },
        pageCount: { type: 'number', description: 'PNG 页数（= PDF 页数）' },
        output: { type: 'string', description: '可选：裁剪后的渲染日志（≤1000 字符）' },
      },
      required: ['ok', 'message'],
    },
    render: jsonRender,
  },
  timeoutMs: 360_000,
  execute: async (args: PptsRenderParams) => runRender(args),
})

export const pptsTemplatesTool = definePptsTool({
  name: 'ppts_templates',
  description:
    '查询用户模板库与生成偏好（Web 设置页「演示文稿」维护）。action=list（缺省）全部模板+偏好+内置模板+用户模板包（精简投影）；' +
    'detail 单条全量（用户模板首次可能触发契约解析写缓存）；history 生成画像（Brief 确认时作默认值提案，历史让位于用户当下要求）；' +
    'recommend 按 scenario/industry/audience/tone/dark 规则打分推荐候选（含得分/理由/gaps，仅供用户确认）。' +
    '用户说「按模板 X 制作」或 Brief 涉及模板时先调用拿 id/路径与偏好；内置模板包与自定义模板包不要调 ppts_contract。' +
    '失败 code：bad-args / not-found / io-error。',
  parameters: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: ['list', 'detail', 'history', 'recommend'], description: 'list（缺省）=全部模板+偏好；detail=单条；history=生成画像；recommend=按场景/行业/受众/基调推荐' },
      id: { type: 'string', description: 'action=detail 时必填：模板 id 或名称（精确，不区分大小写）' },
      scenario: { type: 'string', description: 'recommend：使用场景（如 季度汇报/融资路演/教学培训/技术分享/产品发布）' },
      industry: { type: 'string', description: 'recommend：行业或领域（如 医疗/政务/制造/教育/电商/金融/能源）' },
      audience: { type: 'string', description: 'recommend：受众（如 高管/客户/学生/投资人/同行）' },
      tone: { type: 'string', description: 'recommend：风格基调（如 克制/活力/庄重/极简/深色）' },
      dark: { type: 'boolean', description: 'recommend：true=偏好深色主题，false=偏好浅色' },
      limit: { type: 'integer', description: 'recommend：返回条数（1–5，缺省 3；超界夹紧）' },
    },
    required: [],
    additionalProperties: false,
  },
  output: {
    schema: {
      type: 'object',
      properties: templatesOutputProperties,
      required: ['ok', 'message'],
    },
    render: jsonRender,
  },
  timeoutMs: 180_000,
  isConcurrencySafe: (args: unknown) => {
    const action = asRecord(args).action
    return action !== 'detail'
  },
  execute: async (args: PptsTemplatesParams) => {
    const raw = asRecord(args)
    const action = raw.action === undefined ? 'list' : raw.action
    if (action !== 'list' && action !== 'detail' && action !== 'history' && action !== 'recommend') {
      return fail('bad-args', '未知 action：' + String(raw.action) + '（支持 list/detail/history/recommend）')
    }
    if (action === 'detail') {
      if (!isNonEmptyString(raw.id)) return fail('bad-args', 'action=detail 需要 id（模板 id 或名称）')
      const record = findUserTemplate(raw.id)
      if (record !== null) {
        try { await ensureContract(record) } catch { /* 解析失败由 contract 摘要暴露，不阻断 detail */ }
      }
    }
    return runTemplates(raw as PptsTemplatesParams)
  },
})

export const pptsContractTool = definePptsTool({
  name: 'ppts_contract',
  description:
    '读取/物化未转换上传模板的排版契约（内置模板包与自定义模板包不走契约）。action=get（缺省）读取、无缓存时物化；ensure 强制物化；' +
    'status 只看状态（未物化时无 contract）。契约 status 必须 parsed（或用户选定 free）才能继续；' +
    'missing/ambiguous 时停下用 needs-input 让用户补规范或裁决，不得按默认排版继续。返回 levels[]（role/font/sizePt/lineSpacing/color）' +
    '与 constraints；levels[].role 即生成脚本写入 shape.name 的 sp:<role>。' +
    '失败 code：bad-args / not-found / state-conflict / python-missing / missing-dependency / io-error。',
  parameters: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: ['get', 'ensure', 'status'], description: 'get=读取（必要时物化）；ensure=强制物化；status=只看状态' },
      id: { type: 'string', description: '模板 id 或名称（精确，不区分大小写）' },
    },
    required: ['id'],
    additionalProperties: false,
  },
  output: {
    schema: {
      type: 'object',
      properties: contractOutputProperties,
      required: ['ok', 'message'],
    },
    render: jsonRender,
  },
  timeoutMs: 180_000,
  isConcurrencySafe: (args: unknown) => (asRecord(args).action ?? 'get') === 'status',
  execute: async (args: PptsContractParams) => {
    const raw = asRecord(args)
    const action = raw.action === undefined ? 'get' : raw.action
    if (action !== 'get' && action !== 'ensure' && action !== 'status') {
      return fail('bad-args', '未知 action：' + String(raw.action) + '（支持 get/ensure/status）')
    }
    const key = String(raw.id ?? '').trim()
    if (key === '') return fail('bad-args', 'action 需要 id（模板 id 或名称）')
    const record = findUserTemplate(key)
    if (record === null) return fail('not-found', '模板不存在：' + key + '（用 ppts_templates action=list 查看）')
    if (action === 'status') {
      const cached = readContract(record.id)
      if (cached === null) {
        return { ok: true, message: '契约尚未物化（action=get 或 ensure 可物化）', contractStatus: 'none' }
      }
      return {
        ok: true,
        message: '契约状态：' + cached.status,
        contract: cached,
        contractPath: contractFile(record.id),
        contractStatus: cached.status,
        mode: cached.mode ?? 'enforce',
        ...(cached.error !== undefined ? { error: cached.error } : {}),
        observed: cached.observed,
      }
    }
    let contract: TemplateContract | null = readContract(record.id)
    if (action === 'ensure' || contract === null) {
      contract = await ensureContract(record)
    }
    const ok = contract.status === 'parsed' || contract.status === 'free'
    return {
      ok,
      ...(ok ? {} : { code: 'state-conflict' as const }),
      message: ok
        ? (contract.status === 'free'
          ? '模板已选择自由设计（不套用模板层级规则，仅通用结构/排版门）'
          : '模板契约已就绪（' + String(contract.levels.length) + ' 个层级，hash ' + contract.sourceHash.slice(0, 19) + '…）')
        : '模板契约不可用（' + contract.status + '）：' + (contract.error ?? '请让用户补充模板规范或选择自由设计'),
      contract,
      contractPath: contractFile(record.id),
      contractStatus: contract.status,
      mode: contract.mode ?? 'enforce',
      ...(contract.error !== undefined ? { error: contract.error } : {}),
      observed: contract.observed,
      levels: contract.levels,
      constraints: contract.constraints,
    }
  },
})

export const pptsJobTool = definePptsTool({
  name: 'ppts_job',
  description:
    'Job 流水线工单桥（侧边栏「演示文稿」的 Job 流水线）。消息以「【流水线工单】」开头时使用。action=plan 提交逐页规划（pages + visualDirection，' +
    'G1 批准前置；模板包需带 page_role/layout/slots）；claim 认领工单；complete 完成回执（summary）；fail 记录失败（reason）；' +
    'artifact 登记产物（kind/path）；get 读取 Job 状态与 nextAction。返回 job 对象。' +
    '机器闸门由宿主脚本判定；用户闸门不能由本工具操作；不要自行宣称已通过。' +
    '失败 code：bad-args / not-found / state-conflict / io-error。',
  parameters: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: ['get', 'claim', 'complete', 'fail', 'artifact', 'plan'], description: 'get=读取；claim=认领工单；complete=完成回执；fail=记录失败；artifact=登记产物；plan=提交逐页规划与视觉方向' },
      jobId: { type: 'string', description: 'Job id（工单消息内）' },
      workOrderId: { type: 'string', description: '工单 id（claim/complete/fail 必填）' },
      summary: { type: 'string', description: 'plan：规划摘要；complete：交付摘要' },
      reason: { type: 'string', description: 'fail：失败原因（非空）' },
      kind: { type: 'string', enum: [...ARTIFACT_KINDS], description: 'artifact：工件类型' },
      path: { type: 'string', description: 'artifact：绝对路径' },
      pages: { type: 'array', items: { type: 'object' }, description: 'plan：逐页规划 [{title,purpose,bullets,pageType}]；模板包可带 id/page_role/layout/slots' },
      visualDirection: { type: 'string', description: 'plan：视觉方向（非空）' },
    },
    required: ['action', 'jobId'],
    additionalProperties: false,
  },
  output: {
    schema: {
      type: 'object',
      properties: {
        ok: { type: 'boolean' },
        code: { type: 'string', enum: ['bad-args', 'not-found', 'state-conflict', 'io-error'] },
        message: { type: 'string' },
        job: { type: 'object', description: 'Job 对象（含 gates/nextAction/workorders/artifacts/plan 等）' },
      },
      required: ['ok', 'message'],
    },
    render: jsonRender,
  },
  timeoutMs: 30_000,
  isConcurrencySafe: (args: unknown) => asRecord(args).action === 'get',
  execute: async (args: PptsJobParams) => {
    const raw = asRecord(args)
    const action = raw.action
    if (!(JOB_ACTIONS as readonly string[]).includes(String(action))) {
      return fail('bad-args', '未知 action：' + String(action) + '（支持 get/claim/complete/fail/artifact/plan）')
    }
    const jobId = String(raw.jobId ?? '').trim()
    if (jobId === '') return fail('bad-args', '缺少 jobId')
    try {
      if (action === 'get') return { ok: true, message: 'Job 状态已读取', job: requireJob(jobId) }
      if (action === 'plan') {
        if (raw.pages !== undefined && !Array.isArray(raw.pages)) {
          return fail('bad-args', 'action=plan 的 pages 必须是数组')
        }
        if (!isNonEmptyString(raw.visualDirection)) {
          return fail('bad-args', 'action=plan 需要非空 visualDirection')
        }
        const job = setJobPlan(jobId, {
          pages: raw.pages as Record<string, unknown>[] | undefined,
          visualDirection: raw.visualDirection,
          summary: raw.summary === undefined ? undefined : String(raw.summary),
        })
        return { ok: true, message: '页面规划已提交（' + String(job.plan?.outline.length ?? 0) + ' 页）；等待用户批准 G1', job }
      }
      if (action === 'artifact') {
        const kind = raw.kind
        const path = String(raw.path ?? '').trim()
        if (typeof kind !== 'string' || !(ARTIFACT_KINDS as readonly string[]).includes(kind) || path === '') {
          return fail('bad-args', 'artifact 需要 kind（pptx/pdf/html/png/report/script）与 path')
        }
        const job = addJobArtifact(jobId, { kind: kind as typeof ARTIFACT_KINDS[number], path, producedBy: 'builder' })
        return { ok: true, message: '产物已登记', job }
      }
      const workOrderId = String(raw.workOrderId ?? '').trim()
      if (workOrderId === '') return fail('bad-args', String(action) + ' 需要 workOrderId')
      if (action === 'claim') return { ok: true, message: '工单已认领', job: claimWorkOrder(jobId, workOrderId) }
      if (action === 'complete') return { ok: true, message: '工单已完成', job: completeWorkOrder(jobId, workOrderId, { summary: String(raw.summary ?? '') }) }
      if (action === 'fail') {
        const reason = String(raw.reason ?? '').trim()
        if (reason === '') return fail('bad-args', 'action=fail 需要非空 reason')
        return { ok: true, message: '工单失败已记录', job: failWorkOrder(jobId, workOrderId, reason) }
      }
      return fail('bad-args', '未知 action：' + String(action))
    } catch (error) {
      const mapped = mapStoreError(error)
      return fail(mapped.code, 'Job 工单操作失败：' + mapped.message)
    }
  },
})

export const pptsTaskTool = definePptsTool({
  name: 'ppts_task',
  description:
    '演示任务状态桥（Brief 带「任务 ID：<id>」时必须用）。action=stage 上报阶段；outline 提交页面大纲后立即停止等用户确认；' +
    'get 核对 confirmedOutlineVersion；artifact 登记产物路径；material 回报素材 ready/error（原因写 detail）；needs-input 请求补充；fail 记录失败；' +
    'done 申请完成（模板任务先跑结构/排版/模板一致性门，未过返回 qc-blocked + blockers，按 blockers 修正后重试，不得绕过）。' +
    '失败 code：bad-args/not-found/state-conflict/io-error + done 门码 contract-missing/no-artifact/invalid-artifact/qc-error/qc-blocked/qc-required。',
  parameters: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: ['stage', 'outline', 'artifact', 'material', 'needs-input', 'fail', 'done', 'get'],
        description: 'stage=上报阶段；outline=提交大纲并停下等确认；artifact=登记产物；material=回报素材读取结果；needs-input=请求补充；fail=记录失败；done=标记任务完成（产物登记后收口，状态转 completed）；get=读取状态',
      },
      taskId: { type: 'string', description: '任务 id（Brief 中的「任务 ID」）' },
      stageKey: { type: 'string', enum: [...STAGE_KEYS], description: 'action=stage：阶段键' },
      stageIndex: { type: 'number', description: 'action=stage：当前阶段序号（≥1 的整数）' },
      stageTotal: { type: 'number', description: 'action=stage：阶段总数（≥1 的整数）' },
      detail: { type: 'string', description: 'action=stage：当前阶段的具体说明（面板会展示）；action=material 且 materialStatus=error：读取失败原因' },
      pages: { type: 'array', items: { type: 'object' }, description: 'action=outline：页面数组（至少一页），每页 {id?,title,purpose?,bullets?,pageType?}' },
      artifactType: { type: 'string', enum: ['pptx', 'pdf', 'html'], description: 'action=artifact：产物类型' },
      artifactPath: { type: 'string', description: 'action=artifact：产物绝对路径' },
      materialId: { type: 'string', description: 'action=material：素材 id（Brief 内嵌素材清单中的 id）' },
      materialStatus: { type: 'string', enum: ['ready', 'error'], description: 'action=material：ready=素材已读通；error=读取失败（用 detail 附原因）' },
      question: { type: 'string', description: 'action=needs-input：需要用户回答的问题' },
      reason: { type: 'string', description: 'action=fail：失败原因（面板展示并可重试）' },
    },
    required: ['action', 'taskId'],
    additionalProperties: false,
  },
  output: {
    schema: {
      type: 'object',
      properties: {
        ok: { type: 'boolean' },
        code: {
          type: 'string',
          enum: [...TOOL_CODES, 'contract-missing', 'no-artifact', 'invalid-artifact', 'qc-error', 'qc-required'],
          description: '失败码；action=done 的模板门失败码：contract-missing / no-artifact / invalid-artifact / qc-error / qc-blocked / qc-required',
        },
        message: { type: 'string' },
        taskId: { type: 'string' },
        status: { type: 'string' },
        outlineVersion: { type: 'number' },
        confirmedOutlineVersion: { type: 'number' },
        pageCount: { type: 'number' },
        materialId: { type: 'string', description: 'action=material：被更新的素材 id' },
        materialStatus: { type: 'string', description: 'action=material：素材新状态（ready / error）' },
        blockers: { type: 'array', items: { type: 'object' }, description: 'action=done 门失败的结构化阻断项（page/shape/role/check/expected/actual）' },
        reports: { type: 'array', items: { type: 'string' }, description: '本次门生成的报告路径（契约副本 / 结构 / 排版 / 一致性）' },
      },
      required: ['ok', 'message'],
    },
    render: jsonRender,
  },
  timeoutMs: 600_000,
  isConcurrencySafe: (args: unknown) => asRecord(args).action === 'get',
  execute: async (args: PptsTaskParams) => {
    const raw = asRecord(args)
    if (raw.action === 'done') return runTaskDone(raw as unknown as PptsTaskParams)
    return runTask(raw as unknown as PptsTaskParams)
  },
})
