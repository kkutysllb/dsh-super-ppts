import { type BuiltinPack } from './builtin-templates.js';
import { type PythonCommand } from './python.js';
/** 用户模板包脚本（引擎解释器执行）。 */
export declare const USER_PACK_SCRIPT: string;
/** 用户包根目录（与 jobs/templates 同一存储根）。 */
export declare const USER_PACKS_ROOT: string;
/** 包 id 白名单（也是缩略图路由与目录拼路径的前提）。 */
export declare const USER_PACK_ID_RE: RegExp;
/** CLI 侧可预期失败（code 由 Python 透传；environment = 引擎解释器缺失）。 */
export declare class UserPackCliError extends Error {
    readonly code: 'bad-request' | 'not-found' | 'conflict' | 'environment' | 'internal';
    constructor(code: 'bad-request' | 'not-found' | 'conflict' | 'environment' | 'internal', message: string);
}
/** CLI review JSON（面板直接消费；宿主原样透传）。 */
export type UserPackReview = Record<string, unknown>;
/** 面板/工具共用的用户包摘要（meta.json 投影，不调 Python）。 */
export interface UserPackSummary {
    id: string;
    name: string;
    description: string;
    scenario: string;
    tags: string[];
    accent: string;
    darkMode: boolean;
    kind: string;
    copiedFrom: string | null;
    source: 'user';
    frameworkRoles: string[];
    layouts: string[];
    layoutCount: number;
    createdAt: string;
}
/** CLI 运行器注入面（测试不依赖真引擎）。 */
export interface UserPackCliDeps {
    findEngine?: () => Promise<PythonCommand | null>;
    runCli?: (python: PythonCommand, args: readonly string[]) => Promise<{
        ok: boolean;
        stdout: string;
        stderr: string;
    }>;
}
/** 按 id 定位用户包目录；id 非法或包不完整返回 null。 */
export declare function findUserPackDirectory(id: string): string | null;
/** 扫描用户包目录（meta.json+base.pptx+context.json 齐全才算包；坏 id/坏包跳过）。 */
export declare function listUserPacks(): UserPackSummary[];
/**
 * 用户包的 BuiltinPack 形状投影（ppts_templates detail / 面板预览共用）：
 * layouts 来自 meta.layouts，版式 JSON 先包内 layouts/ 再核心版式库；
 * 槽位 schema 复用 builtin-templates 的 context.json 解析。
 */
export declare function userPackPackInfo(id: string): BuiltinPack | null;
/** 缩略图路由解析：<id>/<name>.jpg → USER_PACKS_ROOT/<id>/thumbs/<name>.jpg；白名单不命中 null。 */
export declare function resolveUserPackThumbPath(rest: string): string | null;
/** 用引擎解释器跑 user_pack.py；末行 JSON 解析；ok:false 抛 UserPackCliError。 */
export declare function runUserPackCli(args: readonly string[], deps?: UserPackCliDeps): Promise<Record<string, unknown>>;
/** 内置包 → 用户包副本（CLI copy）；返回 review。 */
export declare function copyBuiltinToUserPack(builtinId: string, opts?: {
    name?: string;
}, deps?: UserPackCliDeps): Promise<UserPackReview>;
/** 上传模板 .pptx → 转换包（CLI convert）；返回 review。 */
export declare function convertTemplateToUserPack(templateId: string, opts?: {
    name?: string;
}, deps?: UserPackCliDeps): Promise<UserPackReview>;
/** 审校视图数据（CLI review）；缺包 not-found。 */
export declare function getUserPackReview(id: string, deps?: UserPackCliDeps): Promise<UserPackReview>;
/** 审校保存（CLI patch；patch JSON 经临时文件传给 CLI）；返回 review。 */
export declare function patchUserPack(id: string, patch: unknown, deps?: UserPackCliDeps): Promise<UserPackReview>;
/** 健康校验（CLI verify）；返回 verify。 */
export declare function verifyUserPack(id: string, deps?: UserPackCliDeps): Promise<Record<string, unknown>>;
/** 删除用户包：仅 USER_PACKS_ROOT 下白名单 id 目录；幂等（不存在不报错）。 */
export declare function deleteUserPack(id: string): void;
