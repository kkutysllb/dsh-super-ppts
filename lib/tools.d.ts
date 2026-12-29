import { packageRoot } from './paths.js';
import { type PptsPrefs, type TemplateRecord } from './templates.js';
import { type BuiltinTemplate } from './builtin-templates.js';
import { type UserPackSummary } from './userpacks.js';
import { type QcRunDeps } from './qc.js';
import { type TemplateContract } from './contracts.js';
import { type TaskRecord, type OutlinePage, type TaskHistoryInsights, type TaskStatus } from './tasks.js';
import { renderPptxDeck } from './render.js';
import { type ErrorCode } from './tool-utils.js';
export { packageRoot };
export type { DshToolDefinition } from './tool-utils.js';
export { findPython } from './python.js';
export interface PptsCheckResult {
    ok: boolean;
    code?: ErrorCode;
    message: string;
    report?: string;
}
/** 环境自检：委托 compiler/build_pptx.py --check 输出统一报告。 */
export declare function runCheck(): Promise<PptsCheckResult>;
export interface PptsRenderParams {
    /** 待验收的 PPTX 绝对路径或相对当前工作目录的路径。 */
    pptxPath: string;
    /** PNG 输出目录，缺省为 PPTX 同目录下 ./render_review/。 */
    outDir?: string;
}
export interface PptsRenderResult {
    ok: boolean;
    code?: ErrorCode;
    message: string;
    outDir?: string;
    pdfPath?: string;
    pngPaths?: string[];
    pageCount?: number;
    output?: string;
}
export interface PptsRenderDeps {
    /** 注入渲染器（测试用）；缺省 render.ts 的 renderPptxDeck。 */
    renderDeck?: typeof renderPptxDeck;
}
/** 渲染验收：PPTX → PDF → PNG，供视觉复核与返工。 */
export declare function runRender(params: PptsRenderParams, deps?: PptsRenderDeps): Promise<PptsRenderResult>;
export interface PptsTemplatesParams {
    /** list=全部模板+偏好（默认）；detail=单条模板全量；history=生成画像；recommend=按场景/行业/受众/基调推荐候选。 */
    action?: 'list' | 'detail' | 'history' | 'recommend';
    /** action=detail 时必填：模板 id 或名称（名称精确匹配，不区分大小写）。 */
    id?: string;
    /** recommend：使用场景（如 季度汇报/融资路演/教学培训/技术分享/产品发布）。 */
    scenario?: string;
    /** recommend：行业或领域（如 医疗/政务/制造/教育/电商/金融/能源）。 */
    industry?: string;
    /** recommend：受众（如 高管/客户/学生/投资人/同行工程师）。 */
    audience?: string;
    /** recommend：风格基调（如 克制/活力/庄重/极简/深色）。 */
    tone?: string;
    /** recommend：偏好深色（true）或浅色（false）主题。 */
    dark?: boolean;
    /** recommend：返回条数（1–5，缺省 3；超界夹紧）。 */
    limit?: number;
}
interface TemplateToolEntry {
    id: string;
    source: 'user';
    name: string;
    description: string;
    /** .pptx 绝对路径（模板化生成直接用作基底）。 */
    path: string;
    sizeMb: number;
    uploadedAt: string;
    isDefault: boolean;
    /** 该模板自身描述拆出的硬性约束（全局风格备注约束不重复放进每个条目，见 globalConstraints）。 */
    constraints: string[];
    /** 模板排版契约状态；none = 尚未解析。 */
    contract: {
        status: TemplateContract['status'] | 'none';
        path?: string;
        hash?: string;
    };
}
export interface TemplateRecommendation {
    id: string;
    name: string;
    source: 'builtin' | 'user' | 'user-pack';
    scenario?: string;
    tags: string[];
    accent?: string;
    darkMode: boolean;
    ratio?: string;
    score: number;
    reasons: string[];
    path?: string;
    thumb?: string;
    layoutCount?: number;
    isDefault?: boolean;
}
/** 按 id 或名称查用户模板（大小写不敏感；供 detail / ppts_contract 共用）。 */
export declare function findUserTemplate(key: string): TemplateRecord | null;
/**
 * 内置模板的列表精简投影（选型必需字段）：去 thumbSvg、去 pack 细节（layouts/
 * frameworkSlots 等留给 detail），保留 id/name/description/scenario/tags/ratio/
 * accent/darkMode/variantOf/source/path/layoutCount 等。
 */
export declare function leanBuiltinEntry(template: BuiltinTemplate): Record<string, unknown>;
/**
 * 内置模板的工具面全量投影（detail 用）：元数据 + pack（layouts（含 thumb 路由）/
 * framework 槽位 schema / samples / narratives / engineMin）。path 指向包内 base.pptx。
 */
export declare function builtinToolEntry(template: BuiltinTemplate): Record<string, unknown>;
export interface PptsTemplatesResult {
    ok: boolean;
    code?: ErrorCode;
    message: string;
    count?: number;
    defaultTemplate?: TemplateToolEntry;
    prefs?: PptsPrefs;
    globalConstraints?: string[];
    templates?: TemplateToolEntry[];
    builtinTemplates?: Record<string, unknown>[];
    userPacks?: UserPackSummary[];
    template?: TemplateToolEntry | Record<string, unknown>;
    pack?: unknown;
    userPack?: UserPackSummary;
    path?: string;
    history?: TaskHistoryInsights;
    recommendations?: TemplateRecommendation[];
    gaps?: string[];
    hint?: string;
}
/** 模板库查询：list/detail/history/recommend。 */
export declare function runTemplates(params?: PptsTemplatesParams): PptsTemplatesResult;
export interface PptsContractParams {
    /** get=读取（无缓存时物化）；ensure=强制物化；status=只看状态。 */
    action?: 'get' | 'ensure' | 'status';
    /** 模板 id 或名称（精确，不区分大小写）。 */
    id: string;
}
export interface PptsTaskParams {
    action: 'stage' | 'outline' | 'artifact' | 'material' | 'needs-input' | 'fail' | 'done' | 'get';
    /** 任务 id（由工作台创建任务时写入 Brief 的「任务 ID」）。 */
    taskId: string;
    /** action=stage：阶段键（analyzing / planning / building / reviewing）。 */
    stageKey?: string;
    stageIndex?: number;
    stageTotal?: number;
    /** action=stage：阶段说明；action=material：读取失败原因（error 文案）。 */
    detail?: string;
    /** action=outline：页面结构（标题必填，其余可选）。 */
    pages?: OutlinePage[];
    /** action=artifact：产物类型与路径。 */
    artifactType?: 'pptx' | 'pdf' | 'html';
    artifactPath?: string;
    /** action=material：素材 id（Brief 内嵌素材清单中的 id）。 */
    materialId?: string;
    /** action=material：读取结果——ready=已读通，error=读失败（原因走 detail）。 */
    materialStatus?: 'ready' | 'error';
    /** action=needs-input：需要用户回答的具体问题。 */
    question?: string;
    /** action=fail：失败阶段与原因。 */
    reason?: string;
}
export interface PptsTaskResult {
    ok: boolean;
    code?: string;
    message: string;
    taskId?: string;
    status?: TaskStatus;
    outlineVersion?: number;
    confirmedOutlineVersion?: number;
    pageCount?: number;
    /** action=material：被更新的素材 id 与其新状态（回执，便于 Agent 核对）。 */
    materialId?: string;
    materialStatus?: 'ready' | 'error';
    /** done 门失败时的稳定错误码（contract-missing / no-artifact / invalid-artifact / qc-error / qc-blocked）或统一失败码。 */
    blockers?: unknown[];
    /** 本次门生成的报告路径。 */
    reports?: string[];
}
/** 任务状态桥：Agent 上报阶段/大纲/产物/补充/失败，或读取当前确认状态。 */
export declare function runTask(params: PptsTaskParams): PptsTaskResult;
export interface TemplateGateDeps extends QcRunDeps {
    findTemplate?: (id: string) => TemplateRecord | null;
    ensureContract?: (record: TemplateRecord) => Promise<TemplateContract>;
    /** 证据目录；缺省 <taskDir>/qc。 */
    qcDir?: string;
}
export type TemplateGateResult = {
    ok: true;
    skipped: boolean;
    reports: string[];
} | {
    ok: false;
    code: 'contract-missing' | 'no-artifact' | 'invalid-artifact' | 'qc-error' | 'qc-blocked';
    message: string;
    blockers: unknown[];
    reports: string[];
};
/**
 * 对模板任务跑结构 → 排版 → 模板一致性三道机器门。
 * 未使用用户模板 / builtin 模板 → skipped；其余状态一律显式失败，不静默放行。
 */
export declare function runTemplateGate(task: TaskRecord, deps?: TemplateGateDeps): Promise<TemplateGateResult>;
/** action=done 的工具层入口：先过门，再 completed。 */
export declare function runTaskDone(params: PptsTaskParams, deps?: TemplateGateDeps): Promise<PptsTaskResult>;
export interface PptsJobParams {
    action: 'get' | 'claim' | 'complete' | 'fail' | 'artifact' | 'plan';
    jobId: string;
    workOrderId?: string;
    /** plan：规划摘要；complete：交付摘要。 */
    summary?: string;
    reason?: string;
    kind?: 'pptx' | 'pdf' | 'html' | 'png' | 'report' | 'script';
    path?: string;
    /** plan：逐页规划 {title,purpose?,bullets[],pageType?}[]（模板包可带 page_role/layout/slots）。 */
    pages?: Record<string, unknown>[];
    /** plan：视觉方向。 */
    visualDirection?: string;
}
export declare const pptsCheckTool: import("./tool-utils.js").DshToolDefinition;
export declare const pptsRenderTool: import("./tool-utils.js").DshToolDefinition;
export declare const pptsTemplatesTool: import("./tool-utils.js").DshToolDefinition;
export declare const pptsContractTool: import("./tool-utils.js").DshToolDefinition;
export declare const pptsJobTool: import("./tool-utils.js").DshToolDefinition;
export declare const pptsTaskTool: import("./tool-utils.js").DshToolDefinition;
