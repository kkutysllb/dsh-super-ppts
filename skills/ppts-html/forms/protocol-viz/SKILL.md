---
name: super-ppts-html-protocol-viz
description: >
  网络协议可视化动画：数据包/帧结构分层展开、握手时序、路由转发表高亮。
  TCP/IP、HTTP/TLS、ARP、DHCP 等协议的教学演示。
metadata:
  short-description: 网络协议结构与交互可视化
  parent: super-ppts-html
---

# 协议可视化（protocol-viz）

把网络协议做成动态演示：字段结构逐层展开、报文在两端来回流动、路由表逐行匹配高亮。

> 入口共享工作流与全线红线见 [../../SKILL.md](../../SKILL.md)；共享约束见 [../../../shared/design-tokens.md](../../../shared/design-tokens.md)。

## 输入参数表

| 参数 | 必填 | 默认 | 说明 |
|---|---|---|---|
| 目标协议/概念 | 是 | — | 演示哪个协议；不明确时问「结构解析 / 交互流程 / 过滤演示？」 |
| 演示重点 | 否 | 按协议自动 | 数据包/帧结构、交互流程（握手）、路由/转发、防火墙 |
| 风格 | 否 | 暗色科技风 | 深底 `#0d1117`/`#0a0a1a`；协议层语义色全片锁定 |
| 安全场景 | 否 | 否 | 涉及钓鱼/攻击链/绕过时页底固定免责声明 |
| 语言 | 否 | 简体中文 | 页面 `lang="zh-CN"` |
| 输出路径 | 否 | `项目/<名>/index.html` | 单文件 |

## 主题 / 模板表

**经典协议子集**：

| 协议 | 演示重点 |
|------|---------|
| TCP 三次握手/四次挥手 | 报文状态机、序列号演进 |
| IPv4 数据报 | 字段结构逐层展开、3D 分解 |
| ARP | 广播请求 → 单播应答、MAC 缓存表 |
| ICMP | 报文类型、ping/traceroute 流程 |
| DHCP | 四步流程 Discover→Offer→Request→ACK |
| HTTPS/TLS | 握手流程、证书验证、加密通道建立 |
| 路由/交换 | 路由表最长前缀匹配、交换机 MAC 学习 |
| 以太网帧 / PPP | 帧结构、链路协议 |
| 防火墙 | 基于 IP/端口的流量过滤 |

**资产分级（重要）**：`assets/` 下 8 个成片（`tcp-visualization.html`、`ipv4_datagram.html`、`ipv4_datagram-3d.html`、`HTTPS.html`、`ppp_frame.html`、`ethernet-frame.html`、`router-routing-table.html`、`switch-mac-table.html`）一律标为**仅参考**：均依赖 Tailwind CSS Play CDN + Font Awesome 4.7.0（`router-routing-table` / `switch-mac-table` 另依赖 Chart.js 4.4.8），断网样式与图标失效。**交付前必须内联化或改用合规基座**（Tailwind→语义 CSS、图标字体→内联 SVG、Chart.js→手绘 SVG），文件顶部均有 `⚠ 非离线合规示例` 注释。合规基座：无现成同形态模板，可借 `slide-deck/assets/` 或 `flowchart/assets/` 的合规底盘（仅 Google Fonts、内联 SVG）改造。

**协议层语义色（全片锁定）**：物理层=灰 / 数据链路层=蓝 / 网络层=绿 / 传输层=橙 / 应用层=紫。

## 工作流（Step 1–4）

### Step 1 · 确定演示对象

识别目标协议，确认演示重点（结构解析 / 交互流程 / 过滤演示）。不明确时问一句并附推荐，**信息充足直接生成。**

### Step 2 · 规划演示结构

- **数据包/帧结构**：分层矩形块展示字段；hover（并支持 focus/点击）弹出字段说明；动画依次展开各层；
- **交互流程（如握手）**：客户端/服务端左右布局；带箭头时序图，报文在两端来回流动；每步附说明；
- **路由/转发**：拓扑图（节点+连线）；数据包沿路径流动；路由表高亮匹配行。

### Step 3 · 生成标准

- 默认暗色科技风：深底（`#0d1117`/`#0a0a1a`）；节点圆形渐变填充；报文用小矩形/圆点带发光尾迹；箭头动态流动虚线；
- 协议层语义色全片锁定（见上）；同一协议在字段/报文/图例中同色；
- 单文件 HTML 内联 CSS/JS，**600–1200 行、密度优先**；纯 CSS/SVG 图形（3D 分解用 CSS perspective，降级为平面分层）；
- 支持自动播放 + 手动步进 + 重置；步骤结构 `steps=[{id,label,caption,duration}]`；字段块最小宽度写入样式，窄屏不挤压；
- 暴露 `window.__ppts`（`pages`/`step(n)`/`goto`/`settle`）；hash `#s=n`；`prefers-reduced-motion` 下可直接点步骤看终态、去掉 3D 翻滚；`@media print` 展开步骤；
- 模板起步时 cp 合规基座/重写，只读标记区域，不通读成片。

### Step 4 · 交互、验收与交付

必含：播放/暂停、重置/重播、每步说明文字（`aria-live="polite"`）。可选：上一步/下一步、速度控制、hover 字段解释（需同时支持 focus/点击）。

**安全教育模式**：涉及安全场景（钓鱼、攻击链、绕过）时，页面底部加免责声明「本演示仅供安全教育用途」；内容聚焦攻击原理可视化，不提供可直接使用的攻击代码。

```bash
node <ppts-html 根>/scripts/qc_html.js "<输出目录>/index.html" --json "<输出目录>/_qc/qc.json"
node <ppts-html 根>/forms/video-shots/scripts/shot.js "<输出目录>/index.html" 6000 "_qc/step3.png"
```

验收：多时间点截图——报文动画同步（按 step 截图）、表格高亮行与路由匹配逻辑一致、重置后无残留报文、无遮挡穿帮；`#s=3` 刷新后停在对应步骤。交付：路径 + 协议/步骤摘要 + 询问调整。

## 交付前 checklist

- [ ] 零外链：仅 Google Fonts（`display=swap`）且离线可降级；无 CDN 框架/图标字体（`assets/` 仅参考资产已内联化或改用合规基座）
- [ ] 无 emoji 作图标；图标为内联扁平 SVG；颜文字仅文本装饰
- [ ] 终态静帧可读：每步完成态与最后一步信息完整
- [ ] 无重叠遮挡、无滚动条穿帮（含动画中间态）
- [ ] `prefers-reduced-motion` 下降级（保留手动步进、去掉 3D 翻滚与自动播放）
- [ ] hash 深链可用（`#s=n`），刷新保持当前步骤；`window.__ppts` 可定位步骤
- [ ] 协议层语义色全片锁定；字段 hover 同时支持 focus/点击；表格高亮与匹配逻辑一致
- [ ] 安全场景已加页底免责声明；重置后状态干净；自动播放到头停住
- [ ] `qc_html.js` error 全 0、warn 已逐条确认；截图逐张看过

## 参考索引

- Prompt 模板：[references/prompts.md](references/prompts.md)（已对齐 v2.3.3 红线）
- 仅参考成片：`assets/tcp-visualization.html`、`assets/ipv4_datagram.html`、`assets/ipv4_datagram-3d.html`、`assets/HTTPS.html`、`assets/ppp_frame.html`、`assets/ethernet-frame.html`、`assets/router-routing-table.html`、`assets/switch-mac-table.html`（顶部均带 `⚠ 非离线合规示例`）
- [入口 SKILL.md](../../SKILL.md)｜[共享 design-tokens](../../../shared/design-tokens.md)｜[导出协议](../../references/export-protocol.md)
- 脚本：`<ppts-html 根>/scripts/qc_html.js`、`<ppts-html 根>/scripts/export_html.js`、`<ppts-html 根>/forms/video-shots/scripts/shot.js`
