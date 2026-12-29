# 01 · AI 演示文稿市场调研（2025–2026）

> 面向 **dsh-super-ppts v2.3.3 升级** 的全网竞品调研：本地 Agent 驱动、可编辑 PPTX + 单文件 HTML 双形态，找差距、找机会。
> 调研时点：2026-12-29 · 作者：research-market（task-1）· 仓库基线：package.json v2.3.3（README 已含 v2.3.3 兼容口径）
> 证据口径：优先官网/帮助中心/官方文档；其次第三方评测与社区；搜索摘要未取到全文的会标注「摘要」。厂商自评、AI 生成评测站内容仅作线索。

---

## 0. 一页结论（TL;DR）

1. **竞争焦点已从「能不能生成」转到「生成完能不能改、能不能交付、像不像人做的」。** 「可编辑 PPTX」在 2026 年已是 table stakes（微软 Copilot、Google Gemini in Slides、Claude for PowerPoint、Gamma/Beautiful.ai/Canva 都声称输出可编辑 deck），但**导出保真仍是全行业最大抱怨源**：第三方测试称 Gamma 每 25 次 PPTX 导出图层保留率约 30%（字体错位、图层塌陷、图文重叠）[2]；Pitch 被评「导出 PPTX 字体偏移、元素被转成图片」[3]；WPS AI 专业模式默认整页图片，要等几分钟「编辑当前页」才可编辑 [23]；Gemini Canvas 的漂亮版式下载成 PPT 只剩纯文本 [18]。**「可验证的可编辑（native、可改、改完不坏）」是 dsh-super-ppts 最值得押的差异化。**
2. **Agentic PPT 进入「Agent 在画布内干活」阶段。** Gamma 5（2026-10-06）给 Agent 开沙箱：写自定义代码、画形状、排元素、生成图片、查资料、自检溢出/裁切，生成前先和用户打磨大纲 [1]；Claude for PowerPoint 已 GA：**定点修改单页、不重生成整份 deck**、把 bullet 转原生图表、在既有模板里迭代 [37]；Copilot in PowerPoint 有智能体模式 + Brand Kit & Skills [38][39]；Kimi K3 驱动的 Kimi PPT、千问办公「工作台-幻灯片」（大纲先确认、可选绑定本地工作目录、源文件落本地）都在做同一件事 [19][21]。**插件已经是 Agent 原生，优势在「给 Agent 眼睛和闸门」（渲染验收 + 确定性 QC + 模板契约），差距在「定点修订、证据链、品牌治理」这三类 Agent 时代的新基本功。**
3. **国内卖「快 + 免费/低价 + 模板多」，海外卖「工作流 + 品牌 + 协作」，两边都缺「专业交付质量」。** 国内导出稳定性普遍好于 Gamma，但设计感普遍弱、模板+GPT 填字导致内容空洞（虎嗅/APPSO [2]）；海外 Beautiful.ai 智能模板被称「PPT 牢笼」（规则越强越难改）[2][5]，Pitch 的 AI 对高要求 B2B 场景省时有限 [3]。**「先研究/证据、论点式标题、选对图表、来源可查、改一页只动一页」是仍未被满足的空白**（与 SlideCraft 2026-10 独立研究结论一致 [35]）。
4. **OSS/Agent Skill 生态爆发，是机会也是分发压力。** 2025-12 起的 ppt-master（59.7k★）、OfficeCLI（31.8k★）、frontend-slides（30.4k★）、guizang-ppt-skill（27.6k★）都是「跑在 Claude Code/Codex/Cursor 等 Agent 里的技能/CLI」[35]；HTML deck 被该生态称为「AI 生成演示的首选格式：到处能渲染、能嵌任何东西、可版本控制、不会因缺字体在董事会上崩」[36]。**插件走的是同一路线且自带面板/闸门/双形态，但需要补齐「像 Skill 一样被任何 Agent 调用」的分发面与 HTML 上台能力。**
5. **趋势下注顺序：** ① 可验证可编辑 + 单页定点修订（现在）；② 品牌一致性闸门 + 换肤/restyle（现在–2027 H1）；③ 证据先行 + 咨询级图表/叙事（2027 H1）；④ HTML 讲者模式/电影感动效/视频导出（2027 H1–H2）；⑤ 本地化、AI 配图一致性治理（2027 H2）。**不追：** 实时协作、观看分析、海量模板市场、数字人视频（SaaS 护城河，与本地/隐私定位相悖；Tome 2025 关停 Slides 转销售即是纯托管演示形态的反面教材 [9][10]）。
6. **Top 3 立刻可做的升级（v2.3.4 级）：** (a) 「可编辑性审计」ppts_editability + 交付 manifest 字段；(b) 「单页定点修订」协议 + ppts_revise 工具（改一页只重跑一页，其余页字节级不变）；(c) 「品牌套件」brand.json 一等对象 + ppts_brand 合规检查（颜色/字体/logo/标题规范），并让讲稿备注默认生成。

---

## 1. 调研范围、方法与证据强度

- **国际（10）**：Gamma、Beautiful.ai、Tome、Pitch、Canva Magic Design、Plus AI、Presentations.ai、SlidesAI、Google Gemini（Nano Banana / Nano Banana Pro 做 PPT）、PPTAgent（论文/开源，另含 Presenton、ppt-master 等 OSS 生态）。
- **国内（13）**：Kimi PPT、讯飞智文、WPS AI（AIPPT）、百度文库智能 PPT、腾讯文档 AI PPT、boardmix（博思 AIPPT）、iSlide AI、稿定 AI PPT、MindShow、AiPPT、秒出 PPT、美图 LivePPT、通义千问/千问办公。
- **维度**：核心工作流（输入→大纲→生成→编辑→导出）、称赞/抱怨、模板与设计系统、导出格式与 PPTX 可编辑性、品牌套件/主题切换、图表与配图、演讲备注、协作与分享。
- **方法**：`web_search` 40+ 查询 + `web_fetch` 30+ 页面（官网、帮助中心、OMR/Prezent/Techreviewer/UgliAI/36氪 评测、WPS 社区实测、秋叶合集、GitHub/arXiv、官方发布稿）。部分站点（G2、多家官网、Google Blog）超时或反爬，相应结论改用检索摘要并标注。
- **重要偏差**：① 评测站内容可能为 AI 整理（UgliAI 自述「AI 整理、机器校验、人工抽检」）；② 厂商对比文（Prezent、Skywork 类）有利益相关；③ 星数来自第三方研究笔记 [35]，未逐一核验；④ 产品价格/功能变动快，报告只用于方向判断，落地前需实测。

---

## 2. 2025–2026 市场格局与关键事件

- **市场规模**：AI 演示生成市场 2025 年约 19.4 亿美元 → 2026 年约 24.3 亿美元，CAGR 约 25.6% [42]（GII 摘要）。
- **四阵营**：
  1. **Web-first SaaS**：Gamma、Beautiful.ai、Pitch、Canva、Presentations.ai、国内 Kimi/讯飞/WPS/百度文库/腾讯文档/通义/美图/AiPPT 等。卖点是「快 + 模板 + 在线协作」，正在被「Office 原生 + Agent」两头挤压。
  2. **Office 插件/内嵌**：Plus AI、SlidesAI、Presentations.ai add-in、Claude for PowerPoint（GA 2026）、Copilot in PowerPoint（智能体模式 + Brand Kit）、Gemini in Slides（Nano Banana Pro / Help me visualize / Beautify this slide）。优势：最终交付就在 PowerPoint/Google Slides 里，无「导出损耗」。
  3. **通用 Agent/工作台**：Kimi Agent（K2.5 2026-01-27、K2.6 2026-04-20；PPT/Slides 垂类工具）[20]、千问办公幻灯片工作台（本地工作目录 + 大纲确认）[21]、ChatGPT 插件生态、Genspark/Manus（2025 起；Genspark 导出 PPTX/PDF/Google Slides）。卖点是「研究 + 生成 + 多工具」，短板是设计品位与可控性 [2]。
  4. **开源/Agent Skill**：PPTAgent（2025-01，两步式 edit-based + PPTEval 内容/设计/一致性）[34]；ppt-master、OfficeCLI、frontend-slides、guizang-ppt-skill（2025-12 起集中爆发）[35]。卖点：免费、可编程、原生 PPTX/HTML、可被任何 Agent 调用。
- **时间线（与本插件相关的关键节点）**：
  - 2025-01：PPTAgent v1（参考演示抽取版式/内容 schema → 大纲 → 迭代编辑动作）[34]。
  - 2025-04：Tome 宣布关闭 Tome Slides，转做销售 AI 助手（「搞定交易，而非幻灯片」）[9][10]。
  - 2025-11：Google Slides 接入 Nano Banana Pro：「Help me visualize」生成信息图/图/图表，「Beautify this slide」一键美化 [17]。
  - 2026-01-27 / 04-20：Kimi K2.5 / K2.6 发布，Agent 原生 Office 文件输出（含自动 PPT 生成与视觉叙事）[20]；Kimi PPT 由 K3 驱动，支持切页/GIF/交互动效与字体嵌入导出 [19]。
  - 2026-06-30：Gemini in Slides 可生成完整、原生可编辑的 Google Slides 文件（第三方综述 [40]）。
  - 2026-07：虎嗅/APPSO 长文给行业泼冷水：内容空洞、导出混乱、模板牢笼、通用 AI 不通用 [2]。
  - 2026-10-06：Gamma 5 发布（重做编辑器 + 更强 Agent + 扩展视觉风格库；直面「AI 味」）[1]。
  - 2026-10-13：Copilot in PowerPoint 引入 Brand Kit 与 Skills [38]；Office 2026 Ignite 讲「从应用到 Agent 型工作系统」[39]。
  - 2026 年内：Claude for PowerPoint 进入 GA（定点改单页、原生图表、模板合规）[37]；Claude `pptx` skill 与 PowerPoint add-in 被独立研究列为「可编辑 deck 已 table stakes」的证据 [35]。
  - 2026-12-15：Kimi PPT 用户指南更新；Kimi 产品线已有「技能/插件/Agent 集群」[19][20]。
  - 2026 H2：OpenAI/Gemini/Claude 的演示能力与 Office 原生能力继续收口（SlideCraft 研究笔记归纳：生成 deck 已不是差异化，咨询级质量才是）[35]。

---

## 3. 功能矩阵

图例：✅ 明确具备 ｜ ◐ 部分/有限 ｜ ✗ 未见或不做 ｜ ? 本次未核实。矩阵只记录本次检索到的证据，避免「按印象填」。

### 3.1 国际产品

| 产品 | 工作流（输入→大纲→生成→编辑→导出） | 导出 / PPTX 可编辑性 | 模板与设计系统 | 品牌 / 主题切换 | 图表与配图 | 备注/演讲 | 协作/分享 | 口碑（赞 / 怨） |
|---|---|---|---|---|---|---|---|---|
| **Gamma** | 文本/文件/链接 → 与 Agent 打磨大纲（论点、受众、视觉方向）→ 生成 → 自由编辑/Agent 沙箱自检 → 分享或导出 [1] | PPTX/PDF/PNG，Web 优先。**第三方称 25 次导出仅 ~30% 图层保留**，字体错位/图文重叠 [2]；Gamma 5 称导入保真从 ~30% 提到 >97%（内部基准）[1] | 数千套（人设计 + AI 扩展）；Gamma 5 扩展视觉风格库 [1] | Gamma 5 跨项目保留品牌偏好、自定义指令、工作区模板；~20 个连接器（Slack/Granola/Fireflies/Fathom 等）[1] | 倾向插画而非 AI 照片（避免畸形/光照不一致/细节不合理）；沙箱可生成图片；自动检查溢出/裁切 [1] | ?（本次未取到官方备注文档） | 链接分享/在线演示/团队协作（SaaS 形态） | 赞：快、网页预览好看、风格多；怨：积分/计费与客服、导出限制与保真 [8][2] |
| **Beautiful.ai** | 选 Smart Slide 类型 → 填内容自动排版；或 Create with AI（prompt/大纲/文档/链接 → 草稿）；Classic Slides 自由画布 [5] | 可编辑 PowerPoint（**含演讲备注**），另有 PDF/图片等 [6] | 300+ 智能版式（时间线/对比/要点网格等），随内容自动重排 [5] | 团队/企业工作区：共享主题、版式库、权限、观看分析 [5] | 智能版式含数据/对比/流程类；配图随版式适配 [5] | 备注可随 PPTX 导出 [6] | 团队工作区、共享主题/版式库、观看分析 | 赞：省排版时间、快、一致的观感；怨：版式 rigidity、导出要清理、自动续费年付；G2 4.6(196) vs Trustpilot 3.0(~220)；被称「PPT 牢笼」[5][2] |
| **Tome** | 历史上 prompt→AI 叙事大纲→生成→编辑→分享/导出；**2025-04 关闭 Tome Slides**，转销售 AI 助手 [9][10] | 当前不再作为 PPT 产品；历史支持导出 | 强设计叙事模板（已停止 PPT 业务） | — | — | — | — | 赞：设计感强、曾是最快破百万用户的效率工具；怨：商业化失败、未打入专业销售/营销人群 [9][10] |
| **Pitch** | prompt → AI 生成 on-brand deck；团队工作区模板/实时编辑；导出 PPTX/PDF | PPTX：评测称**字体偏移、元素被转成图片** [3] | 免费+专业模板、常用字体/颜色；AI 生成按品牌 | 团队品牌模板、品牌主题；deal rooms 品牌化 | 配图/图表/嵌入；AI 改写/remix | ? | 实时协作、共享模板、deal rooms、互动分析 | 赞：界面直观、模板/实时协作/复制伙伴 deck 省时；怨：取消订阅/扣费、版式控制不足、AI 对高要求 B2B 省时有限 [3][4][11] |
| **Canva Magic Design** | prompt/大纲/上传文档 → 生成多页 deck → Canva 编辑器 → 导出 | 可导出 JPG/PNG/PDF/**PPTX** [12]；第三方教程提示导出需通用字体、否则易跑版（厂商内容，低置信） | 海量模板 + Magic Design 自动结构/版式/配色 | **Brand Kit（Pro）**：logo、品牌色、字体 [12] | 海量素材/图片/图表/元素；Magic 系列 AI 工具 | ?（未核实演讲备注） | 实时协作、评论、分享链接 | 赞：模板/素材生态、易用、设计上限；怨：导出 PPTX 字体与排版保真（第三方）[45] |
| **Plus AI** | 在 Google Slides/PowerPoint 内：prompt 或上传 PDF/Word/PPTX/文本 → 生成/改写/remix 单页 → 直接保留在宿主 | 在 Slides/PowerPoint 内生成，**天然原生可编辑**；图表/表格「fully editable」[13] | 数百版式 + 设计师模板；Remix 把任意文本页改成指定设计；预设库/自定义指令 | 团队品牌模板（bring AI to your existing templates）；Custom branding [13] | AI 图片（风格预设）、自动图标、图表/表格可编辑；AI chart maker | Presentation Agent API / MCP Server / AI presentation narrator / Live Snapshots（官网导航）[13] | 走 Google/Office 协作；API/MCP 开发者集成 | 公开评测样本少（Techreviewer 仅 6 条 [43]），未形成稳定负面主题；风险：加载项形态受宿主限制、额度/价格 |
| **Presentations.ai** | PDF/Word/表格/URL/文本 → 生成 → 编辑 → 导出；团队平价套餐；面向开发者的 Beta API [15] | **原生 PPTX**：可编辑文本、矢量形状、带底层数据的真实图表对象、版式、演讲备注 [14][15] | 模板/设计系统；企业级 | **Brand Sync** 自动提取 logo/字体/配色 [14]；品牌化团队 | 真实图表对象、配图 | 演讲备注随 PPTX 导出 [15] | 团队套餐、企业协作；API/Agent | 赞：企业品牌化、原生导出质量；怨：Marketplace 评论提到等待过久、Pro 许可/账号重置、客服响应 [46] |
| **SlidesAI** | 平台 + Google Slides 插件 + PowerPoint 加载项 + ChatGPT 插件；prompt/笔记/文档/PDF/图片 → 大纲审阅 → 生成 → Agent 对话/命令面板编辑 → 导出 [16] | 导出 PowerPoint、Google Slides、PDF；可去水印；可嵌入网站 [16] | 主题/版式/Style Builder/上传自有字体/自定义主题/从版式加页 [16] | Brand Kit（用品牌版式/logo/字体）[16] | 图库图 + AI 图、去背景；图表（类型/数据/注释）、Mermaid 图 [16] | 「speaker-ready content」（帮助中心自述）[16] | 评论/提及/分享通知、团队与组织席位、连接器、嵌入、动效/切换 | 赞：插件触达广、功能面全、上手快（Marketplace 好评：简单、建议准）[47]；怨：AI 额度/付费分层、生成等待、深度编辑仍依赖宿主 |
| **Google Gemini（Slides + Nano Banana Pro）** | Slides 侧栏：Help me visualize 生成信息图/图片/图表；Beautify this slide 一键美化；Gemini in Slides 自 2026-06-30 生成完整**原生可编辑**多页文件 [17][40]；也可在 Canvas 先出 HTML 预览 | 原生 Google Slides；但用户抱怨 Canvas 预览版式下载成 PPT 只剩纯文本（预览是 HTML/代码，不是 PPTX）[18] | Google Slides 主题/版式；Gemini 生成式版式 | Workspace 企业品牌/模板治理（结合 Gemini 的 Workspace 能力） | Nano Banana Pro 生图/信息图/图表；图/版式一致性强 | ? | Google Workspace 原生协作/评论/分享 | 赞：原生可编辑、Nano Banana 配图强；怨：Canvas→PPTX 落差、生成结果不稳定、企业数据/权限顾虑 [18] |
| **PPTAgent（论文/开源，2025-01）** | 文档 → 分析参考演示抽取 slide-level 功能类型与内容 schema → 大纲 → 基于参考页迭代生成「editing actions」→ 输出；PPTEval 三维评估（Content/Design/Coherence）[34] | 编辑式生成、可评估；原生 PPTX（工程实现） | 从参考 deck 学版式/内容 schema | — | 参考页复用/编辑 | — | — | 学术：三指标全面优于 text-to-slides 基线；工程：参考质量决定天花板 |

### 3.2 国内产品

| 产品 | 工作流（输入→大纲→生成→编辑→导出） | 导出 / PPTX 可编辑性 | 模板与设计系统 | 品牌 / 主题切换 | 图表与配图 | 备注/演讲 | 协作/分享 | 口碑（赞 / 怨） |
|---|---|---|---|---|---|---|---|---|
| **Kimi PPT（Kimi Slides）** | 主题/文档 → 大纲 → 生成 → 在线改（K3 驱动）→ 导出 [19] | 导出 PPT 或图片；**可嵌入字体**，元素样式/页面布局/图表动画与 Kimi 内展示一致（官方指南）[19] | 智能模板；模板数量不算多 [24]；有信息可视化与切页/GIF/交互动效 [19] | ?（未见品牌套件） | 信息可视化、图表动画；配图/版式固定（Kimi 偏爱 dashboard 框套框）[2] | ? | Kimi 工作区/分享；Agent 模式可端到端出 Office 文件 [20] | 赞：免费下载、大纲严谨、K3 版动效/导出保真宣称；怨：编辑体验差（改元素/文字后 AI 不自动调排版，需手调）[30]、版式僵化/dashboard 套框、模板少 [2][24] |
| **讯飞智文** | 一句话/长文本/文档/**音视频** → 生成 PPT 或 Word → 在线编辑/美化/排版 → 导出；一键动效 + 自动演讲稿 [22] | PPTX/PDF/Word 等（具体导出与会员限制需登录核验）[22]；**下载源文件需付费** [24] | 主题/模板多 [24]；适合中文汇报/教学 | ?（企业品牌模板能力未核实） | AI 配图、润色/扩写；复杂品牌设计与专业图表仍需人工 [22] | **自动生成演讲稿**（等于备注/讲稿）；不等于数字人视频 [22] | ?（在线演示；协作未见） | 赞：输入源丰富（含音视频）、大纲快、中文排版/配图完成度较高、5★ 推荐 [24]；怨：下载源文件付费、套餐/积分不透明、转写/配图误差 [22] |
| **WPS AI（AIPPT）** | 主题/文档/大纲 → 生成大纲 → 对话改大纲 → 生成 PPT；经典/专业/创意三模式（专业模式基于 **HTML 网页智能布局**）；1000+ 模板；在线或 WPS 客户端改 [23] | 在 WPS/金山文档内原生可编辑；**专业模式默认整页图片**，需点「编辑当前页」等数分钟才可编辑 [23] | 1000+ 模板；三模式覆盖商务/学术/创意 [23] | 企业模板/WPS 生态（未逐项核实） | 创意模式全文字无配图；经典模式 AI 配图怪异、人物悬浮、裁切切脸、乱用图标 [23] | ?（未见自动备注；有 WPS 灵犀专家模式） | **支持多人编辑**；WPS 客户端/金山文档协作 [23] | 赞：内容质量较高、逻辑清晰、生成快、生态内切换方便、多人编辑 [23]；怨：**不能多轮精细化版式指令**（只能对话改文字，字体/版面/样式要手改）、专业模式丑、整页图不可编辑、生成失败频繁、配图消失需刷新、字体异常 [23] |
| **百度文库智能 PPT** | 主题/文件/图片 → 生成；模板库 + **上传模板/自定义模板** [27] | PPTX；**需付费下载**（有短期体验会员/联合会员）[24] | 海量模板（18 亿文档库兜底内容）[2][24] | 支持上传企业模板/自定义模板 [24] | 配图；排版审美被评「能看」水平 [2] | ? | 文库生态/在线预览 | 赞：内容有文档库依据（内容驱动型）、模板可上传；怨：付费墙、设计平庸、「快」与「好」之间有鸿沟 [2][24] |
| **腾讯文档 AI PPT** | 一句话 → AI PPT；生成后在文档内编辑；一键美化（整体换装 + 单页精修、自动排版、统调字体配色、文本订正）[28] | 腾讯文档内原生编辑、可导出 PPTX（生态内） | 模板；一键美化/换装 | 企业模板/品牌（腾讯文档企业版能力） | 配图/排版纠错 | ? | **原生多人协作/评论/分享**（腾讯文档优势） | 赞：协作顺、一键美化/单页精修贴心；怨：AI 生成能力偏保守、大厂生态内能力层级复杂（未见集中负面）[28] |
| **boardmix（博思 AIPPT）** | 主题/文件/白板内容 → AI 大纲 → 生成 → 白板/在线编辑（画布上手动排页）→ 导出 [32] | 导出标准 **PPTX/PDF/高清图片** [32] | 模板社区；白板协作 + 演示 | 团队/企业私有化部署、权限（官网） | 白板照片/便签直接进页；配图 | ? | **实时白板协作、评论、在线演示**；企业版私有化 | 赞：白板共创 + 演示一体、协作强、可导出 PPTX；怨：AI 生成质量一般、入口分散（boardmix AI 与博思 AIPPT/PPTGO 分属两套编辑/下载）[32] |
| **iSlide AI** | 网页/PPT 插件输入标题 → 生成；PPT 内使用；一键换肤 [24] | 网页端下载 PPT 需会员；**建议装插件在 PPT 内直接用**（原生可编辑）[24] | 模板/主题；一键换肤 | 一键换肤（主题切换强项） | 配图/图标库（iSlide 素材） | ? | 插件端个人使用为主 | 赞：老牌 PPT 插件、一键换肤；怨：网页端下载付费、生成质量一般（3★）[24] |
| **稿定 AI PPT** | 选模板改文字/颜色/图片，或 AI 生成初稿 → 在线编辑 → 下载 | PPTX/PDF 等（具体格式与保真需按模板/账户实测）[25] | 中文模板 + 营销素材生态（图片/免抠元素/字体） | **团队版品牌规范 + 团队资产共享**；企业版审批/敏感词/离职交接 [25] | 稿定 AI 图片生成/扩图/消除；**AI 作品不在「永久商用授权」保障内** [25] | ? | 团队版多人编辑与批注、企业审批 | 赞：中文模板/素材覆盖广、授权体系较透明、适合营销生产；怨：会员/素材/豆子/授权多维计费复杂、AI 作品需单独审查、下载后字体/动画保真需实测 [25] |
| **MindShow** | Markdown / Word / 思维导图（Xmind/幕布导出）→ 生成 → 模板/版式/主题切换 → 在线演示 → 导出 [33] | 导出 PDF / **PPTX**；帮助中心有「PPTX 是否可二次修改」「字体安装/乱码」专条 [33] | 主题模板 + 版式库 + 内容模板；可改官方模板/用自有模板 | 主题/模板切换 | AI 丰富文字、AI 自动配图、AI 新增页、代码块 | ? | 在线演示、分享（应用端） | 赞：导入 Markdown/导图的结构化工作流、主题切换、App Store TW 5.0（74 评）[33]；怨：AI 增强/导出偶发失败（帮助中心有专条）；体量小、协作弱 |
| **AiPPT** | 自动生成大纲、文案秒变 PPT、导入文档；在线编辑 → 导出 [24][29] | 导出 **PPTX/PDF/PNG/长图/数字人视频**，支持在线链接分享 [29] | **200,000+ 设计师模板**；可导入自有模板 [29] | 模板换肤；企业模板（部分套餐） | 配图/图表（模板内） | ? | 在线分享链接 | 赞：模板极多、功能全、适合高频付费用户；怨：下载/导入文档/高级模板多需付费、生成内容需微调、复杂动画/高级模板付费 [24] |
| **秒出 PPT** | 主题/导入文档（可选 AI 优化或保持原文）→ 左侧对话右侧实时预览、可暂停插入要求 → **Word 式编辑**（纯文本/纯设计/设计+文本三模式，AI 自动重排）→ 导出 [30] | ?（导出格式未在文中核实；主打在线+客户端） | 模板站；可视化生成过程 | ? | AI 自动排版、配图 | ? | ? | 赞：可视化边聊边改、原文保持模式、Word 式改稿自动排版（差异化强）；怨：生成质量/模板一般（第三方推荐文自述）[30] |
| **美图 LivePPT** | 标题 → DeepSeek 免费生成大纲（每条可改）→ 选风格模板（含 **Live 动态模板**）→ 插图 → 导出 [31] | 模板精美；**需付费下载**；有动态模板 [24][31] | 精美模板 + Live 动态版式 | ? | 配图/排版好；动态模板 | ? | ? | 赞：模板精美、动态版式新颖、大纲详细、实测 90 分 [31]；怨：付费下载、模板风格偏营销、编辑深度有限 [24] |
| **通义千问（Qwen）/ 千问办公** | Qwen：输入需求 → 1–2 分钟出 5 页 → 可存 PPTX；**免费不限量**（2026 初）[26]。千问办公（2026）：工作台-幻灯片：**大纲必须确认再生成**、选模板、可选绑定本地工作目录（Agent 把源文件落该目录）、每节带版式标签 [21] | 导出 PPTX 兼容性良好 [26]；千问办公源文件落本地目录 [21] | 模板偏欧美/简约；办公工作台模板 | 企业版（SSO/权限/积分/私有化）[21] | **图表能力突出** [26]；配图 | ? | 企业协作/权限（千问办公）[21] | 赞：免费不限量、图表强、导出兼容 [26]；千问办公「本地目录 + 大纲确认」被视作 Agent 办公新形态 [21]；怨：模板数量/风格有限、生成页数偏少 [26] |

### 3.3 开源/学术与 Agent Skill 生态（补充参照）

| 项目 | 定位与能力 | 对本插件的含义 |
|---|---|---|
| **PPTAgent**（arXiv 2501.03936，2025） | 两步式 edit-based：参考演示 → slide-level 功能类型 + 内容 schema → 大纲 → 迭代编辑动作；PPTEval 内容/设计/一致性 [34] | 与插件「模板包 + 槽位 + 合同」同源；可借鉴「参考 deck 学 schema」与可复现评分维度 |
| **ppt-master**（59.7k★，2025-12 起） | Agent skill（Python）：文档→原生 PPTX；母版/版式、原生形状/连接线、数据驱动图表、切换/动画/旁白；**在保留原设计的 PPTX 里填新内容**；从参考抽模板；图片检索带许可处理 [35] | 对标插件「模板包 vi_build + 图片三级通道」；「保留设计填内容」是插件 rebuild 线的自然延伸 |
| **OfficeCLI**（31.8k★，2026-03 起） | 单二进制 CLI，让 Agent 读写 Word/Excel/PPT；安装注入 Skill；`watch` 实时预览；渲染 HTML/PNG 给 AI「眼睛」；路径式编辑 [35] | 「路径式编辑 + 实时预览 + 给 AI 眼睛」正是插件「单页修订 + 渲染验收」应补的体验 |
| **frontend-slides**（30.4k★，2026-01 起） | Claude Code skill：单文件 HTML deck；**从视觉预览做风格发现**；反 AI-slop 精选风格；PPT→web 转换 [35] | 插件 HTML 线已有 8 形态；缺「风格发现样卡」与「PPTX→HTML」 |
| **guizang-ppt-skill**（27.6k★，2026-04 起） | Agent skill：两套强视觉系统、22 个锁定版式 [35] | 验证「少而深、锁定版式」路线（与插件模板 2.0「做深不做多」一致） |
| **Presenton**（开源/云） | prompt/文档 → 生成 → 模板/设计 → 编辑 PPTX → API；有 charts-and-visual-content、images/media 文档（见其 docs） | 开源竞品验证「模板 + API + 自托管」可行；插件可强调 DSH 原生 + 双形态 + 闸门 |

---

## 4. 分维度洞察（差距从哪里长出来）

1. **工作流**：头部产品普遍收敛为「输入 → 大纲（可改）→ 生成 → 改（对话/单页/自由编辑）→ 导出/分享」。2026 的新增分水岭是 **大纲阶段与 Agent 共同打磨**（Gamma 5 论点/受众/视觉方向 [1]；千问办公大纲确认后生成 [21]；SlidesAI 审阅/改大纲 [16]）。插件的 G1 大纲闸门方向正确，但大纲字段偏「页面清单」，缺 **action title（论点句）、claim→证据、exhibit（用哪张图/表）、speaker note、sourceRefs**。
2. **导出与可编辑性**：海外 Web-first 的 PPTX 保真普遍被质疑（Gamma/Pitch/Canva 第三方），Office 插件派（Plus AI/Presentations.ai/Claude/Copilot/Gemini）用「原生生成」绕开导出损耗，国内 WPS/Kimi 宣称导出保真但各有代价（WPS 专业模式整页图 [23]；Kimi 编辑后不自动重排 [30]）。**可编辑性必须可量化、可验证**：文本 shape 可编辑率、原生图表数、整页图片页数、字体嵌入/回退清单。目前没有一家把「editability report」做成明面交付物——这是插件低成本高感知的差异点。
3. **模板与设计系统**：模板数量已卷到十万级（AiPPT 200k+ [29]、WPS 1000+ [23]），但用户吐槽「模板牢笼」（Beautiful.ai [2]）和「AI 味/审美固化」[2]。方向是 **锁定版式（guizang 22 版式）+ 强视觉系统 + 风格发现样卡 + 可换肤**，而非无限模板。插件 160 包 + 模板契约 + 用户模板包转换（上传 PPTX 自动抽色/字/槽位）已经领先，下一步是把「品牌」抽成独立对象并做合规检查。
4. **品牌套件/主题切换**：2026 H2 的关键战场——Copilot Brand Kit & Skills [38]、Canva Brand Kit Pro [12]、Presentations.ai Brand Sync [14]、Gamma 5 保留品牌偏好/工作区模板 [1]、稿定团队品牌规范 [25]、Pitch on-brand [11]。用户默认期待：给 logo/色/字/模板就能全程 on-brand，并能做合规检查/换肤。插件有「pack 调色板 + 字体 + 对比度」但没有跨模板/跨形态的 **brand.json 一等对象**与「换肤不丢内容」。
5. **图表与配图**：Plus AI「图表/表格完全可编辑」[13]；Presentations.ai「真实图表对象 + 底层数据」[15]；通义图表能力被点名 [26]；Beautiful.ai 用版式承载数据图 [5]。配图方面：Gamma 5 明确 **插画优先于 AI 照片**（避免畸形/光照/细节问题）[1]；Nano Banana Pro 可在 Slides 生成信息图/图/图表 [17]；国内抱怨集中在 **裁切切脸、人物悬浮、logo 不抠图、图标与主题无关** [23][24]。插件已有原生图表 + 三级图片通道 + 图片来源清单，缺 **图表类型选择器（waterfall/bridge/dot/stacked 等「选对 exhibit」）**、**数据→图表可编辑性核验**、**配图风格串联系列 + 裁切/人脸 QA**。
6. **演讲备注**：Beautiful.ai 备注随 PPTX 导出 [6]；Presentations.ai 演讲备注随原生导出 [15]；SlidesAI「speaker-ready」[16]；讯飞自动演讲稿 [22]；豆包可自动把演讲文稿填到 PPT 备注位置（WPS 社区实测 [23]）。插件已有 `add_speaker_notes.py`，但只在 Brief 明确要求时才写，且是「一句话备注」；应默认生成，并支持 **讲稿全文/时长估算/备注→讲稿 md→旁白 SRT**。
7. **协作与分享**：SaaS 的护城河（Pitch 实时协作/deal rooms/分析 [11]；Canva/SlidesAI/腾讯文档/boardmix/稿定/WPS 的评论/多人编辑/审批 [12][16][28][32][25][23]）。插件定位本地/隐私，**不应追实时协作与观看分析**；但用户对「评审」的期待可以本地化满足：**逐页批注锚点、G4/G5 修改工单精确到 slideId、版本 diff、审阅包导出**。

---

## 5. 「用户已经默认应该有」的能力 Top 15（按对一个本地 Agent 插件的价值排序）

排序原则：① 市场抱怨最集中/最影响交付；② 本地 Agent 插件能否做出结构性优势；③ 是否与插件已有能力形成复利（模板契约/闸门/双形态）。

| # | 能力（用户默认应该有的） | 市场证据 | 对本地 Agent 插件的价值 | 插件现状（v2.3.3 基线） | 差距与落层 |
|---|---|---|---|---|---|
| 1 | **真·可编辑 PPTX 且可验证**（文本/形状/原生图表，非整页图片；改完不坏） | Gamma 导出图层保留 ~30% 的第三方测试 [2]；Pitch 字体偏移/元素变图 [3]；WPS 专业模式整页图 [23]；Gemini Canvas 下载仅纯文本 [18] | **最大痛点 × 最强护城河**：插件原生构建 + 结构机检 + 渲染门，天然可做「可编辑性报告」；本地交付可审计 | ✅ Build/VI/FreeStyle + validate_pptx + 渲染双门；✅ 模板契约；⚠️ 无量化 editability 报告 | **工具+技能+交付**：新增「可编辑性审计」（pptx_editability）与 manifest 字段；技能验收表加 E1 |
| 2 | **大纲先确认、可反复改**（含论点句/受众/时长/版式意图） | Gamma 5 生成前先打磨大纲（论点/受众/视觉）[1]；千问办公「大纲需先确认」[21]；SlidesAI 可改大纲 [16] | 已有 G1 闸门优势；大纲是「改内容最便宜的时候」，决定返工成本；与 ppts_task outline 已有契约 | ✅ G1/ppts_task outline 闸门；⚠️ 字段只有 title/purpose/bullets/pageType | **工具+技能**：outline schema 增 `claimIds/exhibit/speakerNote/sourceRefs/layoutHint`；action title 规范写入技能 |
| 3 | **改一页只动一页**（定点修订，不重生成整份 deck） | Claude for PowerPoint：pinpoint edits to specific slides without regenerating entire deck [37]；Memslides 证明「改 A 坏 B」是最大痛点 | Agent 时代最高频动作；插件已有 Build Mode 可重跑与「只重渲改动页」基础，补成正式协议即可形成「稳定编辑」卖点 | ⚠️ 有修订工单/重渲优化，但无 slideId 级修订协议/工具/页级 diff | **技能+工具**：`ppts_revise`（slideIds/instructions/preserve/rerender=changed）+ 修订协议章节；工单带 slideIds |
| 4 | **品牌套件（logo/色/字/模板）+ 全程 on-brand + 合规检查** | Copilot Brand Kit & Skills [38]；Canva Brand Kit Pro [12]；Presentations.ai Brand Sync [14]；Gamma 5 保留品牌偏好/工作区模板 [1]；稿定团队品牌规范 [25] | 企业 entry ticket；插件已有 160 包 + 用户包转换（自动抽色/字/槽位/对比度）与模板锁，只差把品牌抽成独立对象并检查 | ✅ pack palette/typography/locks + 对比度；⚠️ 无全局 brand.json、无跨 deck/HTML 合规检查、无 logo/标题规则 | **模板+工具+技能**：brand.json schema；`ppts_brand` get/save/check/apply；HTML/PPTX 共享 token |
| 5 | **数据 → 原生可编辑图表，且「选对图」** | Plus AI 图表/表格 editable [13]；Presentations.ai 真实图表对象 + 底层数据 [15]；通义图表突出 [26]；咨询公司愿为「正确的 exhibit」付费 [35] | 内容价值最高、最显专业；插件有原生图表 + CSV/Excel 读取 + 数据墨水比，补「决策层」即可拉开与模板填字工具的差距 | ✅ bar_chart/svg_chart + 数据读取；⚠️ 缺图表类型选择器、exhibit 库、数据溯源/可编辑数据核验 | **技能(references)+模板+工具**：exhibits-and-charts.md；咨询级 exhibit 版式；ppts_data/exhibit profile+建议+核验 |
| 6 | **演讲备注/讲稿默认生成**（+ 时长/旁白） | Beautiful.ai 备注随 PPTX 导出 [6]；Presentations.ai speaker notes [15]；讯飞自动演讲稿 [22]；豆包自动填备注 [23]；SlidesAI speaker-ready [16] | 低成本高感知；插件已有 add_speaker_notes.py，只需默认化、讲稿化、与 duration 绑定 | ⚠️ Brief 要求时才写；一句话备注；无讲稿全文/时长/SRT/HTML 讲者视图 | **技能+工具**：notesMode 默认 brief；ppts_notes（生成/时长/SRT）；HTML speaker view；技能 speaker-script.md |
| 7 | **配图与视觉一致性**（图源、风格、版权/来源、裁切 QA） | Gamma 5 插画优先于 AI 照片 [1]；Nano Banana Pro 生成信息图/图/图表 [17]；国内抱怨切脸/悬浮/logo 不抠/图标无关 [23][24] | 图片决定视觉完成度天花板，也决定合规风险；插件已有三级图片通道 + 来源清单 + 署名合规行 | ✅ 三级通道 + 来源清单；⚠️ 无系列风格 token、无生成图一致性/裁切/人脸 QA、无「插画优先」默认策略 | **技能+模板+工具**：image-art-direction.md；illustration-safe 版式（imageIntent 槽位）；可选 image QA |
| 8 | **视觉风格可选 + 「去 AI 味」** | Gamma 5 直面「AI 味」：重复版式/通用图/可预测设计 [1]；虎嗅「AI 审美固化：莫兰迪或赛博朋克」[2]；frontend-slides 从预览做风格发现 [35] | 减少「一眼 AI」是 2026 显性需求；插件有 visualDirection 锁定 + design tokens + 8 形态，可产品化 | ✅ 视觉方向锁定；⚠️ 无 3 张风格样卡预演、无 slop 机检（重复三卡/渐变/emoji 图标/居中长段） | **技能+模板+工具(QC)**：style card 预演（封面+内页 3 页）；`ppts_qc`/ppts_slopcheck 规则；模板层风格卡 |
| 9 | **换肤/换模板不丢内容** | iSlide 一键换肤 [24]；MindShow 主题/模板切换 [33]；腾讯文档一键美化（整体+单页精修）[28]；WPS 三模式模板 [23] | 用户常「先定内容再定皮肤」；插件模板契约 + 大纲独立，restyle 成本低，能形成「同一内容多套皮肤」的复利 | ⚠️ 模板任务需重走生成；无 restyle 与预览 | **工具+模板**：`ppts_restyle`（outlineRef→targetPack/template，先出 3 页样张确认）；模板 meta 增风格分组 |
| 10 | **研究先行 + 引用与来源页** | Gamma 5 连接器 + Agent 查资料/自检 [1]；SlidesAI 生成前联网研究 [16]；讯飞/秘塔内容驱动 [2]；GenPPT「先研究再生成」[2] | 内容空洞是行业第一吐槽 [2]；本地 Agent 有 web_search/文件/工作区资料，可做「带证据的 deck」；插件已有证据密集版式与署名规范 | ⚠️ Brief 收数据来源；无 research 阶段/claims 账本/自动来源页 | **技能+工具**：`evidence.md` claims 表 + ppts_evidence（save/check/sources）；pptx 增 sources 附录版式 |
| 11 | **多源输入**（文档/URL/Excel/PPTX/音视频） | 讯飞支持音视频 [22]；Gamma 导入 PPTX/PDF 保真 97%（内部基准）[1]；SlidesAI 文档/图片/连接器 [16]；智谱公众号文章链接生成 [24] | 用户素材本地且杂；插件已有素材通道（CSV/Excel/图片等）+ 用户模板包转换，可统一成「ingest → digest → outline」 | ✅ ppts_task material + CSV/Excel/图片；⚠️ URL/音视频/现有 PPTX 复用/统一 digest 不明 | **技能+工具**：`ppts_ingest`（URL/PDF/docx/xlsx/pptx/音视频→outline digest + 来源映射）；rebuild 线增「现有 PPTX 续写」 |
| 12 | **动效与旁白**（切换/入场/GIF/自动播放；HTML 电影感） | Kimi 切页/GIF/交互动效 [19]；WPS 一键动效 [22]；美图 Live 动态模板 [31]；Gamma 5 Agent 写自定义代码/形状 [1]；EET：42 分钟/90 美元的 Opus 5.6「神级 PPT」含动画/3D/动态信息图 [41] | HTML 线是插件独有优势，动效是「网页优先」的天然战场；PPTX 需克制（可放映 + 静态可读） | ✅ 页间切换 + GIF 嵌入 + 旁白自动翻页；⚠️ 无入场/强调编排、HTML 无旁白/字幕/视频导出 | **技能+模板+工具**：motion tokens/分级(subtle/editorial/cinematic)；模板动效预设；ppts_export（html→pdf/png/mp4） |
| 13 | **多语言/本地化**（含双语） | Plus AI 读写译几乎任何语言 [13]；SlidesAI 多语言、模板/字体 [16]；Kimi 多语言初稿 [22] | 出海/外企/双语汇报刚需；插件已有 CJK 字体栈与 HTML 字幕能力，可扩展 | ✗ 无本地化流程 | **新技能线+工具**：`skills/ppts-localize/SKILL.md` + ppts_localize（文本膨胀预算、术语表、双语 notes/SRT） |
| 14 | **HTML 演示的「上台」能力**（讲者视图/备注/计时/键盘/打印讲义） | HTML deck 被 OSS 生态称首选格式 [36]；Pitch 等把「分享链接」做成演示体验 [11]；Gamma Web 优先 [1][2] | 插件 8 形态单文件已是稀缺资产；补「上台」细节就能把 HTML 从「炫技 demo」变成可交付演示 | ✅ 单文件、键盘/点击、部分播放控件；⚠️ 无讲者视图/计时/备注面板/打印讲义/导出 PDF | **技能+模板**：pptx-html SKILL 增「讲者模式 + print.css + 嵌入品牌 token」；slide-deck 模板补 speaker view partial |
| 15 | **评审闭环与版本对比**（本地版协作替代） | Pitch 实时协作/评论/deal rooms [11]；SlidesAI 评论/团队 [16]；稿定批注/审批 [25]；WPS 多人编辑 [23] | 不追实时协作，但「评审」是真实需求；插件已有 G4/G5 驳回工单与历史任务，补页级锚点与 diff 即可 | ✅ G4/G5 驳回→修改工单→新 revision；⚠️ 无逐页批注/版本 diff/审阅包 | **工具+技能**：`ppts_review`（批注锚点 pageId/shapeId、text diff、审阅包 manifest）；不追实时协作/观看分析 |

> 说明：**没有进 Top 15 但用户也期待** 的还有：模板缩略图/版式预览（插件已有）、成对 PDF 交付（已有）、品牌封面/封底/目录页（模板包已有）、数据表直接转多页（部分有）、分享链接/观看分析（不做）、数字人播报（不做，交相关插件）。

---

## 6. 映射到 dsh-super-ppts 的具体建议

### 6.0 定位与优先级

- **总定位不变**：本地/隐私、零依赖、人在环面板、可编辑 PPTX + 单文件 HTML 双形态、渲染验收 + 确定性闸门、模板 2.0「做深不做多」。
- **升级主线**：从「生成一个 deck」升级为 **「可验证、可点改、可治理、可上台的演示工作台」**。
- **优先级**：
  - **P0（v2.3.4，低风险高感知）**：notes 默认 + 讲稿模式；editability 审计；单页修订协议 + ppts_revise；brand.json + ppts_brand 检查；sources 附录版式。
  - **P1（v2.4.0）**：evidence/claims 与研究阶段；exhibit 选择器/版式库；restyle；风格样卡 + slop QC；HTML 讲者视图/打印/导出；ppts_notes 的 SRT/时长。
  - **P2（v2.5.0）**：本地化技能线；AI 配图系列（opt-in，默认离线/图库）；HTML→视频；PPTX 复用/续写；审阅 diff。
- **兼容纪律**：所有新字段 optional，旧 Job/Brief/outline 不写也过；新增门只在 Brief 显式要求（如 `sourcePolicy=must-cite`、`editabilityTarget`）时阻断，其余为 WARN。

### 6.1 技能文档层（改哪些文件、加哪些章节）

#### A. `skills/ppts-pptx/SKILL.md`

1. **第 1 步 Brief 捕获**新增字段（并写入 `skills/ppts-pptx/references/content-and-api.md` 的 Brief 示例）：
   - `audience`（谁看）、`decision`（希望他们做什么决定/带走什么）、`language`（默认 zh）、`sourcePolicy`（`none|prefer-cite|must-cite`）、`notesMode`（`off|brief|full-script|narration`，默认 `brief`）、`brandKitId`（可选）、`imagePolicy`（`user-first|illustration-first|ai-opt-in`）、`editabilityTarget`（默认 `editable`）、`motionLevel`（`none|subtle|editorial`）、`slideCountBudget`。
2. **新增「步骤 1.5 证据盘点（Evidence Pass）」**（证据密集/报告类默认，`sourcePolicy=must-cite` 必做）：
   - 产出 `evidence.md`/`evidence.json`：每条 claim 记 `claim_id, claim, source_type(user|workspace|web), source_ref/url, retrieved_at, confidence, slide_ids, wording_strength`。
   - 规则：不得编造数字/来源；无来源的数字标「待补」并在 G1 前解决；文末来源页（附录）由 claims 生成；wording 强度（「约/超过/达到」）与证据一致。
3. **第 3 步页面规划**：页面对象扩展为（写入 `ppts_job plan` 与 `ppts_task outline`，均 optional）：
   ```json
   {
     "id": "P03",
     "title": "华东收入增速从 18% 降至 9%——渠道结构是主因",   // action title：先结论后论据
     "purpose": "解释增速下滑的归因",
     "pageType": "exhibit",
     "bullets": ["..."],
     "claimIds": ["C-012", "C-013"],
     "sourceRefs": ["erp-export-q3.csv#sheet:华东", "https://..."],
     "layoutHint": "waterfall-left-text-right",
     "exhibit": { "type": "waterfall", "dataRef": "erp-export-q3.csv#A1:F9", "unit": "百万元" },
     "imageIntent": { "kind": "illustration", "subject": "渠道结构示意", "aspect": "4:3", "styleRef": "brand-illustration-v1" },
     "speakerNote": { "talkTrack": "先给结论，再讲渠道结构...", "emphasis": "9% 与 18% 对比", "transition": "承上：上页的客户数", "seconds": 55 }
   }
   ```
   - 技能新增规则：**action title**（标题写结论，不写「市场分析」）；**每页只讲一个 claim**；**备注三件套（讲什么/强调什么/怎么过渡）**；**exhibit 先选图型再选版式**。
4. **第 6 步构建与检视循环**新增「**局部修订协议**」小节：
   - 触发：用户说「第 5 页换掉/标题改短/把图换成…」或 G4/G5 工单带 `slideIds`。
   - 动作：`ppts_revise`（见 6.2）；**未命中页不动**（不重跑生成脚本对整 deck 的覆盖、不重渲未改页）；命中页重建后：结构机检（全 deck）→ 渲染仅变更页 → 品牌检查（仅变更页）→ 产出 `revision-report.json`（改了什么、保留了什么、哪些页未动）。
   - 红线：不得以「重新生成整份」冒充修订；不得改动 preserve 列表中的母版/备注/图片；残留差异如实列出。
5. **第 7 步验收与交付**：验收表新增可机检项：
   - **E1 可编辑性**（`editability-report.json`）：文本可编辑率 100%；无整页图片（除非用户明确要）；数据图表原生（有 dataRef 的图表不得落成图片，除引擎限制并声明）；字体嵌入/回退清单；原生形状 vs 图片计数。
   - **E2 品牌合规**（`brand-report.json`）：色板外颜色=0（阈值可配）；字族全部在 kit 白名单；logo 出现且未变形/未裁切；标题层级符合 kit；禁用渐变/emoji 图标（若 kit 禁）。
   - **E3 去 AI 味/slop**：连续 3 页同版式、全篇「三卡+居中标题」、emoji 图标、无意义渐变、每页字数方差过低（信息密度无起伏）等 WARN/FAIL 阈值。
   - **E4 来源与引用**：`must-cite` 时每个 claim 有源、来源页存在、wording 与证据不矛盾。
   - **E5 备注覆盖**：`notesMode≠off` 时每页有 talkTrack；`full-script` 时有全文 md；`narration` 时有 SRT/时长。
6. **新增/扩展 references**：
   - `research-and-evidence.md`：证据盘点流程、claims 表字段、来源页生成、防幻觉规则、网络检索与工作区资料优先级。
   - `exhibits-and-charts.md`：图型选择决策树（比较/构成/变化/分布/相关/归因：waterfall、bridge、stacked bar、100% stacked、dot plot、slope、small multiples、2×2、funnel、timeline）；原生 chart 优先；数据可编辑性；轴/单位/来源注；避免 3D/双轴误导。
   - `brand-compliance.md`：brand.json 读取、颜色/字体/logo/标题规则、检查脚本与豁免记录。
   - `local-revision.md`：单页修订协议、preserve 语义、diff 报告、回滚（snapshot）。
   - `image-art-direction.md`：风格 token、插画优先、系列一致性（同一风格词/参考图/种子）、裁切规则（人脸不出血、logo 完整、主体留白）、来源/许可/生成标识。
   - `speaker-script.md`：talkTrack → 全文讲稿 → 时长估算（中文 ~220–260 字/分钟，英文 ~130–150 词/分钟）→ SRT 切分。
   - `localization.md`（可先放 shared）：文本膨胀系数（zh→en +20–35%，de +30–40%）、术语表、双语排版。

#### B. `skills/ppts-html/SKILL.md`

1. **「上台模式」硬要求**（slide-deck 形态默认，其他形态可选）：键盘/点击/滚轮翻页；`?` 或 `S` 呼出讲者视图（当前页缩略图 + 下一页 + 备注 + 计时器，localStorage 记起止）；`N` 备注开关；§B```B§ 全屏；`Home/End`；URL hash 可深链页号。
2. **动效分级**：`subtle`（默认：200–400ms 淡入/推移，一页一个主运动）、`editorial`（信息图逐步揭示，1.5–2.5s 内完成）、`cinematic`（仅 video-shots/card-theater 等叙事形态；允许 3D/镜头运动）；全形态尊重 `prefers-reduced-motion`；**任何动效页在静帧/PDF 中关键信息可读**（已有红线，保留）。
3. **旁白与字幕**：可选内联 base64 音频（体积阈值，超阈值给外链回退与提示）+ 自动翻页 + 字幕（WebVTT/SRT 内联）；与 PowerPoint 线的 `--narration` 同一时间轴 schema。
4. **打印/讲义**：`@media print` 每页一屏/或 N-up 讲义；`window.print()` 不丢内容；导出 PDF 由现有 `shot.js`/headless Chrome 扩展。
5. **品牌 token**：`--brand-*` 可从 `brand.json` 注入；HTML 模板与 PPTX 模板包共享同一 palette/typography（同一真源）。
6. **单文件纪律**：继续零外链/零端口；大图/音频 base64 需给体积预算（建议单文件 ≤ 8–12MB，超限提示）。

#### C. `skills/ppts-rebuild/SKILL.md`

- 新增分支「**现有 PPTX 复用/续写**」：用户给一份已有 deck，要「按它的样子做新内容」或「把这份 deck 补完」：先走 `packs.fromTemplate`/convert 抽成模板包（色/字/槽位/框架页已有），再走 vi_build；元素盘点从截图扩展到 OOXML 结构（母版/版式/占位符/图表），保留原始母版文件名与关系。
- 与 Gamma 5「导入保真 97%（自述）」[1]、ppt-master「在保留设计的 PPTX 里填内容」[35] 对齐；插件已有 convert 基础，缺的是 **refill 技能流程与验收标准**。

#### D. 新技能线 `skills/ppts-localize/SKILL.md`（P2）

- 输入：deck/outline + 目标语言 + 术语表（`glossary.json`：source→target，禁止机翻公司名/产品名）+ `bilingual`。
- 流程：先翻 outline/claims（保持 claim_id 与 sourceRefs）→ 按膨胀系数重排（英文标题放宽 142% 宽度预算）→ 生成 notes 目标语 → 导出（PPTX 可另存 `-en.pptx`；HTML 出双语字幕/切换）。
- 验收：无溢出、无语种混排、数字/单位/日期格式 ISO/本地化、字体 fallback（CJK↔Latin）、术语一致。

#### E. `skills/shared/design-tokens.md`

- 增 `motion tokens`：duration（micro 120ms / standard 240ms / reveal 400ms / max 2500ms）、easing（cubic-bezier(0.2,0,0,1) 等）、stagger（≤ 60ms/项）、一页主运动 ≤ 1。
- 增 `anti-AI-slop checklist`：无连续 3 页同版式；标题不居中长段（> 2 行居中视为 slop）；渐变仅用于强调；图标内联 SVG 而非 emoji（已有）；图片不得拉伸/切脸；避免「莫兰迪默认皮肤」——模板包须给出明确风格差异。
- 增 `image style block` 字段：`medium/line/lighting/palette/framing/negative` 与系列复用规则。

### 6.2 工具层（新增/扩展；给出 schema 与伪代码）

> 工具注册在 `src/tools.ts`（当前 6 个：ppts_check/ppts_render/ppts_templates/ppts_contract/ppts_job/ppts_task）；客户端与路由在 `src/client/client.js`、`src/routes.ts`；任务/流水线在 `src/tasks.ts`/`src/jobs.ts`/`src/job-qc.ts`/`src/qc.ts`。以下是设计与验收标准，不在本次调研中实现。

#### 1) `ppts_editability`（P0，纯只读）

```ts
// 输入：pptx 绝对路径；输出：结构化报告 + 落盘 editability-report.json
ppts_editability({ pptxPath, outDir? }) => {
  ok, score, metrics: {
    slides, textShapes, editableTextRatio,   // 目标 1.0
    nativeCharts, chartsWithDataRef,          // 原生图表数 / 有底层数据
    pictureCount, fullBleedImageSlides,       // 整页图片页（应有上限/白名单）
    tables, diagrams, connectors,
    fontsUsed: [{name, embedded, fallback}],
    placeholders: []
  },
  violations: [{page, shape, code, expected, actual}], // 进 G2/G3
  reportPath
}
```
- 判定（缺省，可 Brief 覆盖）：`editableTextRatio === 1`；`fullBleedImageSlides === 0`（用户要求「图片页」时记 `allowlist`）；带 `exhibit.dataRef` 的页必须有 `nativeCharts>=1`；字体：嵌入或明确 fallback 清单。失败进 `ppts_task done` 的 `qc-blocked`（仅当 `editabilityTarget=editable` 时 FAIL，否则 WARN）。
- 复用：`validate_pptx.py` 已有容器/rels/占位符检查，可扩展 OOXML 统计（python-pptx 读 `shapes`/`has_chart`/`font`）。

#### 2) `ppts_brand`（P0，读/写品牌套件 + 合规检查）

```json
// <DSH_HOME|QILIN_HOME>/super-ppts/brand-kits/<id>/brand.json
{
  "schema": "ppts.brand/v1",
  "id": "acme-2026",
  "name": "ACME 2026 品牌套件",
  "source": { "kind": "template-pack", "ref": "builtin-corp-...", "createdAt": "2026-12-29" },
  "logo": {
    "mark": "brand/logo-mark.svg", "wordmark": "brand/logo-wordmark.svg",
    "clearSpaceEm": 0.5, "minHeightPx": 24, "placement": "top-right|top-left|bottom-right|cover-only"
  },
  "palette": {
    "background": "#F7F5F0", "surface": "#FFFFFF", "ink": "#1B1B1B", "muted": "#6B6B6B",
    "border": "#D9D4C8", "accent": "#B12A24", "onPrimary": "#FFFFFF",
    "success": "#2F6B4F", "warning": "#B7791F", "danger": "#B12A24",
    "allowedAccents": ["#B12A24", "#2F6B4F"], "forbidden": ["#FF00FF"]
  },
  "typography": {
    "heading": "Noto Serif SC", "body": "Noto Sans SC", "cjkFallback": "Source Han Sans SC",
    "mono": "JetBrains Mono", "scale": { "h1": 34, "h2": 26, "body": 15, "caption": 11 }
  },
  "rules": {
    "titleStyle": "action-title",          // action-title | label | either
    "maxTitleLines": 2, "maxBodyCharsPerSlide": 180,
    "gradients": "forbidden", "emojiIcons": "forbidden", "photoTreatment": "illustration-first",
    "logoEverySlide": false, "pageNumber": "bottom-right"
  },
  "voice": { "tone": "克制、结论先行", "avoid": ["赋能", "抓手", "颠覆式"] },
  "updatedAt": "...", "lockedBy": "user"
}
```
- `ppts_brand` actions：`get/list/save/fromPack/convertPptx/check/apply`。`check` 输入 `pptxPath|htmlPath|jobId` + `brandKitId` → `brand-report.json`（违规：色板外 hex、白名单外字体、logo 缺失/变形、标题行数、渐变/emoji、每页字数超限）；`apply` 用于 restyle（仅改主题 token，不动内容）。品牌 kit 是只读「治理数据」，用户确认后才保存（`lockedBy`）。
- 工具注册与设置页：设置页「演示文稿」增「品牌套件」分组（从模板包/上传 PPTX 提取；复用 `packs.convert` 的调色板/字体推断逻辑）；HTML 线读取同一 brand.json。

#### 3) `ppts_revise`（P0/P1，单页定点修订）

```ts
ppts_revise({
  jobId | deckPath,
  slideIds: ["P05"],                 // 必填；空=整份重生成（不推荐，显式确认）
  instructions: "第 5 页：标题改为结论句；把柱状图换成瀑布图，数据用 erp-export-q3.csv",
  preserve: ["master", "notes", "images", "otherSlides"], // 默认全保
  rerender: "changed",               // changed | all
  dryRun?: boolean
}) => {
  ok,
  changed: [{slideId, beforeHash, afterHash, changes:[...]}],
  untouched: ["P01",...],
  gates: { structural: "PASS", render: {reviewed:["P05"], skipped:[...]}, brand: "WARN", editability: "PASS" },
  revisionReportPath
}
```
伪代码：
```text
snapshot(job.dir)                                  # 可回滚
plan = parseInstructions(instructions)             # -> {slideIds, intent}
targets = slideIds ∩ deck.slideIds
for page in deck.slides not in targets: assert hash(page) unchanged   # 字节/结构级不变
rebuild(targets, plan)                             # 仅对命中页跑生成脚本/局部重跑
validate_pptx(deck)                                # 全 deck 结构门
render(only=targets)                               # 只重渲命中页，其余页沿用上轮 PNG
editability(deck, only=targets) + brand(deck, only=targets)
diff = slideDiff(before, after, only=targets)
write revision-report.json; return
```
- 与现有流程接线：G4/G5 驳回工单结构增 `slideIds?: string[]`（缺省=整份）；`ppts_job` 工单消息带 `slideIds`；技能线强制先调 `ppts_revise` 再重新验收。
- 风险：模板契约任务（vi_build）局部修订需保持 `sp:<role>` 标签与槽位一致；不改母版/框架页；仅改内容页命中槽位优先，改不动则如实报告需整页重生成。

#### 4) `ppts_evidence`（P1，证据账本 + 来源页）

```json
// evidence.json
{
  "schema": "ppts.evidence/v1",
  "claims": [
    { "claimId": "C-012", "claim": "华东收入同比增速由 18% 降至 9%", "wording": "reported",
      "sourceType": "user-file", "sourceRef": "erp-export-q3.csv#A1:F9",
      "sourceHash": "sha256:...", "retrievedAt": "2026-12-29", "confidence": "high",
      "slideIds": ["P03"], "note": "口径：2026Q3 vs 2025Q3" }
  ],
  "sources": [
    { "sourceId": "S-01", "title": "企业 ERP 导出 Q3", "pathOrUrl": "erp-export-q3.csv", "license": "internal", "usedBy": ["C-012"] }
  ],
  "gaps": [{ "claimId": "C-014", "issue": "无来源", "blocking": true }]
}
```
- actions：`save`（写账本）/`check`（`must-cite` 时 claims 均有源、无 blocking gap、wording 强度与 confidence 匹配）/`sources`（返回来源页大纲：`{title:"来源与口径", items:[...]}`，可由技能线生成「来源与口径」附录页）。G1 在 `sourcePolicy=must-cite` 时校验 `gaps.blocking===false`。

#### 5) `ppts_data` / exhibit 选择器（P1）

```ts
ppts_data({ action: "profile"|"recommend"|"verify", file, sheet?, range?, intent?: "change|composition|comparison|distribution|correlation" }) => {
  columns: [{name, type, nonNull, unitGuess}],
  recommendation: [{chart: "waterfall", why: "归因：起点→各因子增量→终点", dataRef, native: true}],
  warnings: ["时间列不连续", "占比合计 96%（有缺失）"]
}
```
- 与 `exhibit` 字段联动：技能线先 `recommend` 再写 pages；`verify` 在生成后检查 PPTX 里 `chartsWithDataRef` 与 `evidence.claims` 一致（数据/单位/来源注）。
- 为什么：通义「图表能力突出」[26]、Plus AI/Presentations.ai 把「可编辑图表」当卖点 [13][15]；插件把「选对图」做成确定性决策，比多给几种图更稀缺。

#### 6) `ppts_notes`（P0 默认化 + P1 讲稿/SRT）

```ts
ppts_notes({ deckPath|outline, mode: "brief"|"full-script"|"narration",
             language?: "zh", scriptMarkdown?: "..." }) => {
  notesFile: "notes.json",                 // 复用 add_speaker_notes.py 接口（键=页码）
  speakerScriptPath: "讲稿.md",
  timings: [{page, chars, seconds}],       // 中文 220–260 字/分
  srtPath?: "narration.srt",               // narration 模式；按标点切句，句时长≈字数/速率
  coverage: "12/12"
}
```
- 流程：第 3 步页面规划就写 `speakerNote.talkTrack`；构建后 `ppts_notes` 汇总 → `add_speaker_notes.py` 写 notes 页（已有脚本，无需改引擎）→ `full-script` 另出 markdown 讲稿 → `narration` 出 SRT，供 HTML 线或外部 TTS 使用。**默认 `brief`，不再要求用户显式点名**；G2/G3 校验 `coverage===100%`（`notesMode≠off`）。
- HTML 线共用同一 `notes.json` 作为 speaker view 的备注来源。

#### 7) `ppts_restyle`（P1，换肤不重做内容）

```ts
ppts_restyle({ outlineRef: "job/<id>/outline.json", to: { packId?: "...", templateId?: "...", brandKitId?: "acme-2026" },
               previewPages: [1, 3, 5] /* 先出样张 */, confirm?: false }) => {
  previewPath, diff: { contentUnchanged: true, layoutChangedPages: [...] }, gates: {...}
}
```
- 实现上就是「同一 `outline/pages` + 新 pack/brand 重跑 vi_build」，但要：内容哈希锁定（`contentHash` 不变才允许改写）、先样张后全量、保留 notes/evidence/sources、输出 `restyle-report.json`。iSlide 一键换肤 [24]、腾讯文档一键美化 [28] 证明这是高频预期；插件有模板契约，做起来比 SaaS 更稳。

#### 8) `ppts_ingest`（P1/P2，多源输入归一）

```ts
ppts_ingest({ sources: [{kind:"url|pdf|docx|xlsx|pptx|audio|video|markdown", ref}], goal, language }) => {
  digestPath: "ingest/digest.md",         // 标题层级/要点/数字/引用页码（可溯源）
  outlineDraft: { pages: [...], claims: [...] },
  sourceMap: [{digestLine, source, locator}],
  gaps: ["第 2 章数据无单位", "音轨 12:30 之后转写置信度低"]
}
```
- 本地优先：能本地解析的（PDF/docx/xlsx/pptx）本地解析；音频/视频转写若本地无能力则明确告知并给出替代（让用户提供文本/字幕），不伪造。对应讯飞音视频输入 [22]、SlidesAI 文档/连接器 [16]、Gamma 导入 [1]。
- 产出直接喂 G1 大纲与 evidence 账本；URL 用现有 `web_fetch`/检索，记录 URL+抓取时间。

#### 9) `ppts_export`（P1，HTML 上台与衍生产物）

```ts
ppts_export({ htmlPath, targets: ["pdf","png","mp4","handout"], notesPath?, subtitlePath?, fps?: 30, transition?: "fade" }) => {...}
```
- 复用 `compiler/html_capture.py`/`shot.js`（v2.3.1 已补 playwright venv）；`pdf`/`png` 给讲义与分享；`mp4` 用于「电影感/旁白」演示（逐页截帧 + 音频 + ffmpeg；不依赖新服务）；`handout` 生成带备注的 PDF 讲义（用 speaker notes）。
- 不追：在线托管分享与观看分析。

#### 10) `ppts_qc`（扩展既有 QC，P1）与 `ppts_review`（P2）

- `ppts_qc`（如已有内部 QC 调用，暴露为工具或并入 `ppts_task done`）：加 slop 规则（连续同版式、emoji 图标、渐变、居中长标题、信息密度方差）、品牌合规、来源页存在、notes 覆盖；输出统一 `qc-report.json`（每项 PASS/WARN/FAIL + 证据页号）。
- `ppts_review`：`comment`（`{pageId, shapeId?, author, text, resolved}` 落 `review/comments.json`）、`diff`（两版 revision 的文本/布局/图片/图表 diff，按页输出）、`bundle`（审阅包：pptx + pdf + png + comments + reports，manifest 带 sha256）。本地替代「评论/审批」，与 G4/G5 驳回闭环合流。

#### 11) 现有工具的字段扩展（向后兼容）

- `ppts_job plan`：`pages[]` 增 `claimIds/sourceRefs/exhibit/speakerNote/layoutHint/imageIntent`（可选）；`visualDirection` 增 `styleCardRef/motionLevel/brandKitId`。
- `ppts_task outline`：同上（可选）；`ppts_task done`：在 Brief 对应开关打开时跑 editability/brand/notes/evidence 门，返回 `blockers` 带 `check` 码（如 `E1-whole-slide-image`、`E2-off-palette`、`E5-notes-missing`）。
- `ppts_templates`：`list/detail` 增 `brandKits`、`layouts[].exhibitTypes`、`styleGroup`；`prefs` 增 `notesMode/brandKitId/language/motionLevel`（设置页可改）。
- `ppts_render`：支持 `--only-pages`（已有「只重渲改动页」能力，工具参数化即可）；输出页→hash 映射供 diff。
- Brief（面板新建制作，`src/client/client.js`）：在「受众/场景/页数/风格/模板/素材/模型」旁增「交付要求」组：`演讲备注(关/简报/全文/旁白)`、`引用要求(无/尽量/必须)`、`品牌套件(下拉)`、`可编辑性(严格/宽松)`、`语言`；默认值取 `ppts_templates history` 与上次选择。仅 UI 增字段，不新建 Job 模型。

### 6.3 模板层（模板包 / brand / 版式 / 动效预设）

1. **品牌套件与模板包分离**：模板包（`skills/ppts-pptx/assets/builtin/<pack>/`）继续承载「外观 + 版式 + 槽位」；`brand.json` 引用模板包的 palette/typography/logo，可独立于包存在，支持一个品牌多个 pack（汇报/路演/技术分享）。用户模板包 convert 时可选「同时保存为品牌套件」。
2. **新增版式（优先补进现有商务/咨询/汇报类包，路径示例：`skills/ppts-pptx/assets/builtin/<pack>/layouts/*.json`）**：
   - `exhibit-waterfall-text.json`（左瀑布/桥图 + 右结论条，带 `exhibit.dataRef` 槽位）、`exhibit-kpi-table.json`、`exhibit-2x2.json`、`exhibit-dotplot.json`、`exhibit-stacked-bar.json`、`exhibit-funnel.json`；
   - `sources-appendix.json`（来源与口径：编号/标题/类型/链接或文件/页码/许可；支持 6–20 条自动分页）；
   - `speaker-notes-placeholder`（页脚备注域：`talkTrack` 占位，提示不直接上屏，只进 notes）；
   - `image-intent-frame.json`（`imageIntent` 槽位：subject/aspect/styleRef；带 safe-crop 标注框，避免切脸/切 logo）。
3. **现有版式 meta 扩展**（`layouts/*.json` + `samples.json`）：`exhibitTypes: ["waterfall","comparison"]`、`motionPreset: "reveal-left"`、`brandTokensUsed: ["accent","surface"]`、`notesHints: {...}`。vi_build 路由按 `page.exhibit.type` 命中版式。
4. **动效预设**（PPTX 线逐步放开，HTML 线先做）：`motion: { "preset": "subtle-rise", "order": ["title","exhibit","note"], "staggerMs": 40, "durationMs": 280 }`；PPTX 端 v2.4 只开放「页间切换 + 旁白自动翻页」（已有），入场动画需 OOXML 时段树，风险高，先以模板预设 + HTML 承载；模板 meta 标 `motionLevel`。
5. **HTML 形态模板**：`skills/ppts-html/forms/slide-deck` 增 speaker-view/print partial；`skills/ppts-html/forms/video-shots` 增字幕/旁白挂点；所有形态读取 `brand.json` 生成 `--brand-*` 变量；单文件体积预算写入技能红线。
6. **模板选择器**：面板内置模板卡已有真实封面（v2.3.2 修）；增 `styleGroup` 标签（商务/咨询/学术/营销/科技/极简/编辑风/杂志风/赛博…）与「先看 3 页样张再定」的 `preview3`；与 `ppts_restyle` 联动。
7. **不做**：模板数量竞赛、模板市场抽成、在线协作皮肤；保持「160 包 + 品牌套件 + 用户包」的深度。

### 6.4 流水线/闸门接入（G1–G5）

| 闸门 | 新增检查（仅开关开启时阻断，其余 WARN） | 产物 |
|---|---|---|
| G1 规划 | `sourcePolicy=must-cite`：claims 无 blocking gap；`evidence.json` 存在；outline 有 action title、每页 `speakerNote`（notesMode≠off）、exhibit.dataRef 的数据文件存在 | `evidence.md`、`pages.json`、`visualDirection` |
| G2/G3 机器门 | editability（E1）、brand compliance（E2）、slop（E3）、notes coverage（E5）、sources appendix（E4） | `editability-report.json`、`brand-report.json`、`notes.json`/`讲稿.md`、`qc-report.json` |
| G4/G5 人工门 | 驳回工单带 `slideIds`；只允许 `ppts_revise` 修订；重跑仅变更页的渲染与门；diff 报告可读 | `revision-report.json`、`review/comments.json` |
| 交付 manifest | 增 `editabilityScore`、`brandCompliance`、`notesMode`、`language`、`sources`、`editabilityReportHash`、`brandReportHash`；pptx + pdf 成对保留 | manifest.json |

### 6.5 定位护栏（不跟进项）

- 实时多人协作、评论通知、观看分析、deal rooms（Pitch/腾讯文档/boardmix 的 SaaS 护城河）→ 用「审阅包 + diff + 本地评论」替代。
- 模板市场/海量模板数量（AiPPT/WPS/iSlide）→ 只做深。
- 云端一键美化/在线演示托管（Gamma/WPS）→ 本地单文件 HTML 已是替代，且更隐私。
- 数字人视频/口播成片（AiPPT/美图）→ 交 DSH 生态里对应插件，不重复造。
- 积分/会员计费 → 插件不引入；可选生图/语音 API 必须显式 opt-in 且可离线回退。

---

## 7. 2026 趋势判断

### 7.1 Agentic PPT：从「一键生成」到「Agent 在画布内迭代」
- **证据**：Gamma 5 Agent 沙箱（写代码/画形状/生成图/查资料/自检；生成前先打磨大纲）[1]；Claude for PowerPoint GA（定点改单页、bullet→原生图表、模板合规、连接器）[37]；Copilot in PowerPoint 智能体模式 + Brand Kit & Skills [38][39]；Kimi K2.5/K2.6 的 Office 端到端与 Slides 垂类 [19][20]；千问办公幻灯片（大纲确认 + 本地工作目录 + 版式标签）[21]；SlidesAI Agent 在 ChatGPT/Antigravity 中运行、命令面板、连接器 [16]；Plus AI 的 Presentation Agent API / MCP Server [13]；独立研究：生成 deck 已不是差异化，需咨询级质量 [35]。
- **判断**：2026 H2–2027 的分水岭是 **「改」而不是「生」**：定点修改、自检（眼睛）、品牌/模板约束下的迭代、研究+引用。单次生成的「哇」感已衰减，用户开始惩罚「AI 味」与返工成本 [1][2]。
- **对插件**：已是 Agent 原生；应把「render-review 循环 + G 闸门」包装成对外的确定性能力（可被其他 Agent 调用：MCP/CLI 桥），并把「ppts_revise / ppts_editability / ppts_brand / ppts_evidence」做成 Agent 可组合工具。机会：**给 Agent 交付「可信的最后一公里」**，而不是再做一个生成器。

### 7.2 HTML deck：从「演示的替代品」到「AI 演示的首选格式」
- **证据**：OSS 生态 2026-01 起 frontend-slides（30.4k★）、guizang-ppt-skill（27.6k★）均以单文件 HTML 为核心 [35]；awesome-html-slide-skills 称 HTML 已是 AI 生成演示的默认格式（到处渲染、可嵌、可版本控制、不缺字体）[36]；Claude 用户过去常走「先做 HTML 网站再导 PDF」的曲线 [2]；Gemini Canvas 的 HTML 预览与 PPTX 下载落差引发抱怨 [18]；Gamma 本质 Web-first，导出 PPTX 是弱项 [2]。
- **判断**：未来 12 个月「双交付」会成为中高端工具标配：**HTML 负责现场/分享/动效/可交互，PPTX 负责归档/二次编辑/甲方流程**。纯 HTML 工具缺可编辑 PPTX 会被企业拒；纯 PPTX 工具缺 Web 体验会被 C 端嫌弃。
- **对插件**：8 形态单文件是稀缺资产，但要把 HTML 从「demo」升级为「上台工具」：讲者视图、备注、计时、打印讲义、旁白/字幕、PDF/MP4 导出、brand token；并考虑 **PPTX→HTML 转换**（把已有 deck 变成可分享 Web 版）与 HTML↔PPTX 内容同源（同一 outline/claims 渲染双形态）。优势：本地文件即分享（无 SaaS 依赖）、无字体缺失。

### 7.3 电影感动效：动效成为「导演语言」，而非装饰
- **证据**：EET 报道的 Opus 5.6 案例：一段提示词、42 分钟、90 美元产出含动画、3D 世界、动态信息图、复杂转场与原创配乐的「神级 PPT」，说明「会写代码的 LLM 也能有强视觉」[41]；Kimi PPT 支持切页/GIF/交互 [19]；美图 LivePPT 动态模板 [31]；WPS 一键动效 [22]；Gamma 5 Agent 写自定义代码/画形状 [1]；国内实测也指出动效过密/PPTX 静态导出会丢动画（WPS 专业模式、Gamma 导出保真）[2][23]。
- **判断**：动效会分成两条路：**商务「轻动效」**（切换、逐条揭示、旁白节拍，服务信息节奏）与 **叙事「电影感」**（3D/镜头/氛围，主要在 HTML/视频形态）。工具需要「动效分级 + 静帧可读 + 可关闭（reduce-motion）」，否则会在正式汇报里翻车。
- **对插件**：HTML 线已有动效基础与「静帧信息完整」红线（design-tokens 1.5–2.5s 等）；下一步是 **motion level / 动效预设 / 旁白节拍 / 字幕 / MP4 导出**；PPTX 线保持克制（切换 + 旁白自动翻页），以「HTML 负责电影感」为分工；模板层为每个版式预置入场顺序（title→exhibit→note）。

### 7.4 AI 配图一致性：从「生成一张好图」到「一套可控的视觉系统」
- **证据**：Nano Banana Pro 在 Slides 里通过「Help me visualize」生成信息图/图/图表，并有「Beautify this slide」[17]；Gamma 5 明确插画优先于 AI 照片，因为写实图易畸形/光照不一致/细节不合理 [1]；WPS 实测抱怨 AI 配图人物悬浮、裁切切脸、乱用图标、风格怪 [23]；豆包被吐槽图片裁切不合理、logo 不抠图 [23]；国内工具把「配图」作为主要付费点（美图/稿定/讯飞）[25][31][24]。
- **判断**：2026 的赢家不是「能生图」，而是 **一致性 + 可追溯 + 可替换**：同一 deck 的插画风格/色板/线条/构图统一；来源/许可/生成标识清晰；裁切安全（脸/logo/文字）；可一键换图而不破版。写实 AI 图在商务场景会继续被「插画 + 图库 + 品牌图形」压制。
- **对插件**：已有三级图片通道 + 来源清单 + 不滥用的红线；补 **imageIntent 槽位与安全裁切框**、**插画风格块（series tokens）**、**裁切/人脸/主体出血 QA**、**provenance 清单并入 manifest**；AI 生图作为 opt-in 通道（默认离线/图库/SVG 插画），并保留「无来源不明图片」红线。

### 7.5 品牌一致性：Brand Kit 成为企业入口，合规检查成为标配
- **证据**：Copilot in PowerPoint 的 Brand Kit & Skills（2026-10）让 Copilot 用组织视觉身份与模板/资产生成 [38]；Canva Brand Kit（Pro）[12]；Presentations.ai Brand Sync 自动抽 logo/字体/配色 [14]；Pitch on-brand deck 与团队模板 [11]；Gamma 5 跨项目保留品牌偏好/自定义指令/工作区模板 [1]；稿定团队版品牌规范/资产共享/企业审批 [25]；咨询业愿意为品牌与一致性检查付费（UpSlide AI Consistency Check、Macabacus Deck Check）[35]；国内也抱怨模板与主题不匹配（WPS 创意模式与京剧主题无关 [23]）。
- **判断**：品牌一致性会从「模板」升级为 **「品牌套件 + 规则 + 自动检查 + 换肤」** 四件套；没有 brand kit 的工具进不了中大型企业；有 brand kit 但不做检查的工具会在「最后交付」掉链子。
- **对插件**：已有模板包调色板/字体/对比度/锁与用户包转换，距「企业品牌治理」只差：brand.json 一等对象、跨模板/HTML 的合规检查、restyle 不丢内容、报告入 manifest。**这是插件从个人工具走向团队/企业采购的最低成本升级。**

### 7.6（补充）内容质量与「咨询级交付」：最后一块空白
- **证据**：SlideCraft 独立研究：可编辑 deck 已 table stakes，独立测试仍见无 action title、该用瀑布图却给通用柱图、每份 deck 需 15–30 分钟重排才能达公司标准 [35]；虎嗅：模板+GPT 填字导致信息密度低、逻辑弱 [2]；Gamma 5 承认「重复版式/通用图/可预测设计」并重做 [1]；用户默认期待的「先研究再生成」（GenPPT/秘塔）仍小众 [2]。
- **判断**：「内容论点 + 正确的 exhibit + 来源 + 咨询级版式」是 2027 的分水岭，也是本地 Agent（可读工作区数据 + 联网检索 + 可编程检查）比纯 SaaS 模板工具更有机会的地方。
- **对插件**：把「证据盘点 / action title / exhibit 选择 / 来源页 / slop 检查」写进技能与模板，而不是只加新样式；这是把「生成器」升级为「交付工作台」的关键。

---

## 8. 风险、不确定性与反证

- **竞品数据来自厂商/评测站**：Gamma「导入保真 97%」为内部基准 [1]；UgliAI/Prezent 等有 AI 整理或利益相关；「Gamma 图层保留 30%」是虎嗅引述某机构测试、原始方法未披露 [2]——应作为「用户感知风险」而非精确事实。
- **功能/价格变动快**：2026 年内 Gamma 5、Copilot Brand Kit、Kimi K3、千问办公、Claude add-in 都在快速迭代；报告用于方向判断，采购/对标结论需在实现前实测一轮。
- **表格中的 ? 表示本次未核实**（如 Gamma/Canva/Kimi 演讲备注、iSlide 协作等），不代表没有；落地时按 2026-12 产品页面再核。
- **反证/需要警惕的判断**：
  - 「可编辑性审计」可能被头部插件快速补齐（Plus AI 在宿主内原生生成，本不存在导出损耗；Claude/Copilot 也在做）。插件的时间窗有限，应尽快做并以「本地 + 双形态 + 可审计」组合拳而非单点比拼。
  - 「HTML 首选格式」主要由 OSS/Agent 生态声音放大，企业交付仍以 PPTX 为准 [2]；双形态并行比单押 HTML 稳。
  - 品牌套件若做得太重（审批/权限/资产库），会偏离个人开发者定位；建议轻量 brand.json + 检查，不复制稿定/Canva 的团队资产管理系统。
  - 本地化/AI 配图需要外部模型/网络时，与「数据不出本机」冲突；一律 opt-in + 明示数据去向 + 离线回退。

---

## 9. 建议的落地顺序（与版本节奏对齐）

| 版本 | 主题 | 交付物（技能/工具/模板/流水线） | 验收指标 |
|---|---|---|---|
| **v2.3.4**（P0） | 可信可编辑 + 默认讲稿 + 品牌基础 | ① `ppts_editability` + manifest 字段；② notes 默认 + `ppts_notes`（brief/全文）；③ `ppts_revise`（slideIds/preserve/rerender=changed）+ 工单 slideIds；④ brand.json + `ppts_brand`（get/save/fromPack/check）；⑤ `sources-appendix` 版式 + 技能 E1/E2/E5 验收项 | 单页修订后未命中页 hash 不变；E1 检查可拦截整页图片；notes 覆盖 100%；品牌违规能被报告 |
| **v2.4.0**（P1） | 证据/图表/风格/上台 | ① `ppts_evidence` + `evidence.md` 流程 + `must-cite` 门；② `ppts_data` 推荐 + exhibit 版式库（waterfall/2×2/dot/stacked/funnel）；③ `ppts_restyle`；④ 风格样卡（3 页）+ slop QC；⑤ `ppts_notes narration`/SRT；⑥ HTML speaker view/计时/备注/print/`ppts_export`；⑦ `ppts_ingest`（文档/URL/Excel/PPTX） | 「该用瀑布图却用柱图」案例可被 recommend 纠正；换肤内容哈希不变；HTML 可当讲者模式完整跑一场；来源页自动生成 |
| **v2.5.0**（P2） | 多语/配图治理/复用 | ① `ppts-localize` 技能线 + `ppts_localize`；② imageIntent 槽位 + safe-crop + 系列风格块 + 裁切/人脸 QA（opt-in 生图）；③ HTML→MP4；④ 现有 PPTX 续写（rebuild 分支）；⑤ `ppts_review` diff/审阅包 | 英/日 deck 无溢出；配图系列风格一致；现有品牌 deck 可续写不破母版；审阅包可离线校验 |

**成功度量（建议埋点）**：单页修订占比（目标 > 40% 的修改请求走 `ppts_revise`）；G2/G3 一次通过率；notes 覆盖率；brand check 触发率；restyle 使用率；HTML 形态中「上台模式」使用/导出 PDF 次数；用户返工率（`ppts_templates history` 已有大纲返工率画像，可加页级修订率）。

---

## 10. 引用来源（URL）

> 标注：★=官网/官方文档/官方帮助；◆=第三方评测/社区/研究；▲=仅检索摘要/未取到全文；⚠️=厂商/利益相关内容，仅作线索。

1. ★ SiliconANGLE — Exclusive: Gamma revamps presentation platform to make output look more human（Gamma 5，2026-10-06）: https://siliconangle.com/2026/10/06/exclusive-gamma-revamps-presentation-platform-to-make-output-look-more-human/
2. ◆ 虎嗅/APPSO — AI 能做一百件事，就做不了一个好看的PPT（2026-07-03）: https://www.huxiu.com/article/4872419.html
3. ◆ OMR Reviews — Pitch Reviews & Features 2026: https://omr.com/en/reviews/product/pitch
4. ◆ builderio/agent-native — Pitch · Community feedback: https://raw.githubusercontent.com/builderio/agent-native/d5e4778cc49f40273b2368cf89854b6ea7fd8fd9/packages/docs/scripts/store-evidence/fieldwork/pitch.md
5. ◆⚠️ Prezent — Beautiful.ai Review (2026): Smart Slides, Pricing and Enterprise Limits（2026-11-22）: https://www.prezent.ai/blog/beautiful-ai-review
6. ★ Beautiful.ai Help Center — Exporting your slides and presentations: https://support.beautiful.ai/hc/en-us/articles/30629528652685-Exporting-your-slides-and-presentations （正文 403，依据检索摘要）
7. ◆ TechRadar — What is Beautiful.ai: https://www.techradar.com/computing/artificial-intelligence/what-is-beautiful-ai-create-modern-presentations-in-as-little-time-as-possible
8. ◆ Techreviewer — Gamma Reviews & Overview: https://techreviewer.co/pdf/gamma?resource_class=Product&resource_id=500
9. ◆ 百度百科 — Tome（2025-04 关闭 Tome Slides）: https://baike.baidu.com/item/tome/62895012
10. ◆▲ Forbes — AI Startups Are Pivoting From Flashy Demos To Tech That Pays The Bills（2026-07-20）: https://www.forbes.com/sites/rashishrivastava/2026/07/20/ai-startups-are-pivoting-from-flashy-demos-to-tech-that-pays-the-bills/
11. ★ Pitch — Free AI Presentation Maker（on-brand decks、deal rooms、analytics）: https://pitch.com/use-cases/ai-presentation-maker
12. ★ Canva — Magic Design（Brand Kit (Pro)、导出 JPG/PNG/PDF/PPTX）: https://www.canva.com/magic-design/
13. ★ Plus AI — 官网（Features / Presentation Agent API / MCP Server / narrator / editable charts）: https://plusai.com/
14. ★ Presentations.AI — 中文官网（Brand Sync、原生 PowerPoint 导出）: https://www.presentations.ai/zh
15. ◆▲ TMCnet — AI Presentation Maker With Native PPTX Export（Presentations.AI，2026-10-27）: https://www.tmcnet.com/usubmit/2026/10/27/10470816.htm
16. ★ SlidesAI Help Center — Frequently asked questions: https://help.slidesai.io/frequently-asked-questions-cgpg7
17. ★▲ Google Blog — Here's where you can use Nano Banana Pro: https://blog.google/products-and-platforms/products/gemini/where-to-use-nano-banana-pro/
18. ◆▲ Google Gemini 支持社区 — Cannot Download PPT from Canvas Preview & Direct Download Results in Text-Only File: https://support.google.com/gemini/thread/434527700
19. ★ Kimi — Kimi PPT 用户指南（更新 2026-12-15）: https://www.kimi.com/academy/slides-intro
20. ★ Kimi Help Center — What Is Kimi Agent? Features and Entry Points: https://www.kimi.com/en/help/agent/agent-overview
21. ★ 千问办公帮助中心 — 工作台-幻灯片: https://qwenwork.cn/docs/workspaces/slides
22. ◆ UgliAI Hub — 讯飞智文 评测、价格与使用指南（2026-07-16）: https://ugliai.com/ai-tools/xunfei-zhiwen/
23. ◆ WPS 社区（Cliff）— 办公党福音！WPS AIPPT新升级，从此告别熬夜做PPT: https://bbs.wps.cn/topic/89742
24. ◆ 网易号/秋叶PPT — 全网最全！15款国内AI做PPT工具合集（2025-11-19）: https://www.163.com/dy/article/KENCAGNE05169CIL.html
25. ◆ UgliAI Hub — 稿定PPT 评测、价格与使用指南（2026-07-16）: https://ugliai.com/ai-tools/gaoding-ppt/
26. ◆▲ 网易号 — 豆包要收费了，谁来帮我做PPT？还好有这几个免费AI！（通义千问免费不限量、图表突出）: https://m.163.com/dy/article/KSD3SV8505169CIL.html
27. ★ 百度网盘开放平台 — 智能PPT接口说明（文库模板/上传模板/自定义模板，2025-08-18）: https://pan.baidu.com/union/doc/ai创作能力/智能ppt/智能ppt接口说明/
28. ★▲ 微信公众号 — 开学第一课，从「AI PPT」开始！（腾讯文档一键美化）: http://mp.weixin.qq.com/s?__biz=MzU0MDU2OTMwNA==&mid=2247564551&idx=2&sn=f60b82cc98e5810a36a775b77bf34856
29. ★ AiPPT 官网（200000+ 模板；导出 PPTX/PDF/PNG/长图/数字人视频；在线分享）: https://www.aippt.cn/
30. ◆ 秒出PPT — AI生成PPT工具大比拼，谁才是最好的？（2025-08-08）: https://10sppt.com/pptx/blog/detail/15463681890
31. ◆ 36氪AI测评 — 美图LivePPT 用户测评（2026-03-27）: https://36aidianping.com/note-detail/3568010593718883
32. ★ boardmix — PPT 生成器怎么用？从主题、文件和白板做出一份演示稿（2026-12-18）: https://boardmix.cn/article/ai-ppt-generator/
33. ★ MindShow 帮助 — 从思维导图创建 / 导出 FAQ: https://www.mindshow.fun/help/zh/start/create-from-mindmap.html ；App Store 评论（TW）: https://apps.apple.com/tw/app/mindshow-ai生成簡報-ppt/id6670523729
34. ◆ arXiv:2501.03936 — PPTAgent: Generating and Evaluating Presentations Beyond Text-to-Slides（v1 2025-01-07；v3 2025-02-21）: https://arxiv.org/abs/2501.03936
35. ◆ SlideCraft — Presentation tools landscape and ideas（2026-10-11）: https://github.com/eiler2005/slidecraft/blob/cd7ec804964a1426b7212d7972b1fcef563ed3d7/docs/research/landscape-2026-10.md
36. ◆ ToseaAI/awesome-html-slide-skills: https://github.com/ToseaAI/awesome-html-slide-skills
37. ★ Claude Docs — Use Claude for PowerPoint: https://claude.com/docs/office-agents/powerpoint
38. ★▲ Windows Blog Japan — Copilot in PowerPoint の Brand Kit と Skills（2026-10-13）: https://blogs.windows.com/japan/2026/10/13/brand-kit-and-skills-in-copilot-in-powerpoint-4554932/
39. ★ Microsoft Learn — Microsoft 365 Copilot 发行说明（PowerPoint 智能体模式）: https://learn.microsoft.com/zh-cn/microsoft-365/copilot/release-notes
40. ◆▲ Sprintzeal — Can I Use AI to Make a Google Slides Presentation? Real Slides, Not HTML or Images（2026-06-30 起原生可编辑）: https://www.sprintzeal.com/blog/ai-google-slides-presentation
41. ◆▲ EET-China — 一段提示词、42分钟、90美元：刷屏X的「神级PPT」（Opus 5.6 案例）: https://www.eet-china.com/mp/a542806.html
42. ◆▲ GII Research — Artificial Intelligence (AI) Presentation Generation Global Market Report 2026（19.4 亿→24.3 亿美元，CAGR 25.6%）: https://www.giiresearch.com/report/tbrc1978386-artificial-intelligence-ai-presentation-generation.html
43. ◆ Techreviewer — Plus AI Reviews（仅 6 条评测样本）: https://techreviewer.co/products/plus-ai
44. ◆▲ 腾讯云开发者 — 腾讯五大协同办公产品AI升级：从单点提效迈向全流程智能（腾讯文档 AI PPT）: https://cloud.tencent.cn/developer/article/2524521
45. ◆⚠️ Skywork — How to Export Canva to PowerPoint Without Losing Design（厂商教程，低置信）: https://skywork.ai/blog/slide/export-canva-to-powerpoint
46. ◆▲ Microsoft Marketplace — Presentations.AI 用户评论（等待过久、Pro 许可重置）: https://marketplace.microsoft.com/en-us/product/office/WA200001352?src=Office&tab=Reviews
47. ◆▲ Microsoft Marketplace — SlidesAI For PowerPoint 用户评论: https://marketplace.microsoft.com/en-us/product/WA200008583?src=office&tab=Reviews

---

### 附：本报告未覆盖但建议下一轮补查

- Gamma / Canva / Kimi 的演讲备注与导出细节官方文档（本次 403/JS 未取到）；Pitch 的导出机制官方说明。
- 应用商店/Reddit/小红书/知乎 的按产品抽样评论（本次侧重官网、评测与社区汇总；样本量不足以做定量统计）。
- 价格与额度实测（Gamma credits、Beautiful.ai 年付陷阱、WPS/AiPPT 会员分层、Kimi 免费额度变化）。
- 国内 2026 Q4 新版本（千问办公、Kimi K3、WPS 灵犀、腾讯文档 Hy3）实测。
