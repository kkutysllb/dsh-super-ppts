/**
 * ppts_theme / ppts_icons 的 DSH 工具定义（纯本地、零依赖、可并发）。
 *
 * 注册方式与 src/tools.ts 相同：plain object（name/description/parameters/output/execute），
 * 由 index.ts 的 ctx.tools.register(...) 接入。output.schema 完整声明返回字段，
 * 返回值一律经 JSON 往返净化（无 undefined 值属性）。
 */
import { definePptsTool } from './tool-utils.js';
import { THEME_INDUSTRIES, THEME_MOODS, generateTheme, } from './theme.js';
import { searchIcons } from './icons.js';
const THEME_TOKENS_SCHEMA = {
    type: 'object',
    description: '主题 token：与 skills/ppts-pptx/assets/themes/*.tokens.json 同 schema（其顶层键子集），可直接喂 ppts_vi theme.tokens_to_context。',
    properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        description: { type: 'string' },
        scenario: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        accent: { type: 'string', description: '#RRGGBB' },
        dark_mode: { type: 'boolean' },
        palette: {
            type: 'object',
            properties: {
                primary: { type: 'string' },
                accent: { type: 'string' },
                accent_text: { type: 'string' },
                on_primary: { type: 'string' },
                bg: { type: 'string' },
                surface: { type: 'string' },
                ink: { type: 'string' },
                muted: { type: 'string' },
                border: { type: 'string' },
            },
            required: ['primary', 'accent', 'accent_text', 'on_primary', 'bg', 'surface', 'ink', 'muted', 'border'],
            additionalProperties: false,
        },
        semantic_roles: {
            type: 'object',
            properties: {
                'data-series-2': { type: 'string' },
                'data-series-3': { type: 'string' },
                'data-series-4': { type: 'string' },
                'data-series-5': { type: 'string' },
                'data-series-6': { type: 'string' },
                success: { type: 'string' },
                warning: { type: 'string' },
                danger: { type: 'string' },
            },
            required: ['data-series-2', 'data-series-3', 'data-series-4', 'data-series-5', 'data-series-6', 'success', 'warning', 'danger'],
            additionalProperties: false,
        },
        typography: {
            type: 'object',
            properties: { platform_font: { type: 'boolean' } },
            required: ['platform_font'],
            additionalProperties: false,
        },
        type_scale: {
            type: 'object',
            properties: {
                display: { type: 'number' },
                title: { type: 'number' },
                subtitle: { type: 'number' },
                heading: { type: 'number' },
                body: { type: 'number' },
                caption: { type: 'number' },
                micro: { type: 'number' },
            },
            required: ['display', 'title', 'subtitle', 'heading', 'body', 'caption', 'micro'],
            additionalProperties: false,
        },
        decoration: {
            type: 'object',
            properties: {
                top_bar: { type: 'boolean' },
                cover_ghost: { type: 'boolean' },
                card_radius: { type: 'boolean' },
                panel_fill: { type: 'string' },
                card_outline: { type: 'boolean' },
            },
            required: ['top_bar', 'cover_ghost', 'card_radius', 'panel_fill', 'card_outline'],
            additionalProperties: false,
        },
    },
    required: ['id', 'name', 'description', 'scenario', 'tags', 'accent', 'dark_mode', 'palette', 'semantic_roles', 'typography', 'type_scale', 'decoration'],
};
export const pptsThemeTool = definePptsTool({
    name: 'ppts_theme',
    description: '由品牌主色（或行业/情绪）确定性生成主题 token（浅色/深色），并逐对做 WCAG 对比度校验与自动校正。' +
        '输入 brandColor(#RRGGBB) 或 industry+mood；返回 tokens（与 themes/*.tokens.json 同 schema，含 palette/semantic_roles/type_scale/decoration）、palette、contrast、notes、css 与 adjusted。' +
        '用于视觉方向锁定与 HTML/PPTX 共用配色：先定 token 再生成；正文≥4.5、大字/图形≥3 自动校正，主色≤4。',
    parameters: {
        type: 'object',
        properties: {
            brandColor: { type: 'string', description: '主品牌色 #RRGGBB（6 位十六进制；不支持简写/透明/渐变；给了则优先于行业默认色）' },
            industry: { type: 'string', enum: [...THEME_INDUSTRIES], description: '行业：未给 brandColor 时决定默认色相，否则只作主题元数据；缺省 商务' },
            mood: { type: 'string', enum: [...THEME_MOODS], description: '情绪基调：只调饱和度/亮度与背景着色，不改品牌色相；缺省 克制' },
            dark: { type: 'boolean', description: 'true=深色主题（近黑背景/近白文字）；缺省 false' },
            name: { type: 'string', description: '主题显示名（可选，最长 80 字）' },
            seed: { type: 'integer', description: '确定性种子（0–9999，缺省 0）：仅微调数据系列色相，便于复现与微调' },
        },
        required: [],
        additionalProperties: false,
    },
    output: {
        schema: {
            type: 'object',
            properties: {
                ok: { type: 'boolean' },
                code: { type: 'string', enum: ['bad-args', 'contrast-failed'], description: 'ok:false 时的失败码' },
                message: { type: 'string' },
                tokens: THEME_TOKENS_SCHEMA,
                palette: {
                    type: 'array',
                    description: '角色 → hex 的扁平列表（primary/accent/accent_text/on_primary/bg/surface/ink/muted/border/success/warning/danger/data-series-1..6）',
                    items: {
                        type: 'object',
                        properties: { role: { type: 'string' }, hex: { type: 'string' } },
                        required: ['role', 'hex'],
                        additionalProperties: false,
                    },
                },
                contrast: {
                    type: 'array',
                    description: 'WCAG 对比度报告；正文对阈值 4.5，大字/图形对阈值 3',
                    items: {
                        type: 'object',
                        properties: {
                            pair: { type: 'string' },
                            fg: { type: 'string' },
                            bg: { type: 'string' },
                            ratio: { type: 'number' },
                            min: { type: 'number' },
                            pass: { type: 'boolean' },
                        },
                        required: ['pair', 'fg', 'bg', 'ratio', 'min', 'pass'],
                        additionalProperties: false,
                    },
                },
                notes: { type: 'array', items: { type: 'string' }, description: '使用说明、自动校正记录与色板来源 TODO' },
                adjusted: { type: 'boolean', description: '是否对派生色做了明度微调以满足对比度' },
                css: { type: 'string', description: ':root{--ppts-color-*:...} CSS 变量，可直接内联 HTML' },
            },
            required: ['ok', 'message', 'notes'],
        },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    timeoutMs: 30_000,
    execute: async (args) => {
        const result = generateTheme(args ?? {});
        return result;
    },
    isConcurrencySafe: () => true,
});
export const pptsIconsTool = definePptsTool({
    name: 'ppts_icons',
    description: '检索插件内置的扁平 SVG 图标库（Lucide 0.468.0 子集，231 个；24×24、stroke=currentColor、stroke-width=2、离线；ISC/Feather MIT）。' +
        '按名称、关键词与中文别名检索：query 中英文均可（增长/用户/安全/服务器/时间/文档，growth/server/shield/chart…）；limit 默认 8、上限 20（超界夹紧）。' +
        '返回 {icons:[{name, zh[], tags[], svg}], total}；svg 是完整 <svg> 字符串，可直接内联 HTML 或交给 PPTX 生成脚本。图标为线性图标，不等同于品牌插画。',
    parameters: {
        type: 'object',
        properties: {
            query: { type: 'string', description: '检索词：中文概念（增长/下降/用户/收入/服务器/安全/时间/文档…）或英文（growth/server/shield/chart…）；多词空格分隔' },
            limit: { type: 'integer', description: '返回条数 1–20，缺省 8；超界夹紧' },
        },
        required: ['query'],
        additionalProperties: false,
    },
    output: {
        schema: {
            type: 'object',
            properties: {
                ok: { type: 'boolean' },
                code: { type: 'string', enum: ['bad-args', 'missing-dependency'], description: 'ok:false 时的失败码' },
                message: { type: 'string' },
                icons: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            name: { type: 'string', description: 'Lucide kebab-case 名称' },
                            zh: { type: 'array', items: { type: 'string' }, description: '中文别名（由 ZH_CONCEPTS 反演）' },
                            tags: { type: 'array', items: { type: 'string' }, description: '英文关键词' },
                            svg: { type: 'string', description: '完整 SVG 源码（24×24，stroke=currentColor，可内联）' },
                        },
                        required: ['name', 'zh', 'tags', 'svg'],
                        additionalProperties: false,
                    },
                },
                total: { type: 'number', description: '命中的图标总数（截断前）' },
            },
            required: ['ok', 'message', 'icons', 'total'],
        },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    timeoutMs: 30_000,
    execute: async (args) => {
        const result = searchIcons(args?.query, args?.limit);
        return result;
    },
    isConcurrencySafe: () => true,
});
