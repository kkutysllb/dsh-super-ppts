---
name: super-ppts-html-arch-diagram
description: >
  工程级技术图：架构/工作流/时序/数据流/生命周期状态机，独立动画 HTML
  （内联 SVG + 流动动画 + 明暗主题切换 + 一键导出 PNG/JPEG/WebP/SVG/GIF/WebM）。
  接受自然语言描述或 Mermaid 代码，从零排布。触发词：架构图、时序图、状态机、
  数据流图、CI/CD 流程、API 调用链、Mermaid 转换。
metadata:
  short-description: 工程架构图（可导出多格式）
  parent: super-ppts-html
license_note: >
  基于 tt-a1i/Archify（MIT, v2.6），原始项目 Cocoon-AI/architecture-diagram-generator
  （MIT, v1.0）；LICENSE 随本目录分发。
---

# 工程架构图（arch-diagram）

生成专业级技术图：自包含 HTML + 内联 SVG + 明暗主题切换 + 导出菜单。
每个图自带：主题切换（localStorage 持久化、尊重 `prefers-color-scheme`）、
导出菜单（剪贴板 PNG；PNG/JPEG/WebP 原生最高 4× 分辨率；双主题 SVG 下载——
跟随嵌入方主题，适合 GitHub README）、CSS 变量色彩系统保证双主题一致。

> 入口共享工作流与全线红线见 [../../SKILL.md](../../SKILL.md)；共享约束见 [../../../shared/design-tokens.md](../../../shared/design-tokens.md)。
> **与 flowchart 的区隔**：本形态工程/文档向，精确可导出；flowchart 教育/视频向，轻量好看。**与预置 archify 插件**：若用户环境已装 @tt-a1i/archify-dsh 插件，优先用插件工具；本形态是同一能力的技能集成（含 renderers 离线渲染）。

## 输入参数表

| 参数 | 必填 | 默认 | 说明 |
|---|---|---|---|
| 图描述 / Mermaid 代码 | 是 | — | 自然语言或 Mermaid；类型不明时按触发词路由（见下表） |
| 图类型 | 否 | `architecture` | architecture / workflow / sequence / dataflow / lifecycle |
| 主题 | 否 | 跟随系统 + 可切换 | 明/暗双主题，CSS 变量控制 |
| 输出 | 否 | 单文件 HTML | 图内建导出 PNG/JPEG/WebP/SVG/GIF/WebM（按需） |
| 语言 | 否 | 简体中文 | 页面 `lang="zh-CN"`；图内标签随内容 |
| 输出路径 | 否 | `项目/<名>/index.html` | 单文件 |

## 主题 / 模板表

| 类型 | 用途 | 实现 |
|------|---------|------|
| `architecture` | 系统组件、云资源、服务、安全边界、基础设施 | `renderers/architecture/render-architecture.mjs` + JSON（或手工 SVG） |
| `workflow` | 技术流程、审批门、工具调用、runbook、CI/CD、应急响应 | `renderers/workflow/render-workflow.mjs` + JSON |
| `sequence` | API 调用链、请求生命周期、缓存回退、异步轨迹、返回路径 | `renderers/sequence/render-sequence.mjs` + JSON |
| `dataflow` | 管道、ETL/ELT、PII 隔离、血缘、数仓同步、消费方 | `renderers/dataflow/render-dataflow.mjs` + JSON |
| `lifecycle` | 状态机、状态迁移、等待态、重试、终止态 | `renderers/lifecycle/render-lifecycle.mjs` + JSON |

触发词路由："架构/系统/云图" → architecture（除非明显流程向）；"流程/审批/runbook/CI-CD/事件" → workflow；"时序/调用链/谁调谁" → sequence；"数据流/管道/ETL/血缘/PII" → dataflow；"状态/生命周期/重试/终止" → lifecycle。

模板与输入：合规基座 `assets/template.html`（主题/导出/动画底盘，仅 Google Fonts + 内联 `gif.js`/`gif.worker.js`）；JSON 样例 `examples/`（`*.architecture.json` 等）；schema `schemas/`；渲染测试 `test/`。

## 工作流（Step 1–4）

### Step 1 · Setup 与图类型确认

四个 typed renderer 用 `ajv` 做 JSON schema 校验。在本目录执行 `npm install`（**仅 renderer 校验需要**）；**不装也能跑**——打印警告并跳过 schema 校验，保留自身布局检查。**生成的 HTML 永远零依赖**。
完全无 shell 时（如作为项目知识加载）：所有请求降级 architecture 模式——按下方 Design System 手工把 SVG 放进 `assets/template.html`，交付前跑交付前 checklist。

确认图类型与输入（JSON 或手工 SVG）；类型模糊时按触发词表路由并告知用户。

### Step 2 · Design System 与布局锁定

- 组件填充类：`c-frontend`（客户端/UI）、`c-backend`（服务/API）、`c-database`（存储/缓存）、`c-cloud`（托管设施）、`c-security`（认证/密钥）、`c-messagebus`（Kafka/队列）、`c-external`（第三方）；文字 `t-<同类>` + 中性 `t-primary` / `t-muted` / `t-dim`。
- 箭头类：`a-default`、`a-emphasis`（热路径）、`a-security`（虚线）、`a-dashed`（异步）——始终设置 `stroke-width`，`marker-end` 配对同类箭头头。
- 边界：`c-security-group`（虚线玫瑰）、`c-region`（虚线琥珀）、`c-lane`（泳道）。
- 字体继承 SVG 根的 JetBrains Mono：组件名 11–12px、子标签 9px、注释 8px、微标签 7px。
- **硬性布局规则**：① **双矩形模式无处不在**——先画不透明 `c-mask` 矩形，再画带样式 `c-<type>` 矩形（半透明填充会让箭头透底）；② **箭头先于组件**出现在文档顺序（SVG 按序绘制，箭头必须垫在盒子后）；③ 垂直堆叠组件间 ≥40px，内联连接器（消息总线，20px 高）在间隙内、不与盒子重叠；④ 边界内边距：boundary `y` = 内部 `y` − 30，`height` = 内部 `height` + 50，标签基线在边界顶下 18px；⑤ 图例放在所有边界框之外，最低边界下 ≥20px，必要时扩 viewBox；⑥ viewBox 在 max(y+height) 之上留 ≥20px（x/width 同理）；⑦ `.toolbar`、`<script>` 块、`:root`/`[data-theme]` CSS 不动——它们就是主题切换与导出菜单本体。

### Step 3 · 生成

- 用 renderer 渲染 JSON 或手工在 `assets/template.html` 里写 SVG；流动动画由 renderer 与模板内建：
  - CSS 层 `flowDash`（stroke-dashoffset）+ `flowPulse`（emphasis 透明度脉动），挂在 `.a-emphasis/.a-default/.a-dashed/.a-security` 上；
  - SVG 层每条路径一个 `<animateMotion>` 圆点，时长按 variant 与序号变化；
  - **方向铁律**：流动必须从源（无箭头端）流向目标（箭头端）。variant：`emphasis`（最快最强辉光）/ `default` / `dashed`（异步/批处理）/ `security`（安全/策略路径）。
- 可访问性：根 SVG 加 `role="img"` + `<title>`/`<desc>`（图标题 + 节点/边摘要）；工具栏按钮补 `aria-label`；节点文字保持真实 `<text>`；`prefers-reduced-motion` 下流动动画暂停为静态箭头（录制出口不受影响，选择器限定屏幕媒体查询）。
- 导出协议：模板加 `window.__ppts = { kind: 'diagram', pages: [{ id: 'canvas', title }], setState({ theme, exportView }), settle }`；hash 可深链主题态；`@media print` 输出静态图。
- 模板起步时 cp 合规基座，只读标记区域，不通读成片。

### Step 4 · 验收与交付

浏览器打开验证主题切换与导出菜单可用；跑下方交付前 checklist；用 `shot.js` 抽查动画中间态；交付单文件 HTML 路径 + 图类型说明 + 可用导出格式清单。

```bash
node <ppts-html 根>/scripts/qc_html.js "<输出目录>/index.html" --json "<输出目录>/_qc/qc.json"
node <ppts-html 根>/forms/video-shots/scripts/shot.js "<输出目录>/index.html" 3000 "_qc/diagram.png"
```

**导出能力（产物内建）**：静态 PNG（4× 光栅）/ JPEG / WebP / 双主题 SVG / 剪贴板；动画（含流动动画的图）GIF（gif.js 内联，可配分辨率 1–4×、帧率 10–60fps、时长 2–8s，实时帧数预览）与 WebM（MediaRecorder，推荐 Chrome/Firefox）。体积参考：GIF 1–10MB，WebM 0.5–2MB（分享优先 WebM）。

## 交付前 checklist

- [ ] SVG 内 `fill="(#|rgb)|stroke="(#|rgb)` 除模板自带 defs 外零命中（Cardinal Rule：颜色必须走 class）
- [ ] 每个 `c-<type>` 矩形前有同几何 `c-mask` 矩形
- [ ] 所有 `<line>/<path>` 箭头在文档顺序上先于所有组件矩形
- [ ] viewBox 余量与图例位置合规（图例在边界外 ≥20px；底部/右侧留 ≥20px）
- [ ] `.toolbar`/`<script>`/主题 CSS 未被破坏；主题切换与导出菜单可用
- [ ] 根 SVG 有 `role="img"` + `<title>`/`<desc>`；工具栏按钮有 `aria-label`
- [ ] 零外链：仅 Google Fonts（`display=swap`）且离线可降级；无 CDN 框架/图标字体（`gif.js`/`gif.worker.js` 为内联库）
- [ ] 无 emoji 作图标；图标为内联扁平 SVG；颜文字仅文本装饰
- [ ] 终态静帧可读；无重叠遮挡、无滚动条穿帮
- [ ] `prefers-reduced-motion` 下降级（流动动画暂停为静态箭头）
- [ ] hash 深链可用（主题态可复现）；`window.__ppts` 可被导出脚本调用
- [ ] `qc_html.js` error 全 0、warn 已逐条确认；截图逐张看过

## 参考索引

- 模板：`assets/template.html`（主题/导出/动画底盘）
- 导出库：`assets/gif.js`、`assets/gif.worker.js`（内联用，LICENSE 随目录）
- JSON 样例：`examples/`；schema：`schemas/`；渲染测试：`test/`；renderer 说明：`renderers/*/README.md`
- [入口 SKILL.md](../../SKILL.md)｜[共享 design-tokens](../../../shared/design-tokens.md)｜[导出协议](../../references/export-protocol.md)
- 脚本：`<ppts-html 根>/scripts/qc_html.js`、`<ppts-html 根>/scripts/export_html.js`、`<ppts-html 根>/forms/video-shots/scripts/shot.js`
