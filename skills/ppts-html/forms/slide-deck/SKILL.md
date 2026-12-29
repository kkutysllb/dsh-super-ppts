---
name: super-ppts-html-slide-deck
description: >
  PPT 风格翻页 HTML 演示：暗色科技、暖色报纸、简约白等多套主题，键盘/滚轮/点击
  翻页，页内元素依次缓入。适合视频科普、技术讲解、教学演示。
metadata:
  short-description: 翻页式 HTML 演示（多主题）
  parent: super-ppts-html
---

# 翻页演示（slide-deck）

生成 PPT 风格的**翻页 HTML 演示**：每页一个主题焦点，翻页驱动，页内元素
依次缓入。用于视频录制、技术科普、教学演示。

> 入口共享工作流与全线红线见 [../../SKILL.md](../../SKILL.md)；共享约束见 [../../../shared/design-tokens.md](../../../shared/design-tokens.md)。

## 输入参数表

| 参数 | 必填 | 默认 | 说明 |
|---|---|---|---|
| 主题内容 | 是 | — | 讲什么、面向谁；素材可附大纲/口播 |
| 页数 | 否 | 5–10 页 | 每页一个论点；超过 12 页先与用户确认是否拆章 |
| 风格主题 | 否 | `dark-tech` | 见下方主题表 |
| 用途 | 否 | 视频录制 / 教学 | 影响字号与图形密度 |
| 语言 | 否 | 简体中文 | 页面 `lang="zh-CN"` |
| 输出路径 | 否 | `项目/<名>/index.html` | 单文件；输出目录由你创建 |

## 主题 / 模板表

| 主题名 | 风格 | 配色（语义色照 shared tokens） | 合规基座（可直接 cp） |
|---|---|---|---|
| `dark-tech` | 暗色科技风（默认） | 深底 + 蓝/紫/橙点缀 | `assets/PPT-Generate-1.html` 等 |
| `warm-paper` | 暖色报纸风 | 米白纸张 + 深色墨迹 | `assets/PPT-warm-paper-demo.html`（4 页示例，需扩页） |
| `clean-white` | 简约白色 | 白底 + 深色字 + 彩色点缀 | 以 `assets/PPT-Generate-*.html` 底盘改配色 |
| `cyber-red` | 赛博朋克红橙 | 黑底 + 红橙发光 | 同上，按主题改 CSS 变量 |
| `gradient-dark` | 渐变暗色 | 深蓝紫渐变底 | 同上 |

`assets/*.html` 均仅 Google Fonts、无外链框架，属**合规基座**；但 `PPT-Generate-3.html` 为历史示例，含 18 处 emoji 图标，**不得直接 cp 交付**——先把 emoji 换成内联 SVG，或改用 `PPT-Generate-1/2/4.html` 底盘。其余模板也需按交付前 checklist 补齐 reduced-motion / hash 深链 / `__ppts`。

## 工作流（Step 1–4）

### Step 1 · 参数与结构锁定

收集上表参数（**信息充足直接生成，无需追问**）。先排「页 → 一句话论点 → 图形化元素」清单；用户给了素材就按素材页序，不额外加目录页/废话页。

### Step 2 · 主题锁定

按内容选主题（见上表）；同一 deck 不中途换主题，同一实体全片锁同一颜色。把主题写进页面 `:root` CSS 变量，便于后续换肤。

### Step 3 · 生成

- **布局**：单文件 HTML（CSS/JS 全内联）；16:9 自适应全屏；键盘 ←→ / 鼠标滚轮 / 点击左右区域翻页（触屏 swipe 可选）；右下角页码（可按需隐藏）；顶部或底部细进度条。每页 `<section class="slide" data-ppts-page>`。
- **每页动画**：翻页后元素**依次缓入**（不能一次性全弹出）；标题先出现，正文/图形后出现；单页元素序列总计 1.5–2.5s；CSS transition/animation + IntersectionObserver 或 JS 序列。
- **代码质量**：**600–1200 行、密度优先**（不为凑行数堆空样式，也不为省行数砍图形）；重要图形用纯 CSS/SVG 绘制，不依赖外部图片；不用外部 CSS/JS 框架。
- **视觉标准**：每页至少 1 个图形化元素（图表/流程图/示意图/图标组）；文字分层（大标题/小标题/正文/强调）；核心数据与关键词用字重/颜色/下划线/背景色强调（中文不用斜体）。
- **协议与降级**：暴露 `window.__ppts`（`goto(i,{instant})` / `pages` / `settle`）；hash `#p=n` 定位；`prefers-reduced-motion` 下元素淡入/直切；`@media print` 展开全部页（每页 `break-after: page`）。
- 模板起步时 cp 合规基座，**只读标记区域**，不要通读 20–50KB 的成片。

### Step 4 · 质检与交付

```bash
node <ppts-html 根>/scripts/qc_html.js "<输出目录>/index.html" --json "<输出目录>/_qc/qc.json"
node <ppts-html 根>/forms/video-shots/scripts/shot.js "<输出目录>/index.html" 2500 "_qc/p1.png"
node <ppts-html 根>/scripts/export_html.js "<输出目录>/index.html" --pdf "<输出目录>/deck.pdf" --png "<输出目录>/cover.png"
```

浏览器打开 + 多时间点截图抽查：逐页无重叠遮挡、动画有定格、页码/进度条正常、键盘/滚轮/点击翻页可用；`#p=3` 刷新后仍停在第 3 页。交付时输出：保存路径 + 每页一句话摘要 + 询问调整。

## 常用调整指令（应能响应）

「删除页码和进度条，保留键盘翻页」/「第 3 页文字缩减，增加图形」/「改成暖色风格」/「添加二次元颜文字元素」/「hover 元素默认发光」/「整体文字加大，方便视频展示」。

> 颜文字是文本装饰、不是图标：可加在标题/角注作气氛，但不得用 emoji 或颜文字替代功能图标、按钮与步骤标记。

## 交付前 checklist

- [ ] 零外链：仅 Google Fonts（`display=swap`）且离线可降级；无 CDN 框架/图标字体
- [ ] 无 emoji 作图标；图标为内联扁平 SVG；颜文字仅文本装饰
- [ ] 终态静帧可读：每页入场结束（≤2.5s）后截图，信息完整、无「等待出现」的空位
- [ ] 无重叠遮挡、无滚动条穿帮（含切页中间态）
- [ ] `prefers-reduced-motion` 下降级为淡入/直切，自动播放（若有）停用或可手动
- [ ] hash 深链可用（`#p=n`），刷新保持当前页；`window.__ppts.goto` 与 hash 行为一致
- [ ] 每页至少 1 个图形化元素；文字层级清晰；中文无斜体、字重 ≤3 档
- [ ] 翻页三路可用（键盘/滚轮/点击；触屏可选），页码/进度条按需；如导出 PDF，页数 = 演示页数
- [ ] `qc_html.js` error 全 0、warn 已逐条确认；截图逐张看过

## 参考索引

- Prompt 模板：[references/prompts.md](references/prompts.md)（已对齐 v2.3.3 红线）
- 合规基座：`assets/PPT-Generate-1.html`–`PPT-Generate-4.html`、`assets/PPT-warm-paper-demo.html`
- [入口 SKILL.md](../../SKILL.md)｜[共享 design-tokens](../../../shared/design-tokens.md)｜[导出协议](../../references/export-protocol.md)
- 脚本：`<ppts-html 根>/scripts/qc_html.js`、`<ppts-html 根>/scripts/export_html.js`、`<ppts-html 根>/forms/video-shots/scripts/shot.js`
