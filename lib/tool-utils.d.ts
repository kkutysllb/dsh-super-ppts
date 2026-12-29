/**
 * ppts_* 工具公共层（零 npm 依赖）：
 * - sanitizeToolOutput：DSH 0.4 成功返回值契约的无损净化（JSON 往返、去 undefined；
 *   schema 声明为 object/array 的字段若为 null 则省略该键，避免 ToolOutputError）；
 * - assertOutputMatchesSchema / validateToolOutput：按 DSH 受支持子集（type/properties/
 *   required/additionalProperties/items/enum/const/oneOf/description）校验输出；
 * - fail：统一失败信封 { ok:false, code, message }；
 * - definePptsTool：raw definition 封装（host:'independent' + execute 返回前自动净化）。
 */
/** 统一失败码（各工具在 output.schema 的 code enum 中声明自己会出现的子集）。 */
export declare const ERROR_CODES: readonly ["bad-args", "not-found", "state-conflict", "missing-dependency", "python-missing", "qc-blocked", "io-error"];
export type ErrorCode = (typeof ERROR_CODES)[number];
/** 统一失败信封（ok:false 是正常返回的业务结果，不 throw）。 */
export interface ToolFailure {
    ok: false;
    code: string;
    message: string;
    [key: string]: unknown;
}
export declare function fail(code: string, message: string, extra?: Record<string, unknown>): ToolFailure;
/** dsh tools registry 接受的最小定义形态（见 @deepseek-ai/dsh-tools ToolDefinition）。 */
export interface DshToolDefinition {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
    output: {
        schema: Record<string, unknown>;
        render: (args: unknown, value: unknown) => Array<{
            type: string;
            text: string;
        }>;
    };
    timeoutMs?: number;
    /** DSH 0.4：本机 python/文件操作，不依赖调用目标主机。 */
    host?: 'bound' | 'explicit' | 'independent';
    /** DSH 0.4：仅只读 action 可声明并行安全（缺省 exclusive）。 */
    isConcurrencySafe?: (args: unknown) => boolean;
    execute: (args: any, exec?: {
        signal?: AbortSignal;
    }) => Promise<unknown>;
}
/** 工具输出的标准 JSON 呈现（content-block 数组）。 */
export declare function jsonRender(_args: unknown, value: unknown): Array<{
    type: string;
    text: string;
}>;
export declare function asRecord(value: unknown): Record<string, unknown>;
export declare function isNonEmptyString(value: unknown): value is string;
/**
 * 无损净化工具返回值（在 execute 返回前调用）：
 * 1) JSON 往返，丢弃 undefined 属性；
 * 2) 若给出 output.schema，把 schema 声明为 object/array 的字段上的 null 省略掉。
 */
export declare function sanitizeToolOutput(value: unknown, schema?: Record<string, unknown>): unknown;
/** 按 DSH 子集校验一个值；返回违规列表（空数组 = 通过）。 */
export declare function validateToolOutput(schema: unknown, value: unknown): string[];
/** 断言工具输出合规；不合规直接 throw（测试与调试用，运行时由 DSH 自身再校验）。 */
export declare function assertOutputMatchesSchema(schema: Record<string, unknown>, value: unknown): void;
/**
 * 定义 ppts_* 工具的封装：
 * - 统一声明 host:'independent'（本机 python/文件操作，不依赖调用目标主机）；
 * - execute 返回前用自身 output.schema 做无损净化，避免 undefined/null 触发 ToolOutputError。
 */
export declare function definePptsTool(spec: Omit<DshToolDefinition, 'host' | 'execute'> & {
    host?: DshToolDefinition['host'];
    execute: (args: any, exec?: {
        signal?: AbortSignal;
    }) => Promise<unknown>;
}): DshToolDefinition;
