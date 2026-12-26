import type { TaskBrief, TaskWorkspace } from './tasks.js';
export declare const JOBS_ROOT: string;
export type JobFormat = 'pptx' | 'html';
export type JobStage = 'brief' | 'plan' | 'build' | 'conformance' | 'visual' | 'delivery' | 'blocked';
export type JobStatus = 'active' | 'waiting-user' | 'blocked' | 'delivered' | 'cancelled';
export type GateId = 'G0' | 'G1' | 'G2' | 'G3' | 'G4' | 'G5';
export type GateKind = 'machine' | 'user';
export type GateStatus = 'pending' | 'ready' | 'passed' | 'approved' | 'rejected' | 'blocked';
export type CheckStatus = 'PASS' | 'WARN' | 'FAIL' | 'UNVERIFIED' | 'ERROR';
export type WorkOrderStatus = 'queued' | 'running' | 'done' | 'failed' | 'cancelled' | 'blocked';
export type WorkOrderRole = 'planner' | 'builder' | 'user';
export type ArtifactKind = 'pptx' | 'pdf' | 'html' | 'png' | 'report' | 'script';
export interface JobGateCheck {
    id: string;
    status: CheckStatus;
    reportPath?: string;
    detail?: string;
    /** 证据绑定的产物 revision/sha 与模板契约内容指纹（过期即不可用于批准）。 */
    revision?: number;
    sha256?: string;
    contractHash?: string;
    /** 宿主生成的视觉证据（渲染 PDF/PNG 路径、HTML 截图路径等）。 */
    evidence?: Record<string, unknown>;
}
export type GateActionRequired = 'contract' | 'environment';
export interface JobGate {
    id: GateId;
    kind: GateKind;
    stage: JobStage;
    status: GateStatus;
    checks: JobGateCheck[];
    blockers: unknown[];
    approvedBy?: string;
    approvedAt?: string;
    note?: string;
    /** 需要用户/环境介入、自动修复无法解决的阻断原因。 */
    actionRequired?: GateActionRequired;
}
export interface PlanPage {
    id?: string;
    title: string;
    purpose?: string;
    bullets: string[];
    pageType?: string;
    /** 框架页角色 / 模板包版式 id（内置模板包 outline：cover/section/closing/content）。 */
    pageRole?: string;
    layout?: string;
    /** vi_build outline 的 slots（内置模板包路径；对象，深度上限 40，序列化 ≤ 20KB）。 */
    slots?: Record<string, unknown>;
}
export interface JobPlan {
    outline: PlanPage[];
    visualDirection?: string;
    summary?: string;
    submittedAt: string;
}
export interface DeliveryManifest {
    schemaVersion: 1;
    jobId: string;
    title: string;
    format: JobFormat;
    deliveredAt: string;
    artifacts: Array<{
        kind: ArtifactKind;
        revision: number;
        path: string;
        sha256: string;
        size: number;
    }>;
    derived: Array<{
        kind: string;
        path: string;
        sha256: string;
        size: number;
    }>;
    gates: Record<GateId, {
        status: GateStatus;
        approvedBy?: string;
        approvedAt?: string;
        checks: JobGateCheck[];
    }>;
    plan?: {
        pages: number;
        visualDirection?: string;
    } | null;
    contract?: {
        templateId: string;
        mode?: string;
        status?: string;
        sourceHash?: string;
        contractHash?: string;
    } | null;
}
export interface JobDelivery {
    manifestPath: string;
    manifestHash: string;
    deliveredAt: string;
}
export interface JobModel {
    provider: string;
    model: string;
    reasoningEffort?: string;
    label?: string;
}
export interface JobMaterial {
    id: string;
    name: string;
    size: number;
    status: 'pending' | 'ready' | 'error';
    path?: string;
    createdAt: string;
}
export interface JobArtifact {
    id: string;
    kind: ArtifactKind;
    path: string;
    revision: number;
    sha256?: string;
    size?: number;
    status: 'ready' | 'stale' | 'missing';
    producedBy: 'builder' | 'host' | 'user';
    createdAt: string;
}
export interface WorkOrder {
    id: string;
    jobId: string;
    role: WorkOrderRole;
    stage: JobStage;
    title: string;
    prompt: string;
    acceptance: string[];
    dependsOn: string[];
    status: WorkOrderStatus;
    attempt: number;
    handoffId?: string;
    sessionId?: string;
    result?: {
        summary?: string;
        artifacts?: string[];
    };
    createdAt: string;
    startedAt?: string;
    finishedAt?: string;
}
export interface NextAction {
    kind: 'gate' | 'workorder' | 'manual' | 'blocked' | 'none';
    gateId?: GateId;
    workOrderId?: string;
    reason?: string;
}
export interface Job {
    schemaVersion: 1;
    id: string;
    title: string;
    format: JobFormat;
    stage: JobStage;
    status: JobStatus;
    brief: TaskBrief;
    workspace: TaskWorkspace;
    model?: JobModel;
    sessionId?: string;
    gates: Record<GateId, JobGate>;
    artifacts: JobArtifact[];
    materials: JobMaterial[];
    workorders: WorkOrder[];
    plan?: JobPlan;
    /** 内置模板包 vi_build 生成记录（宿主产物的证据回链）。 */
    viBuild?: {
        outlinePath: string;
        reportPath: string;
        status: string;
        revision: number;
    };
    delivery?: JobDelivery;
    repairCycles: number;
    nextAction: NextAction;
    createdAt: string;
    updatedAt: string;
}
export declare class JobStoreError extends Error {
    readonly code: 'bad-request' | 'not-found' | 'conflict' | 'fs-error';
    constructor(code: 'bad-request' | 'not-found' | 'conflict' | 'fs-error', message: string);
}
export declare function jobDir(id: string): string;
export declare function jobFile(id: string): string;
/** 某闸门之前尚未通过/批准的闸门（用于顺序守卫与 UI 禁用提示）。 */
export declare function gatePrerequisites(job: Job, gateId: GateId): GateId[];
/** 内置模板包 Job：templateId 是 builtin-*（或显式 templateSource=builtin）。 */
export declare function isBuiltinPackJob(job: Job): boolean;
/** 用户模板包 Job：brief.templateSource='custom'（vi_build 宿主生成路径）。 */
export declare function isUserPackJob(job: Job): boolean;
/** 模板包快速模式（内置或用户包）：G3 通过后宿主代批 G4/G5（用户经 Brief.fastMode 授权）。 */
export declare function isFastModeJob(job: Job): boolean;
export declare function loadJob(id: string): Job | null;
export declare function saveJob(job: Job): Job;
export declare function listJobs(): Job[];
export interface CreateJobInput {
    title: string;
    brief: TaskBrief;
    workspace?: Partial<TaskWorkspace>;
    model?: JobModel;
    sessionId?: string;
}
export declare function createJob(input: CreateJobInput): Job;
export declare function requireJob(id: string): Job;
export declare function setJobStatus(jobId: string, status: JobStatus, reason?: string): Job;
export declare function setJobStage(jobId: string, stage: JobStage): Job;
export declare function addJobMaterial(jobId: string, input: {
    name: string;
    size?: number;
    path?: string;
    status?: JobMaterial['status'];
}): Job;
export declare function setJobPlan(jobId: string, input: {
    pages?: unknown;
    outline?: unknown;
    visualDirection?: unknown;
    summary?: unknown;
}): Job;
export declare function addJobArtifact(jobId: string, input: {
    kind: ArtifactKind;
    path: string;
    producedBy?: JobArtifact['producedBy'];
}): Job;
export declare function listJobArtifacts(jobId: string): JobArtifact[];
export interface RecordGateOptions {
    /** G3 失败时是否自动派修复工单（默认 true）；契约/环境类阻断应传 false。 */
    repair?: boolean;
    /** 需要用户/环境介入的阻断原因（不派自动修复）。 */
    actionRequired?: GateActionRequired;
}
/** 记录机器门检查结果（G2/G3）；全通过 → passed，任一失败 → rejected。仅供宿主 QC/内部调用。 */
export declare function recordGateChecks(jobId: string, gateId: GateId, checks: JobGateCheck[], blockers?: unknown[], options?: RecordGateOptions): Job;
/** 记录宿主生成的视觉证据（G4）。G4 仍是用户闸门：这里只更新 checks/blockers，不批准。 */
export declare function recordVisualEvidence(jobId: string, checks: JobGateCheck[], blockers?: unknown[]): Job;
/** 重置修复轮次；若因 3 轮耗尽 blocked，则解除 blocked 并回到待质检状态。 */
export declare function resetRepairCycles(jobId: string): Job;
export declare function approveGate(jobId: string, gateId: GateId, actor?: string, note?: string): Job;
export declare function rejectGate(jobId: string, gateId: GateId, note?: string): Job;
export interface CreateWorkOrderInput {
    role: WorkOrderRole;
    stage: JobStage;
    title: string;
    prompt: string;
    acceptance?: string[];
    dependsOn?: string[];
    handoffId?: string;
    sessionId?: string;
}
export declare function createWorkOrder(jobId: string, input: CreateWorkOrderInput): WorkOrder;
export declare function listWorkOrders(jobId: string): WorkOrder[];
/** 就绪工单：依赖全部 done、且同 Job 没有 running（v1 串行）。 */
export declare function readyWorkOrders(job: Job): WorkOrder[];
export declare function claimWorkOrder(jobId: string, workOrderId: string, sessionId?: string): Job;
export declare function completeWorkOrder(jobId: string, workOrderId: string, result?: WorkOrder['result']): Job;
export declare function failWorkOrder(jobId: string, workOrderId: string, reason: string): Job;
/** 失败工单重试：failed → queued，attempt+1，清空上次执行痕迹（会话由派单方重新投递）。 */
export declare function retryWorkOrder(jobId: string, workOrderId: string): Job;
export declare function cancelWorkOrder(jobId: string, workOrderId: string): Job;
export declare function computeNextAction(job: Job): NextAction;
export declare function getNextAction(jobId: string): NextAction;
/** 模板契约/模式发生变化后，让同模板尚未交付的 Job 的 G3–G5 证据失效并重置修复轮次。 */
export declare function invalidateJobsForTemplate(templateId: string, reason: string): number;
