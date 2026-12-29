/**
 * Job 流水线存储层（host 侧，零 npm 依赖）。
 *
 * Job = 一次演示制作：Brief + 6 段阶段 + 6 个闸门 + 工件 revision + 工单队列。
 * 与旧 tasks 存储分离：旧 status 是 Agent 自述，Job 的 gate 由宿主验收。
 *
 * 纪律：
 * - 全部写盘 tmp + rename；单 Job 损坏不阻断列表；
 * - id 白名单后才拼路径；事件 append-only；
 * - 机器门通过/失败由 checks 计算；用户门只能 approve/reject；
 * - 同 Job 串行工单；重复派单按 stage+title 去重；
 * - G3 失败自动生成修复工单，3 轮后 blocked（严格阻断，无 override）。
 */
import { createHash, randomBytes } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { STORE_ROOT, loadRegistry } from './templates.js'
import { readContract, contractContentHash } from './contracts.js'
import type { TaskBrief, TaskWorkspace } from './tasks.js'

export const JOBS_ROOT = join(STORE_ROOT, 'jobs')
const JOB_ID_RE = /^job-[0-9a-f]{6,16}$/
const MAX_WORKORDERS = 200

export type JobFormat = 'pptx' | 'html'
export type JobStage = 'brief' | 'plan' | 'build' | 'conformance' | 'visual' | 'delivery' | 'blocked'
export type JobStatus = 'active' | 'waiting-user' | 'blocked' | 'delivered' | 'cancelled'
export type GateId = 'G0' | 'G1' | 'G2' | 'G3' | 'G4' | 'G5'
export type GateKind = 'machine' | 'user'
export type GateStatus = 'pending' | 'ready' | 'passed' | 'approved' | 'rejected' | 'blocked'
export type CheckStatus = 'PASS' | 'WARN' | 'FAIL' | 'UNVERIFIED' | 'ERROR'
export type WorkOrderStatus = 'queued' | 'running' | 'done' | 'failed' | 'cancelled' | 'blocked'
export type WorkOrderRole = 'planner' | 'builder' | 'user'
export type ArtifactKind = 'pptx' | 'pdf' | 'html' | 'png' | 'report' | 'script'

export interface JobGateCheck {
  id: string
  status: CheckStatus
  reportPath?: string
  detail?: string
  /** 证据绑定的产物 revision/sha 与模板契约内容指纹（过期即不可用于批准）。 */
  revision?: number
  sha256?: string
  contractHash?: string
  /** 宿主生成的视觉证据（渲染 PDF/PNG 路径、HTML 截图路径等）。 */
  evidence?: Record<string, unknown>
}

export type GateActionRequired = 'contract' | 'environment'

export interface JobGate {
  id: GateId
  kind: GateKind
  stage: JobStage
  status: GateStatus
  checks: JobGateCheck[]
  blockers: unknown[]
  approvedBy?: string
  approvedAt?: string
  note?: string
  /** 需要用户/环境介入、自动修复无法解决的阻断原因。 */
  actionRequired?: GateActionRequired
}

export interface PlanPage {
  id?: string
  title: string
  purpose?: string
  bullets: string[]
  pageType?: string
  /** 框架页角色 / 模板包版式 id（内置模板包 outline：cover/section/closing/content）。 */
  pageRole?: string
  layout?: string
  /** vi_build outline 的 slots（内置模板包路径；对象，深度上限 40，序列化 ≤ 20KB）。 */
  slots?: Record<string, unknown>
}

export interface JobPlan {
  outline: PlanPage[]
  visualDirection?: string
  summary?: string
  submittedAt: string
}

export interface DeliveryManifest {
  schemaVersion: 1
  jobId: string
  title: string
  format: JobFormat
  deliveredAt: string
  artifacts: Array<{ kind: ArtifactKind; revision: number; path: string; sha256: string; size: number }>
  derived: Array<{ kind: string; path: string; sha256: string; size: number }>
  gates: Record<GateId, { status: GateStatus; approvedBy?: string; approvedAt?: string; checks: JobGateCheck[] }>
  plan?: { pages: number; visualDirection?: string } | null
  contract?: { templateId: string; mode?: string; status?: string; sourceHash?: string; contractHash?: string } | null
}

export interface JobDelivery {
  manifestPath: string
  manifestHash: string
  deliveredAt: string
}

export interface JobModel {
  provider: string
  model: string
  reasoningEffort?: string
  label?: string
}

export interface JobMaterial {
  id: string
  name: string
  size: number
  status: 'pending' | 'ready' | 'error'
  path?: string
  createdAt: string
}

export interface JobArtifact {
  id: string
  kind: ArtifactKind
  path: string
  revision: number
  sha256?: string
  size?: number
  status: 'ready' | 'stale' | 'missing'
  producedBy: 'builder' | 'host' | 'user'
  createdAt: string
}

export interface WorkOrder {
  id: string
  jobId: string
  role: WorkOrderRole
  stage: JobStage
  title: string
  prompt: string
  acceptance: string[]
  dependsOn: string[]
  status: WorkOrderStatus
  attempt: number
  handoffId?: string
  sessionId?: string
  result?: { summary?: string; artifacts?: string[] }
  createdAt: string
  startedAt?: string
  finishedAt?: string
}

export interface NextAction {
  kind: 'gate' | 'workorder' | 'manual' | 'blocked' | 'none'
  gateId?: GateId
  workOrderId?: string
  reason?: string
}

export interface Job {
  schemaVersion: 1
  id: string
  title: string
  format: JobFormat
  stage: JobStage
  status: JobStatus
  brief: TaskBrief
  workspace: TaskWorkspace
  model?: JobModel
  sessionId?: string
  gates: Record<GateId, JobGate>
  artifacts: JobArtifact[]
  materials: JobMaterial[]
  workorders: WorkOrder[]
  plan?: JobPlan
  /** 内置模板包 vi_build 生成记录（宿主产物的证据回链）。 */
  viBuild?: { outlinePath: string; reportPath: string; status: string; revision: number }
  delivery?: JobDelivery
  repairCycles: number
  nextAction: NextAction
  createdAt: string
  updatedAt: string
}

export class JobStoreError extends Error {
  constructor(
    readonly code: 'bad-request' | 'not-found' | 'conflict' | 'fs-error',
    message: string,
  ) {
    super(message)
  }
}

const GATE_SPECS: Record<GateId, { kind: GateKind; stage: JobStage; order: number }> = {
  G0: { kind: 'user', stage: 'brief', order: 0 },
  G1: { kind: 'user', stage: 'plan', order: 1 },
  G2: { kind: 'machine', stage: 'build', order: 2 },
  G3: { kind: 'machine', stage: 'conformance', order: 3 },
  G4: { kind: 'user', stage: 'visual', order: 4 },
  G5: { kind: 'user', stage: 'delivery', order: 5 },
}
const GATE_ORDER: GateId[] = ['G0', 'G1', 'G2', 'G3', 'G4', 'G5']
const STAGE_AFTER_GATE: Record<GateId, JobStage> = {
  G0: 'plan', G1: 'build', G2: 'conformance', G3: 'visual', G4: 'delivery', G5: 'delivery',
}
const MACHINE_FAIL: readonly CheckStatus[] = ['FAIL', 'UNVERIFIED', 'ERROR']
const WORKORDER_ROLES: readonly WorkOrderRole[] = ['planner', 'builder', 'user']
const ARTIFACT_KINDS: readonly ArtifactKind[] = ['pptx', 'pdf', 'html', 'png', 'report', 'script']

function nowIso(): string {
  return new Date().toISOString()
}

function assertJobId(id: string): string {
  const value = String(id ?? '').trim()
  if (!JOB_ID_RE.test(value)) throw new JobStoreError('bad-request', '非法 Job id：' + value)
  return value
}

export function jobDir(id: string): string {
  return join(JOBS_ROOT, assertJobId(id))
}

export function jobFile(id: string): string {
  return join(jobDir(id), 'job.json')
}

function writeJsonAtomic(file: string, value: unknown): void {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = file + '.tmp'
  writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', 'utf8')
  renameSync(tmp, file)
}

function appendEvent(job: Job, type: string, data: Record<string, unknown> = {}): void {
  try {
    mkdirSync(jobDir(job.id), { recursive: true })
    appendFileSync(join(jobDir(job.id), 'events.jsonl'), JSON.stringify({ at: nowIso(), type, jobId: job.id, ...data }) + '\n', 'utf8')
  } catch {
    // 事件失败不阻断主流程（与 KToon project-events 同纪律）
  }
}

function gatePassed(gate: JobGate | undefined): boolean {
  return gate !== undefined && (gate.status === 'passed' || gate.status === 'approved')
}

/** 某闸门之前尚未通过/批准的闸门（用于顺序守卫与 UI 禁用提示）。 */
export function gatePrerequisites(job: Job, gateId: GateId): GateId[] {
  const index = GATE_ORDER.indexOf(gateId)
  if (index < 0) throw new JobStoreError('bad-request', '未知闸门：' + String(gateId))
  return GATE_ORDER.slice(0, index).filter(id => !gatePassed(job.gates[id]))
}

function assertGateOrder(job: Job, gateId: GateId): void {
  const missing = gatePrerequisites(job, gateId)
  if (missing.length > 0) {
    throw new JobStoreError('conflict', '请先通过 ' + missing.join(' / ') + ' 后再处理 ' + gateId)
  }
}

function fileSha256(path: string): string | null {
  try {
    return 'sha256:' + createHash('sha256').update(readFileSync(path)).digest('hex')
  } catch {
    return null
  }
}

function primaryKindOf(format: JobFormat): ArtifactKind {
  return format === 'html' ? 'html' : 'pptx'
}

function latestReadyPrimary(job: Job): JobArtifact | null {
  const kind = primaryKindOf(job.format)
  return [...job.artifacts].reverse().find(item => item.kind === kind && item.status === 'ready') ?? null
}

function isUserTemplateJob(job: Job): boolean {
  const templateId = job.brief.templateId
  return typeof templateId === 'string'
    && templateId !== ''
    && job.brief.templateSource !== 'builtin'
    && job.brief.templateSource !== 'custom'
    && !templateId.startsWith('builtin-')
}

/** 内置模板包 Job：templateId 是 builtin-*（或显式 templateSource=builtin）。 */
export function isBuiltinPackJob(job: Job): boolean {
  const templateId = job.brief.templateId
  return typeof templateId === 'string'
    && templateId !== ''
    && (job.brief.templateSource === 'builtin' || templateId.startsWith('builtin-'))
}

/** 用户模板包 Job：brief.templateSource='custom'（vi_build 宿主生成路径）。 */
export function isUserPackJob(job: Job): boolean {
  return job.format === 'pptx'
    && job.brief.templateSource === 'custom'
    && typeof job.brief.templateId === 'string'
    && job.brief.templateId !== ''
}

/** 模板包快速模式（内置或用户包）：G3 通过后宿主代批 G4/G5（用户经 Brief.fastMode 授权）。 */
export function isFastModeJob(job: Job): boolean {
  return (isBuiltinPackJob(job) || isUserPackJob(job)) && job.brief.fastMode === true
}

function isPathInside(file: string, root: string): boolean {
  const resolvedFile = resolve(file)
  const resolvedRoot = resolve(root)
  return resolvedFile === resolvedRoot || resolvedFile.startsWith(resolvedRoot + sep)
}

/** 检查最新主产物仍在注册时路径/哈希一致；返回该产物。 */
function assertPrimaryArtifactFresh(job: Job): JobArtifact {
  const primary = latestReadyPrimary(job)
  if (primary === null) throw new JobStoreError('conflict', '缺少可交付的主产物（请先登记 ' + primaryKindOf(job.format) + '）')
  const file = resolve(primary.path)
  if (!existsSync(file) || !statSync(file).isFile()) throw new JobStoreError('conflict', '主产物文件不存在：' + primary.path)
  const actual = fileSha256(file)
  if (primary.sha256 === undefined || actual === null || actual !== primary.sha256) {
    throw new JobStoreError('conflict', '主产物文件在登记后被修改或缺少注册哈希，请重新登记产物并运行质检')
  }
  return primary
}

/** 模板契约/文件在证据产生后发生变化 → 旧证据不得用于批准。 */
function assertContractEvidenceFresh(job: Job, checks: JobGateCheck[], label: string): void {
  if (!isUserTemplateJob(job)) return
  const templateId = String(job.brief.templateId)
  const contract = readContract(templateId)
  if (contract === null || (contract.status !== 'parsed' && contract.status !== 'free')) {
    throw new JobStoreError('conflict', label + ' 缺少可用模板契约；请重新解析模板或选择自由设计后重跑质检')
  }
  const currentHash = contractContentHash(contract)
  for (const check of checks) {
    if (check.contractHash === undefined || check.contractHash !== currentHash) {
      throw new JobStoreError('conflict', label + ' 依据的模板契约已变更，请重新运行质检')
    }
  }
  const record = loadRegistry().templates.find(item => item.id === templateId)
  if (record === undefined) throw new JobStoreError('conflict', '模板不存在或已删除：' + templateId)
  const fileHash = fileSha256(record.file)
  if (fileHash === null || fileHash !== contract.sourceHash) {
    throw new JobStoreError('conflict', '模板文件已变更，请重新读取模板契约并运行质检')
  }
}

/** 用户闸门 G4/G5 可批准所需的视觉证据是否齐全。 */
function assertVisualEvidence(job: Job, primary: JobArtifact): JobGateCheck[] {
  const checks = job.gates.G4.checks
  if (checks.length === 0) throw new JobStoreError('conflict', 'G4 缺少宿主视觉证据，请先运行质检/渲染')
  if (checks.some(check => check.status !== 'PASS' && check.status !== 'WARN')) {
    throw new JobStoreError('conflict', 'G4 视觉证据未通过，请修复后重新运行质检')
  }
  if (!checks.some(check => check.status === 'PASS' && check.sha256 === primary.sha256)) {
    throw new JobStoreError('conflict', 'G4 视觉证据与当前产物 revision 不匹配，请重新运行质检')
  }
  if (primary.kind === 'pptx') {
    const render = checks.find(check => check.id === 'render' && check.status === 'PASS')
    const evidence = render?.evidence
    const pdfPath = typeof evidence?.pdfPath === 'string' ? evidence.pdfPath : ''
    const pngPaths = Array.isArray(evidence?.pngPaths) ? evidence.pngPaths.map(String) : []
    if (render === undefined || pdfPath === '' || pngPaths.length === 0) {
      throw new JobStoreError('conflict', 'PPTX 缺少渲染 PDF/PNG 证据，请重新运行质检')
    }
    if (!existsSync(pdfPath) || pngPaths.some(path => !existsSync(path))) {
      throw new JobStoreError('conflict', '渲染 PDF/PNG 文件缺失，请重新运行质检')
    }
  } else {
    const shot = checks.find(check => check.id === 'html-screenshot' && check.status === 'PASS')
    const shotPath = typeof shot?.evidence?.screenshotPath === 'string' ? shot.evidence.screenshotPath : ''
    if (shot === undefined || shotPath === '' || !existsSync(shotPath)) {
      throw new JobStoreError('conflict', 'HTML 缺少有效截图证据，请重新运行质检')
    }
  }
  return checks
}

function emptyGates(): Record<GateId, JobGate> {
  const gates = {} as Record<GateId, JobGate>
  for (const id of GATE_ORDER) {
    const spec = GATE_SPECS[id]
    gates[id] = { id, kind: spec.kind, stage: spec.stage, status: 'pending', checks: [], blockers: [] }
  }
  return gates
}

function isJobShape(value: unknown): value is Job {
  if (value === null || typeof value !== 'object') return false
  const job = value as Partial<Job>
  return job.schemaVersion === 1
    && typeof job.id === 'string' && JOB_ID_RE.test(job.id)
    && typeof job.title === 'string'
    && typeof job.stage === 'string'
    && typeof job.status === 'string'
    && job.gates !== undefined && typeof job.gates === 'object'
    && Array.isArray(job.artifacts) && Array.isArray(job.workorders)
}

export function loadJob(id: string): Job | null {
  let file: string
  try { file = jobFile(id) } catch { return null }
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'))
    if (!isJobShape(parsed)) return null
    const job = parsed as Job
    if (!Array.isArray(job.materials)) job.materials = []
    job.nextAction = computeNextAction(job)
    return job
  } catch {
    return null
  }
}

export function saveJob(job: Job): Job {
  job.updatedAt = nowIso()
  job.nextAction = computeNextAction(job)
  writeJsonAtomic(jobFile(job.id), job)
  return job
}

export function listJobs(): Job[] {
  let names: string[]
  try { names = readdirSync(JOBS_ROOT) } catch { return [] }
  const out: Job[] = []
  for (const name of names) {
    if (!JOB_ID_RE.test(name)) continue
    const job = loadJob(name)
    if (job !== null) out.push(job)
  }
  return out.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
}

export interface CreateJobInput {
  title: string
  brief: TaskBrief
  workspace?: Partial<TaskWorkspace>
  model?: JobModel
  sessionId?: string
}

export function createJob(input: CreateJobInput): Job {
  const title = String(input.title ?? '').trim()
  if (title === '') throw new JobStoreError('bad-request', 'Job 标题不能为空')
  const topic = String(input.brief?.topic ?? '').trim()
  if (topic === '') throw new JobStoreError('bad-request', 'Job 主题不能为空')
  const format = input.brief?.format
  if (format !== 'pptx' && format !== 'html') throw new JobStoreError('bad-request', '未知交付形态：' + String(format))
  const now = nowIso()
  const job: Job = {
    schemaVersion: 1,
    id: 'job-' + randomBytes(4).toString('hex'),
    title,
    format,
    stage: 'brief',
    status: 'active',
    brief: { ...input.brief, topic },
    workspace: {
      id: String(input.workspace?.id ?? ''),
      name: String(input.workspace?.name ?? ''),
      path: String(input.workspace?.path ?? ''),
    },
    sessionId: input.sessionId,
    ...(input.model !== undefined ? { model: input.model } : {}),
    gates: emptyGates(),
    artifacts: [],
    materials: [],
    workorders: [],
    repairCycles: 0,
    nextAction: { kind: 'gate', gateId: 'G0' },
    createdAt: now,
    updatedAt: now,
  }
  mkdirSync(jobDir(job.id), { recursive: true })
  appendEvent(job, 'job.created', { title, format })
  return saveJob(job)
}

export function requireJob(id: string): Job {
  const job = loadJob(id)
  if (job === null) throw new JobStoreError('not-found', 'Job 不存在：' + String(id))
  return job
}

export function setJobStatus(jobId: string, status: JobStatus, reason?: string): Job {
  const job = requireJob(jobId)
  job.status = status
  if (status === 'blocked') job.stage = 'blocked'
  appendEvent(job, 'job.status', { status, reason })
  return saveJob(job)
}

export function setJobStage(jobId: string, stage: JobStage): Job {
  const job = requireJob(jobId)
  job.stage = stage
  appendEvent(job, 'job.stage', { stage })
  return saveJob(job)
}

/* ── 素材 ── */

export function addJobMaterial(jobId: string, input: { name: string; size?: number; path?: string; status?: JobMaterial['status'] }): Job {
  const job = requireJob(jobId)
  const name = String(input.name ?? '').trim()
  if (name === '') throw new JobStoreError('bad-request', '素材名称不能为空')
  const material: JobMaterial = {
    id: 'mat-' + randomBytes(4).toString('hex'),
    name,
    size: Number(input.size ?? 0),
    status: input.status ?? 'ready',
    path: input.path,
    createdAt: nowIso(),
  }
  job.materials.push(material)
  appendEvent(job, 'material.added', { materialId: material.id, name })
  return saveJob(job)
}


/* ── 页面规划（planner 交接物） ── */

export function setJobPlan(jobId: string, input: { pages?: unknown; outline?: unknown; visualDirection?: unknown; summary?: unknown }): Job {
  const job = requireJob(jobId)
  if (job.status === 'delivered') throw new JobStoreError('conflict', '已交付的 Job 不可修改规划')
  if (job.status === 'cancelled') throw new JobStoreError('conflict', '已取消的 Job 不可修改规划')
  if (!gatePassed(job.gates.G0)) throw new JobStoreError('conflict', '请先批准 G0（Brief）后再提交页面规划')
  const rawPages = Array.isArray(input.pages) ? input.pages : (Array.isArray(input.outline) ? input.outline : null)
  if (rawPages === null || rawPages.length === 0) throw new JobStoreError('bad-request', '页面规划 pages/outline 必须是非空数组')
  if (rawPages.length > 200) throw new JobStoreError('bad-request', '页面规划最多 200 页')
  const outline: PlanPage[] = rawPages.map((raw, index) => {
    if (raw === null || typeof raw !== 'object') throw new JobStoreError('bad-request', '页面规划第 ' + (index + 1) + ' 项必须是对象')
    const item = raw as Record<string, unknown>
    const title = typeof item.title === 'string' ? item.title.trim() : ''
    if (title === '') throw new JobStoreError('bad-request', '页面规划第 ' + (index + 1) + ' 项缺少标题')
    const bulletsRaw = item.bullets
    const bullets = Array.isArray(bulletsRaw)
      ? bulletsRaw.map(value => String(value ?? '').trim()).filter(value => value !== '')
      : (typeof bulletsRaw === 'string' ? bulletsRaw.split(/\n+/).map(value => value.trim()).filter(value => value !== '') : [])
    const page: PlanPage = { title: title.slice(0, 200), bullets }
    if (typeof item.id === 'string' && item.id.trim() !== '') page.id = item.id.trim().slice(0, 80)
    if (typeof item.purpose === 'string' && item.purpose.trim() !== '') page.purpose = item.purpose.trim().slice(0, 500)
    // pageType 为主字段；SKILL.md 的 outline 示例写 page_goal，这里一并接受（别名归一，防 Agent 写错字段丢 goal）
    const rawGoal = typeof item.pageType === 'string' ? item.pageType : (typeof item.page_goal === 'string' ? item.page_goal : undefined)
    if (typeof rawGoal === 'string' && rawGoal.trim() !== '') page.pageType = rawGoal.trim().slice(0, 80)
    // 内置模板包 outline 扩展（不破坏旧契约：字段可选，旧 plan 照常工作）
    const FRAMEWORK_ROLES = ['cover', 'section', 'closing']
    const rawRole = typeof item.page_role === 'string' ? item.page_role : (typeof item.pageRole === 'string' ? item.pageRole : undefined)
    if (typeof rawRole === 'string' && FRAMEWORK_ROLES.includes(rawRole)) page.pageRole = rawRole
    if (page.pageRole === undefined && typeof rawGoal === 'string' && FRAMEWORK_ROLES.includes(rawGoal)) page.pageRole = rawGoal
    if (typeof item.layout === 'string' && item.layout.trim() !== '') page.layout = item.layout.trim().slice(0, 80)
    if (item.slots !== undefined && item.slots !== null && typeof item.slots === 'object' && !Array.isArray(item.slots)) {
      const serialized = JSON.stringify(item.slots)
      if (serialized !== undefined && serialized.length <= 20_000) page.slots = item.slots as Record<string, unknown>
    }
    return page
  })
  const visualDirection = typeof input.visualDirection === 'string' ? input.visualDirection.trim().slice(0, 2000) : ''
  const summary = typeof input.summary === 'string' ? input.summary.trim().slice(0, 2000) : ''
  if (visualDirection === '') throw new JobStoreError('bad-request', '页面规划缺少 visualDirection（视觉方向）')
  job.plan = {
    outline,
    ...(visualDirection !== '' ? { visualDirection } : {}),
    ...(summary !== '' ? { summary } : {}),
    submittedAt: nowIso(),
  }
  appendEvent(job, 'plan.submitted', { pages: outline.length })
  return saveJob(job)
}

/* ── 工件 ── */

export function addJobArtifact(jobId: string, input: { kind: ArtifactKind; path: string; producedBy?: JobArtifact['producedBy'] }): Job {
  const job = requireJob(jobId)
  if (job.status === 'delivered') throw new JobStoreError('conflict', '已交付的 Job 不可修改；如需继续修改请新建 Job')
  if (job.status === 'cancelled') throw new JobStoreError('conflict', '已取消的 Job 不可登记产物')
  const kind = input.kind
  if (!ARTIFACT_KINDS.includes(kind)) throw new JobStoreError('bad-request', '未知工件类型：' + String(kind))
  const path = String(input.path ?? '').trim()
  if (path === '') throw new JobStoreError('bad-request', '工件路径不能为空')
  const revision = job.artifacts.filter(item => item.kind === kind).length + 1
  for (const item of job.artifacts) if (item.kind === kind && item.status === 'ready') item.status = 'stale'
  const artifact: JobArtifact = {
    id: 'art-' + randomBytes(4).toString('hex'),
    kind,
    path,
    revision,
    status: 'ready',
    producedBy: input.producedBy ?? 'builder',
    createdAt: nowIso(),
  }
  try {
    if (existsSync(path) && statSync(path).isFile()) {
      artifact.size = statSync(path).size
      artifact.sha256 = 'sha256:' + createHash('sha256').update(readFileSync(path)).digest('hex')
    }
  } catch { /* 读取失败保留空 hash；门会拒绝 */ }
  job.artifacts.push(artifact)
  // 只有主交付物（pptx/html）的新 revision 才会让机器/视觉/交付证据失效；
  // 附件（pdf/png/report/script）不重置门，避免登记伴随材料时把已通过的 G3/G4 清掉。
  const primaryKind = primaryKindOf(job.format)
  if (kind === primaryKind) {
    for (const gateId of ['G2', 'G3', 'G4', 'G5'] as GateId[]) {
      const gate = job.gates[gateId]
      gate.status = 'pending'
      gate.checks = []
      gate.blockers = []
      delete gate.approvedAt
      delete gate.approvedBy
      delete gate.actionRequired
    }
    delete job.delivery
    job.stage = 'build'
    job.status = 'active'
  }
  appendEvent(job, 'artifact.registered', { kind, revision, path, sha256: artifact.sha256 })
  return saveJob(job)
}

export function listJobArtifacts(jobId: string): JobArtifact[] {
  return requireJob(jobId).artifacts.slice()
}

/* ── 闸门 ── */

function nextGate(gateId: GateId): GateId | null {
  const index = GATE_ORDER.indexOf(gateId)
  return index >= 0 && index < GATE_ORDER.length - 1 ? GATE_ORDER[index + 1] : null
}

export interface RecordGateOptions {
  /** G3 失败时是否自动派修复工单（默认 true）；契约/环境类阻断应传 false。 */
  repair?: boolean
  /** 需要用户/环境介入的阻断原因（不派自动修复）。 */
  actionRequired?: GateActionRequired
}

/** 记录机器门检查结果（G2/G3）；全通过 → passed，任一失败 → rejected。仅供宿主 QC/内部调用。 */
export function recordGateChecks(jobId: string, gateId: GateId, checks: JobGateCheck[], blockers: unknown[] = [], options: RecordGateOptions = {}): Job {
  const job = requireJob(jobId)
  const gate = job.gates[gateId]
  if (gate === undefined) throw new JobStoreError('bad-request', '未知闸门：' + gateId)
  if (gate.kind !== 'machine') throw new JobStoreError('bad-request', '用户闸门不能由机器记录：' + gateId)
  assertGateOrder(job, gateId)
  if (!Array.isArray(checks) || checks.length === 0) throw new JobStoreError('bad-request', 'checks 不能为空')
  gate.checks = checks
  gate.blockers = blockers
  delete gate.actionRequired
  const failed = checks.some(item => MACHINE_FAIL.includes(item.status))
  gate.status = failed ? 'rejected' : 'passed'
  if (failed) {
    if (gateId === 'G3') {
      if (options.actionRequired !== undefined) gate.actionRequired = options.actionRequired
      if (options.actionRequired !== undefined || options.repair === false) {
        job.status = 'waiting-user'
        return saveJob(job)
      }
      return scheduleRepair(job, gate)
    }
    job.status = 'waiting-user'
  } else {
    if (gateId === 'G2') closeStageWorkOrders(job, ['build'], 'artifact passed G2')
    if (gateId === 'G3') closeRepairWorkOrders(job, 'corrected artifact passed gate')
    job.stage = STAGE_AFTER_GATE[gateId]
    job.status = 'active'
    appendEvent(job, 'gate.passed', { gateId })
  }
  return saveJob(job)
}

/** 记录宿主生成的视觉证据（G4）。G4 仍是用户闸门：这里只更新 checks/blockers，不批准。 */
export function recordVisualEvidence(jobId: string, checks: JobGateCheck[], blockers: unknown[] = []): Job {
  const job = requireJob(jobId)
  const gate = job.gates.G4
  if (gate === undefined || gate.kind !== 'user') throw new JobStoreError('bad-request', 'G4 必须是用户闸门')
  assertGateOrder(job, 'G4')
  gate.checks = checks
  gate.blockers = blockers
  gate.status = 'pending'
  delete gate.approvedAt
  delete gate.approvedBy
  delete gate.actionRequired
  job.stage = 'visual'
  appendEvent(job, 'visual.evidence', { checks: checks.map(item => ({ id: item.id, status: item.status })) })
  return saveJob(job)
}

function closeRepairWorkOrders(job: Job, reason: string): void {
  for (const workorder of job.workorders) {
    if ((workorder.status === 'queued' || workorder.status === 'running') && workorder.title.startsWith('修复')) {
      workorder.status = 'cancelled'
      workorder.finishedAt = nowIso()
      workorder.result = { summary: reason }
    }
  }
}

function closeStageWorkOrders(job: Job, stages: readonly JobStage[], reason: string): void {
  for (const workorder of job.workorders) {
    if ((workorder.status === 'queued' || workorder.status === 'running') && stages.includes(workorder.stage)) {
      workorder.status = 'done'
      workorder.finishedAt = nowIso()
      workorder.result = { summary: reason }
    }
  }
}

/** 模板提示：内置模板不走 ppts_contract；用户模板才要求读契约。 */
function templateInstruction(job: Job): string {
  const templateId = job.brief.templateId
  const templateName = job.brief.templateName || (typeof templateId === 'string' ? templateId : '')
  if (job.brief.templateSource === 'builtin' || (typeof templateId === 'string' && templateId.startsWith('builtin-'))) {
    return '使用内置模板「' + templateName + '」的视觉风格生成；内置模板没有用户 .pptx 排版契约，不要调用 ppts_contract。'
  }
  if (job.brief.templateSource === 'custom') {
    return '使用自定义模板包（用户模板包）「' + templateName + '」的槽位 schema 生成（宿主 vi_build 路径）；不要调用 ppts_contract。'
  }
  if (typeof templateId === 'string' && templateId !== '') {
    return '先调用 ppts_contract（action=ensure）读取用户模板「' + templateName + '」的契约，status=parsed 后按 levels[]（role/font/sizePt/lineSpacing/color，sizePt 已按 1px=0.75pt 折算）生成，并给每个文本 shape 打 sp:<role> 标签；missing/ambiguous 时停下让用户补规范或选自由设计。'
  }
  return '未选择模板，按默认视觉规范生成。'
}

/** G0 批准后派规划工单；G1 批准后派生成工单（只复用 queued/running/done，失败可重新派）。 */
function ensureStageWorkOrder(job: Job, gateId: GateId): WorkOrder | null {
  const reuse = (item: WorkOrder): boolean => item.status === 'queued' || item.status === 'running' || item.status === 'done'
  if (gateId === 'G0') {
    const existing = job.workorders.find(item => item.stage === 'plan' && item.role === 'planner' && reuse(item))
    if (existing !== undefined) return existing
    return createWorkOrderInternal(job, {
      role: 'planner',
      stage: 'plan',
      title: '立项与页面规划',
      prompt: '【流水线工单】请基于 Brief 产出：1) 确认的受众/场景/页数/风格；2) 逐页大纲（title/purpose/bullets/pageType）；3) 视觉方向。' + templateInstruction(job) + ' 不要开始生成 PPTX。产出后用 ppts_job action=plan 提交 pages 与 visualDirection（逐页大纲），再用 action=complete 回执；不要只在聊天里说。\n\nBrief:\n' + JSON.stringify(job.brief, null, 2) + '\n\n素材:\n' + JSON.stringify(job.materials, null, 2),
      acceptance: ['Brief 要素齐全', '逐页大纲经 ppts_job action=plan 提交', '视觉方向可执行'],
    })
  }
  if (gateId === 'G1') {
    const existing = job.workorders.find(item => item.stage === 'build' && item.role === 'builder' && reuse(item))
    if (existing !== undefined) return existing
    // 模板包（内置 / 用户自定义）：宿主用 vi_build 生成，Agent 的交接物是「带 slots 的逐页 outline」。
    const builtinPack = isBuiltinPackJob(job)
    const userPack = isUserPackJob(job)
    const packLabel = builtinPack ? '内置模板包' : (userPack ? '自定义模板包（用户模板包）' : null)
    return createWorkOrderInternal(job, {
      role: 'builder',
      stage: 'build',
      title: '按大纲生成演示文稿',
      prompt: packLabel !== null
        ? '【流水线工单】本 Job 使用' + packLabel + '（vi_build 宿主生成路径）：宿主会用你提交的逐页 outline 直接生成 PPTX 并跑机器门。' +
          '请先用 ppts_job action=plan 重新提交带生成槽位的逐页 outline：每页 {title, page_role(cover/section/closing/content), layout(版式 id，内容页必填，从模板包 layouts 选), slots(按该版式/框架页槽位 schema 填写，见 ppts_templates action=detail 返回的 pack.frameworkSlots / pack.headerSlots / pack.layouts[].goals)}，' +
          '其中 page_goal（版式路由关键词）可写进 slots 之外的 pageType 字段。提交后再 action=complete 回执；不要自己生成 PPTX。'
        : '【流水线工单】按已确认的页面规划（见 job.plan 与 Brief）生成演示文稿。' + templateInstruction(job) + ' 产物用 ppts_job action=artifact 登记，然后用 action=complete 回执。机器闸门由宿主判定。',
      acceptance: packLabel !== null
        ? ['带 slots 的逐页 outline 已经 ppts_job action=plan 提交', '框架页/内容页槽位符合模板包 schema']
        : ['产物已登记', '结构/排版/模板一致性门由宿主执行'],
    })
  }
  return null
}

function scheduleRepair(job: Job, gate: JobGate): Job {
  const running = job.workorders.find(item => item.status === 'running' || item.status === 'queued')
  if (running !== undefined) {
    appendEvent(job, 'repair.reused', { workOrderId: running.id })
    return saveJob(job)
  }
  if (job.repairCycles >= 3) {
    job.status = 'blocked'
    job.stage = 'blocked'
    gate.status = 'blocked'
    appendEvent(job, 'repair.exhausted', { cycles: job.repairCycles })
    return saveJob(job)
  }
  job.repairCycles += 1
  const blockers = gate.blockers.length > 0 ? gate.blockers : gate.checks.filter(item => MACHINE_FAIL.includes(item.status))
  const failedIds = gate.checks.filter(item => MACHINE_FAIL.includes(item.status)).map(item => item.id).join(' / ') || '机器门'
  const workorder = createWorkOrderInternal(job, {
    role: 'builder',
    stage: 'build',
    title: '修复机器门问题 #' + String(job.repairCycles) + '（' + failedIds + '）',
    prompt: '机器门未通过（' + failedIds + '）。请按 blockers 修生成脚本（不要只改导出的文件），重新生成并登记新 revision。\n\nblockers:\n' + JSON.stringify(blockers, null, 2),
    acceptance: ['对应机器门 PASS', '新 revision 已登记'],
    dependsOn: [],
  })
  job.stage = 'build'
  job.status = 'active'
  appendEvent(job, 'repair.dispatched', { workOrderId: workorder.id, cycle: job.repairCycles })
  return saveJob(job)
}

/** 重置修复轮次；若因 3 轮耗尽 blocked，则解除 blocked 并回到待质检状态。 */
export function resetRepairCycles(jobId: string): Job {
  const job = requireJob(jobId)
  job.repairCycles = 0
  if (job.status === 'blocked') {
    job.status = 'waiting-user'
    job.stage = 'conformance'
    const gate = job.gates.G3
    if (gate.status === 'blocked') gate.status = 'rejected'
    delete gate.actionRequired
  }
  appendEvent(job, 'repair.reset')
  return saveJob(job)
}

/** 组装交付清单（纯确定性）：主工件 + 渲染派生件 + 全门状态 + 模板/规划摘要。 */
function buildDeliveryManifest(job: Job, primary: JobArtifact, now: string): DeliveryManifest {
  const latestByKind = new Map<ArtifactKind, JobArtifact>()
  for (const item of job.artifacts) {
    if (item.status === 'ready') latestByKind.set(item.kind, item)
  }
  const artifacts = [...latestByKind.values()]
    .sort((a, b) => (a.id === primary.id ? -1 : b.id === primary.id ? 1 : 0))
    .map(item => {
      const file = resolve(item.path)
      const actual = fileSha256(file)
      if (actual === null) throw new JobStoreError('conflict', '产物文件不可读：' + item.path)
      return { kind: item.kind, revision: item.revision, path: file, sha256: actual, size: statSync(file).size }
    })
  const derived: DeliveryManifest['derived'] = []
  const seen = new Set<string>()
  const addDerived = (kind: string, raw: unknown): void => {
    if (typeof raw !== 'string' || raw === '') return
    const file = resolve(raw)
    if (seen.has(file)) return
    seen.add(file)
    const sha = fileSha256(file)
    if (sha === null) throw new JobStoreError('conflict', '渲染派生件缺失：' + file)
    derived.push({ kind, path: file, sha256: sha, size: statSync(file).size })
  }
  for (const check of job.gates.G4.checks) {
    const evidence = check.evidence ?? {}
    addDerived('pdf', evidence.pdfPath)
    addDerived('png', evidence.screenshotPath)
    if (Array.isArray(evidence.pngPaths)) for (const p of evidence.pngPaths) addDerived('png', p)
  }
  const gates = {} as DeliveryManifest['gates']
  for (const id of GATE_ORDER) {
    const g = job.gates[id]
    gates[id] = { status: g.status, approvedBy: g.approvedBy, approvedAt: g.approvedAt, checks: g.checks.map(c => ({ ...c })) }
  }
  let contract: DeliveryManifest['contract'] = null
  if (isUserTemplateJob(job)) {
    const cached = readContract(String(job.brief.templateId))
    contract = cached === null
      ? { templateId: String(job.brief.templateId) }
      : { templateId: cached.templateId, mode: cached.mode ?? 'enforce', status: cached.status, sourceHash: cached.sourceHash, contractHash: contractContentHash(cached) }
  }
  return {
    schemaVersion: 1,
    jobId: job.id,
    title: job.title,
    format: job.format,
    deliveredAt: now,
    artifacts,
    derived,
    gates,
    plan: job.plan === undefined ? null : { pages: job.plan.outline.length, visualDirection: job.plan.visualDirection },
    contract,
  }
}

export function approveGate(jobId: string, gateId: GateId, actor = 'user', note?: string): Job {
  const job = requireJob(jobId)
  const gate = job.gates[gateId]
  if (gate === undefined) throw new JobStoreError('bad-request', '未知闸门：' + gateId)
  if (gate.kind !== 'user') throw new JobStoreError('bad-request', '机器闸门只能由宿主通过：' + gateId)
  if (gate.status === 'approved') return job
  if (job.status === 'delivered') throw new JobStoreError('conflict', '已交付的 Job 不可修改')
  if (job.status === 'cancelled') throw new JobStoreError('conflict', '已取消的 Job 不可批准')
  assertGateOrder(job, gateId)
  let primary: JobArtifact | null = null
  if (gateId === 'G1') {
    if (job.plan === undefined || !Array.isArray(job.plan.outline) || job.plan.outline.length === 0) {
      throw new JobStoreError('conflict', 'G1 批准前必须提交页面规划（pptx_job action=plan 提交 pages 与 visualDirection）')
    }
    if (isUserTemplateJob(job)) {
      const cached = readContract(String(job.brief.templateId))
      if (cached === null) throw new JobStoreError('conflict', '请先读取并确认模板排版契约（ppts_contract action=get），再批准 G1')
      if (cached.status !== 'parsed' && cached.status !== 'free') {
        throw new JobStoreError('conflict', '模板契约不可用（' + cached.status + '）：请补充模板规则或选择自由设计后再批准 G1')
      }
    }
  }
  if (gateId === 'G4') {
    primary = assertPrimaryArtifactFresh(job)
    const checks = assertVisualEvidence(job, primary)
    assertContractEvidenceFresh(job, job.gates.G3.checks, 'G3 证据')
    assertContractEvidenceFresh(job, checks, 'G4 证据')
  }
  if (gateId === 'G5') {
    primary = assertPrimaryArtifactFresh(job)
    const checks = assertVisualEvidence(job, primary)
    assertContractEvidenceFresh(job, job.gates.G3.checks, 'G3 证据')
    assertContractEvidenceFresh(job, checks, 'G4 证据')
  }
  const now = nowIso()
  gate.status = 'approved'
  gate.approvedBy = actor
  gate.approvedAt = now
  if (note !== undefined) gate.note = note
  delete gate.actionRequired
  appendEvent(job, 'gate.approved', { gateId, actor })
  if (gateId === 'G5') {
    if (primary === null) throw new JobStoreError('conflict', '缺少可交付主产物')
    const manifest = buildDeliveryManifest(job, primary, now)
    const manifestPath = join(jobDir(job.id), 'delivery', 'manifest.json')
    mkdirSync(dirname(manifestPath), { recursive: true })
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8')
    const manifestHash = fileSha256(manifestPath) ?? ''
    job.delivery = { manifestPath, manifestHash, deliveredAt: now }
    job.status = 'delivered'
    job.stage = 'delivery'
    appendEvent(job, 'delivered', { manifestPath, manifestHash })
  } else {
    if (gateId === 'G1') closeStageWorkOrders(job, ['plan'], 'plan approved')
    job.status = 'active'
    job.stage = STAGE_AFTER_GATE[gateId]
    if (gateId === 'G0' || gateId === 'G1') ensureStageWorkOrder(job, gateId)
  }
  return saveJob(job)
}

/** 用户驳回后的修改工单：G4/G5 回到 build，G1 回到 plan；G0 只等用户补 Brief。 */
function scheduleUserRevision(job: Job, gateId: GateId, note: string): void {
  const reason = note.trim() === '' ? '用户未填写具体原因，请按 Brief 与验收标准自查后修改。' : note.trim()
  const isPlan = gateId === 'G1'
  const title = isPlan ? '按 G1 驳回意见修订规划' : '按 ' + gateId + ' 驳回意见修改'
  const artifacts = job.artifacts.map(item => '- ' + item.kind + ' v' + item.revision + '：' + item.path).join('\n')
  const prompt = [
    '【流水线工单】用户在 ' + gateId + ' 驳回了当前交付。',
    '',
    '驳回原因 / 修改要求：',
    reason,
    '',
    '当前产物：',
    artifacts === '' ? '（暂无）' : artifacts,
    '',
    'Brief：',
    JSON.stringify(job.brief, null, 2),
    '',
    isPlan
      ? '请按驳回意见修订页面规划/大纲，用 ppts_job action=plan 提交 pages 与 visualDirection 后再用 action=complete 回执，并停下等待用户确认；不要直接生成 PPTX。'
      : '请基于现有产物按意见修改，不要整份重做；修改后重新生成并登记新 revision（ppts_job action=artifact），再 action=complete。' + templateInstruction(job),
  ].join('\n')
  const existing = job.workorders.find(item => (item.status === 'queued' || item.status === 'running') && item.stage === (isPlan ? 'plan' : 'build') && item.title === title)
  if (existing === undefined) {
    createWorkOrderInternal(job, {
      role: isPlan ? 'planner' : 'builder',
      stage: isPlan ? 'plan' : 'build',
      title,
      prompt,
      acceptance: isPlan ? ['规划修订已提交', '等待用户再次确认'] : ['按驳回意见修改完成', '新 revision 已登记', '结构/规范门由宿主复跑'],
    })
  }
  job.status = 'active'
  job.stage = isPlan ? 'plan' : 'build'
  appendEvent(job, 'revision.requested', { gateId, note: reason })
}

export function rejectGate(jobId: string, gateId: GateId, note?: string): Job {
  const job = requireJob(jobId)
  const gate = job.gates[gateId]
  if (gate === undefined) throw new JobStoreError('bad-request', '未知闸门：' + gateId)
  if (gate.kind !== 'user') throw new JobStoreError('bad-request', '机器闸门只能由宿主拒绝：' + gateId)
  if (job.status === 'delivered') throw new JobStoreError('conflict', '已交付的 Job 不可驳回')
  if (job.status === 'cancelled') throw new JobStoreError('conflict', '已取消的 Job 不可驳回')
  if (gate.status === 'approved') throw new JobStoreError('conflict', gateId + ' 已批准，不能驳回')
  assertGateOrder(job, gateId)
  const reason = String(note ?? '').trim()
  gate.status = 'rejected'
  if (reason !== '') gate.note = reason
  appendEvent(job, 'gate.rejected', { gateId, note: reason || undefined })
  if (gateId === 'G4' || gateId === 'G5' || gateId === 'G1') {
    scheduleUserRevision(job, gateId, reason)
  } else {
    job.status = 'waiting-user'
  }
  return saveJob(job)
}

/* ── 工单 ── */

export interface CreateWorkOrderInput {
  role: WorkOrderRole
  stage: JobStage
  title: string
  prompt: string
  acceptance?: string[]
  dependsOn?: string[]
  handoffId?: string
  sessionId?: string
}

function createWorkOrderInternal(job: Job, input: CreateWorkOrderInput): WorkOrder {
  if (!WORKORDER_ROLES.includes(input.role)) throw new JobStoreError('bad-request', '未知工单角色：' + String(input.role))
  const title = String(input.title ?? '').trim()
  if (title === '') throw new JobStoreError('bad-request', '工单标题不能为空')
  const existing = job.workorders.find(item => (item.status === 'queued' || item.status === 'running') && item.stage === input.stage && item.title === title)
  if (existing !== undefined) return existing
  if (job.workorders.length >= MAX_WORKORDERS) throw new JobStoreError('conflict', '工单数已达上限 ' + String(MAX_WORKORDERS))
  const dependsOn = Array.isArray(input.dependsOn) ? input.dependsOn.map(String) : []
  for (const id of dependsOn) {
    if (!job.workorders.some(item => item.id === id)) throw new JobStoreError('bad-request', '依赖工单不存在：' + id)
  }
  const workorder: WorkOrder = {
    id: 'wo-' + randomBytes(4).toString('hex'),
    jobId: job.id,
    role: input.role,
    stage: input.stage,
    title,
    prompt: String(input.prompt ?? ''),
    acceptance: Array.isArray(input.acceptance) ? input.acceptance.map(String) : [],
    dependsOn,
    status: 'queued',
    attempt: 1,
    handoffId: input.handoffId,
    sessionId: input.sessionId,
    createdAt: nowIso(),
  }
  job.workorders.push(workorder)
  appendEvent(job, 'workorder.created', { workOrderId: workorder.id, role: workorder.role, stage: workorder.stage })
  return workorder
}

export function createWorkOrder(jobId: string, input: CreateWorkOrderInput): WorkOrder {
  const job = requireJob(jobId)
  const workorder = createWorkOrderInternal(job, input)
  saveJob(job)
  return workorder
}

export function listWorkOrders(jobId: string): WorkOrder[] {
  return requireJob(jobId).workorders.slice()
}

/** 就绪工单：依赖全部 done、且同 Job 没有 running（v1 串行）。 */
export function readyWorkOrders(job: Job): WorkOrder[] {
  if (job.workorders.some(item => item.status === 'running')) return []
  const done = new Set(job.workorders.filter(item => item.status === 'done').map(item => item.id))
  return job.workorders.filter(item => item.status === 'queued' && item.dependsOn.every(id => done.has(id)))
}

export function claimWorkOrder(jobId: string, workOrderId: string, sessionId?: string): Job {
  const job = requireJob(jobId)
  const workorder = job.workorders.find(item => item.id === workOrderId)
  if (workorder === undefined) throw new JobStoreError('not-found', '工单不存在：' + workOrderId)
  if (workorder.status !== 'queued') throw new JobStoreError('conflict', '工单状态为 ' + workorder.status + '，不能开工')
  if (job.workorders.some(item => item.status === 'running')) throw new JobStoreError('conflict', '同 Job 已有运行中工单（v1 串行）')
  const done = new Set(job.workorders.filter(item => item.status === 'done').map(item => item.id))
  const missing = workorder.dependsOn.filter(id => !done.has(id))
  if (missing.length > 0) throw new JobStoreError('conflict', '依赖工单未完成：' + missing.join(', '))
  workorder.status = 'running'
  workorder.startedAt = nowIso()
  if (sessionId !== undefined) workorder.sessionId = sessionId
  appendEvent(job, 'workorder.claimed', { workOrderId, sessionId })
  return saveJob(job)
}

export function completeWorkOrder(jobId: string, workOrderId: string, result?: WorkOrder['result']): Job {
  const job = requireJob(jobId)
  const workorder = job.workorders.find(item => item.id === workOrderId)
  if (workorder === undefined) throw new JobStoreError('not-found', '工单不存在：' + workOrderId)
  if (workorder.status !== 'running') throw new JobStoreError('conflict', '只有 running 工单能完成，当前 ' + workorder.status)
  workorder.status = 'done'
  workorder.finishedAt = nowIso()
  workorder.result = result
  appendEvent(job, 'workorder.done', { workOrderId })
  return saveJob(job)
}

export function failWorkOrder(jobId: string, workOrderId: string, reason: string): Job {
  const job = requireJob(jobId)
  const workorder = job.workorders.find(item => item.id === workOrderId)
  if (workorder === undefined) throw new JobStoreError('not-found', '工单不存在：' + workOrderId)
  workorder.status = 'failed'
  workorder.finishedAt = nowIso()
  workorder.result = { summary: String(reason ?? '') }
  appendEvent(job, 'workorder.failed', { workOrderId, reason: String(reason ?? '') })
  return saveJob(job)
}

/** 失败工单重试：failed → queued，attempt+1，清空上次执行痕迹（会话由派单方重新投递）。 */
export function retryWorkOrder(jobId: string, workOrderId: string): Job {
  const job = requireJob(jobId)
  if (job.status === 'delivered') throw new JobStoreError('conflict', '已交付的 Job 不可重试工单')
  const workorder = job.workorders.find(item => item.id === workOrderId)
  if (workorder === undefined) throw new JobStoreError('not-found', '工单不存在：' + workOrderId)
  if (workorder.status !== 'failed') throw new JobStoreError('conflict', '只有 failed 工单可以重试，当前 ' + workorder.status)
  if (job.workorders.some(item => item.status === 'running')) throw new JobStoreError('conflict', '同 Job 有运行中工单，稍后再重试')
  workorder.status = 'queued'
  workorder.attempt += 1
  delete workorder.startedAt
  delete workorder.finishedAt
  delete workorder.result
  appendEvent(job, 'workorder.retried', { workOrderId, attempt: workorder.attempt })
  return saveJob(job)
}

export function cancelWorkOrder(jobId: string, workOrderId: string): Job {
  const job = requireJob(jobId)
  const workorder = job.workorders.find(item => item.id === workOrderId)
  if (workorder === undefined) throw new JobStoreError('not-found', '工单不存在：' + workOrderId)
  workorder.status = 'cancelled'
  workorder.finishedAt = nowIso()
  appendEvent(job, 'workorder.cancelled', { workOrderId })
  return saveJob(job)
}

/* ── 下一步 ── */

export function computeNextAction(job: Job): NextAction {
  if (job.status === 'delivered') return { kind: 'none' }
  if (job.status === 'cancelled') return { kind: 'none' }
  if (job.status === 'blocked') return { kind: 'blocked', reason: 'Job blocked' }
  const running = job.workorders.find(item => item.status === 'running')
  if (running !== undefined) return { kind: 'workorder', workOrderId: running.id }
  const ready = readyWorkOrders(job)[0]
  if (ready !== undefined) return { kind: 'workorder', workOrderId: ready.id }
  for (const gateId of GATE_ORDER) {
    const gate = job.gates[gateId]
    if (gate.status === 'approved' || gate.status === 'passed') continue
    if (gate.actionRequired !== undefined) return { kind: 'manual', gateId, reason: gate.actionRequired }
    return { kind: 'gate', gateId }
  }
  return { kind: 'none' }
}

export function getNextAction(jobId: string): NextAction {
  return computeNextAction(requireJob(jobId))
}

/** 模板契约/模式发生变化后，让同模板尚未交付的 Job 的 G3–G5 证据失效并重置修复轮次。 */
export function invalidateJobsForTemplate(templateId: string, reason: string): number {
  let changedCount = 0
  for (const job of listJobs()) {
    if (job.status === 'delivered' || job.status === 'cancelled') continue
    if (job.brief.templateId !== templateId) continue
    let changed = false
    for (const gateId of ['G3', 'G4', 'G5'] as GateId[]) {
      const gate = job.gates[gateId]
      if (gate.status !== 'pending' || gate.checks.length > 0 || gate.blockers.length > 0 || gate.approvedAt !== undefined || gate.actionRequired !== undefined) changed = true
      gate.status = 'pending'
      gate.checks = []
      gate.blockers = []
      delete gate.approvedAt
      delete gate.approvedBy
      delete gate.actionRequired
    }
    for (const workorder of job.workorders) {
      if ((workorder.status === 'queued' || workorder.status === 'running') && workorder.title.startsWith('修复')) {
        workorder.status = 'cancelled'
        workorder.finishedAt = nowIso()
        workorder.result = { summary: '模板契约已变更：' + reason }
        changed = true
      }
    }
    if (job.repairCycles !== 0) changed = true
    job.repairCycles = 0
    if (job.status === 'blocked') {
      job.status = 'waiting-user'
      job.stage = 'conformance'
    } else if (gatePassed(job.gates.G1)) {
      job.status = 'active'
      job.stage = 'conformance'
    }
    delete job.delivery
    appendEvent(job, 'contract.invalidated', { templateId, reason })
    saveJob(job)
    changedCount += 1
  }
  return changedCount
}
