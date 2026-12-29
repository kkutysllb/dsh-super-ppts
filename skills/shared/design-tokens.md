# 共享设计 Token（PPTX / HTML 双线共用）

跨交付线的底线，各形态可加码不可突破。HTML 舞台基准 1920×1080，**1pt = 2px @1920 舞台**（PPTX 13.333in=960pt ↔ HTML 1920px）；两侧字号下限各按自身单位判断，不互相套数。

## 字体

| 用途 | HTML 字体栈（拉丁在前、CJK 逐字回落） | PPTX（单字体名，无字体栈） |
|---|---|---|
| 中文正文 | "Inter", "Noto Sans SC", "Source Han Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif | 微软雅黑 / 苹方（交付说明写清目标机缺失回落） |
| 衬线/展示 | "Source Serif 4", "Noto Serif SC", "Songti SC", "SimSun", serif；手写 "Kalam", "Ma Shan Zheng", "Kaiti SC", KaiTi, cursive | 思源宋体 CN / 宋体；手写体仅封面（如 Ma Shan Zheng） |
| 等宽/代码 | "JetBrains Mono", "Cascadia Mono", Consolas, monospace | Consolas |

- Google Fonts 只作渐进增强（`display=swap`），断网必须回落到系统字体且版式不塌；手写形态断网退化为楷体要接受。
- 商用需授权（方正/汉仪等）；优先 SIL OFL：思源/Noto、得意黑、霞鹜文楷、Inter、IBM Plex。字体嵌入不是跨端保证。

## CJK 排版（双线红线）

- **中文禁用 italic/斜体**（伪斜体是机械倾斜）：强调用**字重、颜色、下划线或背景色**；HTML 加 `font-synthesis: none` 防伪斜/伪粗。
- **字重层级 ≤ 3 档**：微软雅黑只有 300/400/700（无 600）——PPTX 只用 400/700；HTML 用思源黑体/Noto Sans SC 体系才可用 400/500/700（苹方 600 仅限 macOS，须注明平台）；标题与正文至少差 2 档，同一 deck 不混用两套档位。
- **中西文混排**：按 clreq 留约 **1/4 汉字宽**，不手敲空格——HTML 优先 `text-autospace: normal` + 西文/数字包 `.latin` span（`margin-inline: .06em`）回退；PPTX 开「自动调整中文和西文之间的间距」。数字/代号用西文字体栈，表格加 `font-feature-settings: "tnum"`。
- **避头尾**：行首禁 `，。、；：？！）》」』】〕…—～·`，行尾禁 `（《「『【〔￥$`；连续标点（如」。」）优先改写断句。HTML `line-break: strict; word-break: normal; overflow-wrap: anywhere`；PPTX 无法引擎级控制，**靠逐页渲染复核并改写文案**。
- **标点与数字国标**：标点按 GB/T 15834-2011（省略号「……」用两个 U+2026、破折号「——」用两个 em dash，不用「。。。」或「--」）；数字按 GB/T 15835-2011（千分位统一、0.46 不写 .46、年份不简写）。标题/轴标签/图例/按钮不加句末标点（设问页除外）。
- **行距**（单位不同，别混）：HTML `line-height` 长文 1.6–1.8、卡片/表格 1.5–1.6、标题 1.2–1.3；PPTX 用「**倍行距**」正文 1.15–1.35、标题 0.95–1.1（微软雅黑单倍≈1.3em），**不用固定值**（字体回落会被裁切）。
- 竖排、装饰性假书法体、全角数字一律不用（手写风形态除外）。
- PPTX 侧落地（`a:ea` 东亚字体、倍行距、避头尾改写、字体回退矩阵）见 [pptx-cjk-typography.md](../ppts-pptx/references/pptx-cjk-typography.md)。

## 字级与投影可读性

| 角色 | HTML@1920（px） | PPTX（pt） |
|---|---|---|
| 封面主标题 | 88–112 | 44–56 |
| 页面主标题 H1 | 56–72 | 28–36 |
| 小节标题 H2 | 40–48 | 20–24 |
| 卡片标题 H3 | 32–36 | 16–18 |
| 正文基准 | 32–36 | 16–18 |
| 正文密集/附录下限 | 28 | 14 |
| 辅助/图注 | 22–26 | 11–13 |
| 来源/脚注/法务 | 20–22 | 10–11 |

- **HTML 16px ≠ PPTX 14pt**：1920 舞台上 16px≈8pt，只能当法务/脚注；投影正文下限 28px（密集/附录）、基准 32–36px；PPTX 正文 16–18pt，14pt 仅密集/附录。
- 展示标题:正文 ≥ 1.8:1；全套字号层级 3–4 级封顶；正文行宽 ≤28–32 汉字；两侧大字幕（video-shots / phone-ui）≥48px。
- 场地：录屏/小会议室正文 16–18pt，教室 18–22pt，礼堂 20–24pt；交付前缩到 30% 看主信息仍可辨。

## 色彩

- 对比度：正文 ≥ 4.5:1、大字（≥24px 或 18pt 粗体）≥ 3:1、图形/控件边界 ≥ 3:1（WCAG 1.4.3 / 1.4.11）；深色主题用近黑/近白端值，在渲染结果上检查。
- 语义色：红=风险/下降/警示、绿=达成/增长/安全、蓝=信息/链接、橙=进行中/待办、紫=技术/代码；同一含义全片锁色，**语义色不可当装饰色**；相邻页/镜头不重复同配色，整辑不中途换主题。
- **冗余编码（色盲安全）**：不只靠颜色区分系列/状态——加直接标签、线型（实/虚/点）、形状或图标；红绿对比必须配 ✓/✗ 文字。
- 数据系列色（6 色，按序取用；来源 `plans/2026-12-29-v2.3.3-upgrade/02-research-design.md` §4.3 表 4-2，均对 bg 验算 ≥4.06:1）：

| 行业（映射主题） | chart 1–6（hex） |
|---|---|
| 科技/SaaS | `#1D4ED8` `#0F766E` `#7C3AED` `#B45309` `#0E7490` `#4D7C0F` |
| 金融/投资（深色底） | `#C9A227` `#5EEAD4` `#93C5FD` `#FCA5A5` `#C4B5FD` `#FDBA74` |
| 医疗/健康 | `#0E7C86` `#1D4ED8` `#7C3AED` `#A14A0A` `#15803D` `#BE123C` |
| 教育/培训 | `#B23A22` `#1F5F8B` `#6D28D9` `#2F7D32` `#A15C07` `#0F766E` |
| 政务/公共 | `#9F1D20` `#1D4E89` `#1F6E43` `#8A5A00` `#5B21B6` `#0E7490` |
| 制造/能源/ESG | `#1F6E43` `#1D4E89` `#8A5A00` `#A4262C` `#5B7C99` `#6B21A8` |
| 消费/零售/电商 | `#C2185B` `#C2410C` `#1D4ED8` `#1B7F3B` `#7C3AED` `#0E7490` |
| 文化/创意/学术 | `#2F4858` `#A63A26` `#2F6D4F` `#8A5A00` `#2F5D8A` `#6B4C7A` |

- 通用色盲安全兜底（Okabe–Ito 6 色）：`#0072B2` `#D55E00` `#009E73` `#CC79A7` `#E69F00` `#56B4E9`；浅底优先直接标注，系列 ≤6。强调色每页 ≤1 处；按 60-30-10（bg 60 / 中性 30 / 主+强调 10）。

## 动效

- 令牌：`--dur-fast:180ms; --dur-base:320ms; --dur-slow:560ms; --ease-out:cubic-bezier(.16,1,.3,1); --ease-spring:cubic-bezier(.34,1.56,.64,1)`。
- 入场 stagger 60–80ms；单页/单镜头元素序列 1.5–2.5s；标题先于正文/图形；元素有入有出（或定格收尾）。
- 动效可暂停/停止（WCAG 2.2.2）；闪烁 ≤3 次/秒（2.3.1）；科研/学术/医疗/政务默认无动效或淡入。
- **prefers-reduced-motion 降级**：入场退化为**淡入或直切**，不做位移/缩放/视差/3D 翻滚；轮播与自动播放必须停用或改为手动步进。全局兜底（HTML，每个模板必带）：

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; scroll-behavior: auto !important; }
}
```

## 键盘焦点与打印（HTML 必带）

- **可见焦点**：所有可交互元素（按钮/卡片/步骤/链接）必须能 Tab 到达且焦点可见——`:focus-visible { outline: 2px solid var(--focus, #2563EB); outline-offset: 2px; }`；不要裸写 `outline: none`。可交互元素用 `<button>`/`<a>`；装饰图形 `aria-hidden="true"`，信息型 SVG 加 `role="img"` + `aria-label`/`<title>`。
- **不靠 hover**：hover 显示的字段说明需同样支持 focus/点击。
- **打印/PDF**：`@media print` 必须把舞台**回文档流**——`position: static; transform: none;` 取消缩放与 fixed，每页/每章 `break-after: page`，隐藏 HUD/控制条/装饰（`.no-print`），动效时长归零；舞台型输出逻辑宽 `@page { size: 1280px 720px; margin: 0; }`（=13.333in×7.5in）。

## 图标与图形

- 图标一律**内联扁平 SVG**（`<symbol>` sprite + `<use href="#i-…">`，stroke 2–3 圆头）；**禁 emoji 作图标、禁真实品牌商标**。
- **颜文字 ≠ 图标**：颜文字/文本符号（如 `(๑•̀ㅂ•́)و✧`）是文本装饰、不是图标——教学/二次元演示可用，但不得用 emoji 或颜文字替代功能图标或当按钮/步骤标记；承担功能的位置仍用 SVG。
- 图形（图表/流程/示意图）用 CSS/SVG 绘制，不依赖外部图片；canvas 仅限交互模拟器的粒子/曲线等非信息主体（信息主体仍用 SVG/CSS）。
- 数据图表必须有明确结论（takeaway）、可读标签、单位与口径，标出处角注；非装饰 `<svg>` 加可访问名。

## 舞台

- 标准 1920×1080（16:9），自适应全屏；**禁止滚动条穿帮**（内容舞台化，`overflow` 受控；滚动叙事长页 scroll-story 是显式例外，须分屏/scroll-snap 并保证每屏可读）。
- 安全边距：HTML 左右 ≥96px、上下 ≥72px（至少 ≥48px）/ PPTX ≥0.65in；重要信息不贴边。
- 关键信息必须在**终态静帧**可见（不依赖动画中段或只靠颜色）；交付前按各形态截图矩阵逐张检查终态。
