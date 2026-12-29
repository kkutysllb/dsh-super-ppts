import { runPptxQc, type QcResult } from './qc.js';
import { type DshToolDefinition } from './tool-utils.js';
export declare const QC_TOOL_CODES: readonly ["bad-args", "not-found", "python-missing", "missing-dependency", "qc-blocked", "io-error"];
export interface PptsQcParams {
    /** 待检查的 .pptx 绝对路径（或相对当前工作目录）。 */
    pptxPath: string;
    /** 可选：模板契约 JSON 路径；给了就跑模板一致性门（并派生 typography spec）。 */
    contractPath?: string;
    /** 可选：template_spec.py 产出的 JSON 路径（直接喂给 check_typography --spec）。 */
    specPath?: string;
    /** 可选：排版最小字号阈值（pt，>0）。 */
    minSizePt?: number;
    /** 可选：字体白名单（单个或多个，逗号分隔）。 */
    font?: string;
    /** 可选：允许的最大配色数（正整数）。 */
    maxColors?: number;
}
export interface PptsQcCheck {
    id: string;
    status: string;
    blockers: unknown[];
    reportPath: string;
}
export interface PptsQcResult {
    ok: boolean;
    code?: string;
    message: string;
    checks: PptsQcCheck[];
    blockers?: unknown[];
    reports: string[];
    slideCount?: number;
}
export interface PptsQcDeps {
    /** 注入 runner（测试用）；缺省 qc.ts 的 runPptxQc。 */
    runQc?: (input: Parameters<typeof runPptxQc>[0]) => Promise<QcResult>;
}
/** 核心实现（deps 可注入；execute 用缺省 deps）。 */
export declare function runQcTool(params: PptsQcParams, deps?: PptsQcDeps): Promise<PptsQcResult>;
export declare const pptsQcTool: DshToolDefinition;
