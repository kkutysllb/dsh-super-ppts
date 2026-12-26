/**
 * Job 闸门执行器：G2（产物存在）→ G3（按 format 的机器门）→ G4 宿主视觉证据。
 *
 * - PPTX + 用户模板：结构 + 排版 + 模板一致性；模板契约不可用 → actionRequired=contract（不派修复）。
 * - PPTX + builtin/无模板/自由设计：结构 + 通用排版（最小字号底线），不跑 conformance。
 * - HTML：文件存在/自包含静态门 + 截图证据。
 * - 报告按 r<revision>-<sha12>-<contractHash8|generic> 分目录，GateCheck 记录绑定 hash。
 * - G4 只是记录宿主视觉证据，仍由用户批准；G5 清单在 approveGate 时校验并生成。
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { findBuiltinPackDirectory } from './builtin-templates.js';
import { findUserPackDirectory } from './userpacks.js';
import { contractContentHash, ensureContract } from './contracts.js';
import { checkHtmlFile } from './html-qc.js';
import { JobStoreError, addJobArtifact, approveGate, isBuiltinPackJob, isFastModeJob, isUserPackJob, jobDir, recordGateChecks, gatePrerequisites, recordVisualEvidence, requireJob, saveJob, } from './jobs.js';
import { findEnginePython, runPython } from './python.js';
import { packageRoot } from './paths.js';
import { runPptxQc } from './qc.js';
import { renderPptxDeck, screenshotHtml } from './render.js';
import { loadRegistry } from './templates.js';
function findTemplateInRegistry(id) {
    return loadRegistry().templates.find(item => item.id === id) ?? null;
}
function isInside(file, root) {
    const resolvedFile = resolve(file);
    const resolvedRoot = resolve(root);
    return resolvedFile === resolvedRoot || resolvedFile.startsWith(resolvedRoot + sep);
}
function isUserTemplateJob(job) {
    const templateId = job.brief.templateId;
    return typeof templateId === 'string' && templateId !== '' && job.brief.templateSource !== 'builtin'
        && job.brief.templateSource !== 'custom' && !templateId.startsWith('builtin-');
}
function primaryKindOf(job) {
    return job.format === 'html' ? 'html' : 'pptx';
}
function resolvePrimary(job) {
    const kind = primaryKindOf(job);
    const artifact = [...job.artifacts].reverse().find(item => item.kind === kind && item.status === 'ready');
    if (artifact === undefined)
        return { code: 'no-artifact', error: '没有可读的 ' + kind + ' 产物（请先用 ppts_job action=artifact 登记）' };
    const path = resolve(artifact.path);
    const ext = extname(path).toLowerCase();
    const extOk = kind === 'pptx' ? ext === '.pptx' : (ext === '.html' || ext === '.htm');
    if (!existsSync(path) || !statSync(path).isFile() || statSync(path).size === 0 || !extOk) {
        return { code: 'no-artifact', error: '产物不是可读的 ' + kind + ' 文件：' + artifact.path };
    }
    const workspace = String(job.workspace?.path ?? '').trim();
    const allowed = isInside(path, jobDir(job.id)) || workspace === '' || isInside(path, workspace);
    if (!allowed)
        return { code: 'no-artifact', error: '产物路径不在工作区或 Job 目录内：' + artifact.path };
    const actual = 'sha256:' + createHash('sha256').update(readFileSync(path)).digest('hex');
    if (artifact.sha256 === undefined || artifact.sha256 !== actual) {
        return { code: 'artifact-changed', error: '产物文件在登记后被修改或缺少注册哈希，请重新登记产物' };
    }
    return { artifact, path, sha256: actual, revision: artifact.revision };
}
function isFailure(value) {
    return 'error' in value;
}
function evidenceIdFor(primary, contractHash) {
    const sha = primary.sha256.startsWith('sha256:') ? primary.sha256.slice(7, 19) : primary.sha256.slice(0, 12);
    const contract = contractHash === undefined ? 'generic' : contractHash.replace(/^sha256:/, '').slice(0, 8);
    return 'r' + String(primary.revision) + '-' + sha + '-' + contract;
}
function asGateChecks(qc, binding) {
    return qc.checks.map(check => ({
        id: check.id,
        status: check.status,
        ...(check.reportPath !== '' ? { reportPath: check.reportPath } : {}),
        ...(check.detail !== undefined ? { detail: check.detail } : {}),
        revision: binding.revision,
        sha256: binding.sha256,
        ...(binding.contractHash !== undefined ? { contractHash: binding.contractHash } : {}),
    }));
}
function contractBlocked(job, detail) {
    return recordGateChecks(job.id, 'G3', [{ id: 'contract', status: 'FAIL', detail }], [{ check: 'contract', detail }], {
        repair: false,
        actionRequired: 'contract',
    });
}
async function runPptxJobQc(job, deps) {
    const primary = resolvePrimary(job);
    if (isFailure(primary)) {
        const failed = recordGateChecks(job.id, 'G2', [{ id: 'artifact', status: 'FAIL', detail: primary.error }], [{ check: 'artifact', detail: primary.error }], { repair: false });
        return { job: failed, code: primary.code, message: primary.error };
    }
    let current = recordGateChecks(job.id, 'G2', [{ id: 'artifact', status: 'PASS', revision: primary.revision, sha256: primary.sha256 }]);
    let contract = null;
    if (isUserTemplateJob(job)) {
        const templateId = String(job.brief.templateId);
        const record = (deps.findTemplate ?? findTemplateInRegistry)(templateId);
        if (record === null) {
            const detail = '模板不存在或已删除：' + templateId + '；请重新选择模板或选择自由设计';
            return { job: contractBlocked(current, detail), code: 'contract-missing', message: detail };
        }
        try {
            contract = await (deps.ensureContract ?? ensureContract)(record);
        }
        catch (error) {
            const detail = '模板契约解析异常：' + String(error?.message ?? error);
            return { job: contractBlocked(current, detail), code: 'contract-missing', message: detail };
        }
        if (contract.status !== 'parsed' && contract.status !== 'free') {
            const detail = '模板契约不可用（' + contract.status + '）：' + (contract.error ?? '请补充模板规范或选择自由设计');
            return { job: contractBlocked(current, detail), code: 'contract-missing', message: detail };
        }
    }
    const contractHash = contract === null ? undefined : contractContentHash(contract);
    const binding = { revision: primary.revision, sha256: primary.sha256, contractHash };
    const qcDir = join(jobDir(job.id), 'qc', evidenceIdFor(primary, contractHash));
    const strictContract = contract !== null && contract.status === 'parsed' ? contract : null;
    const runner = deps.runQc ?? runPptxQc;
    const qc = await runner({
        deckPath: primary.path,
        contract: strictContract,
        qcDir,
        deps: { python: deps.python, runCheck: deps.runCheck },
    });
    if (qc.error !== undefined) {
        current = recordGateChecks(job.id, 'G3', [{ id: 'qc', status: 'ERROR', detail: qc.error, ...binding }], [{ check: 'qc', detail: qc.error }], {
            repair: false,
            actionRequired: 'environment',
        });
        return { job: current, qc, code: 'qc-error', message: qc.error };
    }
    current = recordGateChecks(job.id, 'G3', asGateChecks(qc, binding), qc.blockers);
    if (!qc.ok)
        return { job: current, qc, message: '机器门未通过：' + String(qc.blockers.length) + ' 项 blocker' };
    const renderer = deps.renderDeck ?? renderPptxDeck;
    let rendered;
    try {
        rendered = await renderer({ deckPath: primary.path, outDir: join(qcDir, 'render') });
    }
    catch (error) {
        rendered = { ok: false, error: String(error?.message ?? error) };
    }
    const renderFailed = (detail) => {
        const failed = recordVisualEvidence(job.id, [{
                id: 'render', status: 'FAIL', detail, ...binding,
            }], [{ check: 'render', detail }]);
        return { job: failed, qc, code: 'visual-failed', message: detail };
    };
    if (!rendered.ok || rendered.pdfPath === undefined || rendered.pngPaths === undefined || rendered.pngPaths.length === 0) {
        return renderFailed('PPTX 渲染证据不可用：' + (rendered.error ?? '未产出 PDF/PNG'));
    }
    if (qc.slideCount !== undefined && rendered.pngPaths.length !== qc.slideCount) {
        return renderFailed('渲染 PNG 数量（' + rendered.pngPaths.length + '）与幻灯片页数（' + qc.slideCount + '）不一致');
    }
    current = recordVisualEvidence(job.id, [{
            id: 'render', status: 'PASS',
            reportPath: rendered.pdfPath,
            detail: rendered.pngPaths.length + ' 页 PNG + PDF',
            evidence: { pdfPath: rendered.pdfPath, pngPaths: rendered.pngPaths, pages: rendered.pngPaths.length },
            ...binding,
        }], []);
    return { job: current, qc };
}
async function runHtmlJobQc(job, deps) {
    const primary = resolvePrimary(job);
    if (isFailure(primary)) {
        const failed = recordGateChecks(job.id, 'G2', [{ id: 'artifact', status: 'FAIL', detail: primary.error }], [{ check: 'artifact', detail: primary.error }], { repair: false });
        return { job: failed, code: primary.code, message: primary.error };
    }
    let current = recordGateChecks(job.id, 'G2', [{ id: 'artifact', status: 'PASS', revision: primary.revision, sha256: primary.sha256 }]);
    const binding = { revision: primary.revision, sha256: primary.sha256 };
    const evidenceId = evidenceIdFor(primary);
    const qcDir = join(jobDir(job.id), 'qc', evidenceId);
    const qc = checkHtmlFile(primary.path);
    const checks = qc.items.map(item => ({
        id: item.id, status: item.status, detail: item.detail, ...binding,
    }));
    current = recordGateChecks(job.id, 'G3', checks, qc.blockers);
    if (!qc.ok)
        return { job: current, message: 'HTML 静态门未通过：' + qc.blockers.map(item => item.detail).join('；') };
    const shooter = deps.screenshotHtml ?? screenshotHtml;
    let shot;
    try {
        shot = await shooter({ htmlPath: primary.path, outPath: join(qcDir, 'html', 'screenshot.png') });
    }
    catch (error) {
        shot = { ok: false, error: String(error?.message ?? error) };
    }
    if (!shot.ok || shot.screenshotPath === undefined) {
        const detail = 'HTML 截图证据不可用：' + (shot.error ?? '未生成 PNG');
        const failed = recordVisualEvidence(job.id, [{ id: 'html-screenshot', status: 'FAIL', detail, ...binding }], [{ check: 'html-screenshot', detail }]);
        return { job: failed, code: 'visual-failed', message: detail };
    }
    current = recordVisualEvidence(job.id, [{
            id: 'html-screenshot', status: 'PASS', reportPath: shot.screenshotPath, detail: 'HTML 截图已生成',
            evidence: { screenshotPath: shot.screenshotPath }, ...binding,
        }], []);
    return { job: current };
}
export async function runJobQc(jobId, deps = {}) {
    let job;
    try {
        job = requireJob(jobId);
    }
    catch (error) {
        throw error instanceof JobStoreError ? error : new JobStoreError('not-found', String(error));
    }
    if (job.gates.G0.status !== 'approved' || job.gates.G1.status !== 'approved') {
        return { job, code: 'gate-order', message: '请先通过 G0（Brief）与 G1（规划）闸门' };
    }
    if (job.status === 'delivered')
        return { job, message: '已交付的 Job 不可重新质检' };
    if (job.status === 'cancelled')
        return { job, message: '已取消的 Job 不可质检' };
    // vi_build 宿主生成路径只在 Agent 已提交带 slots 的 outline 时接管——
    // 旧的「builder 自己生成 + 登记」路径保持原样（兼容既有契约与测试）。
    const viBuildOutline = job.format === 'pptx' && (isBuiltinPackJob(job) || isUserPackJob(job))
        && Array.isArray(job.plan?.outline) && job.plan.outline.some(page => page.slots !== undefined);
    if (viBuildOutline)
        return runBuiltinPackJobQc(job, deps);
    return job.format === 'html' ? runHtmlJobQc(job, deps) : runPptxJobQc(job, deps);
}
/* ── 内置模板包路径（vi_build 宿主生成） ──
 * Agent 的交接物是带 slots 的逐页 outline（ppts_job action=plan 提交）；宿主在
 * G1 批准后用 vi_build.py（strict）生成 PPTX 并把报告当 QC 证据：
 * - NEEDS_REVISION / FAIL → G3 rejected + 自动修复工单（budget_issues 派给
 *   Agent，最多 3 轮，复用 G3 修复机制）；
 * - PASS / PASS_WITH_WARNINGS → G2/G3 passed（warnings 记录不阻断），随后
 *   走既有渲染链出 G4 视觉证据；正常模式停在 G4 等用户批准，fastMode
 *   （Brief.fastMode）自动批准 G4→G5 一路到 delivered（pdf/report 一并登记）。
 */
const VI_BUILD_SCRIPT = join(packageRoot, 'skills', 'ppts-pptx', 'scripts', 'vi_build.py');
/** 从 job.plan 组装 vi_build outline JSON；页面缺 slots 时返回 null（派 outline 修复工单）。 */
export function outlineFromPlan(job) {
    const plan = job.plan;
    if (plan === undefined || !Array.isArray(plan.outline) || plan.outline.length === 0)
        return null;
    const pages = [];
    for (const page of plan.outline) {
        if (page.slots === undefined)
            return null;
        const record = {
            page_role: page.pageRole ?? 'content',
            slots: page.slots,
        };
        if (page.pageRole === undefined && page.layout !== undefined)
            record.layout = page.layout;
        if (page.pageRole === undefined && page.pageType !== undefined)
            record.page_goal = page.pageType;
        pages.push(record);
    }
    return { title: plan.outline[0]?.title ?? job.title, pages };
}
/** 解析 vi_build 报告：优先报告文件，回落 stdout 里最后一段 JSON 对象。 */
function parseViBuildReport(stdout, reportPath) {
    try {
        const parsed = JSON.parse(readFileSync(reportPath, 'utf8'));
        if (parsed !== null && typeof parsed === 'object')
            return parsed;
    }
    catch { /* 报告文件缺失/损坏 → 回落 stdout */ }
    const lines = stdout.trim().split('\n');
    for (let index = lines.length - 1; index >= 0; index -= 1) {
        const line = (lines[index] ?? '').trim();
        if (!line.startsWith('{'))
            continue;
        try {
            const parsed = JSON.parse(line);
            if (parsed !== null && typeof parsed === 'object')
                return parsed;
        }
        catch {
            continue;
        }
    }
    return null;
}
function structuralWarnings(report) {
    if (report === null)
        return [];
    const structural = report.structural;
    if (structural === null || typeof structural !== 'object')
        return [];
    const warnings = structural.warnings;
    return Array.isArray(warnings) ? warnings : [];
}
function fatalIssues(report) {
    if (report === null)
        return [];
    const structural = report.structural;
    if (structural === null || typeof structural !== 'object')
        return [];
    const fatal = structural.fatal;
    return Array.isArray(fatal) ? fatal : [];
}
function budgetIssues(report) {
    if (report === null)
        return [];
    const budget = report.budget_issues;
    return Array.isArray(budget) ? budget : [];
}
/**
 * 宿主生成路径的 G2 语义：「构建输入就绪」（outline/slots 由 Agent 提交、宿主
 * 接管生成）。G3 记录前必须先让 G2 落 passed（闸门顺序守卫）；此时尚无产物，
 * 以 vi-outline 检查代之——同时把遗留的 build 工单关闭（生成已由宿主接管）。
 */
function passBuildInputGate(jobId) {
    const job = requireJob(jobId);
    if (gatePrerequisites(job, 'G3').length === 0)
        return;
    recordGateChecks(jobId, 'G2', [{ id: 'vi-outline', status: 'PASS', detail: '内置模板包路径：outline 构建输入就绪（宿主 vi_build 接管生成）' }]);
}
async function runBuiltinPackJobQc(job, deps) {
    const templateId = String(job.brief.templateId);
    const customPack = isUserPackJob(job);
    const packDirectory = customPack ? findUserPackDirectory(templateId) : findBuiltinPackDirectory(templateId);
    if (packDirectory === null) {
        const detail = customPack
            ? '自定义模板包缺失或损坏（user-packs/' + templateId + '）：无法走 vi_build 生成路径'
            : '内置模板包缺失或损坏（assets/builtin/' + templateId + '）：无法走 vi_build 生成路径';
        passBuildInputGate(job.id);
        const blocked = recordGateChecks(job.id, 'G3', [{ id: 'vi-build', status: 'ERROR', detail }], [{ check: 'vi-build', detail }], {
            repair: false, actionRequired: 'environment',
        });
        return { job: blocked, code: 'qc-error', message: detail };
    }
    // 同一 revision 已通过 G3（vi_build 证据在手）→ 只需刷新 G4 渲染证据。
    const existing = resolvePrimary(job);
    if (!isFailure(existing) && job.gates.G3.status === 'passed' && job.viBuild?.revision === existing.revision) {
        return recordVisualEvidenceStep(job, existing, deps);
    }
    const outline = outlineFromPlan(job);
    if (outline === null) {
        const detail = '页面规划缺少逐页 slots（内置模板包路径的交接物）：请按模板包槽位 schema 用 ppts_job action=plan 重新提交 outline';
        passBuildInputGate(job.id);
        const rejected = recordGateChecks(job.id, 'G3', [{ id: 'outline', status: 'FAIL', detail }], [{ check: 'outline', detail }]);
        return { job: rejected, code: 'qc-blocked', message: detail };
    }
    const viDir = join(jobDir(job.id), 'qc', 'vi');
    mkdirSync(viDir, { recursive: true });
    const outlinePath = join(viDir, 'outline.json');
    const outputPath = join(viDir, 'deck.pptx');
    const reportPath = join(viDir, 'vi-report.json');
    writeFileSync(outlinePath, JSON.stringify(outline, null, 2) + '\n', 'utf8');
    const python = await (deps.findEngine ?? findEnginePython)();
    if (python === null) {
        const detail = '未找到带 pptx_designer 的解释器（PATH 探测与插件 venv 回落均失败）';
        passBuildInputGate(job.id);
        const blocked = recordGateChecks(job.id, 'G3', [{ id: 'vi-build', status: 'ERROR', detail }], [{ check: 'vi-build', detail }], {
            repair: false, actionRequired: 'environment',
        });
        return { job: blocked, code: 'qc-error', message: detail };
    }
    const runner = deps.runViBuild ?? (async (input) => {
        const result = await runPython(input.python, [
            VI_BUILD_SCRIPT,
            '--pack', input.packDirectory,
            '--outline', input.outlinePath,
            '--output', input.outputPath,
            '--report', input.reportPath,
        ], 600_000);
        return { ok: result.ok, stdout: result.stdout, stderr: result.stderr };
    });
    const outcome = await runner({ python, packDirectory, outlinePath, outputPath, reportPath });
    const report = parseViBuildReport(outcome.stdout, reportPath);
    const status = report === null ? null : String(report.status ?? '');
    if (status !== 'PASS' && status !== 'PASS_WITH_WARNINGS') {
        // NEEDS_REVISION / FAIL / 报告不可读：budget_issues + structural.fatal 派修复工单。
        const blockers = [...budgetIssues(report), ...fatalIssues(report)];
        if (blockers.length === 0) {
            blockers.push({ check: 'vi-build', detail: (outcome.stderr || outcome.stdout || 'vi_build 失败且无可读报告').slice(0, 2000) });
        }
        const detail = 'vi_build ' + (status ?? '报告不可读') + '：' + String(blockers.length) + ' 项待修';
        passBuildInputGate(job.id);
        const rejected = recordGateChecks(job.id, 'G3', [{ id: 'vi-build', status: 'FAIL', reportPath: existsSync(reportPath) ? reportPath : undefined, detail }], blockers);
        return { job: rejected, code: 'qc-blocked', message: detail };
    }
    // PASS / PASS_WITH_WARNINGS：登记宿主产物（pptx + report），再走 G2/G3/G4。
    if (!existsSync(outputPath) || statSync(outputPath).size === 0) {
        const detail = 'vi_build 报告 PASS 但输出 PPTX 缺失：' + outputPath;
        passBuildInputGate(job.id);
        const blocked = recordGateChecks(job.id, 'G3', [{ id: 'vi-build', status: 'ERROR', detail }], [{ check: 'vi-build', detail }], {
            repair: false, actionRequired: 'environment',
        });
        return { job: blocked, code: 'qc-error', message: detail };
    }
    addJobArtifact(job.id, { kind: 'report', path: reportPath, producedBy: 'host' });
    // pptx 最后登记：登记快照要同时带上 report（后一次 addJobArtifact 的返回才是全集）。
    const registered = addJobArtifact(job.id, { kind: 'pptx', path: outputPath, producedBy: 'host' });
    const primaryArtifact = registered.artifacts[registered.artifacts.length - 1];
    const withViBuild = saveJob({ ...registered, viBuild: { outlinePath, reportPath, status, revision: primaryArtifact.revision } });
    const primary = resolvePrimary(withViBuild);
    if (isFailure(primary)) {
        const detail = '宿主产物登记后不可读：' + primary.error;
        const blocked = recordGateChecks(job.id, 'G2', [{ id: 'artifact', status: 'FAIL', detail }], [{ check: 'artifact', detail }], { repair: false });
        return { job: blocked, code: 'no-artifact', message: detail };
    }
    const current = recordGateChecks(job.id, 'G2', [{ id: 'artifact', status: 'PASS', revision: primary.revision, sha256: primary.sha256 }]);
    const warnings = structuralWarnings(report);
    const checks = [{
            id: 'vi-build',
            status: status === 'PASS_WITH_WARNINGS' || warnings.length > 0 ? 'WARN' : 'PASS',
            reportPath,
            detail: 'vi_build ' + status + '（budget/geometry/StructuralQA）' + (warnings.length > 0 ? '，' + String(warnings.length) + ' 条 warning 不阻断' : ''),
            revision: primary.revision,
            sha256: primary.sha256,
        }];
    const passed = recordGateChecks(job.id, 'G3', checks, []);
    return recordVisualEvidenceStep(passed, primary, deps);
}
/** G4 渲染证据（共用）：正常模式停在 G4 等用户；fastMode 自动批准 G4→G5。 */
async function recordVisualEvidenceStep(job, primary, deps) {
    const renderer = deps.renderDeck ?? renderPptxDeck;
    let rendered;
    try {
        rendered = await renderer({ deckPath: primary.path, outDir: join(jobDir(job.id), 'qc', 'vi', 'render') });
    }
    catch (error) {
        rendered = { ok: false, error: String(error?.message ?? error) };
    }
    const binding = { revision: primary.revision, sha256: primary.sha256 };
    if (!rendered.ok || rendered.pdfPath === undefined || rendered.pngPaths === undefined || rendered.pngPaths.length === 0) {
        const detail = 'PPTX 渲染证据不可用：' + (rendered.error ?? '未产出 PDF/PNG');
        const failed = recordVisualEvidence(job.id, [{ id: 'render', status: 'FAIL', detail, ...binding }], [{ check: 'render', detail }]);
        return { job: failed, code: 'visual-failed', message: detail };
    }
    const current = recordVisualEvidence(job.id, [{
            id: 'render', status: 'PASS',
            reportPath: rendered.pdfPath,
            detail: rendered.pngPaths.length + ' 页 PNG + PDF',
            evidence: { pdfPath: rendered.pdfPath, pngPaths: rendered.pngPaths, pages: rendered.pngPaths.length },
            ...binding,
        }], []);
    if (!isFastModeJob(current))
        return { job: current, message: '机器门与渲染证据就绪，等待用户批准 G4（视觉验收）' };
    // fastMode：用户在 Brief 授权宿主代批——视觉证据齐了就一路到 delivered。
    approveGate(job.id, 'G4', 'fast-mode');
    addJobArtifact(job.id, { kind: 'pdf', path: rendered.pdfPath, producedBy: 'host' });
    const delivered = approveGate(job.id, 'G5', 'fast-mode');
    return { job: delivered, message: '快速模式：G4/G5 已自动批准，Job 已交付（' + String(rendered.pngPaths.length) + ' 页 PNG + PDF）' };
}
