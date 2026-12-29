# 验收、返工与交付（PPTX 交付线）

交付级 deck 的质量门与闭环协议。核心纪律：**机检先于视觉，视觉门优先于
缺陷门；不要在还有实质问题时宣告 PASS；一切可复现修改落到生成脚本。**

> 配套：返工症状库 [rework-casebook.md](rework-casebook.md)、无障碍清单 [accessibility-and-legibility.md](accessibility-and-legibility.md)、备注验证 [speaker-notes.md](speaker-notes.md)、脚本真源 [scripts-reference.md](scripts-reference.md)、模板包预算 [template-pack-and-outline.md](template-pack-and-outline.md)。

## 三层验收（机检层 → 视觉门 → 缺陷门）

**机检层**（渲染前，三个脚本——都不依赖 LibreOffice，降级路径也可用）：

```bash
python3 <包根>/skills/ppts-pptx/scripts/validate_pptx.py deck.pptx
python3 <包根>/skills/ppts-pptx/scripts/check_typography.py deck.pptx \
  --min-size-pt 14 --font 微软雅黑 --font-ea 微软雅黑 --max-colors 4
python3 <包根>/skills/ppts-pptx/scripts/check_typography.py deck.pptx --spec template-spec.json --max-colors 4
python3 <包根>/skills/ppts-pptx/scripts/check_template_conformance.py deck.pptx \
  --contract <契约.json>                                  # 未转换上传模板任务必做
```

任务流/工具优先：`ppts_qc` 可一次跑结构/排版（+ 有 `contractPath` 时一致性），返回 `{ok, code?, message, checks[], blockers[], reports[]}`，未过为 `code=qc-blocked`。

- **结构**（validate_pptx.py）：容器完整性（zip CRC）、必要部件、rels 引用闭包
  （悬空引用 = PowerPoint 报「需要修复」的主因）、占位符内容 QA（lorem/TODO/待补充…）；
- **排版**（check_typography.py）：最小字号 / 字体白名单 / 东亚字体（`--font-ea`，并告警缺 `a:ea` 的 run）/ 配色数 / 规范外字号——把模板与用户声明的排版约束变成可判定的门。**`--spec template-spec.json` 只取规范字体白名单与「规范外字号」WARN，不推导全局最小字号**：全局下限必须显式 `--min-size-pt`（项目目标正文 14pt、图注 11pt；宿主机检 8pt 只是兜底），按 role 的严格字号由一致性脚本查。规则来源：`ppts_templates` 返回的 `constraints`（模板描述 + 全局风格备注）、`template_spec.py` 从**模板页文字**读出的 `levelRules`，以及契约 `levels[]`。缺这一步时「最小10号字 / 字体微软雅黑 / 颜色最多4色」无人校验——实机曾出现 8pt 小字与宋体/Arial 混排却全绿交付；
- **模板一致性**（check_template_conformance.py）：按 shape 标签 `sp:<role>` 逐层级核对
  字体/字号/行距/颜色（契约带 `fontEa/ea` 字段时同时核对 `a:ea` 东亚字体）；未打标签 = UNVERIFIED。它补上 check_typography 不做层级归属、不查上界的洞（标题 28pt 与标题/正文颠倒都可能被旧门放过）；
- **FAIL 必须先修才能进视觉门**；WARN（空页、缺元数据、规范外字号）记录并判断。
- 任务流里 `ppts_task action=done` 会由宿主再跑这三道门；`qc-blocked` 的 blockers
  必须逐条修生成脚本，不能绕过。
- 模板包任务（内置/自定义包）走 `vi_build` 的 strict 预算门（退出码 2=NEEDS_REVISION 不落盘），按 `budget_issues[].fix` 改 outline 文案/换版式（≤3 轮）；不要与未转换上传模板的 `ppts_contract` 路径混用——详见 [template-pack-and-outline.md](template-pack-and-outline.md)。

**视觉门**（对照锁定方向，在渲染 PNG 上）：

- 锁定的视觉论点在最终结果里是否依然可见（色彩/字体/栅格/装饰语言）；
- 每页有清晰的视觉锚点与完整的 takeaway；
- 留白高标准：先识别空白区的**意图角色**（焦点、节奏、层级、图片呼吸），
  识别不出角色的空区域 = 设计缺陷，标 `NEEDS_REVISION`；
- 极简 = 减少非必要元素，不是交付一页没规划完的页面。

**缺陷门**（结构可读性）：

- 无溢出、无重叠、无破图、无占位文本；
- 图表有明确结论、标签可读；
- 对比度、CJK 字体回退、阅读顺序（静态导出可理解）。
- 逐项清单与机检映射（WCAG 2.2 对照、alt text、阅读顺序、色盲安全、投影距离-字号表、动效敏感）见 [accessibility-and-legibility.md](accessibility-and-legibility.md)；图表专项见 [data-and-charts.md](data-and-charts.md)；中文回退/避头尾见 [pptx-cjk-typography.md](pptx-cjk-typography.md)。

## 验收契约与 issue 记录格式

Brief 确认阶段生成的验收表（R1/R2… 每条 MUST 配可观察证据）是返工闭环的
对照基准。每轮检视逐行记录：

```text
Visual review: NEEDS_REVISION
Requirement: R2 [MUST]
Slide 4, right chart: labels are too small and the chart has six low-value categories.
Cause: chart region is too narrow for the selected data.
Action: keep the four material categories, enlarge labels, and rerender.
```

- 状态只允许 `PASS / NEEDS_REVISION / BLOCKED`。
- **存在实质问题时不得 PASS**；每次实质修订后重跑构建 → 渲染 → PNG 复核。
- 方向性失败（参考迁移、图片策略、构图、层级、页面架构）回到对应决策层修；
  局部缺陷（溢出、对齐、对比度）才局部修改。

## 渲染链降级协议

渲染验收工具：`python3 <包根>/skills/ppts-pptx/scripts/render_pptx.py deck.pptx`
（或 ppts_render 工具）。链路 = soffice 转 PDF + pdftoppm 转 PNG。

1. **soffice 或 pdftoppm 缺失**：先引导安装后重试——
   macOS `brew install --cask libreoffice` + `brew install poppler`；
   Linux `apt install libreoffice poppler-utils`；Windows 从 LibreOffice 官网
   安装并将 `soffice.exe` 加入 PATH。
2. **用户无法/拒绝安装**：降级为「机检 + 重开校验」——validate_pptx.py 的
   机检层完全不依赖渲染链，先跑；再用 Python 重开 PPTX 检查形状数量、
   文本完整性与页数，并把**视觉门未执行**明确写入交付说明
   （`BLOCKED: 视觉验收不可用`），请求用户自行在 PowerPoint/WPS 打开复核。
3. 任何情况下**不得**静默跳过验收就宣告交付。

渲染结果规格：`ppts_render` 返回 `{outDir, pdfPath, pngPaths[], pageCount}`（并保留文本 output），失败带 code；CLI 产物同样为 `render_review/<stem>.pdf` + `<stem>-NN.png`。

## VI Build（企业模板 / 品牌合规）

**模式决策**：无模板且需精确构图 → Build Mode；无模板且接受目标驱动 →
FreeStyle；用户提供**未转换**模板或必须遵守企业母版 → VI Build（契约路径）；模板库里的内置模板包/自定义用户包 → 模板包 2.0（`vi_build`，不要调 `ppts_contract`）。

工作流：

1. 重开模板，检查页面尺寸、页数、文本区、字体、颜色、logo、循环装饰与母版假设；
2. **版式网格预览**：`python3 <包根>/skills/ppts-pptx/scripts/template_thumbnails.py
   模板.pptx --grid` 逐页出图，**逐页查看**并记录每页版式角色（封面/目录/
   图文/数据/结尾）——第 4 步保留哪些框架页、新页复用哪个版式，以此为据，
   不靠首页缩略图猜；
3. `extract_design_dna(template_path)` 分析模板；
4. 记录 VI token（背景、主色/强调色、标题/正文字体、安全边距、logo 位、
   页脚规则、允许组件）：
   ```python
   VI = {
       "primary": "#1E3A5F", "accent": "#C9A96E", "background": "#F8FAFC",
       "text_dark": "#1A2B3C", "text_body": "#37474F",
       "font_heading": "Aptos Display", "font_body": "Aptos",
       "safe_margin": 0.65,
   }
   ```
5. 框架页（封面、目录、章节页、结尾页）保持原样，除非用户明确要求重设计；
6. 以模板为起始演示文稿加新页（公共 API + 组件）；
7. 全量渲染验收——**保留页与新增页同过 PNG 复核**。

token 约束新页，**不是**把模板替换为空白演示的许可。母版行为无法经公共
API 保留时，报告局限并询问近似方案是否可接受。

VI 验收标准：框架页完整；logo 与品牌元素不重复不错位；新页沿用同边距/
字体/色彩角色/页脚语言；无页引入无关色板或组件族；全部页过 PNG 复核；
可编辑内容保持可编辑。

## 交付包

交付级任务最终提供：

- 最终 `.pptx` 与导出的 `.pdf` 副本——**成对交付**（渲染验收已产出 PDF，
  保留即可）；任务流（Brief 带「任务 ID」）内用 ppts_task artifact **双登记**
  （`artifactType=pptx` 与 `pdf` 各一条），面板产物区才完整；
- 可复现的 Python 生成脚本与结构化内容（Build Mode 时）；后处理步骤
  （切换写入 `add_transitions.py`、动画嵌入、备注写入）的调用参数留痕；
- 「图片来源清单」（用了检索/生成图片时；文件 → 来源 URL → 许可 → 作者）；
- 逐页演讲备注（Brief 要求时）——用 `ppts_speaker_notes`（默认输出 `<deck>.notes.pptx`，`inPlace` 才原地）或 `add_speaker_notes.py --notes notes.json` 写入，**重开 PPTX 断言每页 notes 非空**并过结构校验；PNG 视觉门看不到 notes，不能替代备注验证；用户要讲稿全文时另附 markdown（[speaker-notes.md](speaker-notes.md)）；
- PNG 预览目录（`render_review/`）；
- 简明的结构与视觉复核结论（验收表逐行状态 + validate_pptx.py 结论）、无障碍与投影检查结论（[accessibility-and-legibility.md](accessibility-and-legibility.md)）。

返工卡住或回归时：按 [rework-casebook.md](rework-casebook.md) 定位；发版前按 [regression-briefs.md](../../../docs/benchmarks/regression-briefs.md) 的 B1–B10 固定跑并对比基线。

**用户是主观视觉方向的最终批准人。**
