---
name: super-ppts-html-scholar-notes
description: >
  手写笔记本风格的单文件 HTML 学习笔记：Style A 学霸笔记本（米黄横线纸+
  螺旋装订）/ Style B 手账皮革本（皮革封面+金属环翻页）。技术笔记、
  漏洞分析、知识总结的视觉化呈现。
metadata:
  short-description: 手写本风格学习笔记
  parent: super-ppts-html
license_note: 基于 UncleCheng/scholar-notes（MIT）；LICENSE 随本目录分发。
---

# 手写笔记（scholar-notes）

生成**手写笔记本风格**的单文件 HTML 学习笔记：把技术内容、漏洞分析、知识总结转化为视觉精美的网页笔记，浏览器直接打开。

> 入口共享工作流与全线红线见 [../../SKILL.md](../../SKILL.md)；共享约束见 [../../../shared/design-tokens.md](../../../shared/design-tokens.md)。

> **⚠️ P0 硬性约束**
> 1. **禁止 emoji 作任何图标或装饰**——图标一律使用模板内联 SVG sprite：`<svg class="icon" aria-hidden="true"><use href="#i-…"/></svg>`（Style A 14 个 id、Style B 12 个 id，清单见模板 body 顶部注释）。**不得引入图标字体或外部 CSS**；缺图标时手写等价 `<symbol>` 追加进 sprite。
> 2. **内容页纸高度不得超过皮革封面高度**（Style B）——内容过多按「删/并/拆」三步处理（以模板为参考）。
> 3. 两套模板均为**合规基座**（仅 Google Fonts、内联 SVG 图标），可直接 cp 交付；断网时手写字体退化为系统楷体，接受「手写感减弱」。

## 输入参数表

| 参数 | 必填 | 默认 | 说明 |
|---|---|---|---|
| 笔记主题与副标题 | 是 | — | 标题进 `<title>` 与封面 `.title` |
| 风格 | 否 | Style A | A 学霸笔记本（单页滚动）/ B 手账皮革本（翻页） |
| 内容大纲 | 否 | 由主题生成 | 分节要点；含流程图/对比框/警告框/代码块需求 |
| 需高亮的关键词与术语 | 否 | 自动抽取 | 用 `.highlight` / `.key-term` / `.code-term` 等 |
| 组件需求 | 否 | 按内容 | 从组件手册挑选（流程图、对比框、警告框、代码块…） |
| 语言 | 否 | 简体中文 | 页面 `lang="zh-CN"` |
| 输出路径 | 否 | `项目/<名>/notes/index.html` | 单文件 |

## 主题 / 模板表

| | Style A · 学霸笔记本（默认） | Style B · 手账皮革本 |
|---|---|---|
| 视觉 | 米黄横线纸 + 螺旋装订孔 + 胶带/咖啡渍/回形针 | 皮革封面 + 金属环装订 + 多页翻页 |
| 字体 | Kalam + Patrick Hand + Zeyada（fallback 含 Segoe Print / Comic Sans MS / cursive） | Kalam + Ma Shan Zheng（毛笔）+ Zeyada（fallback 含 Kaiti SC / STKaiti / KaiTi / cursive） |
| 图标 | 内联 SVG sprite（14 个 id，lucide 风格手写等价） | 内联 SVG sprite（12 个 id，remixicon-line 风格手写等价） |
| 交互 | 单页滚动，write-in 入场动画（IntersectionObserver） | 翻页（键盘 ←→ / 点击），封面+内容页 |
| 模板 | `assets/template.html`（合规基座） | `assets/template-journal.html`（合规基座） |
| 适合 | 技术笔记、知识点总结、科普 | 攻击链分析、漏洞笔记、深度研究 |

## 工作流（Step 1–4）

### Step 1 · 需求澄清

用户未给全时才问（附推荐）：笔记主题与副标题 / 风格 A 或 B / 内容大纲 / 需高亮的关键词与术语 / 需要的组件。**信息充足直接生成。**

### Step 2 · 拷贝模板

```bash
mkdir -p "项目/XXX/notes"
cp <ppts-html 根>/forms/scholar-notes/assets/template.html        "项目/XXX/notes/index.html"   # Style A
cp <ppts-html 根>/forms/scholar-notes/assets/template-journal.html "项目/XXX/notes/index.html"   # Style B
```

立即修改 `<title>`。**只读标记区域**，不要通读整份模板。

### Step 3 · 填充内容

1. **预检**：读模板 `<style>` 块，确认全部可用组件类名；
2. **选布局**：Style A 参考 [references/layouts.md](references/layouts.md)；Style B 参考 [references/layouts-journal.md](references/layouts-journal.md)；
3. **用组件**：从 [references/components.md](references/components.md) 挑选；
4. **加图标**：用内联 SVG sprite（`<svg class="icon" aria-hidden="true"><use href="#i-…"/></svg>`），**绝对禁止 emoji、禁止外链图标字体**；
5. **控内容量**：内容页纸高度 ≤ 皮革封面高度（Style B，P0）；超页三步：先**删**冗余、再**并**相近段落、仍超就**拆**成新 `.page`；
6. **降级与深链**：`prefers-reduced-motion` 下 `write-in` 直接可见、翻页不做 3D 翻转；Style B hash `#p=n`（Style A `#s=n`）定位；暴露 `window.__ppts`（`pages`/`goto`/`settle`）；`@media print` 隐藏装饰并展开全部内容页。

### Step 4 · 自检与交付

对照 [references/checklist.md](references/checklist.md) 逐项检查；跑机检与截图；浏览器打开预览；按反馈迭代（内容、样式、动画延迟）。交付：文件路径 + 风格说明 + 询问调整。

```bash
node <ppts-html 根>/scripts/qc_html.js "<输出目录>/notes/index.html" --json "<输出目录>/notes/_qc/qc.json"
node <ppts-html 根>/forms/video-shots/scripts/shot.js "<输出目录>/notes/index.html" 1500 "_qc/notes.png"
```

## 设计原则

手写感第一（Kalam 系模拟真实手写）；纸质质感（横线纸+装订线+阴影）；装饰克制（胶带/咖啡渍/涂鸦是点缀不喧宾夺主）；颜色编码（红=警告/强调、蓝=信息/术语、绿=安全/正面、紫=技术/代码）；单文件输出。

## 交付前 checklist

- [ ] 零外链：仅 Google Fonts（`display=swap`）且离线可降级；无 CDN 框架/图标字体（断网打开样式与图标完整）
- [ ] 无 emoji 作图标；图标为内联 SVG sprite（`<use href="#i-…"/>`），无外链图标字体
- [ ] 终态静帧可读：write-in 写完态 / 翻页最后一页信息完整
- [ ] 无重叠遮挡、无滚动条穿帮（便签/胶带/咖啡渍不压正文）
- [ ] `prefers-reduced-motion` 下降级（write-in 直接可见、翻页不做 3D 翻转）
- [ ] hash 深链可用（Style B `#p=n`；Style A `#s=n`），刷新保持当前页
- [ ] `<title>` 已替换；`lang="zh-CN"`；Style B 内容页高度 ≤ 封面（超了已删/并/拆）
- [ ] 图标的尺寸随父级 `font-size`、颜色随 `currentColor`；装饰图标 ≤3 个且 opacity ≤0.15
- [ ] `qc_html.js` error 全 0、warn 已逐条确认；截图逐张看过

## 参考索引

- 布局库：[references/layouts.md](references/layouts.md) / [references/layouts-journal.md](references/layouts-journal.md)
- 组件手册：[references/components.md](references/components.md)；质检清单：[references/checklist.md](references/checklist.md)
- 合规基座：`assets/template.html`（Style A）、`assets/template-journal.html`（Style B）
- [入口 SKILL.md](../../SKILL.md)｜[共享 design-tokens](../../../shared/design-tokens.md)｜[导出协议](../../references/export-protocol.md)
- 脚本：`<ppts-html 根>/scripts/qc_html.js`、`<ppts-html 根>/scripts/export_html.js`、`<ppts-html 根>/forms/video-shots/scripts/shot.js`
