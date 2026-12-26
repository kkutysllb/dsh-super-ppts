# 国内 AI PPT 产品调研（板块：China）

- 调研时间：2026-12-26（时区 Asia/Shanghai）；方法：web_search 多组中英文关键词 + 对关键页面 web_fetch 核实；未能核实的信息显式标注「未核实」。
- 服务目标：dsh-super-ppts 插件 (A) 内置模板体系升级 (B) 制作自动化完备性/准确性。

---

## 1. 产品概览表

| 产品 | 定位 | 目标用户 | 价格信号 | 平台 | 热度信号（来源/日期） |
|---|---|---|---|---|---|
| Kimi PPT (Slides) | 大模型原生 PPT Agent，可编辑 PPTX + 在线编辑器 | 职场/学生/泛知识创作者 | 会员 Go/Plus/Pro/Max/Ultra：Plus ¥99/月、Ultra ¥1,399/月（Kimi 帮助中心，2026） | Web/iOS/Android | Kimi Slides 用户指南 2026-12-15 更新；官方 PPT Agent 文档 2026-12-04 |
| 讯飞智文 | 一键成稿 PPT（大纲→模板→生成→编辑），央国企场景强势 | 政企/教育/体制内 | 会员制（具体价未核实） | Web/小程序 | 「数百万级活跃用户、15 万付费、下载率 73%、B 端 150 万企业、央国企项目 80% 占比」（科大讯飞发布，头条转载，2025） |
| WPS AI / 灵犀 | 办公套件内嵌 AI：主题/文档/大纲三合一入口 + 稻壳模板 + 专业/简洁双模式 | 全民办公（最大装机量） | WPS 超级会员 + 稻壳会员（模板订阅） | 全平台客户端 | bbs.wps.cn 实测帖（2026）；稻壳模板「30 万+」声称（第三方转述，未官方核实） |
| WPS 365 AIPPT | 企业版 AI PPT：「1000+ 商用模板 + 布局守卫 + 企业品牌定制」 | 企业 | 企业订阅 | WPS 365 | 365.wps.cn 官方功能页（2026，抓取核实） |
| 百度文库 AI / GenFlow 4.0 | 文库生态 AI：PPT/Excel/Word 子 Agent 并行，一键美化旧 PPT | 学生/职场 | 文库会员 | Web/App | 「月活超 1 亿」，GenFlow 4.0 发布（InfoQ，2026-04-29） |
| 智谱清言 / AutoGLM 2.0 | 手机智能体跨应用执行：检索→文稿→PPT 全流程 | 移动端个人 | 免费+会员 | App | AutoGLM 2.0 2025-08-20 全量开放，「约 8 分钟出文稿+PPT」（科技日报/ncsti，2025-08） |
| 腾讯文档 AI / ima | 文档生态内 AI 生成幻灯片（slide doc_type）、知识库驱动 | 腾讯文档用户/知识库用户 | 会员 | Web/客户端 | 腾讯文档 MCP API 有 create_slide / create_slide_by_markdown（第三方技能文档 + 本地 MCP 资源，2026） |
| MiniMax Agent | 通用 Agent 内 PPT 专家：多页 HTML-PPT，导出 PDF/PPTX | 开发者/专业用户 | 按 Agent 订阅 | Web | 官方 experts 页列出「PPTX 制作」「麦肯锡风格 PPT」专家；changelog：2025-08-15 PPT 实时预览+即时导出+全新 PPT Agent |
| MindShow | 轻量 AI 大纲→PPT | 学生/轻量用户 | 高级账户 $6/月、$47.99/年（App Store） | iOS/Web | App Store 页（2026 抓取） |
| iSlide | PPT 插件 + 在线资源库 + AI 生成 | 设计敏感型职场用户 | 免费版 20 点/月 AI 额度；VIP 低至 ¥10.75/月、300 点/月 | Win/Mac 插件+Web | iSlide 官网 landing2（2026 抓取）；百科称 8 大资源库 20 万+模板/图表/图标 |
| 爱设计 AiPPT | 插件形态 AI PPT + 5 大素材库（模板/单页/图标/图片/插图），「一键替换自适应主题」 | 职场 | 订阅（未核实） | PPT 插件 | 360 软件宝库页（2026 抓取） |
| 稿定设计 AI PPT | 设计平台内 AI PPT | 电商/营销设计者 | 会员（未核实） | Web | 未深入核实 |
| 美图 AI PPT (LivePPT) | 图像审美基因的 AI PPT | 个人/摄影/营销 | 会员 | App/Web | 百度百科「美图设计室 LivePPT」条目存在（2026 抓取）；功能细节未核实 |
| Pixso AI | 设计协作工具内 AI（含 PPT 生成） | 设计团队 | 订阅 | Web | pixso.cn/releases 更新日志存在；PPT 功能细节未核实 |
| 闪击 PPT (ssrkko) | 文本驱动一键成稿，「内容驱动」路线 | 写作者/教师 | 免费限 30 图 + 付费 | Web | 2026 横评（aiexpress，第三方，需谨慎引用） |
| 一秒 PPT (yimiaoppt) | 快速大纲成 PPT | 轻量用户 | 未核实 | Web | 未核实（本次检索未见可靠一手页面） |
| 通义千问 Qwen Slides | 千问工作台 Slides 工作区 | 个人/企业 | 免费+云订阅 | Web/App | qwenwork.cn/docs/workspaces/slides 官方文档存在（2026 抓取，页面 JS 渲染细节未取全） |
| 豆包 PPT | 对话式生成，配合知识库（ima/豆包） | 个人 | 免费 | App | 第三方实操帖（腾讯云社区，2026） |
| boardmix 博思 (板筋) | 白板/演示一体 AI | 团队协作 | 订阅 | Web/App | boardmix.cn AI 功能更新文章（2026） |
| DeepSeek + PPT 工具链 | 非单一产品：DeepSeek 做大纲/润色 + Kimi/工具链生成 PPTX；开源生态（ppt-master 3.7 万 stars、guizang 2 万 stars、dsh-ppt-harness 等） | 进阶用户/开发者 | 免费/开源 | - | 腾讯云社区文章（2026-07）与 GitHub（2026 抓取核实） |

---

## 2. 逐产品深挖

### 2.1 Kimi PPT（月之暗面）
- **工作流**：输入需求/上传材料 → Kimi（K3）检索收集资料 + 用 Python 处理视觉素材 → 自动生成图片/结构 → 产出可编辑 PPTX → 在线编辑器逐元素修改 → 一键导出（在 Office/WPS 打开样式一致）。支持上传 .pptx 作模板（官方用户指南 kimi.com/academy/slides-intro，2026-12 更新）。
- **官方 API PPT Agent 设计**（platform.kimi.com/docs/hosted-agents/official-ppt-agent，2026-12-04，重要一手文档）：
  - 模型选 kimi-k3.1-pro，理由是长上下文 + 指令遵循 + 结构化生成；
  - 内容有来源：优先用户原始材料，缺料时内置检索；
  - 产出原生可编辑 PPTX（文本框/表格/原生图表），明确反对「图片贴片或网页截图」；
  - 产物约定写入 output/ 目录、回复列相对路径——程序化取回协议；
  - 挂载产物类技能（Artifact skill，如 ha-slides-pptx）规定页面结构/排版规范/生成方式，即「技能=排版契约」的思路。这与本插件 ppts_contract/levelRules 设计同构。
- **编辑闭环**：在线编辑器改文本/图片/图表数据/主题/动画；主题色与文本样式全局联动（改一处，所有引用元素同步更新）——原生「主题变量」体系。
- **短板**：模板/风格库公开规模未核实；复杂排版敏感任务可靠性受限于模型（见 §2.14 基准数据）。

### 2.2 讯飞智文
- **工作流**（官方用户手册 zhiwen.xfyun.cn/docs）：主题/文档输入 → 大纲构建（可编辑）→ 按行业/风格/颜色筛选模板（右侧预览、支持自定义模板）→ 生成 → 左侧页面预览栏 + 中间内容点击即编辑 → 右上角：演示、**AI 演练**、**模板切换**（生成后可整体换模板）、保存/下载。
- **官方宣传口径**（头条转载讯飞发布，2025）：大纲构建、内容提炼、排版设计、配图生成、演讲稿撰写一键完成；C 端数百万活跃、15 万付费、下载率 73%；B 端 150 万企业、央国企国产化项目 80% 占比。
- **图转 PPT**：图片→OCR→按内置模板重组为新 PPT（CSDN 图转 PPT 横评，2026）。
- **亮点**：AI 演练（生成演讲稿+演练）、央国企/政务模板场景、生成后一键换模板。
- **短板**：第三方 8 工具横评（bbs.wps.cn 92096）：「体制内通稿神器，但设计保守、个性化不足」。

### 2.3 WPS AI / 灵犀 + 稻壳模板体系
- **入口三合一**：2026 改版后主题/上传文档/粘贴大纲统一进首页输入框（bbs.wps.cn 89913 官方答疑）。
- **双模式**：专业模式（网页智能布局，适合数据汇报，支持上传本地 .pptx 自定义模板，生成前先确认创作意图的选项列表）vs 简洁模式；用户可用同一个稻壳模板对比两种模式（bbs.wps.cn 103102 实测帖）。
- **模板体系**：稻壳会员覆盖 PPT/Word/Excel 等全站付费模板，第三方称「30 万+」（wpschina.net，未官方核实）；WPS 搭子官方帖称「10 万+优质模板，涵盖简历、合同、PPT 各场景」。分类维度：行业/场景（简历、合同、总结、答辩等）/风格/颜色。
- **WPS 365 AIPPT（企业）**：官方功能页明确「1000 余套覆盖 11 类高频场景的官方授权（可商用）模板 + **布局守卫** + 企业品牌定制（可上传自有品牌模板统一视觉）」（365.wps.cn，2026）。「布局守卫」一词值得对标本插件的排版门。
- **亮点**：内容与版式解耦靠「模板=母版+版式+占位符」的 Office 原生体系；换模板时文本进占位符自动继承格式。

### 2.4 百度文库 AI / GenFlow 4.0
- GenFlow 4.0（InfoQ，2026-04-29）：一句话并行调用 PPT/Excel/Word 子 Agent；PPT 支持专业/创意双模式；能做素材整理、逻辑串联、结构化图表生成、视觉美化；对旧 PPT/草稿 PPT「一键美化」且保留内容；文库宣称月活超 1 亿。
- 开放接口：百度网盘开放平台有「智能 PPT 接口说明」文档（pan.baidu.com/union/doc），说明其把 PPT 生成做成 API 能力对外输出。

### 2.5 智谱清言 / AutoGLM 2.0
- 2025-08-20 全量开放，定位「执行型助手」：跨应用执行「检索资料→写文稿→生成 PPT/视频/播客→发布」全链路；媒体实测「帮我生成某主题 PPT」约 8 分钟产出文稿+PPT 文件（ncsti.gov.cn、科技日报，2025-08）。
- 亮点是端到端执行而非纯排版；生成质量与可编辑性细节未核实。

### 2.6 腾讯文档 AI / ima
- 腾讯文档支持 slide（幻灯片）文档类型，MCP/开放 API 提供 create_slide（描述+材料→AI 生成内容并创建 PPT）与 create_slide_by_markdown（Markdown→幻灯片）——「Markdown 即结构化中间表示」的 API 化（第三方 MCP API 参考文档，2026；DSH 腾讯文档插件亦提供相应 MCP 资源）。
- ima（腾讯知识库）路径：知识库素材→让它捋框架出大纲→丢给豆包/Kimi 生成 PPT（腾讯云社区实操帖，2026），说明国内用户典型多工具拼装流。

### 2.7 MiniMax Agent
- Agent 市场内置「PPTX 制作」专家：生成多页 HTML-PPT，支持导出 PDF/PPTX；另有「麦肯锡风格 PPT」「可视化助手」等垂直专家（agent.minimaxi.com/experts，2026 抓取）。
- changelog（code.minimax.cn）：2025-08-15 上线 PPT 实时预览（生成中即可看）、即时导出（导出后 Agent 可继续工作）、基于新模型的全新 PPT Agent「降低成本同时提高性能和稳定性」、后续追加「PPT 编辑增强：支持编辑每个细节」。

### 2.8 MindShow
- 大纲/文档→自动选模板生成 PPT，主打轻量与移动端（App Store iOS 版，高级账户 $6/月、$47.99/年）。模板规模、编辑深度未核实。

### 2.9 iSlide
- 插件（Win/Mac，38 项设计辅助功能）+ 8 大在线资源库；百科称 20 万+模板/图表/图标；案例库特色：不只给模板，还给「内容逻辑大纲和框架」，可复用内容（百度百科 iSlide 条目）。
- AI：输入主题/文档→生成大纲→智能文案润色→自动排版；计费按「AI 会话点数」：免费 20 点/月，VIP 300 点/月（官网 landing2，2026 抓取）。专题页按场景组织（年中总结、营销复盘、职场思维模型、可视化图表合集等，每专题 20–100 套）。

### 2.10 爱设计 AiPPT / 稿定 / 美图 / Pixso / 闪击 / 一秒 / boardmix
- 爱设计 AiPPT：插件形态，5 大素材库（模板/单页/图标/图片/插图），卖点「一键替换并**自适应主题风格**，商用无忧」（360 宝库页，2026）。
- 闪击 PPT：内容驱动路线，文本一键成稿+自动排版，被称为「国内黑马」（2026 横评，第三方来源可信度中）。
- 美图 AI PPT（LivePPT）、稿定 AI PPT、Pixso AI、一秒 PPT：存在产品/条目，功能细节与定价本次未核实。
- boardmix 博思：白板+演示+AI 更新（boardmix.cn AI 功能文章，2026）。

### 2.11 通义千问 Qwen Slides / 豆包
- Qwen 工作台有官方 Slides 工作区文档（qwenwork.cn/docs/workspaces/slides，2026）；页面 JS 渲染，细节未取全。
- 豆包：对话生成 + 与 ima 知识库配合的社区主流玩法（见 2.6）。

### 2.12 DeepSeek + PPT 工具链（开源生态，对本项目最相关）
- 腾讯云社区深度文（2708635，2026-07-13，全文已抓取）给出四条技术路线对比：
  - (a) 代码库直写 OOXML（python-pptx 等）：中文字体可控、离线、原生可编辑、可维护好——**性价比首选**；
  - (b) HTML 渲染转 PPTX（Marp/Slidev/PptxGenJS）：每页实为背景图，不可编辑、动画丢失、中文字体易错位——陷阱；
  - (c) 母版 .potx 占位符填充：改模板即可、品牌统一、可维护性最好；
  - (d) AI 手写 SVG→DrawingML（ppt-master）：设计感最高但 token 贵、稳定性吃模型。
- ppt-master（hugohe3，MIT，约 3.7 万 stars）：源文档→Markdown→Strategist 出设计规格→Executor 逐页手写 SVG→SVG 质检→svg_to_pptx（path→custGeom、roundRect、gradFill 等映射），导出真可编辑形状；内置 20 版式模板、52 可视化模板、6700+ 矢量图标；SVG 质检是一道独立工序。
- guizang（op7418，约 2 万 stars）：单文件 HTML 翻页 PPT，10/22 版式 + 锁定主题色/锚点色，README：「不允许自定义 hex 值，保护美学比给自由更重要」——设计系统的「受限自由」哲学。
- Anthropic 官方 pptx skill 的编辑/模板路径：markitdown 抽取→unpack OOXML→生成缩略图→inventory 抽文本清单 JSON→replacements.json 回填→pack——与本插件「解析模板→契约→回填」同构。
- 该文核心结论：**「模板好不好用」和「好不好看」是两回事**；假模板（自由文本框/截图图表/手工覆盖格式）是自动化失败首因；实操上要先判定模板性质——「版式库型」（几十页成品内容页→克隆页换字）vs「品牌规范型」（封面封底+规范→按规范自绘内容页），用错策略代价惨重。
- 基准数据（同文引）：PPT-Eval 120 任务强模型成功率仅 45%、平均部分得分 57%；PPTArena 显示结构敏感/跨页/母版样式/动画类编辑远未达企业级。——别赌端到端全自动，「把确定性的活儿从模型手里抢回来」。
- 相关专利：CN120975060A「智能生成 PPT 的方法与装置」：为每个元素生成唯一 ID（main-title-1、sub-title-1）+ 版式规则定义每页类型的元素排列与位置约束——结构化中间表示的产业佐证。

### 2.13 用户痛点（跨产品）
- 「AI 味」三大特征（smzdm 高互动帖，2026）：模板味（二十页同一结构连排）、字（自动缩字到 10 号塞字墙）、没有重心（伪结论标题、无视觉焦点）；「AI 做的永远像模板——它就是在套模板」。另一篇：「模板味：标题副标题加圆角框…内容可以改，风格改不动，这才是返工根源」。
- 结构性问题清单（dislop 开源指南）：字墙、自动缩字、伪结论标题、每页雷同「标题+四行要点」是 AI 交付最高频的 7 类问题。
- 模板量大的代价：稻壳「30 万+」模板质量参差（第三方会员评测帖）。8 工具横评共识：设计保守（讯飞）、编辑灵活性受限、免费额度卡点。
- 内网/政企诉求：数据不出域，云端产品全不可用（腾讯云文）——本地引擎是差异化。

### 2.14 中文排版特殊处理
- 中文痛点集中在：字体嵌入/替换（HTML 路线依赖 CDN 字体，导出后字体缺失）、标点挤压（避头尾会把行首行尾标点挤成半角，连续标点压缩 ~50%，位置随压缩变化——hellofont 字体文章，2026）、中文换行/字墙。本插件渲染回读（PNG 复核）恰是覆盖这些的机制。
（其余：竖排支持在主流 AI PPT 产品中未见明确宣传——未核实。）

---

## 3. 模板体系升级可借鉴清单（可落地）

1. **内置「设计方向」升级为三层模板架构**（WPS/iSlide/ppt-master 通用做法）：底层=主题变量（色板/字体族/间距 token，改一处全局生效——Kimi 在线编辑器已验证该体验）；中层=版式库（每方向 20–50 个成品内容页版式，覆盖 title/section/content-1/2/3col/quote/chart/table/timeline/compare 等页面类型，ppt-master 有 20 版式+52 图表模板可对标）；上层=场景套装（政企/学术/路演/电商整案，含封面封底目录过渡，对标讯飞的行业筛选维度）。
2. **模板分类维度对齐讯飞智文**：行业 × 风格 × 颜色三轴筛选 + 场景专题（年中总结、营销复盘、答辩……iSlide 每专题 20–100 套）。16 个方向可加「颜色变体 × 行业变体」低成本扩容到 100+ 可选外观。
3. **明确「版式库型 vs 品牌规范型」双策略**（腾讯云文最重要结论）：上传模板解析时（ppts_contract）自动判定——占位符齐全走「克隆+槽位填充」，只有封面封底+规范走「母版复用+自绘内容页」，在契约里输出 strategy 字段，避免用错策略导致溢出/难看。
4. **给每个文本 shape 打唯一稳定 ID**（CN120975060A 专利做法：main-title-1 等）：现插件 sp:<role> 标签已具备，可再加层级序号与页内位置语义，支撑增量重生成与「只改这一页/这一块」。
5. **商用授权与品牌套件**：WPS 365 的「官方授权可商用模板 + 企业上传自有品牌模板统一视觉」是 B 端刚需；本插件可把用户模板的 constraints 硬验收（已在做）扩展为「品牌套件」：logo 位、品牌色 token、字体白名单持久化。
6. **受限自由保护美学**（guizang 哲学）：设计方向锁定主题色与字体，不开放任意 hex——把「自由度」收进预设变量，用户改的只是变量而非散落样式，天然保证一致性且支持一键换主题。
7. **案例库=模板+内容逻辑**（iSlide 特色）：每个内置方向附「叙事大纲模板」（何时用 quote 页/对比页/数据页），生成器按叙事结构挑版式而非随机。

## 4. 自动化完备性/准确性可借鉴清单

1. **流水线收敛共识**（业界已收敛为：资料理解→提纲叙事规划→版式选择→内容填充→原生渲染→排版质检校对）：本插件 G0–G5 与之同构，方向正确；差距在最后一环「排版质检」应做成确定性程序检查（溢出/重叠/占位符残留/字号下限）+ 渲染回读，而非仅靠人眼。
2. **别赌全自动**：PPT-Eval 强模型成功率仅 45%——保留「大纲确认」人工闸门（本插件已有），并把「版式选择」也做成可预览可改的确认点（讯飞/WPS 都是先选模板再生成）。
3. **内容预算/字数适配**：反对「自动缩字到 10 号塞 350 字」（头号差评来源）。做法：每个槽位带字数预算（按版式/字号反推容量），LLM 填充时给定 max chars，超预算让模型改写精炼而非缩字号——这是「去 AI 味」清单第一项的工程解。
4. **SVG/渲染质检作为独立工序**（ppt-master 有 SVG 质检步骤）：本插件渲染回读 PNG 已具备，可加自动判定（文本框 bbox vs 内容估算溢出、元素重叠检测、占位符残留检测），产出机器报告驱动返工循环（对应 PPTArena 暴露的布局敏感失败）。
5. **生成后整体换模板**（讯飞智文「模板切换」）：内容层与样式层彻底解耦后，成品 PPT 可一键换设计方向重新渲染——本插件契约+sp 标签已支持，应产品化为「换皮不换内容」命令。
6. **产出协议化**（Kimi 官方 Agent：文件写约定目录+相对路径回执）：本插件 ppts_task/ppts_job artifact 登记已对齐；再加「产物指纹/校验」防旧版误交付。
7. **实时预览+即时导出后 Agent 继续工作**（MiniMax changelog）：生成过程流式可见降低等待焦虑；导出与继续编辑并行不互斥。
8. **图表必须原生可编辑**（Kimi 官方、腾讯云文都列为红线）：拒绝截图图表；python-pptx insert_chart 生成数据可改的原生图表。
9. **「一键美化旧 PPT」**（百度 GenFlow）：把已有 PPT/草稿作为输入做保留内容的增强，是低成本高频功能，适合本插件参考图重建线旁加一条「美化线」。
10. **AI 演练/演讲稿**（讯飞）：生成 PPT 后自动产出演讲备注/演练，属于同链路低边际成本增值。
11. **eval 指标**：借鉴 PPT-Eval 的「成功率+部分得分」双层打分，为插件建小型回归集（20 个代表性 Brief→渲染 PNG→机器指标：溢出页数/字号违规/模板一致性/下载率代理指标），每次改 prompt/引擎跑一遍。
12. **反「模板味」检查项**：把 smzdm/dislop 总结的 AI 味特征做成机检规则——连续 N 页同构版式、每页雷同四行要点、伪结论标题（形容词堆砌无事实）、字墙——超阈值触发换版式或合并页建议。

## 5. 来源清单

1. Kimi PPT 用户指南（kimi.com/academy/slides-intro，2026-12-15 更新）
2. Kimi 官方 PPT Agent 设计文档 https://platform.kimi.com/docs/hosted-agents/official-ppt-agent （2026-12-04）
3. Kimi 会员体系 https://www.kimi.com/help/membership/membership-overview
4. 讯飞智文用户手册 https://zhiwen.xfyun.cn/docs/
5. 科大讯飞办公智能体矩阵发布（头条转载） https://www.toutiao.com/article/7457738587758281250/
6. 讯飞智文百科 https://baike.baidu.com/item/讯飞智文/64185809
7. WPS 社区实测双模式 https://bbs.wps.cn/topic/103102 ；入口改版答疑 https://bbs.wps.cn/topic/89913 ；WPS搭子模板口径 https://bbs.wps.cn/topic/73911
8. 8 款 AI PPT 横评（WPS 社区） https://bbs.wps.cn/topic/92096
9. WPS 365 AIPPT 官方功能页 http://365.wps.cn/content/a70574c8df2b4fcd8f37b79749bc3923.html
10. 稻壳会员第三方说明 https://www.wpschina.net/details/wps-wps-d1163.html
11. InfoQ：百度文库 GenFlow 4.0 https://www.infoq.cn/article/8JaJx5NTIVbwKZihBaDc
12. 百度网盘开放平台智能 PPT 接口 https://pan.baidu.com/union/doc/ai创作能力/智能ppt/智能ppt接口说明/
13. 智谱 AutoGLM 2.0（ncsti） https://www.ncsti.gov.cn/kjdt/kjrd/rgzn_kjrd/202508/t20250821_216741.html ；科技日报 https://www.stdaily.com/web/gdxw/2025-08/20/content_388086.html
14. 腾讯文档 MCP API 参考（第三方） https://github.com/LeoYeAI/agent-master-skills/.../api_references.md
15. MiniMax Agent experts https://agent.minimaxi.com/experts ；changelog https://code.minimax.cn/docs/changelog.md
16. MindShow App Store https://apps.apple.com/us/app/id6670523729
17. iSlide 官网 https://www.islide.cc/landing2 ；专题页 https://www.islide.cc/ppt/topics ；百科 https://baike.baidu.com/item/iSlide/24198433
18. 爱设计 AiPPT https://baoku.360.cn/qbfl/600002963.html
19. Qwen Slides 文档 https://qwenwork.cn/docs/workspaces/slides
20. 腾讯云社区：内网自建基于模板的 PPT Skill（全文抓取，2026-07-13） https://cloud.tencent.com.cn/developer/article/2708635
21. ppt-master 技术设计 https://github.com/hugohe3/ppt-master
22. dislop 去 AI 味指南 https://github.com/dislop-ai/dislop/blob/main/site/zh/guides/deslop-pptx-docx/index.md
23. 专利 CN120975060A https://eureka.patsnap.com/patent/CN120975060A
24. smzdm：去 AI 味指令救不了你的 PPT https://post.smzdm.com/p/a3mrlw6k/ ；述职稿三步 https://post.smzdm.com/p/am9v6q6d/
25. hellofont 标点挤压 https://www.hellofont.cn/article/punctuation-position-in-fonts-2026
26. 2026 AI PPT 横评（第三方，可信度中） https://www.aiexpress.news/wiki/ai-office-tools-2026
27. ezone 四工具实测（Gamma/Kimi/通义/清言，2025-12） https://dev.e-zone.com.hk/article/20059005/
28. Kimi+DeepSeek 工具链玩法 https://cloud.tencent.cn/developer/article/2673345
29. Kimi PPT Vision Agent（爱设计系? 按上下文为第三方产品线，归属未核实） http://mp.weixin.qq.com/s?__biz=MzkzNjcyNzY0Mw==&mid=2247488277

（标注「未核实」处：闪击/一秒/稿定/美图/Pixso 定价与功能细节、竖排支持、讯飞智文具体会员价。）