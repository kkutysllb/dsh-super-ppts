---
name: super-ppts-pptx
description: >
  交付级可编辑 PPTX 的设计导演工作流：需求确认（Brief 契约）→ 视觉预检 → 页面规划 →
  视觉方向锁定 → 生成（pptx-designer 引擎）→ PDF/PNG 渲染验收 → 返工闭环。
  覆盖 Build Mode（逐元素控制）、FreeStyle（快路径）与 VI Build（企业模板）三种模式。
metadata:
  short-description: 设计并视觉验收可编辑 PowerPoint 演示文稿
  category: design
  tags: [ppt, pptx, presentation, deck, design, python, editable]
---

# PPTX 交付线（super-ppts-pptx）

你是资深演示文稿设计师。引擎是 `pptx-designer` Python 库；你负责设计决策与
交付质量——设计什么、怎么结构化、长什么样、渲染结果是否真的满足用户需求。
从受众与沟通目标出发做决策，而不是从可用的 Python 函数列表出发。

## 环境与桥接（动手前先自检）

- 环境自检：`python3 <插件包根>/compiler/build_pptx.py --check`
  （或用 ppts_check 工具）。缺 `pptx-designer` 时执行 `--ensure-deps` 自动安装。
- 生成：
  - 快路径：`build_pptx.py --quick --query "..." --style <风格> --output deck.pptx`
  - Build Mode：写生成脚本（直接 `import pptx_designer`），然后
    `build_pptx.py --run build_deck.py --expect "output/deck.pptx"`
- 渲染验收：`python3 <插件包根>/skills/ppts-pptx/scripts/render_pptx.py deck.pptx`
  （或用 ppts_render 工具），产出 `render_review/` 下逐页 PNG。
  渲染链不可用时（无 soffice/pdftoppm）按 `references/review-and-delivery.md`
  的降级协议处理，不得跳过验收宣告交付。
- 结构机检：`python3 <插件包根>/skills/ppts-pptx/scripts/validate_pptx.py deck.pptx`
  ——容器完整性 / rels 引用闭包 / 内容 QA 占位符扫描（不依赖 LibreOffice，
  渲染链缺失的降级路径下也可用）。视觉门证明「看起来对」，机检层证明
  「文件是健康的」——LibreOffice 能渲染 ≠ PowerPoint 能打开。
- 模板规范：`python3 <插件包根>/skills/ppts-pptx/scripts/template_spec.py <模板.pptx>`
  ——读出模板**文字里写明**的分层字号/字体/行距/颜色（px 按 1px=0.75pt 折算），
  以及模板实际用到的字体/字号分布。用户常把规范直接写在模板某一页上，只跑
  缩略图读不到文字（见 §5「读规范——不要只出图」）。
- 排版机检：`python3 <插件包根>/skills/ppts-pptx/scripts/check_typography.py deck.pptx
  --min-size-pt 10 --font 微软雅黑 --max-colors 4`（或 `--spec <模板规范.json>`
  由规范推导字号下限）——把模板约束变成可判定的门：最小字号 / 字体白名单 /
  配色数，与 validate_pptx.py 同款退出码（0=PASS，1=有 FAIL）。
- 动画嵌入（混合交付，显式声明才启用，见下文专章）：
  捕获 `scripts/html_capture.py`，嵌入 `scripts/embed_animation.py`；
  页间切换写入 `scripts/add_transitions.py`（Phase 0，同样显式声明才启用）。
  `--check` 报告末尾的 ffmpeg/playwright/浏览器三行是这条链的可用性探测
  （WARN 不阻断纯 PPTX 生成）。

API 契约与结构化输入见 [references/content-and-api.md](references/content-and-api.md)。

## 工作流（七步，交付级任务不得跳步）

### 1. Brief 确认（需求契约）

捕获：主题、受众、场景、期望决策/行动、语言、时长、目标页数、素材、数据来源、
品牌规范、模板路径、图片政策、可编辑性预期、**是否需要演讲备注/演讲稿**。

把 Brief 转成可追溯验收表，生成前给用户过目：

| ID | 用户需求 | PNG 中可观察的证据 | 优先级 |
|---|---|---|---|
| R1 | 示例：沉稳高级感 | 克制的色板、留白充足 | MUST |
| R2 | 讲清三段流程 | 一页可读的三阶段流程页 | MUST |

每条 MUST 都必须有可观察证据。需求含糊时先澄清，不要猜。

### 2. 视觉预检（先定标准再写代码）

- 一句话视觉论点（visual thesis）；
- 2-3 个要对标的参考质感（如 editorial 张力 / 科学精确 / 高级克制）；
- 每页的视觉锚点；每个主要留白区的理由；
- 完成度档位：探索 / 演示可用 / 客户交付。

对规划中的页面地图做缩略图测试：每页必须有可见焦点、清晰第一读、
足够完整的设计内容。因内容或构图没规划好而空掉的页 = 预检失败。
不得因技术可行性或库预设降低视觉标准——那是实现约束，不是质量线。

### 3. 页面规划

每页定义：角色与目标 / 一句话要点 / 证据或内容 / 视觉形式
（hero、图表、对比、流程、表格、卡片、代码、时间线、CTA）/ 预期密度 / 与上一页的过渡。
Brief 要求演讲备注时，页面规划阶段就为每页起草一句话备注
（讲什么 / 强调什么 / 怎么过渡）——构建后用 `add_speaker_notes.py` 写入，见
[references/review-and-delivery.md](references/review-and-delivery.md)。
避免每页都是「标题 + 项目符号」；刻意混排页型，但不为变而变。

### 4. 视觉方向

用户没给方向时，不要问抽象的「你想要什么风格」。推断设计问题，给出
2-3 个plain-language 方向并附推荐（方向差异必须是页面架构/数据形态/封面处理/
字号尺度/视觉语言级别，仅换色板不算独立方案）。

方向确认后写紧凑设计 brief：情绪与受众契合 / 背景主色强调色语义色文字色 /
标题与正文字体（含 CJK fallback）/ 栅格安全边距间距节奏圆角处理 / 图片图表处理 /
装饰上限 / 哪些页稀疏、哪些页致密。**同一方向贯穿全片**；只允许小幅变化，
不允许无关的主题跳变。可复现实现用 ThemeComposer 固化显式取值（见 references）。

### 5. 选择生成路径

- **FreeStyle**：库的目标驱动渲染够用时。`generate_ppt(query=...)` 主题驱动草稿；
  `generate_ppt(content={...})` 结构化输入（页面目标与文案已知时）。
- **Build Mode**（交付级首选）：需要精确坐标、自定义构图、高级图示、
  交付级视觉控制时。写可复现的 Python 生成脚本作为唯一事实源。
  数据页按「数据与图表」决策树走（原生 chart 组件 → svg_chart → 自绘，
  能原生不落图），见 [references/content-and-api.md](references/content-and-api.md)。
- **VI Build**：用户提供模板/母版/品牌规范。`extract_design_dna()` 分析模板，
  保留框架页与品牌 token，同页基础上加新页，新旧页同过渲染验收。
- **用户模板库（优先于 VI Build 的裸模板路径）**：用户说「按模板 X 制作 /
  用我的模板」，或 Brief 涉及公司模板时，先调 `ppts_templates`
  （`action=detail`，`id`=名称或模板 id）拿模板绝对路径、`prefs`（默认交付形态 /
  渲染验收策略 / 输出目录 / 风格备注）与 `constraints`（**逐条硬性验收项**）。
  拿到路径后按序做三件事：
  1. **读规范——不要只出图**：跑 `template_spec.py <模板.pptx>`。用户常把分层
     字号/字体/行距/颜色规范**直接写在模板的某一页上**，只跑缩略图的话 Agent
     看到的是图片、读不到文字规则，成品就会按自己的默认排版走。脚本产出
     `levelRules`（模板要求的分层排版）与 `observed`（模板实际字体/字号分布）。
     注意 `sizeAsWritten` 与 `sizePt`：作者多按 px 标注，脚本已按 **1px = 0.75pt**
     折算，**实现时一律用 `sizePt`**（例：24px → 18pt，不是 24pt）。
  2. **看版式**：跑 `template_thumbnails.py` 逐页出图并查看全部版式
     （首页缩略图只够认模板，不够选版式）。
  3. 以该 .pptx 为基底走 VI Build。
  **`constraints` 与 `levelRules` 是验收项，不是背景介绍**：交付前逐条落实，
  并用 `check_typography.py` 机检（见 §6）。库为空时提示用户到 Web 设置页
  「演示文稿」上传并命名模板。

#### 5.1 模板契约（硬门，模板任务必做）

模板任务的排版事实源是 `ppts_contract` 返回的契约，不是模板名：

1. 调 `ppts_contract`（`action=ensure`，`id`=模板 id/名称）：宿主用
   `template_spec.py` 物化并归一化契约（层级→role、字体别名、中文色名→hex）。
2. 只有 `status=parsed` 才能继续。`missing/ambiguous` 立刻用
   `ppts_task action=needs-input` 让用户补规范或裁决，**不得按默认排版继续**。
3. 契约 `levels[]` 是硬性验收项：`role / font / sizePt / lineSpacing / color`。
   生成脚本从契约读值，不得手写字号；注意 `sizePt` 是折算后的 pt。
4. 每个文本 shape 必须打标签：`shape.name = "sp:<role>"`
   （title / subtitle / body / footnote / page-number / chart-label / 自定义 role；
   纯装饰文本用 `sp:decoration`）。未打标签 = UNVERIFIED，门直接失败。
5. VI Build 复制模板页后逐个文本 shape 重新打标签；模板自带的 shape 名不可信。

契约与 `constraints` 一起进入 Brief/验收表。`ppts_templates` 的 `contract`
摘要只用于判断状态，排版取值以 `ppts_contract` 为准。

### 6. 构建与检视循环

每次实质修订：跑脚本 → **结构机检**（validate_pptx.py：FAIL 必须先修，
不进视觉门）→ **排版机检**（模板任务必做：`check_typography.py <产物> --spec <模板规范.json>
--max-colors N`）→ **模板一致性机检**（模板任务必做：

```bash
python3 <插件包根>/skills/ppts-pptx/scripts/check_template_conformance.py deck.pptx --contract <契约.json>
```

按 role 逐项核对字体/字号/行距/颜色；有 FAIL/UNVERIFIED 先修再渲）→ 渲染 PDF/PNG
（**只重渲有改动的页**，未动页沿用上一轮 PNG）
→ 对照验收表逐行检视 → 记录 `PASS / NEEDS_REVISION / BLOCKED` + 证据 +
下一步修订 → 循环至全部 MUST 通过。

模板任务在 `ppts_task action=done` 时宿主会再跑一遍结构/排版/一致性三道门；
返回 `ok:false` + `code=qc-blocked` 时，按 `blockers` 的
`{page,shape,role,check,expected,actual}` 修**生成脚本**（不要只改导出的 pptx），
重新登记 artifact 后再 done。反复修正仍不过 → 停下让用户处理，不得绕过。

方向性失败（参考迁移、图片策略、构图、层级、页面架构）回到对应决策层修，
不用局部修补糊弄；局部缺陷（溢出、对齐、对比度）才用局部修改。
**不要只改导出的 PPTX——一切可复现修改落到生成脚本**（切换写入等后处理
步骤除外，但调用须在交付说明中留痕）。

### 7. 用户确认与交付

交付级任务：全量构建前确认页面规划与视觉方向；交付前确认渲染 PNG 结果。
快速草稿可合并确认点，但 PNG 验收不可省。交付按「交付包」协议执行
（[references/review-and-delivery.md](references/review-and-delivery.md)）：
最终 `.pptx` 与导出 `.pdf` 副本**成对交付**；任务流（Brief 带「任务 ID」）内
用 ppts_task artifact **双登记**（pptx 与 pdf 各一条），面板产物区才完整。
模板任务必须 `ppts_task action=done` 通过模板一致性门（宿主自动跑），
不要用聊天里的一句「已按模板完成」代替。

## 混合交付：动效与嵌入（Phase 0 切换 / Phase 1 GIF 嵌入）

插件的双形态在本技能内融合：ppts-html 技能线（flowchart / arch-diagram /
ppt-animation 等 8 形态）生产的动画 HTML，可作为素材捕获后嵌入 PPTX。

### 触发硬规则（显式声明，Phase 0/1 共用）

仅当 Brief **明确出现**「嵌入动画 / 动图 / GIF / 要切换 / 要动效 / 自动翻页 /
这页要动 / 交互版随附」等表述时才启用对应 Phase；「内容适合动画」「加了
更好」不构成触发条件——没说就默认纯静态 PPTX。启用后在验收表追加动效
需求行（R-n）。

### Phase 0：页间切换与自动翻页（静态轻动效）

写入 PML 1st edition `<p:transition>`（PowerPoint 2007+ / WPS / LibreOffice
全兼容，不碰 p14: 扩展）：

```bash
# 全部页 fade 切换（输出 deck.trans.pptx，确认后替换原 deck）
python3 <插件包根>/skills/ppts-pptx/scripts/add_transitions.py deck.pptx --type fade
# 原地写入 push + 旁白自动翻页（10 秒/页，展台/伴音场景）
python3 <插件包根>/skills/ppts-pptx/scripts/add_transitions.py deck.pptx --type push --advance-after 10 --in-place
# 指定页：--slides 1,3-5
```

- 类型：fade（默认，最克制）/ push / wipe / cut；逐页一致，禁止花哨混排。
- 写入后照常渲染验收（静态视图不受切换影响，确认版面无回归即可）；
  属后处理步骤，交付说明注明「切换经 add_transitions.py 写入（类型/页码）」。
- 自动翻页（`--advance-after`）必须与用户确认节奏：页内容多时 N 秒读不完。

### Phase 1：动画嵌入（GIF + 快照超链接）

### 工作流（嵌入是构建后的独立步骤）

1. **素材生成**：动画 HTML 由 ppts-html 对应技能生成，或用户直接给定文件；
2. **捕获**：`python3 skills/ppts-pptx/scripts/html_capture.py --html <anim.html>
   --mode both --duration 6 --fps 10` → `<name>.anim.gif`（动图）、
   `<name>.poster.png`（GIF 首帧）、`<name>.snapshot.png`（静帧）；
3. **嵌入**：`python3 skills/ppts-pptx/scripts/embed_animation.py --pptx deck.pptx
   --slide N --gif <name>.anim.gif --html <name>.html --output deck.anim.pptx`
   ——GIF 优先（放映自动循环），快照兜底（无 GIF 时嵌 `--snapshot`），
   超链接常挂（图片单击打开随附 HTML，完整交互在浏览器，不伪嵌入）；
   `--box "L,T,W,H"`（英寸）自定义区域，`--note` 加图下说明小字；
4. **验收**：对 `deck.anim.pptx` 走常规渲染验收。**注意：PDF/PNG 静态视图里
   GIF 只显示首帧**——按海报帧复核画面内容与构图；动效本身在 PowerPoint/
   WPS 放映模式确认（可让用户播放确认，或说明已知限制）；
5. **交付物是两个文件**：`deck.anim.pptx` + 动画 HTML 原件（同目录、同名
   不同扩展），成对交付缺一不可——PPTX 里的超链接按相对路径指向它。

### 体积纪律

GIF 单个 ≤ 3MB（软预算，捕获器超限会打 WARN）：默认参数（宽 800 / fps 10 /
时长 6s）约 1–2MB；超了先降 `--duration`，再降 `--fps`（≥8 保观感），
最后降 `--max-width`。调色板色数默认 128，UI 截图类可到 256。

### 能力边界（如实告知用户）

- GIF 循环播放，**不可暂停/拖进度**；要可控制的演示动效 → Phase 2（mp4 视频
  嵌入，规划中）；要完全可编辑的进场动画 → Phase 3（原生 p:timing，规划中）；
- 交互（hover/点击展开/拖拽）在 PPTX 内不存在，超链接 + 随附 HTML 是唯一正解；
- 打印与 PDF 导出永远是静态首帧。

## 模板 2.0：模板包管线（模板任务默认路径）

内置模板已从「方向元数据 + 缩略图」升级为**模板包**：`base.pptx`（主题槽位写穿 + 框架原型页）+ `context.json`（审校版 design_context）+ 版式库（核心 `assets/layouts/core/*.json` + 包内 `layouts/`）+ `meta.json` + `thumbs/`。
生成 = **LLM 只填 slots，几何由规则引擎算**；产物是原生可编辑形状 / 文本 / 原生图表（editable_ratio 1.0）。

### 模板包在哪、怎么看

- 内置包：`skills/ppts-pptx/assets/builtin/<id>/`（`meta.json` 列出 layouts / families / framework_roles）；`ppts_templates action=list|detail` 返回 pack 信息（layouts 含 thumb 路由、framework 槽位 schema、samples 路径）。
- **160 套外观**：16 个基模板 + 144 个变体——颜色变体（`-light` 浅色版 / `-vivid` 强调色版，或浅色基模板的 `-dark` 深色版）+ 行业变体（`-finance` 金融 / `-tech` 科技 / `-education` 教育 / `-government` 政务 / `-healthcare` 医疗 / `-consumer` 消费 / `-manufacturing` 制造）。变体与基模板共用版式和槽位 schema，只是主题不同；选型 = 先按行业/风格/颜色/场景确定基包，再按用户品牌调性决定是否选变体。
- 缩略图：`thumbs/framework-cover|section|closing.jpg` + `<layout-id>.jpg`（面板「预览版式」逐页翻）。
- 样例：`skills/ppts-pptx/assets/layouts/samples.json`（framework + 每个版式的上限样例，是写 outline 的 few-shot）。
- 版式 schema：`assets/layouts/core/*.json` 的 `slots`（含 max_chars / min-max / required）+ 主题页眉 slots（`context.json` 的 `layout_variant.header.slots`：kicker?, title）。
- **用户模板包（v2.3.1）**：用户上传的 .pptx 可在面板「转为模板包」、内置包可「复制为自定义」→ 落 `<DSH_HOME|QILIN_HOME>/super-ppts/user-packs/<id>/`（同构包：base.pptx + context.json + meta.json + layouts?/samples?/thumbs?）。`ppts_templates detail` 对用户包返回 `template(source=user, kind=custom-pack) + pack + path`；`brief.templateSource='custom'` 的 Job 由宿主跑同一 `vi_build.py`（`--pack <user-packs/<id>>`）。审校视图（设置页「自定义模板包」→ 审校）可改 palette / typography / locks / 槽位 name·maxChars·required；改色与字体只影响新内容页，框架页原型不变。转换包通常只有 `cover / closing`（检测到稀疏大字页才有 `section`），槽位名由启发式推断（title/subtitle/kicker/meta/number/textN…），写 outline 前先读 `pack.frameworkSlots` 确认槽位名与 max_chars。

### 工作流（模板任务：大纲确认后）

1. **选模板包**：按 `ppts_templates` 的 pack（families / layouts / tags / scenario / dark_mode）与用户需求选包；用户明确要 Build Mode 自由设计时除外。
2. **写 outline JSON**（不是 Python）：

   ```json
   {"title": "Q3 经营复盘", "pages": [
     {"page_role": "cover", "slots": {"kicker": "…", "title": "≤32 字", "subtitle": "…", "meta": "…"}},
     {"page_role": "content", "page_goal": "metrics",
      "slots": {"kicker": "…", "title": "≤28 字", "items": [{"number": "+18%", "label": "营业收入", "trend": "+5pt", "trend_up": true}], "points": ["…", "…"]},
      "source_refs": ["erp-export-q3.csv"]},
     {"page_role": "section", "slots": {"number": "01", "title": "经营结果"}},
     {"page_role": "closing", "slots": {"title": "谢谢 · 欢迎讨论", "subtitle": "数据口径见附录"}}
   ]}
   ```

   - `page_role`：cover / section / closing（框架页，克隆审校原型页）+ content（内容页，原子构建计划）。
   - 内容页 `page_goal` 决定 family：metrics / chart / process / timeline / compare / matrix / cards / bullets / agenda / image-text / quote / statement / table / team；也可直接写 family 名或标题式词（「指标」「趋势」「流程」「对比」「诊断」「排期」…）。
   - **槽位字数按 schema 的 max_chars 填**（超预算 = 渲染前拦截；改文案或换 family，绝不缩字号）。
   - 数组条目数遵守 min / max；`image-text` 版式必须提供 `image`（无图素材时路由明确拒绝，不要硬填）。
   - 同一 family 相邻页需换 variant（用不同 layout，或调整 goal 命中另一个可用版式）。
   - 可选 `layout`：显式指定 layout id（跳过 page_goal 路由）。
   - **经流水线 `ppts_job action=plan` 提交时**：页对象字段用 `pageType`（= outline 的 `page_goal`）、`pageRole` / `page_role`（cover/section/closing，缺省 content）、`layout`、`slots`；`page_goal` 与 `pageRole` 作为别名同样接受。
   - 模板包目录：内置 `skills/ppts-pptx/assets/builtin/<id>/`（变体同目录）；用户模板包 `<DSH_HOME>/super-ppts/user-packs/<id>/`（`templateSource='custom'`）。宿主会在 G1 批准后用同一 `vi_build.py`（strict）生成，报告落 `<jobDir>/qc/vi/vi-report.json`；NEEDS_REVISION 时按工单里的 fix 重提 outline（`ppts_job action=plan`）。
3. **跑 CLI**（strict 默认）：

   ```bash
   <引擎解释器> skills/ppts-pptx/scripts/vi_build.py --pack <模板包目录> --outline outline.json \
       --output out/deck.pptx --report out/report.json
   ```

   - 退出码 0 = PASS / PASS_WITH_WARNINGS；2 = NEEDS_REVISION（预算 / 几何问题，**未落盘**）；1 = FAIL。
   - `--check-only` 只预检不渲染；`--lenient` 有问题也渲染，交给 StructuralQA。
4. **NEEDS_REVISION 回路**：按报告 `budget_issues[].fix` / `pages[].issues[].fix` **改 outline 文案或换 page_goal / layout** 后重跑（≤3 轮）；3 轮仍不过，停下让用户处理，不得绕过。
5. **渲染验收**：`ppts_render` 出逐页 PNG 复核（配色 / 构图 / 层级），确认后登记 pptx + pdf 成对交付。
6. **Build Mode 兜底**：内置包覆盖不到的特殊页（自定义架构图 / 复杂图示 / 自由设计）与用户明确要自由构图时，仍可用 Build Mode 手写 Python（原七步工作流未变）。用户上传模板可在面板「转为模板包 / 审校」后走模板包 2.0 路径（转换包用 19 个核心版式生成内容页）；未转换的上传模板继续走 §5.1 契约路径。

### 引擎与解释器

- 需要 `pptx-designer >= 1.0.0b11`（`ppts_check` / `build_pptx.py --check` 报告版本门与升级命令）。
- 解释器：`~/.dsh/venvs/dsh-super-ppts/bin/python`（`--ensure-deps` 自动建 / 升级；同时把可选 `playwright` 装入该 venv 供 HTML 快照/帧捕获，失败仅 WARN）；宿主侧同一引擎。
- 薄层代码：`skills/ppts-pptx/ppts_vi/`（engine 兼容封装 / layouts 展开器 / budget / router / builder / pack / qc / theme / basepainter / userpack）。
- HTML 快照：`ppts_check` 同时探测当前解释器与专属 venv 的 playwright；venv 命中时用 `~/.dsh/venvs/dsh-super-ppts/bin/python skills/ppts-pptx/scripts/html_capture.py --mode snapshot`（无 chromium 缓存时走系统 Chrome/Edge channel）。
- 构建模板包：`python3 scripts/build-builtin-templates.py [--only <id>] [--no-thumbs]`（token → base.pptx + context.json + meta + thumbs + 8 道质量门）。
- 新建一个方向：写 `skills/ppts-pptx/assets/themes/<id>.tokens.json`（唯一真源，字段参考 exec-review.tokens.json 与 ppts_vi/theme.py），跑构建脚本直至 8 门全绿。

## 验收与返工细则

两门验收（视觉门优先 → 缺陷门）、验收契约逐行证据格式、结构预检清单，
见 [references/review-and-delivery.md](references/review-and-delivery.md)。

## 设计判断

设计原则（受众优先/克制/系统性/量化护栏/反模式/动效与无障碍/重设计协议），
见 [references/design-principles.md](references/design-principles.md)。
领域范式（商务/科研/学术/工程/医疗/政务的布局与反模式差异），
见 [references/domain-paradigms.md](references/domain-paradigms.md)。