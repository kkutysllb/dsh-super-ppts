# 海外 SaaS / AI 演示产品调研（2025–2026）

调研时间：2026-12-26（检索证据以 2025–2026 为主）。方法：web_search 多组中英文关键词 + 部分 web_fetch 核实（Gamma/Beautiful.ai 官网本次直接抓取超时，定价等事实改以搜索快照中的官网/文档页为准，均已附 URL）。标注「未核实」处表示未找到可靠来源。

## 1. 产品概览表

| 产品 | 定位 | 目标用户 | 价格（年付/月付，来源见清单） | 平台 | 热度信号 |
|---|---|---|---|---|---|
| Gamma (gamma.app) | AI 生成「卡片式」演示/文档/网页的一站式创意平台 | 个人、销售/市场、创业团队 | Free / Plus 约 $10、Pro $18/席/月（年付）、Ultra $14,750 日元档≈$99+/月（日区官网价）；企业 Team $240/席/年、Business $480/席/年（2/10 席起）（日文评测引用官网价 2026-08；moda 对比文 2026-05） | 纯 Web | 36氪报道「一份 PPT 创 5000 万美元 ARR」（2025-05）；Gamma 3.0 于 2025 年 9 月底发布、Gamma 5 于 2026-10-06 发布 |
| Beautiful.ai | 「Smart Slides」规则驱动自动排版，团队品牌管控 | 商务汇报、销售团队 | Starter/Pro/Team/Enterprise（本次官网抓取超时，具体价未核实；G2 4.6/196 评） | Web | DesignerBot AI 生成；G2 4.6/196 条评价（techreviewer 汇总） |
| Plus AI | 直接住在 PowerPoint / Google Slides 里的 AI 插件 + Agent | 专业 PPT 制作者、咨询/销售 | Basic $10、Pro $20、Team $30/人/月（年付），企业另议（plusai.com/pricing，2026 抓取） | PowerPoint/Google Slides 插件、MCP | 2026-10 发布 Plus AI MCP（可从 Claude/ChatGPT 调用） |
| Microsoft PowerPoint Copilot / Agent Mode | Office 原生 AI 副驾 + Agent 模式（多步编辑） | M365 企业用户 | 随 Microsoft 365 Copilot / Premium 订阅（具体价未核实） | Windows/Mac/Web | Agent Mode 2026-04 起默认开启（「vibe working」），2026-07 引入 Work IQ 集成 |
| Pitch | 协作型演示 SaaS + AI 积分 | 团队、销售/提案 | Free（1-5 席）/ Plus $10/月起，AI 积分 500/月，加购 $0.004/积分（pitch.com/pricing、help.pitch.com 2026-08） | Web | 曾获大额融资（未核实最新）；免费版 100 AI credits |
| Canva（Magic Design / Brand Kit / Canva AI） | 全品类设计平台，演示只是场景之一 | 大众、企业品牌团队 | 免费 + Pro/Teams（具体价未核实） | Web/桌面/移动 | 全球最大设计平台（用户量未核实）；Brand Templates 进 Brand Kit 后供 Canva AI 上下文使用 |
| Presentations.ai | AI 优先的 prompt-to-deck，强调 PPTX 导出与 Brand Sync | 远程团队、销售 | Free 5 份 / Pro 约 $8–14.99/月起（来源不一：leadsbridge 2026-04、latenode 2026-08 报 $198/年） | Web | Clip-E 助手 |
| Decktopus | 主题→成稿最快的 AI PPT + 演练（Loop） | 个人、销售、SMB | 免费档；Pro 约 $14.99/月起（help.decktopus.com，leadsbridge 汇总 2026-04）；Business 1000 AI credits/席/月（decktopus.com/pricing） | Web | Studio + Loop 双模式 |
| Tome | （已转型）AI 叙事演示 | 创意人群 | 已关闭 | — | 134 天 100 万用户、18 个月 2000 万用户；ARR<$400 万难商业化，2025-04-30 关闭 Slides，转型销售产品 Lightfield |
| SlidesAI | Google Slides 插件，文本→幻灯片 | 教育、Google 生态用户 | Free 200 积分/月；付费 84,000 积分/年≈400 份（slidesai.io 官网） | Google Slides 插件 | 100+ 语言翻译 |
| NotebookLM（Slide Decks） | 基于个人语料的幻灯片生成/修订 | 学习者、研究者、内容创作者 | 免费 + NotebookLM Pro（价未核实） | Web/移动 | 2026-02-17 上线 prompt 修订 + PPTX 导出 |
| Google Gemini in Slides | 侧边栏 AI，2026-06-30 起可一次生成整套原生可编辑演示 | Workspace 付费用户 | 随 Workspace Gemini 计划 | Google Slides | 「Help me visualize」接 Nano Banana Pro 出图（g.co/gemini/features，2026-11-16 更新） |
| Napkin AI | 文本→图表/流程图/信息图（视觉素材，非整套 PPT） | 内容创作者、B 端文档配图 | Free（500 credits/周）/ Plus $9 / Pro $22 /人/月（napkin.ai/pricing） | Web + iOS | 支持 PPT/PNG/PDF/SVG 导出、按字数计 credits |
| Ludus | 设计师向 block 编辑器 + Smart Blocks | 创意专业人士 | $19.90/人/月（toolradar 2026）；另有 $7–14.99 档说法（对比站口径不一，以官网为准） | Web | 无免费版；可嵌 Figma/CodePen |
| Prezi AI / Swoop | 非线性视觉演示 + 2026-03 发布 AI Agent Swoop | 教育、商务 | 免费档 + 付费（价未核实） | Web | 号称 1.7 亿用户；Swoop 多源输入、<8 秒成稿 |
| Genially（AI Builder，2026-04-15 全量） | 交互式内容（热点/弹层/游戏化） | 培训/L&D、销售 | 免费档 + 付费（价未核实） | Web | AI Builder 生成文本/图片/旁白/测验组件 |

## 2. 逐产品深挖

### 2.1 Gamma

- **版本脉络**：Gamma 2.0（2025-04）：从 AI PPT 扩到社媒内容/文档/网站，一站式创意平台（36氪 2025-05）；Gamma 3.0（2025-09 底）：引入创意 Agent，可在编辑中建议文案与改版式（Alura 课程页）；2026 春季：Smart Charts（2026-04-09 文档化）替换旧图表模块——选图型→贴数据表→生成可编辑图表；Imagine（2026-03-04）做信息图/组织图生成（IA Pratique 2026-07）；Gamma 5（2026-10-06）：重做设计引擎以消除「AI 味（AI smell）」、加强品牌一致性，Gamma Agent 三模式 Plan/Express/Research，开放 API 与 MCP（base.vn 评测 2026-12-17 引官方发布）。
- **工作流**：prompt/大纲/文件（Word、PDF、PPTX）→ 生成卡片流（每张「卡片」=一页，可超长滚动）→ 逐卡编辑（内容、布局模板：无布局/顶部/图左/图右/背景图）→ 分享/导出 PDF、PPTX、PNG、Google Slides（免费档导出带 Gamma 水印）。
- **模板体系**：主题（Theme）+ Workspace 模板（团队共享）；卡片布局为少数固定模式（no/top/left/right/background）；Pro 档起有自定义品牌色+字体+字体上传；品牌「套件」是轻量级（色板+字体+Logo），没有完整变量系统。
- **自动化机制**：生成前可选「文字量」（Concise/Minimal）控制信息密度；Agent 生成时自动检测文字溢出（Gamma 5 自由编辑器文档：「Agent 生成时会自动检测文字溢出」）；Gamma 5 的自由编辑器允许逐元素自由拖动而 Agent 全局改动「尊重已有手动修改」（gammaai-docs.pages.dev/freeform-editor）；右键「自动适配」可按内容重算卡片高度。
- **独特亮点**：卡片式长画幅（不限页高）；生成快、默认观感好；Agent + API/MCP 开放生态；Smart Charts 把「数据→可编辑图表」闭环进产品。
- **明显短板**（用户抱怨）：① 导出 PPTX 布局漂移/需大量清理，数据密集、技术密集、强品牌合规场景不可靠（presentations.ai 的 Gamma Review 2026-04；24slides 实测 2026-10）；② Template 模式下丢失「文字量」控制，导致每页塞满字（24slides 2026-10 实测）；③ 布局尺寸不稳定——同一份里有的页 16:9 正常、有的页超高要滚动（「scrolling bug」）；④ 免费 400 credits 很快烧完；⑤ AI 图片幻觉、自定义受限（24slides、Reddit 转述）。

### 2.2 Beautiful.ai

- **核心机制 = 规则驱动的 Smart Slides**：60+ 智能版式模板（图表/信息图/照片拼贴/列表等），用户只「填内容」，文本框与视觉元素按设计原则自动缩放、对齐、换位——官方博客「What the Heck are Smart Slides」（2024-08，机制 2026 仍是核心）。
- **工作流**：DesignerBot 输入描述→整份草稿（文案+版式+图片+图标）→ 选 Smart Slide 换版式、填内容→ 团队模板/品牌管控 → 导出。
- **模板体系**：Smart Slides（受规则约束的版式）+ 团队模板系统（官方 2026-09 「Building or Refining Your Template」：模板=可填充的起始稿，用占位内容「Key Metric #1」「[Client Name]」标结构，固定页（封面/议程/CTA）做成成品页，可变页留槽位）；品牌管控（字体/颜色/Logo）+ 管理员控制。
- **自动化机制**：排版由确定性规则接管（这是它区别于所有 LLM 排版产品的本质）；DesignerBot 生成整稿。
- **短板**（G2/评测反复出现）：「不能把某个框挪 10 像素」——Smart 版式拒绝精确手动定位，内容密度高时版式装不下（prezent.ai 评测 2026-10-22 转述 G2 顾问评论）；自定义深度受限、AI 输出同质化、品牌一致性有缺口（techreviewer 汇总）；PowerPoint 导出保真度一般，数据密集型用户不推荐。

### 2.3 Plus AI

- **定位哲学**：不造新编辑器，直接活在 PowerPoint / Google Slides 里，产出**原生可编辑**的图表和形状。
- **工作流**：prompt 或上传 Word/PDF →（可选）先出大纲确认 → 整套生成或「Insert single slide 单页插入」（官方宣传：比整册生成更可控）→ Rewrite（改写/扩写/翻译）/ Remix（把任一幻灯片甚至一段文本转成指定版式，如「段落→三栏」）→ 在原生 Office 里继续协作。
- **模板体系**：Team 版导入自定义模板、加 Logo/字体/颜色、共享预设与「自定义指令」（持久上下文）；Enterprise 提供白手套模板转换服务——把企业 .pptx 模板转成 AI 可用的结构（这是与我们 template_spec.py → levelRules 契约最接近的成熟做法）。
- **自动化机制**：预设库（保存常用提示如「客户提案」）；Agent 模式（2026）：调研→规划→设计；官方 FAQ 明说「直接用现成模板也行，但把模板注册成 Plus AI 自定义模板后 agent 表现更好、可调用幻灯片库预选页」；MCP（2026-10-20）让 Claude/ChatGPT 直接上传模板→按用户版式/字体/页脚建稿→下载真 .pptx，「图表和形状是原生的」。
- **亮点**：单页插入 + Remix（局部重排而非整册重来）；模板转换成结构化资产；MCP 协议开放。**短板**：依赖宿主（PPT/GSlides）设计上限；模板转换质量依赖服务（未核实自动转换工具的公开细节）。

### 2.4 Microsoft PowerPoint Copilot / Agent Mode

- **演进**：2025 Copilot = 被动助手；2026-04 Agent Mode（原「vibe working」）默认开启（Microsoft 365 Copilot/Premium）：能直接对画布执行多步编辑——自然语言改写、自动加表格并套样式、把新内容更新进现有演示并**保留企业模板样式**，侧边栏实时展示每一步操作（ai.zhiding.cn 2026-04-24 转述微软 Office 副总裁 Sumit Chauhan；mefmobile 2026-09-08）；2026-07 Work IQ：Agent 自动从用户授权的文件/邮件/会议聚合素材建稿（learn.microsoft.com Copilot release notes, Roadmap 555874）。
- **生成流程**：Copilot 面板两个模式——Allow editing / Chat only；生成前可追问受众/语气/页数，先出大纲再生成（Microsoft Learn 培训模块 2026-08）；Idea Coach agent 先做结构化头脑风暴（受众→关键信息→叙事弧），再动第一张幻灯片。
- **痛点**：早期 Copilot「被要求直接操作画布时力不从心」（微软自认）；模板+复杂指令下常失败或忽略格式（Google 生态类似问题也多，见 Gemini 节）。
- **借鉴点**：Agent 的「计划→逐步执行→每步可视化→可中断」心智模型；「保留模板样式地更新现有 deck」是模板一致性的最强产品化表达。

### 2.5 Pitch

- 现代 SaaS 演示工具：模板 + 智能版式类型（smart slide types）+ 品牌感知设计系统保团队一致性（best-of-ai 目录描述）；AI 按 prompt 生成草稿、改写、做视觉。**积分制**：免费 100 credits（不续）、Plus 500 credits/席/月（年付年发 6000）、超额 $0.004/个、可设积分预算上限（pitch.com/pricing、help.pitch.com 2026-08-11）。集成 Slack/HubSpot/Drive。短板：自由设计弱于 PPT/Figma，企业功能少（best-of-ai）。

### 2.6 Canva

- Magic Design：prompt→设计合集，一键套 Brand Kit（色/字体/Logo）；**Brand Templates**：把企业模板加入 Brand Kit 后，Canva AI 生成时把它们作为上下文，产出贴合品牌的内容；还支持从公司网址 URL 自动抽取品牌信息生成 on-brand 设计（canva.com/help 「Generate on-brand designs with Brand Templates and Brand Kits」）。这是一条成熟路线：**品牌=可被 AI 检索引用的结构化资产包**，而非隐式风格。演示只是其多形态输出之一。短板：演示场景的排版控制仍偏模板填空（未核实的常见评价，略）。

### 2.7 Presentations.ai

- prompt/文档/PDF/大纲→整册；Clip-E 助手；Brand Sync + 自适应模板；主打 PPTX 导出兼容（leadsbridge 2026-04）。价格口径混乱（$8/月 vs $198/年），以官网为准（未核实）。

### 2.8 Decktopus

- Studio（出稿：结构+内容+设计一体、自动套品牌、自然语言编辑、导出 PDF/PPT/PNG）+ Loop（演练）双模式；品牌自动应用；积分制可加购且不过期（decktopus.com/pricing）。先问受众/目标几个问题再出大纲与带讲者备注的成稿（best-of-ai 描述）。

### 2.9 Tome（反面教材）

- 卡片/瓷片（Tiles）叙事演示，134 天百万用户、18 个月 2000 万用户；但付费人群（创意者）付费意愿低，ARR<$400 万，2025-04-30 关闭 Slides、转型销售 AI 助手 Lightfield（百度百科词条引多方报道、best-of-ai 标注 dead）。教训：**流量≠商业闭环**，演示工具要锚定有付费刚需的角色（销售/咨询/汇报）。

### 2.10 SlidesAI

- Google Slides 插件。关键机制：**直接写在用户现有主题/母版/版式上**，「设一次字体颜色品牌，新页自动继承」——不做自己的设计系统，完全寄生于宿主母版（slidesai.io 官网）。流程：主题/内容→选类型/语气/受众/风格→**审大纲**→生成→在 GSlides 内继续编辑；100+ 语言一键翻译；编辑器内 AI 出图/图标/图库。

### 2.11 NotebookLM Slide Decks

- 基于上传语料生成幻灯片（Studio 面板），可自定义后生成；2026-02-17 起：**prompt 修订幻灯片**（「tweak, tailor, tune just by prompting」）+ **PPTX 导出**（Google Slides 导出随后）（NotebookLM 官推 2026-02-17，Yahoo Tech 报道）。特点：强内容锚定（只依据源材料），弱设计自由度。

### 2.12 Google Gemini in Slides

- 2026-03-10：Gemini 可按整套 deck 主题生成幻灯片，用文件/邮件/网络做上下文（TechCrunch 经 RRI 转述）；2026-06-30：**一次 prompt 生成整套原生可编辑演示**——先追问语气/受众/内容、允许编辑或批准大纲后再逐页生成，产物是原生 Google Slides 元素而非静态导出（cloudfresh 2026-07-15）；「Help me visualize」用 Nano Banana Pro 出信息图（g.co/gemini/features，2026-11-16）。
- **痛点**（Google 支持论坛/开发者社区）：说「PowerPoint」会被理解成要写代码/文本大纲；合并段落、跳过格式、无视页边界、长 prompt 直接无输出（discuss.google.dev 2025-12；support.google.com 帖 2025-12）。社区给出的解法很有启发：「用 Vertex 让模型产出**结构化 JSON**，再经 Slides API 填进模板」。

### 2.13 Napkin AI

- 文本→自动推荐最相关的图（流程图/组织图/思维导图/图表）→选一→改色改元素→导出 PPT/PNG/PDF/SVG。计费按「选中生成视觉的词数」计 credits（napkin.ai/pricing）。不生成整套 deck，只做**视觉素材层**；Free 档即支持导入 PPT/DOC/PDF/HTML/MD。

### 2.14 Ludus / Genially / Prezi AI（简略）

- **Ludus**：block 编辑器 + 可复用 Smart Blocks 库 + 混合模式 + 任意嵌入（Figma/CodePen/YouTube），导出 PDF/PPT/Keynote/GSlides；设计师向，模板库小、无免费版（toolradar 2026-01）。
- **Genially**：AI Builder（2025-11 发布、2026-04-15 全量）生成文本/图片/旁白/测验/交互组件；卖点在交互（热点/弹层/拖放）而非排版（genially.com；fr.tuto.com 2026-05）。
- **Prezi AI + Swoop**（2026-03-31 发布）：prompt→整套 deck（含背景/图/结构），流式并行生成、<8 秒出稿；**贴 URL 自动抽取品牌色/字体/Logo 应用到整册**；可贴 PPT/PDF/Word 让 AI 读取提取（prezi.com 博客 2026-06）；Swoop 支持多源杂乱输入合成，宣称 Design Intelligence（15 年视觉传播数据）。明确对标「template-driven AI output」的同质化问题。

## 3. 对「模板体系升级」的可借鉴清单（可落地）

1. **「模板=可填充的契约文档」**（Beautiful.ai 官方模板指南）：给模板写使用说明——哪些页是固定成品页（封面/目录/章节页/CTA），哪些页留槽位，槽位用占位内容标明预期结构（「关键指标 #1」「[客户名]」）。我们的 levelRules 已有 role 雏形，可升级为：固定页清单 + 槽位页槽位清单 + 占位文案规范，写入模板契约 JSON。
2. **品牌抽取向量化**：Canva/Prezi 都支持「贴公司网址→自动抽取品牌色/字体/Logo」。我们可以做「上传模板或贴品牌网址→自动物化 Brand Profile（色板/字体/logo 用法）」，进契约的 constraints。
3. **模板→AI 资产的显式转换服务**（Plus AI Enterprise 白手套转换）：把用户 .pptx 转成「AI 可用结构」是明确产品化的工序。我们已有 template_spec.py→levelRules；下一步是把「契约质量」产品化：解析失败/ambiguous 时给出可交互的修复 UI（现在只报 needs-input），并给解析结果可视化预览（levelRules 可视化 + 缩略图对照），提高首次成功率。
4. **版式槽位库 + 单页插入/Remix**（Plus AI 的 Insert single slide / Remix、Gamma 的卡片布局枚举）：不要只有「整册生成」；提供「指定版式插一页」「把这段文本转成三栏/对比/时间线」的原子操作。16 个设计方向可细化为每方向 20–40 个具名版式（hero/两栏/对比/时间线/数据卡/引用/步骤/表格），LLM 只选版式，不自由排版。
5. **消除「AI 味」**（Gamma 5 的官方主打）：同版式在不同页做镜像/重心变化、图片风格一致化、版式间节奏（满版/留白交替）。可在生成器里加「版式序列节奏规则」，避免连续 5 页同构。
6. **模板模式的参数不应缩水**（Gamma 的反面教训：Template 模式丢失文字量控制）：保证任何模板路径下，内容密度/字数预算、页数、语气等控制项一致可用。

## 4. 对「自动化完备性/准确性」的可借鉴清单

1. **内容预算先行**（Gamma 的文字量档位 + Idea Coach 的「先定受众再写」）：生成前显式约定每页字数档（minimal/concise/standard）并写进规划；生成后机检超预算页（我们已有字号下限机检，可加「每 shape 字数/行数预算」门）。
2. **大纲确认环节是行业标准**（Copilot 追问受众/语气/页数→先大纲；SlidesAI 审大纲；Gemini in Slides 2026-06 也先批准大纲再生成）：我们 G1 规划 + outline 确认（ppts_task action=outline 停等）方向正确，保持。
3. **确定性排版规则接管几何**（Beautiful.ai 的本质）：LLM 决定「什么内容放什么版式」，坐标/缩放/对齐由规则引擎计算，不允许 LLM 输出裸坐标。我们的 levelRules 槽位填充正是此路线，应把「槽位几何全部由规则推导」设为硬约束。
4. **溢出自动检测 + 一键修复**（Gamma：「Agent 生成时自动检测文字溢出」+ 右键「自动适配」按内容重算高度）：把我们的渲染回读（ppts_render PNG 复核）升级为程序化检测——PNG 上文本块溢出/裁切启发式 + python-pptx 侧「文本长度 vs 框尺寸估算」双通道，命中后自动触发该页重生成（自动适配而非整册重来）。
5. **结构化中间表示 + API 填充**（Google 社区共识解法：LLM 出 JSON → Slides API 填模板）：我们的 sp:<role> 标签 + pptx-designer 即此架构，继续深化——把「LLM 只产内容 JSON，代码产几何」写进生成器规范与 QC 门。
6. **「尊重手动修改的增量再生成」**（Gamma 5 明确宣传 Agent 全局改动不再覆盖手动修改）：维护 per-shape 的 user_edited 标记，重生成时只替换未人工修改的 shape；返工闭环（渲染验收→返工）应支持「只重生成指定页/指定 shape」。
7. **逐步执行可视化与可中断**（Copilot Agent Mode 侧边栏实时显示每步操作）：流水线 G0–G5 已分段，可把逐页生成进度/每页质检结果流式上报到工作台（ppts_task stage detail），用户可在任意页叫停修正。
8. **原生可编辑承诺作为验收指标**（Plus AI：「图表和形状是原生的」；Gamma 导出 PPTX 漂移是最大槽点）：把「导出/回读保真度」做成量化 eval——用 python-pptx 回读生成物，断言 shape 数量/类型/文本/层级与规划一致（我们结构机检可加此断言），并维护一组「保真度基准集」（复杂表格、多级列表、图文混排、大字号数字）做回归评测。
9. **上下文接地（grounding）**（NotebookLM 只依据用户语料；Work IQ 聚合授权文件/邮件）：支持用户挂素材（我们已有 material 机制），生成时逐页标注内容来源素材 id，QC 可查「无来源幻觉页」。
10. **局部重写原语**（Plus AI Rewrite/Remix；NotebookLM prompt 修订）：提供「改写这一页的措辞/把这页换成对比版式/压缩这页到 3 个要点」级 API，而不是只有「整册重生成」，降低返工成本与翻车面。
11. **积分/成本可预期**（Pitch 的积分预算上限、Decktopus 可加购积分包）：如后续接付费生成，预算显式化、可设上限，避免「烧完才发现」。
12. **反面教训**：Tome 证明纯生成质量拉不开商业差距；Gemini in Slides 2025 年的「合并段落/无视页边界/长 prompt 无输出」说明多页结构化输出必须靠**逐页小任务 + 结构契约**而非单次大 prompt——我们的逐页规划+逐页生成是对的路。

## 5. 来源清单

1. Gamma 定价/版本（日文评测引官网，2026-08）：https://ai-keiei.shift-ai.co.jp/gamma-ai/
2. Gamma 5 发布（2026-10-06，Agent 三模式/API/MCP）：https://base.vn/blog/gamma-ai-la-gi/
3. Gamma Smart Charts & Imagine（2026）：https://iapratique.com/gamma-se-muscle-graphiques-smart-charts-et-imagine-changent-la-creation-de-presentations/2891
4. Gamma 5 自由编辑器/溢出检测：https://gammaai-docs.pages.dev/freeform-editor
5. Gamma ARR 与 2.0（36氪，2025-05）：https://m.36kr.com/p/3282755213485314
6. Gamma 实测短板（24slides，2026-10-22）：https://24slides.com/presentbetter/gamma-app-review
7. Gamma 导出/场景可靠性评测：https://www.presentations.ai/blog/gamma-review
8. Beautiful.ai Smart Slides 机制：https://www.beautiful.ai/blog/what-the-heck-are-smart-slides
9. Beautiful.ai 模板构建指南（2026-09-24）：https://support.beautiful.ai/hc/en-us/articles/48233256889741-Building-or-Refining-Your-Template
10. Beautiful.ai 评测与 G2 痛点（2026-10-22）：https://www.prezent.ai/blog/beautiful-ai-review ；https://techreviewer.co/pdf/beautiful-ai
11. Beautiful.ai vs Gamma（moda，2026-05-30）：https://share.moda.app/blog/beautiful-ai-vs-gamma
12. Plus AI 定价：https://plusai.com/pricing ；产品页：https://plusai.com/features/ai-agent-for-presentations
13. Plus AI MCP（2026-10-20）：https://plusai.com/blog/announcing-the-new-plus-ai-mcp
14. Copilot Agent Mode（2026-04）：https://ai.zhiding.cn/2026/0424/3185035.shtml ；Agent 模式总览：https://mefmobile.org/microsoft-expands-agent-mode-across-powerpoint-excel-and-word-what-changes/
15. Work IQ + Agent Mode（MS Learn release notes，2026-07）：https://learn.microsoft.com/microsoft-365/copilot/release-notes
16. Copilot 使用流程/Idea Coach（MS Learn，2026-08）：https://learn.microsoft.com/training/modules/present-copilot-microsoft-powerpoint/2-craft-engaging-slides
17. Pitch 定价与积分：https://pitch.com/pricing ；https://help.pitch.com/en/articles/9364636-learn-about-our-paid-plans
18. Canva Brand Templates/Brand Kits：https://www.canva.com/help/use-magic-design/ ；https://canva.com/magic-design
19. NotebookLM 幻灯片 + PPTX 导出（2026-02）：https://tech.yahoo.com/ai/gemini/articles/notebooklm-slide-decks-just-got-054259706.html ；官方帮助：https://support.google.com/notebooklm/answer/16757456
20. Gemini in Slides 整册生成（2026-06-30）：https://cloudfresh.com/gc/news/google-workspace-editable-presentations-gemini-slides/ ；Gemini 新特性（2026-03-10）：https://rri.co.id/samarinda/iptek/2254328/google-tambahkan-fitur-ai-gemini-untuk-mempermudah-pekerjaan ；g.co/gemini/features
21. Gemini in Slides 用户痛点：https://support.google.com/gemini/thread/392325113/ ；https://discuss.google.dev/t/does-google-have-a-good-productivity-ai-tool/295156/
22. Tome 关停/转型：https://github.com/best-of-ai/best-of-ai/blob/master/content/tools/tome.md ；https://wapbaike.baidu.com/item/Tome/62895012
23. SlidesAI：https://www.slidesai.io/ai-google-slides-generator
24. Napkin AI 定价：https://www.napkin.ai/pricing/
25. Ludus：https://toolradar.com/tools/ludus
26. Prezi AI 2026 与 Swoop（2026-03-31）：https://prezi.com/blog/whats-new-in-prezi-ai-2026-features/ ；https://www.tmcnet.com/usubmit/-prezi-launches-swoop-its-ai-agent-that-turns-/2026/03/31/10357269.htm
27. Genially AI Builder（2026-04-15 全量）：https://fr.tuto.com/genially/genially-ai-builder-widgets-ia,218681.html
28. Decktopus 定价/Studio+Loop：https://www.decktopus.com/pricing
29. Presentations.ai/Decktopus 汇总对比：https://leadsbridge.com/blog/top-5-best-apps-to-create-great-presentations