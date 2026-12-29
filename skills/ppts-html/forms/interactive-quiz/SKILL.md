---
name: super-ppts-html-interactive-quiz
description: >
  互动答题（interactive-quiz）：把知识变成可作答、即时判定、看解析、可结算回看的题组。
  题目状态机（未答→已选→已判定→解析→下一题→计分结算）、键盘 1–6/Enter/←/R、重做二次确认、弱项统计、试卷模式打印。
  触发信号：互动答题 / 随堂测验 / 知识竞赛 / 选择题 / 课堂互动 / 出几道题 / 答题闯关 / 自测。
metadata:
  short-description: 互动答题（状态机 + 即时判定 + 计分）
  parent: super-ppts-html
---

# 互动答题（interactive-quiz）

> 入口共享工作流见 [../../SKILL.md](../../SKILL.md)，设计 token 见 [../../../shared/design-tokens.md](../../../shared/design-tokens.md)，导出/质检协议见 [../../references/export-protocol.md](../../references/export-protocol.md)。
> 起点模板：[assets/template.html](assets/template.html)（复制后只改 `id="ppts-data"`）；字段全表与示例见 [references/data-schema.md](references/data-schema.md)。

每题是一台小状态机：**未答 → 已选 → 已判定（正确/错误 + 解析）→ 下一题 → 结算**；答对得分、错题与薄弱考点可回看、可重做。适合课堂随堂测、培训考核、复盘自测。

## 何时不用本形态（边界）

- **不是 slide-deck**：每页只有展示态、没有作答/判定/计分 → [../slide-deck/SKILL.md](../slide-deck/SKILL.md)；本形态由**用户输入**驱动状态迁移。
- **不是 flowchart**：流程逐步动画是时间驱动，不收集答案、不计分 → [../flowchart/SKILL.md](../flowchart/SKILL.md)；本形态是输入驱动状态机。
- **不是 data-dashboard**：作答结果只是 ×/✓ 与对错条，不做多指标看板 → [../data-dashboard/SKILL.md](../data-dashboard/SKILL.md)。
- **不是 scroll-story / video-shots**：只读长文/录屏成片 → 用对应形态。
- **防作弊边界（必须如实告知）**：答案是内联在单文件 JSON 里的，查看源码即可见；**不承诺防作弊**，只适合自测、练习、课堂互动；正式考试/需要防作弊请用后端判题，不在 HTML 交付线范围。
- **模板能力边界**：题型支持 `single` / `multiple` / `boolean`；每选项 ≤6 个；每题 1 个考点 `tag`；计分是全对才得分（多选不给部分分）；题量建议 5–12 题（结算页逐题条两列，>10 题内部滚动）；填空/排序（`fill`/`order`）未实现，不要给数据里塞这些 `type`。

## 输入参数表

| 参数 | 必填 | 默认 | 判定口径 |
|---|---|---|---|
| 题目来源 | 是 | — | 讲义/知识点/错题；信息充足直接生成，缺「几题、考什么」才问一轮 |
| `meta.title` | 是 | — | ≤20 字，含范围，如「TCP 三次握手随堂测」 |
| `meta.kicker / subtitle` | 否 | — | 眉题 / 副题（题数、满分可由副题写清） |
| `config.mode` | 否 | `"self"` | `"self"` 自测（计分、可重做、即时对错）｜`"classroom"` 课堂（隐藏分数、强制确认后揭晓、不可重做） |
| `config.passScore` | 否 | 60 | 及格线；必须 ≤ 总分 |
| `config.judgeOnSelect` | 否 | true | 仅自测：单选/判断题是否点选即判定；false 时显示「确认答案」；多选始终需确认 |
| `config.allowRetry` | 否 | true | 自测是否允许重做；课堂模式强制不可重做 |
| `config.showExplanation` | 否 | `"always"` | `"always"` 判定后展示解析｜`"never"` 不展示解析 |
| `questions[]` | 是 | — | 5–12 题；每题见 schema；题量 >12 时结算条内部滚动 |
| `points` | 是 | — | 每题分值（整数，10/20 等）；总分 = Σpoints；建议满分 100 |
| 配色 `theme` | 否 | `chalk` | 深色黑板 `#0F1820` / 卡面 `#16222C` / 米白字 `#F4EFE3` / 强调琥珀 `#E8B04B` / 正确绿 `#4ADE80` / 错误红 `#FB7185` |

## 数据 JSON schema

写入 `<script type="application/json" id="ppts-data">`；渲染器读它生成题目、反馈与结算。

| 字段 | 类型 | 必填 | 规则 / 判定口径 |
|---|---|---|---|
| `meta` | object | 是 | `{title, kicker, subtitle, lang, theme}` |
| `config` | object | 是 | `{mode, passScore, judgeOnSelect, allowRetry, showExplanation}`，缺省见上表 |
| `questions[].id` | string | 是 | 唯一（`q1`…），作为 `picked`/`judged` 的键 |
| `questions[].type` | enum | 是 | `single`（单选）｜`multiple`（多选）｜`boolean`（判断，按单选处理） |
| `questions[].stem` | string | 是 | 题干 ≤120 字，一句一问；允许 `<code>` 等少量内联标签（数据可信时） |
| `questions[].options[]` | array | 是 | 2–6 项，`{id, text}`；`id` 在本体内唯一（a/b/c/d…）；`text` ≤40 字，尽量等长（2 列网格不折成三行） |
| `questions[].answer[]` | string[] | 是 | 必须是 `options[].id` 的子集；`single`/`boolean` 长度 = 1；`multiple` 长度 ≥2 |
| `questions[].points` | number | 是 | 每题分值；总分 = Σpoints；`passScore ≤ 总分` |
| `questions[].explanation` | string | 是 | 解析 1–2 句，说清「为什么」；判定后在解析区显示；与 `source` 口径一致 |
| `questions[].tag` | string | 是 | 考点短词（握手/序列号/状态机/原理）；用于薄弱考点统计，每题 1 个 |
| `questions[].source` | string | 否 | 出处（RFC/教材/章节），判定后显示在解析下方 |

自检口径（生成前）：
1. 每题 `answer` 都能在 `options` 里找到且不重复；单选只有 1 个；多选 ≥2 个且确实有多个正确项。
2. 总分 = 各题 `points` 之和；`passScore` ≤ 总分；结算页「答对 x / N 题」与得分一致（全对才得分）。
3. 题干/选项里不出现「以上都对」等到判定前就泄题的写法；不写「（答案：A）」。
4. 每个 `tag` 至少对应 1 题；错题会按 `tag` 聚合到「薄弱考点」。

## 工作流（Step 1–4）

### Step 1 · 参数与触发确认

- 确定题量（默认 5 题）、题型分布（单选为主 + 1 道多选/判断）、每题分值（默认各 20、满分 100、及格 60）。
- 信息充足直接出题，不追问；只有「考什么知识点、几题」都缺才问一轮。
- 先写每题一句 `explanation` 再写选项，防止「先凑选项再硬编解析」。

### Step 2 · 组装数据 JSON

- 复制 [assets/template.html](assets/template.html)；只替换 `id="ppts-data"` 整块 JSON。
- 为每题写 `id/type/stem/options/answer/points/explanation/tag/source`；`options` 的 `id` 用 `a/b/c/d`，顺序固定（键盘 1–6 与 A–F 都映射到顺序）。
- 多选把全部正确项放进 `answer`；干扰项要「像真的」——常见误概念，而不是明显凑数。
- 按上文 4 条自检；改完在浏览器里答一遍：点选、Enter、← 回看、R 两次重做、结算回看错题。

### Step 3 · 版式与区块

模板固定 1920×1080 舞台（`#stage` 用 `--s` 等比缩放，`body` 不滚动；`padding:48px 64px`），自上而下：`.quiz-head`（标 + 眉题 + 标题 | 模式徽标 + 进度 + 计分 chip）→ `.quiz-main` 居中的题目卡或结算卡 → `.quiz-foot`（键盘提示 + 重做按钮）。
- 题目卡：考点行（题型徽标/分值/考点）+ 题干（宋体 40px）+ 2 列选项网格（每项 88px 高，序号方块 + 文字 + 对勾/叉图标）+（可选）确认行 + 判定后的反馈区（对错徽标 + 「下一题」按钮 + 解析 + 来源）。
- 选项状态：未选描边中性；已选琥珀描边 + 序号块反白；已判定：正确项绿描边+✓，错选项红描边+✗+轻抖 0.24s，其余降透明度 0.55；不只靠颜色，还有图标与文字判定。
- 结算卡：左侧大分数（琥珀 132px）+ 「答对 x / N 题」+ 通过线 + 重做/回看错题；右侧两列逐题对错条（序号/考点/图标/得分，可点回看）+ 薄弱考点标签（×次数）。
- 课堂模式：隐藏计分 chip 与重做，模式徽标显示「课堂模式」；判定后显示「已揭晓 · 正确答案…」。

### Step 4 · 预览、质检与交付

```bash
node skills/ppts-html/scripts/qc_html.js "项目/X/index.html"
node skills/ppts-html/scripts/export_html.js "项目/X/index.html" --all-pages "项目/X/_qc/pages"
```

- 深链截图（至少四张）：`#p=1` 未答；`#p=<第 2 题>&s=reviewed` 已判定（选第 1 个选项，模板第 2 题第 1 项是错项，正好看错题态）；`#p=<多选>&s=picked` 已选未判定/确认态；`#p=<末页>&s=done` 结算（自动全对，仅用于静态终态）。
- 逐张核对：选项文字不折行溢出、对勾/叉图标在文字右侧不重叠、解析 2 行内不顶掉按钮、结算大数字与逐题条对齐、薄弱考点不换行到卡片外。
- 交付：文件路径 + 题量/题型/满分/及格线 + 答一遍的结果说明 + 询问调整。

## 动效与交互规格

- **状态机**：`state = {idx, picked:{qid:[ids]}, judged:{qid:{picked, correct, gained}}}`；`phaseOf()` 推导当前阶段（`idle/picked/reviewed/result`）；每次状态变化整块重绘题目/结算 DOM，避免 DOM 与 state 不同步（≤20 题成本可忽略）。
- **判定时机**：自测默认 `judgeOnSelect:true`——单选/判断题点选即判定；多选切换选中、按 `Enter` 或点「确认答案」判定；`judgeOnSelect:false` 与课堂模式显示确认行。判定后选项不可再改（点击被忽略）。
- **计分**：单选/判断 1 项全对；多选必须与 `answer` 集合完全一致才得分（不给部分分）；`gained` 累加到结算；`passScore` 判「已通过/未通过」；课堂模式不记分。
- **反馈**：判定后反馈区出现并获焦（`tabindex="-1"`、`role="status"`）；正确 = 绿 ✓ + 「+N 分」；错误 = 红 ✗ + 「正确答案 B. …」；解析与来源紧随；错误选项抖动 0.24s，reduced-motion 取消抖动只变色；`aria-live` 播报判定结果。
- **键盘**：`1–6` 或 `A–F` 选择/切换当前题选项；`Enter/Space` 确认→判定→下一题（在确认/下一题/重做按钮上走原生点击；焦点在选项上时 Enter=确认已选或选中该项，Space=原生点选）；`←` 上一题回看（已判题只读，保留判定）；`→` 当当前题已判定时进入下一题；`R` 重做；`Esc` 取消重做确认。结算页 `Enter` 回看第一道错题（无错题则进入重做确认）。
- **重做**：按 `R` 或点「重做本组题」第一次只进入待确认态（按钮变「确认重做（清空成绩）」、3.2 秒后自动解除、再按 `Esc` 取消），第二次才清空 `picked/judged`、分数、回第 1 题；防误触清空。
- **焦点迁移**：判定后焦点到反馈区；下一题后焦点到题干（`tabindex="-1"`）；结算页焦点到结算卡；全程 `focus({preventScroll:true})`，不跳回页面顶部。
- **结算回看**：逐题对错条是 `<button>`，点击回到该题已判定态（不可改）；「回看错题」跳到第一道错/未答题。
- **降级与持久化**：`prefers-reduced-motion` 下关闭抖动、分数滚动与过渡；`sessionStorage` 仅用于意外刷新恢复（`try/catch` 包裹，不可用则忽略；带 `#p`/`s` 深链时不以存储覆盖深链状态）；核心分数始终由 `state` 重算，不依赖存储。
- **hash 与协议**：`window.__ppts` 暴露 `kind:"stage"`、`pages`（每题一页 + 结算）、`goto(i)` 0 基、`step(n)` 1 基、`setState(patch)`、`settle()`；hash 为 `#p=N`（1 起，`N=题数+1` 即结算）可带 `&s=reviewed|picked|done`。

## 交付前 checklist（勾选全部才可交付）

- [ ] `node skills/ppts-html/scripts/qc_html.js <页面.html>` 退出码 0，`runtime.status="ok"`，溢出/裁切/重叠/横向滚动/脚本错误全 0
- [ ] `node skills/ppts-html/scripts/qc_html.js <页面.html> --strict` 无 warning（外链 0、emoji 图标 0、reduced-motion ✓、ppts-data ✓）
- [ ] 单文件 ≤350KB；外链只有 Google Fonts；断网打开选项/图标/解析全部正常
- [ ] 每题 `answer` ⊆ `options[].id` 且无重复；single/boolean 长度 1；multiple ≥2；Σpoints = 满分；`passScore ≤ 满分`
- [ ] 题目不泄题：判定前 DOM 里没有正误样式；选项文字不出现「答案是」；已向用户说明「不承诺防作弊」
- [ ] 四态截图逐张看过：`#p=1` 未答 / `#p=2&s=reviewed` 已判定（错题红绿对比清晰）/ `#p=3&s=picked` 多选确认态 / `#p=6&s=done` 结算（数字、对错条、薄弱考点对齐）
- [ ] 键盘全流程走一遍：`1–4` 选 → `Enter` 判定 → `Enter` 下一题 → 结算 → `←` 回看只读 → `R` 两次重做清空；焦点不丢、不滚回顶部
- [ ] 选项 4–6 个时 2 列网格不折行溢出；题干 2 行内、解析 2 行内；结算 5–12 题不溢出（>10 题对错条内部滚动）
- [ ] 课堂模式（如配置）：隐藏分数/重做、确认后揭晓、不发散「对了/错了」的即时反馈；自测模式分数与逐题条一致
- [ ] `prefers-reduced-motion` 下无抖动/分数滚动；打印（`--pdf --width 1280 --height 720`）：隐藏屏幕控件，先全部题干与选项，答案与解析另起一页
- [ ] 示例题库（TCP 三次握手）已全部替换；交付附预览图与键盘说明

## 参考索引

- 可复制模板：[assets/template.html](assets/template.html)
- 数据字段全表与示例：[references/data-schema.md](references/data-schema.md)
- 导出/质检协议与 `window.__ppts`：[../../references/export-protocol.md](../../references/export-protocol.md)
- 质检脚本：[../../scripts/qc_html.js](../../scripts/qc_html.js) ｜ 导出脚本：[../../scripts/export_html.js](../../scripts/export_html.js)
- 预览：未答 ![未答](assets/preview-01-idle.png) · 错题判定 ![错题判定](assets/preview-02-reviewed-wrong.png) · 多选确认 ![多选确认](assets/preview-03-multiple-picked.png) · 结算 ![结算](assets/preview-04-result.png)
