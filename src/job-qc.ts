/**
 * Job 闸门执行器：G2（产物存在）→ G3（按 format 的机器门）→ G4 宿主视觉证据。
 *
 * - PPTX + 用户模板：结构 + 排版 + 模板一致性；模板契约不可用 → actionRequired=contract（不派修复）。
 * - PPTX + builtin/无模板/自由设计：结构 + 通用排版（最小字号底线），不跑 conformance。
 * - HTML：文件存在/自包含静态门 + 截图证据。
 * - 报告按 r<revision>-<sha12>-<contractHash8|generic> 分目录，GateCheck 记录绑定 hash。
 * - G4 只是记录宿主视觉证据，仍由用户批准；G5 清单在 approveGate 时校验并生成。
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, resolve, sep } from 'node:path'
import { contractContentHash, ensureContract, type TemplateContract } from './contracts.js'
import { checkHtmlFile } from './html-qc.js'
import {
  JobStoreError, jobDir, recordGateChecks, recordVisualEvidence, requireJob,
  type ArtifactKind, type GateActionRequired, type Job, type JobArtifact, type JobGateCheck,
} from './jobs.js'
import { runPptxQc, type QcResult, type QcRunDeps } from './qc.js'
import { renderPptxDeck, screenshotHtml, type RenderDeckOutcome, type ScreenshotOutcome } from './render.js'
import { loadRegistry, type TemplateRecord } from './templates.js'

export interface JobQcDeps extends QcRunDeps {
  findTemplate?: (id: string) => TemplateRecord | null
  ensureContract?: (record: TemplateRecord) => Promise<TemplateContract>
  runQc?: (input: { deckPath: string; contract?: TemplateContract | null; qcDir: string; deps?: QcRunDeps }) => Promise<QcResult>
  renderDeck?: (input: { deckPath: string; outDir: string }) => Promise<RenderDeckOutcome>
  screenshotHtml?: (input: { htmlPath: string; outPath: string }) => Promise<ScreenshotOutcome>
}

export interface JobQcOutcome {
  job: Job
  qc?: QcResult
  code?: 'gate-order' | 'no-artifact' | 'artifact-changed' | 'contract-missing' | 'qc-error' | 'visual-failed'
  message?: string
}

interface PrimaryArtifact { artifact: JobArtifact; path: string; sha256: string; revision: number }
interface PrimaryFailure { error: string; code: NonNullable<JobQcOutcome['code']> }

function findTemplateInRegistry(id: string): TemplateRecord | null {
  return loadRegistry().templates.find(item => item.id === id) ?? null
}

function isInside(file: string, root: string): boolean {
  const resolvedFile = resolve(file)
  const resolvedRoot = resolve(root)
  return resolvedFile === resolvedRoot || resolvedFile.startsWith(resolvedRoot + sep)
}

function isUserTemplateJob(job: Job): boolean {
  const templateId = job.brief.templateId
  return typeof templateId === 'string' && templateId !== '' && job.brief.templateSource !== 'builtin' && !templateId.startsWith('builtin-')
}

function primaryKindOf(job: Job): ArtifactKind {
  return job.format === 'html' ? 'html' : 'pptx'
}

function resolvePrimary(job: Job): PrimaryArtifact | PrimaryFailure {
  const kind = primaryKindOf(job)
  const artifact = [...job.artifacts].reverse().find(item => item.kind === kind && item.status === 'ready')
  if (artifact === undefined) return { code: 'no-artifact', error: '没有可读的 ' + kind + ' 产物（请先用 ppts_job action=artifact 登记）' }
  const path = resolve(artifact.path)
  const ext = extname(path).toLowerCase()
  const extOk = kind === 'pptx' ? ext === '.pptx' : (ext === '.html' || ext === '.htm')
  if (!existsSync(path) || !statSync(path).isFile() || statSync(path).size === 0 || !extOk) {
    return { code: 'no-artifact', error: '产物不是可读的 ' + kind + ' 文件：' + artifact.path }
  }
  const workspace = String(job.workspace?.path ?? '').trim()
  const allowed = isInside(path, jobDir(job.id)) || workspace === '' || isInside(path, workspace)
  if (!allowed) return { code: 'no-artifact', error: '产物路径不在工作区或 Job 目录内：' + artifact.path }
  const actual = 'sha256:' + createHash('sha256').update(readFileSync(path)).digest('hex')
  if (artifact.sha256 === undefined || artifact.sha256 !== actual) {
    return { code: 'artifact-changed', error: '产物文件在登记后被修改或缺少注册哈希，请重新登记产物' }
  }
  return { artifact, path, sha256: actual, revision: artifact.revision }
}

function isFailure(value: PrimaryArtifact | PrimaryFailure): value is PrimaryFailure {
  return 'error' in value
}

function evidenceIdFor(primary: PrimaryArtifact, contractHash?: string): string {
  const sha = primary.sha256.startsWith('sha256:') ? primary.sha256.slice(7, 19) : primary.sha256.slice(0, 12)
  const contract = contractHash === undefined ? 'generic' : contractHash.replace(/^sha256:/, '').slice(0, 8)
  return 'r' + String(primary.revision) + '-' + sha + '-' + contract
}

function asGateChecks(qc: QcResult, binding: { revision: number; sha256: string; contractHash?: string }): JobGateCheck[] {
  return qc.checks.map(check => ({
    id: check.id,
    status: check.status,
    ...(check.reportPath !== '' ? { reportPath: check.reportPath } : {}),
    ...(check.detail !== undefined ? { detail: check.detail } : {}),
    revision: binding.revision,
    sha256: binding.sha256,
    ...(binding.contractHash !== undefined ? { contractHash: binding.contractHash } : {}),
  }))
}

function contractBlocked(job: Job, detail: string): Job {
  return recordGateChecks(job.id, 'G3', [{ id: 'contract', status: 'FAIL', detail }], [{ check: 'contract', detail }], {
    repair: false,
    actionRequired: 'contract',
  })
}

async function runPptxJobQc(job: Job, deps: JobQcDeps): Promise<JobQcOutcome> {
  const primary = resolvePrimary(job)
  if (isFailure(primary)) {
    const failed = recordGateChecks(job.id, 'G2', [{ id: 'artifact', status: 'FAIL', detail: primary.error }], [{ check: 'artifact', detail: primary.error }], { repair: false })
    return { job: failed, code: primary.code, message: primary.error }
  }
  let current = recordGateChecks(job.id, 'G2', [{ id: 'artifact', status: 'PASS', revision: primary.revision, sha256: primary.sha256 }])

  let contract: TemplateContract | null = null
  if (isUserTemplateJob(job)) {
    const templateId = String(job.brief.templateId)
    const record = (deps.findTemplate ?? findTemplateInRegistry)(templateId)
    if (record === null) {
      const detail = '模板不存在或已删除：' + templateId + '；请重新选择模板或选择自由设计'
      return { job: contractBlocked(current, detail), code: 'contract-missing', message: detail }
    }
    try {
      contract = await (deps.ensureContract ?? ensureContract)(record)
    } catch (error) {
      const detail = '模板契约解析异常：' + String((error as Error)?.message ?? error)
      return { job: contractBlocked(current, detail), code: 'contract-missing', message: detail }
    }
    if (contract.status !== 'parsed' && contract.status !== 'free') {
      const detail = '模板契约不可用（' + contract.status + '）：' + (contract.error ?? '请补充模板规范或选择自由设计')
      return { job: contractBlocked(current, detail), code: 'contract-missing', message: detail }
    }
  }
  const contractHash = contract === null ? undefined : contractContentHash(contract)
  const binding = { revision: primary.revision, sha256: primary.sha256, contractHash }
  const qcDir = join(jobDir(job.id), 'qc', evidenceIdFor(primary, contractHash))
  const strictContract = contract !== null && contract.status === 'parsed' ? contract : null
  const runner = deps.runQc ?? runPptxQc
  const qc = await runner({
    deckPath: primary.path,
    contract: strictContract,
    qcDir,
    deps: { python: deps.python, runCheck: deps.runCheck },
  })
  if (qc.error !== undefined) {
    current = recordGateChecks(job.id, 'G3', [{ id: 'qc', status: 'ERROR', detail: qc.error, ...binding }], [{ check: 'qc', detail: qc.error }], {
      repair: false,
      actionRequired: 'environment',
    })
    return { job: current, qc, code: 'qc-error', message: qc.error }
  }
  current = recordGateChecks(job.id, 'G3', asGateChecks(qc, binding), qc.blockers)
  if (!qc.ok) return { job: current, qc, message: '机器门未通过：' + String(qc.blockers.length) + ' 项 blocker' }

  const renderer = deps.renderDeck ?? renderPptxDeck
  let rendered: RenderDeckOutcome
  try {
    rendered = await renderer({ deckPath: primary.path, outDir: join(qcDir, 'render') })
  } catch (error) {
    rendered = { ok: false, error: String((error as Error)?.message ?? error) }
  }
  const renderFailed = (detail: string): JobQcOutcome => {
    const failed = recordVisualEvidence(job.id, [{
      id: 'render', status: 'FAIL', detail, ...binding,
    }], [{ check: 'render', detail }])
    return { job: failed, qc, code: 'visual-failed', message: detail }
  }
  if (!rendered.ok || rendered.pdfPath === undefined || rendered.pngPaths === undefined || rendered.pngPaths.length === 0) {
    return renderFailed('PPTX 渲染证据不可用：' + (rendered.error ?? '未产出 PDF/PNG'))
  }
  if (qc.slideCount !== undefined && rendered.pngPaths.length !== qc.slideCount) {
    return renderFailed('渲染 PNG 数量（' + rendered.pngPaths.length + '）与幻灯片页数（' + qc.slideCount + '）不一致')
  }
  current = recordVisualEvidence(job.id, [{
    id: 'render', status: 'PASS',
    reportPath: rendered.pdfPath,
    detail: rendered.pngPaths.length + ' 页 PNG + PDF',
    evidence: { pdfPath: rendered.pdfPath, pngPaths: rendered.pngPaths, pages: rendered.pngPaths.length },
    ...binding,
  }], [])
  return { job: current, qc }
}

async function runHtmlJobQc(job: Job, deps: JobQcDeps): Promise<JobQcOutcome> {
  const primary = resolvePrimary(job)
  if (isFailure(primary)) {
    const failed = recordGateChecks(job.id, 'G2', [{ id: 'artifact', status: 'FAIL', detail: primary.error }], [{ check: 'artifact', detail: primary.error }], { repair: false })
    return { job: failed, code: primary.code, message: primary.error }
  }
  let current = recordGateChecks(job.id, 'G2', [{ id: 'artifact', status: 'PASS', revision: primary.revision, sha256: primary.sha256 }])
  const binding = { revision: primary.revision, sha256: primary.sha256 }
  const evidenceId = evidenceIdFor(primary)
  const qcDir = join(jobDir(job.id), 'qc', evidenceId)
  const qc = checkHtmlFile(primary.path)
  const checks: JobGateCheck[] = qc.items.map(item => ({
    id: item.id, status: item.status, detail: item.detail, ...binding,
  }))
  current = recordGateChecks(job.id, 'G3', checks, qc.blockers)
  if (!qc.ok) return { job: current, message: 'HTML 静态门未通过：' + qc.blockers.map(item => item.detail).join('；') }
  const shooter = deps.screenshotHtml ?? screenshotHtml
  let shot: ScreenshotOutcome
  try {
    shot = await shooter({ htmlPath: primary.path, outPath: join(qcDir, 'html', 'screenshot.png') })
  } catch (error) {
    shot = { ok: false, error: String((error as Error)?.message ?? error) }
  }
  if (!shot.ok || shot.screenshotPath === undefined) {
    const detail = 'HTML 截图证据不可用：' + (shot.error ?? '未生成 PNG')
    const failed = recordVisualEvidence(job.id, [{ id: 'html-screenshot', status: 'FAIL', detail, ...binding }], [{ check: 'html-screenshot', detail }])
    return { job: failed, code: 'visual-failed', message: detail }
  }
  current = recordVisualEvidence(job.id, [{
    id: 'html-screenshot', status: 'PASS', reportPath: shot.screenshotPath, detail: 'HTML 截图已生成',
    evidence: { screenshotPath: shot.screenshotPath }, ...binding,
  }], [])
  return { job: current }
}

export async function runJobQc(jobId: string, deps: JobQcDeps = {}): Promise<JobQcOutcome> {
  let job: Job
  try {
    job = requireJob(jobId)
  } catch (error) {
    throw error instanceof JobStoreError ? error : new JobStoreError('not-found', String(error))
  }
  if (job.gates.G0.status !== 'approved' || job.gates.G1.status !== 'approved') {
    return { job, code: 'gate-order', message: '请先通过 G0（Brief）与 G1（规划）闸门' }
  }
  if (job.status === 'delivered') return { job, message: '已交付的 Job 不可重新质检' }
  if (job.status === 'cancelled') return { job, message: '已取消的 Job 不可质检' }
  return job.format === 'html' ? runHtmlJobQc(job, deps) : runPptxJobQc(job, deps)
}
