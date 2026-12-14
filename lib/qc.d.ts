import { type PythonCommand } from './python.js';
import type { TemplateContract } from './contracts.js';
export declare const VALIDATE_SCRIPT: string;
export declare const TYPOGRAPHY_SCRIPT: string;
export declare const CONFORMANCE_SCRIPT: string;
export type QcCheckStatus = 'PASS' | 'FAIL' | 'UNVERIFIED' | 'WARN' | 'ERROR';
export interface QcCheck {
    id: string;
    status: QcCheckStatus;
    reportPath: string;
    detail?: string;
}
export interface QcResult {
    ok: boolean;
    checks: QcCheck[];
    blockers: unknown[];
    reports: string[];
    error?: string;
    /** 结构报告解析出的幻灯片页数（供 G4 PNG 数量核对）。 */
    slideCount?: number;
}
/** 内置模板/无模板的通用排版门：只卡明显不可读的极小字号，不做字体白名单。 */
export declare const GENERIC_MIN_SIZE_PT = 8;
export interface QcRunDeps {
    python?: PythonCommand;
    runCheck?: (python: PythonCommand, script: string, args: string[], timeoutMs: number) => Promise<{
        ok: boolean;
        stdout: string;
        stderr: string;
    }>;
}
/**
 * 对一个 PPTX 跑三道机器门。qcDir 由调用方给出（task 或 job 的证据目录）。
 * 任何脚本失败/报告不可读 → ERROR，不静默 PASS。
 */
export declare function runPptxQc(input: {
    deckPath: string;
    /** 用户模板契约；builtin/无模板/自由设计传 null → 只跑结构 + 通用排版门。 */
    contract?: TemplateContract | null;
    qcDir: string;
    deps?: QcRunDeps;
    genericMinSizePt?: number;
}): Promise<QcResult>;
