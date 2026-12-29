---
name: super-ppts-html-video-shots
description: >
  视频/课程/解说文案的「每镜头一个 HTML」成片级演示动画：统一电影化播放器
  底盘 + 每页一种完全不同的视觉风格 + 镜头语言 + 同步音效 + 双角色表情吐槽。
  分镜演示页、视频配套动画、录屏即成片。
metadata:
  short-description: 电影化分镜演示（角色立绘体系）
  parent: super-ppts-html
---

# 视频分镜演示动画（video-shots）

一个镜头 = 一个独立 HTML：统一播放器底盘 + 每页一种完全不同的视觉风格，全屏录屏即成片。内容开放（技术实测/产品发布/课程/叙事皆可），不变的是电影化机制、镜头语言与完成度标准。

> 入口共享工作流与全线红线见 [../../SKILL.md](../../SKILL.md)；共享约束见 [../../../shared/design-tokens.md](../../../shared/design-tokens.md)。

## 输入参数表

| 参数 | 必填 | 默认 | 说明 |
|---|---|---|---|
| 素材（大纲/口播稿/画面设计/口述） | 是 | — | 通读后拆成分镜列表 |
| 分镜列表 + 口播时间戳 | 否 | 由素材拆出 | 时间轴对齐基准；每镜时长 `DUR` = 规定时长 ±0.5s |
| 角色素材 | 否 | anan / shery | 复制到输出目录（勿读内容） |
| 视觉风格 | 否 | 按 style-cards 选题 | 相邻镜头风格/字体/配色不同，整辑不重复 |
| 输出目录 | 否 | `项目/<名>/` | 每镜一个 HTML + `index.html` 总览 |
| 语言 | 否 | 简体中文 | 页面 `lang="zh-CN"` |

## 主题 / 模板表

| 用途 | 资产 | 分级 | 说明 |
|---|---|---|---|
| 播放器底盘 | `assets/template.html` | **合规基座**（可直接 cp） | 黑场起手、虚拟时钟、HUD、WebAudio 六原语、cue 表、camTo/camFocus；仅 Google Fonts、图标内联 SVG |
| 角色立绘 | `assets/characters/anan/`（15 情绪）、`assets/characters/shery/`（20 情绪） | **合规基座**（可直接 cp） | `cp -r` 到输出目录；勿读内容 |
| 风格卡 | [references/style-cards.md](references/style-cards.md)（40 种风格） | 参考件 | 选型即查：字体/主色/材质/样板页号 |

> **style-cards 的 examples 说明**：`style-cards.md` 表头的 `examples/glm-5.3-range-test/`、`examples/doubao-paper-detective/` 是**外部成片样板编号**（样板页号从 0-1 起），本包**不随附** `examples/` 目录；按风格名与字体/主色/材质查表即可，需要局部对照时 grep 现有成片后按行号窗口读 ≤80 行。

## 创作哲学

1. **风格轮换**：连续镜头绝不同风格。问「这段内容若是一件实物/一个场所，它是什么」——复古报纸、POS 小票、审讯室、像素游戏……把抽象内容**具象成一个世界观**，页面就活了。
2. **禁默认科技暗色**：黑底+霓虹+玻璃拟态两页即疲劳，除非内容本身是终端主题。
3. **想象力优先**：底盘之上放开写——会砸下的印章、掉进存钱罐的硬币，用户要惊喜感。
4. **完成度是纪律**：元素有入有出（或定格）、无重叠遮挡、无孤儿元素、结尾有重播暗示、数据有出处角注。
5. **音画同步**：关键动作有音效、镜头移动配 whoosh；安静也是设计。

## Token 纪律（硬性）

- **禁止通读** `assets/template.html` 与任何成片页（单个 20–50KB，读完耗尽预算）。
- 模板一律 `cp` 复制后**只读标记区域**（第 1 步）；成片页仅当写完仍卡壳时，grep 定位后按行号窗口读 ≤80 行。
- 机制与风格知识优先取自 `references/` 三份浓缩文档，不要现场读源码反推。

## 工作流（Step 1–4）

### Step 1 · 输入与风格分配表（先确认再动工）

通读素材（大纲/口播稿/画面设计/口述），拿到分镜列表 + 口播时间戳（时间轴对齐基准）+ 角色素材。排表 `镜头|时长|视觉风格|字体组合|主色`：相邻不同风格、整辑不重复、**同一实体全系列锁同一颜色**（观众靠颜色跨页追踪）。表给用户确认后再动工。角色素材复制（勿读内容）：

```bash
cp -r <ppts-html 根>/forms/video-shots/assets/characters/anan "<输出目录>/"    # 安安 15 情绪立绘
cp -r <ppts-html 根>/forms/video-shots/assets/characters/shery "<输出目录>/"   # 橘雪莉 20 情绪（笨蛋吐槽役，重点页与安安同框）
```

### Step 2 · 逐页实现（cp 起步，只读标记区）

```bash
cp <ppts-html 根>/forms/video-shots/assets/template.html "<输出目录>/shot-x-x_名称.html"
grep -n "改这里\|DUR=" "<输出目录>/shot-x-x_名称.html"    # 行号地图（7 处改这里 + DUR）
```

用 Read 的 offset/limit 只读标记行附近区域（字体 link + 舞台底色 / 画面层 CSS / 画面 HTML / cue 表 + DUR），逐一替换：① 字体与配色（Google Fonts 随风格，声明 fallback）；② 重写画面层；③ 按口播时间戳写 cue（注释引用口播句，如 `// 5:20「正常充值」`）；④ `DUR` = 规定时长 ±0.5s。底盘（引导脚本/音效引擎/时间轴/镜头调度/HUD）不动。

按需读参考（都很小）：[references/mechanics.md](references/mechanics.md) 播放器+镜头+音效机制 ｜ [references/style-cards.md](references/style-cards.md) 40 种风格卡片 ｜ [references/character-reactions.md](references/character-reactions.md) 双角色吐槽体系。

**协议与降级**：`window.__ppts = { kind: 'clock', pages, time(ms), settle }`（逐镜可 `time(ms)` 定格）；hash `#t=ms` 或 `#p=n`；`prefers-reduced-motion` 下保留手动播放/暂停、去掉自动连播；`@media print` 输出当前帧。

### Step 3 · 质检

```bash
node <ppts-html 根>/forms/video-shots/scripts/shot.js "<输出目录>/shot-x-x_名称.html" 6000 "_qc/t6s.png"
node <ppts-html 根>/scripts/qc_html.js "<输出目录>/shot-x-x_名称.html" --json "<输出目录>/_qc/qc.json"
```

多时间点无头截图（0、30–45%、75–85%、DUR−200ms），逐张查重叠遮挡/中间态穿帮/收尾定格，最后完整播一遍。

### Step 4 · index 总览与交付

按章节分组的导航卡（编号/时长/标题/风格标签），自成一格风格；每镜最终状态可重播、有结束暗示。交付：输出目录 + 分镜清单摘要 + 询问调整。

**翻新已有页面**：先盘点并列清单（用户点名保留的页面一字不动）→ 底盘统一注入 → 逐页重设计画面层 → 补角色/镜头/音效 cue → 质检。

## 交付前 checklist

- [ ] 零外链：仅 Google Fonts（`display=swap`）且离线可降级；无 CDN 框架/图标字体
- [ ] 无 emoji 作图标；图标为内联扁平 SVG；颜文字仅文本装饰（不得替代图标）
- [ ] 终态静帧可读：收尾定格（最后一帧）画面信息完整、体面
- [ ] 无重叠遮挡、无滚动条穿帮（含中段快闪/双人同框/镜头运动中）
- [ ] `prefers-reduced-motion` 下降级（保留手动播放/暂停、去掉自动连播）
- [ ] hash 深链可用（`#t=ms` / `#p=n`），刷新保持时刻/镜号；`window.__ppts.time(ms)` 可定格
- [ ] 黑场「启动播放」起手，2s 渐变后开演；1920×1080 自适应；HUD 底部唤出；可暂停重播；DUR 准确（末 cue ≤ DUR−500ms）
- [ ] 相邻镜头风格/字体/配色不同；无默认科技暗色；关键节拍有镜头运动 + whoosh、关键动作有音效
- [ ] 角色出场**每页 ≥2 次**（中段 30–45% DUR 快闪 + 结尾 75–85% 定场，短页仅结尾）；气泡用统一强约束模板（见 character-reactions.md）
- [ ] 字幕条逐句对齐口播、关键词高亮；数据角注出处；index 可逐页打开
- [ ] `qc_html.js` error 全 0、warn 已逐条确认；截图逐张看过

## 参考索引

- 机制：[references/mechanics.md](references/mechanics.md)；风格卡：[references/style-cards.md](references/style-cards.md)；角色反应：[references/character-reactions.md](references/character-reactions.md)
- 合规基座：`assets/template.html`、`assets/characters/anan/`、`assets/characters/shery/`
- [入口 SKILL.md](../../SKILL.md)｜[共享 design-tokens](../../../shared/design-tokens.md)｜[导出协议](../../references/export-protocol.md)
- 脚本：`<ppts-html 根>/forms/video-shots/scripts/shot.js`、`<ppts-html 根>/scripts/qc_html.js`、`<ppts-html 根>/scripts/export_html.js`
