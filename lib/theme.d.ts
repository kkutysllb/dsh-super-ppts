/**
 * ppts_theme —— 由品牌色 / 行业 / 情绪确定性地生成主题 token。
 *
 * 生成结果与 skills/ppts-pptx/assets/themes/*.tokens.json 同 schema（只含其已有顶层键的子集：
 * id/name/description/scenario/tags/accent/dark_mode/palette/semantic_roles/typography/
 * type_scale/decoration），可直接交给 ppts_vi.theme.tokens_to_context 使用。
 *
 * 颜色与对比度算法对齐 skills/ppts-pptx/ppts_vi/theme.py（WCAG 相对亮度、对比度）
 * 与 variants.py（mix 向黑白逐级微调、ensure_contrast、pick_on_primary）。
 *
 * 确定性：同一组入参（含 seed）永远得到同一份输出；不读时间、不读随机数。
 * 纯函数、零依赖（只用本文件内的色彩数学）。
 *
 * 行业主色取自 plans/2026-12-29-v2.3.3-upgrade/02-research-design.md §4.3（已按 WCAG 2.2 验算对比度）
 * （§4 行业色板 / 附录 A 尚未落盘），所以行业默认色板暂按 11-audit-tools.md §4.6 的方向色
 * （INDUSTRY_HUE）生成；待 02-research-design.md 的 8 套行业色板补齐后，把
 * INDUSTRY_SPECS 的 hue/sat 换成验算过的色值即可（接口不变）。
 */
export declare const THEME_INDUSTRIES: readonly ["商务", "金融", "科技", "教育", "政务", "医疗", "制造", "消费", "能源", "学术", "营销", "法律"];
export type ThemeIndustry = (typeof THEME_INDUSTRIES)[number];
export declare const THEME_MOODS: readonly ["克制", "活力", "科技", "温暖", "庄重"];
export type ThemeMood = (typeof THEME_MOODS)[number];
export interface ThemeParams {
    /** 主品牌色 #RRGGBB；给出时优先于行业默认色。 */
    brandColor?: string;
    /** 行业；未给 brandColor 时决定默认色相，也给主题元数据。 */
    industry?: ThemeIndustry;
    /** 情绪基调：只调饱和度/亮度与背景着色，不改品牌色相。 */
    mood?: ThemeMood;
    /** true=深色主题（近黑背景/近白文字）。缺省 false。 */
    dark?: boolean;
    /** 主题显示名（可选）。 */
    name?: string;
    /** 确定性种子（整数，0–9999）：只微调数据系列色相，保证同输入同输出。缺省 0。 */
    seed?: number;
}
export interface ThemePaletteEntry {
    role: string;
    hex: string;
}
export interface ThemeContrastCheck {
    pair: string;
    fg: string;
    bg: string;
    ratio: number;
    min: number;
    pass: boolean;
}
export interface ThemeTokens {
    id: string;
    name: string;
    description: string;
    scenario: string;
    tags: string[];
    accent: string;
    dark_mode: boolean;
    palette: {
        primary: string;
        accent: string;
        accent_text: string;
        on_primary: string;
        bg: string;
        surface: string;
        ink: string;
        muted: string;
        border: string;
    };
    semantic_roles: {
        'data-series-2': string;
        'data-series-3': string;
        'data-series-4': string;
        'data-series-5': string;
        'data-series-6': string;
        success: string;
        warning: string;
        danger: string;
    };
    typography: {
        platform_font: boolean;
    };
    type_scale: {
        display: number;
        title: number;
        subtitle: number;
        heading: number;
        body: number;
        caption: number;
        micro: number;
    };
    decoration: {
        top_bar: boolean;
        cover_ghost: boolean;
        card_radius: boolean;
        panel_fill: string;
        card_outline: boolean;
    };
}
export interface ThemeSuccess {
    ok: true;
    message: string;
    tokens: ThemeTokens;
    palette: ThemePaletteEntry[];
    contrast: ThemeContrastCheck[];
    notes: string[];
    adjusted: boolean;
    css: string;
}
export interface ThemeFailure {
    ok: false;
    code: 'bad-args' | 'contrast-failed';
    message: string;
    notes: string[];
}
export type ThemeResult = ThemeSuccess | ThemeFailure;
/** #RRGGBB → 规范化大写；非法返回 null（不支持 #RGB 简写/透明/渐变）。 */
export declare function normalizeHex(input: string): string | null;
/** 相对亮度（WCAG 2.x：sRGB 线性化后 0.2126R + 0.7152G + 0.0722B）。 */
export declare function relativeLuminance(hex: string): number;
/** WCAG 对比度（1–21）。 */
export declare function contrastRatio(a: string, b: string): number;
export type ThemeArgsCheck = {
    ok: true;
    params: {
        brandColor: string | null;
        industry: ThemeIndustry;
        mood: ThemeMood;
        dark: boolean;
        name: string;
        seed: number;
    };
} | {
    ok: false;
    code: 'bad-args';
    message: string;
};
export declare function checkThemeArgs(raw: ThemeParams | Record<string, unknown> | null | undefined): ThemeArgsCheck;
/** 生成主题；输入非法返回 ok:false code:'bad-args'（不抛错）。 */
export declare function generateTheme(raw?: ThemeParams | Record<string, unknown> | null): ThemeResult;
