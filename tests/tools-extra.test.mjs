/**
 * ppts_theme / ppts_icons 单测（不触碰存储根：只读包内 assets/themes 与 assets/icons）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const THEMES_DIR = join(ROOT, 'skills', 'ppts-pptx', 'assets', 'themes')
const ICONS_DIR = join(ROOT, 'assets', 'icons')
const SVG_DIR = join(ICONS_DIR, 'svg')

const {
  generateTheme,
  contrastRatio,
  relativeLuminance,
  normalizeHex,
  THEME_INDUSTRIES,
  THEME_MOODS,
  checkThemeArgs,
} = await import('../lib/theme.js')
const {
  loadIconLibrary,
  readIconSvg,
  searchIcons,
  summarizeIconLibrary,
  iconNames,
  clampIconLimit,
  ICONS_VERSION,
  DEFAULT_ICON_LIMIT,
  MAX_ICON_LIMIT,
} = await import('../lib/icons.js')
const { ZH_CONCEPTS, ICON_EXTRA_TAGS } = await import('../lib/icons-aliases.js')
const { pptsThemeTool, pptsIconsTool } = await import('../lib/tools-extra.js')

/* ────────────────────────── helpers ────────────────────────── */

function collectUndefined(value, path = 'result', out = []) {
  if (value === undefined) {
    out.push(path)
    return out
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => collectUndefined(item, path + '[' + i + ']', out))
    return out
  }
  if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) collectUndefined(v, path + '.' + k, out)
  }
  return out
}

function assertJsonClean(value, label) {
  assert.deepEqual(collectUndefined(value), [], label + ' 含 undefined 值属性')
  assert.deepEqual(JSON.parse(JSON.stringify(value)), value, label + ' 未能 JSON 往返无损')
}

function walkDir(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) walkDir(full, out)
    else out.push(full)
  }
  return out
}

function schemaViolations(node, path, out = []) {
  if (node === null || typeof node !== 'object' || Array.isArray(node)) return out
  if ('type' in node && Array.isArray(node.type)) out.push(path + '.type 是数组')
  if ('anyOf' in node) out.push(path + '.anyOf 不在子集')
  if ('oneOf' in node && 'type' in node) out.push(path + '.oneOf 与 type 并列')
  if ('enum' in node) {
    for (const v of node.enum) {
      if (v === null || typeof v === 'object' || Array.isArray(v)) out.push(path + '.enum 含非标量')
    }
  }
  for (const [k, child] of Object.entries(node.properties ?? {})) {
    schemaViolations(child, path + '.properties.' + k, out)
  }
  if (node.items !== undefined) schemaViolations(node.items, path + '.items', out)
  return out
}

const ALL_THEME_TOKENS = readdirSync(THEMES_DIR)
  .filter((f) => f.endsWith('.tokens.json'))
  .map((f) => JSON.parse(readFileSync(join(THEMES_DIR, f), 'utf8')))

const TOP_LEVEL_TOKEN_KEYS = new Set(ALL_THEME_TOKENS.flatMap((t) => Object.keys(t)))
const PALETTE_KEYS = new Set(ALL_THEME_TOKENS.flatMap((t) => Object.keys(t.palette ?? {})))
const SEMANTIC_KEYS = new Set(ALL_THEME_TOKENS.flatMap((t) => Object.keys(t.semantic_roles ?? {})))
const TYPE_SCALE_KEYS = new Set(ALL_THEME_TOKENS.flatMap((t) => Object.keys(t.type_scale ?? {})))
const DECORATION_KEYS = new Set(ALL_THEME_TOKENS.flatMap((t) => Object.keys(t.decoration ?? {})))

const TEXT_PAIRS = [
  'ink/bg', 'ink/surface',
  'muted/bg', 'muted/surface',
  'accent_text/bg', 'accent_text/surface',
  'on_primary/primary',
  'success/bg', 'warning/bg', 'danger/bg',
]
const LARGE_OR_GRAPHIC_PAIRS = [
  'primary/bg', 'primary/surface',
  'data-series-1/bg', 'data-series-2/bg', 'data-series-3/bg',
  'data-series-4/bg', 'data-series-5/bg', 'data-series-6/bg',
]

/* ────────────────────────── ppts_theme ────────────────────────── */

test('theme: 对比度公式与 WCAG 一致（黑白 21，对称）', () => {
  assert.equal(contrastRatio('#000000', '#FFFFFF').toFixed(2), '21.00')
  assert.equal(contrastRatio('#FFFFFF', '#FFFFFF').toFixed(2), '1.00')
  assert.equal(contrastRatio('#123456', '#FFFFFF'), contrastRatio('#FFFFFF', '#123456'))
  assert.ok(relativeLuminance('#FFFFFF') > 0.99 && relativeLuminance('#000000') < 0.001)
  assert.equal(normalizeHex('#abc123'), '#ABC123')
  assert.equal(normalizeHex('#abc'), null)
  assert.equal(normalizeHex('red'), null)
})

test('theme: 浅色主题生成成功且正文 ≥4.5、大字/图形 ≥3 全部达标', () => {
  const r = generateTheme({ industry: '科技', mood: '科技', name: '科技发布会' })
  assert.equal(r.ok, true, r.message)
  assert.ok(Array.isArray(r.contrast) && r.contrast.length >= 18)
  assert.ok(r.contrast.every((c) => c.pass === true && c.ratio >= c.min), '存在未达标对比度对')
  for (const pair of TEXT_PAIRS) {
    const c = r.contrast.find((x) => x.pair === pair)
    assert.ok(c, '缺少对比度对 ' + pair)
    assert.equal(c.min, 4.5, pair + ' 阈值应为 4.5')
    assert.ok(c.ratio >= 4.5, pair + ' 对比度不足 4.5：' + c.ratio)
  }
  for (const pair of LARGE_OR_GRAPHIC_PAIRS) {
    const c = r.contrast.find((x) => x.pair === pair)
    assert.ok(c, '缺少对比度对 ' + pair)
    assert.equal(c.min, 3, pair + ' 阈值应为 3')
    assert.ok(c.ratio >= 3, pair + ' 对比度不足 3：' + c.ratio)
  }
  // 每个 contrast 项的 ratio 与独立重算一致（误差 ≤0.01）
  for (const c of r.contrast) {
    assert.ok(Math.abs(contrastRatio(c.fg, c.bg) - c.ratio) <= 0.01, c.pair + ' ratio 与重算不一致')
  }
  assert.equal(r.tokens.name, '科技发布会')
  assert.equal(r.tokens.dark_mode, false)
  assert.ok(r.palette.length >= 18)
  assert.ok(r.palette.every((p) => typeof p.role === 'string' && /^#[0-9A-F]{6}$/.test(p.hex)))
  assert.ok(r.css.startsWith(':root{') && r.css.includes('--ppts-color-bg:'))
  assert.ok(r.css.includes('--ppts-chart-6:'))
  assert.ok(r.notes.some((n) => n.includes('4.5') || n.includes('4.5')))
  // 浅色近白底 + 近黑字
  assert.ok(relativeLuminance(r.tokens.palette.bg) > 0.85, '浅色 bg 应近白')
  assert.ok(relativeLuminance(r.tokens.palette.ink) < 0.04, '浅色 ink 应近黑')
  assertJsonClean(r, 'generateTheme(light)')
})

test('theme: 深色主题近黑 bg/surface + 近白 ink，对比度全达标', () => {
  const r = generateTheme({ industry: '金融', mood: '庄重', dark: true })
  assert.equal(r.ok, true, r.message)
  assert.equal(r.tokens.dark_mode, true)
  assert.ok(r.contrast.every((c) => c.pass), '深色主题存在未达标对比度对')
  const bgLum = relativeLuminance(r.tokens.palette.bg)
  const surfaceLum = relativeLuminance(r.tokens.palette.surface)
  const inkLum = relativeLuminance(r.tokens.palette.ink)
  assert.ok(bgLum < 0.02, '深色 bg 应近黑，实际亮度 ' + bgLum)
  assert.ok(surfaceLum < 0.03, '深色 surface 应近黑，实际亮度 ' + surfaceLum)
  assert.ok(inkLum > 0.75, '深色 ink 应近白，实际亮度 ' + inkLum)
  for (const pair of TEXT_PAIRS) {
    const c = r.contrast.find((x) => x.pair === pair)
    assert.ok(c && c.ratio >= 4.5, pair + ' 深色下不足 4.5')
  }
  assertJsonClean(r, 'generateTheme(dark)')
})

test('theme: 全部行业 × 情绪 × 浅/深组合均可生成且对比度达标', () => {
  let count = 0
  for (const industry of THEME_INDUSTRIES) {
    for (const mood of THEME_MOODS) {
      for (const dark of [false, true]) {
        const r = generateTheme({ industry, mood, dark })
        count += 1
        assert.equal(r.ok, true, industry + '/' + mood + '/' + dark + ' 生成失败：' + r.message)
        assert.ok(r.contrast.every((c) => c.pass), industry + '/' + mood + '/' + dark + ' 对比度未达标')
        assert.ok(r.tokens.tags.includes(industry) && r.tokens.tags.includes(mood))
        // 主色 ≤4：primary/accent 同色 + success/warning/danger
        const mains = new Set([
          r.tokens.palette.primary,
          r.tokens.palette.accent,
          r.tokens.semantic_roles.success,
          r.tokens.semantic_roles.warning,
          r.tokens.semantic_roles.danger,
        ])
        assert.ok(mains.size <= 4, '主色超过 4 个：' + [...mains].join(','))
        assert.equal(r.tokens.palette.accent, r.tokens.palette.primary)
        // 数据系列 6 色互不相同
        const series = [r.tokens.palette.primary, ...['data-series-2', 'data-series-3', 'data-series-4', 'data-series-5', 'data-series-6'].map((k) => r.tokens.semantic_roles[k])]
        assert.equal(new Set(series).size, 6, '数据系列色撞色：' + series.join(','))
      }
    }
  }
  assert.equal(count, THEME_INDUSTRIES.length * THEME_MOODS.length * 2, '行业/情绪枚举数量异常')
  assert.ok(THEME_INDUSTRIES.length >= 12)
  assert.ok(THEME_MOODS.length >= 5)
})

test('theme: brandColor 非法/死区/极值都会自动校正或返回 bad-args', () => {
  // 死区色（白字、深字都不到 4.5 的典型）与极亮色都自动校正到达标
  for (const brandColor of ['#EE226D', '#FFD700', '#FFFFFF', '#000000', '#00FF00', '#3B82F6', '#808080']) {
    for (const dark of [false, true]) {
      const r = generateTheme({ brandColor, dark })
      assert.equal(r.ok, true, brandColor + '/' + dark + ' 应自动校正成功：' + r.message)
      assert.ok(r.contrast.every((c) => c.pass), brandColor + '/' + dark + ' 校正后仍有未达标')
      assert.ok(r.contrast.find((c) => c.pair === 'on_primary/primary').ratio >= 4.5)
      assert.ok(r.contrast.find((c) => c.pair === 'primary/bg').ratio >= 3)
    }
  }
  const adjusted = generateTheme({ brandColor: '#FFD700' })
  assert.equal(adjusted.adjusted, true)
  assert.ok(adjusted.notes.some((n) => n.includes('自动校正')))
  assert.ok(adjusted.notes.some((n) => n.includes('TODO') || n.includes('色板')))
  // 非法入参返回 ok:false + code，不抛错，不带 undefined 字段
  for (const bad of [{ brandColor: '#FFF' }, { brandColor: 'blue' }, { industry: '不存在' }, { mood: '温柔' }, { dark: 'yes' }, { seed: 1.5 }]) {
    const r = generateTheme(bad)
    assert.equal(r.ok, false)
    assert.equal(r.code, 'bad-args')
    assert.ok(typeof r.message === 'string' && r.message.length > 0)
    assert.equal('tokens' in r, false)
    assertJsonClean(r, 'generateTheme(bad)')
  }
  assert.equal(checkThemeArgs({ brandColor: '#abcdef' }).ok, true)
  assert.equal(checkThemeArgs({ brandColor: '#abcdef' }).params.brandColor, '#ABCDEF')
})

test('theme: 确定性——同输入同输出（含 seed），seed 只影响数据系列', () => {
  const args = { brandColor: '#1D4ED8', industry: '金融', mood: '庄重', dark: false, name: '年报', seed: 7 }
  const a = generateTheme(args)
  const b = generateTheme({ ...args })
  assert.deepEqual(a, b)
  assert.equal(JSON.stringify(a), JSON.stringify(b), '同输入输出字节应一致')
  const c = generateTheme({ ...args, seed: 8 })
  assert.equal(c.ok, true)
  assert.notDeepEqual(a.contrast, c.contrast, '不同 seed 应改变数据系列色（或至少 contrast 报告）')
  assert.equal(a.tokens.palette.primary, c.tokens.palette.primary, 'seed 不应改 primary')
  assert.equal(a.tokens.palette.bg, c.tokens.palette.bg, 'seed 不应改中性色')
  const d = generateTheme({ industry: '医疗', mood: '温暖', dark: true })
  const e = generateTheme({ industry: '医疗', mood: '温暖', dark: true })
  assert.equal(JSON.stringify(d), JSON.stringify(e))
})

test('theme: tokens 字段集合 ⊆ 已有 tokens.json 的键集合（含嵌套 palette/semantic_roles/type_scale/decoration）', () => {
  assert.ok(ALL_THEME_TOKENS.length >= 3, '应能读到已有 tokens.json')
  for (const dark of [false, true]) {
    const r = generateTheme({ brandColor: '#0B7A70', dark })
    assert.equal(r.ok, true)
    const t = r.tokens
    for (const key of Object.keys(t)) {
      assert.ok(TOP_LEVEL_TOKEN_KEYS.has(key), 'tokens 顶层键不在已有 schema 中：' + key)
    }
    for (const key of Object.keys(t.palette)) {
      assert.ok(PALETTE_KEYS.has(key), 'palette 键不在已有 schema 中：' + key)
    }
    for (const key of Object.keys(t.semantic_roles)) {
      assert.ok(SEMANTIC_KEYS.has(key), 'semantic_roles 键不在已有 schema 中：' + key)
    }
    for (const key of Object.keys(t.type_scale)) {
      assert.ok(TYPE_SCALE_KEYS.has(key), 'type_scale 键不在已有 schema 中：' + key)
    }
    for (const key of Object.keys(t.decoration)) {
      assert.ok(DECORATION_KEYS.has(key), 'decoration 键不在已有 schema 中：' + key)
    }
    assert.ok(TOP_LEVEL_TOKEN_KEYS.has('palette') && TOP_LEVEL_TOKEN_KEYS.has('semantic_roles'))
    // 必需 schema 字段齐全
    for (const required of ['id', 'name', 'description', 'scenario', 'tags', 'accent', 'dark_mode', 'palette', 'semantic_roles', 'typography', 'type_scale', 'decoration']) {
      assert.ok(required in t, '缺少字段 ' + required)
    }
  }
})

test('theme 工具定义：name/description≤400/schema 子集/输出字段完整', async () => {
  assert.equal(pptsThemeTool.name, 'ppts_theme')
  assert.ok(pptsThemeTool.description.length <= 400, 'description 超 400 字：' + pptsThemeTool.description.length)
  assert.ok(pptsThemeTool.description.includes('tokens') && pptsThemeTool.description.includes('对比度'))
  assert.equal(typeof pptsThemeTool.execute, 'function')
  assert.equal(typeof pptsThemeTool.output.render, 'function')
  assert.deepEqual(schemaViolations(pptsThemeTool.parameters, 'ppts_theme.parameters'), [])
  assert.deepEqual(schemaViolations(pptsThemeTool.output.schema, 'ppts_theme.output.schema'), [])
  // 参数枚举只含标量且覆盖主题枚举
  assert.deepEqual(pptsThemeTool.parameters.properties.industry.enum, [...THEME_INDUSTRIES])
  assert.deepEqual(pptsThemeTool.parameters.properties.mood.enum, [...THEME_MOODS])
  assert.equal(pptsThemeTool.parameters.properties.seed.type, 'integer')
  assert.equal(pptsThemeTool.parameters.properties.dark.type, 'boolean')
  assert.equal(pptsThemeTool.parameters.additionalProperties, false)
  // 输出声明完整
  const props = pptsThemeTool.output.schema.properties
  for (const key of ['ok', 'code', 'message', 'tokens', 'palette', 'contrast', 'notes', 'adjusted', 'css']) {
    assert.ok(key in props, 'output.schema 缺字段 ' + key)
  }
  assert.deepEqual(props.tokens.required, ['id', 'name', 'description', 'scenario', 'tags', 'accent', 'dark_mode', 'palette', 'semantic_roles', 'typography', 'type_scale', 'decoration'])
  assert.deepEqual(props.palette.items.required, ['role', 'hex'])
  assert.deepEqual(props.contrast.items.required, ['pair', 'fg', 'bg', 'ratio', 'min', 'pass'])
  for (const key of ['ok', 'message', 'notes']) assert.ok(pptsThemeTool.output.schema.required.includes(key))

  const result = await pptsThemeTool.execute({ industry: '医疗', mood: '温暖', dark: false, name: '随访汇报' })
  assertJsonClean(result, 'pptsThemeTool.execute')
  assert.equal(result.ok, true)
  assert.equal(result.tokens.name, '随访汇报')
  assert.ok(result.contrast.every((c) => c.pass))
  // execute 两次同输入同输出
  const again = await pptsThemeTool.execute({ industry: '医疗', mood: '温暖', dark: false, name: '随访汇报' })
  assert.deepEqual(again, result)
  // 失败路径同样 JSON 净化
  const failed = await pptsThemeTool.execute({ brandColor: '#12' })
  assert.equal(failed.ok, false)
  assert.equal(failed.code, 'bad-args')
  assertJsonClean(failed, 'pptsThemeTool.execute(bad)')
  // render 为 JSON content-block
  const blocks = pptsThemeTool.output.render({}, result)
  assert.ok(Array.isArray(blocks) && blocks.length === 1 && blocks[0].type === 'text')
  assert.deepEqual(JSON.parse(blocks[0].text), result)
})

/* ────────────────────────── ppts_icons ────────────────────────── */

test('icons: 资产规模 200–240、12 类目、版本固定、LICENSE/NOTICE 就位', () => {
  const registry = JSON.parse(readFileSync(join(ICONS_DIR, 'registry.json'), 'utf8'))
  assert.equal(registry.version, ICONS_VERSION)
  assert.equal(ICONS_VERSION, '0.468.0', 'Lucide 版本应固定')
  assert.ok(Array.isArray(registry.icons))
  assert.ok(registry.icons.length >= 200 && registry.icons.length <= 240, '图标数量应在 200–240：' + registry.icons.length)
  assert.equal(registry.categories.length, 12)
  const cats = new Set(registry.icons.map((i) => i.category))
  assert.equal(cats.size, 12)
  for (const cat of registry.categories) {
    assert.ok(registry.icons.filter((i) => i.category === cat).length >= 10, cat + ' 类目图标过少')
  }
  assert.ok(existsSync(join(ICONS_DIR, 'LICENSE')), '缺少 assets/icons/LICENSE')
  assert.ok(existsSync(join(ICONS_DIR, 'NOTICE.md')), '缺少 assets/icons/NOTICE.md')
  const license = readFileSync(join(ICONS_DIR, 'LICENSE'), 'utf8')
  assert.ok(license.includes('ISC License') && license.includes('MIT License'), 'LICENSE 应同时保留 ISC 与 Feather MIT')
  assert.ok(license.includes('Lucide') && license.includes('Cole Bemis'))
  const notice = readFileSync(join(ICONS_DIR, 'NOTICE.md'), 'utf8')
  assert.ok(notice.includes('0.468.0') && notice.includes('lucide-static') && notice.includes('ISC'))

  const lib = loadIconLibrary()
  assert.equal(lib.ok, true, lib.message)
  assert.equal(lib.icons.length, registry.icons.length)
  assert.equal(iconNames().length, registry.icons.length)
  const summary = summarizeIconLibrary()
  assert.equal(summary.ok, true)
  assert.equal(summary.count, registry.icons.length)
  assert.equal(summary.version, '0.468.0')
  assert.equal(summary.categories.reduce((n, c) => n + c.count, 0), registry.icons.length)
  for (const icon of registry.icons) {
    assert.ok(icon.name && /^[a-z0-9][a-z0-9-]*$/.test(icon.name), '非法图标名 ' + icon.name)
    assert.ok(Array.isArray(icon.tags) && icon.tags.length > 0, icon.name + ' 缺 tags')
    assert.ok(icon.license === 'ISC', icon.name + ' license 应为 ISC（Feather 部分见 LICENSE）')
  }
  assert.equal(new Set(registry.icons.map((i) => i.name)).size, registry.icons.length, '图标名重复')
})

test('icons: SVG 规范（<svg 开头、24×24、currentColor、stroke-width=2、无外链/脚本）', () => {
  const lib = loadIconLibrary()
  const files = readdirSync(SVG_DIR).filter((f) => f.endsWith('.svg'))
  assert.equal(files.length, lib.icons.length, 'svg 文件数与 registry 不一致')
  for (const file of files) {
    const name = file.slice(0, -4)
    assert.ok(lib.byName.has(name), '孤儿 svg 文件：' + file)
    const svg = readFileSync(join(SVG_DIR, file), 'utf8').trim()
    assert.ok(svg.startsWith('<svg'), name + ' 不以 <svg 开头')
    assert.ok(svg.endsWith('</svg>'), name + ' 不以 </svg> 结尾')
    const rootTag = svg.slice(0, svg.indexOf('>') + 1)
    assert.ok(!/\swidth=/.test(rootTag) && !/\sheight=/.test(rootTag), name + ' 根 <svg> 仍带 width/height')
    assert.ok(svg.includes('viewBox="0 0 24 24"'), name + ' viewBox 不是 24×24')
    assert.ok(svg.includes('stroke="currentColor"'), name + ' 缺 stroke=currentColor')
    assert.ok(svg.includes('stroke-width="2"'), name + ' stroke-width 不是 2')
    assert.ok(svg.includes('fill="none"'), name + ' 缺 fill=none')
    const body = svg.replace('xmlns="http://www.w3.org/2000/svg"', '')
    for (const banned of [/href\s*=/, /xlink:/, /url\(/, /<script/i, /<image/i, /<use/i, /foreignObject/i, /<iframe/i, /http:\/\//]) {
      assert.ok(!banned.test(body), name + ' 含外部引用/脚本：' + String(banned))
    }
    assert.equal(readIconSvg(name), svg)
  }
})

test('icons: 总体积预算 ≤400KB（svg + registry + 许可文件）', () => {
  const files = walkDir(ICONS_DIR)
  let total = 0
  for (const f of files) total += statSync(f).size
  const kb = total / 1024
  assert.ok(kb <= 400, '图标资产总体积 ' + kb.toFixed(1) + 'KB 超过 400KB 预算')
  const svgTotal = files.filter((f) => f.endsWith('.svg')).reduce((n, f) => n + statSync(f).size, 0)
  assert.ok(svgTotal / 1024 <= 300, 'SVG 体积 ' + (svgTotal / 1024).toFixed(1) + 'KB 偏大')
  // 单文件也必须有界（防上游把大图混进白名单）
  for (const f of files.filter((x) => x.endsWith('.svg'))) assert.ok(statSync(f).size <= 4096, f + ' 单图标过大')
})

test('icons: 中文别名 ≥120 个概念，全部映射到库内图标', () => {
  const concepts = Object.keys(ZH_CONCEPTS)
  assert.ok(concepts.length >= 120, '中文概念只有 ' + concepts.length + ' 个')
  for (const must of ['增长', '下降', '用户', '收入', '服务器', '安全', '时间', '文档', '团队', '目标', '数据', '流程', '设置', '图片', '视频']) {
    assert.ok(must in ZH_CONCEPTS, '缺少常用概念别名：' + must)
  }
  const lib = loadIconLibrary()
  for (const [concept, names] of Object.entries(ZH_CONCEPTS)) {
    assert.ok(Array.isArray(names) && names.length > 0, concept + ' 映射为空')
    for (const name of names) {
      assert.ok(lib.byName.has(name), concept + ' 映射到不存在的图标：' + name)
    }
  }
  for (const name of Object.keys(ICON_EXTRA_TAGS)) {
    assert.ok(lib.byName.has(name), 'ICON_EXTRA_TAGS 指向不存在的图标：' + name)
  }
  // 每个图标都能被至少一个中文概念召回（反向 zh[] 非空）
  for (const icon of lib.icons) assert.ok(icon.zh.length > 0, icon.name + ' 没有中文别名')
})

test('icons: 中文检索相关性（增长/用户/收入/服务器/安全/时间/文档…）', () => {
  const cases = [
    ['增长', ['trending-up', 'chart-line', 'arrow-up-right']],
    ['下降', ['trending-down', 'arrow-down']],
    ['用户', ['user', 'users', 'contact']],
    ['收入', ['banknote', 'coins', 'wallet']],
    ['服务器', ['server', 'database']],
    ['安全', ['shield', 'shield-check', 'lock']],
    ['时间', ['clock', 'timer', 'calendar']],
    ['文档', ['file-text', 'file', 'folder']],
    ['团队', ['users']],
    ['目标', ['target']],
    ['流程', ['workflow']],
    ['设置', ['settings']],
    ['图片', ['image', 'images']],
    ['视频', ['video', 'film', 'clapperboard']],
  ]
  for (const [query, expected] of cases) {
    const r = searchIcons(query, 8)
    assert.equal(r.ok, true, query + ' 搜索失败：' + r.message)
    assert.ok(r.total >= expected.length, query + ' 命中数偏少：' + r.total)
    const names = r.icons.map((i) => i.name)
    for (const name of expected) assert.ok(names.includes(name), query + ' 应命中 ' + name + '，实际 ' + names.join(','))
    assert.ok(names.includes(expected[0]), query + ' 首条应为 ' + expected[0] + '，实际 ' + names[0])
    for (const icon of r.icons) {
      assert.ok(Array.isArray(icon.zh) && icon.zh.length > 0, query + ' 返回项缺 zh')
      assert.ok(Array.isArray(icon.tags) && icon.tags.length > 0, query + ' 返回项缺 tags')
      assert.ok(icon.svg.startsWith('<svg'), query + ' 返回 svg 不以 <svg 开头')
      assert.ok(!/href\s*=|xlink:|url\(|<script|<image|<use/i.test(icon.svg.replace('xmlns="http://www.w3.org/2000/svg"', '')), icon.name + ' svg 含外部引用')
    }
    assertJsonClean(r, 'searchIcons(' + query + ')')
  }
})

test('icons: 英文检索相关性（growth/server/security/chart/team/document/shield，大小写无关）', () => {
  const cases = [
    ['growth', ['trending-up', 'chart-line', 'arrow-up-right']],
    ['server', ['server']],
    ['security', ['shield', 'lock']],
    ['chart', ['chart-column', 'chart-line', 'chart-bar']],
    ['team', ['users']],
    ['document', ['file-text', 'file']],
    ['shield', ['shield']],
    ['database', ['database']],
    ['calendar', ['calendar']],
    ['arrow', ['arrow-right', 'arrow-left']],
    ['presentation', ['presentation']],
    ['shield-check', ['shield-check']],
  ]
  for (const [query, expected] of cases) {
    const r = searchIcons(query, 8)
    assert.equal(r.ok, true, query + ' 搜索失败：' + r.message)
    const names = r.icons.map((i) => i.name)
    for (const name of expected) assert.ok(names.includes(name), query + ' 应命中 ' + name + '，实际 ' + names.join(','))
    if (query === 'server' || query === 'team' || query === 'shield' || query === 'presentation' || query === 'shield-check') {
      assert.equal(names[0], expected[0], query + ' 首条应为 ' + expected[0] + '，实际 ' + names[0])
    }
  }
  // 大小写/前后空白归一
  assert.deepEqual(searchIcons('SERVER', 8), searchIcons('server', 8))
  assert.deepEqual(searchIcons('  shield  ', 8), searchIcons('shield', 8))
  // 多词：chart line → chart-line 在前列
  const multi = searchIcons('chart line', 5)
  assert.equal(multi.ok, true)
  assert.ok(multi.icons.map((i) => i.name).includes('chart-line'))
  // 中文子串/复合词也能命中
  for (const q of ['用户增长', '数据安全', '云服务器']) {
    const r = searchIcons(q, 8)
    assert.equal(r.ok, true, q + ' 无结果')
    assert.ok(r.icons.length > 0)
  }
})

test('icons: 未命中返回 ok:false + 空结果；空 query 返回 bad-args', () => {
  const miss = searchIcons('zzzz-no-such-icon-zzzz', 8)
  assert.equal(miss.ok, false)
  assert.equal(miss.icons.length, 0)
  assert.equal(miss.total, 0)
  assertJsonClean(miss, 'searchIcons(miss)')
  for (const empty of ['', '   ', undefined, null, 123]) {
    const r = searchIcons(empty, 8)
    assert.equal(r.ok, false)
    assert.equal(r.code, 'bad-args')
    assert.equal(r.icons.length, 0)
    assert.equal(r.total, 0)
    assertJsonClean(r, 'searchIcons(empty)')
  }
})

test('icons: limit 默认 8、上限 20、超界夹紧（1–20）', () => {
  assert.equal(DEFAULT_ICON_LIMIT, 8)
  assert.equal(MAX_ICON_LIMIT, 20)
  assert.equal(clampIconLimit(undefined), 8)
  assert.equal(clampIconLimit('abc'), 8)
  assert.equal(clampIconLimit(0), 1)
  assert.equal(clampIconLimit(-5), 1)
  assert.equal(clampIconLimit(3), 3)
  assert.equal(clampIconLimit(100), 20)
  assert.equal(clampIconLimit(20.9), 20)
  const all = searchIcons('文档', 100)
  assert.equal(all.total, 24, '文档 概念应命中 24 个（文档类目）')
  assert.equal(all.icons.length, 20, 'limit=100 应夹紧到 20')
  const dflt = searchIcons('文档')
  assert.equal(dflt.icons.length, 8, '缺省应返回 8 个')
  assert.equal(dflt.total, all.total, 'total 应为截断前命中总数')
  assert.equal(searchIcons('文档', 3).icons.length, 3)
  assert.equal(searchIcons('文档', 0).icons.length, 1)
  assert.equal(searchIcons('文档', -5).icons.length, 1)
  assert.deepEqual(searchIcons('文档', 3).icons, all.icons.slice(0, 3), '截断应取排序前 N，且确定性')
  // 小命中集合：返回全部、不补足
  const small = searchIcons('team', 20)
  assert.equal(small.icons.length, small.total)
  assert.ok(small.icons.length <= 8)
})

test('icons 工具定义：name/description≤400/schema 子集/输出字段完整/execute 结果', async () => {
  assert.equal(pptsIconsTool.name, 'ppts_icons')
  assert.ok(pptsIconsTool.description.length <= 400, 'description 超 400 字：' + pptsIconsTool.description.length)
  assert.ok(pptsIconsTool.description.includes('svg') && pptsIconsTool.description.includes('limit'))
  assert.equal(typeof pptsIconsTool.execute, 'function')
  assert.equal(typeof pptsIconsTool.output.render, 'function')
  assert.deepEqual(schemaViolations(pptsIconsTool.parameters, 'ppts_icons.parameters'), [])
  assert.deepEqual(schemaViolations(pptsIconsTool.output.schema, 'ppts_icons.output.schema'), [])
  assert.deepEqual(pptsIconsTool.parameters.required, ['query'])
  assert.equal(pptsIconsTool.parameters.properties.query.type, 'string')
  assert.equal(pptsIconsTool.parameters.properties.limit.type, 'integer')
  assert.equal(pptsIconsTool.parameters.additionalProperties, false)
  const props = pptsIconsTool.output.schema.properties
  for (const key of ['ok', 'code', 'message', 'icons', 'total']) {
    assert.ok(key in props, 'output.schema 缺字段 ' + key)
  }
  assert.deepEqual(props.icons.items.required, ['name', 'zh', 'tags', 'svg'])
  assert.equal(props.icons.items.additionalProperties, false)
  for (const key of ['ok', 'message', 'icons', 'total']) assert.ok(pptsIconsTool.output.schema.required.includes(key))

  const result = await pptsIconsTool.execute({ query: '增长', limit: 3 })
  assertJsonClean(result, 'pptsIconsTool.execute')
  assert.equal(result.ok, true)
  assert.ok(result.icons.length <= 3)
  assert.ok(result.total >= 3)
  assert.equal(result.icons[0].name, 'trending-up')
  assert.ok(result.icons[0].svg.startsWith('<svg'))
  assert.ok(result.icons[0].zh.includes('增长'))
  const clamped = await pptsIconsTool.execute({ query: '文档', limit: 100 })
  assert.equal(clamped.icons.length, 20)
  assert.equal(clamped.total, 24)
  assertJsonClean(clamped, 'pptsIconsTool.execute(clamped)')
  const bad = await pptsIconsTool.execute({ query: '' })
  assert.equal(bad.ok, false)
  assert.equal(bad.code, 'bad-args')
  assertJsonClean(bad, 'pptsIconsTool.execute(bad)')
  const blocks = pptsIconsTool.output.render({}, result)
  assert.ok(Array.isArray(blocks) && blocks.length === 1 && blocks[0].type === 'text')
  assert.deepEqual(JSON.parse(blocks[0].text), result)
})
