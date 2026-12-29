---
name: super-ppts-html-phone-ui
description: >
  手机系统 UI 风格的电影化网页演示：观众像在看一台真手机的精心编排录屏——
  锁屏通知、聊天、设置页、控制中心、App 界面逐镜头呈现，HyperOS/MIUI 级
  手感动效 + 虚拟时钟播放器，全屏录屏当成片。
metadata:
  short-description: 手机系统 UI 风格演示
  parent: super-ppts-html
---

# 手机系统 UI 演示动画（phone-ui）

把任意内容做成一辑**看起来像真手机精心编排录屏**的网页动画：1920×1080 舞台中央一台 3D 姿态活灵活现的手机，内容通过锁屏通知、聊天、设置页、控制中心、App 界面等**系统组件**逐镜头呈现。整辑接入电影化播放器（黑场起手 / 虚拟时钟 / 分段进度跳转 / 静音开关），可直接全屏录屏当成片。

> 入口共享工作流与全线红线见 [../../SKILL.md](../../SKILL.md)；共享约束见 [../../../shared/design-tokens.md](../../../shared/design-tokens.md)。

与 video-shots（分镜风格轮换体系）同源的播放器底盘，但画面法则完全不同：**不是 40 种风格轮换，而是全系列统一一套 HyperOS/MIUI 设计语言**，靠「壁纸渐变 + 系统场景 + 手机 3D 动作」制造镜头差异。

## 输入参数表

| 参数 | 必填 | 默认 | 说明 |
|---|---|---|---|
| 素材（功能清单/大纲/口播稿/知识点） | 是 | — | 通读后拆成镜头表 |
| 镜头数 | 否 | 5–9 个 | 每个 6–12s；画面顺序先出分镜表确认 |
| 系统场景 | 否 | 按叙事弧自动 | 锁屏/通知/聊天/设置/控制中心/弹窗/App 页… |
| 壁纸渐变主题 | 否 | 每镜独立渐变 | 实体颜色全系列锁定 |
| 音效 | 否 | 默认静音、HUD 可开 | WebAudio 合成 |
| 输出目录 | 否 | `项目/<名>/` | 每镜一个 HTML + `index.html` 总览 |
| 语言 | 否 | 简体中文 | 页面 `lang="zh-CN"` |

## 主题 / 模板表

统一 **HyperOS/MIUI 设计语言**（无多主题表；差异靠系统场景 + 壁纸 + 手机 3D 动作）：

| 资产 | 分级 | 说明 |
|---|---|---|
| `assets/template.html` | **合规基座**（可直接 cp） | 虚拟时钟播放器、音效引擎（默认静音）、1920×1080 舞台 + 氛围层、真手机（侧键/天线带/挖孔/反光/状态栏/Home 条）、phoneTo 3D 姿态、背景大字幕、HUD 分段进度与镜头跳转、镜头调度 |
| `assets/examples/kexue/` | **合规基座**（可直接 cp） | 8 镜头成片级样板 + `index.html`；写某种系统场景前先读对应镜头（双击 index 可运行） |

叙事弧参考（实测有效）：**锁屏开场（手机登场+通知）→ 核心交互（App 打开/对话/流程）→ 数据沉淀（仪表盘/图谱）→ 锁屏收尾（回顾+熄屏+品牌卡）**。

## 创作哲学（决定一切产出质量）

1. **一切信息都要变成「手机里发生的事」**。禁止把普通网页元素（普通段落/按钮/导航栏）铺进屏幕——论点变锁屏通知、对话变聊天气泡、数据变圆环滑条、流程变设置列表。像真录屏，不是 PPT。
2. **真机感来自细节**：机身侧键与天线带、挖孔摄像头、屏幕反光、实时状态栏、Home 指示条、壁纸视差。观众潜意识里信了这台手机，演示才有说服力。
3. **手机是活的演员**：有 3D 姿态（摇摆/前倾/横过来/旋走退场），点按会前倾、盖章会震动、强调会转向观众。一台静止的手机=一张截图。
4. **镜头连续性是铁律**：整辑统一背景氛围；除首镜头外手机直接在场（不重播登场动画），每镜初始姿态「接续上镜余韵」。
5. **两侧大字幕是舞台的一部分**：口播文案不放底部字幕条，而是放在背景层（手机图层下方）左右两侧，渐变文字 + 多种入场效果，大而有冲击力。
6. **每个镜头只讲一件事**：一句话 + 一个视觉主体，6–12 秒一次完整的系统交互。

## 工作流（Step 1–4）

### Step 1 · 理解输入与分镜表确认

通读用户素材，把内容拆成 **5–9 个镜头（每个 6–12s）**，输出分镜表让用户确认后再动工：`镜头 | 时长 | 系统场景(锁屏/通知/聊天/设置/控制中心/弹窗/App 页…) | 壁纸渐变主题 | 手机 3D 动作设计 | 承载的信息点`。

### Step 2 · 逐页实现

**从 `assets/template.html` 复制起步**——内置全部底盘（见模板表）。然后只改画面层与 cue：cue 注释标注节拍（`// 通知②：AI 出题`），DUR = 规定时长 ±0.5s。

子系统规范按需读：

- [references/player-and-navigation.md](references/player-and-navigation.md) — 播放器底盘 / HUD 分段跳转 / 静音开关 / 镜头间导航
- [references/phone-stage.md](references/phone-stage.md) — 手机解剖（机身细节/壁纸/状态栏）与 phoneTo 3D 姿态系统全部动作
- [references/bg-captions.md](references/bg-captions.md) — 背景层大字幕：11 种入场效果库 + 逐字拆字工具
- [references/system-ui-patterns.md](references/system-ui-patterns.md) — 系统 UI 组件库（通知/聊天/设置/弹窗/App 打开转场…）+ 内容转译映射表 + 镜头连续性规则

**协议与降级**：`window.__ppts = { kind: 'clock', pages, time(ms), settle }`；hash `#t=ms` 或 `#p=n`；`prefers-reduced-motion` 下保留手动播放/暂停、去掉自动连播与 3D 翻滚；`@media print` 输出当前帧。

### Step 3 · 质检

无头截图（虚拟时钟可快进到任意毫秒）：

```bash
node <ppts-html 根>/forms/video-shots/scripts/shot.js "<输出目录>/shot-1.html" 6000 "_qc/t6s.png"
node <ppts-html 根>/scripts/qc_html.js "<输出目录>/shot-1.html" --json "<输出目录>/_qc/qc.json"
```

逐张检查：**真机感**（像录屏吗？）/ **重叠遮挡**（两侧大字与手机、屏幕内元素）/ **中间态穿帮**（玻璃面板后的孤儿元素）/ **连续性**（本镜初始姿态是否接上镜结尾）/ **收尾定格**。最后完整播一遍听音效节奏。

### Step 4 · index 总览与交付

与正片同一设计语言的导航页：按幕分组卡片（编号/时长/标题/系统场景标签/壁纸色 glow），页脚标注快捷键与录屏指引。交付：输出目录 + 分镜清单摘要 + 询问调整。

## 交付前 checklist（缺一即未完成）

- [ ] 零外链：仅 Google Fonts（`display=swap`）且离线可降级；无 CDN 框架/图标字体
- [ ] 无 emoji 作图标；图标为内联扁平 SVG；颜文字仅文本装饰
- [ ] 终态静帧可读：收尾镜头熄屏 + 品牌卡定格体面
- [ ] 无重叠遮挡、无滚动条穿帮（两侧大字与手机、屏幕内元素、中间态玻璃面板）
- [ ] `prefers-reduced-motion` 下降级（保留手动播放/暂停、去掉自动连播与 3D 翻滚）
- [ ] hash 深链可用（`#t=ms` / `#p=n`），刷新保持时刻/镜号；`window.__ppts.time(ms)` 可定格
- [ ] 黑场「启动播放」起手；1920×1080 舞台自适应；HUD 默认隐藏、底部唤出
- [ ] HUD 分段进度条（每镜头一段）可点击跳转；Space 暂停 / R 重播 / ←→ 切镜头
- [ ] 音效 WebAudio 合成、**默认静音**、HUD 喇叭开启
- [ ] 手机全细节：侧键/天线带/挖孔/反光/状态栏 SVG 图标/Home 条；壁纸视差 + Ken Burns
- [ ] 全系列统一背景氛围；每镜头独立壁纸渐变，实体颜色全系列锁定；首镜头手机 3D 登台，其余镜头手机直接在场、初始姿态接续上镜
- [ ] 每镜头 ≥2 次手机 3D 动作（摇摆/前倾/横转…）；标志性 App 打开转场 ≥1 次
- [ ] 口播文案在背景层左右两侧：渐变文字、大字号、每镜换效果；屏幕内一切元素都是系统组件；无真实品牌商标
- [ ] 弹性入场 cubic-bezier(.34,1.56,.64,1)；列表 stagger 60–80ms；毛玻璃层级 ≥2 层；index.html 可逐页打开
- [ ] `qc_html.js` error 全 0、warn 已逐条确认；截图逐张看过

## 参考索引

- 参考件：[references/player-and-navigation.md](references/player-and-navigation.md)、[references/phone-stage.md](references/phone-stage.md)、[references/bg-captions.md](references/bg-captions.md)、[references/system-ui-patterns.md](references/system-ui-patterns.md)
- 合规基座：`assets/template.html`、`assets/examples/kexue/`（`index.html` + `shot-1.html`…`shot-8.html`）
- [入口 SKILL.md](../../SKILL.md)｜[共享 design-tokens](../../../shared/design-tokens.md)｜[导出协议](../../references/export-protocol.md)
- 脚本：`<ppts-html 根>/forms/video-shots/scripts/shot.js`、`<ppts-html 根>/scripts/qc_html.js`、`<ppts-html 根>/scripts/export_html.js`
