# 模板包与 outline（template pack & outline）

> 用途：模板包 2.0 的目录结构、outline 全部字段、26 核心版式/18 family 路由、预算与 `fix` 读法、用户模板包 CLI、NEEDS_REVISION 回路。
> 配套：[../SKILL.md](../SKILL.md) §5 模板 2.0、[storyline-and-outline.md](storyline-and-outline.md)（叙事/大纲）、[color-and-theme.md](color-and-theme.md)、[data-and-charts.md](data-and-charts.md)、[scripts-reference.md](scripts-reference.md)。

## 1. 三路分流（先判走哪条，别混用）

| 情况 | 走哪条 | 关键动作 |
|---|---|---|
| 内置模板包（`builtin-*`）或用户模板包（`templateSource='custom'`） | **模板包路径（vi_build）** | `ppts_templates action=detail` 拿 `pack` → 写带 `slots` 的 outline → 宿主 G1 后 `vi_build` 生成；**不要调 `ppts_contract`** |
| 未转换的上传模板（只有 .pptx，未转包） | **VI Build 契约路径** | `ppts_contract action=ensure/get` 取 `levels[]`（parsed 才能继续）→ 以模板为基底生成 → 每个文本 shape 打 `sp:<role>` → `check_template_conformance.py --contract` |
| 无模板 | Build Mode / FreeStyle | 自由设计；见 [../SKILL.md](../SKILL.md) §5 与 [content-and-api.md](content-and-api.md) |

## 2. 包结构（`skills/ppts-pptx/assets/builtin/<id>/` 与 `<DSH_HOME>/super-ppts/user-packs/<id>/` 同构）

~~~text
<id>/
├── base.pptx        母版（主题槽位写穿）+ 框架原型页（cover/section/closing）+ chrome 参考页
├── context.json     审校版 design_context（引擎 schema 1.0）：colors/semantic_roles/typography/
│                    atom_styles/visual_grammar/content_slots/framework_pages/locks/layout_variant…
├── layouts/*.json   本包 3 个特色版式（如 exr-dashboard-kpi-chart/…）；与核心版式同名则覆盖核心
├── meta.json        面板元数据：id/name/description/scenario/tags/accent/dark_mode/
│                    framework_roles/layouts/families/narratives/engine
├── samples.json     上限样例（可选；写 outline 的 few-shot）——核心样例在 assets/layouts/samples.json
├── thumbs/          逐页/逐版式缩略图（面板预览）
├── assets/          示例图/装饰（带 provenance.json）
└── gate-report.json 构建质量门报告（构建脚本产出）
~~~

- **核心版式库**（主题无关、所有包共享）：`skills/ppts-pptx/assets/layouts/core/*.json`，**26 个版式 / 18 family**（2.3.3 起；原 19/14）。
- **每包特色版式（3–4 个）**：现有 16 包各 3 个——academic=`acd-*`、bp-roadshow=`bp-*`、dark-dashboard=`dash-*`、ecommerce=`ec-*`、editorial=`ed-*`、engineering=`eng-*`、esg=`esg-*`、exec-review=`exr-*`、government=`gov-*`、healthcare=`hc-*`、marketing=`mkt-*`、minimal=`min-*`、product-launch=`plt-*`、teaching=`teach-*`、tech-sharing=`tech-*`、weekly-report=`wrk-*`（每包合计 29 个版式 = 26 核心 + 3 特色）。2.3.3 新增 5 包：consulting 4 个（`cns-issue-tree/cns-pyramid-4/cns-roadmap-gantt/cns-value-bridge`）、annual-report 4 个（`ann-year-hero/ann-milestones/ann-letter/ann-segment-table`）、career-review 3 个（`car-achievements/car-90day-plan/car-profile-hero`）、sales-proposal 4 个（`sal-pain-map/sal-pricing-tiers/sal-roi-proof/sal-objection-faq`）、portfolio 4 个（`pf-profile-hero/pf-project-hero/pf-case-study/pf-gallery`）；对应每包 29 或 30 个版式（26 + 3/4）。
- **231 套外观**：21 个基模板（16 现有 + 5 新增）+ 每基 10 个变体（颜色 `-light`/`-dark` 之一（tone 反相）、`-vivid`、`-calm`（柔和版）+ 7 行业 `-finance/-tech/-education/-government/-healthcare/-consumer/-manufacturing`）；变体复用基包版式与槽位 schema，只换 tokens；变体包目录自带 `meta.json`（`variantOf`/`variantKind`）与 `base.pptx`。构建脚本 `--variants` 生成全部 10 个派生变体。
- **查看**：`ppts_templates action=list`（精简投影 + 顶层 `globalConstraints`）/`action=detail`（全量：`pack.directory/layouts[{id,family,variantId,title,goals,thumb}]/frameworkRoles/frameworkSlots/headerSlots/darkMode/engineMin/narratives/samplesPath/variantOf`）/`action=recommend`（`{scenario?,industry?,audience?,tone?,dark?,limit?}`（limit 1–5，缺省 3）→ `recommendations[{id,name,source,scenario,tags,accent,darkMode,ratio,score,reasons[],path?,thumb?,layoutCount?}]` + `gaps[]`）。
- **缩略图**：`ppts_templates detail` 的 `layouts[].thumb` 是面板路由；离线看版式可跑 `<引擎解释器> <包根>/skills/ppts-pptx/scripts/template_thumbnails.py <base.pptx> --grid`。

## 3. outline 全部字段（vi_build 的输入）

~~~json
{"title": "Q3 经营复盘",
 "pages": [
   {"page_role": "cover", "slots": {"kicker": "Q3 经营复盘 · 管理层汇报",
     "title": "收入同比增长 18%，现金流转正", "subtitle": "三个信号，一个结论：增长质量在改善",
     "meta": "2026 年 10 月 · 经营分析部"}},
   {"page_role": "content", "page_goal": "metrics",
    "slots": {"kicker": "关键指标", "title": "收入增长 18%，利润率短期承压",
      "items": [{"number": "+18%", "label": "营业收入", "trend": "+5pt", "trend_up": true},
                {"number": "-2.4pt", "label": "利润率", "trend": "-2.4pt", "trend_up": false},
                {"number": "+32%", "label": "华东区域", "trend": "+9pt", "trend_up": true}],
      "points": ["华东领跑，华北待修复", "现金流转正"]},
    "source_refs": ["erp-export-q3.csv"]},
   {"page_role": "content", "page_goal": "chart",
    "slots": {"kicker": "增量来源", "title": "华东贡献 62% 增量",
      "chart": {"chart_type": "bar", "categories": ["华东", "华南", "华北", "西南"],
                "series": [{"name": "增量", "values": [18.2, 5.1, 3.4, 2.1]}]},
      "takeaway": "华东是本季增量主引擎", "points": ["华北待修复"]}},
   {"page_role": "section", "slots": {"number": "01", "title": "经营结果"}},
   {"page_role": "closing", "slots": {"title": "谢谢 · 欢迎讨论", "subtitle": "数据口径与明细见附录"}}
 ]}
~~~

**页级字段**：

| 字段 | 必填 | 说明 |
|---|---|---|
| `page_role` | 否（缺省 content） | `cover`/`section`/`closing` = 框架页（克隆审校原型页，槽位见 §3.1）；`content` = 内容页（原子构建）；也接受 `pageRole` 别名 |
| `page_goal` | 内容页必填（或给 `layout`） | 路由关键词（family 查表，见 §4）；`pageType` 是同一字段的别名；也可以直接写 family 名或标题式词 |
| `layout` | 否 | 显式指定版式 id（跳过路由；必须是该包 `layouts` 里的 id） |
| `slots` | 是 | 槽位对象：页眉 `kicker?`/`title` + 版式 `slots`（框架页为对应 role 槽位）；字数必须 ≤ schema `max_chars`，数组条目数守 `min/max` |
| `source_refs` | 否 | 素材/数据来源文件名或 URL（进报告，便于追溯） |

**顶层**：`title`（deck 名，可省略）；`pages[]` 非空。**框架页 role 若也在 `FRAMEWORK_ROLES` 且包里存在，则按框架页渲染，否则按 content 处理**（例如 `page_role:"metrics"` 会被当作 family 名路由）。

### 3.1 槽位 schema 实况

**框架页槽位**（21 个基包同构：16 现有 + 5 新增；以 `ppts_templates detail` 的 `pack.frameworkSlots` 为准）：

| page_role | slots（max_chars，? = 可选） |
|---|---|
| `cover` | `kicker`:30?，`title`:32，`subtitle`:40，`meta`:40? |
| `section` | `number`:3，`title`:22 |
| `closing` | `title`:16，`subtitle`:40? |

**内容页页眉槽位**（`pack.headerSlots`，所有版式 `header:true` 时通用）：`kicker`:30?（页眉小标签，部门 · 主题）、`title`:28（结论式标题，≤28 字）。**写 outline 时 `kicker`/`title` 与版式槽位同层放进 `slots`**（样例见 `assets/layouts/samples.json` 与上例）。

**内容页版式槽位**见 §4 表；完整字段（item 子字段、数组 min/max）用 `ppts_templates detail` 的 `pack.layouts` + `ppts_vi/pack.py` 读包内 JSON，或直接看 `assets/layouts/core/<id>.json` 的 `slots`。`image-right` 的 `image` 是**必需槽位**（无图时路由明确拒绝，不要硬填）。

## 4. 26 个核心版式 / 18 family 与路由（2.3.3：原 19/14 + 7 新核心版式）

| family | 版式 id | 名称 | 槽位（上限字/条目） |
|---|---|---|---|
| `agenda` | `agenda-2col` | 目录（两栏，带说明） | items 4–8 × {heading≤14, body≤24?} |
| `agenda` | `agenda-rows` | 目录（编号单列） | items 3–5 × {title≤16, body≤30?} |
| `metrics` | `kpi-hero-2` | 主指标 + 两枚副指标 | hero{number≤9,label≤12}；items 2 × {number≤9,label≤12,trend≤8?,trend_up?} |
| `metrics` | `kpi-row-3` | 三枚 KPI 卡 + 补充要点 | items 2–3 × {number≤9,label≤10,trend≤8?,trend_up?}；points 2–4 ≤26? |
| `chart` | `chart-takeaway` | 图表 + 右侧解读 | chart{chart_type≤20,categories 2–8 ≤8,series 1–3 {name≤10,values 2–8}}；takeaway≤22；points 1–3 ≤24? |
| `process` | `process-h-4` | 四步流程（横向） | items 3–4 × {title≤10, body≤24?} |
| `process` | `process-h-5` | 五步流程（横向） | items 5 × {title≤8, body≤18?} |
| `timeline` | `timeline-h` | 横向时间线 | items 3–5 × {date≤10,label≤12,body≤20?} |
| `compare` | `compare-2` | 双栏对比 | left/right{heading≤12, points 2–4 ≤22} |
| `matrix` | `matrix-2x2` | 2×2 矩阵 | items 4 × {heading≤8, body≤30?}（左上/右上/左下/右下） |
| `image-text` | `image-right` | 左文右图 | image(必填)；points 2–4 ≤28；caption≤30? |
| `cards` | `cards-3` | 三张要点卡 | items 2–3 × {heading≤10, body≤40, number≤3?} |
| `cards` | `cards-4` | 四张要点卡 | items 4 × {heading≤8, body≤28, number≤3?} |
| `bullets` | `bullets-1col` | 要点（单列） | items 3–5 × ≤34 |
| `bullets` | `bullets-2col` | 要点（两栏） | items 4–8 × ≤26 |
| `table` | `table-4x3` | 表格（≤4 列 × ≤4 行） | columns 2–4 ≤8；rows 2–4 × 2–4 格 ≤14 |
| `quote` | `quote-center` | 居中引言 | quote{text≤60, attr≤20?} |
| `quote` | `quote-wall-6` | 引用墙（客户证言） | quotes 3–6 × {text≤40, attr≤12?} |
| `funnel` | `funnel-4` | 转化漏斗（阶段 × 数值） | stages 3–5 × {label≤8, value≤9, note≤10?}；takeaway≤24? |
| `pyramid` | `pyramid-4` | 金字塔（层级结构） | levels 3–5 × {label≤8, body≤18?}；takeaway≤24? |
| `persona` | `persona-1` | 用户画像人物卡 | persona{name≤10, role≤16?, tagline≤36?, initials≤2?, image?}；pains 2–4 ≤24；gains 2–4 ≤24 |
| `timeline` | `gantt-h` | 甘特图 / 实施路线图 | gantt{periods 3–6 ≤6；tasks 2–6 × {name≤10, start/end 1–6, owner≤4?, progress 0–100?}}；takeaway≤24? |
| `matrix` | `swot-2x2` | SWOT 2×2 战略分析 | items 4 × {heading≤8, body≤28?}；takeaway≤26? |
| `code` | `code-block` | 代码 / API 示例页 | code≤520 字（≤14 行）；language≤12?；points 1–3 ≤24? |
| `statement` | `statement-center` | 居中宣言 | text≤36；sub≤40? |
| `team` | `team-3` | 团队（最多四人） | items 2–4 × {name≤8,role≤12?,initials≤2?} |
| 各 family | 包特色版式 | 每包 3–4 个 | 如 `exr-dashboard-kpi-chart`（metrics：items 2–3 + chart 趋势图）、`exr-risk-action-table`、`exr-verdict-signals`、`cns-pyramid-4`、`sal-pricing-tiers`、`pf-gallery`；用 `goals` 命中或显式 `layout` |

**路由规则（`ppts_vi/router.py` 真源，顺序即优先级，子串匹配）**：

`agenda`（agenda/overview/outline/目录/议程/概览）→ `metrics`（metric/kpi/results/numbers/指标/数据卡/关键数字/结果；别名 data/数字）→ `chart`（trend/distribution/share/breakdown/chart/趋势/占比/分布/走势/结构）→ `funnel`（funnel/conversion/漏斗/转化漏斗/流失/管道）→ `pyramid`（pyramid/layered/金字塔/层级/层次）→ `table`（table/schedule/budget/pricing/pricing-tiers/排期/预算/报价/表格/清单/定价/套餐/档位）→ `process`（process/steps/workflow/how-it-works/流程/步骤/工作流/路径/方法；别名 architecture/架构）→ `timeline`（timeline/history/milestone/roadmap/plan/gantt/时间线/里程碑/历程/规划/计划/甘特/路线图/排期/进度计划）→ `compare`（compare/versus/option/before/after/tradeoff/before-after/对比/方案/前后/前后对比/改造前后/优劣/选择）→ `matrix`（matrix/swot/quadrant/2x2/矩阵/象限/诊断/格局/战略分析/态势/优势劣势）→ `image-text`（image/photo/case/story/product/scene/图文/案例/产品/场景/配图）→ `quote`（quote/insight/principle/viewpoint/quote-wall/testimonial/引言/观点/原则/金句/引用墙/证言/口碑/客户之声）→ `statement`（statement/big-idea/transition/summary/takeaway/宣言/结论/主张/过渡/总结/收束）→ `team`（team/speaker/organization/团队/讲师/组织/成员）→ `code`（code/demo/api/代码/示例/演示 → `code-block`）→ `persona`（persona/画像/用户画像/客户画像/人物画像）→ `cards`（feature/pillar/aspect/capabilit/highlight/亮点/特性/支柱/维度/方面/策略）→ `bullets`（content/point/explain/reason/background/要点/说明/原因/背景/介绍/内容）。

- 同一 family 有多个版式时（如 metrics 的 kpi-row-3 / kpi-hero-2 / 特色版式）：按「容量能装下（问题最少）+ 相邻页不重复 variant」挑；**相邻同 family 页会自动轮换**，不要手写同一 layout 连排（`adjacent_variant_repeat`）。
- 路由失败（`route_failed`）先改 `page_goal` 词（用上表任一关键词）或显式给 `layout`；不要编造不存在的版式 id。

### 4.1 叙事原型 → 26 核心版式选型建议（对照 [storyline-and-outline.md](storyline-and-outline.md) 的页序）

叙事层的 40 个「原型」（exec-summary/problem/thesis/roadmap…）不是额外版式，而是沟通任务；落到模板包时选最接近的核心/特色版式，装不下就拆页或 Build Mode：

| 叙事原型（沟通任务） | 首选模板包版式 | 说明 |
|---|---|---|
| cover / section / closing / thankyou | 框架页 `cover`/`section`/`closing` | 克隆审校原型页，不改框架设计 |
| exec-summary / 学习目标 / 要点清单 | `bullets-1col`、`cards-3`、`kpi-row-3` | 3 条结论/要点；每条一个短句 + 证据 |
| thesis / big-number / cta / statement | `statement-center`、`kpi-hero-2` | 一页一句主张/一个主数字；大留白 |
| problem / 现状 / 背景 | `bullets-2col`、`kpi-hero-2`、`compare-2` | 量化痛点用主指标；三条痛点上两栏要点 |
| assertion-evidence / chart / 数据页 | `chart-takeaway`（需图表数据）、`image-right`（需图片）、`bullets-1col` | 一页一个证据；图表槽位见 §4 与 [data-and-charts.md](data-and-charts.md) |
| three-cards / 三个要点 /  pillars | `cards-3`（2–3 张）、`cards-4`（4 张） | 等宽卡片；不要每页都套 |
| two-col / case（图文） | `image-right`（必须有 `image`）、`compare-2` | 左文右图；无图素材就改 `bullets-2col` 或补素材 |
| persona / 用户画像 | `persona-1` | 人物档案 + pains/gains 各 2–4 条；头像可选（缺省首字母圆徽） |
| matrix / swot / competitive / 2×2 | `matrix-2x2`、`swot-2x2`、`compare-2` | SWOT 四象限每格 heading≤8 + body≤28；竞争可用双栏对比 |
| pyramid / 根因层级 | `pyramid-4`（3–5 层）、`matrix-2x2` | 每层 label≤8 + body≤18；根因拆解可用 `cns-issue-tree` 特色版式 |
| funnel / 转化 / process / 方法 / 举措 | `funnel-4`（3–5 阶段）、`process-h-4`（3–4 步）、`process-h-5`（5 步） | 漏斗每阶段 label≤8+value≤9；流程每步 title≤10/8 + body≤24/18 |
| timeline / roadmap / 里程碑 / 甘特 | `timeline-h`（3–5 节点）、`gantt-h`（3–6 周期 × 2–6 任务） | 多工作流泳道用包特色版式（如 `eng-milestones-timeline`、`cns-roadmap-gantt`）或 Build Mode |
| quote-wall / 客户证言 | `quote-wall-6`（3–6 条）、`quote-center` | 每卡 text≤40 + attr≤12；单条金句用 `quote-center` |
| code / API / 演示 | `code-block`（≤520 字/≤14 行）、`bullets-2col` | language 标签可选；长代码拆页/进附录，不缩字号 |
| kpi-row / 大数字 / traction | `kpi-row-3`、`kpi-hero-2` | 3 个 KPI 或 1 主 2 副；数字≤9 字，label≤10–12 字 |
| comparison / 选项对比 | `compare-2` | 左右各 heading≤12 + 2–4 条≤22 字；底部结论进 title/statement |
| table / 参数 / 预算 / 报价 | `table-4x3` | 2–4 列×2–4 行，每格≤14 字；超了拆页/附录 |
| quote / 证言 / 金句 | `quote-center` | quote.text≤60 + attr≤20 |
| team / 团队 | `team-3`（2–4 人） | 姓名≤8、角色≤12；不堆 8 个小头像 |
| agenda / 目录 | `agenda-2col`（4–8 条）、`agenda-rows`（3–5 条） | 目录≤1 页/≤5 章 |
| risk / 投入产出 / pricing / swot 明细 | `table-4x3`、`compare-2`、`matrix-2x2`、包特色版式（如 `exr-risk-action-table`、`mkt-budget-table`） | 每行风险含对策；定价 2–3 列用 `cards-3` 或表 |
| brand-logo/color/type/voice、data-cover、复杂架构图 | 包特色版式（`ed-*`/`esg-*`/`tech-arch-cols` 等）或 Build Mode | 模板包覆盖不到的特殊页走 Build Mode 兜底并留痕 |

选型硬规则：同一 family 相邻页换 variant；`image-right` 无图会 `route_failed`；内容页一律带 `kicker?`+`title`（≤28 字，写结论），标题不是主题词。
- **模板包 kind=converted（上传转换包）通常只有 cover/closing（稀疏大字页才有 section）**，内容页走 26 个核心版式；写 outline 前先读 `pack.frameworkSlots` 确认槽位名，不要照抄内置包的 cover title=32。

## 5. 预算与固定读法（`budget_issues[].fix`）

**预检顺序**（渲染前纯计算）：① 框架页：`content_slots` 的 max_chars + 几何估算（字体字号反推可容纳字数）；② 内容页：路由/显式 layout → schema 级预算（`ppts_vi/budget.py`）+ 几何级估算（CJK=1em、拉丁 0.5–0.6em、行距 1.25）。**有任何问题 strict 模式不落盘**。

| issue `code` | 含义 | `fix` 读法（照做） |
|---|---|---|
| `over_max_chars` | 字符数超过槽位 `max_chars` | 精炼到 `limit` 字以内（删修饰词/改数字写法/拆条），**禁止缩字号** |
| `over_max_items` | 数组条目超过 `max` | 删减到 `limit` 以内，或改用容量更大的版式（同 family 其他 variant）/拆页 |
| `under_min_items` | 条目少于 `min` | 补到最少条数，或换更稀疏的版式 |
| `missing_required` | 缺必填槽位（如 `image`） | 补素材或改用其他 `page_goal` |
| `wrong_type` | 字段类型不符（数组/对象/字符串） | 按 schema 改类型（如 `chart.series` 必须数组） |
| `estimated_overflow` | 按字号估算装不下 | 精炼文案或换版式（禁止缩字号） |
| `route_failed` | `page_goal` 无法映射/layout 不存在/必需素材缺失 | 换 goal 词或显式 `layout`；图文页补 `image` |

**报告结构**（`--report <path>` 落盘；stdout 同时打印 compact JSON）：

~~~json
{"status": "NEEDS_REVISION", "output": "",
 "pages": [{"index": 2, "page_role": "content", "page_goal": "metrics",
   "layout_id": "kpi-row-3", "variant_id": "kpi-row-3", "chars": 48,
   "issues": [{"code": "over_max_items", "slot": "items", "field": "items",
     "message": "「items」最多 3 项，现 4 项（可删减或改用容量更大的版式）",
     "limit": 3, "actual": 4, "page": 2,
     "fix": "条目超上限：删减，或改用容量更大的版式（同 family 其他 variant）"}]}],
 "budget_issues": [{"code": "over_max_items", "page": 2, "slot": "items", "fix": "…"}],
 "structural": {"status": "not_run", "fatal": [], "warnings": [], "slide_count": 0, "editable_ratio": null},
 "variants": ["kpi-row-3"]}
~~~

- **NEEDS_REVISION 判定**：`budget_issues` 非空 → status=NEEDS_REVISION（退出码 2，不落盘）；否则有 `structural.fatal` → FAIL（退出码 1）；有 warning → PASS_WITH_WARNINGS（退出码 0）；全清 → PASS（退出码 0）。
- 结构性问题（`out_of_bounds`、`atom_outside_safe_area`、`small_text`、`text_box_height`、`text_text_overlap`、`sample_text_leak`、`adjacent_variant_repeat`、`editable_ratio`、`slide_count` 等）的 `fix` 在 `ppts_vi/qc.py` 的 `FIX_HINTS`；内容/几何问题改 outline（文案/版式），主题/版式层问题（如 `small_text`）不要靠缩字号，改 tokens 或换版式。

## 6. NEEDS_REVISION 回路（≤3 轮，不绕过）

1. 跑 `<引擎解释器> <包根>/skills/ppts-pptx/scripts/vi_build.py --pack <包目录> --outline outline.json --output out/deck.pptx --report out/report.json`（或宿主 G1 后自动跑）。
2. 退出码 2：读 `report.budget_issues[]` 或 `pages[].issues[]` 的 `code/slot/fix` → **改 outline 文案/条目数/换 `page_goal` 或 `layout`** → 重跑。先用 `--check-only` 预检省渲染。
3. 退出码 0 且 status=PASS/PASS_WITH_WARNINGS：进入 `ppts_render` 逐页 PNG 复核（配色/构图/层级/溢出）。
4. 退出码 1（FAIL）：读 `structural.fatal[]` 的 `kind/message/fix`；引擎契约错误看 `error`；不要用 `--lenient` 蒙混（lenient 只用于诊断，产物仍需过门）。
5. **3 轮仍不过**：停下让用户处理（补素材/缩范围/换模板包）；不得绕过预算或改小字号。流水线里 `ppts_job action=plan` 重提修订后的 outline；任务流按 blockers 修生成脚本/outline 后重试。

## 7. `ppts_job action=plan`（模板包工单）

- 页面对象字段：`title`（必填）、`bullets[]`、`purpose`、`pageType`（= `page_goal` 别名）、`pageRole`/`page_role`（cover/section/closing；其余 = content）、`layout`、`slots`（对象，序列化 ≤20KB）、`id`。
- 必填 `visualDirection`（非空字符串）；可选 `summary`。G1 批准前必须已 `action=plan`（`ppts_job action=get` 看 `nextAction`）。
- 模板包工单的规划工单要求：`page_role` + 内容页 `layout`（从模板包 layouts 选）+ `slots`（按框架页/版式槽位 schema）；`page_goal` 可写进 `pageType`。提交 `action=plan` → `action=complete` 回执 → 停下等 G1；**不要自己生成 PPTX**。
- 任务流（`ppts_task`）的大纲字段仍是 `{id,title,purpose,bullets,pageType}`（模板任务是否走任务桥由 Brief 的「任务 ID」决定）；`action=outline` 后立即停，确认后核对 `confirmedOutlineVersion`。

## 8. 用户模板包 CLI（`user_pack.py`，需引擎解释器）

对象：`<DSH_HOME>/super-ppts/user-packs/<id>/`（id 满足 `^[a-z0-9-]+$`）。子命令（stdout 末行输出 JSON；退出码 0=ok，2=业务/校验错误 `{ok:false,error,code}`，1=未预期异常）：

| 子命令 | 参数 | 产物 / 返回 |
|---|---|---|
| `convert` | `--pptx <上传.pptx> --out-dir <目录> --id <id> --name <名称> [--description ..] [--scenario ..] [--tags a,b] [--no-thumbs]` | 转换包（base/context/meta/layouts?/samples?/thumbs?）；返回 `{ok,review}` |
| `copy` | `--from <内置包目录> --out-dir <目录> --id <id> [--name <名称>]` | 复制内置包为用户包；返回 `{ok,review}` |
| `review` | `--pack <目录>` | 审校视图载荷 `{ok,review}` |
| `patch` | `--pack <目录> --patch <patch.json 或 ->`（`-` = stdin） | 保存审校修改；返回 `{ok,review}` |
| `verify` | `--pack <目录>` | 渲染门 + 对比度校验 `{ok,verify}` |

- **review JSON 要点**：`pack{id,name,description,scenario,tags,accent,darkMode,kind:copy|converted,copiedFrom,layouts,frameworkRoles}`、`palette{background,surface,ink,muted,border,accent,accent-text,on_primary,success,warning,danger}`、`typography{heading,body,cjkFallback}`、`header[]`、`locks[]/lockFields[]`、`framework[{role,referenceSlide,thumb,slots[{id,name,shapeIndex,objectId,maxChars,required,fontSize,bounds,placeholder}]}]`、`contrast{ok,ratios,min}`、`editable{paletteKeys,lockFields}`。
- **patch JSON**（字段均可选，只传要改的）：`{name,description,scenario,tags[], palette{...只改变更键}, typography{heading,body,cjkFallback}, locks[]（全量替换：colors.background/typography/colors.accent）, slots[{id,name,maxChars,required}]}`。改 palette/typography **只影响新生成的内容页**（core 版式 atom_styles），框架页原型（base.pptx）不变；palette 里改的是语义键（`background/surface/ink/muted/border/accent/accent-text/on_primary/success/warning/danger`），非法色 `bad-request`。
- **verify**：`{ok,verify:{ok,status:PASS|FAIL,fatal[],warnings[],fatalCount,warningCount,contrast{...}}}`；改色后先 verify 再生成。
- 宿主侧（面板/接口）：`packs.list/get/copyBuiltin/fromTemplate/patch/verify/delete`；`ppts_templates detail` 对用户包返回 `template(source=user,kind=custom-pack)+pack+path`；`brief.templateSource='custom'` 的 Job 由宿主跑同一 `vi_build.py --pack <user-packs/<id>>`。
- 转换包启发式：首张 cover、末张 closing（>1 张）、最稀疏大字页 section；每个非空文本框变槽位（cover: title/subtitle/kicker/meta；section: number/title；closing: title/subtitle/body/meta；其余 textN）；槽位名由启发式推断，**写 outline 前先读 `pack.frameworkSlots`**。不覆盖用户虽有转换包的契约路径（`ppts_contract` 只对未转换上传模板）。

## 9. Build Mode 兜底（何时离开模板包）

- 内置包覆盖不到的特殊页（自定义架构图、复杂图示、自由构图）与用户明确要求 Build Mode 自由设计时：写 Python 生成脚本，走原七步工作流（[../SKILL.md](../SKILL.md) §5、[content-and-api.md](content-and-api.md)）；不要硬把版式库扳弯去表达它。
- 模板包任务中若某页路由失败且换 goal/layout 都不合适，经用户同意可将该页改为 Build Mode 单独生成后合并，或拆成独立 deck；在交付说明留痕。
- 2.3.3 新增包 id：`builtin-consulting`、`builtin-annual-report`、`builtin-career-review`、`builtin-sales-proposal`、`builtin-portfolio`（构建完成后由 `ppts_templates` 可见）。行业↔模板包见 [domain-paradigms.md](domain-paradigms.md)。
