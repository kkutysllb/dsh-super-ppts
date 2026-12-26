/**
 * dsh-super-ppts 原生 Agent 工具（host 侧）。
 *
 * 工具面刻意收敛为 4 个，生成主体由技能层编排（agent 直跑 python / 写 HTML）：
 * - ppts_check     ：环境自检（Python 3 / pptx-designer / 渲染链），输出结构化报告。
 * - ppts_render    ：PPTX → PDF → PNG 渲染验收（跨平台，soffice 优先 / Win COM 可选）。
 * - ppts_templates ：模板库与生成偏好查询（设置页数据的 agent 侧唯一读取面）。
 * - ppts_task      ：演示任务状态桥（工作台任务的阶段/大纲确认/产物/失败上报）。
 *
 * 注册形态：dsh tools registry 的 raw definition（plain object，parameters 与
 * output.schema 均为 JSON Schema；output.render 返回 content-block 数组）。
 * 不 import @deepseek-ai/dsh-tools（defineTool）——保持零 npm 依赖红线
 * （github 直装不跑 npm install，host 侧第三方包不可 resolve）。
 *
 * 工程红线：所有外部进程一律 execFile 参数数组（禁 shell 字符串拼接）、带
 * timeout、固定 cwd 到插件包根。
 */
import { existsSync, statSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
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
import { contractFile, ensureContract, readContract, type TemplateContract } from './contracts.js'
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

export { packageRoot }

const COMPILER_SCRIPT = resolve(packageRoot, 'compiler', 'build_pptx.py')
const RENDER_SCRIPT = resolve(packageRoot, 'skills', 'ppts-pptx', 'scripts', 'render_pptx.py')


export { findPython } from './python.js'

export interface PptsCheckResult {
  ok: boolean
  message: string
  report?: string
}

/** 环境自检：委托 compiler/build_pptx.py --check 输出统一报告。 */
export async function runCheck(): Promise<PptsCheckResult> {
  const python = await findPython()
  if (!python) {
    return { ok: false, message: '未找到可用的 Python 3（已尝试 py -3 / python3 / python）。请安装 Python 3.10+ 后重试。' }
  }
  if (!existsSync(COMPILER_SCRIPT)) {
    return { ok: false, message: `编译桥缺失：${COMPILER_SCRIPT}` }
  }
  const result = await runOne(python.cmd, [...python.args, COMPILER_SCRIPT, '--check'], 120_000)
  const report = (result.stdout + '\n' + result.stderr).trim()
  return {
    ok: result.ok,
    message: result.ok ? '环境自检完成' : '环境自检发现问题（详见 report，可按建议修复后重试）',
    report,
  }
}

export interface PptsRenderParams {
  /** 待验收的 PPTX 绝对路径或相对当前工作目录的路径。 */
  pptxPath: string
  /** PNG 输出目录，缺省为 PPTX 同目录下 ./render_review/。 */
  outDir?: string
}

export interface PptsRenderResult {
  ok: boolean
  message: string
  output?: string
}

/** 渲染验收：PPTX → PDF → PNG，供视觉复核与返工。 */
export async function runRender(params: PptsRenderParams): Promise<PptsRenderResult> {
  const pptxPath = resolve(params.pptxPath)
  if (!existsSync(pptxPath)) {
    return { ok: false, message: `PPTX 文件未找到：${pptxPath}` }
  }
  // outDir 护栏（security-audit-host M5 纵深防御，起子进程前判定）：必须是
  // 已存在的目录。渲染文件名由 PPTX 基名决定（<base>.pdf/.png），输出位置
  // 本就是 Agent 的能力面（信任边界），这里收窄的是被诱导时的爆炸半径——
  // 不给「顺手在任意路径现造目录」留面（cron spool / autostart 之类敏感
  // 目录不会被现造）。缺省输出（PPTX 同目录 render_review/）不受影响。
  let outDir: string | null = null
  if (params.outDir !== undefined) {
    const candidate = resolve(params.outDir)
    try {
      if (!statSync(candidate).isDirectory()) {
        return { ok: false, message: `输出目录不是目录：${candidate}（outDir 必须是已存在的目录）` }
      }
      outDir = candidate
    } catch {
      return { ok: false, message: `输出目录不存在：${candidate}（outDir 必须是已存在的目录，请先创建）` }
    }
  }
  const python = await findPython()
  if (!python) {
    return { ok: false, message: '未找到可用的 Python 3，无法执行渲染验收。' }
  }
  if (!existsSync(RENDER_SCRIPT)) {
    return { ok: false, message: `渲染脚本缺失：${RENDER_SCRIPT}` }
  }
  const args = [...python.args, RENDER_SCRIPT, pptxPath]
  if (outDir !== null) args.push('--out', outDir)
  const result = await runOne(python.cmd, args, 300_000)
  const output = (result.stdout + '\n' + result.stderr).trim()
  return result.ok
    ? { ok: true, message: '渲染完成，请逐页复核 PNG 后决定交付或返工', output }
    : { ok: false, message: `渲染失败：${output.slice(-500)}` }
}

/* ── DSH tools registry 的 raw definition（plain object，零依赖注册形态） ── */

/** dsh tools registry 接受的最小定义形态（见 @deepseek-ai/dsh-tools register()）。 */
export interface DshToolDefinition {
  name: string
  description: string
  parameters: Record<string, unknown>
  output: {
    schema: Record<string, unknown>
    render: (args: unknown, value: unknown) => Array<{ type: string; text: string }>
  }
  timeoutMs?: number
  execute: (args: any) => Promise<unknown>
}

/** 工具输出的标准 JSON 呈现（content-block 数组）。 */
function jsonRender(_args: unknown, value: unknown): Array<{ type: string; text: string }> {
  return [{ type: 'text', text: JSON.stringify(value) }]
}

export const pptsCheckTool: DshToolDefinition = {
  name: 'ppts_check',
  description:
    'dsh-super-ppts 环境自检：探测 Python 3.10+ / pptx-designer 库 / PPTX 渲染验收链（soffice + pdftoppm）。' +
    '生成 PPTX 前先调用；缺 pptx-designer 时按报告提示执行 ' +
    '"python3 <插件包根>/compiler/build_pptx.py --ensure-deps" 自动安装。',
  parameters: { type: 'object', properties: {}, required: [], additionalProperties: false },
  output: {
    schema: {
      type: 'object',
      properties: {
        ok: { type: 'boolean' },
        message: { type: 'string' },
        report: { type: 'string' },
      },
      required: ['ok', 'message'],
    },
    render: jsonRender,
  },
  timeoutMs: 180_000,
  execute: async () => runCheck(),
}

export const pptsRenderTool: DshToolDefinition = {
  name: 'ppts_render',
  description:
    'PPTX 渲染验收：把生成的 PPTX 经 LibreOffice + poppler 转成逐页 PNG（PPTX → PDF → PNG），' +
    '供视觉复核与返工闭环。交付级 PPTX 在宣告完成前必须调用本工具并通过视觉复核。',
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
        message: { type: 'string' },
        output: { type: 'string' },
      },
      required: ['ok', 'message'],
    },
    render: jsonRender,
  },
  timeoutMs: 360_000,
  execute: async (args: PptsRenderParams) => runRender(args),
}

/* ── ppts_templates：模板库与生成偏好（设置页数据的 agent 侧读取面） ── */

export interface PptsTemplatesParams {
  /** list=全部模板+偏好（默认）；detail=单条模板全量；history=生成画像（任务库聚合）。 */
  action?: 'list' | 'detail' | 'history'
  /** action=detail 时必填：模板 id 或名称（名称精确匹配，不区分大小写）。 */
  id?: string
}

interface TemplateToolEntry {
  id: string
  name: string
  description: string
  /** .pptx 绝对路径（模板化生成直接用作基底）。 */
  path: string
  sizeMb: number
  uploadedAt: string
  isDefault: boolean
  /** 逐条硬性约束（模板描述 + 全局风格备注分句）；空数组 = 未声明任何约束。 */
  constraints: string[]
  /** 模板排版契约状态；none = 尚未解析。 */
  contract: { status: TemplateContract['status'] | 'none'; path: string | null; hash: string | null }
}

function sizeMbOf(record: TemplateRecord): number {
  return Math.round((record.size / 1024 / 1024) * 100) / 100
}

/**
 * 把「模板描述 + 风格备注」拆成逐条硬性约束，供技能线逐条落实并自检。
 *
 * 动机（实机反馈）：用户把字体/字号/行距/配色要求写在模板描述或风格备注里，
 * Agent 拿到整段散文时容易只当背景介绍、不当作可核对的门槛。拆条后每条都是
 * 一个可判定的验收项（配合 check_typography.py 机检）。
 */
function constraintsOf(description: string, styleNotes: string): string[] {
  const items: string[] = []
  for (const source of [description, styleNotes]) {
    if (typeof source !== 'string') continue
    for (const piece of source.split(/[。；;\n]+/)) {
      const item = piece.trim().replace(/^[，,、:：\s]+/, '')
      if (item.length >= 2) items.push(item)
    }
  }
  return items
}

function contractSummaryOf(record: TemplateRecord): TemplateToolEntry['contract'] {
  const contract = readContract(record.id)
  if (contract === null) return { status: 'none', path: null, hash: null }
  let path: string | null = null
  try { path = contractFile(record.id) } catch { path = null }
  return { status: contract.status, path, hash: contract.sourceHash }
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

function toToolEntry(record: TemplateRecord, defaultId: string | null, styleNotes: string): TemplateToolEntry {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    path: record.file,
    sizeMb: sizeMbOf(record),
    uploadedAt: record.uploadedAt,
    isDefault: record.id === defaultId,
    constraints: constraintsOf(record.description, styleNotes),
    contract: contractSummaryOf(record),
  }
}

/**
 * 内置模板的工具面投影：元数据 + pack（模板包目录 / layouts（含 thumb 路由） /
 * framework 槽位 schema / samples / narratives / engineMin）。path 指向包内
 * base.pptx（仅信息展示——内置包不走「以模板为基底」路径，走 vi_build outline 生成）。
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
    path: template.pack === undefined ? null : template.pack.directory + '/base.pptx',
    ...(template.pack !== undefined
      ? {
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

/** 模板库查询：list 返回全部模板 + 生成偏好 + 内置模板；detail 按 id/名称取单条；history 返回生成画像。 */
export function runTemplates(params: PptsTemplatesParams = {}):
  | { ok: true; message: string; count?: number; defaultTemplate?: TemplateToolEntry | null; prefs?: PptsPrefs; templates?: TemplateToolEntry[]; builtinTemplates?: readonly BuiltinTemplate[]; userPacks?: UserPackSummary[]; template?: TemplateToolEntry | Record<string, unknown>; pack?: unknown; userPack?: UserPackSummary; path?: string | null; history?: TaskHistoryInsights; hint?: string }
  | { ok: false; message: string } {
  try {
    const registry = loadRegistry()
    if (params.action === 'history') {
      const insights = summarizeHistory()
      return {
        ok: true,
        message: insights.total === 0
          ? '生成画像为空（还没有演示任务历史）'
          : `生成画像（近 ${insights.total} 个任务）：常用形态 ${insights.byFormat.pptx > insights.byFormat.html ? 'PPTX' : 'HTML'}，大纲返工率 ${Math.round(insights.outlineReworkRate * 100)}%`,
        history: insights,
        hint: '画像只反映历史，作 Brief 确认时的默认值提案（交付形态/模板/风格）；用户当下的明确要求永远优先于历史偏好',
      }
    }
    if (params.action === 'detail') {
      const key = String(params.id ?? '').trim()
      if (key === '') return { ok: false, message: 'action=detail 需要 id（模板 id 或名称）' }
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
          return { ok: true, message: `内置模板「${builtin.name}」`, template: builtinToolEntry(builtin) }
        }
        // 用户模板包（v2.3.1）：按 id 或精确名称查；返回 pack 投影 + base.pptx 路径。
        const userPacks = listUserPacks()
        const userPack = userPacks.find(item => item.id === key || item.name.toLowerCase() === lowered) ?? null
        if (userPack !== null) {
          const pack = userPackPackInfo(userPack.id)
          return {
            ok: true,
            message: `自定义模板包「${userPack.name}」（用户模板包；生成走宿主 vi_build 槽位路径，不需要 ppts_contract）`,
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
            path: pack === null ? null : pack.directory + '/base.pptx',
          }
        }
        return { ok: false, message: `模板不存在：${key}（用 action=list 查看全部）` }
      }
      // SKILL.md §5 让 Agent 用 action=detail 取「模板路径与偏好」；prefs 必须随 detail
      // 一并返回，否则风格备注只藏在 list 里，照技能文案行事的 Agent 会漏掉全局风格约束。
      return {
        ok: true,
        message: `模板「${record.name}」`,
        template: toToolEntry(record, registry.defaultTemplate, registry.prefs.styleNotes),
        prefs: registry.prefs,
      }
    }
    const templates = registry.templates.map(item => toToolEntry(item, registry.defaultTemplate, registry.prefs.styleNotes))
    const userPacks = listUserPacks()
    const result: { ok: true; message: string; count: number; defaultTemplate?: TemplateToolEntry; prefs: PptsPrefs; templates: TemplateToolEntry[]; builtinTemplates: readonly BuiltinTemplate[]; userPacks: UserPackSummary[]; hint?: string } = {
      ok: true,
      message: templates.length === 0 ? '模板库为空' : `共 ${templates.length} 个模板`,
      count: templates.length,
      prefs: registry.prefs,
      templates,
      builtinTemplates: loadBuiltinTemplates(),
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
    return { ok: false, message: `模板库读取失败：${message}` }
  }
}

export const pptsTemplatesTool: DshToolDefinition = {
  name: 'ppts_templates',
  description:
    '查询用户模板库与生成偏好（Web 设置页「演示文稿」维护的数据）。' +
    'list：全部模板（名称/id/绝对路径/描述/是否默认）+ 偏好（默认交付形态/渲染验收策略/输出目录/风格备注）；' +
    'detail：按 id 或名称取单条（同时返回 prefs，含风格备注）；' +
    'history：生成画像（任务库聚合——常用交付形态/模板、风格取值、大纲返工率、最近主题），Brief 确认时可作默认值提案，历史偏好让位于用户当下要求。' +
    '用户要求「按模板 X 制作 / 用我的模板」或 Brief 涉及模板时必须先调用本工具拿路径；' +
    '模板化 PPTX 用技能线 VI Build 路径（以模板为基底 Presentation(path)）。'
    + '每个模板条目带 constraints 数组（由模板描述 + 全局风格备注分句而来）：'
    + '**那是硬性验收项，必须逐条落实**，交付前用 check_typography.py 机检字体/最小字号/配色数等可判定项；'
    + 'constraints 为空表示用户未声明约束，此时才回落到技能线默认排版。'
    + '另外模板 .pptx 内部可能以文字写明分层字号规范（如「标题 24px / 正文 16px」）——'
    + '先用 template_spec.py 读出这些文字规则，不要只看缩略图。'
    + '每个模板条目还带 contract 摘要（status/path/hash）：status=parsed 才可用；生成前用 ppts_contract 读取层级规则。'
    + '返回中的 builtinTemplates 为插件内置模板（source=builtin，随插件版本提供，不可删除）；'
    + 'templates 为用户上传模板（source=user 口径，见各自 isDefault）；'
    + 'userPacks 为用户模板包（自定义模板包：内置包副本或上传模板转换而来）——'
    + 'detail 命中时返回 pack（frameworkSlots/headerSlots/layouts）与 base.pptx path，生成时 Brief 用 templateSource=custom 走宿主 vi_build 槽位路径。',
  parameters: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: ['list', 'detail', 'history'], description: 'list（默认）=全部模板+偏好；detail=单条；history=生成画像' },
      id: { type: 'string', description: 'action=detail 时必填：模板 id 或名称（精确，不区分大小写）' },
    },
    required: [],
    additionalProperties: false,
  },
  output: {
    schema: {
      type: 'object',
      properties: {
        ok: { type: 'boolean' },
        message: { type: 'string' },
        count: { type: 'number' },
        defaultTemplate: { type: 'object', description: '默认模板条目；未设置默认时本字段不出现（templates[].isDefault 亦可判断）' },
        prefs: { type: 'object' },
        templates: { type: 'array', items: { type: 'object' } },
        builtinTemplates: { type: 'array', items: { type: 'object' }, description: '插件内置模板（source=builtin，无 .pptx 基底，由技能线按大纲生成）' },
        userPacks: { type: 'array', items: { type: 'object' }, description: '用户模板包（source=user，自定义模板包；生成走宿主 vi_build 槽位路径）' },
        template: { type: 'object' },
        history: { type: 'object', description: 'action=history：生成画像（总量/成败、形态与模板分布、风格取值、大纲返工率、最近主题）' },
        hint: { type: 'string' },
      },
      required: ['ok', 'message'],
    },
    render: jsonRender,
  },
  timeoutMs: 180_000,
  execute: async (args: PptsTemplatesParams) => {
    if (args.action === 'detail' && typeof args.id === 'string') {
      const record = findUserTemplate(args.id)
      if (record !== null) {
        try { await ensureContract(record) } catch { /* 解析失败由 contract 摘要暴露，不阻断 detail */ }
      }
    }
    return runTemplates(args)
  },
}

/* ── ppts_contract：模板排版契约（只读/物化） ── */

export interface PptsContractParams {
  /** get=读取（无缓存时物化）；ensure=强制物化；status=只看状态。 */
  action?: 'get' | 'ensure' | 'status'
  /** 模板 id 或名称（精确，不区分大小写）。 */
  id: string
}

/** 模板契约的 agent 侧读取面：生成前拿结构化层级规则，而不是只看模板名。 */
export const pptsContractTool: DshToolDefinition = {
  name: 'ppts_contract',
  description:
    '读取/物化用户模板的排版契约（template_contract）。模板任务在生成前必须先调用：' +
    'action=ensure 让宿主用 template_spec.py 解析模板、归一化为 levelRules（role/字体/字号/行距/颜色），' +
    'action=get 返回已物化契约，action=status 只返回状态。' +
    '契约 status 必须是 parsed 才能继续；missing/ambiguous 时用 needs-input 让用户补规范或裁决，' +
    '不得按自己的默认排版继续。返回的 levels[].role 就是生成脚本要写到 shape.name 的 sp:<role> 标签。',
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
      properties: {
        ok: { type: 'boolean' },
        message: { type: 'string' },
        contract: { type: 'object', description: '模板契约（levels/constraints/observed/status 等）' },
        contractPath: { type: 'string' },
        contractStatus: { type: 'string' },
        levels: { type: 'array', items: { type: 'object' } },
        constraints: { type: 'array', items: { type: 'object' } },
      },
      required: ['ok', 'message'],
    },
    render: jsonRender,
  },
  timeoutMs: 180_000,
  execute: async (args: PptsContractParams) => {
    const key = String(args.id ?? '').trim()
    if (key === '') return { ok: false, message: 'action 需要 id（模板 id 或名称）' }
    const record = findUserTemplate(key)
    if (record === null) return { ok: false, message: `模板不存在：${key}（用 ppts_templates action=list 查看）` }
    const action = args.action ?? 'get'
    if (action === 'status') {
      const cached = readContract(record.id)
      return {
        ok: true,
        message: cached === null ? '契约尚未物化' : `契约状态：${cached.status}`,
        contract: cached,
        contractStatus: cached?.status ?? 'none',
        contractPath: cached === null ? undefined : contractFile(record.id),
      }
    }
    let contract: TemplateContract | null = readContract(record.id)
    if (action === 'ensure' || contract === null) {
      contract = await ensureContract(record)
    }
    const ok = contract.status === 'parsed' || contract.status === 'free'
    return {
      ok,
      message: ok
        ? (contract.status === 'free'
          ? '模板已选择自由设计（不套用模板层级规则，仅通用结构/排版门）'
          : `模板契约已就绪（${contract.levels.length} 个层级，hash ${contract.sourceHash.slice(0, 19)}…）`)
        : `模板契约不可用（${contract.status}）：${contract.error ?? '请让用户补充模板规范或选择自由设计'}`,
      contract,
      contractPath: contractFile(record.id),
      contractStatus: contract.status,
      levels: contract.levels,
      constraints: contract.constraints,
    }
  },
}

/* ── ppts_task：演示任务状态桥（面板 Agent 之间唯一的显式状态通道） ──
 * 面板创建任务后把 taskId 写进 Brief，Agent 必须经本工具上报阶段与大纲；
 * 提交大纲后任务转 waiting-outline 并「停下等确认」——这是防止高成本生成
 * 在结构未确认前启动的闸门。用户确认后，面板以同一会话提交继续指令，
 * Agent 用 action=get 读到 confirmedOutlineVersion 后继续生成；产物用
 * action=artifact 登记、生命周期用 action=done 收口（completed 是唯一
 * 经 done 动作到达的终态——结果视图与轮询停止都依赖它）。 */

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
  message: string
  taskId?: string
  status?: TaskStatus
  outlineVersion?: number
  confirmedOutlineVersion?: number
  pageCount?: number
  /** action=material：被更新的素材 id 与其新状态（回执，便于 Agent 核对）。 */
  materialId?: string
  materialStatus?: 'ready' | 'error'
  /** done 门失败时的稳定错误码。 */
  code?: string
  /** done 门失败时的结构化阻断项（page/shape/role/check/expected/actual）。 */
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

/** 任务状态桥：Agent 上报阶段/大纲/产物/补充/失败，或读取当前确认状态。 */
export function runTask(params: PptsTaskParams): PptsTaskResult {
  const taskId = String(params?.taskId ?? '').trim()
  if (taskId === '') return { ok: false, message: '缺少 taskId（取工作台 Brief 中的「任务 ID」）' }
  try {
    const task = requireTask(taskId)
    switch (params.action) {
      case 'stage': {
        const key = String(params.stageKey ?? '').trim()
        if (key === '') return { ok: false, message: 'action=stage 需要 stageKey' }
        const next = updateTask(taskId, {
          stage: {
            key,
            index: Number(params.stageIndex ?? 0),
            total: Number(params.stageTotal ?? 0),
            detail: params.detail === undefined ? undefined : String(params.detail),
          },
        })
        const mapped = STAGE_STATUS[key]
        const withStatus = mapped === undefined ? next : setStatus(taskId, mapped)
        return {
          ok: true,
          message: `阶段已上报：${key}`,
          taskId,
          status: withStatus.status,
          outlineVersion: withStatus.outlineVersion,
          confirmedOutlineVersion: withStatus.confirmedOutlineVersion ?? 0,
        }
      }
      case 'outline': {
        const saved = saveOutline(taskId, Array.isArray(params.pages) ? params.pages : [])
        return {
          ok: true,
          message: `大纲已记录（v${saved.outlineVersion}，${saved.outline?.pages.length ?? 0} 页）。`
            + '请立即停止后续生成，等待用户在工作台确认大纲后再继续（不要先生成 PPTX/HTML）。',
          taskId,
          status: saved.status,
          outlineVersion: saved.outlineVersion,
          confirmedOutlineVersion: saved.confirmedOutlineVersion ?? 0,
          pageCount: saved.outline?.pages.length ?? 0,
        }
      }
      case 'artifact': {
        const type = params.artifactType
        const path = String(params.artifactPath ?? '').trim()
        if (type !== 'pptx' && type !== 'pdf' && type !== 'html') {
          return { ok: false, message: 'action=artifact 需要 artifactType（pptx / pdf / html）' }
        }
        if (path === '') return { ok: false, message: 'action=artifact 需要 artifactPath' }
        const saved = addArtifact(taskId, { type, path, status: 'ready' })
        return { ok: true, message: `产物已登记：${type} → ${path}`, taskId, status: saved.status }
      }
      case 'material': {
        const materialId = String(params.materialId ?? '').trim()
        if (materialId === '') return { ok: false, message: 'action=material 需要 materialId（Brief 内嵌素材清单中的 id）' }
        const materialStatus = params.materialStatus
        if (materialStatus !== 'ready' && materialStatus !== 'error') {
          return { ok: false, message: 'action=material 需要 materialStatus（ready = 已读通 / error = 读失败）' }
        }
        const saved = setMaterialStatus(
          taskId,
          materialId,
          materialStatus,
          params.detail === undefined ? undefined : String(params.detail),
        )
        const name = saved.materials.find(item => item.id === materialId)?.name ?? materialId
        return {
          ok: true,
          message: materialStatus === 'error'
            ? `素材读取失败已记录：${name}（用户可在工作台重试或删除该素材后继续）`
            : `素材已读通：${name}`,
          taskId,
          status: saved.status,
          materialId,
          materialStatus,
        }
      }
      case 'needs-input': {
        const question = String(params.question ?? '').trim()
        if (question === '') return { ok: false, message: 'action=needs-input 需要 question' }
        appendEvent(taskId, 'needs-input', question)
        const saved = setStatus(taskId, 'needs-input')
        return { ok: true, message: `已请求用户补充：${question}`, taskId, status: saved.status }
      }
      case 'fail': {
        const reason = String(params.reason ?? '').trim()
        if (reason === '') return { ok: false, message: 'action=fail 需要 reason' }
        // 先转失败状态再压原因：setStatus 自身会追加一条「状态 → failed」事件，
        // 若反序则原因不是最后一条——面板「最近事件」直接展示原因更有用。
        setStatus(taskId, 'failed')
        const failed = appendEvent(taskId, 'fail', reason)
        return { ok: true, message: `已记录失败：${reason}（可重试当前阶段）`, taskId, status: failed.status }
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
            : `任务状态：${task.status}`,
          taskId,
          status: task.status,
          outlineVersion: task.outlineVersion,
          confirmedOutlineVersion: task.confirmedOutlineVersion ?? 0,
          pageCount: task.outline?.pages.length ?? 0,
        }
      }
      default:
        // 未知 action 不再静默等同 get：拼错时返回一份「任务状态」会被 Agent 当成上报成功
        // （例如把 outline 写成 outlines），而这恰恰是最需要立刻失败、而不是看起来成功的时刻。
        return {
          ok: false,
          message: `未知 action：${String(params.action)}（支持 stage/outline/artifact/material/needs-input/fail/done/get）`,
        }
    }
  } catch (error) {
    const message = error instanceof TaskStoreError ? error.message : String(error)
    return { ok: false, message: `任务状态桥失败：${message}` }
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
    return { ok: false, code: 'contract-missing', message: `模板不存在或已删除：${templateId}；请重新选择模板或改用「不使用模板」`, blockers: [], reports: [] }
  }
  const contract = await (deps.ensureContract ?? ensureContract)(record)
  if (contract.status !== 'parsed') {
    return {
      ok: false,
      code: 'contract-missing',
      message: `模板契约不可用（${contract.status}）：${contract.error ?? '请补充模板规范后重试'}`,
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
    return { ok: false, code: 'invalid-artifact', message: `产物不是可读的 .pptx 文件：${artifactPath}`, blockers: [], reports: [] }
  }
  if (workspace !== '') {
    const root = resolve(workspace)
    if (artifactPath !== root && !artifactPath.startsWith(root + sep)) {
      return { ok: false, code: 'invalid-artifact', message: `产物路径不在任务工作区内：${artifactPath}`, blockers: [], reports: [] }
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
  const summary = qc.ok ? '模板一致性门通过' : `模板一致性门未通过：${qc.blockers.length} 项`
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
  const taskId = String(params?.taskId ?? '').trim()
  if (taskId === '') return { ok: false, message: '缺少 taskId（取工作台 Brief 中的「任务 ID」）' }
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
    const message = error instanceof TaskStoreError ? error.message : String(error)
    return { ok: false, message: `任务完成门失败：${message}` }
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
  /** plan：逐页规划 {title,purpose?,bullets[],pageType?}[]。 */
  pages?: Record<string, unknown>[]
  /** plan：视觉方向。 */
  visualDirection?: string
}

export const pptsJobTool: DshToolDefinition = {
  name: 'ppts_job',
  description:
    'Job 流水线工单桥（侧边栏「演示文稿」的 Job 流水线）。收到以「【流水线工单】」开头的消息时使用：' +
    'action=plan 提交逐页规划（pages=[{title,purpose,bullets,pageType}] + visualDirection），G1 批准前必须已提交；' +
    'action=claim 认领工单，action=complete 完成后回执（summary），action=fail 记录失败，' +
    'action=artifact 登记产物（kind/path），action=get 读取 Job 状态与 nextAction。' +
    '机器闸门由宿主脚本判定；不要自行宣称已通过。用户闸门不能由本工具操作。',
  parameters: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: ['get', 'claim', 'complete', 'fail', 'artifact', 'plan'], description: 'get=读取；claim=认领工单；complete=完成回执；fail=记录失败；artifact=登记产物；plan=提交逐页规划与视觉方向' },
      jobId: { type: 'string', description: 'Job id（工单消息内）' },
      workOrderId: { type: 'string', description: '工单 id（claim/complete/fail 必填）' },
      summary: { type: 'string', description: 'plan：规划摘要；complete：交付摘要' },
      reason: { type: 'string', description: 'fail：失败原因' },
      kind: { type: 'string', enum: ['pptx', 'pdf', 'html', 'png', 'report', 'script'], description: 'artifact：工件类型' },
      path: { type: 'string', description: 'artifact：绝对路径' },
      pages: { type: 'array', items: { type: 'object' }, description: 'plan：逐页规划 [{title,purpose,bullets,pageType}]' },
      visualDirection: { type: 'string', description: 'plan：视觉方向' },
    },
    required: ['action', 'jobId'],
    additionalProperties: false,
  },
  output: {
    schema: {
      type: 'object',
      properties: {
        ok: { type: 'boolean' },
        message: { type: 'string' },
        job: { type: 'object' },
      },
      required: ['ok', 'message'],
    },
    render: jsonRender,
  },
  timeoutMs: 30_000,
  execute: async (args: PptsJobParams) => {
    const jobId = String(args.jobId ?? '').trim()
    if (jobId === '') return { ok: false, message: '缺少 jobId' }
    try {
      if (args.action === 'get') return { ok: true, message: 'Job 状态已读取', job: requireJob(jobId) }
      if (args.action === 'plan') {
        const job = setJobPlan(jobId, { pages: args.pages, visualDirection: args.visualDirection, summary: args.summary })
        return { ok: true, message: '页面规划已提交（' + (job.plan?.outline.length ?? 0) + ' 页）；等待用户批准 G1', job }
      }
      const workOrderId = String(args.workOrderId ?? '').trim()
      if (args.action === 'artifact') {
        const kind = args.kind
        const path = String(args.path ?? '').trim()
        if (kind === undefined || path === '') return { ok: false, message: 'artifact 需要 kind 与 path' }
        const job = addJobArtifact(jobId, { kind, path, producedBy: 'builder' })
        return { ok: true, message: '产物已登记', job }
      }
      if (workOrderId === '') return { ok: false, message: args.action + ' 需要 workOrderId' }
      if (args.action === 'claim') return { ok: true, message: '工单已认领', job: claimWorkOrder(jobId, workOrderId) }
      if (args.action === 'complete') return { ok: true, message: '工单已完成', job: completeWorkOrder(jobId, workOrderId, { summary: String(args.summary ?? '') }) }
      if (args.action === 'fail') return { ok: true, message: '工单失败已记录', job: failWorkOrder(jobId, workOrderId, String(args.reason ?? '')) }
      return { ok: false, message: '未知 action：' + String(args.action) }
    } catch (error) {
      return { ok: false, message: 'Job 工单操作失败：' + String((error as Error)?.message ?? error) }
    }
  },
}

export const pptsTaskTool: DshToolDefinition = {
  name: 'ppts_task',
  description:
    '演示任务状态桥（工作台创建的任务专用）。当 Brief 中带有「任务 ID：<id>」时必须使用本工具：' +
    'action=stage 上报阶段（analyzing/planning/building/reviewing）；' +
    'action=outline 提交页面大纲（{title,purpose,bullets,pageType}[]）——提交后任务转入「等待确认大纲」，' +
    '你必须立即停止后续生成，等用户在工作台确认；' +
    'action=get 读取当前状态与 confirmedOutlineVersion（收到「大纲已确认」消息后可先用它核对）；' +
    'action=artifact 登记产物路径；action=needs-input 请求用户补充信息；action=fail 记录失败原因与可恢复动作；' +
    'action=material 回报素材读取结果（materialId + materialStatus）——读成功报 ready，' +
    '读失败报 error 并用 detail 附原因，用户即可在工作台重试或删除该素材；' +
    'action=done 申请完成任务（completed）——所有产物登记完毕后必须调用一次；模板任务会先跑结构/排版/模板一致性三道机器门，未通过返回 ok:false + code=qc-blocked + blockers，任务保持未完成，按 blockers 修正后重试。',
  parameters: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: ['stage', 'outline', 'artifact', 'material', 'needs-input', 'fail', 'done', 'get'],
        description: 'stage=上报阶段；outline=提交大纲并停下等确认；artifact=登记产物；material=回报素材读取结果；needs-input=请求补充；fail=记录失败；done=标记任务完成（产物登记后收口，状态转 completed）；get=读取状态',
      },
      taskId: { type: 'string', description: '任务 id（Brief 中的「任务 ID」）' },
      stageKey: { type: 'string', description: 'action=stage：阶段键（analyzing / planning / building / reviewing）' },
      stageIndex: { type: 'number', description: 'action=stage：当前阶段序号（从 1 起）' },
      stageTotal: { type: 'number', description: 'action=stage：阶段总数' },
      detail: { type: 'string', description: 'action=stage：当前阶段的具体说明（面板会展示）；action=material 且 materialStatus=error：读取失败原因' },
      pages: { type: 'array', items: { type: 'object' }, description: 'action=outline：页面数组，每页 {id?,title,purpose?,bullets?,pageType?}' },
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
        message: { type: 'string' },
        taskId: { type: 'string' },
        status: { type: 'string' },
        outlineVersion: { type: 'number' },
        confirmedOutlineVersion: { type: 'number' },
        pageCount: { type: 'number' },
        materialId: { type: 'string', description: 'action=material：被更新的素材 id' },
        materialStatus: { type: 'string', description: 'action=material：素材新状态（ready / error）' },
        code: { type: 'string', description: 'action=done 门失败码：contract-missing / no-artifact / invalid-artifact / qc-error / qc-blocked' },
        blockers: { type: 'array', items: { type: 'object' }, description: 'action=done 门失败的结构化阻断项（page/shape/role/check/expected/actual）' },
        reports: { type: 'array', items: { type: 'string' }, description: '本次门生成的报告路径（契约副本 / 结构 / 排版 / 一致性）' },
      },
      required: ['ok', 'message'],
    },
    render: jsonRender,
  },
  timeoutMs: 300_000,
  execute: async (args: PptsTaskParams) => (args.action === 'done' ? runTaskDone(args) : runTask(args)),
}
