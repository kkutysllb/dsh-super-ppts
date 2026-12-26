# 开源 / 研究项目 / 开发者工具板块调研（AI PPT 生成）

调研时间：2026-12。方法：web_search 多组中英文关键词 + web_fetch 核实 GitHub README / 官方文档 / 论文 / 更新日志。所有热度数字为抓取时页面显示值，标注来源。

## 1. 产品概览表

| 名称 | 定位 | 目标用户 | 价格 | 形态/平台 | 热度信号（来源与日期） |
| --- | --- | --- | --- | --- | --- |
| Presenton | 开源 AI 演示生成器 + API，Gamma/Canva 替代，可本地部署、自带模板编辑器、可编辑 PPTX 导出 | 开发者/企业自托管 | 开源 Apache 2.0，云版付费 | Docker / Win / macOS / Linux Web App + API | GitHub ~12,400★（github.com/presenton/presenton，2026-12 抓取）；trendshift 徽章；腾讯云开发者社区推荐文（cloud.tencent.cn/developer/article/2612163） |
| PPTAgent / DeepPresenter | 学术开源：文档→PPT 的「参照模板+编辑动作」生成，PPTEval 评估框架；已演化为 coding-agent skill | 研究者、AI Agent 开发者 | 开源（pip pptagent） | Python 库 + WebUI/CLI/MCP + Skill | GitHub ~5,346★（ningzimu/awesome-ai-ppt 列表，2026-12）；EMNLP 2025 论文 arxiv.org/abs/2501.03936；DeepPresenter ACL 2026（arxiv.org/abs/2602.22839） |
| AutoPresent（kustomzone/AutoPresent） | 论文 AutoPresent: Designing Structured Visuals From Scratch 代码，NLDSL「神经嵌套 DSL」描述幻灯片 + 自动迭代 | 研究者 | 开源 | Python 代码 | GitHub 小型仓库（github.com/kustomzone/AutoPresent，2026-12）；star 未核实 |
| AutoPPT（skill 形态） | 「AI 备课神器」：Claude Code/Codex 的 skill+课件引擎，一句话生成整周交互式 HTML 课件并自检 | 教师 | 开源 skill | Skill（HTML 输出） | skillsllm.com/skill/autoppt（2026-11 收录）；GitHub 主仓库地址未核实 |
| Banana Slides（Anionex/banana-slides） | Nano Banana Pro 图像模型驱动的「Vibe PPT」应用：整页图像→可编辑 PPT/导出，自然语言修改，项目历史可复现 | 个人创作者 | 开源 + 在线 Demo + 桌面版 | Web/Docker/桌面 | GitHub ~16,272★（awesome-ai-ppt 列表，2026-12）；fanux/changjiong 镜像仓库佐证活跃（2026-04 更新日志） |
| PptxGenJS | JS 库，程序化生成原生 OOXML PPTX（图表/占位符/母版） | 开发者 | 开源 MIT | npm/浏览器 | GitHub ~6,502★（awesome-ai-ppt 列表，2026-12）；文档索引 docsearch.algolia.com（2026-07 更新） |
| python-pptx | Python 库，创建/更新 PPTX，PPTX 原生生成的事实标准之一 | 开发者 | 开源 MIT | pip | GitHub ~3,620★（awesome-ai-ppt 列表口径，2026-12；与常见印象偏高值有出入，未单独核实） |
| pptx-template | Python 报告构建器：以现有 PPTX 为模板 + Excel 数据填充的占位符槽位工作流 | 数据/例行报告岗 | 开源 | pip（pypi.org/project/pptx-template） | PyPI 0.2.6；GitHub fork 存在（2025-12 push）；主仓库 star 未核实 |
| Marp | Markdown 演示生态系统（marp core/cli/vscode），MD→HTML/PDF/PPTX | 开发者 | 开源 MIT | npm/CLI/VSCode | GitHub marp-team/marp ~12,839★、marp-cli ~3,979★（github.com/marp-team/marp；enhansome/enhansome-marp，2026-11 push） |
| Slidev | 开发者向 Markdown+Vue 幻灯片框架（代码高亮/交互/组件） | 开发者/技术演讲 | 开源 MIT | Node/浏览器 | 官网 sli.dev（2026 抓取）；仓库内置官方 agent skill skills/slidev/SKILL.md；生态工具 slidev2pptx（JoshuaKGoldberg，~2★，0.5.0，2026-12）可导出原生可编辑 PPTX |
| reveal.js | HTML 演示框架老牌项目；6.0 发布官方 React 包装 @revealjs/react | 开发者 | 开源 MIT | npm/浏览器 | GitHub ~？（newreleases.io 显示 6.0.2，2026）；star 未核实 |
| Paper2Poster / PosterAgent | 论文→学术海报的自主多模态 Agent（树状版式二分 + 渲染评估），NeurIPS 2025 D&B | 研究者 | 开源 | Python | NeurIPS 2025 Datasets & Benchmarks（papers.neurips.cc .../17337b1d...）；ICPS 39 收录（2026-10） |
| ChatPPT（必优科技） | 国内商用 AI PPT 全流程（生成/美化/溯源/辅写/演讲/动效/路演/协作），Wernicke+LLM 文档智能体 | 国内职场/企业 | SaaS 订阅 + 企业版 | Web/SaaS | chatppt.cn 产品介绍页、wiki.yoo-ai.com；2026-05 官方博客称入选中国 AI 企业家百强（blog.chatppt.cn） |
| PPT-Design-Skill（sunchaokun） | 基于 pypi 上的 pptx-designer 库的「brief-first」精准设计 skill，宣称 4 万+样式、Build Mode 像素级控制、原生可编辑 PPTX | Claude Code/Codex/OpenCode 用户 | 开源 | Skill | GitHub（2026-12 抓取）~563★（awesome-ai-ppt 列表）；README_EN 确认基于 pptx-designer 库 |
| SlideCoder / PresentationLLM / Text2Slide | 学术界 slide 生成的论文系列（代码结构化生成、布局感知 LLM） | 研究者 | 论文为主 | — | 存在 ACL/AAAI 相关论文线索（aclanthology.org/people/xi-xiao-9542、AAAI 40758 PSP 数据集）；**具体仓库/代码未核实** |
| OfficeIMO | .NET 开源 Office 文档库套件（含 PPT），另有 OfficeIMO.Reader 抽取/OCR | .NET 开发者 | 开源 MIT | NuGet | officeimo.com 官方博客与文档（2026 抓取） |
| DocToSlide（Joel-Joseph-George/doc-to-slides） | Word→slides：按章节切页 + TextRank 抽要点，输出 PPTX；已并入 convert-it（2026-12-16 PR #135） | 开发者 | 开源 | Python | github.com/Joel-Joseph-George/doc-to-slides（2026-12 抓取） |
| anthropics/skills pptx skill | Anthropic 官方 Agent Skill：pptxgenjs 结构化 deck 生成 + OOXML 直接编辑 + 渲染回读质检 | Claude/Agent 开发者 | 开源 | Skill | raw.githubusercontent.com/anthropics/skills/main/skills/pptx/SKILL.md（2026-12 抓取）；Claude API 官方 quickstart 以「10 分钟生成 PPT」为示例（platform.claude.com） |
| ppt-master（hugohe3） | AI 工作流生成原生可编辑 PPT（文档/URL/Markdown 输入），2026 最爆的 skill 仓库 | Agent 用户 | — | Skill | awesome-ai-ppt 列表记 ~86,887★（2026-12）——该数字异常偏高，未在 GitHub 原页二次核实，谨慎引用 |
| PPTist | 网页 PPT 编辑器（AGPL），含 AI 生成数据 schema、PPTX 导入导出；被大量仓库复用为编辑器组件 | 开发者 | 开源 AGPL | Web | ~9,564★（awesome-ai-ppt 列表，2026-12） |
| md2pptx（MartinPacker） | Markdown→python-pptx 转换器，带模板支持 | 开发者 | 开源 | Python | ~517★（awesome-ai-ppt 列表，2026-12） |

补充：2025–2026 生态全景见 ningzimu/awesome-ai-ppt（curated list，含 HTML-first / image-first / PPTX-native / 库四类 100+ 条目，2026-12 抓取），以及 xubinrui/Awesome-Presentation-Generation（2026-06 合并的学术向清单）。

## 2. 逐产品深挖

### 2.1 Presenton
- **核心工作流**：prompt/上传文档 → 大纲（outline 控制故事线）→ 模板（template 控制视觉系统）→ 逐页套 layout 生成结构化 JSON → 渲染到 1280×720 画布 → 拖拽编辑 → 导出完全可编辑 PPTX/PDF/PNG（docs.presenton.ai/general/presentations-and-slides.md；presenton.ai 官网）。
- **模板体系**：6 个内置模板按商业场景命名（Momentum 销售/KPI、Dynamic 创意、Executive 决策、General、Modern pitch、Standard 报告，见 README 模板表）；每个模板是一组可预览的 layout；「Copy to custom」可把内置模板复制为自定义模板再在模板编辑器里改（README）。自定义模板用 HTML+Tailwind 编写（腾讯云社区文）；还支持上传现有 PPTX「学习设计风格（颜色、字体、间距、布局逻辑）」批量复用——官方称 brand DNA（腾讯云文，2026）。文档另区分 Standard（预定义 layout，可复现）与 Smart（设计参照、自适应版式，Cloud only）两种格式（docs.presenton.ai）。
- **生成自动化**：outline→slide 的中间表示是结构化 JSON（几何+样式保留，元素可直接选择/富文本/拖拽/AI 定点修改）；API 支持从 prompt、PDF、Word、表格、URL、Markdown、JSON 或逐页指定内容生成（presenton.ai/presentation-api）。一致性靠模板/layout 系统；Known issue：自定义模板创建流程文档不清导致用户报 bug（issue #754）、离线部署模板自定义受限（issue #290，已关）。
- **短板**：模板定制学习曲线与文档成熟度是高频问题；Smart 格式闭源云端。

### 2.2 PPTAgent → DeepPresenter → PPTAgent Skill
- **PPTAgent（EMNLP 2025, arxiv 2501.03936）核心机制**：编辑式生成而非自由生成——先分析参照 PPTX，抽取每页的**功能类型**（如 outline/closing/text/image/chart/mixed）与**内容 schema**；LLM 起草大纲后，参照页被选为编辑目标，LLM 输出一系列**编辑动作**（edit plans）对参照页做 DOM 式修改生成新页。这就是「以真实设计为骨架、只替换内容」的版式安全路线。
- **PPTEval 评估框架**：Content / Design / Coherence 三维度自动评分（内容忠实、设计质量、全局连贯），与人类判断相关性经过验证（论文 §controlled experiments）。Design 维度基于「编辑性视觉呈现」评估。
- **演进**：2025-12 DeepPresenter（ACL 2026, arxiv 2602.22839）加 Deep Research、自由视觉设计、自主资产创建、文生图、沙箱 Agent 环境（20+ 工具）；2026-01 freeform 与模板两条生成路径均支持 PPTX 导出与离线模式；2026-03 发布微调模型与 taskset（HF ICIP/DeepPresenter）；2026-09 发布 **PPTAgent Skill for Claude Code/Codex/OpenCode**。
- **Skill 的质检闭环（对本项目最关键）**：写稿模型 + **渲染回读**——用 LibreOffice 转 PDF、Playwright 截图，视觉模型（native multimodal 或外部 vision reviewer，config.yaml mode 切换）审阅逐页渲染图与**联系表（contact sheet）**后修订（README Quick Start）。依赖 soffice/chrome 转换器——与本插件 ppts_render 链路同构。
- **短板**：论文版依赖参照模板质量；skill 版对环境依赖重（uv/npm/LibreOffice/Chrome）；star 中等，工程打磨不如商用产品。

### 2.3 AutoPresent（论文代码）
- 论文《AutoPresent: Designing Structured Visuals From Scratch》（arxiv）。核心贡献：**NLDSL**——用自然语言嵌套 DSL（自然语言 + 嵌套坐标系统）描述幻灯片结构与样式，由模型生成后交给「神经嵌套」（网络）执行成矢量幻灯片；配合 **Self-Alignment** 迭代自动优化；并发布 PPTGen 基准（1.7k 幻灯对）与评测协议。代码开源于 kustomzone/AutoPresent。对可编辑 PPTX 落地价值有限（输出非 OOXML），但「嵌套相对坐标 DSL」思路可借鉴。

### 2.4 AutoPPT（教学课件 skill）
- 一句话 → agent 写设计文档 → 生成三节课课件（交互式 HTML）→ 真实运行代码 → **自检** → 成品（skill36kr/skillsllm 收录页）。特点是把「整周课件的批量生成 + 运行时自检」打包成 skill；可交互（HTML 形态）。无 PPTX 原生导出的证据，未核实更多工程细节。

### 2.5 Banana Slides（图像模型线）
- 工作流：想法/大纲/文档/素材 → Nano Banana Pro 整页图像 → **可编辑 PPT 导出**（图像拆层重建）→ 自然语言对话修改 → 项目历史可复现（README i18n hero 摘要；docs.bananaslides.app）。v0.9.0-rc 桌面版。2026-04 更新：自定义文字风格描述模板可命名/标色/持久化复用（changjiong 镜像 changelog）。
- 启示：image-first 路线视觉上限最高，但可编辑性靠「图像拆层重建」二次工程；与本项目 PPTX-native 线互补——它的「风格描述模板资产化（命名/收藏/复用）」值得模板体系借鉴。

### 2.6 PptxGenJS（anthropics 官方 skill 的执行引擎）
- 纯 JS 生成原生 OOXML：defineSlideMaster 母版、named placeholder（title/body/chart）按名填充、addSection 分节、SchemeColor 主题色、原生 addChart（组合图表数组）、autoPage 表格续页。
- **anthropics/skills pptx skill 是最好的工程化范本**（2026-12 抓取 SKILL.md 全文）：
  1. **结构化 deck 规范**：theme（双字体+色板）→ 每 slide frame 一个 defineSlideMaster 布局（title / section divider / title-only / chart+commentary / table，含深浅两套）→ 按名填充占位符；「布局是框架不是设计」——卡片/图标/数据卡仍逐页在 title-only 布局上构图，且每个元素带 objectName。页脚/logo/页码放布局不放页面。
  2. **AOT 已知坑清单**：layout 未设→10" 画布；hex 带 # 或 8 位→文件损坏；共享 options 对象被原地 EMU 突变→两次 add* 互相污染；负 shadow offset 损坏文件；bullet:true 而非字面 •；isTextBox:true 无障碍语义；margin:0 对齐；图表保持原生（只有 Sankey/network/chord 才允许图片）；渐变用背景图。这些是把「模型知道 API」变成「可靠生成」的关键。
  3. **脚本化质检**：slide_text.py 结构化读取（逐页标题/文本/表/图表数据/备注）、thumbnail.py 布局缩略图网格选模板、office/validate.py **OOXML schema/rels/content-type/chart 校验**（--original 以模板自身基线，避免模板自带 XSD 误报）、soffice 包装转 PDF 渲染回读。
  4. **编辑既有 deck/模板**：unpack→编辑 slideN.xml→clean.py 清孤儿→zip 从目录内部打包→validate。结构性操作（增删排序）必须在内容编辑前做完。

### 2.7 python-pptx 生态
- python-pptx 本体（scanny）是 Python 事实标准；围绕它的模板/槽位工具：
  - **pptx-template**（PyPI 0.2.6）：以现有 PPTX 为版式模板，从 Excel/CSV 填充占位符生成例行报告——「母版+数据槽位」最小实现。
  - **md2pptx**：Markdown→PPTX + 模板支持（517★）。
  - **docxtemplater**（JS，3,662★）：占位符/循环/条件模板引擎，PPTX 高级模块商业授权——占位符语法成熟度的参照。
  - **pptx-automizer**（Node，256★）：PPTX 修改/合并/模板化。
  - **react-pptx**（216★）：声明式 JSX→PPTXGenJS。
  - Skill 生态大量用 python-pptx：GordenPPTSkill（4,697★，模板+结构化文本编辑）、luobo-ppt、hire-your-mck（JSON storyline→python-pptx 原生图表+逐页 Excel 源工作簿+QA）、likaku/Mck-ppt-design-skill（麦肯锡式版式模式库）。

### 2.8 Marp / Slidev / reveal.js（HTML/MD 线）
- **Marp**：MD→HTML/PDF/PPTX（marp-cli），生态有 awesome-marp（2026-12-22 更新）；minorun-marp-skill 展示了「story/figure/dark-theme 规则 + Marp CLI 导出后 QA」的 agent 化用法。优点：约束强、几乎不翻车；缺点：版式自由度低、PPTX 为图片页不可编辑。
- **Slidev**：MD+Vue，交互/代码高亮最强；官方仓库自带 agent skill；生态 **slidev2pptx**（JoshuaKGoldberg，npm 0.5.0，2026-12）把 Slidev deck 转成**原生可编辑 PPTX**（真文本框/表格/形状/图表，非截图）——证明「HTML 语义结构→OOXML 映射」路线可行。
- **reveal.js 6.0**（2026）：新增官方 @revealjs/react 包装。ryanbbrown/revealjs-skill 演示了 agent 用法：浏览器内文本编辑 + **溢出验证（overflow validation）+ 截图复审 + PDF 导出**。
- 1weiho/open-slide（10,426★）：为 agent 设计的 React 组件化页面框架，agent 反馈直接改组件。

### 2.9 Paper2Poster / PosterAgent（NeurIPS 2025 D&B）
- 把论文→海报建模为**多模态上下文压缩**问题；PosterAgent：读入论文→多模态提取→**树状版式二分递归布局**（对版面做 k-d 树式分割，按内容量分配区域）→ 逐区块生成/放置 → **渲染评估循环**（文本密度 L 与人工海报中位文本长度校准的内容预算；VLM 评估）。发布 100 对论文-海报数据集与 PosterEval。PosterGen（CVPR 2026）补充多智能体 VLM-as-Judge 1–5 分设计评分维度表。对本项目的价值：**版式约束求解（树分割）+ 文本量预算**是解决溢出/留白失衡的确定性方案。

### 2.10 ChatPPT（商用参照，开源板块仅作对照）
- 全流程 Chat 式：AI 生成/美化/**AI 溯源**/辅写/演讲/动效/路演/协作（chatppt.cn 产品介绍）；自研 Wernicke+LLM 多模型文档智能体（已过国家算法备案）；SaaS 版把生成能力嵌入企业平台（wiki.yoo-ai.com）。「AI 美化/AI 动效/AI 溯源」是本插件可对标的三个缺失能力方向。

### 2.11 Agent Skill 生态共性（PPT-Design-Skill / ppt-master / guizang / Awesome 列表）
- PPT-Design-Skill：brief-first 工作流（需求分析→视觉方向选择→生成→**渲染页复审**），基于 pypi pptx-designer（与本项目同库），40k+ 样式库 + Build Mode 像素控制。
- 生态共识四条技术路线（awesome-ai-ppt 分类法）：**HTML-first**（HTML→截图/PDF 或 DOM→OOXML 转换）、**image-first**（整页图→拆层重建）、**PPTX-native**（pptxgenjs/python-pptx/OOXML 直写）、**库/基础设施**。多数高星仓库是 skill（给 agent 的 SKILL.md + 脚本 + 资产），不是应用。
- 高频 QA 模式：slides-grab（浏览器编辑器 + **validation & design gates**）、mucsbr/ppt-agent-workflow-san（HTML/PNG 预览→原生 PPTX）、EveryInc/hands-on-deck（CLI inspect/patch/render/**lint/verify**）、siril9/presentation-skill（outline.json→PPTX→**layout & visual QA**）。「outline.json 中间表示 + 渲染 QA」已是从业者默认架构。
- 缺陷共性：大量仓库无 LICENSE（如 GordenSuperPPTSkills、NyxTides/ppt-image-first）、模板仅限非商用（GordenPPTSkill 模板条款）、star 通胀与刷量嫌疑（proudly 高星但 star/issue 比例异常）。

### 2.12 学术线（SlideCoder / PresentationLLM / Text2Slide / PSP）
- AAAI 2026 论文（ojs.aaai.org/index.php/AAAI/article/view/40758）提出 Paper-to-Slides with Preferences（PSP）数据集：**模板感知版式选择**（大纲定稿后，与用户模板逐页匹配选版式）+ 两类评估（preference-based 指标 + …）。PPTAgent 同作者群（Xi Xiao 等，ACL Anthology）持续产出 slide 生成论文。
- **SlideCoder / PresentationLLM / Text2Slide 的具体仓库与代码：未核实**（搜索仅返回同名人小项目与论文线索）。

### 2.13 PPT-Eval（2026 新基准）
- arxiv 2606.31154《PPT-Eval: A Benchmark for Computer-Use Agents on PowerPoint Tasks》：120 个任务 × 12 个文件，覆盖**内容创建 + 演示编辑**两类 computer-use 任务——可直接作为本插件 QC/回归测试的任务库蓝本。

## 3. 对「模板体系升级」可借鉴清单
1. **从「主题」升级为「布局模板包」**（对标 Presenton/anthropics skill）：每个设计方向不只给配色+字体，而是一组具名 layout 定义（cover / section-divider / title-only / chart+commentary / table / quote / two-column…，各含深浅两变体），layout 即 frame；生成时按页型 role 套 layout。可直接落在 pptxgenjs defineSlideMaster 或 pptx-designer levelRules 上扩展 layout 层。
2. **占位符按名填充 + 契约绑定**（anthropics skill 的核心）：文本区域是携带位置/尺寸/字重/颜色的 named placeholder，填充时只给内容不给几何——版式不可能错。等价于本插件 sp:<role> 标签，但要做到「缺 role 显式失败」而非静默落到 0,0（pptxgenjs 静默失败教训）。
3. **「Copy to custom」模板克隆机制**（Presenton）：内置模板可一键复制为用户自定义模板再编辑——比上传 PPTX 解析门槛低，可作为「用户模板」的中间形态。
4. **上传 PPTX→风格 DNA 提取**（Presenton 品牌路线）：从用户 PPT 提颜色/字体/间距/布局逻辑用于后续批量生成；本项目已有 template_spec.py + 契约，可补「视觉风格 tokens（theme colors/字对/间距）」与「版式模式（常见构图）」两层提取。
5. **功能类型 + 内容 schema 标注模板页**（PPTAgent）：给每个 layout 打功能标签（outline/closing/text/image/chart/mixed）与内容 schema（字段与建议字数），生成时大纲页型→layout 匹配是查表而非模型自由发挥；这也是 PSP 论文的模板感知版式选择思路。
6. **风格描述模板资产化**（Banana Slides 2026-04 更新）：允许用户保存命名/标色的文字风格描述（如「杂志编辑风、留白大」）持久复用——本插件 16 个方向可让用户在此之上叠加自定义风格偏好层。
7. **模板预览缩略图网格**（anthropics thumbnail.py）：生成/接入模板前先出带标签的逐页缩略图网格给模型/用户选版式——与本技能线 template_thumbnails 一致，可再补「contact sheet 一页总览」供渲染复核（PPTAgent skill 用法）。
8. **模板自带 XSD/结构基线**（validate.py --original）：模板一致性检查应以模板自身为基线做差分，避免把模板固有「瑕疵」记为生成错误——降低本插件模板一致性门的误报。

## 4. 对「自动化完备性/准确性」可借鉴清单
1. **结构化中间表示（IR）贯穿全链**：outline.json（页级 story）→ slide JSON/pptxgenjs 脚本（几何+样式）→ OOXML。Presenton（JSON on 1280×720）、siril9（outline.json）、hire-your-mck（JSON storyline）三处独立收敛到同一架构。建议本插件把「规划 pages JSON→生成脚本→产物」固化为可 diff/可增量重生成的 IR。
2. **编辑式生成替代自由生成**（PPTAgent 最核心）：以模板页为骨架输出 edit plans（改文本/换图/删块），而非让模型排坐标——结构错误率大幅下降。本插件可在「参考图重建线」和「模板线」统一采用 edit-plan 语义。
3. **渲染回读闭环已是行业标配**：PPTAgent skill（LibreOffice→截图→vision 审阅 + contact sheet）、ryanbbrown revealjs skill（溢出验证+截图复审）、PPT-Design-Skill（渲染页复审）、addsumtech slides_maker（automated review）。本插件 ppts_render 已具备，建议补：**vision 模型逐页问题清单结构化输出**（问题类型/页码/建议修法）+ 一轮自动修复重渲。
4. **OOXML 结构校验器**（validate.py）：schema/关系/content-type/图表逐项检查并「每个失败给出修法」，模板差分基线。本插件结构机检可对齐粒度。
5. **内容预算/文本密度控制**（PosterAgent）：用人工样本中位文本长度做预算约束，按版面面积分配字数上限——直接可做成 levelRules 的 chars预算字段，生成前先裁剪内容而非渲染后缩字号。
6. **版式约束求解**（PosterAgent 树状二分 / AutoPresent 嵌套相对坐标）：对多卡片/网格页用确定性分割算法分配区域，模型只填内容，不排几何。
7. **已知坑清单（footgun checklist）写进生成提示词**（anthropics skill 的 pptxgenjs gotchas 段）：坐标越界、#hex 损坏、对象突变、负阴影等——把领域知识编码为约束清单比让模型「小心」有效得多。本插件可为 pptx-designer 建立同款 gotchas 表并机检。
8. **溢出估算 + 显式验证**（revealjs skill overflow validation）：文本长度×字号×框宽估算溢出，超限先告警；HTML 线可直接量 DOM 高度，PPTX 线可用渲染后 bbox 检测。
9. **eval 指标体系**：PPTEval（Content/Design/Coherence 三维）、PPT-Eval（120 computer-use 任务）、PosterGen VLM-as-Judge 1–5 分维度表、PSP preference 指标——建议本插件建一个小型内部基准（20–50 任务）跑回归，把「返工率」变成可测指标。
10. **视觉审阅解耦**（PPTAgent skill 的 external reviewer 模式）：写稿模型与审图模型可分离配置（mode: text/multimodal）——弱多模态主模型也能配强审图模型兜底，本插件 QC 链可给出同样开关。
11. **结构性操作先行**（anthropics skill）：增删/排序页在内容编辑之前完成，之后 clean 孤儿资源再打包——避免半成品状态不可复现。
12. **任务级幂等与可复现**（Banana Slides 项目历史、Presenton outline/element 分层修复）：按「story 问题改 outline、视觉问题改 template、局部问题改 element」路由修复层级，避免整稿重生成。

## 5. 来源清单
- https://github.com/presenton/presenton （README：定位/许可证/内置模板/Docker/可编辑 PPTX）
- https://docs.presenton.ai/general/presentations-and-slides.md （outline/template/layout/element 概念、1280×720 JSON 画布）
- https://docs.presenton.ai/api-guides/presentation-generation-flows 、https://presenton.ai/presentation-api （API 输入形态）
- https://github.com/presenton/presenton/issues/754 、/issues/290 （模板自定义已知问题）
- https://arxiv.org/abs/2501.03936 、https://ar5iv.labs.arxiv.org/html/2501.03936 （PPTAgent 论文：edit 式生成、PPTEval 三维）
- https://raw.githubusercontent.com/icip-cas/PPTAgent/main/README.md （DeepPresenter、skill、multimodal/external-reviewer、LibreOffice+Playwright 渲染回读）
- https://arxiv.org/abs/2602.22839 （DeepPresenter, ACL 2026）
- https://github.com/kustomzone/AutoPresent （AutoPresent 论文代码）
- https://www.skill36kr.com/detail.html?slug=autoppt 、https://skillsllm.com/skill/autoppt （AutoPPT 备课 skill）
- https://raw.githubusercontent.com/Anionex/banana-slides/main/README.md 、https://docs.bananaslides.app 、https://github.com/changjiong/banana-slides （Banana Slides）
- https://raw.githubusercontent.com/anthropics/skills/main/skills/pptx/SKILL.md （官方 pptx skill：结构化 deck、gotchas、validate.py、thumbnail.py）
- https://platform.claude.com/docs/zh-CN/agents-and-tools/agent-skills/quickstart （Agent Skills 官方以 PPT 生成做示例）
- https://github.com/marp-team/marp 、https://github.com/marp-team/awesome-marp 、https://github.com/enhansome/enhansome-marp （Marp 生态）
- https://cn.sli.dev/guide/why 、https://github.com/slidevjs/slidev （Slidev + 官方 agent skill）
- https://github.com/JoshuaKGoldberg/slidev2pptx 、https://www.npmjs.com/~eiriksb （Slidev→原生 PPTX）
- https://newreleases.io/project/github/hakimel/reveal.js/release/6.0.0 （reveal.js 6.0 + @revealjs/react）
- https://github.com/Joel-Joseph-George/doc-to-slides 、https://github.com/Joel-Joseph-George/convert-it/pull/135 （DocToSlide）
- https://pypi.org/project/pptx-template/ 、https://pypi.org/project/pptagent/ （pptx-template、pptagent PyPI）
- https://papers.neurips.cc/paper_files/paper/2025/file/17337b1d5eeac8b59c80e025a552fa7a-Paper-Datasets_and_Benchmarks_Track.pdf （Paper2Poster/PosterAgent）
- https://dl.acm.org/doi/10.52202/085713-0530 （Paper2Poster 收录）
- https://openaccess.thecvf.com/content/CVPR2026F/papers/Zhang_PosterGen_... （PosterGen VLM-as-Judge 维度表）
- https://arxiv.org/html/2606.31154 （PPT-Eval 基准）
- https://ojs.aaai.org/index.php/AAAI/article/view/40758/44719 （PSP 数据集、模板感知版式选择）
- https://raw.githubusercontent.com/ningzimu/awesome-ai-ppt/main/README_EN.md （生态总表，四类分类与 star 数据）
- https://github.com/sunchaokun/PPT-Design-Skill （pptx-designer 同库 skill）
- https://chatppt.cn/faq/guidebook/product/产品介绍.html 、https://wiki.yoo-ai.com/guide/product-overview.html 、https://blog.chatppt.cn/article/biyou-technology-ai-entrepreneur-top-100-chatppt （ChatPPT/必优科技）
- https://officeimo.com/blog/introducing-officeimo/ 、https://officeimo.com/docs/reader/ （OfficeIMO）
- https://cloud.tencent.cn/developer/article/2612163 （Presenton 中文解读：HTML+Tailwind 模板、PPTX 风格学习）
- https://github.com/ryanbbrown/revealjs-skill 、https://github.com/NomaDamas/slides-grab 、https://github.com/EveryInc/hands-on-deck 、https://github.com/siril9/presentation-skill 、https://github.com/mucsbr/ppt-agent-workflow-san 、https://github.com/brianlee0113/hire-your-mck （QA/验证模式仓库，均经 awesome 列表引用）

**未核实项**：SlideCoder / PresentationLLM / Text2Slide 具体代码仓库；ppt-master 的 86,887★（仅 awesome 列表口径）；python-pptx 实际 star；Sentience AI 的 AutoPPT（仅找到同名教学 skill，未找到 Sentience 公司产品页）；AutoPresent 具体论文编号（arxiv 页存在但未二次打开）。