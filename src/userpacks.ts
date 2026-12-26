/**
 * 用户模板包（User Packs）宿主侧（v2.3.1）。
 *
 * 用户包目录：<DSH_HOME>/super-ppts/user-packs/<id>/，与内置模板包同构
 * （base.pptx / context.json / meta.json / layouts/ / thumbs/），由 Python 侧
 * CLI（skills/ppts-pptx/scripts/user_pack.py）创建与维护：
 * - copy    ：内置包 → 用户包副本（id 自动 copy-<短名>-<4hex>）
 * - convert ：上传模板 .pptx → 转换包（id 自动 up-<6hex>）
 * - review / patch / verify：审校视图数据、纯元数据补丁、健康校验
 *
 * 立场：
 * - 列表/详情读 meta.json + context.json（纯 Node，不调 Python）；写操作
 *   （copy/convert/patch）与校验走 CLI——Python 侧是包语义的唯一真源；
 * - CLI stdout 末行是 JSON；ok:false 抛 UserPackCliError（code 透传给路由层）；
 * - 元数据投影（userPackPackInfo）复用 builtin-templates 的槽位 schema 解析，
 *   与内置包共用同一套 BuiltinPack 形状（面板与 vi_build 管线零特判）。
 */
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { frameworkSlotsOf, headerSlotsOf, readLayoutJson, layoutFamilyOf, findBuiltinPackDirectory, type BuiltinPack } from './builtin-templates.js'
import { findEnginePython, runPython, type PythonCommand, type PythonRunResult } from './python.js'
import { packageRoot } from './paths.js'
import { STORE_ROOT, loadRegistry } from './templates.js'

/** 用户模板包脚本（引擎解释器执行）。 */
export const USER_PACK_SCRIPT = join(packageRoot, 'skills', 'ppts-pptx', 'scripts', 'user_pack.py')
/** 用户包根目录（与 jobs/templates 同一存储根）。 */
export const USER_PACKS_ROOT = join(STORE_ROOT, 'user-packs')
/** 包 id 白名单（也是缩略图路由与目录拼路径的前提）。 */
export const USER_PACK_ID_RE = /^[a-z0-9-]+$/

/** CLI 侧可预期失败（code 由 Python 透传；environment = 引擎解释器缺失）。 */
export class UserPackCliError extends Error {
  constructor(
    readonly code: 'bad-request' | 'not-found' | 'conflict' | 'environment' | 'internal',
    message: string,
  ) {
    super(message)
  }
}

/** CLI review JSON（面板直接消费；宿主原样透传）。 */
export type UserPackReview = Record<string, unknown>

/** 面板/工具共用的用户包摘要（meta.json 投影，不调 Python）。 */
export interface UserPackSummary {
  id: string
  name: string
  description: string
  scenario: string
  tags: string[]
  accent: string
  darkMode: boolean
  kind: string
  copiedFrom: string | null
  source: 'user'
  frameworkRoles: string[]
  layouts: string[]
  layoutCount: number
  createdAt: string
}

/** CLI 运行器注入面（测试不依赖真引擎）。 */
export interface UserPackCliDeps {
  findEngine?: () => Promise<PythonCommand | null>
  runCli?: (python: PythonCommand, args: readonly string[]) => Promise<{ ok: boolean; stdout: string; stderr: string }>
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function readJsonFile(file: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'))
    if (parsed !== null && typeof parsed === 'object') return parsed as Record<string, unknown>
  } catch { /* 缺失/损坏按空对象处理 */ }
  return {}
}

function isUserPackDirectory(directory: string): boolean {
  return existsSync(join(directory, 'base.pptx'))
    && existsSync(join(directory, 'meta.json'))
    && existsSync(join(directory, 'context.json'))
}

/** 按 id 定位用户包目录；id 非法或包不完整返回 null。 */
export function findUserPackDirectory(id: string): string | null {
  if (!USER_PACK_ID_RE.test(id)) return null
  const directory = join(USER_PACKS_ROOT, id)
  return isUserPackDirectory(directory) ? directory : null
}

function summaryOf(directory: string, id: string): UserPackSummary | null {
  const meta = readJsonFile(join(directory, 'meta.json'))
  if (asString(meta.id) === '') return null
  const context = readJsonFile(join(directory, 'context.json'))
  return {
    id: asString(meta.id) || id,
    name: asString(meta.name) || id,
    description: asString(meta.description),
    scenario: asString(meta.scenario),
    tags: asStringArray(meta.tags),
    accent: asString(meta.accent) || '#2F6FEB',
    darkMode: meta.dark_mode === true || context.dark_mode === true,
    kind: asString(meta.kind) || 'converted',
    copiedFrom: asString(meta.copiedFrom) === '' ? null : asString(meta.copiedFrom),
    source: 'user',
    frameworkRoles: asStringArray(meta.framework_roles),
    layouts: asStringArray(meta.layouts).filter(layoutId => USER_PACK_ID_RE.test(layoutId)),
    layoutCount: typeof meta.layoutCount === 'number' ? meta.layoutCount : asStringArray(meta.layouts).length,
    createdAt: asString(meta.createdAt),
  }
}

/** 扫描用户包目录（meta.json+base.pptx+context.json 齐全才算包；坏 id/坏包跳过）。 */
export function listUserPacks(): UserPackSummary[] {
  let names: string[]
  try { names = readdirSync(USER_PACKS_ROOT) } catch { return [] }
  const out: UserPackSummary[] = []
  for (const name of names) {
    if (!USER_PACK_ID_RE.test(name)) continue
    const directory = join(USER_PACKS_ROOT, name)
    if (!isUserPackDirectory(directory)) continue
    const summary = summaryOf(directory, name)
    if (summary !== null) out.push(summary)
  }
  return out.sort((left, right) => left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id))
}

/** core samples.json（Agent few-shot；用户包无本地 samples 时回落）。 */
const CORE_SAMPLES_FILE = join(packageRoot, 'skills', 'ppts-pptx', 'assets', 'layouts', 'samples.json')

/**
 * 用户包的 BuiltinPack 形状投影（ppts_templates detail / 面板预览共用）：
 * layouts 来自 meta.layouts，版式 JSON 先包内 layouts/ 再核心版式库；
 * 槽位 schema 复用 builtin-templates 的 context.json 解析。
 */
export function userPackPackInfo(id: string): BuiltinPack | null {
  const directory = findUserPackDirectory(id)
  if (directory === null) return null
  const meta = readJsonFile(join(directory, 'meta.json'))
  const context = readJsonFile(join(directory, 'context.json'))
  const families = asStringArray(meta.families)
  const localSamples = join(directory, 'samples.json')
  const engine = meta.engine !== null && typeof meta.engine === 'object' ? (meta.engine as Record<string, unknown>) : {}
  const narratives: Record<string, { title: string; pages: readonly string[] }> = {}
  if (meta.narratives !== null && typeof meta.narratives === 'object') {
    for (const [key, value] of Object.entries(meta.narratives as Record<string, unknown>)) {
      if (value === null || typeof value !== 'object') continue
      const record = value as Record<string, unknown>
      narratives[key] = { title: asString(record.title) || key, pages: asStringArray(record.pages) }
    }
  }
  return {
    directory,
    layouts: asStringArray(meta.layouts).filter(layoutId => USER_PACK_ID_RE.test(layoutId)).map(layoutId => {
      const layoutJson = readLayoutJson(directory, layoutId)
      const record = layoutJson === null ? {} : layoutJson as Record<string, unknown>
      return {
        id: layoutId,
        family: layoutFamilyOf(layoutId, layoutJson, families),
        variantId: asString(record.variant_id) || layoutId,
        title: asString(record.title) || layoutId,
        goals: Array.isArray(record.goals) ? record.goals.filter((item): item is string => typeof item === 'string') : [],
        thumb: '/super-ppts/user-packs/thumb/' + id + '/' + layoutId + '.jpg',
      }
    }),
    frameworkRoles: asStringArray(meta.framework_roles),
    frameworkSlots: frameworkSlotsOf(context),
    headerSlots: headerSlotsOf(context),
    darkMode: meta.dark_mode === true || context.dark_mode === true,
    engineMin: asString(engine.min) || asString(engine.version),
    narratives,
    samplesPath: existsSync(localSamples) ? localSamples : CORE_SAMPLES_FILE,
  }
}

/** 缩略图路由解析：<id>/<name>.jpg → USER_PACKS_ROOT/<id>/thumbs/<name>.jpg；白名单不命中 null。 */
export function resolveUserPackThumbPath(rest: string): string | null {
  const match = /^([a-z0-9-]+)\/([a-z0-9-]+\.jpg)$/.exec(rest)
  if (match === null) return null
  return join(USER_PACKS_ROOT, match[1], 'thumbs', match[2])
}

/* ── CLI 运行器 ── */

function parseCliJson(stdout: string): Record<string, unknown> | null {
  const lines = stdout.trim().split('\n')
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = (lines[index] ?? '').trim()
    if (!line.startsWith('{')) continue
    try {
      const parsed: unknown = JSON.parse(line)
      if (parsed !== null && typeof parsed === 'object') return parsed as Record<string, unknown>
    } catch { continue }
  }
  return null
}

/** 用引擎解释器跑 user_pack.py；末行 JSON 解析；ok:false 抛 UserPackCliError。 */
export async function runUserPackCli(args: readonly string[], deps: UserPackCliDeps = {}): Promise<Record<string, unknown>> {
  const python = await (deps.findEngine ?? findEnginePython)()
  if (python === null) {
    throw new UserPackCliError('environment', '未找到带 pptx_designer 的解释器（PATH 探测与插件 venv 回落均失败），无法执行用户模板包操作')
  }
  const run = deps.runCli ?? (async (resolved: PythonCommand, cliArgs: readonly string[]) => {
    const result: PythonRunResult = await runPython(resolved, [USER_PACK_SCRIPT, ...cliArgs], 600_000)
    return { ok: result.ok, stdout: result.stdout, stderr: result.stderr }
  })
  const outcome = await run(python, args)
  const parsed = parseCliJson(outcome.stdout)
  if (parsed === null) {
    throw new UserPackCliError('internal', 'user_pack 输出不可解析：' + (outcome.stderr || outcome.stdout).slice(0, 500))
  }
  if (parsed.ok === false) {
    throw new UserPackCliError(
      (typeof parsed.code === 'string' && ['bad-request', 'not-found', 'conflict', 'environment'].includes(parsed.code)
        ? parsed.code
        : 'internal') as UserPackCliError['code'],
      asString(parsed.error) || '用户模板包操作失败',
    )
  }
  return parsed
}

function uniquePackId(prefix: string, bytes: number): string {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const id = prefix + '-' + randomBytes(bytes).toString('hex')
    if (!existsSync(join(USER_PACKS_ROOT, id))) return id
  }
  throw new UserPackCliError('conflict', '无法生成唯一的用户包 id，请重试')
}

/** 内置包 → 用户包副本（CLI copy）；返回 review。 */
export async function copyBuiltinToUserPack(builtinId: string, opts: { name?: string } = {}, deps: UserPackCliDeps = {}): Promise<UserPackReview> {
  const source = findBuiltinPackDirectory(builtinId)
  if (source === null) throw new UserPackCliError('not-found', '内置模板包不存在或没有包投影：' + builtinId)
  const short = builtinId.replace(/^builtin-/, '').replace(/[^a-z0-9-]/g, '').slice(0, 20) || 'pack'
  mkdirSync(USER_PACKS_ROOT, { recursive: true })
  const id = uniquePackId('copy-' + short, 2)
  const parsed = await runUserPackCli([
    'copy', '--from', source, '--out-dir', join(USER_PACKS_ROOT, id), '--id', id,
    ...(opts.name !== undefined && opts.name !== '' ? ['--name', opts.name] : []),
  ], deps)
  return parsed.review as UserPackReview
}

/** 上传模板 .pptx → 转换包（CLI convert）；返回 review。 */
export async function convertTemplateToUserPack(templateId: string, opts: { name?: string } = {}, deps: UserPackCliDeps = {}): Promise<UserPackReview> {
  const record = loadRegistry().templates.find(item => item.id === templateId)
  if (record === undefined) throw new UserPackCliError('not-found', '上传模板不存在：' + templateId)
  mkdirSync(USER_PACKS_ROOT, { recursive: true })
  const id = uniquePackId('up', 3)
  const parsed = await runUserPackCli([
    'convert', '--pptx', record.file, '--out-dir', join(USER_PACKS_ROOT, id), '--id', id,
    '--name', opts.name !== undefined && opts.name !== '' ? opts.name : record.name + ' 模板包',
  ], deps)
  return parsed.review as UserPackReview
}

/** 审校视图数据（CLI review）；缺包 not-found。 */
export async function getUserPackReview(id: string, deps: UserPackCliDeps = {}): Promise<UserPackReview> {
  const directory = findUserPackDirectory(id)
  if (directory === null) throw new UserPackCliError('not-found', '用户模板包不存在：' + id)
  const parsed = await runUserPackCli(['review', '--pack', directory], deps)
  return parsed.review as UserPackReview
}

/** 审校保存（CLI patch；patch JSON 经临时文件传给 CLI）；返回 review。 */
export async function patchUserPack(id: string, patch: unknown, deps: UserPackCliDeps = {}): Promise<UserPackReview> {
  const directory = findUserPackDirectory(id)
  if (directory === null) throw new UserPackCliError('not-found', '用户模板包不存在：' + id)
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) {
    throw new UserPackCliError('bad-request', 'patch 必须是对象')
  }
  const staging = mkdtempSync(join(tmpdir(), 'ppts-user-patch-'))
  const patchFile = join(staging, 'patch.json')
  try {
    writeFileSync(patchFile, JSON.stringify(patch, null, 2) + '\n', 'utf8')
    const parsed = await runUserPackCli(['patch', '--pack', directory, '--patch', patchFile], deps)
    return parsed.review as UserPackReview
  } finally {
    rmSync(staging, { recursive: true, force: true })
  }
}

/** 健康校验（CLI verify）；返回 verify。 */
export async function verifyUserPack(id: string, deps: UserPackCliDeps = {}): Promise<Record<string, unknown>> {
  const directory = findUserPackDirectory(id)
  if (directory === null) throw new UserPackCliError('not-found', '用户模板包不存在：' + id)
  const parsed = await runUserPackCli(['verify', '--pack', directory], deps)
  return parsed.verify as Record<string, unknown>
}

/** 删除用户包：仅 USER_PACKS_ROOT 下白名单 id 目录；幂等（不存在不报错）。 */
export function deleteUserPack(id: string): void {
  if (!USER_PACK_ID_RE.test(id)) throw new UserPackCliError('bad-request', '非法用户包 id：' + id)
  rmSync(join(USER_PACKS_ROOT, id), { recursive: true, force: true })
}
