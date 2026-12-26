# PPT 生成插件全网调研与「内置模板 2.0」改造方案

- 调研日期：2026-12-26 ｜ 工作目录：`/Users/libing/kk_Projects/dsh-super-ppts`（当前 v2.2.1）
- 方法：4 路并行联网调研（海外 SaaS / 国内产品 / 开源与研究 / 模板体系与设计系统专项），原始报告见 `raw/` 四份；对本插件源码与引擎 `pptx-designer 1.0.0b11` 做了源码级摸底与**实机验证**（隔离 venv）。
- 本文目标：回答两个问题——① 内置模板从「元数据 + 缩略图」升级为真正带 .pptx 基底和版式库的体系，怎么做；② 制作自动化的完备性与准确性怎么补。最后给出待决策项。
- 与 [2026-10-04 横向对标](../benchmarks/2026-10-04-competitive-landscape.md) 的关系：那份文档把「海量模板市场」列为不跟进项。本方案**不推翻**该定位——不做 30 万套 marketplace，而是把 16 个方向做**深**（每套 = 母版 + 框架页 + 版式库 + 内容预算 + 质量门），再用颜色/行业变体低成本扩到 100+ 外观。

---

## 0. 结论先行

1. **问题根因不是「模板少」，而是「模板不是数据」**。当前 16 个内置模板只是 `builtin-templates.ts` 里的元数据（名称/标签/accent 色/SVG 缩略图）+ 4 页样例 deck；生成时 agent 按方向**从零手写 Python 脚本**，模板本身不参与生成。结果是：同一方向每次长得不一样、无版式可复用、无内容预算、无法一键换模板。
2. **引擎里已经躺着一套完整的「智能模板」子系统，我们一个都没接**：`extract_design_context` / `VITemplateAdapter`（框架页 `compile` + 内容页 `compile_atomic`）/ `render_build_spec`（20 种组件 kind 名、含别名，含 native_chart 原生图表）/ `StructuralQA`（越界·文本框裁切估算·重叠·小字·样例文字泄漏·版式连排）/ `validate_variant_sequence`。这正是 Beautiful.ai「Smart Slides」和 Plus AI「模板转 AI 可用结构」的架构。
3. **实机验证了两件事**（§2.3）：(a) 引擎自动抽取的设计上下文**不能直接用**——对我们自己的样例 deck，它把深藏蓝底识别成 #FFFFFF、content_slots=0、locks=[]，所以每个内置模板必须有人工审校过的 `context.json`；(b) `StructuralQA` 一跑就在我们自己的样例首页抓到 3 处文本框重叠（KPI 数字与标签框重叠 16%），现有三道机检和肉眼看 PNG 都没发现。
4. **行业共识非常一致**（四路调研独立收敛）：LLM 只负责「选版式 + 填内容」，几何由规则引擎算；每个槽位带字数预算，超预算改写文案而不是缩字号；渲染前预检 + 渲染后确定性机检 + 渲染图回读三层质检；大纲确认是唯一必须保留的人工闸门（PPT-Eval 基准下强模型端到端成功率仅 45%，别赌全自动）。
5. 建议路线：**P0 用 1 个模板做纵切验证**（高管经营汇报：base.pptx + context.json + 12 个核心版式 + 构建期质量门 + 新生成脚本）→ P1 核心版式库参数化 × 4 模板 → P2 16 模板全量 + 变体扩容 → P3 自动修复闭环与回归评测。

---

## 1. 现状诊断（本插件）

### 1.1 内置模板：只有「壳」

| 层 | 应有 | 现状（`src/builtin-templates.ts` + `skills/ppts-pptx/assets/`） |
|---|---|---|
| 基底 .pptx | 母版（theme 槽位写穿）+ 版式 + 框架原型页 | **无**。只有 4 页「样例 deck」用于面板预览，不参与生成 |
| 主题 token | 语义色（bg/surface/ink/muted/accent/chart 1–6）、字体阶梯、间距、圆角、装饰规则 | **只有一个 accent 色**；字体走全局 design-tokens |
| 版式库 | 每方向 20–50 个具名版式（封面/目录/章节/要点/图文/图表/时间线/对比/引用/结尾） | **无**。每页由 agent 即兴构图 |
| 内容预算 | 每槽位 maxChars / maxLines / fontSizeFloor | **无**（只有全局「正文 ≥14pt」） |
| 组件/素材库 | 图标（Tabler/Lucide）、插画、图表预设、装饰元素 | **无内置**；图标纪律写在 design-tokens 但无资产 |
| 质量门 | 覆盖度 / 对比度 / 预算上下限渲染 / StructuralQA | 仅生成后的 validate_pptx + check_typography |
| 换模板 | 内容层与样式层解耦 | **不支持**（内容写死在脚本坐标里） |

用户上传模板那条线（`template_spec.py → levelRules → check_template_conformance`）反而更接近正确形态，但它只管「字号/字体/颜色」，同样没有版式与预算。

### 1.2 自动化：人工确认点多、确定性检查少

- 七步工作流里 Brief / 页面规划 / 视觉方向 / 渲染 PNG 四处确认，但**确定性版面检查为零**：溢出、裁切、重叠、越界、对比度、密度全靠 LLM 看 PNG。
- 内容忠实度只有文字规则（「不得编造数值」），无机检。
- 返工是「整册重跑脚本」，没有「只改这页/这块」的原子操作；没有「尊重手动修改」的增量重生成。
- 没有回归评测集，改一次提示词/引擎无法知道是变好还是变坏。

### 1.3 引擎能力摸底（源码 + 实测）

`pptx-designer 1.0.0b11` 的 `enterprise` / `qa` 子系统把页面分两类，**与业界最佳实践一一对应**：

| 页类 | 引擎路径 | 做什么 | 对应业界 |
|---|---|---|---|
| 框架页（封面/目录/章节/封底） | `VITemplateAdapter.compile(page_role, content.slots)` → `render` | 克隆**审校过的原型页**（`framework_pages[].reference_slide`），按 `content_slots[].target.shape_index` 重绑文本；`text_contract.strict` 下任何未被槽位认领的模板文字直接报错（防样例文字泄漏成交付文案） | Beautiful.ai「固定成品页」；腾讯云文「版式库型」；SlidesAI 寄生母版 |
| 内容页 | `compile_atomic(atomic_build_plan{atoms[]})` → `render_build_spec` | 组件配方组合：`atoms[{id, kind, geometry, style_ref}]`，20 种 kind 名（含别名；text/kpi_card/highlight_cards/native_chart/bar_chart/donut/section_divider/code_block/photo_panel/rule/shape…），`visual_grammar.allowed_atom_kinds` 限定可用种类，`atom_styles` 统一样式，`min_font_size` 与安全区在编译期校验；可叠加 `fixed_base`（从参考页复制固定视觉层，如红头/蓝图网格/校徽位） | Beautiful.ai「Smart Slide 规则驱动」；Google 社区「LLM 出 JSON → API 填模板」；Plus AI「不新增版式」 |
| 预检与机检 | `run_structural_qa(expected_slides, vi_plans, min_font_size_pt, check_overlaps)` | fatal/warning：`out_of_bounds` / `text_box_height`（按行数估算裁切）/ `text_text_overlap` / `text_media_overlap` / `small_text` / `sample_text_leak` / `adjacent_variant_repeat` / `insufficient_layout_variants` / `editable_ratio` | Gamma 溢出检测；WPS 365「布局守卫」；anthropics validate.py |
| 主题 | `ThemeComposer().compose(palette, fonts, decoration, layout, seed)` → 192 色板 × 84 风格 × 74 字体 | 产出 `colors / semantic_roles / typography / decoration / layout_variant`，可直接并入 design_context | Canva Brand Kit；Kimi 主题变量 |

**结论**：我们不需要发明新架构，需要的是**把模板做成数据、把生成接到这条管线上、把机检接到闸门上**。

---

## 2. 实机验证记录

环境：临时 venv `/tmp/pptxd-inspect-13682`，`pip install pptx-designer`（1.0.0b11），Python 3.14。

### 2.1 自动抽取不可直接用
`extract_design_context("assets/builtin-decks/builtin-exec-review.pptx")` 输出 `confidence: 1.0`，但：
- `colors` 只有 2 个；`semantic_roles.background = #FFFFFF`（实际是深藏蓝 #1B2F57 底——背景是一个色块形状而非幻灯片底色，抽取器认不出）；`ink = #8FA8D9`（其实是说明文字的灰蓝）。
- `archetypes` 4 个全是 `prototype`，`page_role/variant_id` 为空；`content_slots = 0`，`media_slots = 0`，`locks = []`，`visual_grammar` 全空。
→ 印证 Plus AI 要做「白手套模板转换」、腾讯云文说「假模板是自动化失败首因」：**模板进入 AI 管线前必须经过人工审校的结构化转换**，这个转换产物（context.json）本身就是模板资产。

### 2.2 StructuralQA 抓到现有质检漏掉的问题
`run_structural_qa(同一 deck, min_font_size_pt=10, check_overlaps=True)` → `pass_with_warnings`，slide 1 三处 `text_text_overlap`（KPI 数字框与标签框重叠 16%）。这是我们自己拿来当门面的样例 deck。

### 2.3 API 边界（避免方案踩坑）
- `VIBuildSession.plan_page` 对 `page_role="content"` 直接返回 `content_pages_require_atomic_build_plan`——内容页必须走 `VITemplateAdapter.compile_atomic`，不是 bug，是架构分界。
- 原型克隆要求 `Presentation(template_path)` 以模板 .pptx 为基底打开，空白 Presentation 上 `reference_slide=1` 会报 unavailable——即「内置模板必须带 base.pptx」在引擎层面是硬要求。
- `normalize_design_context` 保留所有字段，`merge_design_context` 后者覆盖前者、列表整体替换（契约无歧义）；`merge_vi_design_context` 保证后续覆写不能改 `template-locked` 锁。
- `_validate_layout` 硬编码 13.333×7.5（16:9）边界，4:3/竖版需另行处理（当前插件只做 16:9，暂无影响）。

---

## 3. 全网调研全景

### 3.1 海外 SaaS（详见 `raw/global-saas.md`）

| 产品 | 核心机制 | 对我们最有用的一点 | 反面教训 |
|---|---|---|---|
| Beautiful.ai | 60+ Smart Slides，规则驱动自动排版；模板 = 可填充契约（固定成品页 + 槽位页 + 占位内容标注结构） | Create with AI Workflow（2026-03）：先低保真大纲（聊天拆/并页）锁定叙事再套设计；每页多候选版式一键切换；Brand Kit 背景必须是带明度约束的语义槽 | 「不能挪 10 像素」——内容密度高时装不下 |
| Gamma | 卡片模型；文字量档位（Concise/Minimal）；Agent 生成时自动检测溢出 + 右键「自动适配」 | Gamma 5：Agent 全局改动尊重人工修改；主打消除「AI 味」（版式镜像/重心变化/满版与留白交替） | 导出 PPTX 漂移需 15–45 分钟修整；Template 模式丢了文字量控制导致塞满字 |
| Plus AI | 住在 PPT/GSlides 里；Custom Templates 把企业 .pptx 转成 AI 可用结构；单页插入 / Remix | 官方清单：**静态元素（页脚/Logo）必须进母版否则 AI 会改写**；**模板必须覆盖全部版式类型，缺类型生成前告警** | 模板转换依赖服务 |
| Copilot Agent Mode | 多步画布编辑，保留企业模板样式更新现有 deck | 「计划→逐步执行→每步可视化→可中断」；Idea Coach 先定受众/叙事再动第一页 | 复杂模板+复杂指令常失败 |
| Canva / Prezi | Brand Kit / 贴 URL 抽品牌 | 品牌 = 可被 AI 检索引用的结构化资产包 | — |
| Gemini in Slides | 一次生成整套原生可编辑演示，先批准大纲 | 社区解法：模型产结构化 JSON → API 填模板 | 长 prompt 无输出、无视页边界 |
| Tome | 已关停 | — | 流量 ≠ 商业闭环；锚定有付费刚需的角色 |

### 3.2 国内产品（详见 `raw/china.md`）

| 产品 | 核心机制 | 借鉴点 |
|---|---|---|
| Kimi PPT | 主题色与文本样式全局联动；官方 PPT Agent 文档把「技能 = 排版契约」；产物协议化（约定目录 + 相对路径回执） | 主题变量体验；契约即技能 |
| 讯飞智文 | 行业 × 风格 × 颜色 筛模板；生成后**一键换模板**；AI 演练 | 换皮不换内容；演讲备注低成本增值 |
| WPS AI / WPS 365 | 稻壳模板 + 母版/版式/占位符体系；365 AIPPT「1000+ 商用模板 + **布局守卫** + 企业品牌模板」 | 原生占位符继承是换模板不崩的根本 |
| 百度文库 GenFlow | 对旧 PPT「一键美化」保留内容 | 低成本高频功能，与重建线互补 |
| ppt-master（开源） | 20 版式模板 + 52 可视化模板 + 6700 矢量图标；SVG 质检独立工序 | 版式/图表模板数量级；质检独立工序 |
| 腾讯云「基于模板的 PPT Skill」 | **「版式库型 vs 品牌规范型」双策略判定**；假模板（自由文本框/截图图表）是自动化首因 | 本方案采用双策略的直接依据 |
| guizang | 锁定主题色，不开放任意 hex | 「受限自由」保护美学 |

跨产品用户痛点：「模板味」（二十页同一结构连排）、「缩字墙」（350 字塞一格缩到 10 号）、「伪结论标题」（无事实无焦点）——这三项都应做成**机检规则**。

### 3.3 开源与研究（详见 `raw/opensource.md`）

| 项目 | 机制 | 借鉴点 |
|---|---|---|
| anthropics/skills pptx | defineSlideMaster 布局 + named placeholder；footgun 清单；validate.py（`--original` 以模板自身为基线）；thumbnail 网格 | 「布局是框架不是设计」；已知坑清单写进生成规范 |
| Presenton | outline → template → layout → element 四层；JSON 中间表示；Copy to custom；上传 PPTX 学品牌 DNA | 内置模板可一键复制为用户自定义模板 |
| PPTAgent / DeepPresenter | 编辑式生成（对参照页输出 edit plans）；PPTEval（Content/Design/Coherence）；skill 渲染回读 + contact sheet + 可配置外部审图模型 | 评测三维；审图模型与写稿模型解耦 |
| PosterAgent | 树状版式二分递归布局；按人工样本中位文本长度做内容预算 | 多卡片页的确定性区域分配 |
| arXiv 2502.15412 | 渲染图叠加 shape 唯一 ID 色框，LLM Reviewer 精确定位修复 | 与我们 PNG 复核零成本衔接 |
| PPT-Eval (2026) | 120 任务基准，强模型成功率 45% | 回归集任务库蓝本；「把确定性的活从模型手里抢回来」 |

### 3.4 模板体系与设计系统（详见 `raw/template-system.md`）

- **数量 ≠ 质量**：Slidesgo 30,000+、Envato 170,000、稻壳 30 万+ 但第三方评测证实质量严重分层；缺质量门是通病。
- **主题要写穿 OOXML theme 槽位**：clrScheme 12 槽 + fontScheme（major/minor + 东亚 ea/cs）+ fmtScheme 3×3，用户在 PowerPoint/WPS 里换主题色才能全局生效。
- **三层 token**（W3C DTCG 2025.10 已稳定）：基础层（色板/字号阶梯/间距/圆角）→ 语义层（bg/ink/accent/chart 1–6/danger/success）→ 方向层（16 组覆写）。
- **可商用资产**：Tabler/Lucide（MIT）、unDraw（可改色无署名）、思源家族（OFL）；MiSans/OPPO Sans/HarmonyOS Sans 许可有分歧或限嵌入，商用前须核官方条款。
- **四维检索**：行业 × 风格 × 颜色 × 格式 + 使用历史推荐。

---

## 4. 他山之石：12 条最值得借鉴的机制

| # | 机制 | 谁在做 | 填补我们哪个缺口 |
|---|---|---|---|
| 1 | 模板 = 可填充契约（固定页清单 + 槽位清单 + 占位规范） | Beautiful.ai、Plus AI、Kimi | 内置模板无结构 |
| 2 | 框架页克隆原型 + 内容页组件配方（双策略） | 引擎 VI 子系统、腾讯云文、WPS | 每页从零手写、无复用 |
| 3 | LLM 只选版式填内容，几何由规则推导 | Beautiful.ai、Google 社区、PPTAgent | 裸坐标翻车 |
| 4 | 槽位字数预算，超预算改写而非缩字 | Gamma、PosterAgent、国内痛点 | 缩字墙 |
| 5 | 渲染前预检 + 渲染后确定性机检 + 渲染图回读 | 引擎 StructuralQA、Gamma、anthropics、revealjs skill | 版面检查全靠肉眼 |
| 6 | 版式序列多样性轮换（防模板味） | Gamma 5、引擎 `validate_variant_sequence` | 连排同构 |
| 7 | 渲染图叠加 shape ID 标注框供质检引用 | arXiv 2502.15412、专利 CN120975060A | 返工定位不准 |
| 8 | 先大纲后设计两阶段锁定 + 大纲层拆/并页 | Beautiful.ai、Copilot、Gemini | G1 已有，可加强 |
| 9 | 原子编辑操作（插一页 / Remix / 改这页）+ 尊重手动修改的增量重生成 | Plus AI、Gamma 5、NotebookLM | 只能整册重跑 |
| 10 | 换皮不换内容（一键换模板）、一键美化旧 PPT | 讯飞、百度、Beautiful.ai Shared Theme | 不支持 |
| 11 | 模板覆盖度前置检查 + 静态元素进母版 | Plus AI | 缺版式类型时静默降级 |
| 12 | 回归评测集与可测指标 | PPTEval、PPT-Eval、PosterGen | 无评测 |

---

## 5. 内置模板 2.0 方案

### 5.1 模板包结构（每个内置模板一个目录）

```
skills/ppts-pptx/assets/builtin/<id>/          # 例：exec-review
├── base.pptx            # 母版(theme 槽位写穿) + 框架原型页 + 1 个固定视觉层参考页
├── context.json         # 审校版 design_context（schema 1.0，引擎原生）
├── layouts/*.json       # 内容页版式库 = 原子构建计划模板（含槽位 schema 与预算）
├── assets/              # 装饰图形 / 图标 / 示例图（每个文件带 provenance）
├── meta.json            # 面板元数据 + 四维标签 + 叙事套装（页型序列）
└── thumbs/              # 逐版式缩略图（构建脚本自动渲染）
```

`context.json` 关键字段（全部是引擎已识别的 schema）：

| 字段 | 内容 | 来源 |
|---|---|---|
| `colors / semantic_roles / typography / dark_mode` | 语义色与字体对（含 CJK fallback）；背景必须是明度明确的语义槽 | ThemeComposer 固化 + 人工审校 |
| `visual_grammar` | `allowed_atom_kinds`、`safe_area`、`forbidden_zones`、`min_font_size` | 模板设计规范 |
| `atom_styles` | 命名样式（title / kicker / body / kpi-number / caption…），版式里只引用 `style_ref` | 设计系统 |
| `framework_pages[]` | 封面/目录/章节/封底：`role, reference_slide, text_contract{strict, clear/preserve_shape_indices}` | 从 base.pptx 抽取后审校 |
| `content_slots[]` | 框架页槽位：`id, page_role, target.shape_index, required, max_chars` | 审校 |
| `fixed_bases{}` | 固定视觉层：`reference_slide, fixed_shape_indices, safe_to_clone`（红头/蓝图网格/校徽位） | 审校 |
| `locks[]` | `{field, mode: "template-locked"}`，如 `colors.background` | 品牌约束 |
| `acceptance` | `must_coverage`（image_present / media_area…） | 模板类型 |

`layouts/<family>-<variant>.json`（内容页版式）：

```json
{
  "id": "metrics/kpi-row-3",
  "family": "metrics", "variant_id": "kpi-row-3",
  "page_goal": ["data", "metrics"],
  "slots": {
    "kicker": {"max_chars": 24, "style_ref": "kicker"},
    "title":  {"max_chars": 28, "style_ref": "title"},
    "items":  {"type": "array", "min": 3, "max": 3, "item": {"number": {"max_chars": 8}, "label": {"max_chars": 12}, "trend": {"max_chars": 10, "optional": true}}}
  },
  "atoms": [
    {"id": "kicker", "kind": "text", "geometry": {"left": 0.8, "top": 0.75, "width": 11.7, "height": 0.5}, "style_ref": "kicker", "bind": "slots.kicker"},
    {"id": "title",  "kind": "text", "geometry": {"left": 0.8, "top": 1.3, "width": 11.7, "height": 0.9}, "style_ref": "title", "bind": "slots.title"},
    {"id": "kpis",   "kind": "kpi_card", "repeat": "slots.items", "grid": {"cols": 3, "gap": 0.3, "bounds": {"left": 0.8, "top": 2.6, "width": 11.7, "height": 1.7}}}
  ],
  "fixed_base": "content-chrome"
}
```

- `slots` 是 LLM 的**输入契约**（含预算）；`atoms` 是引擎的**渲染契约**（几何、样式、绑定）。LLM 永远不碰 `atoms`。
- `grid.repeat` 由我们的薄层展开成 N 个 atom（引擎无网格原语，这是唯一需要自己写的一小段「规则引擎」）。
- 同一 `family` 多个 `variant`（kpi-row-3 / kpi-grid-2x2 / kpi-hero-1），`validate_variant_sequence` 轮换防连排。

### 5.2 版式库：核心版式参数化复用

维护成本控制的关键：**版式骨架与主题解耦**。

| 层 | 数量 | 说明 |
|---|---|---|
| 核心版式 family | 16–20 | cover / agenda / section / bullets-1/2/3-col / image-text（左图/右图/背景）/ kpi-row / chart+takeaway / table / process（横/纵）/ timeline / compare（两栏/矩阵）/ quote / team / closing |
| 变体 | 每 family 2–3 | 重心/镜像/密度不同（Gamma 5 去味做法） |
| 主题 token | 16 → 48（深/浅/强调三变体）→ 100+（行业变体） | 版式零改动，只换 context 的 colors/typography/atom_styles |
| 模板特色页 | 每模板 3–5 | 政务红头要点页、学术图表编号页、工程甘特页、大屏实时监控页…用 `fixed_bases` 注入视觉层，骨架仍复用 |

一个 12 栏网格 + 安全边距参数化的核心版式库，乘以 16 套 token 即得 16 × (16–20) ≈ 250–320 个可用版式，而只需维护 16–20 份骨架 + 16 份 token。

### 5.3 新生成管线（模板任务默认路径）

```
Brief ──► G1 大纲（页序列：page_role / page_goal / 要点 / 数据 / 素材引用）  [人工闸门保留]
        ──► 选模板包 → 加载 context.json
        ──► 版式路由（查表）：page_goal → family；同 family 按 variant 轮换；映射失败 → needs-input（不自由发挥）
        ──► 内容填充（LLM）：按 slots schema 产出 JSON；超 max_chars → 改写精炼或拆页；数字必须带素材引用
        ──► 渲染前预检：框架页 adapter.compile()（严格文本契约）；内容页 compile_atomic()（种类/安全区/最小字号）
        ──► 渲染：Presentation(base.pptx) → render_build_spec → 原生可编辑
        ──► 确定性 QC：run_structural_qa + 现有 typography/conformance 门 + 预算复核
        ──► 自动修复循环（§6.2）→ 全部 PASS 才进渲染 PNG 复核
        ──► G4 渲染验收（PNG 叠加 shape ID 标注）→ G5 交付
```

与现有三模式的关系：**Build Mode 自由构图**降为「无模板 / 自由设计 / 特色页」的兜底路径；FreeStyle 快路径不变；**VI Build 用户模板**沿用同一管线（上传 .pptx → `extract_design_context` → 面板辅助审校 → 同样产出 context.json + layouts）。这样内置与用户模板**一套契约、一套管线、一套质检**。

### 5.4 构建期模板质量门（新增 `scripts/build-builtin-templates.py`）

每个模板包在发布前必须自动通过：

1. **覆盖度**：核心 family 全集有映射（Plus AI 清单：标题/目录/章节/要点 1-2-3 栏/图文 0-1-2-4 图/图表/时间线/对比/引用/结尾）。
2. **预算上限渲染**：每个 layout 用「刚好达预算上限」的内容渲染 → `StructuralQA` 必须 0 fatal（证明预算标定正确）。
3. **预算下限渲染**：用「最小内容」渲染 → 空洞率/留白率在阈值内（防半空页）。
4. **对比度**：语义色两两配对 ≥ 4.5:1（正文）/ 3:1（大字）。
5. **主题槽位**：clrScheme 12 槽、fontScheme 含 `ea` 槽、fmtScheme 齐全。
6. **资产 provenance**：每个图标/图片有 license 字段。
7. 自动产出 `thumbs/`、`meta.json` 的样例 deck 与面板缩略图（替代现有手工 `build-builtin-decks.py`）。

### 5.5 面板与检索

- 模板卡片：首页缩略图 + 「预览版式」逐 layout 翻页（由 thumbs 自动生成）。
- 四维筛选：行业 × 风格 × 颜色 × 场景 + 使用历史推荐（`ppts_templates history` 已有数据）。
- 「复制为我的模板」（Presenton 的 Copy to custom）：内置包复制到用户目录后可改 token / 换 logo，进用户模板库。
- 用户模板审校 UI：解析结果可视化（framework 页、槽位、锁）+ 可编辑，替代现在只报 needs-input。

---

## 6. 自动化完备性与准确性方案

### 6.1 内容层

| 机制 | 做法 | 依据 |
|---|---|---|
| 内容预算 | 每槽位 `max_chars / max_lines / fontSizeFloor`；密度 = 字数 ÷ 槽位面积；超限改写或拆页，**禁止缩字号到下限以下** | Gamma 文字量档位；PosterAgent；国内头号差评 |
| 大纲层操作 | G1 大纲支持「拆这页 / 并这两页 / 这页改成对比 / 调语气」，锁定后才套设计 | Beautiful.ai 2026-03 workflow |
| 叙事套装 | 周报/路演/答辩/复盘各一套页型序列模板，agent 按叙事结构选 page_goal | iSlide「案例 = 模板 + 内容逻辑」 |
| 内容接地 | 每页要点标注来源素材 id；数字/专名在素材中找不到 → QC 警告「无来源数值」 | NotebookLM；Work IQ |
| 反 AI 味机检 | 连续 N 页同构（引擎已能查）、伪结论标题（标题无数字/动词/对象）、密度超阈 | 国内痛点三件套；Gamma 5 |

### 6.2 几何层与修复循环

| 机制 | 做法 |
|---|---|
| 预检 | `compile` / `compile_atomic` 在渲染前拒绝非法种类、越界、低于最小字号、未认领的框架文字 |
| 机检 | `run_structural_qa(expected_slides, vi_plans)` + `validate_variant_sequence` + 现有 typography/conformance 门 |
| 自动适配路由 | 按问题类型分级：内容超预算 → 改写文案；`text_box_height`/`overlap` → 换同 family 另一 variant → 换 family；最后才允许降**一档**字号且不低于 fontSizeFloor；方向性失败才回人工 |
| 多候选版式 | 内容页生成 2–3 候选 variant 并排，自动选 StructuralQA 最优，用户可切 |
| 渲染复核升级 | PNG 叠加每个 shape 的 ID 标注框；质检输出结构化 `{page, shape_id, kind, fix}`，修复只针对该 shape/页 |
| 局部重跑 | 只重渲改动页（已有）；per-shape `user_edited` 标记，重生成不覆盖人工改动 |

### 6.3 编辑与返工层

- 原子操作：`insert_page(layout_id, after)` / `remix(page, family)` / `rewrite(page, instruction)` / `refit(page)`（自动适配）。
- 修复层级路由：故事问题改 outline → 视觉问题换 template/layout → 局部问题改 slot（Presenton / Banana Slides）。
- 一键换模板：同一份页计划（page_role / goal / slots）换 context 重渲染——**这是 5.1 架构的免费副产品**。
- 一键美化旧 PPT：抽取内容 → 套模板包重渲染（重建线旁加一条「美化线」）。

### 6.4 质量保障层

- **回归评测集**：20–50 个代表性 Brief（`docs/benchmarks/regression-briefs.md` 已有雏形），每次改提示词/引擎/模板跑一遍。
- **指标**：StructuralQA fatal 数、文本溢出率、最小字号违规率、预算遵守率、对比度合格率、模板一致性（色/字体 vs 契约）、密度分布、版式多样性（相邻同构数）、editable_ratio、一次通过率、返工轮次；参考 PPTEval 的 Content/Design/Coherence 三维做人工抽评。
- **可观测**：逐页进度与每页 QC 结果流式上报工作台（`ppts_task stage detail`），任意页可叫停。
- **产物指纹**：G5 已校 sha256；补「旧版产物不得登记」的显式校验。

---

## 7. 分阶段路线图

| 阶段 | 范围 | 完成标准 |
|---|---|---|
| **P0 纵切验证**（1 个模板） | 高管经营汇报：base.pptx + context.json + 12 个核心版式 + 薄层（grid 展开、版式路由、预算检查）+ 构建期质量门 v0 + 新生成脚本 | 3 个测试 Brief：StructuralQA 0 fatal、预算遵守 100%、渲染 PNG 一次通过；与现有 Build Mode 产物并排对比 |
| **P1 核心** | 核心版式库 16–20 family × 2–3 variant；4 个模板包；一键换模板；StructuralQA 接入 G2/G3 闸门；SKILL.md 工作流改写；面板逐版式预览 | 模板任务默认走新管线；质量门全绿 |
| **P2 全量** | 16 模板包全量；深/浅/强调变体 → 48；行业变体 → 100+；四维筛选；用户模板审校 UI；Copy to custom | 面板可选外观 ≥ 100；用户模板与内置同一契约 |
| **P3 闭环** | 自动修复路由；多候选版式；ID 标注复核；原子编辑操作；增量重生成；回归评测集；演讲备注 | 回归集指标基线建立并纳入 CI |

---

## 8. 待决策项（讨论用）

1. **基底形态**：采用引擎原生双策略（框架页克隆原型 + 内容页原子构建计划）——已实测可行；还是走 Office 原生母版+Layout 占位符（兼容性最好但表现力受限）或 HTML→PPTX（设计感高、可编辑性差）？建议前者。
2. **版式库策略**：核心 16–20 family 参数化 × 16 主题 + 每模板 3–5 特色页（建议）；还是每模板独立 20–50 版式（成本 ≈16 倍）？
3. **外观数量**：16 套精修 + 颜色变体 48 + 行业变体 100+（建议）；还是新增方向（咨询/金融/法律/文创/毕业答辩…）？优先补哪些行业？
4. **生成路径切换**：内置/用户模板任务默认走「版式库槽位填充」，Build Mode 自由构图降为兜底——是否接受？特色页（架构图/复杂图示）是否仍允许 Build Mode 混排？
5. **人工闸门取舍**：保留大纲确认（业界共识）；StructuralQA + 预算全 PASS 时是否可自动进入 G4 只做最终验收？是否提供「快速模式」（大纲确认后全自动交付）？
6. **引擎依赖**：pptx-designer 仍是 1.0.0b11 beta，VI 子系统 API 可能变动——是否在插件内加一层兼容封装（`skills/ppts-pptx/vi/`）并把引擎最低版本写进 `ppts_check`？另：当前开发机 python3.14 环境**未安装引擎**（`ppts_check` NOT-READY），需 `--ensure-deps`。

## 9. 风险与不跟进项

- **引擎 beta 风险**：API 变动 → 用薄层封装隔离；关键路径写契约测试。
- **16:9 硬编码**：引擎边界校验按 13.333×7.5；竖版/4:3 暂不支持（现状一致）。
- **字体授权**：MiSans/OPPO Sans/HarmonyOS Sans 条款有分歧或限嵌入，内置默认思源家族（OFL）+ 系统字体栈，商用字体由用户字体层提供。
- **不做**：海量模板 marketplace、在线协作、观看分析、积分计费——与「本地生成、数据不出本机」定位相悖；Tome 关停是前车之鉴。
- **内容页预算检查需自建**：引擎 `max_chars` 只在 VIBuildSession（框架页）路径生效，内容页预算由我们的薄层在 `compile_atomic` 前检查。

## 10. 来源索引

- 海外 SaaS：`raw/global-saas.md`（29 条来源）
- 国内产品：`raw/china.md`（29 条来源）
- 开源与研究：`raw/opensource.md`（约 35 条来源）
- 模板体系与设计系统：`raw/template-system.md`（30 条来源）
- 引擎实测：本文 §2；复现命令 `python3 -m venv /tmp/x && /tmp/x/bin/pip install pptx-designer`，对 `skills/ppts-pptx/assets/builtin-decks/builtin-exec-review.pptx` 跑 `extract_design_context` 与 `run_structural_qa`
