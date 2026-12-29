# 03 · HTML 演示技术调研与新形态设计（dsh-super-ppts v2.3.3 升级）

> 角色：research-html（只读调研）｜日期：2026-12-29｜范围：`skills/ppts-html` 全量技能/资产/脚本只读审计 + 全网技术调研
> 约束：本轮未修改仓库任何源码；以下改动建议均以「文件路径 + 字段 + 伪代码」给出，供 lead 整合进升级方案。
> 版本口径：仓库 `package.json` 为 2.3.3；外部库版本与体积为 2026-12-29 通过 Bundlephobia / jsDelivr data API 实测，均为压缩后（min）体积，gzip 另注。

## 目录

0. 结论摘要
1. 现状审计：硬约束 vs 资产实测
2. 技术全景与「单文件离线」取舍
3. 新形态候选（6 个 + 1 储备）
4. 现有 8 形态改进建议
5. 导出与截图质检链
6. 落地优先级与文件清单
7. 风险与未决问题
8. 参考来源

## 0. 结论摘要（TL;DR）

1. **离线红线已被现有资产击穿（最高优先）**：入口 SKILL 明文规定「外部资源仅允许 Google Fonts CDN、不使用外部 CSS/JS 框架」，但 card-theater（6 个资产加载 Tailwind CDN + Font Awesome + Swiper 11）、protocol-viz（8 个资产加载 Tailwind CDN + Font Awesome，其中 2 个加载 Chart.js）、flowchart（GRU/LSTM 加载 Font Awesome）、scholar-notes（两套模板分别从 unpkg 加载 `lucide-static@latest`、从 jsDelivr 加载 remixicon）均不满足。断网即样式崩坏/图标消失/轮播失效。**这些资产必须重写或降级为「非离线合规示例」，否则红线形同虚设。**
2. **不要内联 reveal.js / GSAP / ECharts / three / Lottie**：在「单文件离线 + 不依赖外部框架」下，它们的收益远小于体积与复杂度代价（见 §2 体积表）。应**借机制、不引库**：reveal 的 auto-animate（FLIP）、scroll view、speaker view 用约 100–200 行原生 JS 复刻；滚动驱动优先 CSS `animation-timeline: view()/scroll()` + `IntersectionObserver` 兜底（2026-10-27 起才 Baseline 新近可用，必须渐进增强）；转场用 View Transitions 作增强，不作为唯一路径。
3. **现有形态真正的缺口不是「动效不够炫」，而是**：① 内容硬编码在 HTML 里（全资产 0 个内联 JSON 数据块、0 个 hash 路由），无法批量产出、无法深链到某一页/某一状态；② 无障碍与动效降级几乎为零（全 asset 仅 1 个文件含 `prefers-reduced-motion`，仅 2 个文件含 `aria-`，仅 arch-diagram 有 `role="img"`）；③ 导出链只做「初始状态单页 PDF/PNG」，不支持逐页 PNG、多页 PDF、交互状态截图、自动质检（无外部资源扫描、无溢出/重叠机检、无控制台错误捕获）。
4. **建议新增 6 个形态**（均以「数据 JSON + 纯 CSS/SVG/原生 JS 渲染器」为契约）：
   - **scroll-story**（滚动叙事长页）— 阅读型深度内容，P1
   - **data-dashboard**（数据看板/大屏）— KPI 同屏态势与下钻，P1
   - **interactive-quiz**（课堂互动答题）— 状态机 + 即时反馈 + 计分，P1
   - **mindmap**（知识树/脑图）— 层级知识体系，P2
   - **comparison-matrix**（对比矩阵/选型决策）— 权重可调、结论可复算，P2
   - **timeline**（立体时间轴）— 历史/演进/里程碑的单轴焦点移动，P2
   - 储备：**resume-portfolio**（个人简历/作品集），待真实需求验证后再立形态。
5. **与既有形态的边界要写进路由表，而不是靠模型临场判断**：新形态各自对应现有形态「做不到」的一件事（滚动阅读、同屏多图+筛选、作答状态机、层级折叠、权重评分、时间轴焦点），判定规则见 §3.7。
6. **导出/质检链保持零依赖基线，升级为「导出协议 + 状态化截图 + 机检报告」**：在模板里统一暴露 `window.__ppts`（pages/goto/step/setState/time/settle），导出脚本据此逐页/逐状态工作；质检用「临时副本注入探针 + Chrome `--dump-dom`」在零依赖下就能拿到溢出/重叠/被裁/外链/控制台错误报告；多页 PDF 用注入打印 CSS 或 Playwright 可选增强。详见 §5。

---

## 1. 现状审计：硬约束 vs 资产实测

### 1.1 约束基线（逐字来自技能文档）

| 来源 | 约束 | 落地含义 |
|---|---|---|
| `skills/ppts-html/SKILL.md` 红线 1 | 单文件自包含：CSS/JS 全内联；外部资源仅允许 Google Fonts CDN（离线优雅降级） | 除 fonts.googleapis.com / fonts.gstatic.com 外，任何 `<script src>` / `<link href>` 都是违规 |
| 红线 2 | 图形用 CSS/SVG；图标一律内联扁平 SVG；禁 emoji、禁真实品牌商标 | 图标字体（Font Awesome/Lucide/Remix 字体）与之冲突，应改为内联 SVG |
| 红线 3 | 不使用外部 CSS/JS 框架（arch-diagram 的导出库内联件除外） | Tailwind/Swiper/Chart.js/reveal/GSAP 一律不可外链；内联库需在技能里留例外口径 |
| 红线 4 | 动效有入有出（或定格）；重要信息在静帧截图里依然可理解 | 任何新形态的「终态静帧」必须可读 |
| 红线 5 | 1920×1080 或 16:9 舞台自适应全屏 | 新形态若为阅读型长页需显式声明「非 16:9 舞台」例外 |
| `skills/shared/design-tokens.md` | 字重 ≤3 档、中文禁斜体、正文字号下限 16px、图注 12px、对比度、stagger 60–80ms、单页序列 1.5–2.5s、安全边距 ≥48px、禁止滚动条穿帮 | 目前 token 文档**没有** `prefers-reduced-motion`、focus 可见样式、打印样式条款（建议补，见 §4.0） |

### 1.2 外部依赖实测（grep `skills/ppts-html/**/*.html` 的 `<script src>`/`<link href>`）

| 资产（相对 `skills/ppts-html/forms/`） | 外链依赖 | 违规判定 |
|---|---|---|
| `card-theater/assets/scroll-3d-tilt.html`、`apple-aurora-track.html` | cdn.tailwindcss.com + Font Awesome 6.4.0（cdnjs） | 违反红线 1/3 |
| `card-theater/assets/coverflow-classic.html`、`coverflow-watermark.html`、`coverflow-focus.html`、`ai-vulnerability-showcase.html` | 上述 + Swiper 11（jsdelivr，CSS+JS） | 违反红线 1/3；Swiper 是轮播核心，断网直接失效 |
| `protocol-viz/assets/HTTPS.html`、`ppp_frame.html`、`ethernet-frame.html`、`ipv4_datagram.html`、`ipv4_datagram-3d.html`、`tcp-visualization.html` | cdn.tailwindcss.com + Font Awesome 4.7.0（jsdelivr） | 违反红线 1/3 |
| `protocol-viz/assets/router-routing-table.html`、`switch-mac-table.html` | 上述 + Chart.js 4.4.8（jsdelivr） | 违反红线 1/3 |
| `flowchart/assets/GRU-Introduce.html`、`LSTM-Introduce.html` | Font Awesome 6.4.0（cdnjs） | 违反红线 2（图标字体） |
| `scholar-notes/assets/template.html` | `https://unpkg.com/lucide-static@latest/font/lucide.min.css` | 违反红线 1/2/3；且 `@latest` 未锁版本，供应链与稳定性风险 |
| `scholar-notes/assets/template-journal.html` | `https://cdn.jsdelivr.net/npm/remixicon@3.5.0/fonts/remixicon.css` | 违反红线 1/2/3 |
| `scholar-notes/references/checklist.md` | 明确要求「Lucide CSS 引入正确 / Remix Icon CSS 引入正确」并给出上述 URL | **文档本身与红线冲突**，需同步改检查项为「图标为内联 SVG sprite，无外链图标字体」 |
| `slide-deck`、`video-shots`、`phone-ui`、`arch-diagram`、`flowchart`（MLP/RNN/word2vec）、`card-theater`（除上述外） | 仅 Google Fonts | 合规（离线字体降级需确认 fallback 栈完整） |

补充实测（对 `skills/ppts-html/**/*.html` 全文 grep）：

| 能力 | 命中的文件数 | 结论 |
|---|---|---|
| `prefers-reduced-motion` | 1（`slide-deck/assets/PPT-Generate-1.html`） | 动效降级几乎缺位 |
| `aria-` | 2（`arch-diagram/assets/template.html`、`slide-deck/assets/PPT-Generate-1.html`） | 无障碍覆盖近零 |
| `role="img"` | 1（arch-diagram 模板） | 非装饰 SVG 缺可访问名 |
| `type="application/json"` / `const DATA` 数据块 | 0 | 内容全部硬编码在 HTML 结构里 |
| `location.hash` / `hashchange` | 0 | 无法深链到某一页/某一步（也阻碍状态化截图） |
| `@media print` | 2（arch-diagram 模板、slide-deck PPT-Generate-1） | 多页 PDF 无基础设施 |
| `touchstart|pointerdown` | 13 个文件（slide-deck、video-shots、phone-ui 等） | 触控已有基础，非全形态覆盖 |

### 1.3 导出与质检链现状

| 脚本 | 做了什么 | 缺口 |
|---|---|---|
| `skills/ppts-html/forms/video-shots/scripts/shot.js` | 针对**虚拟时钟底盘**页面（video-shots / phone-ui）：把 `startReal` 回拨、注入 0s 过渡、泵 rAF，截任意毫秒帧；独立临时 profile 避开 Chrome ProcessSingleton | ① 页面必须含 `__startPlayback`，否则直接报「页面不含虚拟时钟底盘，无法快进」——slide-deck / flowchart / arch-diagram / scholar-notes / card-theater / protocol-viz 都用不了；② 只出单帧，不做溢出/重叠/外链/控制台错误检查 |
| `skills/ppts-html/scripts/export_html.js` | 零依赖直驱 Chrome/Edge headless：`--print-to-pdf` 注入 `@page{size:Wpx Hpx;margin:0}` 出 16:9 单页 PDF；`--screenshot --window-size` 出视口 PNG；`--virtual-time-budget` 快进入场动效 | ① PDF 只定格「初始/终态」一页，多页 deck 的其余页、quiz 的答题态、dashboard 的筛选态都导不出；② 无逐页 PNG；③ 1920×1080 直接作 PDF 页面为 20in×11.25in（96dpi），偏大，进 PPT/打印建议 1280×720 或 960×540；④ 无任何自动机检；⑤ `--headless` 旧模式在部分版本有弃用告警（不影响功能，但建议统一新 headless 参数说明） |
| 质检方式 | 主要靠「人工看截图 + 各形态 checklist 文字」 | 无脚本化：外链扫描、emoji 扫描、溢出/裁切/重叠、标题缺失、控制台报错、离线打开验证均未固化 |

> 结论：**先把「离线自包含 + 可脚本验收」补成硬门，再谈新形态**；否则新形态只会复制现有资产的 CDN 依赖与人工验收模式。

---

## 2. 技术全景与「单文件离线」取舍

### 2.1 框架/库速查（版本与体积为 2026-12-29 实测；min 体积，括号内 gzip）

| 技术 | 最新版/关键事实 | 体积/成本 | 对「单文件离线」的判定 |
|---|---|---|---|
| **reveal.js** | 5.0（2023）起支持滚动视图 `view:'scroll'`；auto-animate 自 4.0；5.2.1（2025-03-28）加 Lightbox、`controls:"speaker-only"`；**6.0.0（2026-03-11）为 breaking release**（插件路径调整、npm 包去掉 `dist/` 前缀），6.0.2（2026-09-10）修 XSS/性能，构建需 Node 22.12+ | `dist/reveal.js` 118.9KB；`reveal.css` 54.0KB；主题 black/white **575KB**（内嵌字体 base64），小型主题约 5KB；notes 插件 67.8KB；markdown 插件 49.5KB；highlight 插件 920KB；npm 统计 118.7KB（31KB gz） | **不内联整套**（即便精简主题也要 ~240KB 且带 HTML 结构约束）。**借机制**：auto-animate（`data-id` 匹配 + FLIP）、scroll view（同一份 slides 线性化）、演讲者视图（备注/下一页/计时）。注意其 notes 官方文档写明本地使用时需跑本地 web server，且 6.0 插件路径有 breaking——我们自研「页内演讲者模式」更适配 file:// 离线 |
| **Slidev** | Markdown + Vite + Vue；演讲者模式、代码运行器、录制；导出 PDF/PPTX/PNG/MD/独立 HTML（`slidev export --format html`）；CLI 导出 PDF/PPTX/PNG 依赖 Playwright（`playwright-chromium`），PPTX 内每页是图片；交互在导出文件中可能不可用 | 运行时是 Vue 生态，构建产物不可能是「几十 KB 零依赖单文件」 | **不采用**；可借鉴「每页一屏 + 演讲者备注 + 逐步点击（`--with-clicks` 展开步骤为多页）」的导出语义 |
| **Marp / Marpit** | Markdown → 静态 HTML/CSS（Marpit 强调 `scroll-snap-align`、**不需要 JavaScript** 即可成幻灯片）；marp-cli 可出 HTML/PDF/PPTX/图片；演讲者视图/备注依赖 `marp --preview` 的预览窗口（本地服务侧） | 静态 HTML 很轻 | **可借鉴**：用 CSS scroll-snap 做纯 CSS 翻页（无 JS 也能读）；但静态 HTML 不带演讲者/交互生态。不引入其 toolchain |
| **impress.js** | CSS3 transform 的 Prezi 式画布；GitHub 有 v2.0.0（README 直链），npm 上 bundlephobia 记录为 1.1.0 | 45.1KB（12.2KB gz）（1.1.0） | **不作为默认**（需要作者设每页 3D 坐标，内容型任务容易翻车）；**借机制**：一个舞台相机 `transform: translate() scale() rotate()`（video-shots 的 `camTo/camFocus` 已是同思路），不做全 3D 空间叙事 |
| **GSAP + ScrollTrigger** | GSAP 自 2025 年 4 月底起对全网 100% 免费（Webflow）；核心 73.4KB + ScrollTrigger 44.7KB（合计约 118KB min，~45KB gz）；时间线/滚动 scrub/钉住能力强 | 118KB 内联 + 许可文件 | **默认不内联**；仅当用户明确要复杂时间线且接受体积时作为「按需 vendored 资产」并带 LICENSE。新形态滚动叙事用 **CSS scroll-driven + IntersectionObserver** 替代，约 0KB |
| **CSS scroll-driven animations** | `animation-timeline: scroll()/view()`、`scroll-timeline`、`view-timeline`、`animation-range`；Chrome/Edge 115（2023-07-18）、Safari 26（2025-09-15）、Firefox 159（2026-10-27）→ **2026-10-27 起 Baseline Newly Available**，预计 2029-04-27 才 Widely Available | 0KB | **采用 + 渐进增强**：进度条/入场/视差可用 CSS 原生；对 Firefox <159、旧 Safari/企业浏览器保留 `IntersectionObserver`/rAF 兜底；不把关键信息只放在仅 CSS timeline 驱动的状态里 |
| **View Transitions API（same-document）** | `document.startViewTransition(updateCallback)`；支持度 Chrome 111+、Safari 18.0+、Firefox 144+，caniuse 全球用量 93.33%（2026-11 数据） | 0KB | **采用为增强**：翻页/筛选/展开的共享元素过渡；必须有 `if (!document.startViewTransition)` 直接切换的降级；`prefers-reduced-motion` 时跳过 |
| **Lottie** | lottie-web 5.13.0：305.9KB min（76.8KB gz）；dotLottie JS/Web Component 播放器 35–37KB min+gz（LottieFiles 文档）；JSON 必须内联（`file://` 下 fetch 本地 JSON 会失败，社区已多次踩坑） | 35–306KB + JSON | **不进默认形态**；动效优先 CSS/SVG keyframes（graphics 用 CSS/SVG 本就是红线）。若用户已有 Lottie JSON，先评估体积与是否需要交互，再作为「lottie-lite 可选模式」 |
| **three.js** | 0.187.0：742.3KB min（185.7KB gz） | 742KB | **不纳入 HTML 交付线**（仅真 3D 场景才值；现有 toon_scene_previs 场景预演是另一条线）。卡片/时间轴的 3D 用 CSS `perspective` + `preserve-3d` 即可 |
| **D3** | 7.9.2：280.9KB min（93.2KB gz）；`d3-hierarchy` 14.8KB（5.8KB gz） | 280KB / 15KB | 默认手写 SVG + 比例尺；若 mindmap 需要树布局，手写 tidy-tree 约 120 行优于引入整包；最多 vendor `d3-hierarchy`（含许可证） |
| **ECharts** | 6.1.0：1.11MB min（368KB gz）；支持按需引入 + SVGRenderer 做 tree-shaking | 即便裁剪也数百 KB | **不内联**；dashboard 用手写 SVG 图表原语（柱/折/环/堆叠/热力/漏斗） |
| **Chart.js** | 4.6.3：217KB min（73.6KB gz） | 217KB | 不内联；现有 protocol-viz 用了 CDN 版，需改成手绘 SVG |
| **Mermaid** | 13.0.0：入口 284.9KB min（104.9KB gz）且含额外分块；浏览器 API `mermaid.run()/mermaid.render()` | 实际整包更大 | **不内联到交付页**；做「构建期渲染」：写作环境里 `mermaid.render()` 出 SVG，再以内联 SVG 落进单文件（`htmlLabels:false` 避免 foreignObject 导出/兼容问题） |
| **D2** | `@terrastruct/d2` 0.3.0 是 WASM 包装：5.42MB min（4.02MB gz） | 不可接受 | **不内联**；只允许用 d2 CLI 构建期导出 SVG 再内联 |
| **Scrollama** | 3.2.0：4.7KB min（2.1KB gz），基于 IntersectionObserver 的 scrollytelling 小库；2.0+ 用 `position: sticky` 取代容器事件 | 4.7KB | 可借鉴其 sticky + IntersectionObserver 模式；不引入也只需 ~30 行 IO 代码 |
| **Swiper** | 14.5.0：67.3KB min（20.6KB gz）；现有资产用 CDN 版 11 | 67KB | 不内联；coverflow 用 CSS 3D + 指针事件重写（约 80–120 行） |
| **xhtml2pdf/Puppeteer/Playwright** | 仅用于**构建/验收期**，不进交付文件：Playwright `page.pdf()` 仅 Chromium headless 可用，支持 printBackground、width/height；`page.screenshot({animations:'disabled'})` 可把有限动画快进到终态；Puppeteer 类似 | 开发依赖 | **保持零依赖 Chrome/Edge CLI 为基线**；Playwright 作为可选增强（安装后才启用）用于逐元素截图/多页 PDF/控制台错误 |

### 2.2 约束下的五条取舍原则

1. **交付文件零外链、零框架**：最终 HTML 只允许「Google Fonts（渐进增强）+ 内联 CSS/JS/SVG + 可选内联 vendored 库（带 LICENSE 且 ≤1 个、≤150KB）」。任何 CDN 资源在断网下不能导致布局或信息丢失。
2. **体积红线**：单个演示 HTML 建议 ≤ 800KB（不含用户图片素材）；新形态默认 ≤ 350KB。超限先砍依赖，不砍内容可读性。
3. **「借机制不引库」**：reveal 的 auto-animate/scroll-view/speaker-view、impress 的相机、Scrollama 的 sticky+IO、Swiper 的 coverflow，均用原生 API 复刻成共享小运行时（`skills/ppts-html/shared/` 下维护，构建时内联进模板）。
4. **数据与呈现分离**：内容进 `<script type="application/json" id="ppts-data">`；渲染器读它出 DOM/SVG。这样新形态能模板化、可机检、可批量产；老形态至少补 `data-*` 钩子。
5. **渐进增强而非单点依赖**：CSS scroll-driven / View Transitions / `:has()` / `text-autospace` 等新特性全部「有更好、没有也能读」；关键信息必须在静态终帧可见；提供 `prefers-reduced-motion` 降级。

### 2.3 「file:// 离线」具体坑位清单（新代码必守）

- **不要 `<script type="module" src="...">` 或相对 import**：`file://` 下模块跨文件加载受 CORS 限制；要么单文件内联普通 `<script>`，要么内联 `type="module"`（无外部 import）。
- **不要 `fetch()/XHR` 读本地 JSON/SVG/字体**：`file://` 会被当跨源拒绝；数据用内联 JSON 块或 JS 常量，SVG 直接内联。
- **不要依赖 Service Worker / Web Worker 外部文件**：Worker 可用 Blob URL 构造（arch-diagram 的 gif.worker 即此思路）。
- **localStorage/sessionStorage**：部分浏览器对 `file://` 的存储行为不一致或共享源，全部用 `try/catch` 包裹；核心状态（quiz 成绩、主题）不得只存本地存储，应可重算或显式声明会话内有效。
- **外链字体**：必须声明完整 fallback 栈并保证断网可读（现状多数模板已写 fallback；scholar-notes 的手写体断网会退到系统字体，需要在字体栈里写明 `Kaiti SC`/`STKaiti`/`KaiTi` 等，并接受「手写感减弱」）。
- **弹窗/演讲者窗口**：`window.open` 在 file:// 下可能被拦截或失去 opener 通信；**页内演讲者模式**（同一文档内切换布局/覆盖层）是更稳的离线方案。
- **媒体自动播放**：WebAudio 与带声视频必须有用户手势（现有 video-shots/phone-ui 用「启动播放」按钮解决，正确，保留）。
- **打印**：Chrome 打印/PDF 对 `position: fixed`、`100vh`、`transform: scale` 的舞台处理不稳定；打印模式必须切回普通文档流（见 §5）。

### 2.4 与现有 8 形态的关系：先修什么再长什么

- **P0（不修则红线失守）**：清 CDN（§1.2 列表）→ 给 tokens 补 reduced-motion/focus/print → 补共享浏览器与机检脚本（§5）。
- **P1（补关键能力）**：slide-deck 的 auto-animate / scroll view / 页内演讲者 / 多页导出；三套新形态（scroll-story / data-dashboard / interactive-quiz）。
- **P2（扩展形态矩阵）**：mindmap / comparison-matrix / timeline；resume-portfolio 视需求再定。

---

## 3. 新形态候选（6 个 + 1 储备）

### 3.0 新形态通用契约（先定，再写 6 个 SKILL）

每个新形态目录统一为（以 scroll-story 为例）：

~~~text
skills/ppts-html/forms/<name>/
  SKILL.md                    # 触发信号/场景/边界/Step 1-4/交付标准
  assets/template.html        # 可 cp 起步的模板（内含占位数据与完整底盘）
  assets/example.html         # 至少 1 个真实内容成片（无外部资源）
  references/patterns.md      # 版式/动效/文案模式速查（浓缩，避免通读模板）
  schemas/<name>.schema.json  # 数据 JSON schema（字段/必填/枚举/上限）
~~~

跨形态统一约定（建议新增 `skills/ppts-html/references/form-contract.md`，各 SKILL 引用）：

1. **数据块**：`<script type="application/json" id="ppts-data">…</script>`；字段 `meta`（title/subtitle/lang/takeaway/sources）、`theme`、主体数组。正文里禁止写「张三李四」占位外的不一致数据；数据视图由渲染器生成。
2. **舞台**：除 scroll-story 明确声明「阅读型长页」外，其余均 1920×1080 逻辑舞台（`#stage{width:1920px;height:1080px;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(var(--s))}`），JS 以 `ResizeObserver`/resize 计算 `--s = min(innerWidth/1920, innerHeight/1080)`；`overflow:hidden` 于 body。安全边距 ≥48px。
3. **导出钩子**：每个模板末尾暴露 `window.__ppts = { version:"1.0", kind:"<form>", pages:[{id,title}], ready:Promise, goto(i,opts), step(n), setState(patch), time(ms), settle() }`；hash 同步 `#p=3` / `#s=2`（见 §5.2）。
4. **导航**：`←→ / Space / Home / End / PageUp / PageDown`，触控 `pointerdown/up` 水平位移 ≥40px 判 swipe（排除 `[data-no-swipe]` 控件区与横向滚动容器）；所有可交互元素是 `<button>` 或带 `role`+`tabindex`，`:focus-visible` 明显。
5. **动效纪律**：只用 `transform`/`opacity`；stagger 60–80ms；单屏总序列 1.5–2.5s；`prefers-reduced-motion: reduce` 时全量直显终态；连续/无限动效（呼吸、流动）在 reduced-motion 下静止。
6. **无障碍**：`<html lang="zh-CN">`、唯一 `<h1>`、层级标题不跳级；信息型 SVG 加 `role="img"` + `aria-label`（或 `<title>`），装饰图形 `aria-hidden="true"`；步骤/判定文本用 `aria-live="polite"`；对比度按 tokens。
7. **图标**：全部内联 SVG（统一 `<symbol id="i-…">` sprite + `<use href="#i-…">`），禁 emoji、禁图标字体、禁品牌商标。
8. **字阶**：新形态各自白名单 3–4 级字阶并写进 SKILL；正文 ≥20px（1920 舞台下等效投影更清晰），图注 ≥14px。

---

### 3.1 scroll-story（滚动叙事长页）

**定位**：给「读者自己往下读」的深度内容——报告、复盘、科普长文、产品/年度故事、调研结论。一屏一摘要，滚动推进，图上文字联动。这是与「投屏/录屏型」形态的根本区别。

| 项 | 规格 |
|---|---|
| 触发信号 | 滚动叙事 / 往下滑 / 长页 / 一页到底 / 网页文章 / 深度长图（可滚动）/ 年度回顾 / 产品故事 / 调研报告（阅读向） |
| 适用场景 | 公众号/内部文档替代、发布会故事线、复盘报告、学习材料；在电脑与手机上都读得通 |
| 不适用 | 现场投屏翻页（→slide-deck）、录屏成片（→video-shots/phone-ui）、卡片 3D 展示（→card-theater） |
| 与现有边界 | slide-deck 是 16:9 翻页舞台、每页独立；本形态是**纵向文档流**，无固定页数、允许滚动条；reveal 的 scroll view 是「把 slides 线性化」，本形态是**为阅读重新设计版式**（sticky 图 + 步进文字、长文段落、脚注）；与 card-theater 的 scroll-3d-tilt 也不同（后者是单卡 3D 倾斜聚焦，非叙事长页） |

**区块与结构（模板骨架）**

~~~text
body[data-form=scroll-story]
  ├─ .progress            # 顶部滚动进度（CSS scroll() 增强；JS fallback）
  ├─ header.hero          # 标题 / 副标题 / takeaway / 阅读时长 / 向下提示
  ├─ nav.chapter-rail     # 右侧章节点（当前章高亮，可点击跳转）
  ├─ main
  │    └─ section.scene[data-scene][data-layout]   × 4–8
  │         ├─ .scene-head      # 章号 / 章题 / 导语（可 sticky 于顶部 80px）
  │         ├─ .scene-body      # 按 layout：
  │         │     sticky-side   : 左/右 sticky 图形列(16:9) + 文字 steps 列
  │         │     sticky-overlay: 全屏 sticky 图形（图在下层） + 文字浮层
  │         │     full-bleed    : 通栏大图/大字（无 sticky）
  │         │     quote/stat    : 大引语 / 3–5 个关键数字（可卡点）
  │         │     card-stack    : 2–4 张论点卡依次淡入（非 3D 轮播）
  │         └─ .scene-takeaway  # 本屏一句话结论（必填，静态可读）
  ├─ section.ending       # 收束：三行结论 / 行动项 / 来源角注
  └─ footer.sources       # 数据与引用出处（可多条）
~~~

**数据 JSON（schema 草案，`schemas/scroll-story.schema.json` 的核心字段）**

~~~json
{
  "meta": {
    "title": "标题（≤24 字）",
    "subtitle": "副标题（≤40 字）",
    "lang": "zh-CN",
    "readMinutes": 6,
    "takeaway": "全文主结论（一句，≤50 字）",
    "theme": "paper | ink | dusk | custom",
    "sources": [{ "label": "数据来源", "url": "https://…", "asOf": "2026-12" }]
  },
  "scenes": [
    {
      "id": "why",
      "chapter": "01",
      "title": "章题",
      "lead": "导语（≤80 字）",
      "layout": "sticky-side",
      "visualSide": "left",
      "visual": {
        "type": "svg-diagram | svg-chart | svg-map | css-art",
        "data": { "…": "由图形渲染器解释；或以 inlineSvg 直接给字符串" },
        "caption": "图注（含出处）"
      },
      "steps": [
        { "text": "第 1 步文字（≤90 字，可 <b> 高亮）", "state": "step-1" },
        { "text": "第 2 步文字", "state": "step-2" }
      ],
      "takeaway": "本屏结论（必填，≤40 字）"
    }
  ]
}
~~~

字段规则：`scenes` 4–8 个；每屏 `steps` 2–5 条；`visual.state` 由渲染器按 `state` 名切换（用 CSS `[data-state=…]` 控制 SVG 子元素显隐/高亮）；无图屏用 `quote/stat/card-stack` 版式（`visual.type` 可省）。

**动效与交互规格**

- 进度条：`animation-timeline: scroll(root block); animation-name: grow`（0%→100% width/scaleX）；无支持时 JS 以 `scrollY/(scrollHeight-innerHeight)` 更新同一 `--progress` 变量。
- 进入：文字块用 `animation-timeline: view(); animation-range: entry 0% entry 60%` 做淡入上移 12px；兜底用 `IntersectionObserver(rootMargin:"0px 0px -12% 0px")` 加 `.in` 类（一次性）。
- 步骤激活：`IntersectionObserver({rootMargin:"-45% 0px -45% 0px", threshold:0})` 观察每个 `.step`（或 `.step-marker`），激活时 `scene.dataset.state = step.state`，图形做 320ms 过渡（只动 `transform/opacity`/`stroke-dashoffset`）。
- sticky 版式：`.scene-body{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:48px}`；图形列 `.sticky{position:sticky;top:96px;height:calc(100vh - 144px)}`；文字列每 step `min-height:70vh`。**不用 scroll 事件改 transform 做 scrub**（避免抖动），只做状态切换；需要进度连续量的图形（如折线描出）用 `animation-timeline: view()` 的 `animation-range` 或 SVG `stroke-dashoffset` 由 IO 进度节流更新（rAF 合帧）。
- 交互：章节点点击 `scrollIntoView({behavior:reduced?'auto':'smooth'})`；`Home/End`；`↑↓/PageUp/PageDown` 不拦截原生滚动；不要 hijack wheel、不要全屏全页 scroll-snap（长文阅读会晕）；本站 `#scene-id` 可深链。
- 移动端（≤720px）：单列；图形 sticky 取消，改为普通块 + 轻量入场；正文字号 17–18px；`line-height:1.75`；无横向滚动。

**技术实现要点（纯 CSS/JS，无外部框架）**

- 渲染器 `render(config)`：生成 hero/scenes/sources；图形由 3–4 个内置 SVG 渲染函数按 `visual.type` 生成（`svg-chart`：柱/折/条/环；`svg-diagram`：节点箭线；`svg-map`：区域路径；`css-art`：渐变/几何）。
- 无外部请求、无 fetch；字体仅 Google Fonts（fallback 到系统）；全部 CSS 变量化，主题切换只需换 `:root` token 块。
- 性能：每个 scene `content-visibility:auto; contain-intrinsic-size: auto 120vh`（长页保护）；sticky 图形 `contain: layout paint`；IO 实例复用一个。
- 代码规模目标：模板 300–450 行（含 CSS 约 250 行 + JS 约 150 行），示例页 400–600 行。

**质检清单（交付前逐项，可由机检覆盖的已标注）**

- [ ] 机检：无任何非 Google Fonts 外链；无 `fetch`/XHR；单文件 ≤ 400KB。
- [ ] 机检：无横向滚动（`scrollWidth ≤ innerWidth+1`）；安全边距 ≥48px（桌面）；`h1` 唯一。
- [ ] 每个 scene 的 `takeaway` 在其 step 未激活时也存在于 DOM 且可读（终态静帧可理解）。
- [ ] 在 1920×1080、1440×900、390×844 三档下：sticky 图形不遮挡文字列、不溢出、不被 Hero 覆盖。
- [ ] 逐 step 截图：激活态正确、图形状态切换无中间态残影；reduced-motion 下直显终态。
- [ ] 断网（把 Google Fonts 域名屏蔽）打开：版式不塌、层级可读、图标（内联 SVG）全在。
- [ ] 章节点/进度条/深链 `#scene-id` 正确；键盘可达；`aria-live` 不刷屏。
- [ ] 来源角注：每个数据图有出处；结尾 sources 与图内角注一致。
- [ ] 打印/PDF：打印模式展开全部 scene、隐藏 progress/rail（见 §5）。

---

### 3.2 data-dashboard（数据看板 / 大屏）

**定位**：把一组相关指标放到**同一屏**上讲清态势——KPI、趋势、构成、排行、异常，并允许轻量筛选/下钻。适合汇报开场、运营周会、监控大屏。

| 项 | 规格 |
|---|---|
| 触发信号 | 数据看板 / 大屏 / 仪表盘 / KPI / 经营分析 / 数据汇报 / 监控 / 指标总览 / 日报周报（同屏） |
| 适用场景 | 投屏 16:9 大屏、会议室汇报、数据周报；单页固定舞台，不滚动（内容超出一屏则拆第二屏，用 `←→` 切屏） |
| 不适用 | 多论点叙事（→slide-deck）、方案对比（→comparison-matrix）、流程/架构（→flowchart/arch-diagram） |
| 与现有边界 | slide-deck 每页一个论点、图只是配图；本形态是**数据为一等公民**：同一屏多图表共享筛选器与时间窗，KPI↔图表联动、可复算；与 comparison 的区别是不做方案评分与结论推荐 |

**区块与结构**

~~~text
#stage[data-form=data-dashboard]
  ├─ header.dash-head   # 标题 / 副标题 / 时间窗切换(segmented) / 数据截止 asOf / 数据口径角注
  ├─ section.kpi-row    # 3–5 张 KPI 卡：数值(大) + 单位 + 环比/同比(▲▼+色+文字) + 目标进度 + sparkline
  ├─ section.chart-grid # 12 列栅格，2–4 个主图 + 1–3 个小图/表格（layout 字段定位）
  │     ├─ figure.chart[data-chart-id]  # 标题 + takeaway 一句话 + 内联 SVG + 图注/source
  │     └─ table.metric-table (可选)    # 语义 <table>，可替代一个图
  ├─ aside.insight-rail # 2–4 条洞察（每条带数据依据：“线索 → 判断 → 建议”）
  └─ footer.dash-foot   # 来源 / 口径 / 更新频率 / 生成时间
~~~

**数据 JSON（核心字段）**

~~~json
{
  "meta": {
    "title": "2026 Q4 增长看板",
    "subtitle": "订阅业务 · 截至 12-20",
    "asOf": "2026-12-20",
    "currency": "CNY",
    "theme": "dark-board | light-board | custom",
    "sources": [{ "label": "口径", "note": "付费口径=demo 有效订阅；不含试用" }]
  },
  "filters": {
    "timeRanges": [
      { "id": "q4", "label": "Q4", "default": true },
      { "id": "y2026", "label": "2026 全年" }
    ]
  },
  "datasets": {
    "kpi": {
      "mrr": {
        "label": "月经常性收入",
        "unit": "万元",
        "byRange": {
          "q4": { "value": 328.4, "prev": 291.2, "deltaText": "+12.8%", "deltaDir": "up", "target": { "value": 350, "pct": 93.8 }, "spark": [268, 274, 281, 289, 297, 305, 312, 318, 321, 325, 328.4] },
          "y2026": { "value": 328.4, "prev": 251.0, "deltaText": "+30.9%", "deltaDir": "up", "target": { "value": 350, "pct": 93.8 }, "spark": [251, 258, 264, 271, 279, 285, 291, 299, 306, 312, 317, 321, 328.4] }
        }
      }
    },
    "series": {
      "mrrTrend": {
        "label": "MRR 趋势",
        "category": ["1月", "2月", "…", "12月"],
        "series": [
          { "name": "实际", "values": [251, 258, "…", 328.4], "kind": "line" },
          { "name": "目标", "values": [260, 265, "…", 350], "kind": "line-dashed" }
        ]
      }
    }
  },
  "charts": [
    {
      "id": "mrrTrend",
      "title": "MRR 趋势",
      "takeaway": "连续 9 个月环比正增长，12 月距目标还差 6.2%",
      "type": "line",
      "dataset": "mrrTrend",
      "span": 6,
      "format": { "unit": "万元", "digits": 1 },
      "source": "财务月结表"
    },
    {
      "id": "planMix", "title": "套餐构成", "takeaway": "团队版贡献 54% 收入",
      "type": "donut", "span": 3,
      "data": [{ "label": "团队版", "value": 54 }, { "label": "专业版", "value": 31 }, { "label": "免费版", "value": 15 }]
    }
  ],
  "insights": [
    { "tag": "增长", "text": "团队版新增贡献 71% 的净增量", "evidence": "mrrTrend × planMix" }
  ]
}
~~~

字段规则：`charts[].type` 枚举 `bar | stacked-bar | line | area | donut | heatmap | funnel | radar | sparkline | table`；`span` 1–12（12 列栅格）；每图必填 `takeaway` 与 `source`；`datasets` 支持按 `timeRanges` 提供 `byRange`；KPI 必填 `deltaDir`（up/down/flat）并同时渲染 ▲▼ 与文字，不能仅靠红绿。

**动效与交互规格**

- 入场（每屏一次，总 1.2–1.8s）：KPI 数字 rAF 缓出（900ms，从 0 到 value，`Intl.NumberFormat` + `font-variant-numeric: tabular-nums`）；柱/条 `scaleY/scaleX` 从 0 生长（stagger 60ms/系列）；折线 `stroke-dashoffset` 描出（1.2s）；环图 `stroke-dasharray` 扫出；入场结束定格。
- 筛选：切换时间窗 → 用 `document.startViewTransition`（存在时）包裹数据更新；重算 KPI/图表/洞察，更新 `asOf`；无 API 时直接更新并做 160ms 淡入，禁止数字「跳一下没完成」。
- 联动：点击 KPI 卡或图例 → 给相关图加 `.is-focus` / 其余图表降透明度至 0.55（`aria-pressed`）；hover/focus 图表元素 → 统一 tooltip（`pointermove` 算最近数据点，键盘 `←→` 移动选中点，`aria-live` 读出数值）。
- 键盘：`←→` 切屏（多屏时）、`Tab` 遍历 KPI/筛选/图表元素、`Enter` 激活；不拦截滚动（本形态不滚动）。
- 降级：`prefers-reduced-motion` → 无生长/描线，直接终态；打印 → 隐藏筛选交互态，按当前筛选导出。

**技术实现要点**

- 手写 SVG 图表内核 `charts.js`（约 250 行，无依赖）：
  - `niceTicks(min,max,count)` 取整刻度（1/2/5×10^n），保证 y 轴 4–6 条；
  - `scaleLinear/scaleBand` 极简比例尺；
  - 每个图函数返回 SVG 字符串（`viewBox="0 0 640 360"` 或按 span 比例），元素带 `data-pt` 供 tooltip 定位；
  - 文本用 `<text>` 原生渲染（不转路径），设 `font-variant-numeric: tabular-nums`；中文 13–14px/图内，标题 18–22px；
  - 栅格：`display:grid;grid-template-columns:repeat(12,1fr);grid-auto-rows:minmax(0,1fr)`，图表 `grid-column: span var(--span)`；`min-height:0` 防溢出（grid 子项默认 min-content 会撑破）。
- 数据驱动：所有数值来自内联 JSON；`window.__ppts.setState({range:'y2026'})` 供导出/质检切换状态。
- 格式：金额/百分比用统一 `fmt` 函数（万元、1 位小数、千分位）；不伪造精度（原始数据几位就显示几位，或显式注明四舍五入）。
- 空态/负值：`data-empty` 显示「暂无数据」占位，不出现 NaN/Infinity；负值柱向下、坐标轴含 0。
- 尺寸：默认单屏 1920×1080；若用户要「大屏 4K」，只改舞台缩放不改逻辑像素。

**质检清单**

- [ ] 机检：每个数值与原始 JSON 一致；百分比构成合计 100±0.1（或显式注明余数）；deltaDir 与 prev/value 符号一致。
- [ ] 机检：图表标签不出画布（`getBBox` 在 viewBox 内）；y 轴刻度单调；柱宽≥6px 可辨；文本不重叠（相邻刻度标签 bounding box 不相交）。
- [ ] 每图有 title + takeaway + source；每条 insight 有 evidence 指回图表 id；页脚有口径与 asOf。
- [ ] 颜色语义：涨/跌同时用 ▲▼ 与文字/符号，不只靠红绿；浅/深色主题对比度抽检。
- [ ] 交互：切换时间窗后所有依赖该范围的 KPI/图/洞察同步更新；tooltip 键盘可触达；无筛选时终态静帧完整可读。
- [ ] 溢出：12 列栅格在 1080 高内不出现滚动条；长标题换行不顶掉图表；`min-height:0` 生效。
- [ ] reduced-motion：无生长动画、无 View Transition；打印/PDF 正常（无 tooltip 残影）。

---

### 3.3 interactive-quiz（课堂互动答题）

**定位**：把知识变成可作答、可即时判定、可回看的题组。适合课堂随堂测、培训考核、发布会互动、复盘自测。

| 项 | 规格 |
|---|---|
| 触发信号 | 互动答题 / 随堂测验 / 知识竞赛 / 选择题 / 课堂互动 / 出几道题 / 答题闯关 / 自测 |
| 适用场景 | 教学（学生端自测或投屏集体答）、培训、内容复盘；单人自测默认，课堂模式可选 |
| 不适用 | 单页讲解（→slide-deck）、流程原理（→flowchart）、纯数据展示（→data-dashboard） |
| 与现有边界 | slide-deck 每页只有「展示」状态；本形态每题是**状态机**（未答→已选→已判定→看解析→下一题），有计分、错题回看、重做；与 flowchart 的「逐步动画」不同在于用户输入驱动而非时间驱动 |

**区块与结构**

~~~text
#stage[data-form=interactive-quiz]
  ├─ header.quiz-head   # 标题 / 模式徽标(自测|课堂) / 进度(第 3/8 题) / 计分(自测模式)
  ├─ main.quiz-body
  │     ├─ .q-card      # 题干（可带内联 SVG 图/代码块/引文）+ 题型标签 + 分值
  │     ├─ .options     # <button role="radio|checkbox"> × 2–6；或 .fill-input
  │     └─ .feedback    # 判定（对/错 + 正确项）+ 解析 + 「下一题」；aria-live
  ├─ footer.quiz-foot   # 键盘提示（1–6 选择 · Enter 确认 · ←→ 切题） / 重置
  └─ section.result     # 结算：得分/满分、逐题对错条、薄弱标签、重做/回看
~~~

**数据 JSON（核心字段）**

~~~json
{
  "meta": { "title": "TCP 三次握手随堂测", "lang": "zh-CN", "theme": "chalk | neon | paper" },
  "config": {
    "mode": "self",
    "passScore": 60,
    "shuffleQuestions": false,
    "shuffleOptions": true,
    "showExplanation": "always",
    "allowRetry": true
  },
  "questions": [
    {
      "id": "q1",
      "type": "single",
      "stem": "客户端发送的第一个报文段的标志位是？",
      "options": [
        { "id": "a", "text": "SYN=1，ACK=0" },
        { "id": "b", "text": "SYN=1，ACK=1" },
        { "id": "c", "text": "ACK=1，FIN=1" },
        { "id": "d", "text": "RST=1" }
      ],
      "answer": ["a"],
      "points": 10,
      "explanation": "第一次握手客户端请求同步序列号，SYN=1 且尚未收到对方序号，故 ACK=0。",
      "tag": "握手",
      "source": "RFC 9293 §3.5"
    }
  ]
}
~~~

题型枚举：`single | multiple | boolean | order`（拖拽/键盘排序，可选 P2）；`fill` 仅接受「精确匹配 + 容忍空白」的填空，作为 P2。题干上限 120 字，选项 ≤6 个、每个 ≤40 字；每题必填 `explanation` 与 `tag`（用于薄弱项统计）。`answer` 用选项 id 数组（single 长度 1）。

**动效与交互规格**

- 进入题目：题干与选项 stagger 60ms 淡入上移（300ms）；不开无限动效。
- 选择：单选立即选中（aria-checked），多选切换；**判定时机**：单选模式默认选择即判定（config `judgeOnSelect:true`）或统一「确认」键（`judgeOnSelect:false`；课堂模式默认此项，便于先收集答案）。判定后正确项亮绿+对勾（SVG），错选项变暗+红边，错误抖动 200ms（reduced-motion 去掉抖动只变色）；解析展开 240ms。
- 计分：`score += points`（多选全对才得分，部分对是否给半分由 `partialCredit` 控制，默认关闭）；结算页大数字 rAF 滚动 + 分档评语（非嘲弄）。
- 键盘：`1–6` 或 `A–F` 选项，`Enter/Space` 确认/下一题，`←` 返回上一题（只读回看，不可改已判题），`R` 重做（需再次确认），`Tab` 正常聚焦；焦点随状态迁移（移到反馈区或下一题题干，`focus()` 后滚动到可视）。
- 触控：选项按钮高 ≥56px（1920 舞台上）；`pointerdown/up` 不做 swipe 切题（避免误触），只允许点按。
- 课堂模式：全屏题干放大 1.25×，不显示即时对错（由主持人按 `Space` 揭晓）；显示正确项+解析；不记分、不重做按钮隐藏；可选「统计各选项票数」条（靠观众举手，主持人数入？不做本地假统计——不实现）。
- 状态持久化：`try{sessionStorage}` 仅用于意外刷新恢复；不可用则忽略。
- 降级：reduced-motion 去掉抖动/滚动数字，直接显示结果。

**技术实现要点**

- 单状态机：`state = { idx, phase: "idle"|"answered"|"reviewed"|"result", picked: {qid: [ids]}, judged: {qid: {correct, gained}} }`；`render(state)` 全量重绘题干区（题目 ≤20 道，全量重绘成本可忽略），避免 DOM 状态与 state 不同步。
- 数据校验（运行时 + 机检双重）：每个题目 `answer` ⊆ `options[].id`；`single` 的 answer 长度=1；`multiple` ≥2；总分=Σpoints；passScore ≤ 总分。
- 渲染安全：题干/解析用 `textContent` 写入，或仅允许白名单 `<b><code><em><br>`；避免把用户 JSON 当 HTML 注入（模板自身可信也要养成习惯）。
- 导出钩子：`window.__ppts.step(n)` 进入第 n 题；`setState({picked:{q1:['a']}, phase:'reviewed'})` 供状态截图；`pages` 为每题 + 结算。
- 代码规模：模板 350–500 行；无任何库；SVG 对勾/叉/进度环全部内联。

**质检清单**

- [ ] 机检：每题答案 id 合法且唯一命中；single 单选；总分与结算一致；所有 webpage 无外链。
- [ ] 键盘全流程可达（1–6→Enter→下一题→结算→R）；`aria-checked/aria-live` 正确；焦点不丢失、不跳到页面顶部。
- [ ] 正确项在判定前不出现在 DOM 可见文本/样式类里（防泄题：不要把答案写进 `data-correct` 类名；判定前不渲染正误样式）。注：单文件离线无法防查看源码，需在 SKILL 里说明「不承诺防作弊」。
- [ ] 判定前/答对/答错/结算/再看解析 五态截图（`__ppts.setState`）；错误态 shimmer/抖动不造成文字不可读。
- [ ] 题量 20 题时结算页不溢出（逐题对错条两列排布）；弱项 tag 统计正确。
- [ ] 重做后分数/状态/滚动位置干净重置；reduced-motion 正常。
- [ ] 打印/PDF：「试卷模式」输出全部题干与选项 + 附页答案解析（答案另起页，不紧跟题目）。

---

### 3.4 mindmap（知识树 / 脑图）

**定位**：把「层级 + 关系」画成可折叠、可聚焦、可深链的树/放射图。适合课程大纲、知识体系、方案拆解、目录结构。

| 项 | 规格 |
|---|---|
| 触发信号 | 思维导图 / 脑图 / 知识树 / 知识体系 / 概念层级 / 课程大纲 / 目录结构 / 分类树 |
| 适用场景 | 教学知识框架、技术栈全景、书籍/课程目录、决策分解；单屏 16:9 为主，可平移缩放 |
| 不适用 | 因果流程（→flowchart）、工程组件与边界（→arch-diagram）、时间演进（→timeline） |
| 与现有边界 | flowchart 节点带「顺序/因果」语义与流动动画；arch-diagram 是工程图且带主题/导出；本形态强调**一棵可折叠的层级树 + 详情面板**，不做流程步骤；与 scholar-notes 的知识整理区别在于交互式层级浏览与自动布局 |

**区块与结构**

~~~text
#stage[data-form=mindmap]
  ├─ header.map-head  # 标题 / 副标题 / 控制条：逐层展开 · 全部展开 · 适应画面 · 搜索
  ├─ main.map-canvas  # <svg class="edges"> + <div class="nodes">（HTML 节点覆盖在 SVG 连线上）
  │     ├─ svg#edges      # 贝塞尔连线（parent→child），可带 cross-link 虚线
  │     ├─ button.node[data-node-id][data-depth]  # 节点：标题 + 可选 1 行摘要 + 计数徽标
  │     └─ aside.node-detail  # 选中节点的详情（可收起）：说明/要点/相关链接/返回父级
  ├─ nav.map-minimap (可选, >20 节点)
  └─ footer.map-foot  # 键盘提示（方向键移动 · Enter 折叠/展开 · +/- 缩放 · 0 适应）
~~~

**数据 JSON（核心字段）**

~~~json
{
  "meta": { "title": "LLM 应用开发知识树", "lang": "zh-CN", "theme": "ink-tree | blueprint | warm" },
  "root": {
    "id": "root",
    "label": "LLM 应用开发",
    "note": "从模型调用到上线的六层能力",
    "children": [
      {
        "id": "prompt",
        "label": "提示工程",
        "note": "把任务说清楚",
        "children": [
          { "id": "prompt.fewshot", "label": "少样本示例", "note": "给 3–5 个输入输出对，稳定格式" },
          { "id": "prompt.cot", "label": "思维链", "note": "让模型先列步骤再给结论；推理模型可不加" }
        ]
      }
    ]
  },
  "links": [
    { "from": "prompt.cot", "to": "rag", "label": "推理与检索常配合" }
  ],
  "limits": { "maxDepth": 4, "maxChildren": 7, "maxNodes": 60 }
}
~~~

字段规则：`label` ≤12 字；`note` ≤80 字；深度 ≤4；单节点子项 ≤7；总节点建议 ≤60（超出改「折叠 + 搜索」或改拆两屏）；`links` 跨分支虚线（≤8 条）；`id` 唯一且稳定（供深链 `#node-id`）。

**布局与动效规格**

- 布局：默认「从左到右」tidy-tree：计算每个叶子占一行、父节点居中于子节点范围（简单两遍 DFS，约 100 行 JS）；同层 `depth` 列 `x = depth * (colW + gap)`，列宽按该层最大节点宽度实测（字体 ready 后测量，设置 `document.fonts.ready` 后重排）；`y` 为子节点均值。节点坐标写入 CSS `transform: translate(x,y)`。超宽时自动 `scale = fit`。
- 连线：SVG `path d="M x1 y1 C x1+g y1, x2-g y2, x2 y2"`（水平贝塞尔）；`stroke-dasharray` 入场描出（每层延迟 60ms）；reduced-motion 无描线。节点尺寸变化时用 `ResizeObserver` 重算 path（或统一按预估宽度 + 隐藏溢出 ellipsis，实测宽度更稳）。
- 折叠/展开：点击节点（或 `Enter`）切换 `collapsed`；用 FLIP 过渡（记录旧 rect → 重排 → 新 rect → 反向 transform 再 320ms 到 0）；被折叠子树 `hidden`，计数徽标显示「+N」。展开时子节点 stagger 60ms。
- 缩放/平移：滚轮 + Ctrl（或触控双指捏合）缩放 `scale ∈ [0.5, 2]`；空白处拖拽平移；不劫持普通滚轮（单屏无滚动）；`+/-` 缩放、`0` 适应、方向键在可见节点间按几何最近方向移动焦点。
- 详情面板：选中节点 → 右侧面板滑入 240ms，显示 `note`、子节点列表（可点跳转）、相关 links；`Esc` 关闭；`aria-expanded` 同步。
- 逐层展开演示：按钮从 depth 0 依次展开到 3，每层 350ms，可暂停（演示用；reduced-motion 直接全展开）。

**技术实现要点**

- 不用 d3 也能做：`layoutTree(root, visibleNodes)` → `{nodes:[{id,x,y,w,h,depth,parent}], edges:[{from,to}], bounds}`；测宽用离屏 `<canvas>` 的 `measureText` 或临时 DOM（前者更快）。中文节点宽度 = `fontSize*label.length + padding*2` 估算 + 实测校正。
- SVG 线与 HTML 节点分层：`.map-canvas{position:relative}`；`svg#edges{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}`；节点 `position:absolute;left:0;top:0;transform:translate(var(--x),var(--y))`；世界容器统一 `transform: translate(panX,panY) scale(zoom)`（transform-origin 0 0），避免每个节点重复计算缩放。
- 节点是 `<button>`，键盘焦点天然可用；`aria-expanded` 标明折叠状态；`role="tree"` 仅在真正实现树键盘语义时使用，否则用普通按钮组 + 说明（避免错误的 ARIA 语义）。
- 导出：`__ppts.goto` 只用于「焦点节点」状态；静态图导出 BFS 展开全树后截屏；可选「导出 SVG」（拼一个独立 SVG 字符串，含线+文字；注意文字溢出与字体）。

**质检清单**

- [ ] 机检：节点 id 唯一；children 总节点 ≤ 60；`links` 的 from/to 存在；depth ≤4。
- [ ] 布局：同层节点 bounding box 不相交（≥8px gap）；连线起点/终点贴节点边缘中点；无节点出画（fit 生效）；`data-node-id` 与详情面板对应。
- [ ] 文字：label 超长时省略号 + `title` 全称；中文不斜体；详情面板长 note 可内部滚动而不撑破舞台。
- [ ] 折叠/展开后布局重算正确、无残影；`+N` 计数正确；FLIP 在 reduced-motion 下直接跳转。
- [ ] 键盘：Tab 可达每个节点；方向键移动符合空间直觉（至少左右=父子/兄弟）；Enter 折叠；Esc 关详情。
- [ ] 三态截图：初始（仅根+1层）、全展开、焦点+详情；打印/PDF 输出全展开静态树（隐藏控制条与详情）。
- [ ] 断网、无外链、无 emoji、图标全内联 SVG。

---

### 3.5 comparison-matrix（对比矩阵 / 选型决策）

**定位**：2–5 个方案 × 4–8 个评估维度，按权重算出总分与排序，并把「为什么选它 / 风险是什么」讲清楚。适合选型汇报、采购评估、方案 PK、竞品分析。

| 项 | 规格 |
|---|---|
| 触发信号 | 对比 / 选型 / 方案比较 / 优缺点 / 横向评测 / A vs B / 采购评估 / 决策矩阵 / 竞品对比 |
| 适用场景 | 技术选型、供应商评估、版本方案 PK、个人决策（租房/offer 对比）；投屏汇报 + 现场调权重 |
| 不适用 | 教育向并列演示（→flowchart 对比图）、多论点叙事（→slide-deck）、指标态势（→data-dashboard） |
| 与现有边界 | flowchart 的「对比图」是左右并排同节奏动画、无评分与结论；本形态的核心是**评分矩阵 + 权重 + 可复算结论**，权重改变时总分/排序实时重排；数据看板是「同一对象多指标」，对比矩阵是「多对象 × 多维度」 |

**区块与结构**

~~~text
#stage[data-form=comparison-matrix]
  ├─ header.cmp-head  # 标题 / 决策问题一句话 / 权重总计 & 重置按钮
  ├─ main.cmp-grid
  │     ├─ .criteria-col   # 维度行：维度名 + 权重滑块(0–5) + 权重% + 方向(↑高优/↓低优) + 口径
  │     ├─ .option-col × 2–5  # 方案列头：名称 + 一句话定位 + 总分(大) + 排名徽标
  │     ├─ .score-cell[data-option][data-criterion]  # 分值(1–5 pips/条) + 一句证据 + 来源角标
  │     └─ .total-row      # 加权总分条（可重排）+ 与第一名的差距
  ├─ aside.verdict-card  # 结论：推荐方案 + 3 条理由 + 2 条风险/前提 + 敏感度提示（权重变 X 会翻盘）
  └─ footer.cmp-foot     # 评分口径 / 权重来源（谁定的）/ 数据来源 / asOf
~~~

**数据 JSON（核心字段）**

~~~json
{
  "meta": {
    "title": "消息队列选型：Kafka vs Pulsar vs RocketMQ",
    "question": "现有团队 6 人、日增 2 亿条，选哪个最稳？",
    "lang": "zh-CN",
    "theme": "slate | paper | dark",
    "asOf": "2026-12",
    "sources": [{ "label": "官方基准", "url": "https://…" }]
  },
  "options": [
    { "id": "kafka", "name": "Kafka", "tagline": "生态最成熟", "color": "#2E7DFF" },
    { "id": "pulsar", "name": "Pulsar", "tagline": "存算分离", "color": "#8B5CF6" },
    { "id": "rmq", "name": "RocketMQ", "tagline": "国内实践多", "color": "#F59E0B" }
  ],
  "criteria": [
    { "id": "eco", "label": "生态与人才", "weight": 4, "better": "high" },
    { "id": "ops", "label": "运维成本", "weight": 5, "better": "low", "hint": "1=很低 5=很高" },
    { "id": "scale", "label": "弹性扩展", "weight": 4, "better": "high" },
    { "id": "cost", "label": "三年 TCO", "weight": 3, "better": "low" }
  ],
  "scores": {
    "kafka": { "eco": { "value": 5, "note": "社区与招聘市场最大" }, "ops": { "value": 3, "note": "需自建 ZK/KRaft 运维" }, "scale": { "value": 4 }, "cost": { "value": 2 } },
    "pulsar": { "eco": { "value": 3, "note": "人才稀缺" }, "ops": { "value": 4, "note": "组件多，排障门槛高" }, "scale": { "value": 5 }, "cost": { "value": 4 } },
    "rmq": { "eco": { "value": 4 }, "ops": { "value": 2, "note": "运维模型接近 Kafka 且中文资料多" }, "scale": { "value": 3 }, "cost": { "value": 2 } }
  },
  "verdict": {
    "recommended": "rmq",
    "rationale": ["运维人力只有 1.5 人，低运维权重最高", "未来弹性扩展需求一般，Pulsar 的扩展优势用不上"],
    "risks": ["生态招聘面比 Kafka 窄", "若 12 个月内日增超 10 亿需重新评估"],
    "sensitivity": "把「生态与人才」权重提到 5，Kafka 与 RocketMQ 并列第一"
  }
}
~~~

字段规则：`options` 2–5；`criteria` 4–8；`scores[*][*].value` 统一 1–5 整数（便于权重比较；原始成本类用 `note` 写明真实数值），"better" 控制「高分=好」还是「低分=好」→ 计算时统一转成 0–1 的得分（high: (v-1)/4；low: (5-v)/4）；权重 1–5 整数（默认；UI 用 range 1–5），最终 `weighted = Σ(weight_i * norm_i)/Σweight_i * 100`。`verdict.recommended` 必须与默认权重计算结果一致（机检）；`sensitivity` 可选但推荐。

**动效与交互规格**

- 入场（≤2s）：列头 stagger 80ms；单元格按列扫入（opacity 0→1，y 8→0）；「总分」条 `scaleX` 从 0 生长；排名徽标最后落定（pop 200ms）。总分数字 rAF 计数 600ms。
- 权重调整：拖动 range → `input` 实时重算总分/排名（rAF 合帧，避免每个 input 触发重排抖动）；总分条 200ms 过渡（FLIP 重排：记录旧 y → 换位 → 反向 translateY 过渡）。`reset` 按钮恢复默认权重。
- 单元格：hover/focus 显示 note 与来源（桌面 tooltip 或下方详情条）；点击列头高亮该列（其他列降透明度）；支持按维度临时排序（可选）。`aria-pressed` 状态。
- 键盘：`Tab` 顺序 = 权重滑块 → 列头 → 单元格；range 用 `←→`；`0` 重置；`1–5` 无操作保留给滑块；`Enter` 在列头=聚焦该方案。
- 响应式：1920×1080 舞台固定，宽表用单元格内换行/缩短 note（最多 2 行 + title）；若方案 4+ 或维度 7+，行高压缩规则写入 SKILL（列头 56px、行 72–88px、摘要字号 14px 下限）。
- 降级：reduced-motion 无 FLIP/无生长直接终态；无 View Transitions 时直接重排；打印导出默认权重下的静态矩阵 + 结论 + 附录（每格 note 列表）。

**技术实现要点**

- 计算：`norm(c,v)= c.better==='high' ? (v-1)/4 : (5-v)/4`；`total(opt)= Σ(w_c*norm)/Σw_c*100`（保留 1 位小数）；`rank` 按 total 降序，并列同名次（1,1,3 式）。
- 网格：`.cmp-grid{display:grid;grid-template-columns: 1.25fr repeat(N, 1fr)}`；首行=列头，首列=维度+权重；单元格为 `div`（非表格）但可加 `role="table"|"row"|"cell"` 或干脆用真实 `<table>`（更利于无障碍与打印；推荐 `<table>` + CSS grid 布局单元格内内容）。`position: sticky` 首行/首列不适用于固定舞台（舞台本身不滚动），不需要 sticky。
- 数据驱动 + `__ppts.setState({weights:{eco:5}, focusOption:'kafka'})`。
- 分数可视化：1–5 用 5 个 pip（实心/空心 SVG 圆点，`aria-label="4/5"`）或短条；不只靠颜色区分优劣，加「优/中/弱」文字标签（阈值写进 SKILL）。
- 代码规模：模板 400–550 行；纯 CSS+JS，无库。

**质检清单**

- [ ] 机检：`recommended` 与默认权重计算排名一致；权重合计/百分比显示正确；norm 公式对 better=low 的维度方向正确（抽 1 例手算核对）。
- [ ] 每个 score 有 note 或来源（事实性评分必须给依据；主观评分在页脚标注「团队共识，非客观测量」）。
- [ ] 权重调到极值（如某维度 5、其余 1）时排名重算正确、总分条与数字同步、不出现 NaN/负宽度。
- [ ] 并列名次显示正确；差距文案（「距第一 3.2 分」）计算正确。
- [ ] 单元格文字不溢出（title 兜底）、4 方案 × 8 维度不破版；`role/table` 语义可读；键盘全流程可用。
- [ ] 结论卡读起来有「理由 + 风险 + 敏感度」，不是只给一个赢家；静态终帧可直接截图汇报。
- [ ] reduced-motion / 打印 / 断网 全绿。

---

### 3.6 timeline（立体时间轴）

**定位**：一条可聚焦推进的时间轴——历史演进、版本路线图、项目里程碑、个人经历。焦点事件放大成卡，其余沿轴退后，有「纵深」但不做 3D 空间叙事。

| 项 | 规格 |
|---|---|
| 触发信号 | 时间轴 / 发展史 / 演进 / 里程碑 / 路线图 / 版本史 / 大事记 / 历程 |
| 适用场景 | 技术/行业演进、产品路线图（已发生+计划）、校史/项目史、个人履历；8–20 个事件 |
| 不适用 | 流程步骤（→flowchart）、项目计划甘特（不做）、时间轴教育动画（→flowchart 时间线子型） |
| 与现有边界 | flowchart 支持「时间线」但定位教育科普、节点连线全显示；本形态是**单轴镜头推进 + 焦点卡**的演示级版式（一次只看 1 个主事件 + 相邻 2–4 个），有时代色带与纵深；与 slide-deck 的区别是不翻页，而在同一轴上移动镜头 |

**区块与结构**

~~~text
#stage[data-form=timeline]
  ├─ header.tl-head   # 标题 / 副标题 / 时间跨度 / 播放按钮 & 速度(可选)
  ├─ main.tl-viewport # perspective 容器
  │     ├─ .tl-era-bands  # 时代色带（背景层，按 start/end 定位）
  │     ├─ .tl-rail       # 3D 倾斜的时间轴轨道 + 年份刻度
  │     ├─ button.tl-node[data-event-id] × N  # 轴上的节点（小圆点 + 年份）
  │     └─ article.tl-card.active # 当前焦点事件卡（放大在前）：日期/标题/摘要/impact 徽标/可选数据或 SVG/来源
  ├─ nav.tl-minimap   # 底部缩略轴：全部节点 + 当前窗口高亮 + 可点击/拖拽
  └─ footer.tl-foot   # 键盘提示（←→ 切换 · Space 播放/暂停 · Home/End） / 来源
~~~

**数据 JSON（核心字段）**

~~~json
{
  "meta": {
    "title": "从 1G 到 5G：移动通信三十年",
    "subtitle": "技术代际与关键节点",
    "lang": "zh-CN",
    "theme": "retro | blueprint | night",
    "sources": [{ "label": "ITU 里程碑", "url": "https://…" }]
  },
  "eras": [
    { "id": "g1", "label": "1G 模拟", "start": "1983", "end": "1991", "color": "#94A3B8" },
    { "id": "g2", "label": "2G 数字", "start": "1991", "end": "2000", "color": "#38BDF8" }
  ],
  "events": [
    {
      "id": "e1983",
      "date": "1983",
      "dateLabel": "1983",
      "title": "AMPS 商用",
      "summary": "首个模拟蜂窝系统在芝加哥商用，容量受限于模拟信道。",
      "era": "g1",
      "impact": 1,
      "tags": ["商用", "模拟"],
      "stat": { "label": "带宽", "value": "30 kHz/信道" },
      "source": "ITU"
    }
  ],
  "focus": { "window": 5, "autoplay": false, "dwellMs": 2600 }
}
~~~

字段规则：`events` 8–20 个且按时间升序（机检；`date` 用可排序字符串 `YYYY` 或 `YYYY-MM`）；`impact` 1–3（3=里程碑，卡更大、有光晕）；`era` 必须存在于 `eras`；`summary` ≤70 字；`stat` 可选（1 个数据点，保持克制）；`window` 3–7。

**动效与交互规格**

- 3D 版式：`.tl-viewport{perspective:1600px}`；`.tl-rail{transform:rotateX(58deg) ...}` 或给轴与节点 `translateZ` 分层（轨道在 z=-120，节点 z=0，焦点卡 z=+80）；无 three.js。**必须同时提供 2D 平面 fallback 样式**（reduced-motion 或 `:root[data-flat]` 时所有 `rotateX/translateZ` 归零，轴变为水平线）——3D 只做「纵深」，信息不依赖 3D。
- 镜头推进：active 改变时，轴 `translateX(-offset)` 缓动（`cubic-bezier(.16,1,.3,1)` 500ms），焦点卡做 `opacity + translateY + scale(0.96→1)` 300ms；离开的卡退到 z 后并降低透明度；用 `will-change: transform` 仅作用于运动中元素。**不用滚轮 hijack**（舞台本身不滚动）。
- 自动巡游（可选开关，默认关）：`Space` 或播放按钮开始，每 `dwellMs` 前进一个事件，到末尾停住；任意 key/click 停止；HUD 显示进度点。录制时可用（总时长 = N*dwellMs）。
- 交互：`←→` 上/下一事件（`Home/End` 首尾）；点击节点或 minimap 直接跳；节点是 `<button>`，`aria-current="step"` 标记当前；焦点卡可含 1 个链接/来源（按钮）；触控：水平 swipe ≥40px（仅在 `.tl-viewport` 上，排除卡片内可滚动区）。
- 降级：reduced-motion → 无推进动画、无自动巡游；3D 归零为 2D 轴；直接切卡。

**技术实现要点**

- 布局：事件沿轴等距或按年份比例（`--gap` 按窗口与节点数计算；若按年份比例，间隔过近则聚类）；轴宽 `max(1200, N*220)`；当前窗口 `[i-2, i+2]` 可见，其余 `display:none` 或 `opacity:0; visibility:hidden`（避免 DOM 过多影响性能，N ≤20 无所谓）；焦点卡位置固定于舞台中上部（不随轴移动），轴上节点只做高亮与位移。
- 节点与卡片的 DOM 不用 absolute 全轴定位：轴轨用 flex 排列节点（`transform: translateX(-i*step)` 更稳，避免手算 x）；minimap 用同一数据生成 N 个小点，active 高亮。
- `__ppts.goto(i)` / `__ppts.step(i)` 切事件；`pages` 为每个事件；hash `#e1983`。
- 代码规模：模板 350–500 行；CSS 约 280 行（含 2D fallback）；JS 约 160 行。

**质检清单**

- [ ] 机检：events 按 date 升序；era 引用合法；id 唯一；N∈[8,20]；summary 长度 ≤70。
- [ ] 每态截图（首/中/尾）：焦点卡不遮挡轴轨与相邻节点文字、日期不截断、minimap 当前窗口正确。
- [ ] 3D 态与 2D fallback 都可读（reduced-motion 打开 2D）；文字不因 rotateX 透视变得难以辨认（倾斜仅给轨道/节点装饰，卡面保持正对）。
- [ ] 自动巡游：到末尾停住、再按 Space 从头/停在末尾行为明确；任意交互可中止；计时器在切卡/重置时清理不叠加。
- [ ] 键盘可达、`aria-current` 正确；点击节点/缩略轴跳转一致；触控 swipe 不误触卡片内滚动。
- [ ] 来源与 `impact` 徽标正确；无 emoji/外链；断网/打印（打印输出全部事件列表）正常。

---

### 3.7 形态路由补丁（写进 `skills/ppts-html/SKILL.md` 的 8→14 表与判定树）

在入口 SKILL 的「形态路由」表增加 6 行，并加一段「先问载体再问内容」的判定：

| 新增形态 | 目录 | 触发信号 | 适用场景 |
|---|---|---|---|
| 滚动叙事长页 | `forms/scroll-story` | 滚动叙事 / 往下滑 / 长页 / 网页文章 / 深度长图（可滚动） | 阅读型报告、科普长文、年度回顾 |
| 数据看板 | `forms/data-dashboard` | 数据看板 / 大屏 / 仪表盘 / KPI / 经营分析 | 投屏大屏、周会汇报、监控总览 |
| 互动答题 | `forms/interactive-quiz` | 互动答题 / 随堂测 / 知识竞赛 / 选择题 | 课堂互动、培训考核、复盘自测 |
| 知识树 | `forms/mindmap` | 脑图 / 思维导图 / 知识树 / 概念层级 | 知识体系、课程大纲、方案拆解 |
| 对比矩阵 | `forms/comparison-matrix` | 对比 / 选型 / 方案比较 / 决策矩阵 | 选型汇报、采购评估、竞品 PK |
| 立体时间轴 | `forms/timeline` | 时间轴 / 发展史 / 里程碑 / 路线图 | 技术演进、项目历程、路线图 |

判定顺序（按「载体 → 交互 → 内容」）：

~~~text
用户要「读者自己往下读的长文」？ ──是→ scroll-story
要「现场投屏/录屏、翻页」？ ──是→ 按内容：讲论点 slide-deck / 讲原理 flowchart /
                                  讲协议 protocol-viz / 讲架构 arch-diagram /
                                  单屏多指标 data-dashboard / 多方案评分 comparison-matrix /
                                  多事件单轴 timeline / 层级树 mindmap
要「用户作答/计分」？ ──是→ interactive-quiz
要「卡片 3D 轮播/分步叙事」？ ──是→ card-theater
要「笔记体」？ ──是→ scholar-notes
要「成片级录屏」？ ──是→ video-shots（分镜轮换）/ phone-ui（手机系统）
「可编辑 PPT/PPTX」？ ──是→ skills/ppts-pptx
~~~

**冲突消歧规则（写进各 SKILL 的「与其它形态区隔」）**：

- 「时间线」既可能落 flowchart（教育动画）也可能落 timeline（演示级单轴）→ 依据：「要动画讲解过程/原理」→flowchart；「要展示发展史/里程碑并现场演示」→timeline。
- 「对比」可能落 flowchart（对比图）或 comparison-matrix → 依据：「并排动画讲原理」→flowchart；「要评分、权重、结论」→comparison-matrix。
- 「数据」可能落 data-dashboard 或 slide-deck → 依据：「一屏多图 + 筛选联动」→data-dashboard；「一页一个论点、数据是配图」→slide-deck。
- 「层级/结构」可能落 mindmap 或 arch-diagram → 依据：「纯层级树可折叠」→mindmap；「组件/边界/数据流/状态机」→arch-diagram。
- 「滚动」可能落 scroll-story 或 card-theater(scroll-3d-tilt) → 依据：「长文阅读/叙事」→scroll-story；「卡片 3D 聚焦展示」→card-theater。
- 「互动」可能落 interactive-quiz 或 slide-deck → 依据：「作答/计分/解析」→interactive-quiz；「点击展开/翻页」→slide-deck。

### 3.8 储备形态：resume-portfolio（个人简历 / 作品集）— 暂不立

- 触发信号：「简历 / 作品集 / 个人介绍页 / 求职 / portfolio」。
- 为什么先不做：与 slide-deck / scroll-story 重叠度高（可先由 scroll-story 的主题变体 `theme: resume` 承接）；真正做成独立形态需要 PDF A4 单页导出、打印分页、照片/作品图处理与隐私提示，属于另一条交付链。建议观察 1–2 个版本的真实请求后再立；若立：`skills/ppts-html/forms/resume-portfolio/`，区块 = 头部(姓名/一句话/联系方式) → 经历时间线 → 项目卡片(问题-方案-结果) → 技能矩阵 → 联系/二维码（内联 SVG 生成，不引库），导出 = A4 PDF + 可打印长页。

---

## 4. 现有 8 形态改进建议

### 4.0 全线共性（先统一，再逐形态）

| 编号 | 改进 | 现状依据 | 具体动作 | 验收 |
|---|---|---|---|---|
| G1 | **离线自包含清洗（P0）** | §1.2 的 18 个资产外链 Tailwind/FontAwesome/Swiper/Chart.js/图标字体 | 逐文件去掉 CDN：Tailwind→语义 CSS（只保留实际用到的 80–120 条规则，压缩后约 6–10KB）；图标→内联 SVG `<symbol>` sprite；Swiper→CSS 3D + 指针事件；Chart.js→手写 SVG | `qc_html.js` 外链扫描零违规；屏蔽网络后打开截图与联网一致 |
| G2 | **design-tokens 增补（P0）** | `skills/shared/design-tokens.md` 无以下条款 | 增加：① 动效时长令牌 `--dur-fast:180ms; --dur-base:320ms; --dur-slow:560ms; --ease-out:cubic-bezier(.16,1,.3,1); --ease-spring:cubic-bezier(.34,1.56,.64,1)`；② 全局 `@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}`（视频形态除外，需注明）；③ `:focus-visible{outline:2px solid var(--focus);outline-offset:2px}`；④ 打印模式约定；⑤ 安全边距与 16:9 舞台规则提升为跨形态硬条 | tokens 评审通过；各模板引用同一段 CSS |
| G3 | **数据块 + hash 路由（P1）** | 全资产 0 个内联 JSON、0 个 hash | 新形态强制 `#ppts-data`；老形态至少 `#p=n` / `#step=n` 同步（供深链与状态截图）；模板提供 `data-ppts-page` 属性 | hash 改变可跳到对应页/态；刷新后保持 |
| G4 | **无障碍底线（P1）** | 全 asset 仅 2 个文件含 `aria-`、1 个 `role="img"` | 每个形态 SKILL 的交付标准加：`lang="zh-CN"`、唯一 h1、信息型 SVG `role="img"`+`aria-label` 或 `<title>`、装饰图形 `aria-hidden="true"`、可交互元素为 `<button>`、键盘全流程可达、`aria-live` 用于步骤/判定 | 机检（缺 title/lang/alt 报警）+ 键盘走查 |
| G5 | **导出协议（P1）** | 导出脚本只认虚拟时钟；无统一钩子 | 全部模板暴露 `window.__ppts`（§5.2）；`@media print` 块写进模板 | `export_html.js` 可对任意形态逐页/多页导出 |
| G6 | **字体离线 fallback（P1）** | Google Fonts 为渐进增强但部分 fallback 不全 | 每个字体栈补系统兜底：手写体→`Kaiti SC, STKaiti, KaiTi, cursive`；衬线展示→`Songti SC, SimSun, serif`；链接统一 `display=swap` | 断网截图版式不塌、字重层级仍可辨 |
| G7 | **体积/代码预算（P2）** | slide-deck 要求 800–1500 行，资产 19–68KB | 写进各 SKILL：模板 ≤ 600 行、成片 ≤ 1200 行、单文件 ≤ 800KB；新形态单文件 ≤ 350KB（scroll-story ≤ 400KB） | 机检报告体积 |

### 4.1 slide-deck（翻页演示）

**现状**：5 个资产（`PPT-Generate-1..4.html` 19–50KB + `PPT-warm-paper-demo.html`）；SKILL 要求键盘/滚轮/点击翻页、元素依次缓入、每页 ≥1 图形元素。`PPT-Generate-1` 已含键盘、触控 swipe、自动播放、`aria-`、`prefers-reduced-motion`、`@media print`，是现有资产里最完整的一个；`warm-paper` 只有 4 页且脚本较简单。

| 优先级 | 改进 | 做法 |
|---|---|---|
| P0 | 多页打印/PDF 与 hash | 每页 `<section class="slide" data-ppts-page>`；`#p=n` 同步；`@media print` 展开所有页（见 §5.3 样例）；其余 4 个资产补齐 reduced-motion 与 print |
| P1 | **auto-animate（借 reveal）** | 相邻两页加 `data-auto-animate`，跨页同 `data-id` 元素做 FLIP：记录旧 rect → 切页 → 新 rect → 反向 `translate/scale` → 过渡到 0（约 40 行）；没有 `data-id` 时按「同文本内容」匹配（简化版，不必做 reveal 的完整匹配器）。用于「标题缩成小标题」「图表元素复用」两类高频场景 |
| P1 | **scroll view（借 reveal）** | `?view=scroll` 或工具栏按钮：`document.documentElement.dataset.view='scroll'`，CSS 去掉 `.slide` 的舞台绝对定位，改为线性文档流（每页 `min-height:100vh; scroll-snap-align:start`，`scroll-snap-type:y proximity`）；保留同一份 DOM 与页内动效；对「看完想自己读一遍」的场景非常实用 |
| P1 | **页内演讲者模式（自研，避 file:// 限制）** | 按 `S` 在**同页**切到 presenter 布局：左「当前页缩略（克隆当前 slide 节点或对同一节点缩放）+ 下一页缩略」，右「备注 + 计时器 + 页码」。备注写在 `<aside class="notes" hidden>` 里，presenter 模式才显示。用 `BroadcastChannel('ppts-presenter')` 可同步第二个窗口（可选；失败不报错），不强制 `window.open` |
| P1 | 触控/可访问性补全 | 所有 slide-deck 资产补 `aria-current="true"` 于当前页、`aria-live` 页码、左右区域按钮为 `<button>`；`handleSwipe` 逻辑统一（起始点须在舞台内、排除 `[data-no-swipe]`） |
| P2 | 概览网格 / 转场变体 | `O` 或 `Esc` 打开全页缩略网格（点击跳转）；`fade/slide/zoom` 三种转场由 `data-transition` 控制；可选 `data-autoplay` |

**参考伪代码（auto-animate 最小实现）**

~~~js
function goToSlide(next, animate) {
  const prevEl = currentSlide, nextEl = slides[next];
  if (animate && prevEl.dataset.autoAnimate === '' && nextEl.dataset.autoAnimate === '') {
    const ids = [...prevEl.querySelectorAll('[data-id]')].map(e => e.dataset.id);
    const old = {}; ids.forEach(id => { old[id] = prevEl.querySelector('[data-id="' + id + '"]').getBoundingClientRect(); });
    swapActive(prevEl, nextEl); // 仅切 active 类
    ids.forEach(id => {
      const el = nextEl.querySelector('[data-id="' + id + '"]'); if (!el) return;
      const nw = el.getBoundingClientRect();
      const dx = old[id].left - nw.left, dy = old[id].top - nw.top;
      const sx = old[id].width / nw.width, sy = old[id].height / nw.height;
      el.animate([
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ',' + sy + ')' },
        { transform: 'none' }
      ], { duration: 560, easing: 'cubic-bezier(.16,1,.3,1)' });
    });
  } else { swapActive(prevEl, nextEl); }
  currentSlide = next; location.hash = 'p=' + (next + 1);
}
~~~

**验收**：每页入口动画结束（≤2.5s）后截图；auto-animate 中间态（切页后 200ms）无重叠；`?view=scroll` 下无横向滚动；`S` 模式键盘可退出；PDF 页数 = 页数。

### 4.2 flowchart（流程原理图）

**现状**：5 个成片（MLP 67.9KB / RNN 57.5KB / LSTM 38.0KB / GRU 36.6KB / word2vec 34.4KB）；MLP 是「可交互训练模拟器」（canvas 粒子/损失曲线/权重可视化），与「自动播放 + 步进 + 重置」的标准流程并不完全一致；GRU/LSTM 引 Font Awesome；SKILL 要求默认暗色科技风、节点/箭头、播放/暂停/重置 + 每步说明。

| 优先级 | 改进 | 做法 |
|---|---|---|
| P0 | 去 CDN 图标 | GRU/LSTM 的 Font Awesome 换为内联 SVG；核对 MLP 的 canvas 属于「交互模拟」例外并写进 SKILL（建议红线 2 补充：可交互模拟器允许 canvas 仅用于粒子/曲线等非信息主体，信息主体仍用 SVG/CSS） |
| P1 | 统一步骤契约 | 所有原理演示按 `steps=[{id,label,caption,duration}]` 驱动；按钮：播放/暂停、上一步/下一步、重置、速度（0.5×/1×/1.5×）；说明文字用 `aria-live="polite"`；`__ppts.step(n)/time(ms)` 可定位 |
| P1 | 结论与出处 | 每个成片页脚加一句 takeaway + 来源（知识类内容目前多数只有标题）；首屏 3 秒内能看见「这是什么」 |
| P1 | 交互可及性 | hover 字段解释补 `:focus-visible` + `tabindex=0` 等价可达；reduced-motion 下保留手动步进、去掉自动播放 |
| P2 | 视觉 token 化 | 暗色底/节点渐变/信号光点/语义色抽成 `:root` 变量；箭头方向规则（源→目标）写入 references；所有成片共用同一控制条组件样式 |

**验收**：重置后状态干净（连点 5 次重置不叠加定时器）；自动播放到头停住；每步说明与图形同步；无 emoji/外链。

### 4.3 protocol-viz（协议可视化）

**现状**：8 个资产（tcp 37.9KB、ipv4-3d 21.7KB、switch-mac 25.3KB、router 19.5KB、ipv4 15.8KB、ppp 15.9KB、ethernet 14.3KB、HTTPS 13.5KB）；全部 Tailwind + Font Awesome 4.7，router/switch 另加 Chart.js；tcp 有 play/reset 按钮；SKILL 要求协议层语义色（物理灰/链路蓝/网络绿/传输橙/应用紫）全片锁定、自动播放+手动步进+重置、安全教育免责声明。

| 优先级 | 改进 | 做法 |
|---|---|---|
| P0 | 去 Tailwind/FA/Chart.js | 8 个文件重写样式层；`router/switch` 的 Chart.js 图换手写 SVG（柱/环形/线各一个内置函数）；图标（play/pause/reset 等）内联 SVG |
| P1 | 统一播放器与步骤 | 抽同一段 step-player（约 60 行）：play/pause、step、reset、speed；每步附说明（`aria-live`）；`__ppts.step/time`；按键 `Space/←→/R` |
| P1 | 字段 hover/focus 与移动端 | 字段说明同时支持 hover 与 focus；字段块最小宽度写进 SKILL，窄屏不挤压；3D 分解（ipv4_datagram-3d）在 reduced-motion/触屏下降级为平面分层 |
| P1 | 安全声明与出处 | 安全教育模式资产（攻击链/钓鱼/绕过）页底固定免责声明（SKILL 已有要求，核对资产是否落实）；每个协议页脚加 RFC/教材出处 |
| P2 | 语义色与图例 | 顶部或侧边固定协议层图例（色块+文字）；同一协议层在 8 个资产中锁同一 token |

**验收**：报文动画与说明文字同步（按 step 截图）；表格高亮行与路由匹配逻辑一致；无外链；重置后无残留报文；reduced-motion 可直接点步骤看终态。

### 4.4 arch-diagram（工程架构图）

**现状**：最成熟：`assets/template.html` 105KB（内联 gif.js + gif.worker 的 Blob worker，file:// 可用）、`renderers/` 5 类（architecture/workflow/sequence/dataflow/lifecycle）+ JSON schema + 校验；模板自带明暗主题切换（localStorage + prefers-color-scheme）、导出菜单（PNG 4×/JPEG/WebP/SVG/GIF/WebM/剪贴板）；4 条自查清单写进 SKILL；是全资产中唯一有 `role="img"` 的；仅依赖 Google Fonts。

| 优先级 | 改进 | 做法 |
|---|---|---|
| P0 | 可访问性补齐 | 根 SVG 加 `role="img"` + `<title>`/`<desc>`（取图标题 + 节点/边摘要）；图例/节点文字保持真实 `<text>`（现状已是，利于读屏）；工具栏按钮补 `aria-label`；schema 增加可选 `ariaSummary` 字段（由作者或渲染器生成） |
| P1 | 动效降级 | 流动动画（flowDash/animateMotion）在 reduced-motion 下暂停为静态箭头；导出 GIF/WebM 时仍按原速（录制出口不受影响，需把选择器限定为屏幕媒体查询） |
| P1 | 导出协议统一 | 模板加 `window.__ppts = {kind:'diagram', pages:[{id:'canvas',title}], setState({theme, exportView}), settle}`；`export_html.js` 可直接出单页 PDF/PNG；保留内建导出菜单 |
| P1 | 记录口径 | SKILL 里「npm install 仅 renderer 校验需要、生成的 HTML 永远零依赖」写得更醒目；LICENSE 与 tt-a1i/Archify 来源已在（保持） |
| P2 | schema/示例一致性 | 用现有 `test/` 做回归（本轮未运行）；为 `examples/*.json` 补「takeaway」可选字段并在图下方展示；字体链接加 `display=swap` |

**验收**：跑 SKILL 的 5 条自查清单 + `role="img"`/`aria-label` 机检；主题切换后 SVG 颜色全走 class（现有 Cardinal Rule 保持）；reduced-motion 静态截图无虚线飞流/圆点。

### 4.5 card-theater（3D 卡片剧场）

**现状**：6 个资产（15–20KB），5 种模板（scroll-3d-tilt、apple-aurora-track、coverflow-classic/watermark/focus）+ ai-vulnerability-showcase；全部 Tailwind CDN + Font Awesome；4 个 coverflow 用 Swiper 11（CDN）及其 coverflowEffect；SKILL 要求暗色科技风、玻璃拟态、3D 透视、模式切换插拔卡片、荧光笔、键盘/滚轮/点击导航、侧边栏同步。

| 优先级 | 改进 | 做法 |
|---|---|---|
| P0 | **重写为纯 CSS/JS coverflow（重点）** | 去掉 Swiper/Tailwind/FA。核心：容器 `perspective:1400px`；卡片绝对定位居中，按 `d = i - active` 计算 `transform: translateX(calc(var(--step) * d)) rotateY(calc(-32deg * d)) translateZ(calc(-140px * abs(d))) scale(calc(1 - .06 * abs(d)))`；`active` 卡片 `z-index:2; filter:none`，非选中 `filter: blur(2px) brightness(.6); opacity:.7`；过渡 `transform .6s cubic-bezier(.25,.8,.25,1), filter .4s`；JS 只维护 `active` 索引。`coverflow-watermark/focus` 的差异只改 CSS 变量与侧栏模板。 |
| P0 | 图标 inline | Font Awesome 图标（关闭/箭头/水印）换内联 SVG；水印大图标用放大 SVG |
| P1 | 交互补齐 | `pointerdown/up` 水平位移 ≥40px 切卡 + 拖拽跟手（拖动时实时更新 active 候选）；滚轮阈值 50（原 Swiper 配置）保留但用 `wheel` 被动监听 + 节流 350ms；`←→/Home/End`；卡片用 `<button>` 语义或 `role="group"` + `aria-current`；模式切换按钮 `aria-pressed` |
| P1 | 降级与性能 | `scroll-3d-tilt` 的鼠标跟随倾斜在触屏/reduced-motion 下关闭；reduced-motion 下卡片切换不做 3D 位移（直接淡入）；`backdrop-filter: blur(30px) saturate(150%)` 在低端机可能掉帧——SKILL 注明「卡片 ≤7 张、背景层不超过 2 层模糊」 |
| P2 | 数据/导出 | `contentData[]` 统一成 JSON 数据块；hash `#card=3`；`__ppts.goto` 支持模式切换态（`setState({mode:'tunnel'})`）供截图 |

**验收**：断网可用；3D 变换中间态（切换后 300ms）无卡片文字重影/遮挡；模式切换插拔后索引与侧栏一致；键盘/触控/滚轮三路都可用；荧光笔动画完整。

### 4.6 scholar-notes（手写笔记）

**现状**：Style A `template.html` 24.5KB（米黄横线纸+螺旋装订；`write-in` + IntersectionObserver）；Style B `template-journal.html` 37.3KB（皮革封面+金属环翻页；键盘←→）；SKILL 两条 P0（禁 emoji、内容页高度 ≤ 封面高度）；图标分别外链 unpkg 的 lucide-static`@latest` 与 jsDelivr remixicon；checklist 明确要求引入这两个 CDN——与入口红线冲突。

| 优先级 | 改进 | 做法 |
|---|---|---|
| P0 | 图标内联 | 只内联实际用到的 6–12 个图标：模板 head 末尾放一个 `<svg style="display:none"><symbol id="i-…">…` sprite，正文 `<svg class="icon"><use href="#i-…"/></svg>`。checklist 两行改为「图标全部来自内联 sprite；无任何图标字体 CDN」；删除 `lucide-static@latest`（未锁版本的额外风险） |
| P1 | 替代「内容页高度 ≤ 封面」硬规则 | 现有规则依赖作者手工压内容，极易破。做法：Style B 页容器 `min-height` 与封面一致 + 内容区 `overflow:auto` 仅作兜底；模板加运行时检测 `contentPage.scrollHeight > contentPage.clientHeight + 4` → 控制台警告 + 页面右上角显示「内容超出，请精简或拆页」，机检脚本读取该标志；同时 SKILL 给出「超页三步处理：删/并/拆」 |
| P1 | 字体离线 fallback | Kalam/Patrick Hand/Zeyada 断网会退到系统字体：字体栈补 `"Segoe Print", "Comic Sans MS", cursive`；Ma Shan Zheng 补 `"Kaiti SC", STKaiti, KaiTi, cursive`；在 SKILL 注明「手写感依赖联网，断网时接受退化为楷体」 |
| P1 | reduced-motion / print / lang | `write-in` 在 reduced-motion 下直接可见；`@media print` 隐藏装饰（咖啡渍/胶带）并保证分页不在页中截断；确认两模板 `lang="zh-CN"` |
| P2 | 细节一致 | flow 箭头用 `&#10142;` 字符（非 emoji，但不同系统字形不一）→ 改内联 SVG 箭头；`side-note` 位置在演示时校验不遮正文；Style B 的 `totalPages` 改为从 DOM 自动统计（避免手改不一致） |

**验收**：断网打开图标仍在；溢出检测在第 1 次超页时触发；Style A/B 各自三态截图（初始/写完/翻页）；checklist 全文与红线一致。

### 4.7 video-shots（电影化分镜）

**现状**：`assets/template.html` 18.6KB（黑场起手、虚拟时钟、HUD、WebAudio 六原语、`cues`、`camTo/camFocus`）；40 种风格卡片；安安 15 情绪 + 橘雪莉 20 情绪 webp（各约 140–225KB）；`scripts/shot.js` 可快进任意毫秒；SKILL 有 Token 纪律与交付标准；仅 Google Fonts；合规性最好的一支（与 phone-ui 同为虚拟时钟体系）。

| 优先级 | 改进 | 做法 |
|---|---|---|
| P0 | 导出协议接入 | `template.html` 加 `window.__ppts = {kind:'clock', pages:index 的分镜列表, time(ms), settle(), ready}`；`shot.js` 迁移为共享 `scripts/shot.js` 的一条策略（保留现有字符串替换法作为 `kind:'clock'` 实现） |
| P1 | 自动 lint | 新增 `scripts/lint_cues.js`（或并入 qc）：① 最后一个 cue 时间 ≤ `DUR-500`；② 字幕 `sub()` 行与 cue 顺序一致且有间隔 ≥300ms；③ `on()` 回调数 ≤ 60（超了建议拆页）；④ WebAudio cue 音量 ≤1.2；⑤ `DUR` 与文件内声明一致 |
| P1 | 字幕导出 | 从 cue 注释/字幕行生成 `.srt`（可选 `--srt`），方便后期剪辑对齐口播稿 |
| P2 | 共享底盘 | video-shots 与 phone-ui 的虚拟时钟/SFX/舞台 `fit()` 已有同源代码副本（18.6KB / 30.3KB 模板），存在漂移风险；抽到 `skills/ppts-html/shared/player-core.js` 作为「构建时内联源」（模板仍 cp 起步，但用脚本同步同一份核心），SKILL 注明「底盘只在 shared 改，模板同步生成」 |
| P2 | 可访问性 | HUD 按钮补 `aria-label`；字幕条加 `role="status"`；index 总览页键盘可达（卡片为 `<a>`/`<button>`） |

**验收**：DUR 准确（末 cue ≤ DUR）；任意毫秒截图可复现；导出协议可被 `export_html.js` 识别；index 可逐页打开。

### 4.8 phone-ui（手机系统 UI）

**现状**：`assets/template.html` 30.3KB；`assets/examples/kexue/` 8 镜头成片 + index（31–42KB/镜）；虚拟时钟 + phoneTo 3D 姿态 + 背景大字幕 11 种入场 + HUD 分段跳转；默认静音；SKILL 交付标准 12 条；仅 Google Fonts；合规。

| 优先级 | 改进 | 做法 |
|---|---|---|
| P0 | 导出协议接入 | 同 video-shots：`__ppts = {kind:'clock', pages:[{id:'shot-1',title}], time(ms)}`；HUD 图标按钮加 `aria-label` |
| P1 | 跨镜连续性自动化 | index/template 记录每镜「首帧姿态」与「末帧姿态」（`data-pose-in/out`），`qc_html.js` 或新脚本对比相邻镜是否一致（不一致报警但不阻断，由作者判断） |
| P1 | 文案与字幕 | 背景大字幕从 `cue` 中生成，而不是散落在画面层；用统一 `splitChars` 工具；每镜大字幕不得被手机遮挡（机检：与 `#phone` bounding box 相交面积=0，允许设计性叠压时加 `data-overlap-ok`） |
| P2 | 共享底盘 | 与 video-shots 共用 `shared/player-core.js`（见 4.7）；phone-ui 的 phoneTo/大字幕保留为自身层 |
| P2 | index 与录屏指引 | index 页补「逐镜打开 / 键盘提示 / 录屏参数 1920×1080」；README 性质说明放 SKILL 不放进资产 |

**验收**：HUD 分段进度点击跳转正确；空格暂停/R 重播/←→切镜；默认静音开启后音效正常；每镜 ≥2 次 3D 动作；收尾定格体面。

---

## 5. 导出与截图质检链

### 5.1 目标

1. **任一形态**都能导出：单页/多页 PDF、当前态 PNG、按页/按状态的批量 PNG、指定毫秒的定格帧；交互状态（quiz 已答、dashboard 筛选、comparison 改权重、timeline 第 n 个事件）都可复现截图。
2. **每次交付**一条命令得到机器报告：外链违规、emoji、缺 title/lang、超舞台/被裁/重叠、控制台错误、PDF 页数不符；人工只看截图做审美与内容判断。
3. **零依赖为基线**（Node ≥18 + 本机 Chrome/Edge），Playwright 仅在已安装时自动启用增强能力。

### 5.2 统一导出协议 window.__ppts（新增 skills/ppts-html/references/export-protocol.md）

~~~js
window.__ppts = {
  version: '1.0',
  kind: 'deck' | 'stage' | 'scroll' | 'clock' | 'diagram', // clock 为虚拟时钟形态
  pages: [{ id: 'p1', title: '封面' }],   // 多页/多步形态必填
  ready: Promise.resolve(),                // 字体与首屏完成
  goto(i, opts) {},                        // 0 基；opts.instant=true 直接到终态
  step(n) {},                              // 步进形态（flowchart/protocol-viz/timeline/quiz）
  setState(patch) {},                      // {theme, range, weights, picked, mode, ...}
  time(ms) {},                             // kind:'clock' 虚拟时钟快进
  settle() { return Promise.resolve(); },  // 等过渡/字体/布局稳定
  printMode(on) {}                         // 可选；也可只用 @media print
};
// hash 约定：#p=3（页）｜#s=2（步）｜#state=...（可选，截图/调试）
~~~

- 模板在 DOMContentLoaded 后读取 hash 定位（`#p=3` → `goto(2,{instant:true})`），监听 `hashchange`。
- 零依赖逐页截图因此可行：`chrome --headless --screenshot --window-size=1920,1080 --virtual-time-budget=8000 "file:///x.html#p=3"`。
- 未实现该协议的旧资产：`export_html.js` 退化为「整页单态」并输出 warning，不失败。

### 5.3 导出矩阵

| 目标 | 零依赖基线 | 可选增强（Playwright） | 备注 |
|---|---|---|---|
| 单页终态 PDF | `export_html.js --pdf`：临时副本注入 `@page{size:Wpx Hpx;margin:0}` + 隐藏交互条 + `--virtual-time-budget` | `page.pdf()`（仅 Chromium headless，`printBackground:true`） | **PDF 页面建议 1280×720 CSS px（=13.33in×7.5in）**；截图仍用 1920×1080 |
| 多页 deck PDF | 注入打印 CSS（每页一段、`break-after:page`），沿用现有命令 | `page.pdf` + 逐页切换 / `printMode(true)` | 校验 PDF 页数 = `__ppts.pages.length` |
| 逐页/逐状态 PNG | `file.html#p=n` / `#s=n` + `--screenshot --window-size=1920,1080` | `locator.screenshot()` 按舞台裁剪 | 命名 `<name>-p03.png`；并发 ≤2 个 headless（各自独立临时 profile） |
| 动效定格帧 | kind:'clock'：现有 `shot.js` 回拨 `startReal` 法；其它：`__ppts.time(ms)` 或 `#t=ms` | `screenshot({animations:'disabled'})` 快进有限动画 | 统一 `scripts/shot.js` 自动识别 `kind` |
| 滚动长页整页图 | 零依赖较难：预估 `scrollHeight` 作 `--window-size` 高度截图 | `fullPage:true` | 更实用的是分章截图：`#scene-id` 深链 + 视口截图 |
| 交互状态图 | hash `#state=…`；或 Playwright `evaluate(() => __ppts.setState({...}))` | 同左 | 模板为常用状态留别名（`#s=reviewed` 等） |
| SVG 矢量图 | arch-diagram 内建双主题 SVG；mindmap 可选导出 SVG | — | 保持 |
| GIF / WebM | arch-diagram 内建（gif.js inline / MediaRecorder） | — | 其它动态形态不做内建录制 |
| 视频成片 | 外部录屏（OBS/系统录屏，1920×1080） | — | 不在脚本内做 canvas 捕获（WebAudio/视频混合不可靠） |

**多页打印 CSS 样例（写进模板，或由导出脚本临时注入）**

~~~css
@media print {
  @page { size: 1280px 720px; margin: 0; }
  html, body { width: 1280px; height: auto; overflow: visible !important; background: #fff; }
  #stage, .deck { position: static !important; transform: none !important; width: 1280px !important; height: auto !important; }
  .slide, .page, [data-ppts-page] {
    display: block !important; position: relative !important; inset: auto !important;
    width: 1280px !important; height: 720px !important; break-after: page; page-break-after: always;
    opacity: 1 !important; visibility: visible !important; transform: none !important;
  }
  .slide:last-child, [data-ppts-page]:last-child { break-after: auto; }
  .hud, .controls, .toolbar, .toast, .progress, .no-print { display: none !important; }
  * { animation-duration: .01ms !important; transition-duration: .01ms !important; }
}
~~~

注意：用 `translate(-50%,-50%) scale(var(--s))` 的舞台模板，打印时必须重置 `left/top/transform` 并输出逻辑尺寸，否则现有 `export_html.js` 的 PDF 会裁切——这是新模板必带块。
**PDF 页数校验（零依赖）**：读 PDF 字节，统计 `/Type` 后接 `/Page`（排除 `/Pages`）的出现次数，与期望页数比对。

### 5.4 质检脚本设计：新增 skills/ppts-html/scripts/qc_html.js（零依赖）

~~~text
node skills/ppts-html/scripts/qc_html.js <page.html> [--states p1,p2] [--json qc.json]
                                          [--shot-dir _qc/] [--no-browser] [--strict]
~~~

**A. 静态扫描（无浏览器，任何资产可跑）**

| 检查 | 规则 | 级别 |
|---|---|---|
| 外链 | `<script src>`/`<link href>`/`<img src>` 指向非白名单（fonts.googleapis.com、fonts.gstatic.com、data:、#） | error |
| 体积 | 单文件 > 800KB（新形态 400KB） | warn/error |
| 缺 title/lang | `<title>` 空或含占位词（「改这里」「TODO」）；缺 `<html lang>` | error |
| emoji | Unicode Extended_Pictographic 出现在正文/属性（排除 title、注释；可用注释 `qc-allow-emoji` 豁免） | warn |
| 数据块 | 新形态缺 `id="ppts-data"` | error |
| 降级/打印 | 缺 `prefers-reduced-motion` 或缺 `@media print`（脚本内维护豁免名单） | warn |
| 外部图片 | `<img>` 非 data URI | error |

**B. 浏览器探针（零依赖：注入探针 + `--dump-dom`）**

复制页面到临时副本 → 在 `</body>` 前注入探针 → 用独立 profile 的 Chrome headless（`--virtual-time-budget=8000 --dump-dom`）加载 → 从 stdout 提取 `<script id="__qc_report" type="application/json">…` 的 JSON。探针在 load + `document.fonts.ready` + `__ppts.settle()` 后运行。核心片段：

~~~js
window.__qcErrors = [];
addEventListener('error', e => window.__qcErrors.push(String(e.message || e.error)));
addEventListener('unhandledrejection', e => window.__qcErrors.push('rejection: ' + String(e.reason)));
(function run() {
  var stage = document.querySelector('[data-ppts-stage], #stage, .stage, body');
  var sr = stage.getBoundingClientRect(), pad = 48; // 节点可加 data-bleed 豁免
  var R = { errors: window.__qcErrors, overflow: [], clipped: [], overlaps: [], misc: {} };
  var els = [].slice.call(document.querySelectorAll('h1,h2,h3,h4,p,li,span,button,td,th,.kpi,.label'))
    .filter(function (el) { return el.offsetParent !== null && el.innerText.trim() && !el.closest('[data-bleed]'); });
  els.forEach(function (el) {
    var r = el.getBoundingClientRect();
    if (r.left < sr.left + pad - 2 || r.right > sr.right - pad + 2 || r.top < sr.top + pad - 2 || r.bottom > sr.bottom - pad + 2)
      R.overflow.push({ cls: el.className, text: el.innerText.slice(0, 24), rect: [r.left|0, r.top|0, r.width|0, r.height|0] });
    if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2)
      R.clipped.push({ cls: el.className, text: el.innerText.slice(0, 24), sw: el.scrollWidth, cw: el.clientWidth });
  });
  for (var i = 0; i < els.length; i++) for (var j = i + 1; j < els.length; j++) {
    if (els[i].contains(els[j]) || els[j].contains(els[i])) continue;
    var a = els[i].getBoundingClientRect(), b = els[j].getBoundingClientRect();
    var w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > 4 && h > 4 && w * h > 64) R.overlaps.push([els[i].innerText.slice(0, 16), els[j].innerText.slice(0, 16), (w * h) | 0]);
  }
  R.misc.hScroll = document.documentElement.scrollWidth > innerWidth + 1;
  R.misc.h1 = document.querySelectorAll('h1').length;
  R.misc.lang = document.documentElement.lang;
  R.misc.title = document.title;
  var pre = document.createElement('script'); pre.type = 'application/json'; pre.id = '__qc_report';
  pre.textContent = JSON.stringify(R); document.body.appendChild(pre);
})();
~~~

- Node 侧解析 dump-dom 输出里的该 JSON；找不到节点时（版本差异）回退 Playwright（若已安装）或只出静态扫描结果。
- 多状态：分别加载 `#p=n`/`#s=n` 探测；或探针读 hash 后调 `__ppts.goto(i)`。
- 误报控制：全屏背景/装饰加 `data-bleed`；行内 `<span>` 兄弟不参与重叠检测；阈值 area>64；报告保留明细，`--strict` 才把 warn 升为失败。

**C. 截图矩阵（人看，可选出 contact sheet）**

| 形态 | 必截时刻/状态 |
|---|---|
| slide-deck | 每页终态（2.5s）；每页入场中段（800ms）；auto-animate 切换后 200ms |
| flowchart / protocol-viz | 每步完成态；自动播放中段 1–2 帧；重置后首帧 |
| arch-diagram | 亮/暗主题各 1 张；流动动画中段；导出菜单（可选） |
| card-theater | 首/中/末卡；模式切换后；scroll-3d-tilt 首屏 + 滚动中段 |
| scholar-notes | 首屏、写完态、Style B 中间翻页 |
| video-shots / phone-ui | shot.js 多时刻：0、30–45%、75–85%、DUR−200ms；每页 ≥3 张 |
| 新形态 | scroll-story：hero、每 scene 激活态、ending；dashboard：初始+筛选态；quiz：未答/答对/答错/结算；mindmap：初态/全展开/详情；comparison：默认权重+改权重；timeline：首/中/尾 |

拼图：临时 HTML 用 `<img>` 4 列网格拼 contact sheet 再截一张（或本机 ffmpeg/Pillow，可选）。

**D. 可选 Playwright 增强（检测到已安装才启用，不进交付物）**：`page.on('console'/'pageerror')` 捕获真实控制台错误；`page.pdf({printBackground:true, width:'1280px', height:'720px'})`；`locator.screenshot()`；`screenshot({animations:'disabled'})`；`fullPage:true`。不强制新增依赖，`await import('playwright').catch(() => null)` 探测。

**E. 报告与门禁**：输出 `_qc/<name>.qc.json`：`{file,size,static:{external,emoji,...},states:[{id,report}],shots:[],pdfPages,pass}`；终端摘要 `✓/✗ 外链0 · 溢出0 · 重叠0 · 错误0 · 页数 6/6`；交付前 error 级全 0、warn 逐条确认、截图逐张看；像素基线只做「同机同浏览器版本的变化提醒」，不作通过标准。

**F. 分期**：Phase 0（v2.3.4 补丁）：tokens 增补 + 抽 `shared/browser.mjs` + `qc_html.js` 静态扫描 + scholar checklist 修正 + 最致命 CDN 资产（card-theater coverflow 4 个、protocol-viz 8 个）重写 → 外链违规 18→0。Phase 1（v2.4.0）：`__ppts` 进 8 形态模板；`export_html.js` v2（多页 PDF/逐页 PNG/页数校验）；slide-deck auto-animate + scroll view + 页内演讲者；新形态 scroll-story / data-dashboard / interactive-quiz。Phase 2（v2.5.0）：mindmap / comparison-matrix / timeline；浏览器探针 + Playwright 可选；video-shots/phone-ui 共享 player-core；arch-diagram a11y。

---

## 6. 落地优先级与文件清单（照单施工）

### 6.1 必须改的现有文件

| 优先级 | 文件 | 改动 |
|---|---|---|
| P0 | `skills/ppts-html/forms/card-theater/assets/{scroll-3d-tilt,apple-aurora-track,coverflow-classic,coverflow-watermark,coverflow-focus,ai-vulnerability-showcase}.html` | 去 Tailwind/Font Awesome/Swiper；CSS 3D coverflow；内联 SVG；触控/键盘/降级 |
| P0 | `skills/ppts-html/forms/protocol-viz/assets/{tcp-visualization,HTTPS,ppp_frame,ethernet-frame,ipv4_datagram,ipv4_datagram-3d,router-routing-table,switch-mac-table}.html` | 去 Tailwind/Font Awesome（router/switch 另去 Chart.js）；统一 step 控制条；手绘 SVG 图 |
| P0 | `skills/ppts-html/forms/flowchart/assets/{GRU-Introduce,LSTM-Introduce}.html` | 去 Font Awesome；内联 SVG 图标 |
| P0 | `skills/ppts-html/forms/scholar-notes/assets/{template,template-journal}.html`、`references/checklist.md` | 图标 sprite 内联；删除 CDN 检查项；字体 fallback；溢出检测 |
| P0 | `skills/shared/design-tokens.md` | 补动效令牌/reduced-motion/focus/print/舞台豁免 |
| P1 | `skills/ppts-html/SKILL.md` | 形态路由 8→14；判定树；冲突消歧；交付段引用 qc/export 新脚本；红线 1 补「内联 vendored 库」口径 |
| P1 | `skills/ppts-html/scripts/export_html.js` | v2：识别 `__ppts`、多页 PDF、逐页 PNG、PDF 页数校验、PDF 默认 1280×720 |
| P1 | `skills/ppts-html/forms/slide-deck/SKILL.md` + 资产 | `data-ppts-page`、hash、print、auto-animate、scroll view、页内演讲者；补全 reduced-motion |
| P1 | 其余 7 形态 `SKILL.md` | 交付标准接入 `__ppts`、reduced-motion、A11y 底线、qc 命令 |
| P2 | `forms/video-shots/assets/template.html`、`forms/phone-ui/assets/template.html` | `__ppts` clock 钩子；共享 player-core 源 |

### 6.2 新增文件（建议命名）

~~~text
skills/ppts-html/references/form-contract.md          # §3.0 通用契约
skills/ppts-html/references/export-protocol.md        # §5.2 __ppts 协议与 hash 约定
skills/ppts-html/references/a11y-motion-baseline.md   # 可访问性与降级基线（或并入 form-contract）
skills/ppts-html/scripts/lib/browser.mjs              # findBrowser / freshProfile / runHeadless（从 shot.js、export_html.js 抽出）
skills/ppts-html/scripts/qc_html.js                   # 静态扫描 + dump-dom 探针 + 截图矩阵入口
skills/ppts-html/scripts/shot.js                      # 通用定格帧（kind:'clock' 走原逻辑）
skills/ppts-html/scripts/export_html.js               # v2（多页 PDF / 逐页 PNG / 页数校验）
skills/ppts-html/forms/scroll-story/{SKILL.md,assets/template.html,assets/example.html,references/patterns.md,schemas/scroll-story.schema.json}
skills/ppts-html/forms/data-dashboard/{SKILL.md,assets/template.html,assets/example.html,references/chart-recipes.md,schemas/dashboard.schema.json}
skills/ppts-html/forms/interactive-quiz/{SKILL.md,assets/template.html,assets/example.html,references/question-bank.md,schemas/quiz.schema.json}
skills/ppts-html/forms/mindmap/{SKILL.md,assets/template.html,assets/example.html,references/layout-and-nav.md,schemas/mindmap.schema.json}
skills/ppts-html/forms/comparison-matrix/{SKILL.md,assets/template.html,assets/example.html,references/scoring.md,schemas/comparison.schema.json}
skills/ppts-html/forms/timeline/{SKILL.md,assets/template.html,assets/example.html,references/timeline-patterns.md,schemas/timeline.schema.json}
~~~

### 6.3 每个新形态的 SKILL 提纲（统一 8 段）

~~~text
frontmatter（name/description/metadata，与现有 8 形态同风格）
# <形态名>（<英文 id>）
> 入口共享工作流与 design-tokens 引用
## 与其它形态的区隔（3–5 条「不是 X，而是 Y」）
## Step 1 · 参数与触发确认（信息充足直接生成）
## Step 2 · 数据 JSON（字段表 + 数量上限 + 校验规则；直接采用 §3.x 的 schema）
## Step 3 · 版式与区块（布局枚举 + 选择规则）
## Step 4 · 动效与交互规格（时序/键盘/触控/降级/导出钩子）
## 质检清单（机检项 + 人工项）
## 参考（template/example/patterns/schema 路径）
~~~

交付段统一命令：

~~~bash
node skills/ppts-html/scripts/qc_html.js "项目/X/index.html" --json "项目/X/_qc/qc.json"
node skills/ppts-html/scripts/export_html.js "项目/X/index.html" --pdf "项目/X/deck.pdf" --png "项目/X/cover.png"
node skills/ppts-html/scripts/export_html.js "项目/X/index.html" --all-pages "项目/X/_qc/pages" --width 1920 --height 1080
~~~

---

## 7. 风险与未决问题

1. **重写工作量**：清 CDN 涉及 18 个既有 HTML 资产（6 card-theater + 8 protocol-viz + 2 flowchart + 2 scholar-notes），coverflow 4 个与 protocol-viz 8 个 JS 逻辑较多，不能只删 link；建议分补丁发布；过渡期可在 SKILL 标注旧资产「需联网」，但不应长期保留。
2. **浏览器基线**：CSS scroll-driven 的 Firefox 支持到 159（2026-10-27 才进入 Baseline 新近可用）；View Transitions 需 Firefox 144+、Safari 18+；企业/旧浏览器必须走降级路径，不要把滚动驱动写成唯一实现。
3. **reveal.js 版本口径**：任务写 5.x，但最新为 6.0.2（2026-09-10）；6.0.0 为 breaking release（插件路径、npm 包结构、构建工具链变化）。本报告只借机制；若将来 vendored 片段必须锁具体版本号并记录来源。
4. **字体依赖**：离线时手写/衬线风格退化；SKILL 需写明「离线可读优先，风格为增强」。
5. **质检误报**：装饰元素会触发溢出/重叠报警；必须留 `data-bleed` / `data-overlap-ok` / `aria-hidden` 豁免，否则作者会关掉机检。
6. **PDF/打印**：舞台 transform、fixed、100vh 在打印时行为因浏览器而异；模板必须写打印 CSS 并在目标浏览器复验；`@page` 像素到 pt 的映射要抽检。
7. **quiz 防作弊边界**：答案在源码可见；SKILL 写明「不承诺防作弊，适合自测/练习/课堂互动」，正式考试需后端，不在 HTML 交付线范围。
8. **形态膨胀**：8→14 会拉长路由表；建议同时引入分组：阅读类（scroll-story/scholar-notes）、演示类（slide-deck/flowchart/protocol-viz/arch-diagram/card-theater/timeline）、数据类（data-dashboard/comparison-matrix）、互动类（interactive-quiz）、视频类（video-shots/phone-ui）；每季度复核低使用形态。
9. **未执行项**：按任务约束，本轮未运行任何构建/测试/安装/git 命令，未实际用 headless 浏览器验证资产运行表现；「违规」判定来自静态扫描与文档对照，浏览器支持与体积结论来自外部资料（2026-12-29 查询），落地前需在目标 DSH 环境与目标浏览器复验。
10. **待确认**：新形态是否需要 PPTX 导出？本报告假设 HTML 交付线只出 HTML/PDF/PNG；若需转 PPTX，成本远高于 HTML 且破坏交互性，需另评估。

---

## 8. 参考来源

> 以下 URL 均为 2026-12-29 调研时访问/检索；版本与体积来自 Bundlephobia、jsDelivr data API 的即时返回；仓库结论来自只读 grep/read。

**reveal.js**
- Scroll View（5.0.0 起，`view:'scroll'`、`scrollActivationWidth`、`?view=scroll`）：https://revealjs.com/scroll-view/
- Auto-Animate（4.0 起，`data-auto-animate` / `data-id`）：https://revealjs.com/auto-animate/
- Speaker View（`S` 键、备注、计时器；本地使用需本地 web server）：https://revealjs.com/speaker-view/
- Installation（basic setup 无需构建）：https://revealjs.com/installation/
- Releases（5.2.0/5.2.1/6.0.0/6.0.1/6.0.2 变更）：https://github.com/hakimel/reveal.js/releases
- Release API（6.0.0 breaking changes、6.0.2 修复）：https://api.github.com/repos/hakimel/reveal.js/releases?per_page=6
- npm 体积（reveal.js 6.0.2，118.7KB / 31KB gz）：https://bundlephobia.com/package/reveal.js
- dist 文件体积（reveal.js 118,912B；reveal.css 53,963B；theme/black.css 575,282B；plugin/notes 67,789B；plugin/highlight 920,644B）：https://data.jsdelivr.com/v1/packages/npm/reveal.js@6.0.2

**Slidev / Marp / impress.js**
- Slidev 导出（PDF/PPTX/PNG/MD/独立 HTML；CLI 导出依赖 Playwright；交互在导出文件中可能不可用）：https://cn.sli.dev/guide/exporting.html
- Slidev CLI（`slidev export --format html`；`build` SPA）：https://sli.dev/builtin/cli.md
- Marp CLI（Markdown → 静态 HTML/CSS、PDF、PPTX、图片）：https://github.com/marp-team/marp-cli
- Marpit 文档（纯 HTML/CSS 幻灯片、`scroll-snap-align`、JavaScript not required）：https://github.com/marp-team/marpit/blob/main/docs/inline-svg.md
- impress.js（v2.0.0 直链、CSS3 transforms）：https://github.com/impress/impress.js
- impress.js npm 体积（1.1.0，45.1KB / 12.2KB gz）：https://bundlephobia.com/package/impress.js

**滚动 / 过渡 / 动效**
- MDN CSS scroll-driven animations（`animation-timeline`、`scroll()/view()`）：https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll-driven_animations
- Web Platform Features Explorer：Scroll-driven animations 支持（Chrome 115 / Safari 26 / Firefox 159；2026-10-27 Newly Available；预计 2029-04-27 Widely Available）：https://web-platform-dx.github.io/web-features-explorer/features/scroll-driven-animations/
- caniuse：CSS scroll timeline：https://caniuse.com/css-scroll-timeline
- MDN View Transition API：https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API
- caniuse：View Transitions API (single-document)（Chrome 111+ / Safari 18.0+ / Firefox 144+；93.33% 全球用量）：https://caniuse.com/view-transitions
- Chrome for Developers：View Transitions 2025 更新（同文档过渡成为 Baseline 新近可用）：https://developer.chrome.com/blog/view-transitions-in-2025
- GSAP Pricing（GSAP 免费）：https://gsap.com/pricing/
- Webflow Updates：GSAP 100% free（2025 年 4 月底起）：https://webflow.com/updates/introducing-webflow-interactions-powered-by-gsap
- GSAP 插件体积（gsap.min.js 73,357B、ScrollTrigger.min.js 44,683B）：https://data.jsdelivr.com/v1/packages/npm/gsap@3.15.1
- Scrollama README（IntersectionObserver；2.0+ 用 position: sticky）：https://github.com/russellgoldenberg/scrollama
- Scrollama 体积（3.2.0，4.7KB / 2.1KB gz）：https://bundlephobia.com/package/scrollama
- The Pudding：Easier scrollytelling with position sticky：https://pudding.cool/process/scrollytelling-sticky/

**可视化/图形库体积与可行性**
- Lottie runtimes（dotLottie Web 播放器 35–37KB min+gz；Web Component 37KB）：https://docs.lottiefiles.com/en/runtimes/index.md
- lottie-web 体积（5.13.0，305.9KB / 76.8KB gz）：https://bundlephobia.com/package/lottie-web
- three 体积（0.187.0，742.3KB / 185.7KB gz）：https://bundlephobia.com/package/three
- ECharts 体积（6.1.0，1.11MB / 368KB gz）：https://bundlephobia.com/package/echarts
- ECharts 按需引入与 tree-shaking（SVGRenderer/CanvasRenderer 二选一）：https://apache.googlesource.com/echarts-doc/+/beadb8b06875ed6028a8106bac4874a6a17f3718/en/tutorial/tree-shaking.md
- D3 体积（7.9.2，280.9KB / 93.2KB gz）：https://bundlephobia.com/package/d3
- d3-hierarchy 体积（3.1.3，14.8KB / 5.8KB gz）：https://bundlephobia.com/package/d3-hierarchy
- Chart.js 体积（4.6.3，217KB / 73.6KB gz）：https://bundlephobia.com/package/chart.js
- Swiper 体积（14.5.0，67.3KB / 20.6KB gz）：https://bundlephobia.com/package/swiper
- Mermaid 体积（13.0.0，入口 284.9KB / 104.9KB gz，另有多分块）：https://bundlephobia.com/package/mermaid
- Mermaid 浏览器渲染 API（`mermaid.run()`/`mermaid.render()`）：https://mermaid.js.org/config/usage.html
- D2 文档（CLI 编译 SVG）：https://d2lang.com/
- @terrastruct/d2 体积（0.3.0，WASM 包装 5.42MB / 4.02MB gz）：https://bundlephobia.com/package/@terrastruct/d2

**导出 / 截图 / 无头浏览器**
- Chrome Headless CLI 参考（`--print-to-pdf`、`--screenshot`、`--virtual-time-budget`）：https://developer.chrome.com/docs/automation-and-testing/headless-cli
- Playwright Page API（`page.pdf()` 仅 Chromium headless，`printBackground`/`width`/`height`）：https://playwright.dev/docs/api/class-page#page-pdf
- Playwright screenshot 选项 `animations: "disabled"`（有限动画快进到完成、无限动画取消）：https://playwright.dev/docs/api/class-page#page-screenshot
- Slidev 导出（Playwright 渲染链、`--with-clicks`）：https://sli.dev/guide/exporting

**scrollytelling 案例与无障碍**
- NYT Snow Fall（2012）：https://www.nytimes.com/projects/2012/snow-fall/index.html
- Apple iPhone 产品页（滚动驱动固定画布/序列帧的观察对象）：https://www.apple.com/iphone/
- Stripe 首页（滚动/画布动效的观察对象）：https://stripe.com/
- WCAG 可访问图表指南（role="img" + 可访问名；复杂图表提供文本/表格替代）：https://wcagrules.com/guides/accessible-charts
- Chrome Modern Web Guidance：Accessibility（非装饰 SVG 用 `<title>`/`aria-label`；复杂图提供语义数据表）：https://developer.chrome.com/docs/modern-web-guidance/guides/accessibility/accessibility

**仓库内只读依据**
- `skills/ppts-html/SKILL.md`、`skills/shared/design-tokens.md`、`skills/ppts-html/forms/*/SKILL.md`（8 份）
- `skills/ppts-html/forms/video-shots/scripts/shot.js`、`skills/ppts-html/scripts/export_html.js`、`forms/{video-shots,phone-ui,scholar-notes}/references/*.md`
- 资产 HTML 的 grep 实测（外链、reduced-motion、aria、JSON、hash、print 统计见 §1.2）；`package.json`（version=2.3.3）

---

*报告完。本轮仅写入本文件：`plans/2026-12-29-v2.3.3-upgrade/03-research-html.md`。*
