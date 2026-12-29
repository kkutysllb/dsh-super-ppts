# 配色与主题（color & theme）

> 用途：7 角色色板怎么定、和 `context.json` 怎么对齐、深色与对比度怎么校正、21 主题/231 外观（2.3.3）怎么选、品牌改色走哪条链。
> 配套：[shared/design-tokens.md](../../shared/design-tokens.md)（双线红线/对比度）、[accessibility-and-legibility.md](accessibility-and-legibility.md)、[template-pack-and-outline.md](template-pack-and-outline.md)、[../SKILL.md](../SKILL.md) §4。

## 1. 7 角色色板（与 `context.json` / tokens 对齐）

一个主题先定 7 个角色（+ 2 个派生角色），其余颜色由它们派生：

| 角色 | tokens.json（`palette`） | context.json | 用途 | 取值口径 |
|---|---|---|---|---|
| 背景 background | `bg` | `semantic_roles.background` | 页面底色 | 浅色近白、深色近黑（见 §3） |
| 表面 surface | `surface` | `semantic_roles.surface` | 卡片/浮层/面板 | 与 bg 至少 1 级明度差（浅色可纯白） |
| 墨色 ink | `ink` | `semantic_roles.ink` | 标题/正文主字 | 对 bg ≥7:1（目标），绝对下限 4.5:1 |
| 弱化 muted | `muted` | `semantic_roles.muted` | 次要文字/图注 | 对 bg ≥4.5:1；不用浅灰正文 |
| 边框 border | `border` | `semantic_roles.border` | 分隔线/卡片描边 | 非文本对象对相邻色 ≥3:1（必要时） |
| 强调 accent | `accent`（文字用 `accent_text`） | `semantic_roles.accent` / `accent-text` | 高亮/强调 | 每页最多 1 处高亮；作为文字时用 `accent_text` 对 surface ≥4.5:1 |
| 主色上文字 on_primary | `on_primary` | `colors.on-primary` | 压在 accent/primary 色块上的字 | 白或深色取对比更高者，≥4.5:1 |
| 主色 primary（派生） | `primary` | `colors.primary` / `semantic_roles.data-series-1` | 主品牌色/系列 1 | 默认 = accent 或独立主色 |
| 语义色（派生） | `semantic_roles.success/warning/danger`（+ 可选 info） | `semantic_roles.success/warning/danger` | 只表意 | 成功/达成、警示/进行中、风险/下降；**不作装饰色** |
| 数据系列（派生） | `semantic_roles.data-series-1..6` | 同名 | 图表系列 1–6 | 全片同实体锁同色；系列色对 bg ≥3:1（目标 ≥4.5:1） |

- tokens 的 `palette` 可只写简写键（`primary/accent/accent_text/on_primary/bg/surface/ink/muted/border`），`ppts_vi/theme.py` 的 `tokens_to_context` 会补成完整 `semantic_roles` 与 `colors`（`colors.primary/on-primary/secondary/accent-text`）。
- `context.json` 的 `locks` 可锁字段：`colors.background`、`colors.accent`、`typography`；被锁字段在模板包生成时按模板原值渲染。
- 强调色的「文字版本」（`accent_text`）与「色块版本」（`accent`）分开：深色底上 accent 作文字常 <4.5:1，必须用 `accent_text`（内置包 P0 实测蓝 #3B5FD9 在深藏蓝上仅 3.83 → 用 #9DB4FA）。

## 2. 60-30-10 与用量纪律

- **60%** 背景/留白（bg）；**30%** 表面/中性层（surface、边框、正文墨色）；**10%** 主色+强调（primary/accent）。
- 强调色**每页最多 1 处**（一个结论指向的柱/线/数字/关键词）；语义色只表意，不抢占 accent 角色。
- 单色阶梯：同一色相用明度阶梯（浅→深）表达顺序/强度，不引入彩虹色阶；发散数据用双色 + 中性中点。
- 深浅两套只选一套贯穿全片；只允许小幅变化（封面/章节页可深色，正文浅色需在 tokens/context 中显式声明），不允许中途换主题。
- 配色数控制：页面用色以 `C` 字典/主题 token 收敛，`check_typography.py --max-colors 4` 作为机检门（颜色角色少而稳定；图表系列色不全部上屏）。

## 3. 深色端值与对比度自动校正

- **深色端值**：背景用近黑（#0B0B0F–#141414 或品牌深色如 #1B2F57），正文用近白（#FFFFFF/#F5F1E8）；不用纯黑纯白大面积硬碰硬，但正文/背景对比优先。
- **不要把浅色主题的语义色/系列色直接搬到深色底**：深色上用浅色变体（如金融深色盘 success #4ADE80、warning #FBBF24、danger #FB7185）；浅色上用深色变体。
- **阈值**：正文/图注 ≥4.5:1；大字（≥18pt 或 ≥14pt 粗体）≥3:1；图形/图标/边框对相邻色 ≥3:1；投影场景目标正文 ≥7:1。
- **自动校正机制**（`ppts_vi/variants.py`，纯确定性、最多 60 步）：
  - `ensure_contrast(color, against, minimum=4.5)`：逐步向「远离背景明度」的方向混色，直到达标；
  - `ensure_accent_foreground(accent, preferred)`：白/深字都不到 4.5 的「死区」色，微调 accent 明度到最近可读带并返回 `(accent, on_primary)`；
  - `pick_on_primary(accent, preferred)`：accent 上的前景取白/深对比更高者；
  - `theme.contrast_ratio(a, b)`：WCAG 2.x 相对亮度公式（报告/门共用）。
- **新工具 `ppts_theme`**（真源 `src/theme.ts`）：入参 `{brandColor?: '#RRGGBB'（只收 6 位 hex）, industry?: '商务|金融|科技|教育|政务|医疗|制造|消费|能源|学术|营销|法律'（缺省商务）, mood?: '克制|活力|科技|温暖|庄重'（缺省克制）, dark?: boolean（缺省 false）, name?: string, seed?: integer 0–9999（缺省 0，只微调数据系列色相）}`。成功返回 `{ok:true, message, tokens, palette:[{role,hex}…18 项], contrast:[{pair,fg,bg,ratio,min,pass}…18 对], notes:string[], adjusted:boolean, css:':root{--ppts-color-bg:…}'}`；失败 `{ok:false, code:'bad-args'|'contrast-failed', message, notes}`。它按品牌色生成与 tokens.json 同 schema 的 tokens（id/name/description/scenario/tags/accent/dark_mode/palette/semantic_roles/typography/type_scale/decoration），自动校正正文 ≥4.5、大字/图形 ≥3；`adjusted:true` 时 `notes` 记录被微调项（品牌色极端时 primary 会被调）。`tokens` 可直接喂给 `ppts_vi.theme.tokens_to_context`。生成后先读 `contrast` 里 `pass:false` 的项与 `notes`，确认可接受再用；`contrast-failed` 说明品牌色无法在不失真的前提下达标，需换品牌色或人工裁决。
- 对比度必须在**渲染 PNG**上抽查（投影仪会洗淡中间调；浅灰正文、<400 字重、纯红/纯绿小字是高风险）。

## 4. 21 主题 / 231 外观选用表（2.3.3：16 现有 + 5 新增）

21 个基模板（tokens 真源 `assets/themes/<id>.tokens.json`：16 个现有 + 5 个 2.3.3 新增）+ 每基 10 个派生变体（3 颜色 × 7 行业 = 210）= **231 套外观（目录）**。另含 `builtin-consulting` 等 5 个新增基包（发布构建后 `ppts_templates action=list` 可见）。

| 基模板 id | 名称 | 场景（meta.scenario） | 标签 | 明暗 | 首选场景 |
|---|---|---|---|---|---|
| `builtin-exec-review` | 高管经营汇报 | 季度汇报 / 经营复盘 | 商务/数据/克制 | 深色 | 经营复盘、管理汇报、咨询方案 |
| `builtin-weekly-report` | 工作周报 | 周报月报 / 述职 | 职场/克制/列表 | 浅色 | 周报月报、述职、项目例报 |
| `builtin-bp-roadshow` | 融资路演 | 融资路演 / 商业计划 | 商务/增长/深色 | 深色 | BP、融资路演、招商 |
| `builtin-product-launch` | 产品发布 | 产品发布 / 对外宣讲 | 品牌/发布/大图 | 深色 | 产品发布、对外宣讲、大会 keynote |
| `builtin-academic` | 学术答辩 | 开题 / 毕业答辩 | 学术/严谨/规范 | 浅色 | 答辩、开题、科研汇报 |
| `builtin-teaching` | 教学课件 | 教学课件 / 培训 | 教育/图示/渐进 | 浅色 | 培训课件、工作坊、科普 |
| `builtin-tech-sharing` | 技术架构分享 | 技术分享 / 方案评审 | 科技/架构/图示 | 浅色 | 技术分享、架构评审、方案评审 |
| `builtin-engineering` | 工程项目汇报 | 工程项目 / 制造业汇报 | 工程/进度/蓝图 | 深色 | 工程进度、制造业汇报、项目复盘 |
| `builtin-healthcare` | 医疗健康 | 健康科普 / 医疗行业 | 医疗/柔和/科普 | 浅色 | 医疗/健康科普、临床汇报（保守） |
| `builtin-government` | 政务汇报 | 政务汇报 / 党建宣讲 | 政务/庄重/规范 | 浅色 | 政务汇报、专项工作、政策宣讲 |
| `builtin-ecommerce` | 电商大促复盘 | 电商运营 / 大促复盘 | 电商/数据/节奏 | 深色 | 电商运营复盘、大促战报 |
| `builtin-marketing` | 市场营销方案 | 营销提案 / 活动策划 | 品牌/活力/渐变 | 浅色 | 营销提案、活动策划、品牌方案 |
| `builtin-esg` | 可持续 ESG | ESG 报告 / 可持续发展 | 绿色/披露/可信 | 浅色 | ESG/CSR 报告、数据年报 |
| `builtin-editorial` | 杂志编辑风 | 品牌故事 / 内容叙事 | 编辑/图文/叙事 | 浅色 | 品牌故事、文化叙事、内容专题 |
| `builtin-minimal` | 极简主义 | 设计 / 品牌调性 | 极简/留白/现代 | 浅色 | 设计提案、品牌调性、高留白演讲 |
| `builtin-dark-dashboard` | 深色数据大屏 | 数据大屏 / 运营监控 | 数据/深色/实时 | 深色 | 数据大屏、运营监控、实时看板 |
| `builtin-consulting`（2.3.3 新增） | 咨询解决方案 | 咨询方案 / 解决方案报告 | 商务/咨询/解决方案 | 浅色 | 咨询报告、战略/解决方案提案 |
| `builtin-annual-report`（2.3.3 新增） | 年度报告 | 年度报告 / 年度总结 | 商务/年报/年度报告 | 浅色 | 年报、数据叙事、年度复盘 |
| `builtin-career-review`（2.3.3 新增） | 述职竞聘 | 述职竞聘 / 年终总结 | 商务/职场/述职竞聘 | 浅色 | 述职、竞聘、年终总结 |
| `builtin-sales-proposal`（2.3.3 新增） | 销售方案 | 销售提案 / 客户方案 | 商务/销售/客户方案 | 浅色 | 销售提案、客户方案、报价 |
| `builtin-portfolio`（2.3.3 新增） | 作品集 | 作品集 / 个人简历 | 极简/作品集/个人简历 | 深色 | 作品集、个人品牌、简历 |

**变体（`variants.py`）**：

- **颜色变体（每基 3 个）**：`tone` 深浅反相——浅色基派生 `-dark`（深色版）、深色基派生 `-light`（浅色版）；`-vivid`（强调色色相旋转 +150°，保持亮度、自动重算 on_primary/accent_text）；`-calm`（柔和版：强调色与 muted 混合 35% 低饱和，其余按对比度自动校正）。深浅反相时 muted/success/warning/danger/accent_text 全部经 `ensure_contrast` 校正。
- **行业变体（7 个固定配色，每基一个）**：`-finance` 金融（深色）、`-tech` 科技（深色）、`-education` 教育（浅色）、`-government` 政务（浅色）、`-healthcare` 医疗（浅色）、`-consumer` 消费（浅色）、`-manufacturing` 制造（深色）。变体复用基包版式库（几何不变），只换主题 token 并追加行业 tag。
- **选用顺序**：先按场景/行业/风格/明暗选基包（`ppts_templates action=detail` 看 `pack`、`tags`、`scenario`、`darkMode`；或 `action=recommend` 按 `{scenario?, industry?, audience?, tone?, dark?, limit?}` 拿确定性 Top N 推荐与 `reasons[]`；limit 1–5 缺省 3，返回含 `gaps[]` 提醒还缺哪些决策信息）→ 再按用户品牌调性决定是否选行业/颜色变体（品牌 VI 色优先于变体预设，但需重算对比度）→ 用户明确要自由设计时才切 Build Mode。
- **2.3.3 新增包 id**：`builtin-consulting`（咨询/战略提案）、`builtin-annual-report`（年报/数据叙事）、`builtin-career-review`（述职/竞聘）、`builtin-sales-proposal`（销售/方案报价）、`builtin-portfolio`（作品集/个人品牌）。以 `ppts_templates action=list` 实际注册表为准（构建完成后出现）。

**8 套行业参考色板**（经 WCAG 验算，改色起点；实际内置 tokens 以 `assets/themes/*.tokens.json` 为准）：

| 行业 | scheme | bg | surface | ink | muted | primary | accent | 主要对比（ink/bg · muted/bg） |
|---|---|---|---|---|---|---|---|---|
| 科技/SaaS | light | #F6F8FB | #FFFFFF | #0E1B2A | #526173 | #1D4ED8 | #0F766E | 16.33 · 5.95 |
| 金融/投资 | dark | #0F1B2D | #18273D | #F5F1E8 | #A9B4C4 | #C9A227 | #E8C766 | 15.33 · 8.24 |
| 医疗/健康 | light | #F5FAF9 | #FFFFFF | #0F2A2E | #4B6166 | #0E7C86 | #A14A0A | 14.32 · 6.22 |
| 教育/培训 | light | #FFF9F0 | #FFFFFF | #2B1B12 | #6B5546 | #B23A22 | #1F5F8B | 15.82 · 6.66 |
| 政务/公共 | light | #F6F7F9 | #FFFFFF | #1A1F2B | #4D5665 | #9F1D20 | #1D4E89 | 15.37 · 6.91 |
| 制造/能源/ESG | light | #F4F7F2 | #FFFFFF | #14231A | #4B5B4E | #1F6E43 | #8A5A00 | 15.12 · 6.69 |
| 消费/零售/电商 | light | #FFF8F5 | #FFFFFF | #26161A | #6A4F55 | #C2185B | #C2410C | 16.50 · 6.99 |
| 文化/创意/学术 | light | #F3EFE8 | #FBF9F4 | #1F1B16 | #5C5348 | #2F4858 | #A63A26 | 14.94 · 6.58 |

## 5. 品牌改色链路（改一处，全链生效）

**路线 A · 改内置/自建 tokens（生成模板包）**

1. 拿到品牌色（`brandColor`）与行业/气质 → `ppts_theme` 生成 tokens（带 `contrast` 报告与 `adjusted`）→ 把 `tokens` 写入 `skills/ppts-pptx/assets/themes/<id>.tokens.json`（唯一真源；字段参考 `exec-review.tokens.json` 与 `ppts_vi/theme.py`）。
2. 用引擎解释器重建：`<引擎解释器> <包根>/scripts/build-builtin-templates.py --only <id> --variants`（基模板 + 10 个派生变体 = 3 颜色 + 7 行业；8 道质量门含 contrast/theme ea 槽）。
3. 生成走模板包路径：`ppts_templates action=detail` 拿 `pack` → 写 outline → 宿主 `vi_build.py`（或 CLI）→ `ppts_render` 复核。
4. 若改的是已有内置 tokens，注意不要重命名既有 id（变体与 index 依赖）；变体复用基包版式，几何不变。

**路线 B · 用户模板包审校（不动内置）**

- 面板「复制为自定义」或「上传 .pptx 转为模板包」→ `user_pack.py review/patch/verify`（见 [template-pack-and-outline.md](template-pack-and-outline.md)）；`patch` 可改 `palette`、`typography`、`locks`、`slots`。
- **改色/改字体只影响新生成的内容页**（core 版式的 atom_styles），框架页原型（base.pptx）不变；改色后必须重跑对比度（`verify` 的 `contrast.ok`）与模板一致性/渲染验收。

**路线 C · 未转换上传模板（VI Build 契约路径）**

- 以模板 .pptx 为基底，按 `ppts_contract` 的 `levels[]` 排版；品牌色从模板实际 token/样例页抽取并写入生成脚本的 `C` 字典，不改模板框架页；新页复用同边距/字体/色彩角色/页脚语言（见 [review-and-delivery.md](review-and-delivery.md) VI Build）。

**HTML 线**：共享 `shared/design-tokens.md` 的语义色约定与对比度阈值；同一项目跨 PPTX/HTML 交付时用同一套色板语义（实体→色一致），但各按自身实现落地。

## 6. 禁止项（配色门会拦）

- 随机用色 / 每页换一套色；中途换主题。
- 无目的渐变/发光/阴影；强调色每页 >1 处；语义色当装饰色。
- 浅色语义色直接搬到深色底（或反之）；浅灰正文（muted 不达标）。
- 饼图/柱状每根不同色而无编码含义；彩虹色阶表示顺序数据。
- 只靠颜色区分正负/状态/系列（见 [accessibility-and-legibility.md](accessibility-and-legibility.md)）。
- 为塞内容降字号（应改文案/换版式）；同一 deck 混用多套标题字体。
