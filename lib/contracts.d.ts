import { type TemplateRecord } from './templates.js';
export type ContractStatus = 'pending' | 'parsed' | 'missing' | 'ambiguous' | 'stale' | 'free';
export interface ContractLevel {
    level: string;
    role: string;
    font?: string;
    sizePt?: number;
    lineSpacing?: number;
    color?: string;
    bold?: boolean;
    enforced: boolean;
    source: 'file' | 'observed' | 'user';
}
export interface ContractConstraint {
    text: string;
    source: 'description' | 'style-notes';
}
export interface TemplateContract {
    schemaVersion: 1;
    templateId: string;
    sourceHash: string;
    parsedAt: string;
    status: ContractStatus;
    /** enforce=按规则严格校验；free=用户显式选择自由设计（只跑通用结构/排版门）。 */
    mode?: 'enforce' | 'free';
    levels: ContractLevel[];
    constraints: ContractConstraint[];
    observed: {
        fonts: string[];
        sizesPt: number[];
    };
    tolerances: {
        sizePt: number;
        colorDeltaE: number;
        lineSpacing: number;
    };
    enforcement: {
        declared: 'strict';
        observed: 'advisory';
        exemptRatioWarn: number;
    };
    error?: string;
}
export interface TemplateSpec {
    ok: boolean;
    levelRules: Array<{
        level?: string;
        font?: string;
        sizePt?: number;
        lineSpacing?: number;
        color?: string;
        source?: string;
    }>;
    observed?: {
        fonts?: Record<string, number>;
        sizesPt?: Record<string, number>;
        minSizePt?: number;
    };
    error?: string;
}
export interface EnsureContractDeps {
    runSpec?: (file: string) => Promise<TemplateSpec>;
}
export declare function normalizeFont(value: string | undefined): string | undefined;
export declare function normalizeColor(value: string | undefined): string | undefined;
/** 把「模板描述 + 风格备注」拆成逐条硬性约束（tools.ts 与契约共用唯一实现）。 */
export declare function constraintsFrom(description?: string, styleNotes?: string): ContractConstraint[];
export declare function contractFile(templateId: string): string;
/** 契约内容指纹（不含 parsedAt）：模板规则/模式变化时用于让旧门证据失效。 */
export declare function contractContentHash(contract: TemplateContract): string;
export declare function readContract(templateId: string): TemplateContract | null;
export declare function normalizeSpec(input: {
    templateId: string;
    sourceHash: string;
    spec: TemplateSpec;
    description?: string;
    styleNotes?: string;
}): TemplateContract;
export declare function ensureContract(record: TemplateRecord, deps?: EnsureContractDeps): Promise<TemplateContract>;
export interface UserContractInput {
    mode?: 'enforce' | 'free';
    levels?: unknown[];
}
/** 写入用户裁决后的契约（source=user 或 status=free）。写前校验模板文件存在。 */
export declare function writeUserContract(record: TemplateRecord, input: UserContractInput): TemplateContract;
