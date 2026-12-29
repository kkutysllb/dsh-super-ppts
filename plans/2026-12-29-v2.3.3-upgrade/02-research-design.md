# 演示文稿设计与叙事规范调研（2026）——references 与模板增补建议

- 报告：`plans/2026-12-29-v2.3.3-upgrade/02-research-design.md`
- 调研人：research-design（共享任务 task-2）
- 日期：2026-12-29（检索与核验日期；来源访问日期同）
- 范围：只读审计仓库现有 references / design-tokens / 模板数据模型 + 全网公开资料调研
- 约束：本报告之外未修改仓库任何文件；未运行构建、测试、安装；未执行 git 操作
- 版本语境：dsh-super-ppts v2.3.3 升级（Tree `tree-f59be0b352473d9b`）

> 阅读提示：文中 `[n]` 对应第 8 章「引用来源」；文件行号是 2026-12-29 仓库快照。
> 「槽位字数」统一按**中文全角字符当量**计：一个汉字/全角标点 = 1；英文、数字、空格按 0.5 计。

---

## 0. 执行摘要与审计结论

### 0.1 一句话结论

仓库现有的设计底线（`skills/shared/design-tokens.md`）与设计判断力（`skills/ppts-pptx/references/design-principles.md`、`domain-paradigms.md`）已经扎实，缺口不在「审美原则」，而在四层可直接执行的中间件：**叙事/场景选型 → 版式槽位与字数 → 图表与中文标注规则 → 可机检的数值门**。本报告把缺口补成 11 套场景序列、40 个版式原型、40+ 条图表/中文/无障碍规则、8 套已验算对比度的行业色板，并给出 `design-tokens.md` 的逐行修订补丁。

### 0.2 十条关键发现（按影响排序）

| # | 发现 | 证据/位置 | 建议动作（落点见第 7 章） |
|---|---|---|---|
| 1 | `design-tokens.md` 的字号下限「HTML 16px / PPTX 14pt」在 1920×1080 舞台上**不是同一物理大小**：1pt = 2px，14pt ≈ 28px；16px 仅≈8pt | `skills/shared/design-tokens.md:L39-L43` | 改用「pt ↔ px @2x」映射表；HTML 正文基准 32–36px（16–18pt），16px 仅留法务/脚注；见 §3.3 |
| 2 | 字重规范写「400 / 600 / 700」，但 PPTX 安全字体微软雅黑只有 300/400/700，600 不可达，会退化为伪粗或跳档 | `design-tokens.md:L24-L25`；微软雅黑字重事实（§3.1） | 修订为：PPTX 正文 400 / 强调 700；只有思源黑体/Noto Sans SC 体系才用 500/600；见 §3.7 补丁 |
| 3 | 「PPTX 行距 1.2–1.4」是**倍行距**，与 HTML 的 `line-height`（em 倍数）量纲不同；微软雅黑单倍行距本身已是约 1.3em，1.2 倍行距 ≈ 1.55em | `design-tokens.md:L35-L36` | 明确单位：HTML 长文 1.6–1.8、卡片/表格 1.5–1.6；PPTX 倍行距 1.15–1.35；不用「固定值」；见 §3.4 |
| 4 | 模板包已有 `narratives: Record<key,{title,pages}>` 与 `content_slots{maxChars,optional}` 机制，但仓库内**没有**任何场景页面序列内容；`domain-paradigms.md` 只覆盖 6 个领域 | `src/builtin-templates.ts:L68-L93`、`L87`、`L701-L719`；`skills/ppts-pptx/references/domain-paradigms.md:L1-L34` | 注入 11 套场景序列（§1.2），并扩为 16 个内置模板的 narratives/模板包 context；schema 见 §1.3 |
| 5 | 缺少图表选型决策树与反模式清单；现有仅一句「图表必须有明确结论与可读标签；标出处角注」 | `design-tokens.md:L64`；`design-principles.md:L36-L40` | 新建 `chart-selection.md`：FT 9 类 × Data Viz Project 7 功能 × 中文规范 + 19 条反模式；见 §2 |
| 6 | 中文数字与标点没有落到国标：千分位、百分数范围、年份缩写、全角/半角、1/4 字宽间距全靠个人判断 | `design-tokens.md:L26-L34` 未覆盖数字 | 引入 GB/T 15835-2011（数字用法）、GB/T 15834-2011（标点）、W3C clreq（1/4 汉字宽规则）；见 §3.5 |
| 7 | 2026 趋势可提炼为三条可用主题，但**不可**直接套到所有 deck：Pantone Cloud Dancer 11-4201（sRGB #F0EEE9）、Canva「Imperfect by Design」、Adobe 四主题；Behance 无独立官方年度报告 | [1][2][3][5][8][10] | 作为可选主题包/点缀，设 3 条主题路线（§4.2）；不做可读性妥协 |
| 8 | 无障碍只覆盖对比度与「不只靠颜色」；缺 WCAG 2.2 逐条映射、PPTX 的每页唯一标题/替代文本/阅读顺序/表头、自动动画暂停 | `design-tokens.md:L45-L51`、`L53-L58`；`review-and-delivery.md:L44` | 新建 `accessibility.md`，并入机检与交付门；见 §6 |
| 9 | 8 套行业色板（bg/surface/ink/muted/primary/accent/semantic×4/onPrimary/chart×6）均已验算：文本对 ≥ 4.69:1、图表色对 bg ≥ 4.06:1、按钮字对 ≥ 4.95:1；可直接作为 token 数据 | 本报告 §4.4、附录 A；对比度按 WCAG 相对亮度公式[37] | 落为 `palettes-2026.md` 或 template pack 的 `palette` 字段；见 §4 |
| 10 | 版式层没有「槽位 + 字数上限」目录，导致大纲阶段（`ppts_task outline` / Job `plan`）无法在生成前机检溢出 | `skills/pptx-pptx/references/content-and-api.md` 未含；模板包有 slots 但覆盖面窄 | 40 个原型每个给 slots 与 maxChars（§5），映射到 `pageType` 与模板 `goals`；见 §5.3 |

### 0.3 现有资产基线与缺口矩阵

| 领域 | 现有覆盖（文件:行） | 主要缺口 | 本报告章节 | 建议落点 |
|---|---|---|---|---|
| (a) 叙事与大纲 | `design-principles.md:L16-L31`（一页一论点、具体论断、禁用填充词）；`domain-paradigms.md` 6 领域弧线；`design-tokens.md` 无 | 无 SCQA/金字塔/Sparkline/AE/AIDMA 定义；无 11 场景页面序列；无行动标题检验；无会议决策型 deck | §1 | 新增 `narrative-frameworks.md`；扩 `domain-paradigms.md`；场景序列进模板 narratives |
| (b) 图表选型 | `design-tokens.md:L64`；`design-principles.md:L38`（无结论/标签不可读的图）；`design-principles.md:L72`（图注） | 无决策树、无反模式检测、无中文图表标签/数字/单位/来源写法、无 takeaway 公式 | §2 | 新增 `chart-selection.md`；在 `review-and-delivery.md` 加机检项 |
| (c) CJK 排版 | `design-tokens.md:L18-L43`（斜体、字重、1/4 间距、避头尾、挤压、行距、字级） | 字重量纲错误（600）；pt/px 不等价；无字号梯度表；无 GB/T 15835/15834；无字体栈分 OS/PPTX 安全字；无字重与字体嵌入边界；无孤字/换行细节 | §3 | 先改 `design-tokens.md`（§3.7 补丁）；新建 `cjk-typography.md` 存细则 |
| (d) 趋势与色板 | 无（内置模板有 16 个 accent 色，但无系统色板与对比验算） | 无 2026 趋势、无行业色板、无语义色规范（只有 5 条语义约定） | §4 | 新建 `palettes-2026.md`；模板包加 `palette` 字段 |
| (e) 版式原型 | 模板包 `content_slots`/`layouts`/`goals`、`frameworkRoles` 机制已有；`src/builtin-templates.ts:L54-L94` | 无原型目录、无槽位上限、无密度节奏与页面角色清单 | §5 | 新增 `layout-patterns.md`；作为模板包 slots 的「设计稿」 |
| (f) 无障碍/投影 | `design-tokens.md:L45-L51`（对比度、语义色、不只靠颜色）；`design-principles.md:L35-L48`；`review-and-delivery.md:L40-L44`（缺陷门） | 无 WCAG 2.2 SC 映射；无 PPTX 唯一标题/alt/阅读顺序/表头；无投影字号场景表；无自动动画/闪烁门；无 alt text 写法 | §6 | 新增 `accessibility.md`；扩 `review-and-delivery.md` 缺陷门与机检脚本 |

### 0.4 本报告的交付物清单

- 11 套场景页面序列模板：BP/投资人路演、咨询/解决方案报告、年终总结/述职竞聘、培训课件、学术答辩、科研汇报、产品发布、政务汇报、周报/月报、数据年报、品牌手册（§1.2）。
- 40 个版式原型（槽位 + 字数上限 + 布局要点，§5）。
- 8 套行业色板 + 完整 token JSON + 对比度验算值（§4、附录 A）。
- `design-tokens.md` 可直接落盘的修订补丁（§3.7）与 6 个新增 reference 文件提纲（§7.1）。
- 可直接实现的 schema 草案：narrative（§1.3）、chart spec（§2.5）、palette（§4.5）、layout prototype（§5.4）、机检规则伪代码（§2.6、§6.3）。

### 0.5 明确不做的事

- 不把 2026 趋势当成规范：趋势只作为可选主题/情绪参考，不覆盖对比度、字号、可读性红线。
- 不把需要商业授权的字体（方正、汉仪、造字工房等）设为默认；默认选开源可商用或系统安全字体。
- 不把营销腔、口号式大词写进模板（与 `design-principles.md:L26-L27` 一致）。
- 不替模板任务决定「自由设计 vs 套模板」；契约/模板优先的纪律保持不变。

---

## 1. 叙事与大纲框架

### 1.1 框架速查：从「思考结构」到「页面结构」

下表把 18 个常用框架压成同一张表。前 8 个是**全篇骨架**，后 10 个是**场景骨架**；「页面转译」一列直接对应第 5 章版式原型 id。

| 框架 | 核心结构 | 用在哪 | 页面级转译（原型 id） | 来源 |
|---|---|---|---|---|
| SCQA / SCR | Situation（共识事实）→ Complication（变化/冲突）→ Question（由冲突自然引出）→ Answer（全篇主张）；SCR 为 S→C→Resolution | 开篇、执行摘要、咨询/决策型 deck 的前 2–3 页 | `problem`（S+C）→ `exec-summary`（A 前置）；Answer 上升为全篇 governing thought | [23][24] |
| 金字塔原理（Minto） | 结论先行、以上统下、归类分组、逻辑递进；同层尽量 MECE；每组上层是下层的概括；每层过「So what?」 | 全篇结构、章节结构、执行摘要 | 章节页标题=章节结论（`section`）；内容页标题=本页结论（`assertion-evidence`）；执行摘要=3 条结论（`exec-summary`） | [23] |
| 行动标题（Action Title） | 每页标题是一个完整断言句：对象 + 指标/动作 + 变化/含义；不是主题词；≤2 行 | 所有内容页标题 | `assertion-evidence`、`chart`、`kpi-row`、`case` 的 `title` 槽位；示例见 §1.1.2 | [23][25] |
| Assertion–Evidence | 断言式标题（完整句）+ 视觉证据（图/表/照片/示意图）代替要点列表；研究表明更利于理解与记忆 | 科研、工程、技术、数据密集页 | `assertion-evidence`；标题区 1 句 + 证据区占 60–75% 高度 | [26][27] |
| Sparkline（Duarte） | 交替「What is（现状）」与「What could be（未来）」的张力曲线；至少 2–3 个来回；以 New Bliss（更好的新状态）+ 明确行动收尾；受众是主角，演讲者是向导 | 产品发布、愿景型演讲、动员型汇报 | `problem`/`chart`（what is）↔ `thesis`/`solution`/`roadmap`（what could be）交替；`cta` 收尾 | [20] |
| Presentation Zen（Reynolds） | 克制（Restraint）、简洁（Simplicity）、自然（Naturalness）；幻灯片是辅助不是文档；一页一观点；高视觉质量 | 所有 deck 的视觉纪律；发布会/培训/演讲 | 每页一个视觉锚点；去非数据墨；大字大图；详细内容进讲稿/附录 | [21][22] |
| AIDMA / AISAS | AIDMA：注意→兴趣→欲望→记忆→行动；AISAS（电通，2005）：注意→兴趣→搜索→行动→分享（互联网购买） | 产品发布、营销/品牌、获客方案 | `cover`/`thesis`（A）→ `problem`（I）→ `solution`/`case`（D）→ `big-number`/`kpi-row`（M 锚点）→ `cta`（A）；AISAS 加 `appendix`（Search 信息）与 `cta`（Share） | [28][29] |
| 问题–方案–证据（PSE） | 量化问题（痛点/损失）→ 方案机制（为什么有效）→ 可验证证据（数据/案例/试点）→ 请求/下一步 | 解决方案报告、BP、政务项目、B2B 销售 | `problem` → `solution` → `assertion-evidence`/`case`×2–3 → `pricing`/`ask`（或 `cta`） | —（通用实践，与 [23][34] 一致） |
| 会议决策型 deck（Decision Deck） | BLUF（Bottom Line Up Front）：开场即给「要拍板什么 + 建议」；选项 × 准则 × 风险；推荐；批准后的资源/时间/变化；数据进附录；常与 pre-read 备忘录同构 | 管理层经营会、投委会、评审会、立项会 | `exec-summary`（含 decision requested）→ `comparison`/`matrix`（选项）→ `risk` → `roadmap`/`pricing`（资源）→ `appendix`（备查） | [36][34] |
| PR/FAQ（Working Backwards，Amazon） | 从客户价值倒推：先写假想的发布稿（客户得到什么）+ 外部 FAQ（客户关切）+ 内部 FAQ（投入/风险/依赖），再决定是否做 | 产品立项、方案评审、投委会材料 | `cover`/`thesis`（发布稿标题）→ `problem` → `solution` → `case`/`kpi-row`（客户收益）→ `faq` 等价于 `appendix`+`risk` → `pricing`/`roadmap`（内部 FAQ） | [34][35] |
| 产品发布会 keynote | 一句话 headline → 现状痛点 → 新可能 → 3 个记忆点（三法则）→ demo → 证据 → 价格/上市/CTA；一页一图、少字大图 | 产品发布、年度大会、品牌发布会 | `cover` → `problem`（what is）→ `thesis`（what could be）→ `assertion-evidence`×3 → `big-number` → `comparison` → `demo`（可用 `two-col` 留白+截图）→ `pricing` → `cta`；备份进 `appendix` | [30][31][32] |
| 培训课件（Gagné 九事件） | 吸引注意→告知目标→激活先验→呈现内容→引导学习→引出表现→给予反馈→评估表现→促进保持与迁移 | 培训、工作坊、内部赋能 | `problem`/`thesis`（注意）→ `objectives` → `three-cards`/`case`（先验）→ `assertion-evidence`/`process`（内容）→ `activity`（表现+反馈）→ `exec-summary`（小结）→ `activity`（迁移）→ `references` | [43] |
| 学术答辩 / IMRaD | IMRaD：Introduction–Methods–Results–Discussion（+ Abstract/References）；答辩另加封面、目录、贡献、局限、未来工作、Q&A | 学位答辩、开题/中期、会议报告 | `cover` → `agenda` → `problem`/`thesis`（背景与 gap）→ `process`（方法）→ `chart`×N（结果）→ `pyramid`/`matrix`（讨论）→ `thesis`（贡献/局限）→ `references` → `appendix` → `thankyou` | [44][27] |
| 科研汇报（组会/基金） | 同上 IMRaD 的变体：研究问题→前人工作与 gap→方法→结果（含稳健性/失败案例）→结论→下一步；基金版加立项依据、研究计划、预期成果、风险备选 | 组会、学术会议、基金申请 | `cover` → `thesis`（问题）→ `assertion-evidence`（gap）→ `process`（方法）→ `chart`×2–3 → `table`（参数）→ `thesis`（结论）→ `roadmap`（下一步/研究计划）→ `kpi-row`（预期成果）→ `risk` → `references` | [44][27] |
| 周报/月报（WBR 式） | BLUF：本周期结论 → 指标 vs 目标 → 偏差原因 → 决策/求助 → 下一步；结构与字段每期固定，便于扫读 | 周报、月报、经营例会 | `exec-summary`（3 句结论）→ `kpi-row`（状态灯+环比）→ `chart`（月报）→ `assertion-evidence`（重点进展）→ `risk`（阻塞/ask）→ `roadmap`（下周计划）→ `appendix`（明细） | [36][48] |
| 数据年报/数据叙事 | 章节化 + 每页一个 takeaway chart；标题=最值得记住的一句；副标题=口径/时间/单位；来源、注释、替代描述齐全 | 年报、ESG/CSR 报告、年度数据复盘 | `data-cover` → `exec-summary`（5 个年度 takeaway）→ `section`×3–5 → `chart`/`big-number`×N → `case` → `chart`（目标 vs 实际）→ `references`/`appendix` | [16][14] |
| 政务汇报 | 依据/背景（文件、上级部署）→ 工作举措 → 成效（数据）→ 问题与不足 → 下一步 → 请求事项；来源透明、克制用色 | 政务汇报、党建/专项工作、公共部门项目 | `cover` → `exec-summary` → `problem`（依据）→ `process`（举措）→ `kpi-row`（成效）→ `case`/`chart` → `risk`（问题）→ `roadmap`（下一步）→ `ask`（请求事项）→ `appendix` | `domain-paradigms.md:L29-L34`；[41] |
| 品牌手册（Brand Book） | 品牌策略/故事 → Logo 规范 → 色彩 → 字体 → 图像/图形 → 语气 → 应用 → Do/Don't → 资产与授权 | 品牌手册、VI 手册、设计系统展示 | `cover` → `thesis`（品牌定位）→ `section` → `brand-logo` → `brand-color` → `brand-type` → `brand-voice` → `brand-application`×3–5 → `references`（资产/授权）→ `appendix` | [47] |

#### 1.1.1 框架选择逻辑（写进 Skill 的决策规则）

```text
if 受众要「拍板/批准」:          会议决策型 deck（BLUF + 选项 + 推荐 + 资源 + 风险）
elif 受众要「被打动/记住一个新产品」: 产品发布 keynote（Sparkline + 三法则 + demo + CTA）
elif 受众要「被说服相信一个判断」:   金字塔/SCQA + 行动标题 + Assertion–Evidence
elif 受众要「学会做一件事」:         培训课件（Gagné 九事件 + 练习 + 反馈）
elif 受众要「相信一个研究发现」:     学术答辩/科研汇报（IMRaD + 一页一主图 + 引用）
elif 受众要「快速掌握状态并行动」:   周报/月报（BLUF + KPI vs 目标 + 阻塞 + 下一步）
elif 受众要「系统理解一组事实」:     数据年报（章节化 + 一图一结论 + 口径）
elif 受众要「按规范使用品牌」:       品牌手册（规范 + 示例 + do/don't）
else:                              PSE（问题–方案–证据–行动）兜底
```

#### 1.1.2 行动标题：公式、检验与常见反例

**公式**（三选一，按信息类型）：

- 变化型：`[对象] + [指标] + [变化/幅度] + [原因/含义]` → 「华东贡献 62% 增量，Q3 收入同比 +18%」
- 判断型：`[对象] 的 [指标] [高于/低于/等于] [参照]` → 「试点店人效比对照店高 1.8 倍」
- 建议型：`应 [动作] 以实现 [结果]（[约束]）` → 「应先攻华东连锁，18 个月可覆盖 5,000 店」

**五项自检**（可直接做成大纲机的 WARN）：

1. **So what**：标题是否说明了「这意味着什么」，而不是「这页讲什么」？
2. **可反驳**：是否是一个有证据支撑、可被证伪的断言？（「收入情况」不可反驳，「华东是本季增量主引擎」可）
3. **完整句**：有主语与谓语/变化词；避免名词堆叠。
4. **前置**：结论词尽量在标题前半句；读者只看标题也能拿走意思。
5. **克制**：≤24 个中文字符当量、≤2 行；不用感叹号、问号（设问页除外）、营销大词。

**反例 → 改写**：

| 反例（主题词） | 改写（行动标题） |
|---|---|
| 各区域收入情况 | 华东贡献 62% 增量，Q3 收入同比 +18% |
| 用户留存分析 | 次月留存升至 41%，新手引导改版贡献 6 个百分点 |
| 项目进展汇报 | 里程碑 3/5 按期，支付网关联调延期 2 周 |
| 竞争力分析 | 在连锁门店场景，我们的盘点速度是对手的 5 倍 |
| 风险提示 | 若华东扩张推迟 1 季度，全年收入将少 8% |
| 研究背景 | 现有方法在长尾类别上 F1 下降 23%，这是本文要解决的问题 |

**标题 lint 草案**（JS 伪代码，供大纲/生成阶段 WARN；不替代判断）：

```js
const TOPIC_WORDS = ["情况","分析","概述","简介","介绍","汇报","总结","展示","分享","思考","研究","说明","方案"];
function lintActionTitle(t) {
  const w = [];
  if (t.length > 24) w.push("TITLE_TOO_LONG");
  if (TOPIC_WORDS.some(k => t.replace(/[\s\p{P}]/gu, "").endsWith(k) || t === k)) w.push("TITLE_TOPIC_NOT_ASSERTION");
  if (!/[增长降升跌超高低达贡献占亏盈提改扩缩增减压省，,；;：:%↑↓→]/.test(t)) w.push("TITLE_NO_CLAIM");
  if (/[!！]{1,}/.test(t)) w.push("TITLE_EXCLAMATION");
  return w;
}
```

说明：正则只用来提醒「可能是主题词/过长/无断言」，最终由模型/人复核；`ask`/`cta`/`thankyou`/`cover` 页豁免「可反驳」检查。

---

### 1.2 按场景的页面序列模板

约定：`id` 对应第 5 章版式原型；`[必]` 必选、`[选]` 可选（按时长/受众删减）；「行动标题示例」是占位，不是固定文案；页面预算按 16:9、每页 45–90 秒估算。场景序列可直接作为模板包 `narratives[key].pages` 的候选值（见 §1.3）。

#### S1 · BP / 投资人路演（映射 `builtin-bp-roadshow`，10–12 页，5–8 分钟）

| # | 布局 id | 这一页要完成的沟通任务 | 行动标题示例（占位） |
|---|---|---|---|
| 1 | `cover` | 项目名 + 一句话定位 + 轮次/金额 + 团队/日期 | 「XX：让门店盘点从 2 天缩短到 10 分钟」 |
| 2 | `problem` | 用 1 个量化痛点建立 urgency（谁、多痛、多大） | 「600 万门店每年因盘点损失 120 亿元」 |
| 3 | `solution` | 产品是什么、怎么解决；一图讲清机制 | 「手机扫一扫，10 分钟完成全店盘点」 |
| 4 | `assertion-evidence` | 为什么是现在（成本/技术/政策拐点） | 「AI 视觉成本 3 年降 90%，规模化拐点已到」 |
| 5 | `kpi-row` | Traction：收入/客户/留存/毛利，3–4 个数字 | 「12 个月签下 86 家连锁，NDR 达 132%」 |
| 6 | `competitive` | 竞争格局与我方位置（2 轴或对比表） | 「在连锁门店细分，我们速度 5 倍且按店收费」 |
| 7 | `matrix` | 商业模式/护城河（为何难复制） | 「数据 + 门店网络形成双边飞轮」 |
| 8 | `roadmap` | 里程碑与资金用途（18 个月） | 「本轮 60% 资金用于华东扩张，18 个月覆盖 5,000 店」 |
| 9 | `team` | 为什么是你们（相关经验，不堆履历） | 「连续创业者 + 零售 CI 老将，平均 12 年行业经验」 |
| 10 | `pricing` | 融资条款/估值/资金用途（可与 roadmap 合并） | 「融资 3,000 万元，出让 12%，18 个月盈亏平衡」 |
| 11 | `cta` | 明确下一步（进数据室/约下次会/试点） | 「下周开放数据室，30 天内完成尽调」 |
| 12 | `thankyou` | 收尾与联系方式（[选]） | 「谢谢，期待与您一起把盘点变成 10 分钟」 |

要点：控制 10 页左右（Kawasaki 10/20/30：10 页、20 分钟、≥30pt）[32]；每页预判一个投资人反对理由并回答；字体下限 30pt 仅指发布会/路演投影，若同时在电脑阅读可保留 appendix。

#### S2 · 咨询 / 解决方案报告（映射 `builtin-exec-review` 或新增 `consulting`，12–20 页，20–30 分钟）

| # | 布局 id | 这一页要完成的沟通任务 | 行动标题示例（占位） |
|---|---|---|---|
| 1 | `cover` | 项目名、客户、日期、保密标识 | 「XX 集团供应链提效诊断与方案」 |
| 2 | `exec-summary` | SCQA 的 Answer 前置：3 条结论 + 收益/投入 + 请求 | 「库存周转可从 4.2 提至 6.5 次，需 6 个月与 800 万投入」 |
| 3 | `agenda` | 阅读地图（[选]；≤5 章） | 「本次汇报分三部分：诊断、方案、落地」 |
| 4 | `problem` | S+C：背景一致事实 + 冲突/变化，量化缺口 | 「需求波动加大，现有补货模式让缺货率升至 12%」 |
| 5 | `pyramid` | 根因/关键洞察（MECE 拆解，3 层内） | 「缺货高企的根因是预测颗粒度与补货周期错配」 |
| 6 | `solution` | 方案总览/机制图（先讲整体，再讲细节） | 「预测—补货—履约三段联动，周转提升 55%」 |
| 7–9 | `assertion-evidence` ×2–3 | 证据链：benchmark / 案例 / 测算（每页一个证据） | 「三家同行试点显示：周转 +1.8 次，缺货率 -5 个百分点」 |
| 10 | `comparison` | 选项对比（准则 × 方案）+ 推荐 | 「自建 vs 外采：自建 18 个月回本，且保留数据资产」 |
| 11 | `roadmap` | 实施路线（3 阶段、里程碑、责任人） | 「90 天试点、6 个月推广，Q4 完成全网切换」 |
| 12 | `risk` | 关键风险与应对（3 条，含前置条件） | 「最大风险是门店执行，需区域经理纳入考核」 |
| 13 | `pricing` | 投入产出/商务条款/下一步（或 `cta`） | 「总投入 800 万，年化收益 1,600 万」 |
| 14 | `appendix` | 测算明细、口径、原始数据 | 「附录：测算假设与敏感性分析」 |

要点：章标题也应是结论；每页标题=断言；执行摘要 3 条结论，每条配一条证据；决策会版本在 `exec-summary` 首行写「请求批准：…」，并把 `comparison`/`risk` 前移。

#### S3 · 年终总结 / 述职竞聘（映射 `builtin-exec-review`/`builtin-weekly-report`，10–14 页，10–15 分钟）

**A. 年终总结/述职**

| # | 布局 id | 这一页要完成的沟通任务 | 行动标题示例（占位） |
|---|---|---|---|
| 1 | `cover` | 周期、姓名/岗位、部门、日期 | 「2026 年度述职：把交付周期缩短一半」 |
| 2 | `exec-summary` | 3 个年度结论/关键数字（先给判断） | 「全年交付 38 个项目，准时率从 72% 升至 91%」 |
| 3 | `kpi-row` | 全年目标 vs 实际（3–5 个 KPI，含未达标） | 「4 项达标、1 项未达：客户续约率 84%（目标 90%）」 |
| 4 | `chart` | 核心业务趋势（收入/效率/留存，一张主图） | 「交付周期连续 3 个季度下降，Q4 触底 11 天」 |
| 5 | `case` | 年度代表项目 1：挑战→动作→结果（数字） | 「重构审批流，让大客户上线从 6 周压到 2 周」 |
| 6 | `case` | 代表项目 2（或 `assertion-evidence` 方法论沉淀） | 「把复盘模板产品化，复用到 12 个项目」 |
| 7 | `problem` | 不足与反思（量化 + 根因 + 改进项，不写空话） | 「续约率未达标，根因是 3 个客户成功岗空缺 4 个月」 |
| 8 | `roadmap` | 下一年 3 件事 + 关键结果（可验收） | 「2027 年聚焦续约率 90%、交付 10 天、毛利 +3pt」 |
| 9 | `ask` | 需要的资源/协同/个人发展诉求（[选]） | 「需增加 2 名客户成功与 1 套续约预警看板」 |
| 10 | `thankyou` | 收尾（[选]） | 「谢谢，欢迎提问」 |

**B. 竞聘 variant**：把第 7–9 页替换为 `thesis`（「我为什么适合这个岗位」）→ `assertion-evidence`×2（过去 3 年与岗位要求的匹配证据）→ `roadmap`（上任 90 天计划：30/60/90）→ `ask`（承诺与需要的支持）。要点：成绩页用「目标–结果–差距」三列，不用流水账；失败页必须有根因与可验证改进项。

#### S4 · 培训课件（映射 `builtin-teaching`，15–30 页，45–90 分钟）

| # | 布局 id | 这一页要完成的沟通任务 | 行动标题示例（占位） |
|---|---|---|---|
| 1 | `cover` | 课程名、对象、时长、讲师 | 「门店盘点标准化：2 小时上手」 |
| 2 | `objectives` | 学完能做什么（3 条可观察行为，Bloom 动词） | 「学完你能：独立完成盘点、解释差异、提交复盘」 |
| 3 | `agenda` | 模块地图与时间分配 | 「今天三块：为什么、怎么做、练一遍」 |
| 4 | `problem` | 开场钩子/痛点（Gagné：吸引注意） | 「一次盘点错 3 个 SKU，月底多出 2 天对账」 |
| 5 | `thesis` | 核心模型/大图（整门课只放 1 个） | 「盘点不是数数，是「账—物—单」三对齐」 |
| 6–9 | `assertion-evidence` ×2–3 + `comparison` | 每个知识点一页：概念→例子→对照→常见错误 | 「差异有三种，只有一种需要报损」 |
| 10 | `process` | 操作步骤/流程（可照做） | 「四步完成盘点：分区、扫码、复核、提交」 |
| 11 | `case` | 正例/反例对照 | 「这家店 40 分钟盘完，因为先分了区」 |
| 12 | `activity` | 练习 1：个人/小组任务（任务、时长、产出物） | 「8 分钟：用扫码枪完成 20 个 SKU 的模拟盘点」 |
| 13 | `exec-summary` | 要点回顾（3 条） | 「记住三件事：先分区、再扫码、差异必复核」 |
| 14 | `activity` | 练习 2 / 迁移任务（回到岗位怎么做） | 「本周在门店做一次 20 分钟微盘点并上传截图」 |
| 15 | `references` | 资源包、模板、延伸阅读（[选]） | 「资源包：盘点表、差异原因码、复盘模板」 |
| 16 | `thankyou` | 答疑与联系方式 | 「有问题在群里 @ 我」 |

要点：Gagné 九事件全部有对应页（注意→目标→先验→内容→引导→表现→反馈→评估→迁移）[43]；每 10–15 分钟一次互动；课件页正文短、细节进口头/讲义；目标句用可观察动词（列出/判断/完成），不用「了解/掌握」。

#### S5 · 学术答辩（映射 `builtin-academic`，15–25 页，15–20 分钟 + Q&A）

| # | 布局 id | 这一页要完成的沟通任务 | 行动标题示例（占位） |
|---|---|---|---|
| 1 | `cover` | 正式封面：题目、学位/答辩类型、作者、导师、学院/机构、日期 | 「面向长尾类别的鲁棒视觉识别研究」 |
| 2 | `agenda` | 论文地图（4–5 章） | 「汇报分五部分：问题、方法、实验、讨论、结论」 |
| 3 | `problem` | 研究背景与核心问题（1 页讲清 gap，不铺陈教科书） | 「长尾类别占 SKU 的 80%，却贡献 62% 的识别错误」 |
| 4 | `assertion-evidence` | 文献缺口与本文定位（一张对比图/表） | 「现有方法在 <10 样本类别上 F1 下降 23%」 |
| 5 | `process` | 研究方法/技术路线（框架图，可复现） | 「三阶段训练：重采样、解耦表示、尾部校准」 |
| 6–9 | `chart` ×2–4 | 结果：每页 1 个主图；标坐标、单位、样本量、显著性 | 「解耦表示把尾部 F1 提升 7.9 个百分点」 |
| 10 | `table` | 补充结果/消融/稳健性（[选]） | 「三组消融显示收益主要来自尾部校准」 |
| 11 | `pyramid`/`matrix` | 讨论/机制解释：发现 → 对照文献 → 可能原因 | 「提升来自类间边界，而非简单过采样」 |
| 12 | `thesis` | 贡献与创新点（3 条，克制） | 「本文贡献：新发现、新方法、新基准」 |
| 13 | `risk` | 局限性与未来工作（诚实、具体） | 「极端 <5 样本场景仍不稳定，拟引入提示学习」 |
| 14 | `references` | 核心参考文献（4–6 条，完整格式） | 「参考文献（节选）」 |
| 15 | `appendix` | Q&A 备份：额外实验、参数、推导 | 「附录：完整结果表与超参」 |
| 16 | `thankyou` | 致谢与 Q&A | 「恳请各位老师批评指正」 |

要点：封面信息齐全；每页 1 个主图 + 图注；论断必须引用；避免营销式 hero 页/feature 卡片/装饰动效（与 `domain-paradigms.md:L13-L17` 一致）；方法页要细到可复现，结果页要标 n/误差/显著性。

#### S6 · 科研汇报（组会 / 会议报告 / 基金申请；映射 `builtin-academic`/`builtin-engineering`，10–18 页，12–15 分钟）

| # | 布局 id | 这一页要完成的沟通任务 | 行动标题示例（占位） |
|---|---|---|---|
| 1 | `cover` | 会议/组会名称、题目、作者、单位、日期 | 「组会汇报：XX 方法在低资源场景的复现」 |
| 2 | `thesis` | 研究问题与目标（1 句话） | 「我们验证 XX 方法在 <100 样本时是否仍有效」 |
| 3 | `assertion-evidence` | 背景/前人工作与 gap（一图对比） | 「已有工作只在 ≥1,000 样本下验证过」 |
| 4 | `process` | 方法/实验设计（流程图 + 关键参数） | 「两阶段实验：先复现基线，再做低资源消融」 |
| 5 | `chart` | 主要结果 1（主图 + 统计） | 「低资源下基线下降 18%，我们的正则项挽回 11%」 |
| 6 | `chart` | 主要结果 2（对照/消融/机制） | 「收益随样本减少而扩大，符合假设」 |
| 7 | `table` | 实验设置与参数（备查） | 「实验设置：数据、超参、随机种子」 |
| 8 | `chart` | 稳健性/误差/失败案例（诚实展示） | 「3 个失败案例都出现在单类别样本 <5 时」 |
| 9 | `thesis` | 结论（2–3 条） | 「结论：方法有效，但边界在 5 样本」 |
| 10 | `roadmap` | 下一步工作（时间 + 预期产出） | 「下一步：扩展到多模态，Q1 投 XX 会议」 |
| 11 | `references` | 数据/代码/文献来源 | 「代码与数据已开源（链接）」 |
| 12 | `appendix` | 备份结果/推导（[选]） | 「附录：完整实验日志」 |

**基金申请 variant**：`cover` → `exec-summary`（立项依据 3 句）→ `problem`（科学问题与缺口）→ `thesis`（科学假设）→ `process`（研究内容/技术路线）→ `roadmap`（年度计划与里程碑）→ `kpi-row`（预期成果/考核指标）→ `risk`（风险与备选方案）→ `table`（预算，可选）→ `references`。要点：IMRaD；一页一主图；图注在图下、表题在表上（学术惯例）；标 n、误差线、p 值、单位；数据/代码可获取声明；禁营销词。

#### S7 · 产品发布（映射 `builtin-product-launch`，8–14 页，10–20 分钟）

| # | 布局 id | 这一页要完成的沟通任务 | 行动标题示例（占位） |
|---|---|---|---|
| 1 | `cover` | 一句话 headline + 产品名/日期；少字大图 | 「今天，我们重新定义 X」 |
| 2 | `problem` | 现状痛点（What is）：具体场景 + 数据 | 「你每天花 47 分钟做一件机器能做的事」 |
| 3 | `thesis` | 新可能/愿景（What could be），一句承诺 | 「让这件事变成一句自然语言」 |
| 4–6 | `assertion-evidence` ×3 | 3 个核心记忆点（三法则），每页一个、图为主 | 「快 10 倍」「会学习」「零门槛」 |
| 7 | `big-number` | 关键性能数字/代际对比 | 「0.8 秒响应，比上一代快 9 倍」 |
| 8 | `two-col`（demo 页） | 真实场景演示（留白 + 截图/现场 demo 提示） | 「现场演示：从一句需求到成片」 |
| 9 | `comparison` | 与上一代/常态方案的对比（1–2 个可验证维度） | 「不是更快，是换了一种做法」 |
| 10 | `pricing` | 价格/版本/上市时间 | 「今天起可用，个人版免费」 |
| 11 | `cta` | 购买/预约/开发者入口 | 「现在就试：扫码/访问 xx.com」 |
| 12 | `appendix` | 规格、FAQ、demo 备份截图、媒体资料 | 「附录：技术规格与常见问题」 |

要点：一页一图/一句；少字大图；舞台感（Sparkline：what is ↔ what could be）[20]；三法则[31]；现场 demo 必须有截图备份页；避免未证实的「第一/唯一/颠覆」；不把发布会做成功能清单。

#### S8 · 政务汇报（映射 `builtin-government`，10–16 页，15–20 分钟）

| # | 布局 id | 这一页要完成的沟通任务 | 行动标题示例（占位） |
|---|---|---|---|
| 1 | `cover` | 汇报单位（规范全称）、标题、日期 | 「XX 市 2026 年 XX 专项行动工作汇报」 |
| 2 | `exec-summary` | 总体情况/核心结论（3 条，含关键数字） | 「专项完成率 96%，群众满意度 92%」 |
| 3 | `problem` | 背景与依据（上级部署/政策/法条，标注文件号） | 「依据 XX 文件，本市需在年底前完成 XX」 |
| 4 | `process` | 工作举措（3–5 项，动词开头） | 「五项举措：建机制、清底数、抓整改、强督导、优服务」 |
| 5 | `kpi-row` | 成效数据（同比/完成率/覆盖率，3–4 个） | 「整改完成 1.2 万项，覆盖率从 78% 升至 96%」 |
| 6 | `case`/`chart` | 典型案例或区域对比 | 「XX 区试点后办理时长缩短 60%」 |
| 7 | `risk` | 问题与不足（不回避，量化） | 「仍有 3 个县未达标，主要是人员编制不足」 |
| 8 | `roadmap` | 下一步工作计划（时间表/责任） | 「Q1 完成剩余 3 县整改，Q2 建立长效机制」 |
| 9 | `ask` | 请求事项/需协调支持（明确责任单位） | 「恳请协调 XX 部门开放数据接口」 |
| 10 | `references`/`appendix` | 政策依据、数据来源、口径（[选]） | 「附录：文件依据与数据口径」 |

要点：克制用色、无障碍字体、来源透明、政策/项目逻辑、预算/实施时间线；禁用宣传腔（与 `domain-paradigms.md:L29-L34` 一致）[41]；文件/政策全称 + 文号；数字口径一致；不写无出处的「显著提升」。

#### S9 · 周报 / 月报（映射 `builtin-weekly-report`，4–8 页，5–10 分钟）

| # | 布局 id | 这一页要完成的沟通任务 | 行动标题示例（占位） |
|---|---|---|---|
| 1 | `cover`（周报可省） | 周期 + 团队/姓名 + 日期 | 「华东大区周报 · 2026-W52」 |
| 2 | `exec-summary` | 本周期三句话：结论 / 进展 / 风险 | 「本周新签 12 家，续约 1 家风险，需定价支持」 |
| 3 | `kpi-row` | 核心指标 vs 目标（状态灯 + 环比/同比） | 「签约达成 108%，续约 84%（目标 90%）」 |
| 4 | `chart` | 关键趋势/结构变化（月报必备，周报可选） | 「近 8 周线索转化率连续下滑至 9%」 |
| 5 | `assertion-evidence` | 重点进展/里程碑（2–3 项，owner + due） | 「支付网关联调完成，比计划早 3 天」 |
| 6 | `risk` | 风险/阻塞与需要的支持（明确 decision/ask） | 「需在周五前决定是否续签 XX 供应商」 |
| 7 | `roadmap` | 下周/下月计划（3 件事，可验收） | 「下周：完成 3 家续约谈判、上线看板 v2」 |
| 8 | `appendix` | 明细数据/链接（[选]） | 「明细表：…」 |

要点：同一结构每期复用，读者 30 秒能扫到「要决策/要支持」[36][48]；状态灯 = 颜色 + 文字/符号（不单靠颜色）；用「完成/未完成/偏差 ±x」而不是「推进中」；待决事项写清决策人与截止时间；月报加趋势图，周报可省。

#### S10 · 数据年报（映射 `builtin-esg`/`builtin-exec-review`，12–24 页，按章节）

| # | 布局 id | 这一页要完成的沟通任务 | 行动标题示例（占位） |
|---|---|---|---|
| 1 | `data-cover` | 标题 + 年份 + 核心数字（1 个 hero） | 「2026 年报：服务 1.2 亿用户，减排 18%」 |
| 2 | `exec-summary` | 年度 5 个 takeaway（数据） | 「五个判断：增长、提效、降碳、下沉、出海」 |
| 3–5 | `section` ×3–5 | 章节页做节奏（业务/用户/财务/组织/ESG） | 「01 业务：从规模增长转向结构增长」 |
| 6–15 | `chart` / `big-number` ×N | 每页一个 takeaway chart；标题=结论；副标题=口径+时间+单位 | 「华东贡献 62% 增量，Q4 单季首次转正」 |
| 16 | `case` | 年度里程碑/案例（图 + 2–3 个数字） | 「XX 工厂成为首个零碳工厂」 |
| 17 | `chart` | 下一年目标 vs 实际/基线（target vs actual） | 「2027 目标：周转 6.5 次（2026 为 4.2）」 |
| 18 | `references`/`appendix` | 数据口径、方法、缺失说明、口径变更 | 「附录：指标定义与口径变更」 |
| 19 | `thankyou` | 收尾（[选]） | 「谢谢」 |

要点：一图一结论（Datawrapper 建议标题点出最值得记住的一句）[16]；每图给 source/notes/byline/alt；不把 20 个指标堆一页；年度目标 vs 实际必须同口径；缺失数据标「未统计/不适用」；章节页用深/浅节奏。

#### S11 · 品牌手册（映射 `builtin-marketing`/`builtin-editorial`，20–40 页，章节化）

| # | 布局 id | 这一页要完成的沟通任务 | 行动标题示例（占位） |
|---|---|---|---|
| 1 | `cover` | 品牌名 + 版本号 + 日期 | 「XX 品牌视觉与语言手册 v3.0」 |
| 2 | `thesis` | 品牌使命/定位/个性（3–5 个词） | 「可信、克制、有人情味」 |
| 3 | `section` | 目录/章节 | 「01 策略 / 02 标识 / 03 色彩 / 04 字体 / 05 语言 / 06 应用」 |
| 4 | `brand-logo` | Logo 标准版/最小尺寸/安全区/错误用法 | 「Logo 只使用这三个版本」 |
| 5 | `brand-color` | 主色/辅助色/比例/背景使用（HEX/CMYK/Pantone） | 「主色不超过画面 30%」 |
| 6 | `brand-type` | 中西文字体、字号层级、排版规则 | 「标题用思源宋体，正文用思源黑体」 |
| 7 | `brand-voice` | 语气原则 + 示例 Do/Don't | 「说人话，不堆形容词」 |
| 8–12 | `brand-application` ×3–5 | 场景应用模板（海报/社媒/PPT/周边/空间） | 「社媒海报：标题 ≤12 字，留白 ≥30%」 |
| 13 | `references` | 资产下载、字体授权、联系 | 「资产包与字体授权说明」 |
| 14 | `appendix` | 版本记录/待定项 | 「附录：版本记录」 |

要点：展示为主、规则页可打印；每个规范配 Do/Don't 实例；色值必须含 HEX + CMYK/Pantone；字体注明授权范围；不要把品牌手册写成 deck 式流程页；章节页与规范页可复用同一网格（一致性优先）。

---

### 1.3 写入模板包的 narratives：schema 与兼容策略

现有运行时类型（`src/builtin-templates.ts:L87`）：

```ts
// 现状：只有 title 与 pages
narratives: Record<string, { title: string; pages: readonly string[] }>
```

解析处（`src/builtin-templates.ts:L701-L707`）只读 `title`/`pages`，**未知字段会被忽略**。因此有两种落地路径：

- **最小兼容（P0，不改代码）**：只把 `pages` 填成 §1.2 的布局 id 序列（如 `bp-roadshow` 的 12 个 id），把页级规则（必选页、行动标题字数、每页目的）留在 `layout-patterns.md` / `narrative-frameworks.md`。适合本轮不想动 TS 的版本。
- **扩展版（P1，向后兼容）**：给 `BuiltinNarrative` 加可选字段；旧读取方继续可用。

```ts
// 建议（可选扩展，均向后兼容）
export interface BuiltinNarrativePage {
  layout: string            // 对应 layout-patterns 的 id，也用于 pages 列表
  purpose: string           // 这一页的沟通任务（给大纲模型）
  required?: boolean        // 必选页；缺失时大纲机 WARN
  titleMaxChars?: number    // 覆盖原型默认 maxChars
}
export interface BuiltinNarrative {
  title: string
  pages: readonly string[]  // 保持现状：layout id 列表（或 "id:purpose" 编码前先不采用）
  scenario?: string         // bp-roadshow / consulting / ...
  pageBudget?: { min: number; max: number; minutes?: number }
  requiredPages?: readonly string[]
  pageRules?: Record<string, { purpose?: string; titleMaxChars?: number; required?: boolean }>
}
```

**场景 → 内置模板 → narrative key 映射**（内置模板 id 见 `src/builtin-templates.ts:L386-L566`）：

| 场景 | 优先映射内置模板 | 建议 narrative key | 备注 |
|---|---|---|---|
| BP/投资人路演 | `builtin-bp-roadshow` | `bp-roadshow` | 已有同名 key 可直接复用 |
| 咨询/解决方案报告 | `builtin-exec-review` | `consulting-solution`（新） | 与经营复盘区分：结构为 SCQA→方案→证据→选项→路线 |
| 年终总结/述职竞聘 | `builtin-exec-review`、`builtin-weekly-report` | `annual-review`、`promotion` | 述职与竞聘在 S3 给两个 variant |
| 培训课件 | `builtin-teaching` | `training` | 需 `objectives` + `activity` 原型 |
| 学术答辩 | `builtin-academic`、`builtin-minimal` | `thesis-defense` | 正式封面 + 参考文献 + appendix |
| 科研汇报 | `builtin-academic`、`builtin-engineering` | `research-talk`、`grant-proposal` | 基金版用 roadmap/kpi-row/risk |
| 产品发布 | `builtin-product-launch` | `product-launch` | Sparkline + 三法则 + demo 备份 |
| 政务汇报 | `builtin-government` | `government-report` | 依据/举措/成效/问题/下一步/请求 |
| 周报/月报 | `builtin-weekly-report` | `weekly`、`monthly` | 同结构复用；月报含 chart |
| 数据年报 | `builtin-esg`、`builtin-exec-review` | `data-annual-report` | 章节化 + 一图一结论 + 口径 |
| 品牌手册 | `builtin-marketing`、`builtin-editorial` | `brand-book` | 需 brand-* 五个原型 |
| （附加）技术分享/架构 | `builtin-tech-sharing`、`builtin-engineering`、`builtin-dark-dashboard` | `tech-sharing` | 不在本次 11 场景内，保留现有能力 |

**大纲生成时的使用顺序**（建议写进 Skill / 宿主提示）：

1. 先判定场景（用户词/意图）→ 取 narrative `pages` 作为默认页序；
2. 按 `pageBudget` 与受众删减 `[选]` 页（先删 agenda、case 2、appendix 之外的页）；
3. 逐页填写标题（先过 §1.1.2 lint）与槽位（按 §5 maxChars 截断/改写，不允许缩字号）；
4. 若某页没有真实证据 → 删页或改成 `problem`/`thesis`，不编造数据。


## 2. 图表选型、反模式与中文标注规范

### 2.1 选型决策树（FT Visual Vocabulary × Data Viz Project）

**选型顺序**（不要从「我有什么图」开始）：① 读者要回答的问题/要做的决定 → ② 数据形态（时间/构成/排名/偏差/相关/分布/大小/空间/流向）→ ③ 首选图 → ④ 反模式自检 → ⑤ 中文标注。

- FT Visual Vocabulary 把图表意图分为 9 类：Deviation（偏差）、Correlation（相关）、Ranking（排名）、Distribution（分布）、Change over time（随时间变化）、Part-to-whole（构成）、Magnitude（大小）、Spatial（空间）、Flow（流向）；每种给出「适用问题 + 首选 + 备选 + 慎用」[14]。
- Data Viz Project 用 Family / Input / Function / Shape 四个维度索引 100 种可视化；其 Function 为 7 类：Comparison、Concept visualization、Correlation、Distribution、Geolocation、Part to whole、Trend over time[15]。与 FT 的映射：Magnitude/Deviation/Ranking → Comparison；Spatial → Geolocation；Flow → 可归 Part to whole/Correlation 的变体。
- Datawrapper 的补充规则：标题应点出「最值得记住的一个结论」，不是描述性标题；小屏幕上柱状图通常比折线/饼图更稳[16][18]。

| FT 意图 | 读者要回答的问题 | 首选图（中文） | 备选 | 慎用 / 不用 | 中文 deck 备注 |
|---|---|---|---|---|---|
| Deviation 偏差 | 与基准/目标/去年差多少？ | 带参考线的条形、子弹图、发散条形 | 折线（带目标线）、瀑布（归因） | 饼图；无基准的「涨跌」 | 明确基准值（0/目标/去年）；正负同时用符号 ↑↓ 或 +/− 与颜色 |
| Correlation 相关 | 两个变量是否同向、多强？ | 散点图（趋势线 + R²） | 气泡（第三变量）、热力图 | 双 y 轴折线伪装相关；仅凭两侧同涨说因果 | 点太多先抽样/聚合；标明「相关不等于因果」 |
| Ranking 排名 | 谁前谁后、名次变化？ | 排序横向条形、点条图（dot strip） | 斜率图（两期名次）、棒棒糖图 | 未排序条形；把排名当绝对值 | 中文标签长 → 横向条形；Top N + 「其他」 |
| Distribution 分布 | 取值集中在哪里、是否偏态、有无离群？ | 直方图、箱线图 | 小提琴、密度图、抖动点 | 只报均值；用饼图/柱状展示分布 | 标 n、中位数、四分位；不要只写「平均」 |
| Change over time 随时间变化 | 趋势、拐点、周期？ | 折线图（≤4 条系列） | 柱状（≤12 个时间点）、面积（累计/占比）、slope | 3D 折线；20+ 条系列；双 y 轴 | 直接标注末端/拐点；事件用竖直参考线 + 注释；时间轴等距 |
| Part-to-whole 构成 | 由什么组成、占比如何变？ | 堆叠条形（100% 或绝对值） | 堆叠面积、树图、瀑布（变化归因）、环形（≤3–4 项） | 饼图 >4 片、双环/嵌套环、3D 饼 | 占比不闭合时注明「其他」；精确比较用条形不用饼 |
| Magnitude 大小 | 谁大谁小、绝对差多少？ | 从 0 起的条形/柱状（排序） | 比例面积（谨慎）、棒棒糖图 | 截断轴、3D、面积编码未注明 | 长标签用横向条形；排序而非按输入顺序 |
| Spatial 空间 | 在哪、地域格局？ | 填色地图（choropleth）、符号地图 | 定位图、流向地图 | 用面积图替代地图；分级过多（>7） | 注明地理层级/年份/边界；色阶 ≤5–7 级并标图例 |
| Flow 流向 | 从哪来到哪去、如何转化？ | 桑基图、冲积图 | 漏斗（阶段转化）、弦图、流向地图 | 用饼图/条形替代流向；节点 >8 易乱 | 突出主路径 + 标总量/单位；转化率与绝对值分开标 |

**决策树伪代码**（建议作为大纲阶段的可选图表建议器）：

    function chooseChart(q) {
      // q = { intent, points, parts, series, labelLen, hasTime, hasGeo, hasFlow, n, precise }
      const out = (chart, why, warnings = []) => ({ chart, why, warnings });
      if (q.hasGeo && q.intent !== "correlation") return out("choropleth-or-symbol-map", "位置/地域格局优先[14]");
      if (q.hasFlow) return out("sankey-or-alluvial", "流向/转化[14]");
      switch (q.intent) {
        case "change":
          if (q.points <= 12 && q.series <= 2) return out("column", "少量时间点柱状更稳[18]");
          if (q.series > 4) return out("small-multiples-line", "系列过多，拆小图", ["SERIES_GT_4"]);
          return out("line", "连续时间趋势[14]");
        case "composition":
          if (q.parts <= 4 && q.precise) return out("stacked-bar", "构成比较首选堆叠条形");
          if (q.parts > 6) return out("stacked-bar-100", "类别多，避免饼图", ["PIE_TOO_MANY_SLICES"]);
          return out("stacked-bar-100", "占比构成");
        case "ranking":
          if (q.labelLen > 6 || q.n > 7) return out("sorted-horizontal-bar", "中文长标签用横向条形");
          return out("sorted-column-or-dot-strip", "排名优先");
        case "deviation":
          return out(q.hasTarget ? "bullet" : "diverging-bar", "偏差要显式基准");
        case "distribution":
          return out(q.n > 30 ? "histogram-or-box" : "dot-strip", "分布不要只报均值");
        case "correlation":
          return out("scatter", "相关关系", ["CORRELATION_NOT_CAUSATION"]);
        default:
          return out("sorted-bar-from-zero", "大小比较，基线从 0 起");
      }
    }

**默认值（deck 场景，直接可执行）**：一页一图；主系列 ≤4 条；类别 ≤7（超出合并为「其他」）；柱/条从 0 起；线图可不从 0 起但必须标轴；禁止双 y 轴；图例优先改直接标注；数字右对齐；坐标轴与网格线减到最低；一页只保留 1 个高亮色。

### 2.2 反模式清单（含检测线索）

| id | 反模式 | 为什么错 | 自动/视觉检测线索 | 改法 |
|---|---|---|---|---|
| A01 | 柱状/面积图截断 y 轴（基线不为 0） | 放大微小差异 | 读 chart spec 的 axis.min 或图像基线 | 从 0 起；改用点/线并明确标轴；或标「截断」 |
| A02 | 双 y 轴 | 制造虚假相关，尺度可任意调 | 存在两个 y 轴/两个量纲 | 拆成两张小图（small multiples）或指数化到 100 |
| A03 | 3D、透视、阴影、爆炸饼 | 扭曲长度/角度/面积编码 | 图像视觉检查；图表属性 | 平铺 2D |
| A04 | 饼图 >4 片 / 双环 / 3D 饼 | 角度难比较、图例来回跳 | 数切片数；识别环形嵌套 | 堆叠条形（排序）或 Top N + 其他 |
| A05 | 颜色是唯一区分手段（红 vs 绿） | 色盲/灰度打印不可读 | 系列只在颜色上不同；无直接标注/线型差异 | 加形状/线型/直接标签；用色盲安全色（§6） |
| A06 | 彩虹色阶用于顺序或发散数据 | 没有感知顺序、误导极值 | 使用 rainbow/jet 类色阶 | 单色顺序（浅→深）；发散用双色 + 中性中点 |
| A07 | 每根柱不同颜色（无意义） | 分散注意力、暗示不存在的分组 | 同类别颜色数 >1 且无编码含义 | 单色 + 一个高亮；只有「叙事重点」用强调色 |
| A08 | 每个点/每根柱都标数据标签、伪精度 | 视觉噪声；暗示不存在的精度 | 标签密度；小数位 > 数据精度 | 只标关键点；小数位按测量精度；估数明确写「约」 |
| A09 | 图例远离图形、顺序与图不一致 | 来回查找、误读 | 图例位置/色序 vs 绘制顺序 | 直接标注优先；图例紧随图且顺序一致 |
| A10 | 相关图配「导致」文案/箭头 | 暗示因果 | 文案含「导致/带来/因为」+ 散点/对比 | 改「相关/伴随」；标注混杂因素；随机对照才用因果 |
| A11 | 只报均值、不标 n / 不给误差 | 均值掩盖分布；统计误读 | 无 n/误差线/置信区间 | 加分布图/误差线/样本量；说明区间 |
| A12 | 时间轴不等距、缺失期未注明 | 误读趋势斜率 | 日期序列不等间隔；断点无注释 | 等距时间轴；断点/缺失显式标「数据缺失」 |
| A13 | 缺口径：时间窗/币种/单位/同比环比 | 数字无法验证 | subtitle/source 缺项 | 副标题写全口径；来源 + 注释在页脚 |
| A14 | 对数轴/截断轴未标注 | 误读「倍数」 | 轴刻度检查 | 显式标「对数轴」/「截断」 |
| A15 | 地图分级过多、面积视觉误导 | 无法图例化；面积≠数值 | 填色级数 >7；无图例 | 分级 ≤7；考虑符号地图/点密度；标年份与边界 |
| A16 | 字体过小、斜排 45° 标签 | 投影不可读 | 标签字号 < 图注下限；rotation ≠ 0 | 横向条形；减少类别；拆图 |
| A17 | 非数据墨：网格/边框/渐变/装饰 | 降低数据墨水比、抢注意力 | 视觉审查；去装饰后是否更清楚 | 去网格（留浅参考线）、去边框；decluttering[45] |
| A18 | 一页多图争注意力 | 读者不知道看哪 | 图表数 >1 且无主次 | 一页一图；其他进 appendix |
| A19 | 跨页颜色/含义不一致 | 同一实体换色 = 认知重置 | 全局色板表；同实体多色 | 建立全片「实体→色」锁；语义色全片固定 |

### 2.3 中文图表标签、数字与标注规范

**标签层级**（对应 Datawrapper 的 title / description / notes / source / byline / alt[16]）：

1. **页面行动标题（takeaway）**：本页最值得记住的结论，≤24 字（如「华东贡献 62% 增量」）；与图表标题可合并。
2. **图表标题/副标题**：副标题放口径、时间窗、单位、样本量（如「营收增量（亿元）· 2026Q3 同比 · n=86 家连锁」）。
3. **轴标签**：单位放轴名，如「营收（亿元）」「转化率（%）」；不要在每个刻度重复单位；分类轴标签 ≤10 字、尽量不换行、不斜排。
4. **直接标签/图例**：≤4 项；优先直接标注末端/高亮；图例顺序与图一致；色块 + 文字均出现。
5. **注释**：每图 ≤2 条，标峰值/拐点/异常/口径变更；≤16 字；用引导线，不遮数据。
6. **来源与脚注**：页脚左下/右下；格式「来源：<机构>，<年份/期>；注：<口径/缺失说明>」；字号 22px（11pt）/ 1920 舞台，不抢主信息。
7. **替代描述（alt text）**：写给读屏用户的一句话结论 + 关键数字 + 注释；准确、简洁、不堆细节[16]。

**数字写法（按 GB/T 15835-2011）**[12]：

- 四位以上整数/小数：千分撇（624,000）或千分空（55 235 367）二选一，全篇统一；小数部分不分节；四位以内可不分节。
- 纯小数写前导 0：0.46，不写 .46；小数点齐数字底线。
- 数值范围：用 ～ 或 —；单位/符号不可省到歧义：写 15%～30%（不能写 15～30%）、9 亿～16 亿（不能写 9—16 亿）、13 万元～17 万元。
- 年份四位写全：1990 年，不写 90 年；完整日期写 2026 年 12 月 29 日 或 2026-12-29；不完整的年月不能替代为 2026-12（GB 示例：2008 年 8 月 不写 2008-8）。
- 计量用阿拉伯数字：523.56km、34.05%、1∶500；数字与单位按 GB 示例可不加空格，但全篇统一（建议沿用 GB 无空格）。
- 百分数与百分点要区分：下降 5%（相对）vs 下降 5 个百分点（绝对）；同比/环比在副标题或注释中定义。
- 一个数值尽量不跨行断开；表格数字右对齐、小数点对齐；HTML 表格加 font-variant-numeric: tabular-nums。
- 负号与范围号区分：负值用 −（U+2212）或 GB 示例的 —；不要用 ASCII - 同时充当减号与范围号。

**中文标点与混排**（clreq + GB/T 15834）[11][13]：

- 中文句子用全角标点（，。；：？！、（）《》""''——……）；英文/数字/单位内部用半角；中文句子里夹英文术语，按 clreq 在汉字与西文字母间留 1/4 汉字宽（HTML 用 CSS 实现，不手敲空格）。
- 中文句末句号用 。；科技/图表轴标签可参考 clreq 用全角句点 ． 避免与数字 0/字母 o 混淆，但同一文档统一。
- 省略号用 ……（两个 U+2026，共 6 点），不用 。。。；破折号 ——；书名号 《》；间隔号 ·（如「3·15」、外文名「约翰·史密斯」）。
- 标题、按钮、轴标签、图例、标签式短语**不加句末标点**；完整句子才用句号。
- 引号：大陆简体用 “ ” / ‘ ’；如品牌沿用 「 」 则全篇统一，不混用。
- 避头尾：行首禁 ，。、；：？！）》」』】〕…—～· 等收尾/中点类；行尾禁 （《「『【〔$￥ 等开头类；具体以 GB/T 15834 与 clreq 为准；deck 里主要靠改写 + 渲染复核。
- 标签内换行：中文按字断行；英文单词/URL 不拆（word-break: normal; overflow-wrap: anywhere）；不在数字中间换行。

### 2.4 Takeaway / 行动标题写法（图表版）

**四步法**：① 先写下这张图「那又怎样（so what）」的一句话；② 补上变化方向/幅度；③ 补上归因或含义；④ 删到 ≤24 字。

| 只描述图形（不推荐） | 结论式标题（推荐） |
|---|---|
| 2026 年各区域营收对比 | 华东贡献 62% 增量，Q3 营收同比 +18% |
| 用户留存率变化趋势 | 次月留存升至 41%，改版贡献 6 个百分点 |
| 各渠道转化漏斗 | 搜索渠道转化 4.8%，是社媒的 3 倍 |
| 成本结构分析 | 云成本占 38%，为第一大成本项 |
| 满意度调查结果 | 整体满意度 92%，但售后响应是短板（68%） |

**学术例外**：标题可用「效应方向 + 统计量」，如「解耦表示将尾部 F1 提升 7.9 个百分点（p<0.01）」；避免「显著提升」这类无统计量的修辞。**发布会例外**：允许短宣言式标题（「快 10 倍」），但数据必须在副标题/注释可验证。

**图表标题 lint（草案）**：

    function lintChartTitle(page) {
      const w = [];
      const t = page.title || "";
      if (!t) w.push("CHART_TAKEAWAY_MISSING");
      if (/^(关于)?(.*)(情况|分析|概览|数据|趋势|对比|结构|分布)$/.test(t)) w.push("CHART_TITLE_DESCRIPTIVE_ONLY");
      if (!page.subtitle && !page.source) w.push("CHART_CONTEXT_MISSING");
      if (!page.altText) w.push("CHART_ALT_MISSING");
      if ((page.series || []).length > 4) w.push("CHART_SERIES_GT_4");
      if (page.dualAxis) w.push("CHART_DUAL_AXIS");
      if (page.chartType === "pie" && (page.data?.categories || []).length > 4) w.push("CHART_PIE_TOO_MANY_SLICES");
      return w;
    }

### 2.5 Chart spec schema 草案

    {
      "id": "rev-increment-by-region",
      "question": "Q3 营收增量主要由哪个区域贡献？",
      "intent": { "ft": "part-to-whole", "dvp": ["Part to whole", "Comparison"] },
      "chartType": "stacked-horizontal-bar",
      "data": {
        "unit": "亿元", "period": "2026Q3", "comparison": "同比", "n": 6,
        "source": "财务系统（合并口径）", "missing": [],
        "series": [{ "name": "华东", "value": 18.2, "share": 0.62 }]
      },
      "encodings": { "x": "增量", "y": "区域", "color": "同比贡献", "sorted": true },
      "title": "华东贡献 62% 增量，Q3 营收同比 +18%",
      "subtitle": "营收增量（亿元）· 2026Q3 同比 · n=6 区域",
      "takeaway": "华东是本季增量主引擎",
      "annotations": [{ "at": "华东", "text": "+18%", "kind": "value" }],
      "notes": ["华南口径调整，已可比化"],
      "source": "来源：公司财务系统，2026-10",
      "altText": "堆叠条形图：2026Q3 营收增量中，华东贡献 62%，为各区域最高。",
      "checks": { "zeroBaseline": true, "seriesCount": 4, "directLabels": true, "colorBlindSafe": true, "dualAxis": false }
    }

### 2.6 图表机检建议（接入 review-and-delivery.md 缺陷门）

| 代码 | 检查 | 级别 | 说明 |
|---|---|---|---|
| CHART_A11Y_CONTRAST | 图形色/标签对背景 ≥3:1（文本 ≥4.5:1） | FAIL | 按 §6 公式计算 |
| CHART_COLOR_ONLY | 系列仅靠颜色区分 | FAIL | 无直接标签/线型/形状差异 |
| CHART_DUAL_AXIS | 存在双 y 轴 | FAIL | 除非图表说明并证明同量纲 |
| CHART_PIE_GT4 | 饼图切片 >4 | WARN/FAIL | 建议改堆叠条形 |
| CHART_TRUNCATED_BAR | 柱/条基线 ≠ 0 且未标注 | FAIL | 从 0 起或注明截断 |
| CHART_MISSING_UNIT | 轴/副标题缺单位、时间窗、来源 | WARN | 至少 unit + period + source |
| CHART_NO_TAKEAWAY | 页面标题为描述式/空 | WARN | 行动标题 lint |
| CHART_LABEL_TOO_LONG | 分类标签 >10 字或斜排 | WARN | 改横向条形/缩短 |
| CHART_ALT_MISSING | 无 alt text | FAIL | 读屏不可用 |
| CHART_DECORATION | 3D/渐变/阴影/多余网格 | WARN | 视觉门复核 |


## 3. CJK 排版：对 design-tokens.md 的核对与补充

### 3.1 逐条审计（现有文件 70 行）

| 现有条款（行） | 结论 | 补充/修订 |
|---|---|---|
| 字体表（L6–L16） | 保留 + 增补 | 补「分 OS 字体栈、PPTX 安全字体与嵌入边界、免费商用字体清单、字重可达性」；见 §3.2 |
| 中文禁用 italic（L22–L23） | 保留 | 补充 CSS font-synthesis: none（防伪斜/伪粗）；下划线仅用于链接/极短强调；强调用字重/颜色/底色 |
| 字重 ≤3 档 400/600/700（L24–L25） | **修订** | 微软雅黑只有 300/400/700（无 600）；PPTX 用 400/700，思源黑体/Noto Sans SC 体系才用 500/600。见 §3.2 |
| 中西文混排 1/4 间距（L26–L29） | 保留 + 增补 | clreq 明确「汉字与西文字母之间原则上 1/4 汉字宽」[11]；补例外（行首/行尾、中文标点/括号旁不加）；HTML 用 text-autospace/text-spacing-trim 渐进增强 + span 回退；PPTX 开「自动调整中文和西文之间的间距」 |
| 避头尾（L30–L32） | 保留 + 增补 | 补禁则字符集、CSS line-break: strict、Firefox 回退、PPTX 靠渲染复核与改写；见 §3.5 |
| 标点挤压（L33–L34） | 保留 + 增补 | 补省略号/破折号/书名号/引号/间隔号规范；科技文献全角句点；见 §2.3 |
| 行距 HTML 1.5–1.7 / PPTX 1.2–1.4（L35–L36） | **修订** | 单位不同：HTML line-height 是 em 倍数；PPTX 是倍行距。微软雅黑单倍 ≈1.3em，1.2 倍 ≈1.55em。改为 HTML 长文 1.6–1.8、卡片/表格 1.5–1.6、标题 1.2–1.3；PPTX 倍行距 1.15–1.35（正文）、0.95–1.1（标题）；不用「固定值」 |
| 竖排/假书法/全角数字（L37） | 保留 | 补「西文/数字用比例字体、表格用 tabular-nums；不把数字放进全角字符」 |
| 字级下限 HTML 16px / PPTX 14pt（L39–L43） | **修订** | 在 1920×1080 舞台 1pt=2px：14pt=28px；16px≈8pt，仅可做法务/脚注。改为表 §3.3 的映射与场景矩阵；正文基准 HTML 32–36px / PPTX 16–18pt；投影下限 28px/14pt（附录）；标题:正文 ≥1.8:1 保留 |
| 对比度 4.5:1 / 大字 3:1（L45–L51） | 保留 + 增补 | 补 WCAG 2.2 SC 1.4.3（大字定义：18pt 或 14pt 粗体）、1.4.11 非文本 3:1、1.4.1 不只靠颜色；见 §6 |
| 语义色（L49–L50） | 保留 + 增补 | 补「同一含义全片锁色 + 文字/图标双编码；语义色不可当装饰色」；增加色盲安全序列 |
| 动效（L53–L58） | 保留 + 增补 | 补 WCAG 2.2.2 暂停/停止/隐藏、2.3.1 闪烁 ≤3 次/秒、prefers-reduced-motion；科研/政务默认无动效保留 |
| 图标与图形（L60–L64） | 保留 + 增补 | 补 alt text、chart spec、中文图表标签（§2） |
| 舞台/安全边距（L66–L70） | 保留 + 增补 | 1920 舞台左右边距建议 96px（5%），上下 72px；PPTX 0.65in 保留；保持「不出现滚动条」 |

### 3.2 字体：HTML 栈与 PPTX 安全字体

**HTML 字体栈（拉丁字形优先，CJK 逐字回落）**：

    --font-sans: "Inter", "Noto Sans SC", "Source Han Sans SC", "PingFang SC", "Microsoft YaHei", "WenQuanYi Micro Hei", sans-serif;
    --font-serif: "Source Serif 4", "Noto Serif SC", "Source Han Serif SC", "Songti SC", "SimSun", serif;
    --font-display: "Smiley Sans", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif;
    --font-mono: "JetBrains Mono", "Cascadia Mono", Consolas, "Sarasa Mono SC", "Noto Sans Mono CJK SC", monospace;

- 说明：把西文字体放前面，拉丁字母/数字用 Inter，汉字缺字自动回落到 Noto/PingFang/雅黑；Google Fonts 只作渐进增强，离线必须能回落到系统字体。
- 变量字体（Noto Sans SC / Source Han Sans）可提供 400/500/700；不要用 font-weight: 600 去「凑」中间档，除非确认字体有该实例。

**PPTX 字体选择（单字体名，无字体栈）**：

| 角色 | 默认安全选择（Windows 会议机） | 品质选择（目标机已安装可嵌入） | 备注 |
|---|---|---|---|
| 正文 | 微软雅黑（Microsoft YaHei） | 思源黑体 CN / Noto Sans SC | 等线 DengXian 是 Office 2016+ 备选；Mac 无雅黑时回落苹方，版式会变，关键页在目标机预检 |
| 标题 | 微软雅黑 Bold | 思源黑体 CN Bold / 思源宋体 CN（正式/文化/政务） | 不在同页混用多个标题字体 |
| 西文/数字 | Aptos / Segoe UI / Arial（Office 默认） | Inter / IBM Plex Sans / Source Serif 4 | 数字列用 tabular figures（PPTX 字体特性支持有限，靠字体本身） |
| 等宽 | Consolas | JetBrains Mono / Sarasa Mono SC | 代码/版本号 |

- **字重事实**：微软雅黑常规只有 300/400/700；PPTX 正文 400、强调 700；font-weight: 600 在雅黑上会跳档或合成，禁止依赖。思源黑体可变/多字重可用 400/500/700。
- **字体嵌入**：PowerPoint（Windows 桌面版）可「文件→选项→保存→将字体嵌入文件」，但受字体许可（fsType）限制，LibreOffice/WPS/在线预览可能不识别嵌入字体；**不能把嵌入当成跨端保证**。交付说明里写清「目标机若无此字体将回落」。
- **免费商用优先**：思源黑体/思源宋体、Noto Sans SC/Noto Serif SC（SIL OFL）、得意黑 Smiley Sans（OFL）、霞鹜文楷 LXGW WenKai（OFL）、更纱黑体 Sarasa Gothic（OFL）、Inter/IBM Plex/Source Sans 3（OFL）。阿里巴巴普惠体、HarmonyOS Sans、MiSans 可商用但需按各自许可复核；方正/汉仪/造字工房等商业字体未购授权不得作为默认。
- **中西文数字同栈**：数字/代号统一用西文字体（避免基线跳动）；表格/对齐数字加 tabular-nums。

### 3.3 字号层级与 pt ↔ px 映射（1920×1080 舞台，2px = 1pt）

| 角色 | HTML@1920（px） | PPTX（pt） | 备注 |
|---|---|---|---|
| 封面主标题 | 88–112 | 44–56 | ≤2 行；封面可到 3.5× 正文 |
| 章节页/页面主标题 H1 | 56–72 | 28–36 | 行动标题 ≤24 字当量，≤2 行 |
| 小节标题 H2 | 40–48 | 20–24 | 卡片组/分栏标题 |
| 卡片标题 H3 | 32–36 | 16–18 | 与正文差 2 档字重 |
| 正文（基准） | 32–36 | 16–18 | 投影推荐；长文/讲义 36–40px / 18–20pt |
| 正文（密集/附录下限） | 28 | 14 | 不再低；仅用于表格/附录/参考材料 |
| 辅助说明/图注 | 22–26 | 11–13 | 图注下限 11pt 保留 |
| 来源/脚注/法务 | 20–22 | 10–11 | 不承载主信息；12px 仅打印版 |
| Kicker/眉题 | 20–24 | 10–12 | 大写西文 +0.08em 字距；中文不加字距 |
| 大数字/hero | 96–160 | 48–80 | 单个数字，不与正文同行 |
| 屏上超大字（章节号） | 160–240 | 80–120 | 仅装饰，不承载信息 |

- **同一物理大小**：HTML 舞台 1920px 宽 ↔ PPTX 13.333in（960pt）宽 → 1pt = 2px。旧 token「HTML 16px / PPTX 14pt」相差约 1.75 倍，须按上表统一。
- **场景矩阵（投影/录屏）**：

| 场景 | 标题 min | 正文 min | 图注/来源 min | 备注 |
|---|---|---|---|---|
| 录屏/视频（观众 1–3m） | 28pt / 56px | 16pt / 32px | 11pt / 22px | 可稍密；字幕另按视频规范 |
| 小会议室 ≤6m | 28–32pt | 16–18pt | 11–12pt | 不需 30pt 大字 |
| 教室/中厅 6–12m | 32–36pt | 18–22pt | 12–14pt | Brighton 建议 heading 32–44pt、body 24–32pt 偏保守[42] |
| 礼堂/大会 >12m | 36–44pt | 20–24pt（正文） | 14–16pt | 发布会可用 30pt 下限与 10/20/30 法则[32] |
| 学术/政务/医疗（保守） | 32pt+ | 18–20pt+ | 12pt+ | 无动效或淡入；证据与来源优先 |

- 说明：字号经验值不是硬标准；交付前用「缩到 30% 看主信息是否仍可辨」自检，并在目标投影机实测。WCAG 的 18pt/14pt 粗体阈值是网页 CSS 语境[37]；PPTX 直接按 pt 判断，HTML 在 1920 舞台按 2px=1pt 换算。
- 标题:正文 ≥1.8:1 保留；全套字号层级 3–4 级封顶保留；正文长行 ≤28–32 个汉字（约 60% 内容宽度），超出拆栏或改列表。

### 3.4 行距、字距与段距

| 项 | HTML（line-height） | PPTX（倍行距） | 说明 |
|---|---|---|---|
| 长文/讲义正文 | 1.6–1.8 | 1.2–1.35 | 中文全角字面率高，需比西文松 |
| 卡片/表格/短段落 | 1.5–1.6 | 1.15–1.3 | 表格行高另加 4–6px 内边距 |
| 标题（H1/H2） | 1.2–1.3 | 0.95–1.1 | 封面大标题 1.1–1.2 |
| 图注/来源 | 1.45–1.55 | 1.05–1.2 | 不与正文同密度 |
| 段距 | 0.5–0.8em | 段后 6–10pt | 中文段落一般不加首行缩进（deck 例外）；长文首行缩进 2 字（clreq）[11] |
| 字距 | 正文 0；标题 -0.01em～0；全大写西文标签 +0.06–0.1em | 基本 0；不设「紧缩」 | 中文不靠拉开字距做层级（少量标签可 +0.04em） |

- PPTX 不要用「固定值（Exactly）」：CJK 字体回落或放大时会被裁切；用「多倍行距」，并以目标字体实测（微软雅黑单倍约 1.3em，具体以 metrics 为准）。
- 中文字距：禁止 letter-spacing 为负来做「紧凑标题」，除非已实测无粘连。

### 3.5 标点、避头尾与中西文混排的实现

- clreq 要点[11]：汉字与西文字母之间原则上使用 1/4 个汉字宽的字距或空白；例外：行首的西文/数字之前、行尾之后不调整；中文点号前后、开始括注符号之后、结束括注符号之前不调整。句末点号、逗号等位置按 GB/T 15834；中文标点尺寸多与汉字一致（全角）。
- 避头尾（推荐字符集）：行首禁 「，。、；：？！）》」』】〕…—～·」；行尾禁 「（《「『【〔$￥」；连续标点（如 」。」）优先改写断句。
- 省略号用两个 U+2026（……），破折号用两个 em dash（——）；不用三个点或两个连字符。
- 数字/西文用西文字体，数字不拆行；表格数字 tabular-nums。
- **HTML 推荐**：

    html { font-kerning: normal; }
    .slide p, .slide li { line-break: strict; word-break: normal; overflow-wrap: anywhere; hyphens: manual; }
    .slide .cjk { text-spacing-trim: normal; text-autospace: normal; } /* 渐进增强，不能作为唯一保证 */
    .slide .latin { font-family: var(--font-sans); font-variant-numeric: tabular-nums; margin-inline: 0.06em; } /* 回退：给西文/数字 span 左右各约 1/4 汉字宽 */
    .slide p { font-synthesis: none; }
    .slide h1 { text-wrap: balance; }

  说明：text-autospace / text-spacing-trim 在 Chromium 较新版本可用，Safari/Firefox/旧版 WebView 可能缺失；关键版面用 span 包裹西文/数字并加 margin，或在文案层避免紧贴。
- **PPTX 推荐**：段落 → 中文版式：勾选「自动调整中文和西文之间的间距」「允许标点溢出边界」「压缩标点符号」；**取消**「允许西文在单词中间换行」；文本框 word_wrap=True、auto_size=NONE（不要 shrink text on overflow，避免突破字号下限），文本内边距 0.05–0.1in。
- 中国国标：GB/T 15834-2011（标点用法）[13]、GB/T 15835-2011（数字用法）[12]；竖排/注音等高级排版本插件默认不做（除非形态明确要求）。

### 3.6 溢出与换行 QA（对应交付门）

- HTML：固定 1920×1080 舞台，内容区高度定死；用溢出检测（scrollHeight > clientHeight）报 TEXT_OVERFLOW；标题 text-wrap: balance；避免孤字成行（末行仅 1 字 + 标点）→ 改写或调宽。
- PPTX：文字框不用「根据文字调整形状大小」之外的自动缩放；渲染 PNG 检查溢出、重叠、孤字；对 11pt 以下小字（图注/来源）逐页确认。
- 中文换行别用 break-all（会把英文/数字拆碎）；overflow-wrap: anywhere 只处理超长 token。

### 3.7 可直接落盘的 design-tokens.md 修订补丁

**替换以下三处原文**（其余保留）：

1. 替换 L24–L25（字重）：

> - **字重层级 ≤ 3 档**：PPTX 安全字体微软雅黑只有 300/400/700——正文 400、强调 700，不用 500/600；HTML 与思源黑体/Noto Sans SC 体系可用 400/500/700（同一 deck 选一套，不混用）。标题与正文字重至少差 2 档；常规体 + 加粗滥用是中文 deck 最常见的廉价感来源。

2. 替换 L35–L36（行距）：

> - **行距**：中文正文行距 HTML 长文 1.6–1.8、卡片/表格 1.5–1.6、标题 1.2–1.3；PPTX 用「倍行距」：正文 1.15–1.35、标题 0.95–1.1（约等于 1.5–1.8 em，随字体 metrics 实测），**不要用固定值**。比西文惯例略松——CJK 字面率满，挤行距可读性劣化比西文明显。

3. 替换 L41–L42（字级下限）：

> - 投影/录屏正文下限：1920×1080 舞台 28px（≈PPTX 14pt，仅密集/附录）；投影基准 32–36px（16–18pt），大场地 40–48px / 20–24pt；图注下限 22px / 11pt；来源/法务 20–22px / 10–11pt。1pt = 2px @1920 舞台，禁止把 16px 当作正文下限。
> - 展示标题与正文字号比 ≥ 1.8:1；全套 deck 字号层级 3–4 级封顶。

**在「CJK 排版」段落末尾追加**：

> - **数字与标点国标**：数字按 GB/T 15835-2011（千分撇/千分空二选一、0.46 不写 .46、范围 15%～30% 不写 15～30%、年份四位不简写）；标点按 GB/T 15834-2011；中文与西文/数字间按 clreq 留 1/4 汉字宽（CSS 用 text-autospace + span 回退，不手敲空格）。
> - **行首/行尾禁则字符集**：行首禁 「，。、；：？！）》」』】〕…—～·」；行尾禁 「（《「『【〔$￥」。PPTX 无法引擎级保证时逐页渲染改写。
> - **省略号/破折号**：……（两个 U+2026）与 ——（两个 em dash）；不用「。。。」或「--」。
> - **标签不加句末标点**：标题、轴标签、图例、按钮、卡片标题不加句号/问号（设问页除外）。
> - **字重可达性**：微软雅黑无 500/600；PPTX 只用 400/700，需中间档用思源黑体 Medium 等已安装字体。
> - **字体嵌入不是跨端保证**：PPTX 嵌入受许可与查看器限制；交付说明写明目标机字体缺失时的回落。
> - **alt text**：所有信息图/图表/截图必须有 alt（结论 + 关键数字 + 注释），不能只写「图片」。


## 4. 2026 色彩与字体趋势 + 8 套行业色板

### 4.1 2026 趋势速览（与 deck 的关系）

| 来源 | 2026 关键词 | 关键事实 | 对 deck 可取 | 不应照搬 |
|---|---|---|---|---|
| Pantone[1][2] | PANTONE 11-4201 Cloud Dancer（云上舞白） | 2025-12-04 发布，年度色；sRGB 约 #F0EEE9（第三方色值，非新闻稿原文）；官方配 7 套色彩故事：粉彩柔和、歇息片刻、大气氛围、舒适地带、热带风情、光影交织、魅惑流光 | 暖白/近白背景、大留白、低饱和中性色 + 1 个高饱和强调；适合咨询/文化/政务/学术 | 白字压在近白底、全片低对比「高级灰」（正文必须 ≥4.5:1） |
| Canva 全球[3][4][5] | Imperfect by Design（10 大趋势） | Reality Warp、Prompt Playground、Explorecore、Texture Check、Notes App Chic、Opt-Out Era、Drama Club、GrannyWave、Zinegeist、Block Party；DIY 搜索 +90%、Zine/Substack 版式 +85%、clean layout/simple branding +54%、lo-fi +527%、liminal/uncanny +220%；80% 创作者称 2026「夺回创作主动权」；Drama Club 在 deck 中占 33% | 编辑式拼贴/笔记感（Notes App Chic、Explorecore）+ 干净排版（Opt-Out Era）两极并存；发布会可借 Drama Club 高戏剧对比 | 拼贴/手作破坏网格导致信息不可扫读；把「不完美」当借口跳过对齐/对比/字数 |
| Canva 中国[6][7] | 十大视觉风格（报道点名 6 个） | 宋式美学、先锋国潮、有趣主义、AI 3D 材质、新丑风、Y3K 未来想象；平台洞察：玩梗类模板使用 +72%、温柔/松弛类 +40%、国风字体 +50%、直播场景 +80% | 宋式美学/国潮作为政务、文化、品牌主题包（低饱和 + 宋体标题 + 留白）；「有趣主义」用于培训/社媒 | 正式汇报里玩梗/新丑风；把趋势色当语义色 |
| Adobe[8][9] | 2026 Creative Trends（第 10 年） | 4 主题：All the Feels（五感体验）、Connectioneering（连接的设设计）、Surreal Silliness（超现实趣味）、Local Flavor（地域文化）；相关关键词搜索较 2024 +150% | 真实人物/情绪连接（Connectioneering）适合团队/案例；Local Flavor 适合地域品牌；质感特写适合封面 | 超现实幽默用于金融/医疗/政务；过度质感干扰数据 |
| Behance[10] | 无独立官方年度趋势报告（截至检索） | 第三方（Gleam Studio）把 Behance/Figma/Adobe 2026 报告合并为 12 种风格（如编辑式大字、触感、非完美网格）；属二手归纳 | 编辑式大字/衬线 + 等宽标签、触感摄影，可用于品牌/文化 deck | 二手来源不作规范依据；不引用未经证实的统计 |

结论：2026 的可用主线是「**两极并存**」——一边是更干净、更克制的排版与暖白留白（Opt-Out Era / Cloud Dancer），一边是更编辑化、更手作、更有戏剧性的表达（Notes App Chic / Drama Club / Zinegeist）。deck 应按场景二选一，不要把两极混在同一套里。

### 4.2 三条可复用主题路线

| 路线 | 视觉配方 | 适用 | 护栏 |
|---|---|---|---|
| A. 云白秩序 | 暖白底（#F0EEE9 / #F3EFE8 或纯白）+ 深墨字 + 单一主色 + 大量留白；无渐变；细线分隔 | 咨询、金融、政务、学术、经营复盘 | 正文对比 ≥7:1；不用浅灰正文；暖白背景仅作底，不压过数据 |
| B. 编辑手作 | 纸张暖白/米色 + 衬线大标题 + 等宽眉题/编号 + 细线/标注/手写箭头 + 触感摄影 | 文化、品牌手册、教育、数据故事、ESG | 网格仍严格对齐；「不完美」每页最多 1 个装饰元素；标题/正文/图注三档不混 |
| C. 高戏剧舞台 | 近黑（#0B0B0F～#141414）+ 大图/聚光 + 1 个高饱和强调 + 大字短句；留白极端（全空或全满） | 产品发布、keynote、零售/消费活动页、年报封面 | 深色只用于封面/章节/关键页；正文浅色需实测 ≥4.5:1；PDF/打印有浅色备份；不用 >2 个强调色 |

「Imperfection」落地规则：允许在图片裁切、纹理、手绘标注、贴纸、错位编号上体现；**信息层（标题、图、数据、来源）仍须对齐、可读、可验**；不使用噪声滤镜覆盖文字；不以「随性」为由缩字号。

### 4.3 8 套行业色板（可直接用；已按 WCAG 2.2 公式验算）

约定：scheme=light/dark；bg 页面底色；surface 卡片/浮层；ink 正文主字；muted 次要文字；primary 主品牌色；accent 强调（每页最多 1 处高亮）；semantic：success / warning / danger / info；onPrimary 主色/强调色上的字；chart 6 色为图表分类序列（与 bg 对比均 ≥4.06:1）。

**表 4-1 基础 token**

| 行业（映射内置模板） | scheme | bg | surface | ink | muted | primary | accent | onPrimary |
|---|---|---|---|---|---|---|---|---|
| 科技/SaaS（tech-sharing / dark-dashboard） | light | #F6F8FB | #FFFFFF | #0E1B2A | #526173 | #1D4ED8 | #0F766E | #FFFFFF |
| 金融/投资（bp-roadshow / exec-review） | dark | #0F1B2D | #18273D | #F5F1E8 | #A9B4C4 | #C9A227 | #E8C766 | #0F1B2D |
| 医疗/健康（healthcare） | light | #F5FAF9 | #FFFFFF | #0F2A2E | #4B6166 | #0E7C86 | #A14A0A | #FFFFFF |
| 教育/培训（teaching） | light | #FFF9F0 | #FFFFFF | #2B1B12 | #6B5546 | #B23A22 | #1F5F8B | #FFFFFF |
| 政务/公共（government） | light | #F6F7F9 | #FFFFFF | #1A1F2B | #4D5665 | #9F1D20 | #1D4E89 | #FFFFFF |
| 制造/能源/ESG（engineering / esg） | light | #F4F7F2 | #FFFFFF | #14231A | #4B5B4E | #1F6E43 | #8A5A00 | #FFFFFF |
| 消费/零售/电商（ecommerce / marketing） | light | #FFF8F5 | #FFFFFF | #26161A | #6A4F55 | #C2185B | #C2410C | #FFFFFF |
| 文化/创意/学术（editorial / academic） | light | #F3EFE8 | #FBF9F4 | #1F1B16 | #5C5348 | #2F4858 | #A63A26 | #FFFFFF |

**表 4-2 语义色与图表序列**

| 行业 | success | warning | danger | info | chart（6 色，按序） |
|---|---|---|---|---|---|
| 科技/SaaS | #15803D | #B45309 | #BE123C | #1D4ED8 | #1D4ED8, #0F766E, #7C3AED, #B45309, #0E7490, #4D7C0F |
| 金融/投资（dark） | #4ADE80 | #FBBF24 | #FB7185 | #7DD3FC | #C9A227, #5EEAD4, #93C5FD, #FCA5A5, #C4B5FD, #FDBA74 |
| 医疗/健康 | #15803D | #B45309 | #BE123C | #1D4ED8 | #0E7C86, #1D4ED8, #7C3AED, #A14A0A, #15803D, #BE123C |
| 教育/培训 | #2F7D32 | #A15C07 | #B3261E | #1D5FA8 | #B23A22, #1F5F8B, #6D28D9, #2F7D32, #A15C07, #0F766E |
| 政务/公共 | #1F6E43 | #8A5A00 | #B3261E | #1D4E89 | #9F1D20, #1D4E89, #1F6E43, #8A5A00, #5B21B6, #0E7490 |
| 制造/能源/ESG | #1F6E43 | #8A5A00 | #A4262C | #1D4E89 | #1F6E43, #1D4E89, #8A5A00, #A4262C, #5B7C99, #6B21A8 |
| 消费/零售/电商 | #1B7F3B | #9A5B00 | #B00020 | #1D4ED8 | #C2185B, #C2410C, #1D4ED8, #1B7F3B, #7C3AED, #0E7490 |
| 文化/创意/学术 | #2F6B4F | #8A5A00 | #A4262C | #2F5D8A | #2F4858, #A63A26, #2F6D4F, #8A5A00, #2F5D8A, #6B4C7A |

**表 4-3 对比度验算**（相对亮度公式[37]；单位 :1）

| 行业 | ink/bg | muted/bg | primary/bg | accent/bg | onPrimary/primary | 图表色最小/bg | 结论 |
|---|---|---|---|---|---|---|---|
| 科技/SaaS | 16.33 | 5.95 | 6.30 | 5.14 | 6.70 | 4.69 | 全部 ≥4.5（文本）/≥3（图形） |
| 金融/投资 | 15.33 | 8.24 | 7.14 | 10.53 | 7.14 | 7.14 | 通过 |
| 医疗/健康 | 14.32 | 6.22 | 4.69 | 5.69 | 4.95 | 4.69 | 通过（primary 为较低值，仍 ≥4.5） |
| 教育/培训 | 15.82 | 6.66 | 5.70 | 6.54 | 5.96 | 4.89 | 通过 |
| 政务/公共 | 15.37 | 6.91 | 7.34 | 7.83 | 7.86 | 5.00 | 通过 |
| 制造/能源/ESG | 15.12 | 6.69 | 5.77 | 5.48 | 6.23 | 4.06 | 通过 |
| 消费/零售/电商 | 16.50 | 6.99 | 5.59 | 4.93 | 5.87 | 4.82 | 通过 |
| 文化/创意/学术 | 14.94 | 6.58 | 8.37 | 5.63 | 9.59 | 5.17 | 通过 |

说明：semantic 色对 bg 也均已验算 ≥4.5:1（最低为科技 success 4.71、医疗 success/warning 4.76）；在深色（金融）上为浅色变体。所有色板可再按 60-30-10 使用（bg 60%、surface/中性 30%、primary/accent 10%）。

**表 4-4 推荐字体（HTML 顺序 / PPTX 安全回退）**

| 行业 | 中文 | 西文/数字 | 展示/标题 | 备注 |
|---|---|---|---|---|
| 科技/SaaS | Noto Sans SC（HTML）；PPTX 微软雅黑 | Inter / IBM Plex Sans | Space Grotesk（可选） | 等宽 JetBrains Mono；克制渐变，数据页优先 |
| 金融/投资 | 思源宋体（标题）+ 思源黑体（正文）；PPTX 标题思源宋体 CN 或宋体、正文微软雅黑 | Source Serif 4 + Inter | 思源宋体 Bold | 数字用 tabular；不用花体；深色底金色主色仅用于强调 |
| 医疗/健康 | 思源黑体 / Noto Sans SC；PPTX 微软雅黑 | Inter / Source Sans 3 | 思源黑体 Bold | 不用衬线正文；色盲安全；红仅用于 danger |
| 教育/培训 | 思源黑体 + 霞鹜文楷（引文/示例）；PPTX 微软雅黑 + 楷体 | Inter / Nunito（可选） | 得意黑 Smiley Sans（封面，需安装） | 正文不用手写体；练习页留白 |
| 政务/公共 | 思源宋体（标题）+ 思源黑体（正文）；PPTX 宋体/微软雅黑 | Inter / Source Sans 3 | 思源宋体 Bold | 正式、克制；不用装饰手写体 |
| 制造/能源/ESG | 思源黑体；PPTX 微软雅黑 | IBM Plex Sans | Barlow（数字/仪表氛围，可选） | 图表色注意 ESG 绿与语义绿区分用途 |
| 消费/零售/电商 | 思源黑体 + 得意黑（封面）；PPTX 微软雅黑 | Manrope / Poppins（可选） | 得意黑 Smiley Sans | 大字报式封面可以，正文仍须可读 |
| 文化/创意/学术 | 思源宋体（标题）+ 思源黑体（正文）；PPTX 宋体/微软雅黑 | Source Serif 4 + Inter | 思源宋体 / 霞鹜文楷（可选） | 编辑式排版；论文式 deck 保留宋体+黑体对比 |

字体全部选 SIL OFL 开源或系统安全；商业字体（方正/汉仪/造字工房）须先取得授权；「得意黑」等展示字体只用于封面/大标题，不用于正文与数据标签。

### 4.4 色板 token schema 与示例

    {
      "id": "tech-saas",
      "name": "科技/SaaS",
      "scheme": "light",
      "templateHints": ["builtin-tech-sharing", "builtin-dark-dashboard"],
      "colors": {
        "bg": "#F6F8FB", "surface": "#FFFFFF", "ink": "#0E1B2A", "muted": "#526173",
        "primary": "#1D4ED8", "accent": "#0F766E", "onPrimary": "#FFFFFF",
        "success": "#15803D", "warning": "#B45309", "danger": "#BE123C", "info": "#1D4ED8"
      },
      "chart": ["#1D4ED8", "#0F766E", "#7C3AED", "#B45309", "#0E7490", "#4D7C0F"],
      "contrast": { "inkBg": 16.33, "mutedBg": 5.95, "primaryBg": 6.3, "onPrimaryPrimary": 6.7, "minChartBg": 4.69 },
      "fonts": {
        "sans": "\"Inter\", \"Noto Sans SC\", \"PingFang SC\", \"Microsoft YaHei\", sans-serif",
        "serif": "\"Source Serif 4\", \"Noto Serif SC\", \"Songti SC\", \"SimSun\", serif",
        "mono": "\"JetBrains Mono\", Consolas, monospace",
        "pptSafe": "微软雅黑"
      },
      "usage": { "accentPerPageMax": 1, "semanticOnlyForMeaning": true, "darkPages": ["cover", "section"] }
    }

- 深色主题（金融）把 ink 换成浅色、surface 用深一档；不要把浅色主题的语义色直接搬到深色底。
- 趋势色 Cloud Dancer（#F0EEE9）可作为「文化/编辑」主题的 bg 或 surface，但正文对比按 ink/#F0EEE9 重新验算（#1F1B16 对 #F0EEE9 约 14.4:1，安全）。
- 语义色只表意：红=风险/下降/警示；绿=达成/增长/安全；蓝=信息/链接；橙=进行中/待办。趋势色、品牌色不得抢占语义色角色。


## 5. 版式原型目录（40 个，含槽位与字数上限）

计数单位：中文全角字符当量（1 汉字/全角标点=1；英文/数字/空格=0.5）。上限是「建议硬顶」：超出时先改写/删减/拆页，**不得缩字号**；槽位名后带 ? 的表示可选槽位。所有内容页默认含 action title（行动标题）≤24 字当量；页面安全边距 96px@1920 / 0.65in@PPTX。

### 5.1 开场与框架（7 个）

| id | 名称 | slots（name:maxChars） | 布局要点 | 典型场景 |
|---|---|---|---|---|
| cover | 封面 | eyebrow:16?, title:22, subtitle:38?, meta:40, visual? | 标题 ≤2 行；meta=机构/作者/日期单行；左对齐或全幅图压暗；不放目录 | 全部 |
| section | 章节页 | number:2, title:12, lead:32? | 大号章节号 + 短标题；极简；≥12 页才用；每章一页 | 咨询、年报、品牌手册 |
| agenda | 目录/议程 | title:16, items 3–5 × (label:12 + hint:20?) | 编号列表或横向步骤；≤5 项；当前章可高亮；不堆二级目录 | 咨询、答辩、培训 |
| thesis | 核心观点/大字宣言 | eyebrow:14?, statement:26, support:44? | 大字 1 个观点 ≤2 行；无卡片、无项目符号；support 是一句证据/限定 | 发布、品牌、培训、答辩贡献页 |
| exec-summary | 执行摘要/结论先行 | title:20, points 3 × (head:14 + body:28), soWhat:36?, footnote:40? | 3 条结论横排/竖排；每条「小标题 + 一句证据」；决策型在首行写「请求批准/决策：…」 | 咨询、年终、政务、周报 |
| problem | 问题/现状 | title:22, stat:8, statLabel:12, points 3 × 18, source:34? | 左大字数据/右 3 条痛点，或上标题下三栏；1 个量化锚点 | BP、咨询、政务、培训开场 |
| objectives | 学习目标 | title:18, objectives 3 × 22, audience:24?, duration? | 3 条「学完你能…」；每条以可观察动词开头；右侧议程/时长 | 培训 |

### 5.2 论证与内容（18 个）

| id | 名称 | slots（name:maxChars） | 布局要点 | 典型场景 |
|---|---|---|---|---|
| assertion-evidence | 行动标题+证据 | title:24, visual, caption:36?, source:34?, altText | 标题通栏 1–2 行；下方 60–75% 高度为一个证据（图/表/照片/示意）；图注一行 | 全场景内容页 |
| three-cards | 三栏卡片 | title:22, cards 3–4 × (label:8 + body:36), footer:32? | 等宽 3 栏（最多 4，推荐 3）；每栏图标/数字 + 小标题 + ≤2 行说明；不要每页都套 | 方案、培训、总结 |
| two-col | 左文右图 | title:20, bullets 3 × 18, visual, caption:30? | 45/55 或 55/45；文字 ≤3 点；图片不变形 | 产品、案例、科研 |
| matrix | 2×2 矩阵 | title:20, xAxis:12, yAxis:12, quadrants 4 × (head:8 + body:22), note:32? | 四象限，轴端有标签；每象限 1 标题 + 1 句；高亮 1 格 | 竞争、BP、咨询 |
| pyramid | 金字塔/层级 | title:20, levels 3–4 × (label:8 + body:18), baseNote:30? | 自上而下 3–4 层，宽度递增；≤4 层；每层一句 | 根因、需求层次、品牌架构 |
| funnel | 漏斗 | title:20, stages 3–5 × (label:8 + value:8 + note:18?), conversion:24? | 每层阶段 + 数值 + 转化率；≤5 层；不用 3D | 转化、招聘、销售 |
| process | 流程/步骤 | title:20, steps 3–5 × (label:8 + body:20), note:28? | 横向/环形步骤，数字或箭头连接；每步 ≤2 行；≤5 步 | 培训、方法、政务举措 |
| timeline | 时间线 | title:20, milestones 3–5 × (date:8 + label:10 + body:20), source? | 水平/垂直时间轴；等距；节点 ≤5；高亮当前/关键节点 | 发展历程、项目复盘 |
| roadmap | 路线图 | title:20, horizons 3 × label:8, workstreams 3–4 × 8, cells ≤3 × 14, note? | 阶段泳道（Now/Next/Later 或季度）× 工作流；每格 ≤1 行 | 咨询、BP、年终、政务 |
| gantt | 甘特图 | title:20, tasks 3–6 × 12, periods 4–8, progressNote:24? | 横轴周/月/季，任务行；里程碑菱形；≤6 行 | 实施计划、科研计划 |
| kpi-row | KPI 行 | title:22, kpis 3–4 × (value:8 + label:10 + delta:8? + status), insight:30?, source:34? | 一行 3–4 张 KPI 卡；大数字 + 标签 + 同比/环比；状态=颜色 + 符号/文字 | 周报、年报、述职、BP |
| big-number | 大数字 | title:24, number:8, unit:4, caption:32, context:36? | 超大数字占视觉中心；一句解释 + 一句背景；一页一个数字 | 发布、年报、案例 |
| comparison | 对比 | title:20, left/right × (head:8 + 3 points:16), verdict:28? | 左右分栏/前后对照；维度对齐；中间 vs；底部一句结论 | 咨询、发布、培训正反例 |
| table | 表格 | title:20, columns 3–5 × 8, rows 4–6 × 14, highlight:16?, source:34? | 表头加粗/底色；首列左对齐、数值右对齐；≤6 行；高亮一行/列；不合并单元格 | 科研、财务、年报、参数 |
| chart | 图表页 | title:24, chartSpec, takeaway:26?, annotations ≤2 × 14, source:34?, altText | 标题=结论；图占 65–75%；注释 1–2；来源左下；图例 ≤4；详见 §2 | 全场景 |
| quote | 引用 | quote:44, attribution:22, source:30?, portrait? | 引文大字号 + 左引号；署名完整（姓名/职务/机构）；≤3 行；不放装饰大图 | 案例、培训、品牌 |
| case | 案例/成果 | title:20, challenge:24, action:24, results 3 × (value:8 + label:8), logo?, source? | 上：客户/场景；中：挑战→做法→结果；结果用 2–3 个数字；logo 需授权 | BP、咨询、年终、发布 |
| persona | 用户画像 | title:16, name:10, role:12, attributes 3 × 16, quote:24?, photo? | 左照片/右 3 条特征 + 一句原声；一页一个人物 | 产品、UX、培训 |

### 5.3 商业、收尾与品牌/数据年报/附录（15 个）

| id | 名称 | slots（name:maxChars） | 布局要点 | 典型场景 |
|---|---|---|---|---|
| risk | 风险与对策 | title:20, risks 3 × (risk:12 + impact:6 + mitigation:20 + severity), note? | 3 行风险表/卡片；影响用高/中/低 + 图标（不只靠颜色）；每风险一条对策 | 咨询、政务、基金、周报 |
| pricing | 定价/融资条款 | title:18, tiers 2–3 × (name:8 + price:8 + features 4 × 12 + cta:8), footnote:36? | 2–3 列价格卡，中间推荐项高亮；特性对齐；底部注释/口径 | BP、发布、商业方案 |
| competitive | 竞争格局 | title:20, players 3–5 × 8, axes 2 × 8, ourPos:20?, proof:24? | 2×2 或对比表；我方位置用形状 + 文字；数据来源 | BP、咨询、发布 |
| swot | SWOT | title:16, 4 quadrants × 3 items × 12, soWhat:30? | 2×2，每格 ≤3 条；底部一句策略含义；不堆 5 条以上 | 商业方案、年终 |
| team | 团队 | title:16, members 3–4 × (name:8 + role:10 + credential:18 + photo), note? | 3–4 人横排，头像 + 姓名 + 职责 + 1 条背书；不堆 8 个小头像 | BP、答辩致谢、品牌 |
| activity | 练习/工作坊 | title:18, task:36, time:8, output:24, grouping:10? | 任务 + 时长 + 产出物 + 分组；大留白；可选计时条；不放知识点 | 培训 |
| cta | 行动号召/下一步 | title:16, action:16, nextSteps 3 × (label:16 + owner:8? + due:8?), contact:28? | 一个主行动 + 3 个下一步（负责人/截止）；联系方式/二维码可选 | BP、发布、政务、周报 |
| thankyou | 致谢/Q&A | title:12, subtitle:20?, contact:32?, qa:8? | 大字「谢谢/请批评指正」+ 联系方式；极简；可放 Q&A 提示 | 全部 |
| references | 参考资料 | title:12, refs 4–6 × 56, styleNote:20? | 编号/作者-年份；字号可小（≥11pt/22px）；>6 条进附录 | 答辩、科研、年报、品牌 |
| appendix | 附录/备份 | title:16, note:28, content, source:30? | 备份页，允许高密度；标「附录/备份」；不计入主线时长 | 全部 |
| brand-logo | Logo 规范 | title:16, logo, clearSpace:20, minSize:10, donts 3 × 14 | 左 logo 展示 + 右规范（安全区/最小尺寸/错误用法）；不拉伸/变色/加阴影 | 品牌手册 |
| brand-color | 色彩规范 | title:16, swatches 4–6 × (name:6 + hex:7 + ratio:5?), usageNote:28? | 色块 + 名称 + HEX/CMYK/Pantone；标主/辅/强调比例；对比度提示 | 品牌手册 |
| brand-type | 字体规范 | title:16, roles 2–3 × (role:6 + font:14 + size:8 + weight), specimen:40? | 字体样张 + 层级规则；中西文对照；标字重与行距 | 品牌手册 |
| brand-voice | 语气/语言 | title:16, principles 3 × (word:6 + desc:20), do/dont 2 × 18 | 3 条语气原则，每条一个「这样说/不这样说」示例 | 品牌手册 |
| data-cover | 数据封面/年报跨页 | title:18, heroNumber:8, heroLabel:10, support 2 × (value:8 + label:8), source:30? | 年报封面：1 个主数字 + 2 个辅数字；年份 + 口径；可深色大字 | 数据年报 |

**计数**：7 + 18 + 15 = 40。覆盖任务要求的封面、章节页、行动标题+证据、三栏卡片、矩阵、漏斗、金字塔、路线图、甘特、时间线、KPI 行、大数字、对比、persona、定价表、团队、引用、致谢，并补 objectives/activity（培训）、risk/competitive/swot、brand-*、data-cover、appendix/references。

### 5.4 使用规则与 schema

- 一套 deck 的版式族 3–5 种，不每页换；同族只变密度/焦点，不变网格。
- 内容页默认行动标题；cover/section/thesis/quote/thankyou 例外。
- 密度节奏：1 个高密度页（table/chart）后跟 1 个呼吸页（thesis/big-number/section）；相邻页不要同一「三栏卡片」。
- 大纲阶段按 slots 逐项填；超出 maxChars 的槽位 → 改写/合并/拆页/进讲稿（notes），不自动缩字号。

    {
      "id": "assertion-evidence",
      "name": "行动标题+证据",
      "role": "content",
      "density": "medium",
      "goals": ["evidence", "chart", "proof", "comparison"],
      "slots": {
        "title": { "maxChars": 24, "required": true, "role": "sp:title" },
        "visual": { "required": true, "types": ["chart", "diagram", "photo", "table"], "role": "sp:visual" },
        "caption": { "maxChars": 36, "optional": true, "role": "sp:caption" },
        "source": { "maxChars": 34, "optional": false, "role": "sp:source" },
        "altText": { "required": true, "role": "sp:alt" }
      },
      "layout": { "grid": "12col", "visualHeight": "0.60-0.75", "align": "left" },
      "pageTypeHints": ["evidence", "content"]
    }

- 与现有模板包字段对应：BuiltinPackSlotSchema { maxChars?, optional? } 可直接复用；goals 对应 layout.goals；pageTypeHints 可与大纲/Job 的 pageType 词表对齐（建议：cover / agenda / summary / problem / solution / evidence / data / kpi / comparison / matrix / roadmap / timeline / process / case / team / pricing / risk / ask / cta / appendix / brand / section / closing）。
- 角色（role）建议：opening | framing | content | evidence | decision | closing | appendix | brand；role 用于版式族约束（例如 evidence 页必须有 visual + source）。


## 6. 演示无障碍与投影可读性

### 6.1 WCAG 2.2 速查（与 deck 直接相关的 SC）

| SC | 级别 | 要求 | 在 deck 的落点 |
|---|---|---|---|
| 1.4.3 对比（最小） | AA | 文本 4.5:1；大字（18pt 或 14pt 粗体）3:1[37] | 正文/图注/轴标签/按钮文字；PPTX 按 pt 判定；HTML 在 1920 舞台按 2px=1pt 换算 |
| 1.4.11 非文本对比 | AA | 图形对象/UI 部件对相邻色 ≥3:1[38] | 图表系列、线条、图标、输入框、翻页按钮 |
| 1.4.1 颜色的使用 | A | 颜色不能是传达信息的唯一视觉手段[39] | 系列加直接标签/线型/形状；状态灯配文字/符号；正负配 ↑↓ |
| 1.3.1 信息与关系 | A | 结构化语义可被程序化识别 | HTML 用真实 h1-h3/p/ul/table；PPTX 用标题占位符、列表、表格（不把表格画成文本框） |
| 1.3.2 有意义的顺序 | A | 阅读顺序与视觉顺序一致 | HTML DOM 顺序=视觉顺序；PPTX Selection Pane 阅读顺序；装饰元素置后/标 decorative |
| 2.4.6 标题和标签 | AA | 标题描述主题/目的 | PPTX 每页唯一标题；HTML 每页唯一 h1；视觉隐藏仍保留占位符（隐藏标题）[41] |
| 2.2.2 暂停、停止、隐藏 | A | 自动移动/闪烁/滚动/更新 >5s 可暂停 | 自动播放的 HTML 演示/循环动画提供暂停键；否则默认手动翻页 |
| 2.3.1 三次闪烁 | A | 1 秒内闪烁 ≤3 次 | 发布/营销动效不得用快速闪烁；转场用淡入 |
| 1.4.4 调整文本大小 | AA | 文本可放大到 200% 不丢信息 | HTML rem/em 布局 + 溢出处理；PPTX 提供 PDF/大纲文本替代 |
| 1.4.12 文本间距 | AA | 不因用户覆盖行高/字距/段距而丢内容 | HTML 容器定高需谨慎；用内容自适应或可滚动备注区 |
| 2.4.7 焦点可见 | AA | 键盘焦点可见 | HTML 翻页按钮/链接可见 focus ring；键盘 ←→/Space 可用 |
| 2.4.11 焦点不被遮挡 | AA（2.2 新增） | 焦点元素不被粘性内容遮挡 | 固定页脚/进度条不要盖住交互控件 |
| 2.5.8 目标尺寸 | AA（2.2 新增） | 指针目标 ≥24×24 CSS px | HTML 翻页/目录按钮 ≥44×44px 更稳 |
| 1.2.2 字幕 | A | 预录视频有字幕 | 内嵌视频/录屏需字幕；插件视频形态已有字幕链路可复用 |
| 3.1.1 页面语言 | A | 页面语言可程序化识别 | HTML html lang="zh-CN"；混合 EN 片段 lang="en" |
| 2.5.7 拖动 | AA（2.2） | 拖动操作有非拖动替代 | 仅当 HTML 有拖拽交互（如对比滑块）时 |

**Microsoft PowerPoint 无障碍检查项（直接抄进流程）**[41]：每页唯一标题（可用隐藏标题）；所有图片/图表/示意图有替代文本；阅读顺序正确（选择窗格）；表格尽量简单、不要拆分/合并/嵌套单元格，并指定表头行；链接文字有意义（不要「点这里」）；字号 18pt 以上、无衬线字体、足够留白；文本/背景对比充分；视频有字幕；慎用自动切换与复杂动画；交付前跑 Accessibility Checker。**注意**：PPTX 的 alt text 应放进 shape 的 descr 属性（python-pptx 可写），而不是只在旁注里写。

### 6.2 投影可读性基线

- 字号：按 §3.3 场景矩阵；底线 = Microsoft 建议 18pt+[41]、Brighton 建议 heading 32–44pt/body 24–32pt/bullets 20–24pt[42]、Kawasaki 10/20/30 的 30pt 下限[32]。本报告建议：普通室内/录屏正文 16–18pt，中大场地 18–24pt；不要用 14pt 作为投影正文，只留附录。
- 对比：正文目标 ≥7:1，绝对下限 4.5:1；大字 ≥3:1；图形 ≥3:1[37][38]。投影仪会洗淡中间调：避免薄字重（<400）、避免浅灰正文、避免纯红/纯绿小字；用近黑/近白端值；必须在实际投影或渲染 PNG 上检查。
- 密度：每页 1 个主信息；标题 ≤2 行/24 字；正文 ≤4 点 × 2 行；图表 ≤1 个；可见中文字符（不含来源）≤ 60 字为宜；读者 5–10 秒能拿到本页结论。高密度页之后接呼吸页。
- 灰度测试：把渲染页转灰度，关键区分仍可读（颜色不是唯一编码）；色盲测试：用 Datawrapper 自动色盲检查或类似模拟（红绿色盲）[46][17]。
- 屏幕与观看：缩到 30% 仍可辨主标题/主数字；从房间最后一排看最次要标签（图注/来源）是否可读；线下测试目标投影机（亮度/对比/色偏）。
- 动效：默认手动翻页；自动播放需暂停/停止；转场单一（淡入/无）；单页元素序列 1.5–2.5s（与 design-tokens 一致）；prefers-reduced-motion 时关闭非必要动效；静态导出（PDF/PNG）必须完整可读。
- 触摸/键盘：HTML 演示支持键盘翻页、focus ring、目标 ≥44px；提供页码/进度但不要成为视觉噪声；放映模式无滚动条。

### 6.3 机检规则（可直接实现，接入 ppts_check / 缺陷门）

    // 伪代码：阈值集中在 accessibility.ts，按 role 取值
    const SC = { text: 4.5, largeText: 3.0, nonText: 3.0 };
    function relLuminance(hex) { /* WCAG 2.x 公式 */ }
    function contrast(a, b) { const [hi, lo] = [relLuminance(a), relLuminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); }

    function checkSlide(slide, room) {
      const issues = [];
      // 1) 对比
      for (const t of slide.texts) {
        const isLarge = t.pt >= 18 || (t.bold && t.pt >= 14);   // WCAG large text[37]
        if (contrast(t.color, t.bg) < (isLarge ? SC.largeText : SC.text)) issues.push(err("A11Y-CONTRAST-TEXT", t));
      }
      for (const g of slide.graphics) {
        if (contrast(g.color, g.bg) < SC.nonText) issues.push(warn("A11Y-CONTRAST-NONTEXT", g));
      }
      // 2) 标题
      if (!slide.title || !slide.title.trim()) issues.push(fail("A11Y-TITLE-MISSING"));
      if (seenTitles.has(slide.title)) issues.push(warn("A11Y-TITLE-DUPLICATE"));
      // 3) 替代文本
      for (const v of slide.visuals) if (!v.altText) issues.push(fail("A11Y-ALT-MISSING", v));
      // 4) 字号/密度
      if (slide.role === "content" && slide.bodyMinPt < 14) issues.push(fail("A11Y-FONT-SIZE"));
      if (slide.chars > 120 || slide.bullets > 6 || slide.cards > 4) issues.push(warn("A11Y-DENSITY"));
      // 5) 颜色独立
      if (slide.seriesOnlyByColor) issues.push(fail("A11Y-COLOR-ONLY"));
      // 6) 表格
      if (slide.table && !slide.table.headerRow) issues.push(warn("A11Y-TABLE-HEADERS"));
      // 7) 动效
      if (slide.autoPlay && !slide.pauseControl) issues.push(fail("A11Y-MOTION-AUTOPLAY"));
      if (slide.flashPerSecond > 3) issues.push(fail("A11Y-FLASH"));
      // 8) CJK 红线
      if (slide.cjkItalic) issues.push(fail("CJK-ITALIC"));
      if (slide.fontFallbackMissing) issues.push(warn("CJK-FALLBACK"));
      return issues;
    }

建议错误码清单：A11Y-CONTRAST-TEXT（FAIL）、A11Y-CONTRAST-NONTEXT（WARN）、A11Y-TITLE-MISSING（FAIL）、A11Y-TITLE-DUPLICATE（WARN）、A11Y-ALT-MISSING（FAIL）、A11Y-COLOR-ONLY（FAIL）、A11Y-READING-ORDER（FAIL，视觉/源序不一致）、A11Y-TABLE-HEADERS（WARN）、A11Y-MOTION-AUTOPLAY（FAIL）、A11Y-FLASH（FAIL）、A11Y-LANG（FAIL，HTML 缺 lang）、A11Y-FONT-SIZE（FAIL）、A11Y-DENSITY（WARN）、A11Y-LINK-TEXT（WARN）、CJK-ITALIC（FAIL）、CJK-FALLBACK（WARN）。其中 alt text、标题唯一性、表头、阅读顺序、对比度优先做成 FAIL；密度/装饰只做 WARN 并由视觉门决定。

### 6.4 交付前无障碍清单（建议贴进 review-and-delivery.md 缺陷门）

1. 每页都有（可隐藏的）唯一标题；标题即页面结论。
2. 每个图片/图表/示意图都有 alt text（结论 + 关键数字 + 注释），且与图一致。
3. 正文/图注对比达标（在渲染 PNG 上抽样计算）；灰度下仍可读。
4. 颜色不是唯一编码（系列有直接标签/线型/形状；状态有文字）。
5. 表格有表头行、无合并/嵌套；数值右对齐；脚注可追溯。
6. 阅读顺序与视觉顺序一致（HTML DOM / PPTX Selection Pane）。
7. HTML：lang=zh-CN、键盘可翻页、焦点可见、目标 ≥24px（建议 44px）、无自动循环或可暂停、prefers-reduced-motion 生效。
8. PPTX：无自动切换/闪烁；转场简单；字号 ≥ 场景下限；无伪斜体；字体回退已预检。
9. 视频/录屏：有字幕/文字稿；关键信息不只存在于音频。
10. 静态导出（PDF/PNG）完整可读；交付包附「无障碍与投影检查结论」。

---

## 7. 对插件的落地建议

### 7.1 文件级改动清单（建议，不在本任务执行）

| 优先级 | 文件 | 操作 | 内容 |
|---|---|---|---|
| P0 | skills/shared/design-tokens.md | 更新 | 按 §3.7 替换 L24–L25、L35–L36、L41–L42，并在 CJK 段追加数字/标点/字重/alt 条款；新增 8 行业色板指针 |
| P0 | skills/pptx-pptx/references/narrative-frameworks.md | 新增 | §1.1 框架表、§1.1.2 行动标题公式/lint、§1.2 的 11 场景序列、§1.3 schema |
| P0 | skills/pptx-pptx/references/layout-patterns.md | 新增 | §5 的 40 原型（slots/maxChars/布局要点）+ 与 content_slots/goals 的映射 + 密度节奏 |
| P0 | skills/pptx-pptx/references/palettes-2026.md | 新增 | §4 趋势摘要（注明日期与二手来源）、3 条主题路线、8 套色板表、对比度验算、token schema、字体表 |
| P0 | skills/pptx-pptx/references/chart-selection.md | 新增 | §2 的 FT 决策树、19 条反模式、中文图表标签/数字/来源/alt 规范、takeaway 公式、chart spec |
| P0 | skills/pptx-pptx/references/cjk-typography.md | 新增 | §3 的字体栈/字重事实/字号映射/行距/标点/实现片段/QA（design-tokens 留红线，本文件存细则） |
| P0 | skills/pptx-pptx/references/accessibility.md | 新增 | §6 的 WCAG 2.2 SC 表、Microsoft 检查项、投影基线、机检伪代码、交付清单 |
| P1 | skills/pptx-pptx/references/design-principles.md | 更新 | 在「内容规则」「视觉反模式」「量化护栏」处链接新 references；不重复正文 |
| P1 | skills/pptx-pptx/references/domain-paradigms.md | 更新 | 把 6 领域扩为 11 场景，每个给 1 条弧线 + 1 个反模式；细节链到 narrative-frameworks |
| P1 | skills/pptx-pptx/references/review-and-delivery.md | 更新 | 缺陷门接入 §6.4 清单；机检层新增/计划新增：对比度、alt、标题唯一、表格表头、CJK 伪斜体；错误码沿用 §6.3 |
| P1 | skills/pptx-pptx/SKILL.md | 更新 | Step 顺序：场景判定→narrative 选页→大纲（含 action title + slots maxChars）→视觉方向→生成；引用新 references |
| P1 | 模板包数据（assets/builtin/<id>/context.json 或等价 narratives 来源） | 更新 | 用 §1.2 的 11 套 pages 填入 narratives；content_slots 用 §5 的 maxChars；goals 用 §5 的 goals 关键词；不改 base.pptx 版式 |
| P2 | src/builtin-templates.ts | 可选扩展 | §1.3 的 BuiltinNarrative 可选字段（scenario/pageBudget/requiredPages/pageRules）；仅加可选字段与解析，不改现有读取行为 |
| P2 | 主题方向 | 可选 | 新增 3 个可选主题包（云白秩序/编辑手作/高戏剧舞台），而非替换现有 16 模板；趋势只做主题变量 |

### 7.2 优先级路线图

- **P0（本轮 v2.3.3，文档/数据即可）**：§3.7 补丁 + §1.2 场景序列 + §2 图表规范 + §4 色板 + §5 原型 + §6 无障碍。改动集中在 references/ 与模板 narratives/slots，不动生成引擎。
- **P1（下一迭代，机检）**：把 §6.3 错误码落到 check_typography.py / validate_pptx.py（对比度、alt、标题唯一、表头、CJK 伪斜体）；在 ppts_task/ppts_job 大纲阶段校验 action title 与 slots maxChars（只 WARN，不阻断；除非模板契约要求）。
- **P2（可选）**：3 条主题方向作为独立主题包；narratives 可选字段；图表建议器接入大纲。

### 7.3 风险与注意事项

- **兼容性**：narratives 解析只读 title/pages（src/builtin-templates.ts:L701-L707），新增字段必须可选并由解析器忽略未知字段（当前即如此）；不要改现有 key 的 pages 语义（旧模板可能已消费同名 key）。新增场景用新 key（如 consulting-solution、brand-book），保留旧 key。
- **契约优先**：模板任务仍以 ppts_contract 的 levelRules 为准；本报告的 maxChars/字号是「自由设计 + 无契约」时的默认与大纲 WARN，不覆盖用户模板契约。
- **中文/国标引用**：GB/T 15835/15834 以官方文本为准；本报告引自政府网站转载版（[12][13]），落地前可再核对条款号。
- **趋势时效**：2026 趋势随时过时；建议在 palettes-2026.md 标注「检索日期 2026-12-29；2027 年复核」；不把趋势写进不可变的红线。
- **字体授权**：任何非 OFL 字体在模板内置前需记录许可来源；默认只用系统安全/开源字体。
- **色板语义**：8 套是起点不是唯一解；品牌 VI 已有色板时品牌优先，但需重新做对比度验算（尤其深色/浅色切换）。
- **无障碍机检局限**：对比度可程序计算；阅读顺序/alt 质量/图表是否误导仍需视觉门与人工判断；不可用机检 PASS 替代视觉门。


---

## 8. 引用来源（URL；访问日期 2026-12-29）

1. Pantone — Pantone Introduces the Pantone Color of the Year 2026: PANTONE 11-4201 Cloud Dancer：https://www.pantone.com/hk/en-hk/articles/press-releases/pantone-announces-color-of-the-year-2026-cloud-dancer
2. Pantone — PANTONE 11-4201 Cloud Dancer（雲上舞白）：色彩調色板：https://www.pantone.com/zh/zh-hk/articles/color-of-the-year/color-of-the-year-2026-color-palettes
3. Canva Newsroom — Imperfect by Design: The visual design trends set to define 2026：https://www.canva.com/newsroom/news/design-trends-2026/
4. Canva — Design Trends 2026：https://www.canva.com/design-trends/
5. MADTimes（韩）— 캔바, 2026 디자인 트렌드 공개（10 大趋势列表）：https://madtimes.co.kr/news/articleView.html?idxno=26272
6. 环球网 — Canva可画发布2026设计趋势并上线AI助手（中国十大风格点名 6 个）：https://m.huanqiu.com/article/4PZ4QpUBrGb
7. 广告门 — 从洞察到趋势：Canva可画上线 Canva AI 并发布 2026 年设计趋势：https://www.adquan.com/article/357468
8. Adobe Blog（JP）— クリエイターがアドビの2026年クリエイティブトレンドを活用する方法（4 大主题）：https://blog.adobe.com/jp/publish/2026/01/22/how-creators-leveraging-adobe-2026-creative-trends-jp-3
9. Adobe — 2026 Creative Trends Report（PDF）：https://business.adobe.com/assets/pdfs/resources/creative-trends-report/creative-trends-report-2026.pdf
10. Gleam Studio — Art Styles in 2026: 12 Design Trends for Web and Brand（第三方综合 Behance/Figma/Adobe；仅作二手参考）：https://www.gleamstudio.design/blog-post/design-trends-2026
11. W3C — 中文排版需求（clreq，zh）：https://w3c.github.io/clreq/zh/ ；TR 版：https://www.w3.org/TR/clreq/
12. GB/T 15835-2011《出版物上数字用法》（青海省地方志转载）：http://www.qinghai.gov.cn/sdfz/article/content/f26f22af86f8bd4a589e5f75840e78c3.html
13. GB/T 15834-2011《标点符号用法》（广西地情网转载）：http://gxfzb.gxdfz.org.cn/gxfzb/tzgg/201611/t20161123_32852.html
14. Financial Times — Visual Vocabulary（GitHub，含中文版海报说明）：https://github.com/Financial-Times/chart-doctor/tree/main/visual-vocabulary
15. Data Viz Project（by Ferdio）— 100 种可视化与 Function 分类：https://datavizproject.com/
16. Datawrapper Academy — Annotating your visualization in the Annotate tab（title/description/notes/source/byline/alt）：https://www.datawrapper.de/academy/annotate-tab
17. Datawrapper Blog — What to consider when visualizing data for colorblind readers：https://www.datawrapper.de/blog/colorblindness-part2
18. Datawrapper Blog — A friendly guide to choosing a chart type：https://www.datawrapper.de/blog/chart-types-guide
19. From Data to Viz — 图表选择决策树：https://www.data-to-viz.com/
20. Duarte — How to move presentation audiences with structure and story（Sparkline：What is / What could be / New Bliss）：https://www.duarte.com/blog/move-presentation-audience-with-story-techniques-in-presentations/
21. Garr Reynolds — 官网（Presentation Zen）：https://www.garrreynolds.com/
22. University of Notre Dame — Presentation Zen Rubric（Restraint / Simplicity / Naturalness）：https://twut.nd.edu/PDF/PresentationZenRubric.pdf
23. Barbara Minto — The Minto Pyramid Principle（官网）：https://www.barbaraminto.com/
24. Slideworks — How to use the SCR framework（Situation-Complication-Resolution）：https://slideworks.io/resources/how-to-use-McKinseys-scr-framework-with-examples
25. Offgen — Action Titles: 30 Before-and-After Examples for Consulting Slides（二手实践参考）：https://www.offgen.ai/en/blog/consulting-action-titles-examples
26. Assertion-Evidence — 官网（Michael Alley）：https://www.assertion-evidence.com/
27. Penn State Postdoctoral Affairs — Rethinking Research Presentations: The Assertion−Evidence Structure：https://postdoc.psu.edu/events/rethinking-research-presentations-the-assertion%E2%88%92evidence-structure-2/
28. 电通 — 広告ビジネス最前線（AIDMA から AISAS へ，PDF）：https://www.dentsu.co.jp/ir/data/pdf/dentsu-br157p3.pdf
29. Springer — Marketing Theory in Global Business Context（AIDMA steps 章节）：https://rd.springer.com/chapter/10.1007/978-4-431-55468-4_9
30. BusinessWeek — Carmine Gallo, Fire Them Up 节选（2007 iPhone 发布会，三法则，PDF）：http://www.businessweek.com/pdfs/2008/GalloChapter11.pdf
31. Manager Today — 賈伯斯：精簡的文字，才能傳遞最動人的訊息（三法则）：https://www.managertoday.com.tw/articles/view/14107
32. Guy Kawasaki — Pitching and Presenting Archives（10/20/30 Rule）：https://guykawasaki.com/category/pitching-speaking/
33. Stanford eCorner — Guy Kawasaki, Make a Great Pitch（PDF）：https://ecorner.stanford.edu/wp-content/uploads/sites/2/2004/10/1177.pdf
34. About Amazon — An insider look at Amazon's culture and processes（Working Backwards / PR/FAQ）：https://www.aboutamazon.sg/news/workplace/an-insider-look-at-amazons-culture-and-processes
35. AWS Builder Center — Working Backwards de Amazon: cómo decidir qué construir（PR/FAQ）：https://builder.aws.com/content/3Jc8uyMpnmlg6pfyFpG6sYqKAA3/working-backwards-de-amazon-como-decidir-que-construir-antes-de-escribir-una-linea-de-codigo
36. U.S. Army IKN — BLUF 写作（Purpose, Analysis, Voice, Concision；PDF）：https://www.ikn.army.mil/apps/IKNHostedWebsites/Home/DownloadPublishedDocument?PublicId=4a622fa6-6cbc-4b28-9849-e428da11d196
37. W3C WAI — Understanding SC 1.4.3 Contrast (Minimum)：https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
38. W3C WAI — Understanding SC 1.4.11 Non-text Contrast：https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html
39. W3C WAI — Understanding SC 1.4.1 Use of Color：https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
40. W3C WAI — WCAG 2.2 Quick Reference：https://www.w3.org/WAI/WCAG22/Quickref/
41. Microsoft Support — Make your PowerPoint presentations accessible to people with disabilities：https://support.microsoft.com/en-us/office/make-your-powerpoint-presentations-accessible-to-people-with-disabilities-6f7772b2-2f33-4bd2-8ca7-dae3b2b3ef25
42. University of Brighton — Oral Presentations 指南（推荐字号）：https://iop.eventsair.com/np2026/oral-presentations
43. Northern Illinois University CITL — Gagné's Nine Events of Instruction：https://www.niu.edu/citl/resources/guides/instructional-guide/gagnes-nine-events-of-instruction.shtml
44. IAS — How to write and submit a research manuscript（IMRaD，PDF）：https://iasociety.org/sites/default/files/JIASWebinar-WriteSubmitResearchManuscript-Pres.pdf
45. NHSBSA Digital Playbook — Decluttering and pulling focus（数据可视化去装饰）：https://nhsbsa.github.io/nhsbsa-digital-playbook/data/data-visualisation/decluttering/
46. Datawrapper Docs — How to use Datawrapper's automatic colorblind check：https://www.datawrapper.de/docs/automatic-colorblind-check
47. Hootsuite — Social media style guide: Template, examples, and tips for 2026（品牌风格指南要素）：https://blog.hootsuite.com/social-media-style-guide/
48. bygravity — Weekly business review agenda and decision log template（WBR 结构，二手实践参考）：https://www.bygravity.com/blog/weekly-business-review
49. Datawrapper Academy — How to write good alternative descriptions for your data visualization：https://www.datawrapper.de/academy/how-to-write-good-alternative-descriptions-for-your-data-visualization
50. 仓库内引用：skills/shared/design-tokens.md；skills/pptx-pptx/references/design-principles.md；skills/pptx-pptx/references/domain-paradigms.md；skills/pptx-pptx/references/review-and-delivery.md；src/builtin-templates.ts（行号见正文）。

**来源核验备注**：Canva 全球趋势页对自动抓取返回 403，Canva 10 大趋势名称取自 Canva Newsroom 的检索摘要 + MADTimes 2026-01-01 的报道交叉核对；Canva 中国十大风格仅有 6 个在官方稿中被点名，其余以「等」表述，不编造；Behance 未检索到独立官方 2026 年度趋势报告，[10] 为第三方综合，仅作参考；Pantone Cloud Dancer 的 #F0EEE9 为第三方 sRGB 公布值（iColorPalette 等），Pantone 新闻稿未直接给出 HEX，落地时以 Pantone Connect/官方色卡复核；对比度由本报告按 WCAG 相对亮度公式计算（见附录 A）。

---

## 附录 A：8 套色板的对比度验算明细（WCAG 2.x）

计算方式：相对亮度 L = 0.2126R + 0.7152G + 0.0722B（sRGB 线性化后）；对比度 = (L1 + 0.05) / (L2 + 0.05)。阈值：正文 4.5:1，大字 3:1，非文本图形 3:1[37][38]。

| 色板 | ink/bg | muted/bg | primary/bg | accent/bg | onPrimary/primary | chart 最小值/bg | 最低文本对 | 判定 |
|---|---|---|---|---|---|---|---|---|
| tech-saas | 16.33 | 5.95 | 6.30 | 5.14 | 6.70 | 4.69 | 4.69（success/bg, chart） | PASS |
| finance-dark | 15.33 | 8.24 | 7.14 | 10.53 | 7.14 | 7.14 | 6.42（danger/bg） | PASS |
| health | 14.32 | 6.22 | 4.69 | 5.69 | 4.95 | 4.69 | 4.69（primary/bg, chart） | PASS |
| education | 15.82 | 6.66 | 5.70 | 6.54 | 5.96 | 4.89 | 4.89（chart） | PASS |
| government | 15.37 | 6.91 | 7.34 | 7.83 | 7.86 | 5.00 | 5.00（chart） | PASS |
| esg | 15.12 | 6.69 | 5.77 | 5.48 | 6.23 | 4.06 | 4.06（chart） | PASS |
| retail | 16.50 | 6.99 | 5.59 | 4.93 | 5.87 | 4.82 | 4.82（chart, success/bg） | PASS |
| culture | 14.94 | 6.58 | 8.37 | 5.63 | 9.59 | 5.17 | 5.17（chart） | PASS |

补充：semantic 色对 bg 的最低值——tech success 4.71；health success/warning 4.76；education success 4.89；retail success 4.82；其余均 ≥5.0。金融（dark）使用浅色语义变体，最低 danger 6.42。

## 附录 B：11 场景速查（一行序列）

- BP/路演：cover → problem → solution → assertion-evidence → kpi-row → competitive → matrix → roadmap → team → pricing → cta → thankyou
- 咨询/解决方案：cover → exec-summary → agenda → problem → pyramid → solution → assertion-evidence×2–3 → comparison → roadmap → risk → pricing/cta → appendix
- 年终/述职：cover → exec-summary → kpi-row → chart → case×2 → problem → roadmap → ask → thankyou（竞聘：thesis→evidence×2→roadmap 90 天→ask）
- 培训：cover → objectives → agenda → problem → thesis → assertion-evidence/comparison → process → case → activity → exec-summary → activity → references → thankyou
- 学术答辩：cover → agenda → problem → assertion-evidence → process → chart×2–4 → table → pyramid/matrix → thesis → risk → references → appendix → thankyou
- 科研汇报：cover → thesis → assertion-evidence → process → chart×2–3 → table → chart → thesis → roadmap → references → appendix；基金版加 exec-summary/roadmap/kpi-row/risk
- 产品发布：cover → problem → thesis → assertion-evidence×3 → big-number → two-col(demo) → comparison → pricing → cta → appendix
- 政务汇报：cover → exec-summary → problem → process → kpi-row → case/chart → risk → roadmap → ask → appendix
- 周报/月报：exec-summary → kpi-row → chart（月报）→ assertion-evidence → risk → roadmap → appendix
- 数据年报：data-cover → exec-summary → section×3–5 → chart/big-number×N → case → chart（目标 vs 实际）→ references/appendix → thankyou
- 品牌手册：cover → thesis → section → brand-logo → brand-color → brand-type → brand-voice → brand-application×3–5 → references → appendix

## 附录 C：本次调研的局限与待补

- 未逐页渲染/实测任何 deck；字号与投影场景为文献经验值 + 换算，落地后需在目标机与投影仪复核（尤其微软雅黑在不同 Office 版本的 metrics）。
- 未阅读 skills/pptx-pptx/references/content-and-api.md 全部 API 细节；落地方案只依赖已知的模板包 slots/narratives 数据模型（src/builtin-templates.ts），若 API 另有 slot 约束需对齐。
- 8 套色板为「可用的起点」，未逐一做色盲模拟（建议用 Datawrapper 自动色盲检查[46]对每套 chart 序列跑一遍再入库）。
- 培训/品牌手册/政务的部分结构来自通用实践与二手资料，未找到单一权威国标；已尽量引用可核验来源，不编造标准号。
- 2026 趋势来源存在抓取限制（Canva 403、Behance 无官方报告），已在第 8 章备注；建议 2027 年初复核趋势章节。





