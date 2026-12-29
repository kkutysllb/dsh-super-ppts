/** 固定版本号（与 assets/icons/NOTICE.md 一致）。 */
export declare const ICONS_VERSION = "0.468.0";
export declare const ICON_ASSETS_DIR: string;
export declare const DEFAULT_ICON_LIMIT = 8;
export declare const MAX_ICON_LIMIT = 20;
export interface IconRecord {
    name: string;
    category: string;
    tags: string[];
    zh: string[];
    license: string;
}
export interface IconLibrary {
    ok: boolean;
    code?: 'missing-dependency';
    message: string;
    icons: IconRecord[];
    byName: Map<string, IconRecord>;
}
export interface IconResult {
    name: string;
    zh: string[];
    tags: string[];
    svg: string;
}
export interface IconSearchResponse {
    ok: boolean;
    code?: 'bad-args' | 'missing-dependency';
    message: string;
    icons: IconResult[];
    total: number;
}
export interface IconCategorySummary {
    id: string;
    labels: string[];
    count: number;
}
export interface IconLibrarySummary {
    ok: boolean;
    code?: 'missing-dependency';
    message: string;
    version: string;
    count: number;
    categories: IconCategorySummary[];
}
/** 加载 registry（失败不抛错：返回空库 + ok:false code:'missing-dependency'）。 */
export declare function loadIconLibrary(): IconLibrary;
/** 按 name 读 SVG（只认 registry 中的名字，不拼用户路径，防穿越）；找不到返回 null。 */
export declare function readIconSvg(name: string): string | null;
export declare function clampIconLimit(value: unknown): number;
/** 检索图标：query 中英文均可（多词空格分隔 OR 打分，按得分降序、name 升序稳定排序）。 */
export declare function searchIcons(query: unknown, limit?: unknown): IconSearchResponse;
/** 图标库概览（版本/总数/分类统计），供自检与文档引用。 */
export declare function summarizeIconLibrary(): IconLibrarySummary;
/** 全部图标 name（排序后）。 */
export declare function iconNames(): string[];
