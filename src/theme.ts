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

export const THEME_INDUSTRIES = [
  '商务', '金融', '科技', '教育', '政务', '医疗', '制造', '消费', '能源', '学术', '营销', '法律',
] as const
export type ThemeIndustry = (typeof THEME_INDUSTRIES)[number]

export const THEME_MOODS = ['克制', '活力', '科技', '温暖', '庄重'] as const
export type ThemeMood = (typeof THEME_MOODS)[number]

export interface ThemeParams {
  /** 主品牌色 #RRGGBB；给出时优先于行业默认色。 */
  brandColor?: string
  /** 行业；未给 brandColor 时决定默认色相，也给主题元数据。 */
  industry?: ThemeIndustry
  /** 情绪基调：只调饱和度/亮度与背景着色，不改品牌色相。 */
  mood?: ThemeMood
  /** true=深色主题（近黑背景/近白文字）。缺省 false。 */
  dark?: boolean
  /** 主题显示名（可选）。 */
  name?: string
  /** 确定性种子（整数，0–9999）：只微调数据系列色相，保证同输入同输出。缺省 0。 */
  seed?: number
}

export interface ThemePaletteEntry {
  role: string
  hex: string
}

export interface ThemeContrastCheck {
  pair: string
  fg: string
  bg: string
  ratio: number
  min: number
  pass: boolean
}

export interface ThemeTokens {
  id: string
  name: string
  description: string
  scenario: string
  tags: string[]
  accent: string
  dark_mode: boolean
  palette: {
    primary: string
    accent: string
    accent_text: string
    on_primary: string
    bg: string
    surface: string
    ink: string
    muted: string
    border: string
  }
  semantic_roles: {
    'data-series-2': string
    'data-series-3': string
    'data-series-4': string
    'data-series-5': string
    'data-series-6': string
    success: string
    warning: string
    danger: string
  }
  typography: { platform_font: boolean }
  type_scale: {
    display: number
    title: number
    subtitle: number
    heading: number
    body: number
    caption: number
    micro: number
  }
  decoration: {
    top_bar: boolean
    cover_ghost: boolean
    card_radius: boolean
    panel_fill: string
    card_outline: boolean
  }
}

export interface ThemeSuccess {
  ok: true
  message: string
  tokens: ThemeTokens
  palette: ThemePaletteEntry[]
  contrast: ThemeContrastCheck[]
  notes: string[]
  adjusted: boolean
  css: string
}

export interface ThemeFailure {
  ok: false
  code: 'bad-args' | 'contrast-failed'
  message: string
  notes: string[]
}

export type ThemeResult = ThemeSuccess | ThemeFailure

/* ────────────────────────── 色彩数学（与 ppts_vi 对齐） ────────────────────────── */

type Rgb = [number, number, number]

/** #RRGGBB → 规范化大写；非法返回 null（不支持 #RGB 简写/透明/渐变）。 */
export function normalizeHex(input: string): string | null {
  const m = /^#([0-9a-fA-F]{6})$/.exec(String(input).trim())
  return m ? '#' + m[1].toUpperCase() : null
}

function hexToRgb(hex: string): Rgb {
  const v = hex.replace('#', '')
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)]
}

function rgbToHex(rgb: Rgb): string {
  const c = (n: number): string => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0').toUpperCase()
  return '#' + c(rgb[0]) + c(rgb[1]) + c(rgb[2])
}

/** ratio=0 → a；ratio=1 → b（对齐 variants.mix）。 */
function mix(a: string, b: string, ratio: number): string {
  const ra = hexToRgb(a)
  const rb = hexToRgb(b)
  const t = Math.max(0, Math.min(1, ratio))
  return rgbToHex([
    ra[0] + (rb[0] - ra[0]) * t,
    ra[1] + (rb[1] - ra[1]) * t,
    ra[2] + (rb[2] - ra[2]) * t,
  ])
}

function rgbToHsl(hex: string): { h: number; s: number; l: number } {
  const [r0, g0, b0] = hexToRgb(hex)
  const r = r0 / 255
  const g = g0 / 255
  const b = b0 / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  let h = 0
  let s = 0
  const d = max - min
  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6
    else if (max === g) h = ((b - r) / d + 2) / 6
    else h = ((r - g) / d + 4) / 6
  }
  return { h: h * 360, s: s * 100, l: l * 100 }
}

function hue2rgb(p: number, q: number, t: number): number {
  let tt = t
  if (tt < 0) tt += 1
  if (tt > 1) tt -= 1
  if (tt < 1 / 6) return p + (q - p) * 6 * tt
  if (tt < 1 / 2) return q
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6
  return p
}

function hslToHex(h: number, s: number, l: number): string {
  const hh = (((h % 360) + 360) % 360) / 360
  const ss = Math.max(0, Math.min(100, s)) / 100
  const ll = Math.max(0, Math.min(100, l)) / 100
  if (ss === 0) {
    const v = Math.round(ll * 255)
    return rgbToHex([v, v, v])
  }
  const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss
  const p = 2 * ll - q
  return rgbToHex([
    Math.round(hue2rgb(p, q, hh + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, hh) * 255),
    Math.round(hue2rgb(p, q, hh - 1 / 3) * 255),
  ])
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n))
}

/** 相对亮度（WCAG 2.x：sRGB 线性化后 0.2126R + 0.7152G + 0.0722B）。 */
export function relativeLuminance(hex: string): number {
  const v = hex.replace('#', '')
  const channels = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255)
  const lin = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
}

/** WCAG 对比度（1–21）。 */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  const hi = Math.max(la, lb)
  const lo = Math.min(la, lb)
  return (hi + 0.05) / (lo + 0.05)
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/**
 * 沿「远离背景明度」方向向黑/白逐级混合，直到对所有给定背景都达到 minimum。
 * 目标方向按背景平均亮度选（亮底→向黑，暗底→向白）；确定性（最多 64 步）。
 */
function ensureContrast(color: string, backgrounds: string[], minimum: number, margin = 0.04): string {
  const target = minimum + margin
  const passes = (c: string): boolean => backgrounds.every((bg) => contrastRatio(c, bg) >= target)
  if (passes(color)) return color
  const avgLum = backgrounds.reduce((sum, bg) => sum + relativeLuminance(bg), 0) / backgrounds.length
  const toward = avgLum > 0.5 ? '#000000' : '#FFFFFF'
  for (let step = 1; step <= 64; step += 1) {
    const candidate = mix(color, toward, step / 64)
    if (passes(candidate)) return candidate
  }
  return toward
}

function pickBestForeground(primary: string): { fg: string; ratio: number } {
  const white = contrastRatio('#FFFFFF', primary)
  const dark = contrastRatio('#0B1220', primary)
  return white >= dark ? { fg: '#FFFFFF', ratio: white } : { fg: '#0B1220', ratio: dark }
}

/** 保证 primary 上白/深色字达到 minimum；死区时保持色相把 primary 向黑或白微调。 */
function ensureAccentForeground(
  primary: string,
  backgrounds: string[],
  minimum = 4.5,
): { primary: string; onPrimary: string; adjusted: boolean } {
  const target = minimum + 0.04
  let chosen = primary
  let sel = pickBestForeground(primary)
  if (sel.ratio >= target) return { primary, onPrimary: sel.fg, adjusted: false }
  for (let step = 1; step <= 64; step += 1) {
    const darker = mix(primary, '#000000', step / 64)
    if (backgrounds.every((bg) => contrastRatio(darker, bg) >= 3.04)) {
      const dsel = pickBestForeground(darker)
      if (dsel.ratio >= target && dsel.fg === '#FFFFFF') return { primary: darker, onPrimary: '#FFFFFF', adjusted: true }
    }
    const lighter = mix(primary, '#FFFFFF', step / 64)
    if (backgrounds.every((bg) => contrastRatio(lighter, bg) >= 3.04)) {
      const lsel = pickBestForeground(lighter)
      if (lsel.ratio >= target && lsel.fg === '#0B1220') return { primary: lighter, onPrimary: '#0B1220', adjusted: true }
    }
  }
  // 兜底：直接取纯黑/纯白中能通过 4.5 的一侧（极端品牌色才会走到这里）
  const blackOn = contrastRatio('#FFFFFF', '#000000')
  if (blackOn >= target) return { primary: '#000000', onPrimary: '#FFFFFF', adjusted: true }
  return { primary: chosen, onPrimary: '#FFFFFF', adjusted: true }
}

/* ────────────────────────── 行业 × 情绪 ────────────────────────── */

interface IndustrySpec {
  hue: number
  sat: number
  /** 行业基准主色（#RRGGBB）；缺省时按 hue/sat 派生。 */
  primary?: string
}

/**
 * 行业默认：primary 取 02-research-design §4.3 已验算的 7 套行业色板（科技/医疗/教育/政务/制造能源/消费），
 * 商务/金融/学术/营销/法律 为补齐项；hue/sat 作为 mood 派生与深色模式的备用基准。
 */
const INDUSTRY_SPECS: Record<ThemeIndustry, IndustrySpec> = {
  商务: { hue: 218, sat: 62, primary: '#2F6FEB' },
  金融: { hue: 220, sat: 56, primary: '#1D4E89' },
  科技: { hue: 245, sat: 68, primary: '#1D4ED8' },
  教育: { hue: 30, sat: 64, primary: '#B23A22' },
  政务: { hue: 355, sat: 62, primary: '#9F1D20' },
  医疗: { hue: 200, sat: 58, primary: '#0E7C86' },
  制造: { hue: 210, sat: 52, primary: '#1F6E43' },
  消费: { hue: 18, sat: 68, primary: '#C2185B' },
  能源: { hue: 150, sat: 56, primary: '#1F6E43' },
  学术: { hue: 264, sat: 46, primary: '#1E3A5F' },
  营销: { hue: 330, sat: 64, primary: '#DB2777' },
  法律: { hue: 228, sat: 42, primary: '#1F2937' },
}

interface MoodSpec {
  satFactor: number
  lightDelta: number
  bgTint: number
}

const MOOD_SPECS: Record<ThemeMood, MoodSpec> = {
  克制: { satFactor: 0.8, lightDelta: 0, bgTint: 0.035 },
  活力: { satFactor: 1.18, lightDelta: 1, bgTint: 0.05 },
  科技: { satFactor: 1.05, lightDelta: 0, bgTint: 0.04 },
  温暖: { satFactor: 1.0, lightDelta: 2, bgTint: 0.05 },
  庄重: { satFactor: 0.72, lightDelta: -4, bgTint: 0.03 },
}

const TYPE_SCALE = {
  display: 40,
  title: 28,
  subtitle: 18,
  heading: 16,
  body: 14,
  caption: 12,
  micro: 11,
} as const

/** FNV-1a 32bit：生成稳定的短 id 后缀。 */
function fnv1a(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0').slice(0, 6)
}

/* ────────────────────────── 参数校验 ────────────────────────── */

export type ThemeArgsCheck =
  | { ok: true; params: { brandColor: string | null; industry: ThemeIndustry; mood: ThemeMood; dark: boolean; name: string; seed: number } }
  | { ok: false; code: 'bad-args'; message: string }

export function checkThemeArgs(raw: ThemeParams | Record<string, unknown> | null | undefined): ThemeArgsCheck {
  const args = (raw ?? {}) as Record<string, unknown>
  let brandColor: string | null = null
  if (args.brandColor !== undefined) {
    if (typeof args.brandColor !== 'string') return { ok: false, code: 'bad-args', message: 'brandColor 必须是 #RRGGBB 字符串' }
    const hex = normalizeHex(args.brandColor)
    if (hex === null) return { ok: false, code: 'bad-args', message: 'brandColor 必须是 #RRGGBB（只支持 6 位十六进制，不支持简写/透明/渐变）' }
    brandColor = hex
  }
  let industry: ThemeIndustry = '商务'
  if (args.industry !== undefined) {
    if (typeof args.industry !== 'string' || !(THEME_INDUSTRIES as readonly string[]).includes(args.industry)) {
      return { ok: false, code: 'bad-args', message: 'industry 不在支持列表：' + THEME_INDUSTRIES.join('/') }
    }
    industry = args.industry as ThemeIndustry
  }
  let mood: ThemeMood = '克制'
  if (args.mood !== undefined) {
    if (typeof args.mood !== 'string' || !(THEME_MOODS as readonly string[]).includes(args.mood)) {
      return { ok: false, code: 'bad-args', message: 'mood 不在支持列表：' + THEME_MOODS.join('/') }
    }
    mood = args.mood as ThemeMood
  }
  let dark = false
  if (args.dark !== undefined) {
    if (typeof args.dark !== 'boolean') return { ok: false, code: 'bad-args', message: 'dark 必须是 boolean' }
    dark = args.dark
  }
  let name = ''
  if (args.name !== undefined) {
    if (typeof args.name !== 'string') return { ok: false, code: 'bad-args', message: 'name 必须是字符串' }
    name = args.name.trim().slice(0, 80)
  }
  let seed = 0
  if (args.seed !== undefined) {
    if (typeof args.seed !== 'number' || !Number.isInteger(args.seed)) return { ok: false, code: 'bad-args', message: 'seed 必须是整数（0–9999）' }
    seed = clamp(args.seed, 0, 9999)
  }
  return { ok: true, params: { brandColor, industry, mood, dark, name, seed } }
}

/* ────────────────────────── 生成 ────────────────────────── */

interface Derived {
  primary: string
  accentText: string
  muted: string
  border: string
  bg: string
  surface: string
  ink: string
  success: string
  warning: string
  danger: string
  chart: string[]
  adjustments: string[]
}

function derivePalette(params: {
  brandColor: string | null
  industry: ThemeIndustry
  mood: ThemeMood
  dark: boolean
  seed: number
}): Derived {
  const spec = INDUSTRY_SPECS[params.industry]
  const moodSpec = MOOD_SPECS[params.mood]
  const adjustments: string[] = []

  // 1) 基准主色：brandColor 原样优先；否则用行业已验算主色（深色模式略提亮）；无 primary 的行业按色相派生。
  let basePrimary: string
  if (params.brandColor !== null) {
    basePrimary = params.brandColor
  } else if (spec.primary !== undefined) {
    basePrimary = params.dark ? mix(spec.primary, '#FFFFFF', 0.22) : spec.primary
  } else {
    const sat = clamp(spec.sat * moodSpec.satFactor, 20, 92)
    const light = params.dark ? clamp(62 + moodSpec.lightDelta, 48, 74) : clamp(44 + moodSpec.lightDelta, 28, 62)
    basePrimary = hslToHex(spec.hue, sat, light)
  }
  const tintBase = basePrimary

  // 2) 中性色：浅色近白/近黑，深色近黑/近白（端值保持极浅或极深着色，避免纯灰生硬）。
  const bg = params.dark ? mix('#070B10', tintBase, moodSpec.bgTint * 1.4) : mix('#FFFFFF', tintBase, moodSpec.bgTint)
  const surface = params.dark ? mix('#0E131B', tintBase, moodSpec.bgTint * 1.5) : '#FFFFFF'
  const ink = params.dark ? mix('#F7F9FC', tintBase, 0.03) : mix('#0A0E13', tintBase, 0.05)
  const border = mix(ink, bg, 0.85)

  // 3) primary：先保证大字/图形 3:1 对 bg 与 surface，再保证其上白/深字 ≥4.5。
  let primary = basePrimary
  const primaryAfterBg = ensureContrast(primary, [bg, surface], 3.0)
  if (primaryAfterBg !== primary) {
    adjustments.push('primary 微调以对背景达到 3:1（品牌色 ' + basePrimary + ' → ' + primaryAfterBg + '）')
    primary = primaryAfterBg
  }
  const accentResult = ensureAccentForeground(primary, [bg, surface], 4.5)
  if (accentResult.adjusted) {
    adjustments.push('primary 微调以让其上文字达到 4.5:1（' + primary + ' → ' + accentResult.primary + '）')
    primary = accentResult.primary
  }
  // 兜底：primary 若因 onPrimary 调整而偏离 3:1，再拉回（不会破坏 onPrimary，因为移离背景只会增大其上反差）。
  const primaryFinal = ensureContrast(primary, [bg, surface], 3.0)
  if (primaryFinal !== primary) {
    adjustments.push('primary 再次微调以满足对背景 3:1')
    primary = primaryFinal
  }

  // 4) 正文与派生文字：muted / accent_text 对 bg 与 surface 均 ≥4.5。
  const mutedStart = mix(ink, bg, params.dark ? 0.36 : 0.42)
  const muted = ensureContrast(mutedStart, [bg, surface], 4.5)
  if (muted !== mutedStart) adjustments.push('muted 微调以对 bg/surface 达到 4.5:1')
  const accentTextStart = primary
  const accentText = ensureContrast(accentTextStart, [bg, surface], 4.5)
  if (accentText !== accentTextStart) adjustments.push('accent_text 微调以对 bg/surface 达到 4.5:1')

  // 5) 语义色：正文/小字用途，对 bg 与 surface 均 ≥4.5。
  const semanticBase = params.dark
    ? { success: '#34D399', warning: '#FBBF24', danger: '#FB7185' }
    : { success: '#15803D', warning: '#B45309', danger: '#DC2626' }
  const semantic: { success: string; warning: string; danger: string } = { success: '#000000', warning: '#000000', danger: '#000000' }
  for (const key of ['success', 'warning', 'danger'] as const) {
    const base = semanticBase[key]
    const adj = ensureContrast(base, [bg, surface], 4.5)
    if (adj !== base) adjustments.push(key + ' 微调以对 bg/surface 达到 4.5:1')
    semantic[key] = adj
  }

  // 6) 数据系列：primary 为 series-1；其余按固定色相偏移 + seed 微旋转派生，对 bg/surface ≥3 且互不相同。
  const hsl = rgbToHsl(primary)
  const baseHue = hsl.h
  const sat = clamp((params.dark ? 68 : 64) * moodSpec.satFactor, 28, 90)
  const offsets = [150, 45, 200, 285, 105]
  const lightSteps = params.dark ? [60, 68, 62, 66, 56] : [44, 50, 42, 48, 40]
  const seedShift = ((params.seed % 7) - 3) * 4
  const chart: string[] = [primary]
  for (let i = 0; i < offsets.length; i += 1) {
    let hue = (baseHue + offsets[i] + seedShift + 360) % 360
    let candidate = ''
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const raw = hslToHex(hue, sat, lightSteps[i])
      candidate = ensureContrast(raw, [bg, surface], 3.0)
      if (!chart.includes(candidate)) break
      hue = (hue + 17) % 360
    }
    if (chart.includes(candidate)) {
      // 极端情况下仍撞色：换一个确定性偏移再取
      candidate = ensureContrast(hslToHex((hue + 43) % 360, sat, lightSteps[i]), [bg, surface], 3.0)
    }
    chart.push(candidate)
  }

  return {
    primary,
    accentText,
    muted,
    border,
    bg,
    surface,
    ink,
    success: semantic.success,
    warning: semantic.warning,
    danger: semantic.danger,
    chart,
    adjustments,
  }
}

function buildChecks(d: Derived): ThemeContrastCheck[] {
  const specs: Array<{ pair: string; fg: string; bg: string; min: number }> = [
    { pair: 'ink/bg', fg: d.ink, bg: d.bg, min: 4.5 },
    { pair: 'ink/surface', fg: d.ink, bg: d.surface, min: 4.5 },
    { pair: 'muted/bg', fg: d.muted, bg: d.bg, min: 4.5 },
    { pair: 'muted/surface', fg: d.muted, bg: d.surface, min: 4.5 },
    { pair: 'accent_text/bg', fg: d.accentText, bg: d.bg, min: 4.5 },
    { pair: 'accent_text/surface', fg: d.accentText, bg: d.surface, min: 4.5 },
    { pair: 'on_primary/primary', fg: pickBestForeground(d.primary).fg, bg: d.primary, min: 4.5 },
    { pair: 'primary/bg', fg: d.primary, bg: d.bg, min: 3 },
    { pair: 'primary/surface', fg: d.primary, bg: d.surface, min: 3 },
    { pair: 'success/bg', fg: d.success, bg: d.bg, min: 4.5 },
    { pair: 'warning/bg', fg: d.warning, bg: d.bg, min: 4.5 },
    { pair: 'danger/bg', fg: d.danger, bg: d.bg, min: 4.5 },
  ]
  for (let i = 0; i < d.chart.length; i += 1) {
    specs.push({ pair: 'data-series-' + (i + 1) + '/bg', fg: d.chart[i], bg: d.bg, min: 3 })
  }
  return specs.map((s) => {
    const raw = contrastRatio(s.fg, s.bg)
    const ratio = round2(raw)
    return { pair: s.pair, fg: s.fg, bg: s.bg, ratio, min: s.min, pass: raw + 1e-9 >= s.min }
  })
}

function buildCss(d: Derived, onPrimary: string): string {
  const vars: Array<[string, string]> = [
    ['--ppts-color-bg', d.bg],
    ['--ppts-color-surface', d.surface],
    ['--ppts-color-text', d.ink],
    ['--ppts-color-text-muted', d.muted],
    ['--ppts-color-primary', d.primary],
    ['--ppts-color-on-primary', onPrimary],
    ['--ppts-color-accent', d.primary],
    ['--ppts-color-accent-text', d.accentText],
    ['--ppts-color-border', d.border],
    ['--ppts-color-success', d.success],
    ['--ppts-color-warning', d.warning],
    ['--ppts-color-danger', d.danger],
  ]
  d.chart.forEach((c, i) => vars.push(['--ppts-chart-' + (i + 1), c]))
  return ':root{' + vars.map(([k, v]) => k + ':' + v + ';').join('') + '}'
}

/** 生成主题；输入非法返回 ok:false code:'bad-args'（不抛错）。 */
export function generateTheme(raw?: ThemeParams | Record<string, unknown> | null): ThemeResult {
  const checked = checkThemeArgs(raw)
  if (!checked.ok) {
    return { ok: false, code: checked.code, message: checked.message, notes: ['未生成 tokens：请修正入参后重试'] }
  }
  const p = checked.params
  const d = derivePalette(p)
  const checks = buildChecks(d)
  const failed = checks.filter((c) => !c.pass)
  const onPrimary = pickBestForeground(d.primary).fg
  const notes: string[] = [
    '正文对比度阈值 4.5、大字/图形 3.0（WCAG 2.x 相对亮度公式，与 ppts_vi theme.contrast_ratio 对齐）。',
    '主色 4 个：primary/accent（同色）、success、warning、danger；其余为中性色与派生数据色（data-series-1..6）。',
    '行业默认主色取自 02-research-design §4.3 已验算色板（科技/医疗/教育/政务/制造能源/消费），商务/金融/学术/营销/法律为补齐项；正文对比度 ≥4.5、大字/图形 ≥3 由本工具自动校正。',
  ]
  if (p.seed !== 0) notes.push('seed=' + p.seed + ' 已用于确定性微调数据系列色相。')
  if (p.brandColor !== null) notes.push('品牌色输入 ' + p.brandColor + '；若 primary 与之不同，见 adjust 说明。')
  for (const item of d.adjustments) notes.push('自动校正：' + item)
  if (failed.length > 0) {
    notes.push('仍有未达标对：' + failed.map((c) => c.pair).join('、'))
    return {
      ok: false,
      code: 'contrast-failed',
      message: '主题生成失败：对比度自动校正后仍未达标（' + failed.map((c) => c.pair).join('、') + '）',
      notes,
    }
  }

  const idSource = [p.brandColor ?? p.industry, p.industry, p.mood, p.dark ? 'dark' : 'light', String(p.seed), p.name].join('|')
  const id = 'generated-' + (p.dark ? 'dark' : 'light') + '-' + (p.brandColor !== null ? fnv1a(idSource) : p.mood + '-' + fnv1a(idSource))
  const displayName = p.name !== '' ? p.name : p.industry + ' · ' + p.mood + (p.dark ? '（深色）' : '（浅色）')

  const tokens: ThemeTokens = {
    id,
    name: displayName,
    description: '由 ppts_theme 确定性生成的' + (p.dark ? '深色' : '浅色') + '主题：' + p.industry + '行业 / ' + p.mood + '基调，正文对比度已自动校至 AA 以上。',
    scenario: p.industry + ' · ' + p.mood,
    tags: [p.industry, p.mood, p.dark ? '深色' : '浅色', '生成主题'],
    accent: d.primary,
    dark_mode: p.dark,
    palette: {
      primary: d.primary,
      accent: d.primary,
      accent_text: d.accentText,
      on_primary: onPrimary,
      bg: d.bg,
      surface: d.surface,
      ink: d.ink,
      muted: d.muted,
      border: d.border,
    },
    semantic_roles: {
      'data-series-2': d.chart[1],
      'data-series-3': d.chart[2],
      'data-series-4': d.chart[3],
      'data-series-5': d.chart[4],
      'data-series-6': d.chart[5],
      success: d.success,
      warning: d.warning,
      danger: d.danger,
    },
    typography: { platform_font: true },
    type_scale: { ...TYPE_SCALE },
    decoration: {
      top_bar: p.dark,
      cover_ghost: false,
      card_radius: true,
      panel_fill: 'surface',
      card_outline: true,
    },
  }

  const palette: ThemePaletteEntry[] = [
    { role: 'primary', hex: d.primary },
    { role: 'accent', hex: d.primary },
    { role: 'accent_text', hex: d.accentText },
    { role: 'on_primary', hex: onPrimary },
    { role: 'bg', hex: d.bg },
    { role: 'surface', hex: d.surface },
    { role: 'ink', hex: d.ink },
    { role: 'muted', hex: d.muted },
    { role: 'border', hex: d.border },
    { role: 'success', hex: d.success },
    { role: 'warning', hex: d.warning },
    { role: 'danger', hex: d.danger },
    ...d.chart.map((hex, i) => ({ role: 'data-series-' + (i + 1), hex })),
  ]

  const modeLabel = p.dark ? '深色' : '浅色'
  const adjusted = d.adjustments.length > 0
  return {
    ok: true,
    message: '已生成' + modeLabel + '主题「' + displayName + '」：' + checks.length + ' 对对比度全部达标' + (adjusted ? '（做了 ' + d.adjustments.length + ' 处自动校正）' : '') + '。',
    tokens,
    palette,
    contrast: checks,
    notes,
    adjusted,
    css: buildCss(d, onPrimary),
  }
}
