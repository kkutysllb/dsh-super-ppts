# 模板体系与设计系统横向专项调研

调研时间：2026-12-26。方法：多组中英文 web_search + 关键官网/文档 web_fetch 核实；所有事实尽量附来源 URL；未核实项明确标注「未核实」。

## 1. 产品概览表

| 名称 | 定位 | 目标用户 | 价格 | 平台 | 热度信号 | 来源与日期 |
|---|---|---|---|---|---|---|
| Slidesgo | 免费+订阅模板库（Google Slides/PPT/Canva），附 AI 生成 | 教师/学生/轻商务 | 免费 3 套/月（带署名）；Premium $4.00/月（年付，欧洲 €2.50/月），150 次/月下载上限，官方口径 30,000+ 模板 | Web，导出 PPTX/Google Slides | Freepik 旗下 | slidesgo.com/pricing，2026-12 抓取 |
| SlidesCarnival | 免费高质量小而精模板站（免注册、无下载限制） | 商务/创意者 | 免费 | Web | 数量约 50 套量级 | Cheers 2026-06 盘点；github.com/luo173176/ppt-template-collection（2026-11） |
| Canva | 全能设计平台 | 大众/企业/教育 | 免费版可用大部分模板；Pro 价格未逐项核实 | Web/App | 演示品类页自标 20,000 templates；可画中国版 1000+ 原创 | canva.com/templates；canva.cn/ideas/ppt-ideas |
| Envato Elements | 订阅制海量创意资产 | 设计从业者 | Elements 订阅约 $16.5/月起（未逐项核实） | Web | 官方口径 21M+ 资产、170,000 演示模板 | platform.softwareone.com/product/envato-elements/PCP-7282-8351 |
| iSlide | PPT 插件，模板+图示库+设计工具 | 中国职场用户 | 免费+会员（未核实） | Office 插件 | 50万+ 模板/素材、9 大资源库、52 个功能 | islide.cc/enterprise/promotion；中国网 2025-07 |
| 稻壳儿（WPS） | WPS 模板/素材订阅 | WPS 用户 | 稻壳会员独立于 WPS 会员；官方 30万+ 模板 | WPS 全端 | 官方社区口径 | bbs.wps.cn/topic/73911（2025-11）；第三方评测 2026-08 |
| Beautiful.ai | AI 演示，核心 Smart Slides 版式引擎 + Brand Kit | 团队/企业 | Pro 约 $12-15/月（未逐项核实） | Web | 60+ Smart Slide 版式（官方博客） | beautiful.ai 博客 2024-08 / 2026-03 |
| Gamma | 卡片式（非固定 16:9）AI 演示 | 个人/初创 | 免费额度+Pro（未核实） | Web/App | 多家第三方评测 | JDN 2026-06；moon-ia 2026-11 |
| Plus AI | Google Slides/PPT 内 AI 生成插件，支持自定义模板 | 企业（Team plan 起） | Team plan 起用 Custom Templates（beta） | Google Slides/PPT/MCP | 2026-10 发布 MCP | guide.plusai.com（更新至 2026-01）；plusai.com/blog（2026-10） |
| Pitch | 协作演示 + Slide Styles 品牌样式层 | 团队 | 免费+Pro（未核实） | Web/App | 第三方设计拆解 2026-10 | help.pitch.com（2026-04） |

## 2. 逐产品深挖

### 2.1 Slidesgo（Freepik 旗下）
- 工作流：浏览/搜索 → 分类/风格/颜色/格式过滤 → 在线预览 → 复制到 Google Slides 或下载 PPTX；Premium 可用 AI 生成（150 次/月上限）。
- 模板体系：官方 30,000+ 模板、+15,000 Premium。分类维度：主题（行业/职业域）+ 图形风格（手绘/极简/报纸风等）+ 颜色 + 格式（PPT/Google Slides/Canva）+ 学段（Slidesclass）。第三方确认过滤项：按颜色、图形风格、演示格式、类别（Clubic 2026-08）。首页有个性化推荐（基于历史下载）+ 最新 + 最热（Slidesgo School 文档）。
- 检索：文字搜索+多维筛选+推荐流；未见以图搜图（未核实）。
- 亮点：教育垂类 Slidesclass（教师验证、6 语言）；每套模板页数多、含图表/信息图组件页。
- 短板：模板是静态多页集，非版式槽位系统；AI 与模板库结合浅。

### 2.2 Canva
- 演示品类自标 20,000 templates；检索为分类→搜索→风格/颜色/主题筛选。
- Brand Kit：上传 Logo/字体/调色板；多套 Kit 按团队/客户切换；色板可带 hex 标签（如 Primary background/Accent）；可设默认标题/副标题/正文字体；Brand Controls 可限制团队只能用品牌资产（canva.com/help/brand-kit；canva.cn 帮助）。上传字体仅 Pro+ 套餐。
- 启示：Brand Kit = 主题变量层 + 强制约束（治理）层。

### 2.3 Envato Elements
- 21M+ 总资产、170,000 演示模板；按用途/风格/兼容格式多级分类；量级最大但质量分层明显；订阅期商用授权（停订停用）。

### 2.4 iSlide / 稻壳儿（中国）
- iSlide：50万+ 模板/素材、9 大资源库、52 个设计辅助功能、图示表格自适应、视觉中国正版图库、AI 生成大纲（官方企业页；中国网 2025-07）。其「图示库组件+一键统一样式」值得借鉴。
- 稻壳儿：官方 30万+；第三方评测指出质量严重分层：精品区尚可，尾部用户上传模板「格式混乱、字体缺失、图片像素低」，部分精品模板二次付费（第三方评测 2026-08）。教训：模板量不等于质量，缺统一质量门与字体规范是通病。

### 2.5 Beautiful.ai
- Smart Slides：60+ 版式，内容放入后文本框与视觉元素自动缩放、自动对齐，设计规则内建、无事后排版清理（官方博客 2024-08）。
- Create with AI Workflow（2026-03）：先出低保真逐页大纲（可聊天改标题/拆并页/调语气），锁定叙事后再套设计；每页可预览多个 Smart Slide 布局选项、一键换版式、结构对比。
- Brand Kit 治理：色板分前景与背景（Light/Dark/Accent 三档），官方明示 Design AI 依据背景明暗选对比文字/形状颜色，Accent 偏离明暗域会导致 AI 出错（support 文档 2026-09）；团队 Shared Theme 可强制 workspace 使用、修改后同步更新既有演示（moda 对比 2026-05）。

### 2.6 Gamma
- 自适应卡片模型：内容是可伸缩卡片而非固定画布，加内容卡片变长、删图片变短，移动端天然可读（JDN 2026-06；moon-ia 2026-11）。
- 流程：prompt/PDF/会议笔记 → 拆卡 → 自动选版式/配图/图标 → 30-60 秒出稿 → 编辑闭环；导出 PPTX/PDF/PNG。
- 已知短板：PPTX 导出文本与图错位，需 15-45 分钟修整（moon-ia）。教训：卡片模型到固定画布的不可逆映射是导出失真根源——版式系统应一开始就按固定坐标/槽位设计。

### 2.7 Plus AI（与我们的模板契约最接近的对标）
- Custom Templates（beta，Google Slides，Team plan）：导入企业模板 → 转 AI 可用格式 → 生成/插页/混排都遵守模板。官方模板准备清单：把页脚/Logo/免责声明等静态重复元素移入母版（theme builder），否则 AI 会改写它们；AI 不重设计、不新增版式——只用模板现成的页，缺哪类版式就生成不了哪类页；可附 brand guidelines 增强。（guide.plusai.com/ai-for-presentations/custom-templates-beta）
- Plus AI MCP（2026-10）：Agent 可上传自家 PPT 模板、按「贴合模板程度」指示在模板内建 deck、重设计旧 deck、下载真 .pptx（plusai.com/blog 2026-10）。
- 启示：与我们「上传 .pptx → levelRules 排版契约 → sp:<role> 标签」路线同构；「模板必须覆盖全部版式类型、静态元素进母版」两条是最实用验收经验。

### 2.8 Pitch（Slide Styles）
- Slide Styles = 颜色+字体+文本/表格/图表/形状默认样式层，作为所有块的默认，保证一致性；模板是可长期维护的活模板，样式随改随全局生效（help.pitch.com 2026-04）。启示：样式层与内容层分离。
## 3. 主题变量的工程化

### 3.1 PowerPoint theme XML（OOXML）
- 主题在 ppt/theme/themeN.xml，由母版引用；themeElements 三件套：clrScheme（12 个命名颜色槽：dk1/lt1/dk2/lt2/accent1-6/hlink/folHlink）、fontScheme（major/minor 字体对，东亚语言需补 a:ea、复杂文字 a:cs 槽，最多三对）、fmtScheme（填充/线条/效果，每类 subtle/moderate/intense 各恰好 3 项）。来源：Microsoft OOXML 主题文档（learn.microsoft.com，office-2007/cc964302）；ooxmlsdk Clean-Room Spec 第 20.1.4-20.1.6 节（github.com/kaisery/ooxmlsdk，2026-12）。
- 每页/每版式可用 p:clrMapOvr 覆盖颜色映射。启示：16 个设计方向应至少映射到这 12+3+3 槽位，使主题真正驱动全部版式。

### 3.2 Design Tokens / Figma Variables
- W3C DTCG 规范 2025.10（2025-10-28 首个稳定版）：token 必填 $value/$type，类型含 color/dimension/fontFamily/fontWeight；Figma、Penpot、Sketch、Tokens Studio、Style Dictionary 已支持（w3.org/community/design-tokens）。
- Figma 变量：Color/Number/String/Boolean，集合多 mode（亮暗/端型）；2025-11 推出 Enterprise 级 Extended Variable Collections（主题继承+覆写）（help.figma.com 变量文档；developers 插件更新 121，2025-11）。
- 启示：把 16 个方向升级为两层 token：基础层（色板/字号阶梯/间距/圆角）+ 语义层（bg/ink/accent/chart-1..6），方向=语义层覆写（近似 Figma mode）；中间表示直接采 DTCG JSON。

### 3.3 颜色与字体系统
- 颜色：60-30-10 + 语义槽 + 图表色板独立于装饰色：类别数据用定性色板（Tableau 10、ColorBrewer Set1/Set2，色相差异大、明度接近），顺序数据用顺序色板；「类别误用渐变」是头号错误（E数通色板指南 2026-08；colorbrewer2.org）。
- 图表风格规范范例：FT（三文鱼粉 #FFF1E5 背景、#0F5499 蓝、4px 顶部蓝线、衬线标题+无衬线正文、tabular 数字）与 Economist（单色基底+单强调色、严格网格、图表标题带观点）。来源：FT Visual Vocabulary（ft-interactive.github.io/visual-vocabulary）；第三方风格拆解（github.com/alchaincyf/huashu-skills report-style-gallery，2026-02）。
- 中文字体可商用清单（2026 核实，商用前以官方最新条款为准）：思源黑体/宋体 SIL OFL 1.1（可修改可分发）；MiSans 有分歧——2026-05 整理称 SIL OFL 1.1（github.com/Markjinli/free-commercial-fonts），2026-07 工程摘要称小米字体知识产权许可协议（须声明、不得修改或单独再分发）（github.com/PixelCafe/FontsCollection）——以小米官网现行协议为准，未最终核实；阿里巴巴普惠体 3.0 厂商免费商用授权（建议复核）；OPPO Sans 4.0 / HarmonyOS Sans SC 厂商许可：未修改副本可嵌入软件、须声明、不可单独分发（PixelCafe 摘要）。
- 启示：内置模板字体策略 = 开源层（思源家族；MiSans 待核）+ 用户字体层（Brand 套件上传）+ 授权声明随模板分发。

## 4. 版式系统与内容预算
- PowerPoint 槽位机制：母版+Slide Layout 的 placeholder + 语义标签是业界一致机制；Plus AI 教训：静态重复元素必须进母版、模板需覆盖全部内容类型版式。
- 12 栏网格：通行做法——12 或 24 栏、统一间距（图宽 3-5%）、统一边距，图文页与文字页共用版心（2dogppt 图文模板指南 2026-11；第三方 Prezi 讲义用 12 栏+48px 边距口径）。图文页应对图片数量不确定：网格化（占格）/主次化（一主多副）/流式化（等高行流）三策略。
- 智能版式思路（Beautiful.ai）：版式不是固定框而是约束+自适应规则，放入内容后自动缩放重排对齐；每页给多个候选布局对比切换（官方博客 2024-08、2026-03）。Gamma 完全放弃固定画布（代价是导出失真）。
- 学术证据：arXiv 2502.15412（Textual-to-Visual Iterative Self-Verification for Slide Generation，2025）指出自适应版式生成典型失败是文本溢出、错位、间距不一致；解法是把文本版式转为带唯一 ID 色框标注的视觉图，交 LLM Reviewer+Refiner 迭代自检——与我们的 PNG 渲染复核同构，可升级为「渲染图叠加 shape ID 标注框」让质检 LLM 精确引用元素。
- 信息密度/分页：中国专利 CN120493894A（2025-07）用「页面信息密度=字数/屏占面积」触发自动拆/并页，以强化学习优化分页奖励（密度均衡/逻辑连贯/视觉舒适）（patents.google.com/patent/CN120493894A）。启示：内容预算可用「字数÷槽位面积」量化，做确定性检查。
- 每页内容预算参考（业界常规综合，数值未逐一核实）：标题 ≤6-10 字；每页要点 ≤5-6 条；单条 ≤15-20 字（中文）；正文可读下限约 18pt、图注 ≥12pt。各工具均未公开数值规范（未核实），建议以自有渲染质检实测标定。

## 5. 组件库与素材许可
| 类别 | 资源 | 许可（核实日期） | 来源 |
|---|---|---|---|
| 图标 | Lucide | MIT | github.com/saas-js/saas-ui icon-sets 文档（2026-08/11 两版） |
| 图标 | Tabler Icons（4,000+，24px 网格） | MIT | 同上 |
| 图标 | Font Awesome（免费层） | CC BY 4.0（需署名） | 同上 |
| 图标 | Iconify 生态 | 聚合 150+ 套 / 200,000+ 图标，许可随原集 | 同上 |
| 插画 | unDraw | 开源可改色、无需署名、可商用 | feed.muz.li 盘点（2026-02） |
| 插画 | Humaaans（Pablo Stanley） | CC0（另一来源称 free for personal & commercial） | prompt-to-asset 研究（2026-04）；muz.li |
| 插画 | Storyset（Freepik） | 免费需署名；去署名需 Premium | muz.li |
| 图片 | Unsplash API | 可商用；API 条款要求展示 photographer+Unsplash 署名（严于网站许可）；Demo 50 req/h，Production 5,000 req/h 需审核 | prompt-to-asset asset-19 调研（2026-04） |
| 图片 | Pexels API | 可商用、无强制署名；API 需显眼 Pexels 链接；不得卖原图/暗示背书 | 同上 |
| 色板 | ColorBrewer 2.0 / Tableau 10 | 免费使用（学术引用惯例） | colorbrewer2.org |

启示：为 pptx-engine 建许可台账——每个图标/插画/图片写 provenance（provider/creator/source_url/license）；unDraw+Tabler/Lucide 组合可零成本商用且无署名负担。

## 6. 模板质量标准与品牌一致性校验
- 业界无统一公开的「模板质量分」数值规范（未核实）；可推断的通行隐性标准：对比度（WCAG 式）、字号梯度（≥3 级）、留白率、层级数、单页信息密度。Beautiful.ai 可落地线索：背景色必须贴近真实明暗域，引擎据此自动选对比色——背景色不是自由值，而是带明度约束的语义槽（Brand Kit 文档 2026-09）。
- 品牌一致性校验机制：1) Canva Brand Kit + Brand Controls 锁定团队只能用品牌资产；2) Beautiful.ai Shared Theme 强制 + 主题变更回写既有演示；3) Plus AI 模板导入即冻结（不重设计、不新增版式）+ brand guidelines 附文；4) Pitch Style 层作为块级默认，改样式全局生效。
- 对应我们的模板一致性门：可补「主题变更后旧 deck 重刷」与「模板缺版式类型 → 生成前告警」。

## 7. 设计趋势 2025-2026 与 pptx 可实现性
| 趋势 | 佐证 | pptx 可实现性 |
|---|---|---|
| 大字号编辑风（几何无衬线主导） | Prezi 2026 趋势页（2026-07） | 高：纯字号/字重/排布 |
| Bento Grid 模块化卡片 | Prezi 2026-06/07 两页 | 高：圆角矩形+网格占位，注意留白与内边距一致 |
| 渐变玻璃 Glassmorphism | 同上 | 中：pptx 无原生模糊；半透明/渐变填充+浅描边近似，blur 需预渲染 PNG |
| 噪点/纹理 | 2025-2026 多来源提及（未逐条核实榜单） | 中：低透明度纹理 PNG 贴底，控体积 |
| 暗色主题、无障碍/神经包容性优先 | Prezi 趋势页 | 高：暗色=另一组语义 token（Figma mode 思路） |
| 数据叙事简化、移动优先 | Prezi 页；Gamma 卡片模型 | 中：固定画布只能收紧每页信息预算 |
| 手绘/复古编辑风 | Slidesgo 风格筛选长期热门（Clubic 2026-08） | 高：字体+描边图形 |

## 8. 对「内置模板体系升级」的可借鉴清单
1. 把 16 个设计方向升级为三层 token：基础层（色板/字号阶梯 12-16-24-32-48-64/间距 4-8-12-24-48/圆角）→ 语义层（bg.light/dark/accent、ink.primary/secondary、chart.1-6、danger/success）→ 方向层（16 组语义覆写）。中间表示用 W3C DTCG JSON（2025.10 稳定版），获得与 Figma/Style Dictionary 生态互换能力。（依据 3.2）
2. 方向必须写穿到 OOXML theme 槽位：clrScheme 12 槽 + fontScheme major/minor（含东亚 ea/cs 槽）+ fmtScheme 3x3，主题真正驱动全部版式。（依据 3.1）
3. 模板版式覆盖度检查：学 Plus AI——模板必须覆盖标题页/目录/章节页/要点页 1-2-3 栏/图文 0-1-2-4 图/图表页/时间线/对比页/引用页/结尾页全集，缺类型在生成前告警。（依据 2.7）
4. 静态重复元素（页脚/Logo/页码）强制进母版并从 AI 可写文本中排除，防改写。（依据 2.7）
5. 背景色带明度约束：bg 只接受接近黑/白的语义槽 + accent 另设，引擎据背景明度自动选对比色——直接抄 Beautiful.ai 设计 AI 规则。（依据 2.5）
6. 图表配色与装饰配色分离：每方向内建定性图表色板（Tableau 10 / ColorBrewer Set2 级、色盲友好），类别数据禁渐变。（依据 3.3）
7. 图文页三策略版式族：网格化（12/24 栏+统一间距）、主次化、流式化各出 1-2 版式，解决「图片数量不确定版面不塌」。（依据 4）
8. 组件库零负担商用组合：图标 Tabler/Lucide（MIT）+ 插画 unDraw（可改色）+ 图片 Pexels/Unsplash API（记 provenance）+ 字体思源家族（OFL）；每方向限定一套插画风格避免混搭崩坏。（依据 5）
9. 参考 FT/Economist 建 1-2 个数据叙事方向：三文鱼底/单强调色/衬线标题+tabular 数字/顶部色条，图表标题写成观点句。（依据 3.3）
10. 检索式模板组织（内置模板 >100 套时）：行业 x 风格 x 颜色 x 页数四维标签 + 基于使用历史的推荐排序——Slidesgo 四维过滤可低成本复制。（依据 2.1）

## 9. 对「自动化完备性/准确性」的可借鉴清单
1. 先大纲后设计的两阶段锁定（Beautiful.ai 2026-03）：低保真逐页大纲层支持聊天式拆页/并页/调语气，锁定后再套版式；我们现有 outline 闸门与此一致，可强化为大纲层聊天编辑。（依据 2.5）
2. 渲染回读 + 元素 ID 标注复核：把 PPTX→PNG 复核升级为「渲染图叠加每个 shape 的唯一 ID 色框」，质检 LLM 可精确引用「ID-7 文本溢出」并定向修复——arXiv 2502.15412 验证该模态转换显著提升修复准确率。（依据 4）
3. 确定性信息密度预算：每页「字数/槽位面积」密度检查，超阈值触发拆页或缩要点——专利 CN120493894A 的量化口径可借用。（依据 4）
4. 内容预算硬约束进版式契约：levelRules 每个 role 附 maxChars/maxLines/fontSizeFloor，填充时按预算截断/缩写/降字号梯度，而非事后修。（依据 4）
5. 多候选版式 + 一键切换：每页生成 2-3 个布局候选并排对比（Beautiful.ai），比单版式返工循环体验与准确率都好。（依据 2.5）
6. 内容类型→版式的确定性映射表：学 Plus AI「不重设计、不新增版式」纪律——查表定版式，映射失败即 needs-input，杜绝自由发挥翻车。（依据 2.7）
7. 主题治理回写：模板/主题更新后提供旧 deck 一键重刷（Beautiful.ai Shared Theme），保证存量交付不漂移。（依据 6）
8. 导出保真在架构期决定：Gamma 教训——先自适应卡片再转 pptx 必然错位 15-45 分钟；坚持「pptx 为源、渲染为证」的原生固定坐标路线。（依据 2.6）
9. eval 指标（综合可测）：文本溢出率（渲染后 bbox 检测）、最小字号违规率、对比度合格率、模板一致性（色/字体值 vs 契约）、每页信息密度分布、人工渲染验收通过率趋势。
10. 生成画像反哺默认值：Slidesgo 个性化推荐与我们的 ppts_templates history 同理——常用形态/风格/模板作默认提案，用户当下指定优先。（依据 2.1）

## 10. 来源清单
1. Slidesgo 定价：https://slidesgo.com/pricing （2026-12）
2. Slidesgo 分类/推荐：https://slidesgo.com/pt/slidesgo-school/dicas-de-apresentacao/como-encontrar-o-melhor-modelo-de-apresentacao-de-slides-para-seu-projeto
3. Slidesgo 过滤（第三方）：https://www.clubic.com/telecharger-fiche623839-slidesgo-template.html （2026-08）
4. Canva 模板：https://www.canva.com/templates/ ；中国版：https://www.canva.cn/ideas/ppt-ideas/
5. Canva Brand Kit：https://www.canva.com/help/brand-kit/ ；https://www.canva.cn/help/color-palettes-cn/
6. Envato Elements：https://platform.softwareone.com/product/envato-elements/PCP-7282-8351
7. iSlide：https://www.islide.cc/enterprise/promotion ；http://v.china.com.cn/2025-07/09/content_117969115.html
8. 稻壳/WPS：https://bbs.wps.cn/topic/73911 （2025-11）；https://www.wpschina.net/details/wps-wps-d1163.html （2026-08）
9. SlidesCarnival：https://www.cheers.com.tw/index.php/article/article.action?id=5100855&page=2 （2026-06）；https://github.com/luo173176/ppt-template-collection （2026-11）
10. Beautiful.ai Smart Slides：https://www.beautiful.ai/blog/what-the-heck-are-smart-slides （2024-08）
11. Beautiful.ai Create with AI Workflow：https://www.beautiful.ai/blog/introducing-the-create-with-ai-workflow （2026-03）
12. Beautiful.ai Brand Kit 背景：https://support.beautiful.ai/hc/en-us/articles/48292420108429-Brand-Kit-Editor-Backgrounds （2026-09）
13. Beautiful.ai vs Gamma：https://share.moda.app/blog/beautiful-ai-vs-gamma （2026-05）
14. Gamma 评测：https://www.journaldunet.com/intelligence-artificielle/1550807-on-a-teste-gamma-l-ia-qui-ringardise-powerpoint/ （2026-06）；https://www.moon-ia.fr/blog/gamma-presentations-ia （2026-11）
15. Plus AI Custom Templates：https://guide.plusai.com/ai-for-presentations/custom-templates-beta （至 2026-01）
16. Plus AI MCP：https://plusai.com/blog/announcing-the-new-plus-ai-mcp （2026-10）
17. Pitch Slide Styles：https://help.pitch.com/en/articles/4059534-create-your-own-slide-style （2026-04）
18. OOXML theme：https://learn.microsoft.com/bg-bg/previous-versions/office/developer/office-2007/cc964302(v=office.12) ；https://github.com/kaisery/ooxmlsdk/blob/f15b276c8d6ac55cd288d573de5395aab195a478/docs/specs/pml_themes.md （2026-12）
19. W3C Design Tokens 2025.10：https://www.w3.org/community/design-tokens/ （2025-10-28）
20. Figma 变量：https://help.figma.com/hc/en-us/articles/14506821864087 ；Extended Collections：https://developers.figma-gov.com/docs/plugins/updates/2025/11/20/version-1-update-121/ （2025-11）
21. 字体：https://github.com/Markjinli/free-commercial-fonts （2026-05）；https://github.com/PixelCafe/FontsCollection （2026-07）
22. 图标许可：https://github.com/saas-js/saas-ui （icon-sets 文档）
23. 图库 API：https://github.com/MohamedAbdallah-14/prompt-to-asset/blob/main/docs/research/future/asset-19-stock-photo-apis.md （2026-04）
24. 插画许可：https://feed.muz.li/category/blog/illustration/ （2026-02）；https://raw.githubusercontent.com/MohamedAbdallah-14/prompt-to-asset/refs/heads/main/docs/research/21-oss-deep-dive/20-ui-illustration-generators.md （2026-04）
25. FT Visual Vocabulary：https://ft-interactive.github.io/visual-vocabulary/ ；风格拆解：https://github.com/alchaincyf/huashu-skills/blob/726965078d5f03e4ddd74b5af6518bcc14067323/huashu-data-pro/references/report-style-gallery.md （2026-02）
26. ColorBrewer：https://colorbrewer2.org/ ；色板指南：https://www.eshutong.com/archives/46734.html （2026-08）
27. 图文模板三策略：https://www.2dogppt.com/blog/ppt-image-template-layout-guide （2026-11）
28. 学术自检论文：https://ar5iv.labs.arxiv.org/html/2502.15412 （2025）
29. 分页专利：https://patents.google.com/patent/CN120493894A/zh （2025-07）
30. 2026 趋势（参考性质第三方演示）：https://prezi.com/page/lowt-lbaqn3p/modelos-de-apresenta%C3%A7%C3%A3o （2026-07）；https://prezi.com/page/qy9jq2aqvqmr/les-mod%C3%A8les-de-pr%C3%A9sentation-professionnelle （2026-06）
