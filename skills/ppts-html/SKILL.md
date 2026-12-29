---
name: super-ppts-html
description: >
  HTML 在线演示交付线统一入口：把内容做成浏览器直接打开的单文件 HTML 演示。
  11 种形态——翻页演示(slide-deck)、流程原理图(flowchart)、网络协议可视化(protocol-viz)、
  工程架构图(arch-diagram)、3D 卡片剧场(card-theater)、手写笔记(scholar-notes)、
  电影化分镜(video-shots)、手机系统 UI(phone-ui)、滚动叙事长页(scroll-story)、
  数据看板大屏(data-dashboard)、课堂互动答题(interactive-quiz)。用户提到任何
  「HTML 演示/动画网页/可视化页面/演示动画」类需求时，先按本入口路由形态，再进入对应形态技能。
metadata:
  short-description: 设计并交付浏览器即开的单文件 HTML 演示
  category: design
  tags: [html, presentation, animation, visualization, slides, diagram]
---

# HTML 交付线（super-ppts-html）

HTML 是在线 PPT 的一种交付形态：产物是**单文件自包含 HTML**，浏览器直接打开
即交付，无需任何服务。你负责选对形态、锁好风格、把完成度做到可直接全屏
录屏或投屏演示。

## 路径与 cwd 基准（所有形态通用）

- `<ppts-html 根>` = `skills/ppts-html`（相对插件包根）。在仓库根执行命令时把占位符替换为 `skills/ppts-html`；在任意目录执行时写绝对路径。
- 脚本统一写法：`<ppts-html 根>/scripts/qc_html.js`、`<ppts-html 根>/scripts/export_html.js`、`<ppts-html 根>/forms/video-shots/scripts/shot.js`。**不要**写 `scripts/...`、`../video-shots/...` 这类取决于 cwd 的相对路径。
- 模板一律 `cp` 到你的输出目录再改（如 `项目/XXX/index.html`），不原地改模板；命令里的 `<输出目录>` 指你为项目创建的目录。

## 形态路由（先定形态，再动工）

| 形态 | 目录 | 触发信号 | 适用场景 |
|---|---|---|---|
| 翻页演示 | [forms/slide-deck](forms/slide-deck/SKILL.md) | PPT 演示 / 幻灯片 / slides / 翻页 | 视频科普、技术讲解、教学 |
| 流程原理图 | [forms/flowchart](forms/flowchart/SKILL.md) | 流程图 / 概念图 / 原理演示 / 神经网络可视化 | 教育科普，算法与模型原理 |
| 协议可视化 | [forms/protocol-viz](forms/protocol-viz/SKILL.md) | 网络协议 / TCP 握手 / 数据报 / 路由 | 协议结构与交互过程演示 |
| 工程架构图 | [forms/arch-diagram](forms/arch-diagram/SKILL.md) | 架构图 / 时序图 / 状态机 / 数据流 / Mermaid | 工程级技术图，需导出 PNG/SVG/GIF/WebM |
| 3D 卡片剧场 | [forms/card-theater](forms/card-theater/SKILL.md) | 卡片轮播 / Coverflow / 分步讲解 | 叙事式分步展示、模式对比 |
| 手写笔记 | [forms/scholar-notes](forms/scholar-notes/SKILL.md) | 学霸笔记 / 手写笔记 / 网页笔记 | 手写本风格学习笔记、漏洞分析 |
| 电影化分镜 | [forms/video-shots](forms/video-shots/SKILL.md) | 分镜 / 每镜头一个 HTML / 视频演示动画 | 视频成片级演示（角色立绘体系） |
| 手机系统 UI | [forms/phone-ui](forms/phone-ui/SKILL.md) | 手机 UI 演示 / 手机录屏 / 锁屏通知 | 产品演示做成「真手机录屏」 |
| 滚动叙事长页 | [forms/scroll-story](forms/scroll-story/SKILL.md) | 滚动叙事 / 往下滑 / 长页 / 网页文章 / 深度长图（可滚动） | 阅读型报告、科普长文、年度回顾 |
| 数据看板大屏 | [forms/data-dashboard](forms/data-dashboard/SKILL.md) | 数据看板 / 大屏 / 仪表盘 / KPI / 经营分析 | 投屏大屏、周会汇报、监控总览 |
| 课堂互动答题 | [forms/interactive-quiz](forms/interactive-quiz/SKILL.md) | 互动答题 / 随堂测 / 知识竞赛 / 选择题 | 课堂互动、培训考核、复盘自测 |

**判定顺序（载体 → 交互 → 内容）**：

```text
要「读者自己往下读的长文」？ ──是→ scroll-story
要「现场投屏/录屏、翻页」？ ──是→ 按内容：讲论点 slide-deck / 讲原理 flowchart /
                                   讲协议 protocol-viz / 讲架构 arch-diagram /
                                   单屏多指标 data-dashboard / 卡片 3D 分步 card-theater /
                                   笔记体 scholar-notes
要「用户作答/计分/解析」？ ──是→ interactive-quiz
要「成片级录屏」？ ──是→ video-shots（分镜轮换）/ phone-ui（手机系统）
「可编辑 PPT/PPTX」？ ──是→ 改走 PPTX 线（skills/ppts-pptx）
```

**冲突消歧**：数据——「一屏多图 + 筛选联动」→ data-dashboard，「一页一个论点、数据是配图」→ slide-deck；滚动——「长文阅读/叙事」→ scroll-story，「卡片 3D 聚焦」→ card-theater；互动——「作答/计分/解析」→ interactive-quiz，「点击展开/翻页」→ slide-deck；原理 vs 架构——教育/视频向 → flowchart，工程/文档向、可导出 → arch-diagram；协议层级/交互 → protocol-viz；笔记体 → scholar-notes。

## 共享工作流（四步，各形态 SKILL.md 在此骨架上细化）

### Step 1 · 参数收集

主题内容 / 受众与场景 / 页数或时长 / 主题或模板 / 语言 / 交付物（HTML 单文件，是否附 PDF/PNG）。**信息充足直接生成，不追问**；缺关键项才问（每次最多一轮，给出推荐默认值）。

### Step 2 · 主题、结构与数据锁定

- 按形态选模板/主题（各形态有内置主题表、模板表或风格卡）；
- 重形态（video-shots / phone-ui / arch-diagram）先出**结构表**（分镜表 / 图类型 + JSON 纲要）给用户确认再动工；相邻单元风格不重复；同一实体全片锁同一颜色。
- **数据与呈现分离**：内容集中进内联 JSON 数据块（`<script type="application/json" id="ppts-data">`），渲染器读它生成 DOM/SVG；`file://` 下禁止 `fetch()`/XHR 读本地 JSON。老形态/模板驱动形态至少把数据集中一处并给关键节点加 `data-*` 钩子、给页/步加 `data-ppts-page`，便于替换与机检。
- **深链约定**：`#p=n`（页，1 起）｜`#s=n`（步）｜`#t=ms`（虚拟时钟时刻）；页面加载时读 hash 定位并监听 `hashchange`，刷新后保持当前页/步。

### Step 3 · 生成

- 模板驱动的形态：从**合规基座** `cp` 起步，只读标记区域（**Token 纪律**：不通读大模板与成片，按行号窗口读 ≤80 行）；
- 全新写的形态：单文件内联全部 CSS/JS/SVG；不用 `<script type="module" src>` 或外部 import；不 `fetch()` 本地资源；
- 动效时长、reduced-motion、focus、打印、色板、图标等共享约束见 [../shared/design-tokens.md](../shared/design-tokens.md)；
- **window.__ppts 导出协议**：交付页暴露 `window.__ppts = { version, kind, pages: [{id, title}], ready, goto(i, opts), setState(patch), settle(), time(ms) }`（`time` 仅 `kind:'clock'` 虚拟时钟形态）；`goto` 0 基、`opts.instant=true` 直达终态；`setState` 覆盖主题/筛选/作答等交互态；`settle()` 返回 Promise 等过渡稳定。逐页截图、状态截图与导出脚本只依赖此协议；hash 定位必须与 `goto` 行为一致。字段与降级约定见 [references/export-protocol.md](references/export-protocol.md)；未实现协议的老资产退化为整页单态（导出脚本给 warning，不失败）。

### Step 4 · 验收与交付

质检链（零依赖 Node ≥18 + 本机 Chrome/Edge）：

```bash
# 机检：外链/emoji/reduced-motion/溢出重叠/缺 title·lang 扫描（error 全 0、warn 逐条确认）
node <ppts-html 根>/scripts/qc_html.js "<输出目录>/<页面>.html" --json "<输出目录>/_qc/qc.json"
# 无头截图：虚拟时钟形态可快进到任意毫秒；非时钟形态用 #p=n / #s=n 深链逐页截
node <ppts-html 根>/forms/video-shots/scripts/shot.js "<输出目录>/<页面>.html" 6000 "_qc/t6s.png"
# 导出静态 PDF / PNG（终态；动效页要指定时刻的帧仍用 shot.js）
node <ppts-html 根>/scripts/export_html.js "<输出目录>/<页面>.html" --pdf "<输出目录>/deck.pdf" --png "<输出目录>/cover.png"
# 逐页/逐状态 PNG：读 window.__ppts.pages；--page N 可先挂 #p=N 再导出；PDF 可加 --width 1280 --height 720 便于入 PPT/打印
node <ppts-html 根>/scripts/export_html.js "<输出目录>/<页面>.html" --all-pages "<输出目录>/_qc/pages" --width 1280 --height 720
```

- 人工复核：**终态静帧可读、无重叠遮挡、无滚动条穿帮、中间态不穿帮、结尾有定格**；逐项过形态交付前 checklist；视频形态最后完整播一遍听音效节奏。
- 交付：文件路径 + 每页/每镜一句话摘要 + 询问调整意向。

## 资产合规分级

交付物必须零外链（红线 1）。仓库资产分两级，`cp` 前先查此表：

| 分级 | 含义 | 资产（相对 `forms/`） | 用法 |
|---|---|---|---|
| **合规基座**（可直接 cp） | 零外链、仅 Google Fonts（离线可降级）；图标为内联 SVG | `slide-deck/assets/*.html`（`PPT-Generate-3.html` 含 18 处 emoji 图标，属历史示例：须先把 emoji 换成内联 SVG 再用，其余可直接 cp）；`flowchart/assets/{MLP,RNN,LSTM-Introduce,GRU-Introduce,word2vec}.html`；`arch-diagram/assets/template.html`（+ 内联 `gif.js`/`gif.worker.js`）；`scholar-notes/assets/{template,template-journal}.html`；`video-shots/assets/template.html`、`characters/`；`phone-ui/assets/template.html`、`examples/kexue/`；`scroll-story` / `data-dashboard` / `interactive-quiz` 的 `assets/template.html` | 直接 cp 到输出目录起步 |
| **仅参考**（含 CDN） | 依赖外部 CDN，断网即样式崩坏/图标消失/轮播失效 | `card-theater/assets/` 六个（`scroll-3d-tilt`、`apple-aurora-track`、`coverflow-classic`、`coverflow-watermark`、`coverflow-focus`、`ai-vulnerability-showcase`：Tailwind Play CDN + Font Awesome 6.4.0，后四个另加 Swiper 11）；`protocol-viz/assets/` 八个（`HTTPS`、`ppp_frame`、`ethernet-frame`、`ipv4_datagram`、`ipv4_datagram-3d`、`tcp-visualization`、`router-routing-table`、`switch-mac-table`：Tailwind Play CDN + Font Awesome 4.7.0，router/switch 另加 Chart.js 4.4.8） | 只作版式/交互参考。**交付前必须内联化或改用合规基座**：Tailwind → 语义 CSS；图标字体 → 内联 SVG；Swiper → CSS 3D + 指针事件；Chart.js → 手绘 SVG；未处理不得交付（各文件顶部有 `⚠ 非离线合规示例` 注释） |

## 全线硬性红线

1. 单文件自包含、零外链：CSS/JS/SVG 全内联；外部资源仅允许 Google Fonts（渐进增强，`display=swap`，断网可降级）。禁止外链 CSS/JS 框架、图标字体或外部图片；确需内联 vendored 库时 ≤1 个、≤150KB、带 LICENSE 并在交付说明登记。
2. 图形用 CSS/SVG 绘制；图标一律内联扁平 SVG——**禁 emoji 作图标、禁真实品牌商标**。**颜文字/文本符号不是图标**：教学/二次元演示可作文本装饰，但不得替代图标或按钮/步骤标记。
3. 不使用外部 CSS/JS 框架（arch-diagram 已内联的导出库除外）。
4. 动效元素有入有出（或定格）；重要信息在终态静帧里依然可理解。
5. 1920×1080 或 16:9 舞台自适应全屏；阅读型长页 scroll-story 是显式例外（分屏/scroll-snap，无横向滚动条穿帮）。
6. 每个形态都必须有 `prefers-reduced-motion` 降级（淡入/直切）、`:focus-visible` 可见焦点、`@media print` 舞台回文档流（见 shared/design-tokens.md）。

## 交付前公共 checklist（各形态 checklist 之外的底线）

- [ ] 零外链：仅 Google Fonts（`display=swap`）且断网可降级；无 CDN 框架/图标字体
- [ ] 无 emoji 作图标；图标为内联扁平 SVG；颜文字仅文本装饰
- [ ] 终态静帧可读：动画结束/最后一帧/最后一页的静止画面信息完整
- [ ] 无重叠遮挡、无滚动条穿帮（终态与动画中间态均检查）
- [ ] `prefers-reduced-motion` 降级为淡入/直切，自动播放停用或可手动步进
- [ ] hash 深链可用（`#p=n` / `#s=n` / `#t=ms`），刷新保持当前状态；`window.__ppts` 可被导出脚本调用
- [ ] `qc_html.js` 机检 error 全 0、warn 已逐条确认；截图逐张看过

## 参考索引

- 共享设计 token：[../shared/design-tokens.md](../shared/design-tokens.md)
- 导出协议：[references/export-protocol.md](references/export-protocol.md)
- 质检脚本：`<ppts-html 根>/scripts/qc_html.js`；导出脚本：`<ppts-html 根>/scripts/export_html.js`；定格帧脚本：`<ppts-html 根>/forms/video-shots/scripts/shot.js`
- 各形态技能：`forms/<name>/SKILL.md`（输入参数表、主题/模板表、Step 1–4、交付前 checklist、参考索引）
- Prompt 模板：`forms/slide-deck/references/prompts.md`、`forms/flowchart/references/prompts.md`、`forms/protocol-viz/references/prompts.md`、`forms/card-theater/references/prompts.md`
- 其他形态参考件：`forms/arch-diagram/{schemas,examples,renderers}/`、`forms/scholar-notes/references/`、`forms/video-shots/references/`、`forms/phone-ui/references/`
