/**
 * ppts_icons 的中文别名与补充关键词。
 *
 * ZH_CONCEPTS：常用概念（中文）→ 图标 name 列表。它是 ppts_icons 中文检索的唯一真源，
 * 同时反向派生每个图标的 zh[]（返回给 agent）。覆盖增长/下降/用户/收入/服务器/安全/时间/文档
 * 等常用概念（≥120 个）。
 *
 * ICON_EXTRA_TAGS：在 Lucide 自带 tags 之外补充的英文检索词（行业口语/指标名），
 * 只用于检索排序，不进 SVG。
 *
 * name 一律是 assets/icons/registry.json 里的 Lucide kebab-case 名称。
 */
export declare const ZH_CONCEPTS: Record<string, string[]>;
/** Lucide 自带 tags 之外的补充英文检索词（只用于排序，不写入 SVG）。 */
export declare const ICON_EXTRA_TAGS: Record<string, string[]>;
