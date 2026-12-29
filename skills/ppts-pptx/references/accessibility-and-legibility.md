# 无障碍与投影可读性（accessibility & legibility）

> 用途：WCAG 2.2 条款 → deck 落点、alt text / 阅读顺序 / 色盲安全 / 投影字号 / 动效敏感 → 缺陷门清单。
> 配套：[shared/design-tokens.md](../../shared/design-tokens.md)、[design-principles.md](design-principles.md)、[pptx-cjk-typography.md](pptx-cjk-typography.md)、[color-and-theme.md](color-and-theme.md)、[review-and-delivery.md](review-and-delivery.md)。

## 1. WCAG 2.2 速查（与 deck 直接相关的 SC）

| SC | 级别 | 要求 | deck 落点 |
|---|---|---|---|
| 1.4.3 对比（最小） | AA | 文本 4.5:1；大字（18pt 或 14pt 粗体）3:1 | 正文/图注/轴标签/按钮文字；PPTX 按 pt 判定；HTML@1920 按 2px=1pt 换算 |
| 1.4.11 非文本对比 | AA | 图形对象/UI 部件对相邻色 ≥3:1 | 图表系列、线条、图标、输入框、翻页按钮 |
| 1.4.1 颜色的使用 | A | 颜色不能是唯一视觉手段 | 系列加直接标签/线型/形状；状态灯配文字/符号；正负配 ↑↓ |
| 1.3.1 信息与关系 | A | 结构化语义可被程序化识别 | HTML 用真实 h1–h3/p/ul/table；PPTX 用标题占位符/列表/表格，不把表格画成文本框 |
| 1.3.2 有意义的顺序 | A | 阅读顺序与视觉顺序一致 | HTML DOM 顺序=视觉顺序；PPTX 选择窗格顺序；装饰置后/标装饰 |
| 2.4.6 标题和标签 | AA | 标题描述主题/目的 | 每页唯一标题（可用隐藏标题占位符）；HTML 每页唯一 h1 |
| 2.2.2 暂停、停止、隐藏 | A | 自动移动/闪烁/滚动/更新 >5s 可暂停 | 自动播放的 HTML 提供暂停键；PPTX 自动翻页需显式要求并给节奏 |
| 2.3.1 三次闪烁 | A | 1 秒内闪烁 ≤3 次 | 转场用淡入；不用快速闪烁/频闪 |
| 1.4.4 调整文本大小 | AA | 文本可放大到 200% 不丢信息 | HTML 用 rem/em；PPTX 另附 PDF/大纲文本替代 |
| 1.4.12 文本间距 | AA | 用户覆盖行高/字距/段距不丢内容 | HTML 容器定高需谨慎；备注区可滚动 |
| 2.4.7 焦点可见 | AA | 键盘焦点可见 | HTML 翻页按钮/链接可见 focus ring；←→/Space 可用 |
| 2.4.11 焦点不被遮挡 | AA | 焦点元素不被粘性内容遮挡 | 固定页脚/进度条不盖交互控件 |
| 2.5.8 目标尺寸 | AA | 指针目标 ≥24×24 CSS px | HTML 翻页/目录按钮 ≥44×44px 更稳 |
| 1.2.2 字幕 | A | 预录视频有字幕 | 内嵌视频/录屏需字幕/文字稿 |
| 3.1.1 页面语言 | A | 语言可程序化识别 | HTML `lang="zh-CN"`；混合 EN 片段 `lang="en"` |
| 2.5.7 拖动 | AA | 拖动有非拖动替代 | 仅当 HTML 有拖拽交互时 |

## 2. alt text（替代文本）——每张图片/图表/示意图必须有

- 写法：**结论 + 关键数字 + 注释**，与图一致；不是「图片」「图表 1」。
  - 图表：「堆叠条形图：2026Q3 营收增量中，华东贡献 62%，为各区域最高。」
  - 照片：「门店店员用扫码枪盘点货架（2026 年 3 月，上海旗舰店）。」
  - 示意图：「三步流程：预约→上门→验收；第 2 步可并行。」
- 位置：写进 shape 的 `descr` 属性（PowerPoint 选择窗格/替代文字可读），不是只在旁注里写。python-pptx 片段：

~~~python
def set_alt_text(shape, text: str) -> None:
    cNvPr = shape._element.xpath(".//p:cNvPr")[0]   # p:sp / p:pic / p:graphicFrame 均适用
    cNvPr.set("descr", text)
    if not cNvPr.get("title"):
        cNvPr.set("title", text[:64])
~~~

- 纯装饰元素（分隔线、背景纹理）标装饰（`sp:decoration`，可置后或标 decorative），不写无意义 alt。
- 图表数据还需文字替代：页内 takeaway/解读要点已承担「脱离图形也能读懂」；只在图里、页面上没有的结论 = 缺陷。
- 数据来源与口径写进页脚/注释（见 [data-and-charts.md](data-and-charts.md)）。

## 3. 阅读顺序与结构

- PPTX 的阅读顺序由 shape 的 z-order（选择窗格自下而上）决定：**标题最先、正文/图其次、页脚/来源最后**；装饰形状放到后面。
- 尽量用标题占位符而不是「把大字画成文本框」；每页唯一标题（即使是视觉隐藏的标题占位符）。
- 表格：用真实表格对象（不是文本框拼表格）；首行设表头行（`tblPr firstRow="1"`），不合并/嵌套单元格；数值右对齐；脚注可追溯。
- 视觉顺序=阅读顺序：左右两栏先左后右；上下先上后下；不要把结论放在页脚而正文先读。
- 交付自查：PowerPoint「开始→选择→选择窗格」逐页看顺序；或脚本按 shape 顺序导出文本核对。

## 4. 色盲安全与灰度可读

- 不用红/绿作为唯一区分：系列加直接标签/线型（实线/虚线）/形状（圆/方/三角）；状态灯 = 颜色 + 文字/符号（▲▼● + 达成/未达）。
- 语义色之外再给文字：正负写成 +18% / −5%，不只靠颜色。
- 色板优先选对红绿色盲友好的组合（蓝/橙、蓝/黄、紫/绿等）；图表系列色在灰度/色盲模拟下仍能区分。
- 参考：数据可视化色盲检查（Datawrapper 自动色盲检查）；无工具时把渲染页转灰度自查。

## 5. 投影距离-字号表

1pt = 2px @1920×1080 舞台；下列为**设计目标**（宿主机检 8pt 只是兜底，不是目标，见 [pptx-cjk-typography.md](pptx-cjk-typography.md)）：

| 场景 | 观看距离 | 标题 min | 正文 min | 图注/来源 min | 备注 |
|---|---|---|---|---|---|
| 录屏/视频 | 1–3m | 28pt / 56px | 16pt / 32px | 11pt / 22px | 可稍密；字幕另按视频规范 |
| 小会议室（≤10 人） | ≤6m | 28–32pt | 16–18pt | 11–12pt | 不需 30pt 大字；投影仪需实测 |
| 教室/中厅 | 6–12m | 32–36pt | 18–22pt | 12–14pt | 后排可读优先 |
| 礼堂/大会 | >12m | 36–44pt | 20–24pt | 14–16pt | 发布会可 30pt 下限（10/20/30） |
| 学术/政务/医疗（保守） | 任意 | 32pt+ | 18–20pt+ | 12pt+ | 无动效或淡入；证据与来源优先 |

- 正文长行 ≤28–32 个汉字（约 60% 内容宽度），超出拆栏或改列表。
- 每页 1 个主信息；正文 ≤4 点 × 2 行；可见中文字符（不含来源）≤60 字为宜；读者 5–10 秒能拿到本页结论；高密度页后接呼吸页。
- 密度/可读性自检：缩到 30% 仍能辨主标题/主数字；从房间最后一排看图注/来源是否可读；在目标投影机实测亮度/对比/色偏。
- 对比目标：正文 ≥7:1，绝对下限 4.5:1；大字 ≥3:1；图形 ≥3:1；避免薄字重（<400）、浅灰正文、纯红/纯绿小字。

## 6. 动效敏感与默认降级

- 科研、学术、医疗、政务、印刷与无障碍敏感场景：默认无动效或简单淡入，除非用户明确要求（见 [design-principles.md](design-principles.md)）。
- 页间切换只用一种（fade/无）；不用频闪、弹跳、快速旋转；自动翻页需与用户确认节奏并说明如何停止。
- **静态导出（PDF/PNG）必须完整可读**：每条重要信息不依赖动画/hover/颜色。
- HTML 线：提供暂停/停止；`@media (prefers-reduced-motion: reduce)` 关闭非必要动效；键盘可翻页；focus ring 可见；翻页/目录按钮 ≥44px；`lang="zh-CN"`；视频/录屏配字幕。
- 截图/备注：视觉门 PNG 只能验证静态帧，动效在 PowerPoint/WPS 放映模式确认，并在交付说明写清限制。

## 7. 可机检项与验收清单

**可机检（脚本/宿主门）**：

- 字号：`check_typography.py --min-size-pt 14`（显式传才生效）或模板契约 role 级字号；8pt 宿主机检只兜底。
- 字体：`check_typography.py --font 微软雅黑 ...` 与 `--font-ea`（东亚字体白名单 + 缺 a:ea 告警）；模板任务用 `check_template_conformance.py --contract` 按 role 校验字号/字体/行距/颜色。
- 配色数：`check_typography.py --max-colors 4`；对比度可由 `pptx_theme`/`ppts_vi.theme.contrast_ratio` 离线验算（当前未接入 validate 全量扫描，属视觉门人工项）。
- 结构：`validate_pptx.py` 查占位符/空页/断链；`ppts_qc` 可一次跑结构/排版/一致性。

**视觉/人工清单（交付前逐页）**：

1. 每页都有（可隐藏的）唯一标题；标题即页面结论。
2. 每个图片/图表/示意图都有 alt text（结论 + 关键数字 + 注释），与图一致。
3. 正文/图注对比达标（PNG 抽样计算）；灰度下仍可读。
4. 颜色不是唯一编码（系列有直接标签/线型/形状；状态有文字）。
5. 表格有表头行、无合并/嵌套；数值右对齐；脚注可追溯。
6. 阅读顺序与视觉顺序一致（选择窗格检查）。
7. HTML：lang=zh-CN、键盘可翻页、焦点可见、目标 ≥24px（建议 44px）、无自动循环或可暂停、prefers-reduced-motion 生效。
8. PPTX：无自动切换/闪烁；转场简单；字号 ≥ 场景下限；无伪斜体；字体回退已预检。
9. 视频/录屏有字幕/文字稿；关键信息不只存在于音频。
10. 静态导出完整可读；交付包附「无障碍与投影检查结论」（PASS/未执行项）。

**机检错误码参考**（后续接入）：`A11Y-CONTRAST-TEXT`(FAIL)、`A11Y-CONTRAST-NONTEXT`(WARN)、`A11Y-TITLE-MISSING`(FAIL)、`A11Y-TITLE-DUPLICATE`(WARN)、`A11Y-ALT-MISSING`(FAIL)、`A11Y-COLOR-ONLY`(FAIL)、`A11Y-READING-ORDER`(FAIL)、`A11Y-TABLE-HEADERS`(WARN)、`A11Y-MOTION-AUTOPLAY`(FAIL)、`A11Y-FLASH`(FAIL)、`A11Y-LANG`(FAIL)、`A11Y-FONT-SIZE`(FAIL)、`A11Y-DENSITY`(WARN)、`A11Y-LINK-TEXT`(WARN)、`CJK-ITALIC`(FAIL)、`CJK-FALLBACK`(WARN)。

> 机检 PASS 不能替代视觉门：alt 质量、阅读顺序、对比度抽检、图表是否误导仍需人工/视觉复核。
