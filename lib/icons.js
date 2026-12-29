/**
 * ppts_icons —— 内置扁平 SVG 图标库（Lucide 子集，ISC，固定 lucide-static@0.468.0）。
 *
 * 资产（随插件离线提供，不联网）：
 * - assets/icons/registry.json：{ version, categories[], icons: [{ name, category, tags[], license }] }
 * - assets/icons/svg/<name>.svg：统一为 24×24、stroke=currentColor、stroke-width=2、去 width/height 的
 *   单行 SVG（以 <svg 开头，无外链/脚本）。
 * - assets/icons/LICENSE、NOTICE.md：ISC + Feather 派生部分 MIT 声明与筛选范围。
 *
 * 检索：name + Lucide tags + 补充英文关键词（icons-aliases.ICON_EXTRA_TAGS）+ 中文概念别名
 * （icons-aliases.ZH_CONCEPTS，反向派生每个图标的 zh[]）+ 类目。
 * 返回值是纯数据（含 svg 字符串），可直接内联到 HTML 或交给 PPTX 脚本。
 * 所有函数确定性（同 query/limit 同输出），不读时间、不联网。
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { packageRoot } from './paths.js';
import { ICON_EXTRA_TAGS, ZH_CONCEPTS } from './icons-aliases.js';
/** 固定版本号（与 assets/icons/NOTICE.md 一致）。 */
export const ICONS_VERSION = '0.468.0';
export const ICON_ASSETS_DIR = resolve(packageRoot, 'assets', 'icons');
export const DEFAULT_ICON_LIMIT = 8;
export const MAX_ICON_LIMIT = 20;
const REGISTRY_FILE = resolve(ICON_ASSETS_DIR, 'registry.json');
const SVG_DIR = resolve(ICON_ASSETS_DIR, 'svg');
const ICON_NAME_RE = /^[a-z0-9][a-z0-9-]*$/;
const CATEGORY_LABELS = {
    business: ['商务'],
    data: ['数据'],
    tech: ['技术', '科技'],
    people: ['人员', '用户'],
    arrows: ['箭头'],
    status: ['状态'],
    media: ['媒体'],
    documents: ['文档'],
    layout: ['版式', '布局'],
    communication: ['沟通'],
    security: ['安全'],
    time: ['时间'],
};
let libraryCache = null;
const svgCache = new Map();
function uniqueStrings(values) {
    const out = [];
    for (const v of values) {
        if (typeof v !== 'string')
            continue;
        const t = v.trim();
        if (t !== '' && !out.includes(t))
            out.push(t);
    }
    return out;
}
function buildConceptTable() {
    return Object.keys(ZH_CONCEPTS).map((concept) => ({ concept, names: ZH_CONCEPTS[concept] ?? [] }));
}
/** 加载 registry（失败不抛错：返回空库 + ok:false code:'missing-dependency'）。 */
export function loadIconLibrary() {
    if (libraryCache !== null)
        return libraryCache;
    try {
        if (!existsSync(REGISTRY_FILE))
            throw new Error('缺少 assets/icons/registry.json（请确认插件包包含 assets/ 目录）');
        const parsed = JSON.parse(readFileSync(REGISTRY_FILE, 'utf8'));
        const rawEntries = Array.isArray(parsed.icons) ? parsed.icons : [];
        if (rawEntries.length === 0)
            throw new Error('assets/icons/registry.json 中没有图标条目');
        const entries = [];
        for (const e of rawEntries) {
            if (typeof e.name !== 'string' || !ICON_NAME_RE.test(e.name))
                continue;
            const baseTags = Array.isArray(e.tags) ? e.tags.filter((t) => typeof t === 'string').map((t) => t.toLowerCase()) : [];
            const extraTags = (ICON_EXTRA_TAGS[e.name] ?? []).map((t) => t.toLowerCase());
            entries.push({
                name: e.name,
                category: typeof e.category === 'string' ? e.category : 'other',
                tags: uniqueStrings([...baseTags, ...extraTags]),
                license: typeof e.license === 'string' ? e.license : 'ISC',
            });
        }
        const names = new Set(entries.map((e) => e.name));
        const zhByName = new Map();
        for (const { concept, names: mapped } of buildConceptTable()) {
            for (const name of mapped) {
                if (!names.has(name))
                    continue;
                const arr = zhByName.get(name) ?? [];
                if (!arr.includes(concept))
                    arr.push(concept);
                zhByName.set(name, arr);
            }
        }
        const icons = entries.map((e) => ({ ...e, zh: zhByName.get(e.name) ?? [] }));
        libraryCache = {
            ok: true,
            message: '内置图标库已加载（' + icons.length + ' 个，Lucide ' + ICONS_VERSION + '，离线）',
            icons,
            byName: new Map(icons.map((icon) => [icon.name, icon])),
        };
    }
    catch (err) {
        libraryCache = {
            ok: false,
            code: 'missing-dependency',
            message: '内置图标库不可用：' + (err instanceof Error ? err.message : String(err)),
            icons: [],
            byName: new Map(),
        };
    }
    return libraryCache;
}
/** 按 name 读 SVG（只认 registry 中的名字，不拼用户路径，防穿越）；找不到返回 null。 */
export function readIconSvg(name) {
    if (!ICON_NAME_RE.test(name))
        return null;
    const lib = loadIconLibrary();
    if (!lib.ok || !lib.byName.has(name))
        return null;
    const cached = svgCache.get(name);
    if (cached !== undefined)
        return cached;
    try {
        const svg = readFileSync(resolve(SVG_DIR, name + '.svg'), 'utf8').trim();
        if (!svg.startsWith('<svg') || !svg.endsWith('</svg>'))
            return null;
        svgCache.set(name, svg);
        return svg;
    }
    catch {
        return null;
    }
}
export function clampIconLimit(value) {
    if (typeof value !== 'number' || !Number.isFinite(value))
        return DEFAULT_ICON_LIMIT;
    return Math.max(1, Math.min(MAX_ICON_LIMIT, Math.floor(value)));
}
function tokenizeQuery(query) {
    return query
        .toLowerCase()
        .trim()
        .split(/[\s,，、;；|]+/)
        .filter((t) => t !== '')
        .slice(0, 8);
}
function categoryMatches(category, token) {
    if (category === token)
        return 32;
    const labels = CATEGORY_LABELS[category] ?? [];
    if (labels.some((label) => label === token))
        return 32;
    if (labels.some((label) => label.includes(token) || token.includes(label)))
        return 16;
    return 0;
}
function scoreIcon(icon, tokens, concepts) {
    let total = 0;
    for (const token of tokens) {
        let best = 0;
        if (icon.name === token)
            best = Math.max(best, 140);
        else if (icon.name.startsWith(token))
            best = Math.max(best, 84);
        else if (icon.name.includes(token))
            best = Math.max(best, 56);
        else if (token.length >= 3 && token.includes(icon.name))
            best = Math.max(best, 24);
        for (const zh of icon.zh) {
            if (zh === token)
                best = Math.max(best, 110);
            else if (zh.includes(token) || (zh.length >= 2 && token.includes(zh)))
                best = Math.max(best, 52);
        }
        for (const tag of icon.tags) {
            if (tag === token)
                best = Math.max(best, 46);
            else if (tag.includes(token))
                best = Math.max(best, 22);
            else if (tag.length >= 3 && token.includes(tag))
                best = Math.max(best, 12);
        }
        best = Math.max(best, categoryMatches(icon.category, token));
        for (const { concept, names } of concepts) {
            const pos = names.indexOf(icon.name);
            if (pos < 0)
                continue;
            if (concept === token)
                best = Math.max(best, 126 + Math.max(0, 12 - pos * 4));
            else if (concept.includes(token) || (token.length >= 2 && token.includes(concept))) {
                best = Math.max(best, 62 + Math.max(0, 8 - pos * 2));
            }
        }
        total += best;
    }
    return total;
}
/** 检索图标：query 中英文均可（多词空格分隔 OR 打分，按得分降序、name 升序稳定排序）。 */
export function searchIcons(query, limit) {
    const lib = loadIconLibrary();
    if (!lib.ok) {
        return { ok: false, code: 'missing-dependency', message: lib.message, icons: [], total: 0 };
    }
    if (typeof query !== 'string' || query.trim() === '') {
        return {
            ok: false,
            code: 'bad-args',
            message: 'query 不能为空：可传中文概念（增长/用户/安全/时间/文档…）或英文（growth/server/shield/chart…）',
            icons: [],
            total: 0,
        };
    }
    const tokens = tokenizeQuery(query);
    const concepts = buildConceptTable();
    const scored = lib.icons
        .map((icon) => ({ icon, score: scoreIcon(icon, tokens, concepts) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score || a.icon.name.localeCompare(b.icon.name));
    const max = clampIconLimit(limit);
    const icons = [];
    for (const hit of scored.slice(0, max)) {
        const svg = readIconSvg(hit.icon.name);
        if (svg === null)
            continue;
        icons.push({
            name: hit.icon.name,
            zh: hit.icon.zh.slice(),
            tags: hit.icon.tags.slice(0, 12),
            svg,
        });
    }
    if (icons.length === 0) {
        const missingSvg = scored.length > 0;
        return {
            ok: false,
            code: 'missing-dependency',
            message: missingSvg
                ? '图标注册表命中但 SVG 文件缺失：请确认插件包包含 assets/icons/svg/'
                : '未找到匹配「' + query.trim() + '」的图标；可改用更通用的词（增长/用户/安全/时间/文档/图表/server）',
            icons: [],
            total: scored.length,
        };
    }
    const truncated = scored.length > icons.length;
    return {
        ok: true,
        message: '命中 ' + scored.length + ' 个图标，返回 ' + icons.length + ' 个' + (truncated ? '（已截断，可用更精确的 query 或调大 limit，上限 ' + MAX_ICON_LIMIT + '）' : ''),
        icons,
        total: scored.length,
    };
}
/** 图标库概览（版本/总数/分类统计），供自检与文档引用。 */
export function summarizeIconLibrary() {
    const lib = loadIconLibrary();
    if (!lib.ok) {
        return { ok: false, code: 'missing-dependency', message: lib.message, version: ICONS_VERSION, count: 0, categories: [] };
    }
    const counts = new Map();
    for (const icon of lib.icons)
        counts.set(icon.category, (counts.get(icon.category) ?? 0) + 1);
    const categories = [...counts.keys()].sort().map((id) => ({
        id,
        labels: CATEGORY_LABELS[id] ?? [id],
        count: counts.get(id) ?? 0,
    }));
    return {
        ok: true,
        message: lib.message,
        version: ICONS_VERSION,
        count: lib.icons.length,
        categories,
    };
}
/** 全部图标 name（排序后）。 */
export function iconNames() {
    return loadIconLibrary().icons.map((icon) => icon.name).slice().sort();
}
