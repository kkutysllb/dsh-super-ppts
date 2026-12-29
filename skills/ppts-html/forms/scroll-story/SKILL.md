---
name: super-ppts-html-scroll-story
description: >
  滚动叙事长页（scroll-story）：把报告、复盘、科普长文做成「读者自己往下读」的单文件 HTML 长页。
  sticky 章节 + IntersectionObserver 驱动滚动进度、入场与步骤高亮，内容放内联 JSON，支持 #p=N 深链截图。
  触发信号：滚动叙事 / 往下滑 / 长页 / 一页到底 / 网页文章 / 深度长图（可滚动）/ 年度回顾 / 产品故事 / 阅读向调研报告。
metadata:
  short-description: 滚动叙事长页（阅读型 HTML 长页）
  parent: super-ppts-html
---

# 滚动叙事长页（scroll-story）

> 入口共享工作流见 [../../SKILL.md](../../SKILL.md)，设计 token 见 [../../../shared/design-tokens.md](../../../shared/design-tokens.md)，导出/质检协议见 [../../references/export-protocol.md](../../references/export-protocol.md)。
> 起点模板：[assets/template.html](assets/template.html)（可直接复制，只改 `id="ppts-data"` 的 JSON）；字段全表与示例见 [references/data-schema.md](references/data-schema.md)。

把内容做成**读者自己往下读**的长页：首屏给主结论，往下每一章一个 sticky 图形列 + 逐步文字，滚动到哪一步，图形就高亮到哪一项；收束页给结论与来源。不是投屏翻页，也不做录屏成片。

## 何时不用本形态（边界）

- **不是 slide-deck**：现场投屏、一页一个论点、←→ 翻页 → 用 [../slide-deck/SKILL.md](../slide-deck/SKILL.md)。
- **不是 card-theater**：单卡 3D 倾斜/卡片轮播 → 用 [../card-theater/SKILL.md](../card-theater/SKILL.md)；本形态是为阅读重新设计的文档流（长文、sticky 图、脚注）。
- **不是 video-shots / phone-ui**：要能直接录屏成片 → [../video-shots/SKILL.md](../video-shots/SKILL.md) / [../phone-ui/SKILL.md](../phone-ui/SKILL.md)。
- **不是 interactive-quiz**：要用户作答、判定、计分 → [../interactive-quiz/SKILL.md](../interactive-quiz/SKILL.md)；本形态只读。
- **何时改用 scholar-notes**：内容本身是手写笔记/知识卡片体，而非一条叙事线 → [../scholar-notes/SKILL.md](../scholar-notes/SKILL.md)。
- 章节少于 3 个或没有「逐步揭示」关系（每章只有一段话）→ 用 slide-deck 或 scholar-notes，别硬套 sticky。
- **舞台例外**：本形态是「阅读型长页」，显式豁免入口红线 5 的 1920×1080 固定舞台：纵向文档流、允许页面滚动；正文列宽 `min(1360px, 92vw)` 居中，≥1600px 时右侧显示章节点，≤900px 折成单列（sticky 取消、正文字号 18px、行高 1.7）。

## 输入参数表

| 参数 | 必填 | 默认 | 判定口径 |
|---|---|---|---|
| 主题/素材 | 是 | — | 报告、复盘、访谈、数据表均可；信息充足直接生成，不追问 |
| `meta.title` | 是 | — | ≤24 字；含全角冒号「：」时模板把冒号后文字渲染为第二行主色大字 |
| `meta.subtitle` | 否 | — | ≤60 字，说清读者读完能得到什么 |
| `meta.takeaway` | 是 | — | 全文主结论，一句 ≤50 字，放首屏 |
| `meta.kicker` / `asOf` / `readMinutes` | 否 | — | 首屏眉题 / 数据截至 / 阅读时长（分钟） |
| `meta.sources[]` | 是 | — | 每条 `{label, note, asOf}`，与图注数字口径一致 |
| `scenes[]` | 是 | — | 4–8 章；每章 2–5 个 step；`id` 唯一（禁用 `hero`/`ending`/`story-flow`） |
| `scenes[].layout` | 否 | `sticky-side` | 枚举 `sticky-side`（需 `visual`）/ `card-stack`（2–3 张论点卡，无图） |
| `scenes[].visualSide` | 否 | `left` | `left` / `right`，决定图在左还是在右（与文字列对调） |
| `scenes[].visual.type` | 否 | — | `svg-chart`（手写柱状图）或 `svg-diagram`（纵向节点流程图） |
| `ending` | 否 | — | `{kicker, title, points[3], note}`；收束深色区块 |
| 配色 `theme` | 否 | `paper` | 暖纸底 `#F3EFE8` / 墨字 `#1F1B16` / 主色 `#2F4858` / 强调 `#A63A26`；只改 `:root` 四个变量 |

## 数据 JSON schema

写入 `<script type="application/json" id="ppts-data">`；渲染器读它生成 DOM 与 SVG，正文不硬编码在 HTML 结构里。

| 字段 | 类型 | 必填 | 规则 |
|---|---|---|---|
| `meta` | object | 是 | `title/subtitle/takeaway/sources` 见参数表 |
| `scenes[]` | array | 是 | 4–8 项；每项见下 |
| `scenes[].id` | string | 是 | 唯一，小写字母/数字/连字符；用作 DOM id 与 `#<scene-id>` 深链 |
| `scenes[].chapter` | string | 是 | 两位序号 `"01"`… |
| `scenes[].nav` | string | 否 | 章节点短标签（2–4 字），缺省用 title |
| `scenes[].title / lead` | string | title 是 | 章题（结论式，≤24 字）/ 导语 ≤80 字 |
| `scenes[].layout` | enum | 否 | `sticky-side` / `card-stack` |
| `scenes[].steps[]` | array | 是 | 2–5 项；`{state, focus?, text, title?}`；`text` 是文字（允许 `<b>` 高亮，≤90 字）；`card-stack` 用 `title` 当卡片标题；`focus` 为 0 基图形元素下标（`-1` = 不高亮） |
| `scenes[].takeaway` | string | 是 | 每屏结论 ≤40 字；始终在 DOM 中可读（静态终帧可理解） |
| `scenes[].visual` | object | sticky-side 必填 | `{type, data, caption}`；`caption` 必须带口径/样本量/来源 |
| `svg-chart.data` | object | — | `{kind:"bar", labels[], values[], unit, aria}`；labels 与 values 等长，建议 4–5 根柱（移动端 360px 下仍可读） |
| `svg-diagram.data` | object | — | `{nodes:[{label, note?}], aria}`；建议 3–5 个节点 |
| `ending` | object | 是 | `{kicker, title, points[], note}`；points 固定 3 条 |

校验口径（生成前自检，机检脚本不替代）：
1. `values` 与 `takeaway`/`steps` 里的数字能对上：例 `values:[11.5,12.4,4.2,11.9]` 合计 40，`12.4/40=31%`，才能写「重复劳动占 31%」。
2. 每张图都有 `caption`（含样本量/来源），`meta.sources` 至少 1 条且与图注一致。
3. `chapter` 从 01 连续；`id` 不重复；`steps` 的 `state` 唯一（`step-1`…），缺省按序号生成。
4. `card-stack` 的章不要给 `visual`；`sticky-side` 必须有 `visual`，否则图列空白。

## 工作流（Step 1–4）

### Step 1 · 参数与触发确认

- 信息充足直接生成；只有「缺 chapter 划分或主结论」才问一轮，并给默认值（按素材时间线/问题-方案-结果切 4 章）。
- 先写一句 `meta.takeaway`，再把素材归并成 4–8 章：每章一个论断（章题）、2–5 步证据、一句本屏结论。
- 为每章选 `layout`：有数据/流程图的用 `sticky-side`；纯观点用 `card-stack`；`visualSide` 相邻章不要连续同侧 3 次以上。

### Step 2 · 组装数据 JSON

- 复制 [assets/template.html](assets/template.html) 起步；只改 `<script type="application/json" id="ppts-data">` 里的 JSON（必要时改 `:root` 色变量）。
- 按上表填 `meta/scenes/ending`；把占位示例（工时复盘）整体替换成用户内容，别残留示例数字与来源。
- 运行一次本地自检：JSON 能被 `JSON.parse`（浏览器控制台或 Node 直接 parse），并按上文 4 条校验口径核对。

### Step 3 · 版式与区块

模板结构：`.progress` 顶部进度 → `nav.chapter-rail` 章节点 → `#story-flow[data-ppts-stage][data-ppts-mode="scroll"]` 内含 `header.hero` + 每章 `section.scene` + `section.ending`。
- `sticky-side`：`.scene-head` 吸顶（top 0）、`.figure` sticky（top 218px）、文字列每 step `min-height:72vh` 且垂直居中；图列宽 7fr / 文字列 5fr，间距 64px；文字最大宽 560px。
- `card-stack`：无 sticky；3 列卡片，每卡「序号 + 标题 + 正文」，当前卡描边强调。
- 每章末尾 `.takeaway`「本屏结论」横条（2px 墨线 + 强调色标签）。
- 图形由渲染器按 `visual.type` 生成：`svg-chart` 用 4 个 nice 刻度 + 强调最高的柱（随 step.focus 高亮）；`svg-diagram` 用带序号圆片的圆角节点 + 箭头，高亮当前节点。
- 移动端 ≤900px：单列、`.figure` 取消 sticky 放在文字前、章节点隐藏、SVG 改用 360×440 viewBox（JS 断点自动重绘）。

### Step 4 · 预览、质检与交付

```bash
node skills/ppts-html/scripts/qc_html.js "项目/X/index.html"
node skills/ppts-html/scripts/export_html.js "项目/X/index.html" --all-pages "项目/X/_qc/pages"
```

- 深链截图：`#p=1` 首屏、`#p=N` 中间章、`#p=<总页数>` 收束；`#p=N` 在 scroll-story 是**快照视图**（只显示该页并置顶，不滚动），因为无头浏览器截已滚动文档会得到空白图；人类滚动/点章节点会自动退出快照回到阅读流。
- 逐张看导出的 PNG：sticky 图不遮文字列、步骤激活与图形高亮对得上、图注不折成三行、收束页填满视口。
- 交付：文件路径 + 一句话内容摘要 + 页面结构（几章/几图）+ 询问调整意向。

## 动效与交互规格

- **进度条**：`.progress-bar` 由 JS 在 `scroll` 里把 `scrollY/(scrollHeight-innerHeight)` 写入 `--progress`（rAF 合帧、`transform:scaleX`）；支持 `animation-timeline: scroll(root block)` 时用 CSS 动画增强，reduced-motion 下强制回到 `--progress`。
- **步骤激活**：复用 `IntersectionObserver`，`rootMargin:"-45% 0px -45% 0px"` 观察每个 `.step`；进入中线即 `activateStep`：给该 step 加 `.is-active`，场景写 `data-state`，图形里 `[data-idx]` 加 `.is-active`。JS 另在 `onScroll` 里按「视口中线所在 step / 最近 step」兜底，避免快速跳转时漏触发。
- **入场**：`IntersectionObserver` `rootMargin:"0px 0px -10% 0px"` 给 `.reveal` 加 `.in`（`html.js` 存在时默认透明上移 18px，`.in` 后 0.65s 淡入）；无 IO 时一次性全部加 `.in`；reduced-motion/打印强制可见。
- **当前节与章节点**：`onScroll` 取「顶部越过视口 46% 的最后一个 `[data-page-index]`」为当前节（滚到底强制为收束），同步 `aria-current="true"`，`history.replaceState` 写 `#p=N`。
- **点击章节点**：`goto(i)` 平滑滚动（`behavior:smooth`，reduced-motion 则直达），并一次性给「已滚过的页」的 `.reveal` 加 `.in`，防止快速跳转后内容停在透明态。
- **hash**：启动读 `#p=N`（1 起）进快照视图；`#<scene-id>` 直接定位章节；`hashchange` 重新应用；模板内 `__ppts.pages` = 开篇 + 各章 + 收束，`goto(i)` 0 基、`step(n)` 1 基。
- **降级**：`prefers-reduced-motion: reduce` 下关闭平滑滚动、入场位移、进度条 CSS 动画与提示箭头浮动；步骤高亮只改颜色（不用透明度压暗未激活文字，保证对比度）；打印时 `.reveal` 全显、sticky 全部取消。
- **交互底线**：章节点是 `<button>` 并带 `aria-label`；键盘 `Home/End` 与 `↑↓/PageUp/PageDown` 不被劫持（原生长文滚动）；`:focus-visible` 用强调色描边；不劫持滚轮、不做全页 scroll-snap。
- **字号**：首屏标题 `clamp(56px,6vw,108px)`、章题 32–46px、导语 18–24px、步进文字 24–31px、本屏结论 24–36px、图注 16px；不写 `font-style: italic`。

## 交付前 checklist（勾选全部才可交付）

- [ ] `node skills/ppts-html/scripts/qc_html.js <页面.html>` 退出码 0，`runtime.status="ok"`，溢出/裁切/重叠/横向滚动/脚本错误全 0
- [ ] `node skills/ppts-html/scripts/qc_html.js <页面.html> --strict` 无 warning（外链 0、emoji 图标 0、reduced-motion ✓、ppts-data ✓）
- [ ] 单文件 ≤400KB；外链只有 Google Fonts（或没有）；无 `fetch`/XHR/相对模块；断网打开版式不塌
- [ ] 实际场景 4–8 个；每章 steps 2–5、takeaway 必填；`id` 唯一且不与 `hero`/`ending`/`story-flow` 冲突
- [ ] 数字能对上：`values` 与 takeaway/步骤中的百分比、合计一致；每张图 `caption` 有样本量/来源，`meta.sources` 一致
- [ ] 三张以上深链截图（`#p=1` / 中间章 / 收束）逐张看过：sticky 图不遮文字、图注不溢出、收束页铺满且对比度够
- [ ] `#p=N` 快照视图与正常滚动阅读流切换正常（点章节点/滚动/改 hash 后恢复完整长页）
- [ ] `prefers-reduced-motion` 下：无平滑滚动、无入场位移、进度条仍工作、步骤文字全部高对比可读
- [ ] 打印（`--pdf --width 1280 --height 720`）：进度/章节点/滚动提示隐藏，`.reveal` 全显，sticky 取消，章节头/图/结论不在页中断开
- [ ] 键盘：章节点可 Tab 到达并 Enter 跳转；`:focus-visible` 可见；页面无横向滚动条；390px 宽下为单列可读
- [ ] 模板示例内容已全部替换（无残留示例数字/来源/标题）；交付附预览图与访问说明

## 参考索引

- 可复制模板：[assets/template.html](assets/template.html)
- 数据字段全表与示例：[references/data-schema.md](references/data-schema.md)
- 导出/质检协议与 `window.__ppts`：[../../references/export-protocol.md](../../references/export-protocol.md)
- 质检脚本：[../../scripts/qc_html.js](../../scripts/qc_html.js) ｜ 导出脚本：[../../scripts/export_html.js](../../scripts/export_html.js)
- 预览：首屏 ![首屏](assets/preview-01-hero.png) · 缺口章 ![缺口章](assets/preview-02-scene-gap.png) · 流程章 ![流程章](assets/preview-03-scene-flow.png) · 收束 ![收束](assets/preview-04-ending.png)
