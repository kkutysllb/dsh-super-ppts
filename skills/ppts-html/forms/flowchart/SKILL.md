---
name: super-ppts-html-flowchart
description: >
  教育/科普类流程图、概念图、原理演示动画：CSS/SVG 节点连线，流动箭头、逐步
  出现、hover 高亮。适合技术讲解、视频科普、AI/ML 模型可视化。
metadata:
  short-description: 教育科普流程图与原理动画
  parent: super-ppts-html
---

# 流程原理图（flowchart）

生成**教育/科普类流程图与原理演示动画**：根据概念、流程或模型，产出单文件
HTML，用动画直观展示工作原理与数据流动。

> 入口共享工作流与全线红线见 [../../SKILL.md](../../SKILL.md)；共享约束见 [../../../shared/design-tokens.md](../../../shared/design-tokens.md)。

**与 arch-diagram 的区隔**：本形态偏教育/科普，面向视频演示，轻量化，注重「好看 + 直观」；arch-diagram 偏工程/架构，面向技术文档，专业级，注重「精确 + 可导出」。

## 输入参数表

| 参数 | 必填 | 默认 | 说明 |
|---|---|---|---|
| 目标概念/流程/模型 | 是 | — | 要演示什么；不明确时问一句并附推荐 |
| 图表类型 | 否 | 按内容自动 | 流程/概念/原理/时序/对比/时间线/系统概览（见下表） |
| 风格 | 否 | 暗色科技风 | 深底 `#0d1117`/`#0a0a1a`；科研/教学可换浅底 |
| 步骤数 / 时长 | 否 | 6–10 步 / 自动 | 每步配一句说明；自动播放总时长 ≤60s 为宜 |
| 语言 | 否 | 简体中文 | 页面 `lang="zh-CN"` |
| 输出路径 | 否 | `项目/<名>/index.html` | 单文件 |

## 主题 / 模板表

**支持的图表类型**：

| 类型 | 说明 | 示例 |
|------|------|------|
| 流程图 | 步骤流程、决策分支、循环 | 攻击链、渗透流程、API 调用链 |
| 概念图 | 概念关系、知识结构、对比 | AI 模型对比、协议分层、架构分层 |
| 原理演示 | 模型/算法/协议的动态工作过程 | RNN 展开、LSTM 门控、TCP 握手 |
| 时序图 | 消息交互、请求响应、调用链 | 客户端-服务端交互、认证流程 |
| 对比图 | 多方案并排对比 | RNN vs LSTM、HTTP vs HTTPS |
| 时间线 | 事件发展、版本演进 | 技术演进史 |
| 系统概览 | 简化架构、模块关系 | 微服务拓扑、网络拓扑（简化版） |

**AI/ML 经典子集（合规基座，可直接 cp）**：MLP 前向传播 `assets/MLP.html`、RNN 时间步展开 `assets/RNN.html`、LSTM 三门机制 `assets/LSTM-Introduce.html`、GRU 简化门控 `assets/GRU-Introduce.html`、Word2Vec 词向量 `assets/word2vec.html`。五个资产均仅 Google Fonts、图标内联 SVG（GRU/LSTM 已去 Font Awesome），可离线打开。

## 工作流（Step 1–4）

### Step 1 · 确定演示对象与参数

从用户输入识别目标概念/流程/模型，按上表确认图表类型与风格。**信息充足直接生成。** 需要确认时只问一轮（目标 + 类型 + 风格，各附推荐）。

### Step 2 · 规划演示结构

按内容类型选择可视化方式，并写出「步骤 → 说明文字 → 图形变化」清单：

- **流程演示**：节点 + 连线，流动箭头，逐步点亮；
- **原理演示**：分阶段动画（展开/门控/传播），每阶段配说明；
- **对比演示**：左右并排，同节奏对照动画；
- **时序演示**：双方泳道，消息沿箭头流动。

### Step 3 · 生成标准

- 默认暗色科技风（`#0d1117` 或 `#0a0a1a` 底）；节点圆形渐变填充；数据包/信号用小矩形或光点带发光尾迹；箭头动态流动虚线；
- 概念分层用语义色区分（同 shared tokens 语义色约定；同一实体全片锁色）；
- 单文件 HTML 内联 CSS/JS，**600–1200 行、密度优先**；纯 CSS/SVG 图形（交互模拟器可用 canvas 画粒子/曲线，信息主体仍用 SVG/CSS）；
- 支持自动播放 + 手动步进 + 重置按钮；步骤由 `steps=[{id,label,caption,duration}]` 一类结构驱动；
- 暴露 `window.__ppts`（`pages`/`step(n)`/`goto`/`settle`）；hash `#s=n` 定位步骤；`prefers-reduced-motion` 下保留手动步进、去掉自动播放；`@media print` 展开全部步骤。
- 模板起步时 cp 合规基座，只读标记区域，不通读成片。

### Step 4 · 交互、验收与交付

必含：播放/暂停、重置/重播、每步说明文字（`aria-live="polite"`）。可选：上一步/下一步、速度控制（0.5×/1×/1.5×）、hover 字段解释（同时支持 focus/点击）。

```bash
node <ppts-html 根>/scripts/qc_html.js "<输出目录>/index.html" --json "<输出目录>/_qc/qc.json"
node <ppts-html 根>/forms/video-shots/scripts/shot.js "<输出目录>/index.html" 6000 "_qc/step3.png"
```

验收：多时间点截图检查——无重叠遮挡、动画中间态不穿帮、重置后状态干净、说明文字与图形同步；`#s=3` 刷新后停在对应步骤。交付：路径 + 步骤摘要 + 询问调整。

## 交付前 checklist

- [ ] 零外链：仅 Google Fonts（`display=swap`）且离线可降级；无 CDN 框架/图标字体
- [ ] 无 emoji 作图标；图标为内联扁平 SVG；颜文字仅文本装饰
- [ ] 终态静帧可读：每步完成态与最后一步的静止画面信息完整
- [ ] 无重叠遮挡、无滚动条穿帮（含动画中间态）
- [ ] `prefers-reduced-motion` 下降级（保留手动步进、去掉自动播放；动效淡入/直切）
- [ ] hash 深链可用（`#s=n`），刷新保持当前步骤；`window.__ppts` 可定位步骤
- [ ] 必含播放/暂停、重置、每步说明；重置后状态干净（连点 5 次不叠加定时器）；自动播放到头停住
- [ ] 每步说明与图形同步；步骤与图形语义色锁定；页脚有 takeaway / 来源（知识类内容）
- [ ] `qc_html.js` error 全 0、warn 已逐条确认；截图逐张看过

## 参考索引

- Prompt 模板：[references/prompts.md](references/prompts.md)（已对齐 v2.3.3 红线）
- 合规基座：`assets/MLP.html`、`assets/RNN.html`、`assets/LSTM-Introduce.html`、`assets/GRU-Introduce.html`、`assets/word2vec.html`
- [入口 SKILL.md](../../SKILL.md)｜[共享 design-tokens](../../../shared/design-tokens.md)｜[导出协议](../../references/export-protocol.md)
- 脚本：`<ppts-html 根>/scripts/qc_html.js`、`<ppts-html 根>/scripts/export_html.js`、`<ppts-html 根>/forms/video-shots/scripts/shot.js`
