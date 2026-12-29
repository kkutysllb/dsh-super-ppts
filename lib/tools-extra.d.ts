/**
 * ppts_theme / ppts_icons 的 DSH 工具定义（纯本地、零依赖、可并发）。
 *
 * 注册方式与 src/tools.ts 相同：plain object（name/description/parameters/output/execute），
 * 由 index.ts 的 ctx.tools.register(...) 接入。output.schema 完整声明返回字段，
 * 返回值一律经 JSON 往返净化（无 undefined 值属性）。
 */
import { type DshToolDefinition } from './tool-utils.js';
import { type ThemeIndustry, type ThemeMood } from './theme.js';
export interface PptsThemeParams {
    brandColor?: string;
    industry?: ThemeIndustry;
    mood?: ThemeMood;
    dark?: boolean;
    name?: string;
    seed?: number;
}
export interface PptsIconsParams {
    query: string;
    limit?: number;
}
export declare const pptsThemeTool: DshToolDefinition;
export declare const pptsIconsTool: DshToolDefinition;
