---
name: super-ppts-html-data-dashboard
description: >
  数据看板/大屏（data-dashboard）：把一组相关指标放到同一屏讲清态势——KPI 卡 + 手写 SVG 柱/折/环 + 数字滚动 +
  时间范围筛选联动 + 图表聚焦，支持 ←→ 分屏、#p=N 深链与 filtered 状态截图。
  触发信号：数据看板 / 大屏 / 仪表盘 / KPI / 经营分析 / 数据汇报 / 监控 / 指标总览 / 日报周报（同屏）。
metadata:
  short-description: 数据看板/大屏（手写 SVG 图表 + 筛选联动）
  parent: super-ppts-html
---

# 数据看板 / 大屏（data-dashboard）

> 入口共享工作流见 [../../SKILL.md](../../SKILL.md)，设计 token 见 [../../../shared/design-tokens.md](../../../shared/design-tokens.md)，导出/质检协议见 [../../references/export-protocol.md](../../references/export-protocol.md)。
> 起点模板：[assets/template.html](assets/template.html)（可直接复制，只改 `id="ppts-data"`）；字段全表与示例见 [references/data-schema.md](references/data-schema.md)。

一屏之内：顶部标题 + 时间范围切换，4 张 KPI 卡，2 张主图（折线 + 环图，或柱图 + 明细表），3 条洞察，页脚口径与分页。数据是一等公民：同一屏共享同一个筛选器，切范围时 KPI、图、洞察、表格一起重算。

## 何时不用本形态（边界）

- **不是 slide-deck**：一页一个论点、数据只是配图 → [../slide-deck/SKILL.md](../slide-deck/SKILL.md)；本形态一屏多图 + 共享筛选联动。
- **不是 flowchart / arch-diagram**：讲流程、协议、组件关系 → [../flowchart/SKILL.md](../flowchart/SKILL.md) / [../arch-diagram/SKILL.md](../arch-diagram/SKILL.md)。
- **不是 comparison-matrix**：多方案 × 多维度评分与权重 → 选型对比用矩阵（本包未内置该形态时用表格页或 slide-deck 承载）；本形态是「同一对象多指标」。
- **不是 scroll-story**：要读者往下读长文 → [../scroll-story/SKILL.md](../scroll-story/SKILL.md)。
- 数据只有 1–2 个数字、没有趋势/构成/来源关系 → 用 slide-deck 的 big-number 页，不要硬凑看板。
- **模板能力边界**：柱状图只支持非负值、单系列；环图只支持正数构成；每页固定单行栅格（≤2 图，span 合计 ≤12）、洞察 2–3 条。超出时拆第二页或改 slide-deck，不要在模板上叠补丁到溢出。

## 输入参数表

| 参数 | 必填 | 默认 | 判定口径 |
|---|---|---|---|
| 指标与数据 | 是 | — | 至少覆盖：3–4 个 KPI × 2 个时间范围、1 组趋势、1 组构成、1 组来源/明细；每个数字带口径与来源 |
| 受众/用途 | 否 | 经营周会投屏 | 决定是否强调目标进度、是否突出风险洞察 |
| `meta.title / subtitle` | 是 | — | 标题写对象 + 时间（如「2026 Q4 增长看板」）；副标题写业务/截至日期 |
| `meta.asOf` | 是 | — | 数据截止日期；页眉 chip 与口径一致 |
| `meta.sourceLine` | 是 | — | 一句口径（分母/单位/是否含试用），页脚常显 |
| `meta.sources[]` | 是 | — | `[{label, note}]`，页脚列 label，note 写入口径说明 |
| `meta.pages[]` | 否 | 1 页 | `[{id, title}]`；模板默认 2 页：「经营总览」「增长拆解」；内容超一屏就拆页 |
| `filters.timeRanges[]` | 是 | — | 至少 2 项（如 Q4 / 2026 全年），`{id, label, default}`；每个 KPI 与图都要有对应 `byRange` 数据 |
| `kpis[]` | 是 | — | 固定 4 张（栅格 4 列）；每张含 `id/label/unit/digits/deltaLabel/byRange`；跨范围 deltaLabel 自动是环比/同比 |
| `charts[]` | 是 | — | 每页 ≤2 张，`span` 合计 = 12（如 8+4、7+5）；每图必填 `takeaway`、`source`、`dataset` |
| `insights[]` | 是 | — | 每页 2–3 条；每条是「线索 → 判断」，`evidence` 写依据的数据集/图；不用空话 |
| 配色 `theme` | 否 | `dark-board` | 深色底 `#0B1220` / 卡面 `#121C2E` / 墨字 `#EAF1FA` / 主色 `#5B9DFF` / 强调 `#F2B84B`；改色只改 `:root` 变量并重验对比度 |

## 数据 JSON schema

写入 `<script type="application/json" id="ppts-data">`；渲染器读它生成 KPI 卡、SVG 图、表格与洞察。

| 字段 | 类型 | 必填 | 规则 / 判定口径 |
|---|---|---|---|
| `meta` | object | 是 | `title/subtitle/asOf/sourceLine/sources/pages` 见上表 |
| `filters.timeRanges[]` | array | 是 | `{id, label, default}`；2 项为宜，`default` 仅一项为 true |
| `kpis[].byRange.<rangeId>` | object | 是 | `{value, prev, deltaText, deltaDir, deltaGood?, target?, spark[]}`；每个 rangeId 都要有 |
| `deltaDir` | enum | 是 | `up` / `down` / `flat`；渲染 ▲▼（SVG）+ 带符号的 `deltaText` + 文字，不只靠颜色 |
| `deltaGood` | bool | 否 | true=该方向是好事（绿）、false=坏事（红）、缺省按 up→好/down→坏；流失率下降要写 `deltaGood:true` |
| `deltaText` | string | 是 | 含符号与单位，如 `"+12.8%"`、`"-0.6 pt"`；必须与 `value`/`prev` 的差一致（四舍五入到所标位数） |
| `target` | object | 否 | `{value, pct}`；`pct = value/target.value×100`（±0.1）；缺省时卡片显示「关键指标」占位，不留空 |
| `spark` | number[] | 否 | 末值必须等于 `value`；8–13 个点，只示形不标轴 |
| `series.<id>.byRange.<rangeId>` | object | 是 | `{category[], series:[{name, values[], kind}]}`；`kind` 为 `"line"`（实线，第一系列带面积）或 `"line-dashed"`（目标虚线） |
| `bars.<id>` | object | 是 | `{unit, byRange:{<rangeId>:{labels[], values[]}}}`；非负、单系列、4–5 组；峰值柱自动强调色 |
| `donut.<id>.byRange.<rangeId>` | object | 是 | `{center:{label, value, unit}, items:[{label, value}]}`；items 为占比（%），合计 `100±0.1`；3–4 项 |
| `tables.<id>` | object | 是 | `{columns[], rows[][]}`；第一列文本、其余右对齐数字；最后一列若以 `+`/`-` 开头自动上绿/红 |
| `charts[]` | array | 是 | `{id, page, title, type, dataset, span, takeaway, source, unit?, focus?}`；`page` 0 基；`type` `line`/`bar`/`donut`/`table`；`dataset` 指向对应数据段的键；`takeaway` 可为字符串或 `{<rangeId>: "…"}`；`focus` 是聚焦键 |
| `insights[]` | array | 是 | `{page, tag, text, evidence}`；`text` 可为字符串或 `{<rangeId>: "…"}`；`tag` 短词（增长/效率/风险/渠道）；`evidence` 写「A × B」指向图或数据集 |

一致性校验（生成前逐条对，交付截图里被问到要能答上来）：
1. `deltaText` 与 `value`/`prev` 同号同量级；`deltaGood` 语义正确（涨=好？流失率涨=坏）。
2. 环图合计 100；柱合计与文字里「净新增 X 万元」一致（如 q4 各柱之和 = MRR 环比净增 328.4−291.2=37.2）。
3. KPI 的 `target.pct` 重算一致；`spark` 末值 = `value`；折线末点 = 当前 KPI 值。
4. 每张图、每条洞察的 `page` 落在一页内；每页 span 合计 12；每页洞察 2–3 条。
5. 金额不伪造精度：`digits` 标到原始数据位数；百分比一位小数；目标值用整数就别补 `.0`。

## 工作流（Step 1–4）

### Step 1 · 参数与触发确认

- 信息充足直接生成；缺数据时只问一轮：时间范围（哪两档）、4 个 KPI、最想讲的 1 条结论。
- 先写清每页的一句话：总览页 = 「增长从哪来」，拆解页 = 「钱从哪个渠道来、套餐结构如何」。每条洞察必须带一个数字。
- 定口径：`sourceLine` 写清分母（有效订阅/不含试用）、金额单位（万元）、时间窗（Q4 / 全年）。

### Step 2 · 组装数据 JSON

- 复制 [assets/template.html](assets/template.html)；把 `id="ppts-data"` 整块替换为真实数据（建议先写在各 `byRange` 里，保证两个范围都有数）。
- 每个 KPI：`value`/`prev` → 算 `deltaText`、`deltaDir`、`deltaGood`、`target.pct`、`spark`；每个 range 一组。
- 每张图：先在 `series/bars/donut/tables` 里落数据，再在 `charts[]` 里写 `takeaway`（结论句，不是「数据展示」）与 `source`；`dataset` 名字对上。
- 洞察：`tag` + 一句带数字的判断 + `evidence` 指向图/数据集；两个范围都写 `text` 映射，避免切换后文案与数字打架。
- 自检上文 5 条一致性；重点手算一次 `y2026` 的 KPI delta 与柱合计。

### Step 3 · 版式与区块

模板固定 1920×1080 舞台（`#stage` JS 用 `--s` 等比缩放居中，`body` 不滚动）；`padding:48px 56px`，自上而下：`.dash-head`（品牌标 + 眉题 + 标题 | 分段控件 + asOf chip）→ `.kpi-row`（164px 高 ×4）→ `.chart-grid`（12 列，单行，每图 `span`）→ `.insights`（122px 高，2–3 卡）→ `.dash-foot`（口径/来源 + 页码/分页）。
- 图表卡结构：标题 + 图例/单位徽标 → 一句 `takeaway` → SVG 画布（自动测容器尺寸生成 viewBox）→ 来源角注。
- 折线：y 轴 nice 刻度 4–6 条，实际线实线 + 面积淡填充，目标线虚线强调色；末点标值；x 轴标签超过 8 个时隔一个显示 + 保证末点标注。
- 柱图：非负、单系列、峰值强调；数值标在柱顶；类别标签 4–5 个。
- 环图：环宽约 36%，扇区间留 0.02rad 缝；中心放当前 MRR 值与单位；右侧图例「色块 + 名称 + 百分比」。
- 表格：真实 `<table>` + `scope="col"` 表头，数字列右对齐 + `tabular-nums`，环比列 +/− 着色；表格在画布区垂直居中。
- 移动/小屏不是本形态目标（投屏大屏）；窄窗口由舞台整体等比缩小，内容仍完整。

### Step 4 · 筛选联动、预览与交付

```bash
node skills/ppts-html/scripts/qc_html.js "项目/X/index.html"
node skills/ppts-html/scripts/export_html.js "项目/X/index.html" --all-pages "项目/X/_qc/pages"
```

- 深链截图：`#p=1` 初始（默认范围）、`#p=1&range=<第二范围>` 筛选态、`#p=2` 第二页、`#p=2&range=<第二范围>`。
- 逐张核对：KPI 终值精确（不是 328.3）、两张图切换后同步变、洞察文案与数字一致、柱顶数值不压线、环图中心不压环、表格行不折行、页脚不换行。
- 交付：文件路径 + 两页各一句话 + 口径说明 + 询问调整。

## 动效与交互规格

- **入场（每页一次，约 1.1–1.8s）**：KPI 数字 rAF 缓出 700ms（从上次值到新值，首次从 0 开始；另有 `duration+120ms` 定时器强制落精确终值，防无头虚拟时间下停在 328.3）；折线 `stroke-dashoffset` 1.1s 描出（目标线保持虚线）；柱 `scaleY` 0.7s 生长（每柱 stagger 70ms）；环扇区淡入 0.55s（stagger 110ms）；reduced-motion 或 `instant` 时全部直出终态。
- **筛选切换**：分段控件（`role="group"` + `aria-pressed`）点击 → `applyRange` 重算当前页全部 KPI/图/洞察/表格；存在 `document.startViewTransition` 且非 reduced-motion 时包一层转场，否则直接重绘；切换后同步 `#range=<id>`，并写 `aria-live` 播报。
- **聚焦联动**：点击 KPI 卡切换 `focus`（`aria-pressed`）：与该 KPI 的 `focus` 键相同的图表保持 100%，其余图表降到 55% 透明度；再点一次或按 `Esc` 取消。`setState({focus:'mrr'})` 可外部切换。
- **键盘**：`←/PageUp` 上一页、`→/PageDown` 下一页（到边界不循环）、`Tab` 遍历 KPI/分段/分页按钮、`Enter/Space` 激活、`Esc` 取消聚焦；不拦截输入框（本形态无输入）。切换后写 `aria-live`「第 x / y 页…」。
- **焦点与语义**：KPI 与分页是 `<button>`；图表 SVG 带 `role="img"` + `aria-label`（标题 + takeaway）；KPI 卡 `aria-label` 读出标签/数值/单位/涨跌；装饰 SVG `aria-hidden="true"`。
- **降级**：`prefers-reduced-motion: reduce` 下无数字滚动、无描线/生长、无 View Transition；打印按当前筛选单屏（`zoom:.6667` + `@page 1280px 720px`），隐藏分段/分页，`.is-dim` 强制恢复 100%。
- **hash 与协议**：模板暴露 `window.__ppts`（`kind:"stage"`、`pages`、`goto(i)` 0 基、`step(n)` 1 基、`setState({range,page,focus})`、`settle()`）；hash 为 `#p=N&range=…&focus=…`（`p` 1 起）。

## 交付前 checklist（勾选全部才可交付）

- [ ] `node skills/ppts-html/scripts/qc_html.js <页面.html>` 退出码 0，`runtime.status="ok"`，溢出/裁切/重叠/横向滚动/脚本错误全 0
- [ ] `node skills/ppts-html/scripts/qc_html.js <页面.html> --strict` 无 warning（外链 0、emoji 图标 0、reduced-motion ✓、ppts-data ✓）
- [ ] 单文件 ≤350KB（建议 45–80KB）；外链只有 Google Fonts；断网打开版式与图表不丢
- [ ] KPI 数字与 JSON 完全一致（截图核对终值：不是 328.3 而是 328.4）；`deltaDir`/`deltaGood` 与涨跌语义一致且不只靠颜色
- [ ] `deltaText` 与 `value/prev` 对得上；`target.pct` 重算一致；`spark` 末值 = `value`；折线末点 = 当前 MRR
- [ ] 环图合计 100±0.1；柱合计 = 文案里的净新增；洞察数字与图/表一致
- [ ] 每页 ≤2 图且 span 合计 = 12；每页洞察 2–3 条；每图有结论式 `takeaway` 与 `source`；页脚有口径与 `asOf`
- [ ] 切换两个时间范围：KPI/折线/环图或柱图/表格/洞察全部同步更新；`#p=1`、`#p=1&range=…`、`#p=2` 三张以上截图逐张看过
- [ ] 聚焦：点 KPI / `Esc` 取消 / 其余图表 55% 透明度；键盘 `←→` 切页、Tab 可达、`:focus-visible` 可见
- [ ] `prefers-reduced-motion` 下无生长/描线/转场；打印 PDF（`--pdf --width 1280 --height 720`）单屏不裁切、控件隐藏
- [ ] 示例内容已替换（无残留「2026 Q4 增长看板」/示例 KPI/示例来源）；交付附预览图

## 参考索引

- 可复制模板：[assets/template.html](assets/template.html)
- 数据字段全表与完整示例：[references/data-schema.md](references/data-schema.md)
- 导出/质检协议与 `window.__ppts`：[../../references/export-protocol.md](../../references/export-protocol.md)
- 质检脚本：[../../scripts/qc_html.js](../../scripts/qc_html.js) ｜ 导出脚本：[../../scripts/export_html.js](../../scripts/export_html.js)
- 预览：初始 ![初始](assets/preview-01-initial.png) · 切到 2026 全年 ![筛选态](assets/preview-02-filter-y2026.png) · 拆解页 ![拆解页](assets/preview-03-detail.png) · 拆解页筛选态 ![拆解筛选](assets/preview-04-detail-y2026.png)
