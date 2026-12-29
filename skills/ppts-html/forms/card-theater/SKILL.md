---
name: super-ppts-html-card-theater
description: >
  侧边栏叙事 + 3D 卡片轮播演示动画：Coverflow 3D、Apple 极光、滚动倾斜等
  5 种模板，支持模式切换（动态插拔卡片）、荧光笔高亮、水印图标。适合协议
  流程分步讲解、产品特性展示。
metadata:
  short-description: 3D 卡片轮播叙事演示
  parent: super-ppts-html
---

# 3D 卡片剧场（card-theater）

生成**侧边栏叙事 + 3D 卡片轮播**演示：左侧解说栏 + 右侧玻璃拟态卡片舞台，
逐步展示流程、概念或协议。核心视觉特征：模式切换（动态插拔卡片，如「传输模式 ↔ 隧道模式」）、荧光笔高亮、键盘/滚轮/点击多路导航。

> 入口共享工作流与全线红线见 [../../SKILL.md](../../SKILL.md)；共享约束见 [../../../shared/design-tokens.md](../../../shared/design-tokens.md)。

**与其它形态的区隔**：slide-deck 全屏翻页无卡片；flowchart 节点连线无叙事栏；本形态侧边栏 + 3D 卡片轮播，重叙事感，适合「分步讲解 + 模式对比」。

## 输入参数表

| 参数 | 必填 | 默认 | 说明 |
|---|---|---|---|
| 主题内容 | 是 | — | 卡片分步讲解什么；可附每张卡片的标题/副标题/要点 |
| 模板 | 否 | `coverflow-classic` | 见模板表（全部为「仅参考」，见下方资产分级） |
| 卡片数 | 否 | 4–6 张 | 建议 ≤7 张（模糊层与 3D 性能约束） |
| 模式切换 | 否 | 无 | 「模式A ↔ 模式B」动态插拔卡片 |
| 装饰 | 否 | 荧光笔高亮 | 水印图标（内联 SVG）/ 总结卡可选 |
| 语言 | 否 | 简体中文 | 页面 `lang="zh-CN"` |
| 输出路径 | 否 | `项目/<名>/index.html` | 单文件 |

## 主题 / 模板表

| 模板 | 文件 | 分级 | 交互 | 视觉特点 | 适用 |
|------|------|------|------|---------|------|
| `scroll-3d-tilt` | `assets/scroll-3d-tilt.html` | **仅参考** | 垂直滚动 + 鼠标 3D 倾斜 | 动态网格背景 + 单卡片居中 + 鼠标跟随透视 | 单页滚动沉浸演示 |
| `apple-aurora-track` | `assets/apple-aurora-track.html` | **仅参考** | 键盘 ←→ + 点击 | Apple 极光背景 + 液态玻璃轨道 + 非选中模糊后退 | 产品特性，高级感 |
| `coverflow-classic` | `assets/coverflow-classic.html` | **仅参考** | Coverflow + 键盘 + 滚轮 | 经典 3D 旋转 + 侧边栏解说 + 荧光笔 | 协议分步讲解（最通用） |
| `coverflow-watermark` | `assets/coverflow-watermark.html` | **仅参考** | 同上 | 巨型水印图标 + 大段文字 + 极简侧边栏 | 高密度技术讲解 |
| `coverflow-focus` | `assets/coverflow-focus.html` | **仅参考** | 同上 | 选中卡展开详情 + 未选中仅标题 + 总结卡 | 由浅入深渐进讲解 |

**资产分级（重要）**：`assets/` 六个文件（含 `ai-vulnerability-showcase.html`）全部为**仅参考**——依赖 Tailwind CSS Play CDN + Font Awesome 6.4.0，其中 `coverflow-classic`/`coverflow-watermark`/`coverflow-focus`/`ai-vulnerability-showcase` 另依赖 Swiper 11；断网样式崩坏、图标消失、轮播失效。文件顶部均有 `⚠ 非离线合规示例` 注释。**交付前必须内联化或改用合规基座**；合规基座：无现成同形态模板，可借 `slide-deck/assets/` 或 `flowchart/assets/` 的合规底盘改造。重写要点：Tailwind→语义 CSS（只留用到的规则）；图标→内联 SVG；Swiper→CSS 3D + 指针事件（约 80–120 行）；水印图标→放大 SVG。

## 工作流（Step 1–4）

### Step 1 · 确认主题与模板

收集参数并选模板（最通用 → classic；高级感 → aurora-track；高密度 → watermark；渐进讲解 → focus；单页沉浸 → scroll-3d-tilt）。**信息充足直接生成。** 明确告知用户：模板为仅参考资产，交付版会按合规方式重写。

### Step 2 · 规划卡片内容

每张卡片定义（建议先落一个 `cards[]` 数据块，渲染器读取）：

```yaml
卡片:
  序号: "01"
  标题: "应用数据"
  副标题: "Payload"            # mono 字体，带色
  图标: 内联 SVG（禁 emoji，sprite 优先）
  图标颜色: "#FFD60A"
  解说: "侧边栏叙述文字…"
  要点: "侧边栏底部提示"
  高亮文本: "CLEAR TEXT / HTTP"  # 荧光笔划过内容
  高亮颜色: "#FFD60A"
```

**模式切换卡片**（可选）：定义「模式A ↔ 模式B」，切换时动态插入/移除卡片（如 IPsec 传输模式 4 卡 ↔ 隧道模式 5 卡，多一张新 IP 头卡）。

### Step 3 · 生成标准

- 暗色科技风：纯黑 `#000` 或极深 `#030508` 底；卡片玻璃拟态（`backdrop-filter: blur(30px) saturate(150%)`）；卡宽 280–400px、高 380–580px；侧边栏 280–350px 半透明模糊；卡片 ≤7 张、背景层不超过 2 层模糊；
- 字体：Inter（正文）+ JetBrains Mono（代码/高亮）+ Noto Sans SC（中文），声明系统 fallback；
- 配色：Apple 系（`#0A84FF` 蓝 / `#30D158` 绿 / `#FFD60A` 黄 / `#BF5AF2` 紫）；同一实体全片锁色；
- 动画：卡片切换 3D 透视 + `cubic-bezier(0.25, 0.8, 0.25, 1)`；选中放大提亮清晰、非选中缩小变暗模糊；荧光笔划线（`background-size: 0% → 100%`）；侧边栏切换淡出→更新→淡入（300ms）；
- 交互：键盘 ←→/Home/End + 滚轮（`wheel` 被动监听 + 节流 350ms）+ 指针拖拽/点击 + 触屏；模式切换按钮 `aria-pressed`；卡片用 `<button>` 或 `role="group"` + `aria-current`；
- 降级与协议：`prefers-reduced-motion` 下卡片切换不做 3D 位移（直接淡入）、关掉鼠标跟随倾斜与自动轮播；hash `#card=n`（或 `#p=n`）与 `window.__ppts`（`pages`/`goto`/`setState({mode})`/`settle`）；`@media print` 展开每张卡；
- 单文件 HTML 内联 CSS/JS（**600–1200 行、密度优先**）；数据集中一处；
- 模板起步时 cp 后只读标记区域，不通读成片。

### Step 4 · 验收与交付

```bash
node <ppts-html 根>/scripts/qc_html.js "<输出目录>/index.html" --json "<输出目录>/_qc/qc.json"
node <ppts-html 根>/forms/video-shots/scripts/shot.js "<输出目录>/index.html" 2600 "_qc/card2.png"
```

浏览器打开 + 截图抽查：卡片 3D 变换中间态（切换后 300ms）无文字重影/遮挡、荧光笔动画完整、模式切换插拔后索引与侧栏一致、侧边栏与卡片同步、键盘/触控/滚轮三路可用、断网打开样式与图标完整。交付：文件路径 + 卡片清单摘要 + 询问调整。

## 交付前 checklist

- [ ] 零外链：仅 Google Fonts（`display=swap`）且离线可降级；无 CDN 框架/图标字体（Tailwind/FA/Swiper 仅参考资产已内联化或改用合规基座）
- [ ] 无 emoji 作图标；图标为内联扁平 SVG；颜文字仅文本装饰
- [ ] 终态静帧可读：当前卡片/侧栏/高亮在静止画面信息完整
- [ ] 无重叠遮挡、无滚动条穿帮（含 3D 切换中间态、模式插拔过程）
- [ ] `prefers-reduced-motion` 下降级（卡片直接淡入、关闭鼠标倾斜/自动轮播）
- [ ] hash 深链可用（`#card=n` / `#p=n`）与 `window.__ppts`（含 `setState({mode})`）就绪
- [ ] 卡片 ≤7 张、背景模糊 ≤2 层；键盘/触控/滚轮三路可用；侧栏与卡片索引一致
- [ ] 模式切换插拔正确（卡片数/侧栏文案/指示器同步）；荧光笔动画完整
- [ ] `qc_html.js` error 全 0、warn 已逐条确认；截图逐张看过

## 参考索引

- Prompt 模板：[references/prompts.md](references/prompts.md)（已对齐 v2.3.3 红线）
- 仅参考成片：`assets/scroll-3d-tilt.html`、`assets/apple-aurora-track.html`、`assets/coverflow-classic.html`、`assets/coverflow-watermark.html`、`assets/coverflow-focus.html`、`assets/ai-vulnerability-showcase.html`（顶部均带 `⚠ 非离线合规示例`）
- [入口 SKILL.md](../../SKILL.md)｜[共享 design-tokens](../../../shared/design-tokens.md)｜[导出协议](../../references/export-protocol.md)
- 脚本：`<ppts-html 根>/scripts/qc_html.js`、`<ppts-html 根>/scripts/export_html.js`、`<ppts-html 根>/forms/video-shots/scripts/shot.js`
