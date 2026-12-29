# 12 · 内置模板体系审计与扩充方案（dsh-super-ppts v2.3.3）

> 范围：**只读审计**。未修改仓库任何其它文件、未运行构建/测试/安装、未做 git 操作；本机只做了环境探测（Get-Command / Test-Path / import 探测）。写入仅限本报告。
> 审计对象：16 个主题 token、16 个基包 + 144 个变体（共 160 包）、19 个核心版式 + 48 个包内特色版式、samples.json、构建脚本 `scripts/build-builtin-templates.py`（461 行）、`scripts/build-builtin-decks.py`（697 行）、薄层 `skills/ppts-pptx/ppts_vi/*.py`、宿主 `src/builtin-templates.ts`（813 行）、`src/routes.ts`、`src/client/client.js` 的面板筛选与缩略图路由、以及测试/文档中的硬编码计数。
> 行号口径：以本次读取的工作树为准（版本 2.3.3，package.json:3）。

---

## 0. 结论速览

| 优先级 | 结论 | 证据 | 落点 |
|---|---|---|---|
| **P0 阻断（本机实测）** | 缩略图链路本机**不可用**：`soffice` 不存在（PowerPoint/Office/LibreOffice 均未安装）；**但 pdftoppm 26.09.0 与 ffmpeg 实际都在 PATH**（修正「三件全缺」的已知说法）。venv Python 3.12.4 含 pptx-designer 1.0.0b11 / python-pptx / lxml / Pillow，未装 pytest。构建脚本无 --no-thumbs 时返回 `{"ok":false,"error":"缺 soffice/pdftoppm"}`，却**不改变 PASS 结论与退出码**。 | build-builtin-templates.py:365-368, 390-393, 305, 436-457；本机实测（见 §1.2） | 缩略图失败应区分到底缺哪个工具并设为发布阻断（除非显式 --no-thumbs）；两个脚本补 Windows 的 soffice 候选路径（现仅 macOS 路径） |
| **P0 阻断** | 质量门失败或缩略图失败的包仍会被 `write_index()` 写进 index.json 并在面板出现（meta.json 在 gates 之前就落盘）。 | build-builtin-templates.py:96-116, 141-144, 455 | write_index 只收 gate-report.ok==true 且（非 --no-thumbs 时）thumbs.ok==true 的包；或失败时先不写 index |
| **P0 风险（跨平台）** | `typography.platform_font` 在**构建时**解析成当前 OS 字体：已入库的 base.pptx/context 是 PingFang SC（macOS 构建），在 Windows 构建会写成 Microsoft YaHei，base.pptx 指纹、context.typography、theme 字体槽与缩略图都会变化。 | theme.py:154-179；basepainter.py:178-181；exec-review-light/context.json（PingFang SC） | 禁止在 Windows 无 `--only` 全量重建；新包在本机构建需接受 YaHei（或在 token 显式写死字体）；发布件统一在 Mac/CI 生成 |
| **P1 高** | 四维筛选口径失真：token/meta **没有 industries/styles 字段**，行业靠 tags 自由词；客户端用硬编码风格词表切分（命中即风格，否则全算行业），于是 16 基包里的「数据/克制/品牌/发布/大图/架构/图示/教育/渐进/增长/职场/列表/留白/现代/严谨/规范/编辑/图文/叙事/医疗/柔和/科普/政务/庄重/电商/节奏/绿色/披露/可信/工程/进度/蓝图/实时」都被归入「行业」；行业变体 tag「科技」含风格词被误判为风格；scenario 变体加行业前缀后变成 160 个不同值。 | client.js:4932-4946, 4979-5009；builtin-templates.ts:23-94；tokens 无 industries 键 | token/meta 增显式 `industries[] / styles[] / colorBucket / tone` 字段，客户端优先读字段、旧包回落；scenario 保留规范主场景（行业另存），筛选按主场景前缀 |
| **P1 高** | 版式缺口：19 核心 / 14 family + 每包 3 特色。**code family 在 router 有目标词却没有任何版式**（路由必报 RouteError）；漏斗仅电商/营销特色页用横向条形图（ec-funnel-chart / mkt-funnel-kpis）；SWOT/前后对比/大数字已由 matrix-2x2 / compare-2 / kpi-hero-2 覆盖但缺专用增强；金字塔、甘特/路线图、persona、引用墙、定价档位、色板、字体规范、图库网格、议题树、代码页均无。 | router.py:16-32（code 在列）；assets/layouts/core 19 个；assets/builtin/*/layouts 48 个；theme.py:57-151 | 新增 6–8 个核心版式 + 4–6 个新宏（纯 ppts_vi 层，无需引擎升级，见 §5） |
| **P1 高** | 场景缺口（详见 §3.3）：发布会 keynote、培训课件**已覆盖**（product-launch / teaching）；述职竞聘、年度报告、销售方案、品牌手册**部分覆盖**；咨询/解决方案报告、作品集/简历**未覆盖**；研究海报**未覆盖且被 16:9 硬编码挡在引擎边界外**。 | 16 token 的 scenario/tags/narratives；research 文档:75 | 新增 6 个基包候选（consulting / annual-report / career-review / sales-proposal / portfolio / brand-book），研究海报改走 16:9 或在引擎支持竖版后再说 |
| **P2 中** | 变体只换调色板（每基包 2 色 tone/vivid + 7 行业 = 9），仅渲染封面缩略图；版式预览与框架 section/closing 缩略图回退基包，颜色与本变体不一致；无风格（字体/圆角/字号）变体。 | variants.py:20-40, 137-172, 249-253；build:141-143, 382-404；routes.ts:322-329 | 新增 3 个行业预设、1 个颜色变体 calm、可选 style 变体（serif/compact），并说明缩略图成本 |
| **P2 中** | 测试与文档硬编码：host 测试断言 160 包、16 基包、每包 22 版式；Python 测试断言每基包 9 变体与 16×10≥100；README/SKILL 写 160 套外观。新增 1 个基包即需同步这些断言。 | tests/builtin-pack-host.test.mjs:299-331；tests/python/test_ppts_vi.py:180-213；README.md:229-235, 263；SKILL.md:249 | 改为由 index/tokens 推导的断言（如 baseCount×(1+2+I)），减少扩容时的机械改动 |
| **P2 低** | 构建脚本 docstring 与 SKILL.md 只写 `[--only] [--no-thumbs]`，实际还有 `--variants / --variants-only`；`--only` 按 token id 过滤（不是文件名）；渲染链缺 soffice 时 build-builtin-decks.py --render 直接 SystemExit(1)，ppts_render 同样不可用。 | build:24-26 vs 422-423；SKILL.md:298；build-builtin-decks.py:619-627, 690-692 | 文档补齐 flags 与「先 base 后 variants」顺序；缩略图作为单独 release 步骤 |

**一句话结论**：模板「数据化」的底座（token → base.pptx → context → layouts → 质量门 → index）已经成型且 160 包全绿，真正的缺口不是再加 100 个换个颜色的小卡片，而是：① **修构建链的两处 fail-open（缩略图/质检失败仍被当成功）与筛选口径**；② **补 6–8 个结构化内容版式（及其宏）**，让咨询/年报/销售/品牌/作品集这些「靠版式说话」的方向有骨架；③ **新增 4–6 个基包（每个自动带 9 个变体，+10 包）**；④ 缩略图必须在有 LibreOffice 的机器或安装 LO 后生成（本机只能完成到 gates + index）。

---

## 1. 审计范围、方法与本机事实

### 1.1 已读清单（均为只读）

- 主题：`skills/ppts-pptx/assets/themes/*.tokens.json` 全部 16 个（摘要 + 3 个完整：exec-review / academic，以及 minimal、marketing 的字段核对）。
- 版式：`assets/layouts/core/*.json` 全部 19 个（id/family/goals/slots/atoms/宏/固定层）；`assets/layouts/samples.json`；16 个基包的 `layouts/*.json` 共 48 个；每包 `samples.json`（确认 16 个基包都有，变体复用基包）。
- 包：`assets/builtin/*/meta.json` 全部 160 个（摘要/计数）；exec-review、academic、minimal 的 meta 全文；exec-review、exec-review-light 的 context.json；16 个基包 `gate-report.json` 与缩略图数量统计；`index.json`（320 KB，schema ppts-builtin/2.0，含全部 160 包）。
- 薄层代码：`ppts_vi/` 全部 13 个文件（重点 layouts.py / router.py / theme.py / pack.py / builder.py / variants.py / basepainter.py / budget.py / grid.py / engine.py / qc.py / userpack.py 的拷贝/转换部分）。
- 构建链：`scripts/build-builtin-templates.py`、`scripts/build-builtin-decks.py` 全文。
- 宿主：`src/builtin-templates.ts`、`src/routes.ts`（缩略图路由、templates.list）、`src/client/client.js`（筛选/预览/卡片回退）、`src/tools.ts` 的 builtinTemplates 返回、`src/job-qc.ts` 的 vi_build 接线。
- 测试与文档：`tests/python/test_ppts_vi.py`、`tests/builtin-pack-host.test.mjs`（计数断言段）、`tests/client-browser.test.mjs`（相关断言）、README.md、SKILL.md、docs/benchmarks/2026-12-26-template-2.0-p0.md、p2.md、docs/research/2026-12-26-template-system-research.md、docs/benchmarks/2026-10-04-competitive-landscape.md、regression-briefs.md。
- 引擎（只读安装目录，用于核对边界）：`%USERPROFILE%/.dsh/venvs/dsh-super-ppts/Lib/site-packages/pptx_designer/` 的 `core/build_spec.py`、`enterprise/vi_adapter.py`、`tools/shapes.py`、`tools/text.py`。

### 1.2 本机环境实测（只做探测，未运行构建/测试/安装）

| 探测项 | 结果 | 对模板构建的含义 |
|---|---|---|
| venv Python | `%USERPROFILE%/.dsh/venvs/dsh-super-ppts/Scripts/python.exe` 存在，Python 3.12.4 | 可作构建解释器 |
| pptx-designer | 1.0.0b11（满足 engine.MIN_ENGINE_VERSION=1.0.0b11） | base.pptx 生成、context 归一化、StructuralQA、ceiling/floor/framework/leak 门都能跑 |
| python-pptx / lxml / Pillow | 均可用（import 探测 True） | paint_base / theme_xml / 示例图生成可用 |
| pytest | **False** | tests/python/test_ppts_vi.py 只能用 `python tests/python/test_ppts_vi.py`（unittest 入口）跑 |
| soffice / libreoffice | **未找到**；`C:\Program Files\LibreOffice\program\soffice.exe`、Office 目录、POWERPNT.EXE、注册表 App Paths 均不存在 | **缩略图渲染、build-builtin-decks --render、ppts_render 全部被卡** |
| pdftoppm | **在 PATH**：poppler 26.09.0（WinGet 包目录） | 只缺 soffice 一端 |
| ffmpeg | 在 PATH（miniconda3/Scripts/ffmpeg.exe） | 与模板构建无直接关系（修正已知说法） |
| PowerPoint COM | 全仓库无 POWERPNT / win32com / Dispatch / COMObject 引用；本机也无 Office | 缩略图不是 COM 方案，只有 soffice → pdf → pdftoppm 一条路 |

### 1.3 只读边界

本次未执行：`build-builtin-templates.py`（任何参数）、`build-builtin-decks.py`、`node --test`、`python -m pytest`、`npm run build`、pip/winget 安装、git 命令。所有「能否跑通」均为代码路径 + 环境探测推演。

---

## 2. 现状盘点

### 2.1 规模与文件形态（实测统计）

| 项 | 数量/大小 | 说明 |
|---|---|---|
| 主题 token | 16 个 `*.tokens.json` | 一个方向 = 一个 token 文件（唯一真源） |
| 基包 | 16 个 | `assets/builtin/builtin-<方向>/`，每包 25 张缩略图（framework-cover/section/closing + 22 版式） |
| 颜色变体 | 32 个（每基包 2：tone + vivid） | 只渲染封面缩略图 1 张 |
| 行业变体 | 112 个（每基包 7：金融/科技/教育/政务/医疗/消费/制造） | 同上，1 张封面缩略图 |
| 总包数 | 160 个目录，160 份 meta.json、160 份 gate-report.json（全部 ok=true，thumbs.ok 全部 true） | `index.json` 汇总 160 条，320 KB |
| 核心版式 | 19 个 / 14 family | 与主题解耦，所有包共享，运行时从 core 目录动态加载 |
| 包内特色版式 | 48 个（16×3） | 每包 3 个，变体继承基包特色页 |
| 每包版式 | 22（19 + 3） | meta.layouts 22 项；sample_pages 25 |
| builtin 资产 | 1281 个文件，约 15.4 MB | 60% 以上是 base.pptx（160 份）与缩略图（16×25 + 144×1 = 544 张） |
| 质量门 | 8 道：coverage / contrast / theme / ids / ceiling / floor / framework / leak | 变体跑轻门（跳过 coverage/ceiling/floor） |

单包目录形态（pack.py:4-13、build 脚本:4-12）：

~~~text
assets/builtin/<pack-id>/
├── base.pptx        主题槽位写穿 + 封面/章节/封底 + chrome 参考页（共 4 页）
├── context.json     审校版 design_context（schema 1.0，全部由 token 派生）
├── meta.json        面板元数据 + layouts/families/narratives + variantOf/variantKind
├── layouts/*.json   包内特色版式（基包 3 个；变体目录无 layouts，继承基包）
├── samples.json     包内特色页上限样例（基包有；变体读取基包）
├── assets/sample-photo.png + provenance.json（构建时 PIL 生成，CC0）
├── thumbs/*.jpg     基包 25 张；变体仅 framework-cover.jpg
└── gate-report.json 8 门结果 + thumbs 结果
~~~

### 2.2 主题 token schema

#### 2.2.1 字段表（16 个 token 的并集；无 industries/styles 字段）

| 字段 | 必填 | 说明 / 在构建里的用途 |
|---|---|---|
| `id` | 是 | 包 id（`builtin-<slug>`）；变体 id = 基包 id + `-<suffix>`（variants.py:139） |
| `name` / `description` | 是 / 否 | 面板展示名与一句话说明 |
| `scenario` | 建议 | 适用场景；行业变体写成「<行业> · <基包 scenario>」（variants.py:168-171） |
| `tags` | 建议 | 自由词；**是面板行业/风格筛选的唯一来源**（见 §0、§3.4） |
| `accent` | 是 | 写入 meta.accent；卡片兜底底色；筛选色相桶按它计算 |
| `dark_mode` | 是（变体可改） | 写入 context.dark_mode；theme_xml 的 lt2 映射与 meta.dark_mode |
| `palette` | 是 | primary/accent/accent_text/on_primary/bg/surface/ink/muted/border（theme.py:23-43 读 bg/surface/ink/muted/border/accent/accent_text/on_primary/primary） |
| `semantic_roles` | 是 | data-series-2..6、success/warning/danger；缺省回落到 accent（theme.py:36-41） |
| `typography` | 是 | `{platform_font:true}` 或显式 `{heading, body, cjk_fallback, mono?}`；resolve_typography 决定 theme 字体槽与 base 字体 |
| `type_scale` | 否 | 覆盖 TYPE_SCALE（display 40 / title 28 / subtitle 18 / heading 16 / body 14 / caption 12 / micro 11） |
| `decoration` | 是 | top_bar / top_bar_height / cover_ghost / card_radius / panel_fill / card_outline；决定 paint_base 与 atom_styles 的圆角/描边 |
| `layout_variant` | 是 | name / safe_area / content_top / header{atoms, slots}；header 的 kicker/title/title.rule 是所有内容页的页眉 |
| `framework` | 是 | pages[cover, section, closing] 的 slots（id/box/size/cap/lines/optional）；content_slots 的 max_chars 由 box/size/cap 反推（basepainter.py:248-287） |
| `visual_grammar` | 是 | allowed_atom_kinds（8 种，含 code_block/photo_panel/image）、forbidden_zones、min_font_size 11；build 时补 safe_area（build:78-80） |
| `locks` | 是 | 至少 `{field:"colors.background", mode:"template-locked"}`；引擎合并覆写时锁背景 |
| `narratives` | 否 | 叙事套装：{key:{title, pages[]}}；写入 meta，供 Agent 选页序列 |
| `samples` | 否 | 可按包覆盖分享样例（framework/layouts）；构建时优先级：全局 samples.json < tokens.samples < 包内 samples.json（build:118-140） |

> 注意：`framework.pages` 的三个角色必须齐（cover/section/closing），且 cover 需含 kicker/title/subtitle/meta、section 需含 number/title、closing 需含 title/subtitle —— 因为 paint_base 无条件画这 4 页（basepainter.py:184-237），而严格文本契约要求每个非装饰文本都被槽位认领；token 里的 box 最好与 paint_base 的硬编码 box 保持一致（否则 max_chars/bounds 只是名义值，实际 shape_index 定位仍可工作但不一致）。

#### 2.2.2 三例完整主题的色板/字体/装饰

| 维度 | exec-review（深色·数据商务） | academic（浅色·学术） | minimal（浅色·极简） |
|---|---|---|---|
| palette bg / surface / ink / muted / border | #1B2F57 / #27406F / #FFFFFF / #8FA8D9 / #3B5488 | #F8F6F1 / #FFFFFF / #1E3A5F / #5E7080 / #D8D2C4 | （见 tokens；accent #111111，platform_font） |
| accent / accent_text / on_primary | #3B5FD9 / #9DB4FA / #FFFFFF | #1E3A5F / #1E3A5F / #FFFFFF | #111111 / - / - |
| data-series-2..6 | #22D3EE / #FFB020 / #4CC38A / #A78BFA / #F472B6 | #8A5D12 / #2F6B3A / #6B4FA0 / #A63232 / #2B6C8F | - |
| success / warning / danger | #5BD9A0 / #FFB020 / #FF8C8C | #2F6B3A / #8A5D12 / #A63232 | - |
| typography | platform_font:true（构建机 PingFang SC） | Songti SC / Songti SC，cjk_fallback PingFang SC | platform_font:true |
| decoration | top_bar 0.08、cover_ghost、card_radius true、panel_fill surface、card_outline false | top_bar 0.04、无 ghost、card_radius false、card_outline true | top_bar false、无 ghost、card_radius false、card_outline true |
| header（layout_variant） | kicker opt 30 / title 28 + title.rule（accent 0.6×0.05，y1.84） | 同构，title.rule 为整宽细线（11.7×0.02） | 同构 |

#### 2.2.3 16 个基包覆盖矩阵（行业/场景/风格/明暗/强调色相桶/叙事）

> 「风格」= 按 client.js 的 SP_STYLE_TAG_WORDS 命中得到的风格 tag；「行业(现规则)」= 未被词表命中的其余 tag（**当前筛选就是这样切的，含大量非行业词**）；色相桶按 accent 计算（client.js:4949-4972）。

| 基包 id | 名称 | 场景 scenario | 风格 tag | 行业(现规则) | 明暗 | 色相桶 | narratives |
|---|---|---|---|---|---|---|---|
| builtin-academic | 学术答辩 | 开题 / 毕业答辩 | 学术 | 严谨、规范 | 浅 | blue | thesis-defense, proposal-review |
| builtin-bp-roadshow | 融资路演 | 融资路演 / 商业计划 | 商务、深色 | 增长 | 深 | orange | bp-roadshow |
| builtin-dark-dashboard | 深色数据大屏 | 数据大屏 / 运营监控 | 深色 | 数据、实时 | 深 | blue | live-ops, monitoring-review |
| builtin-ecommerce | 电商大促复盘 | 电商运营 / 大促复盘 | （无） | 电商、数据、节奏 | 深 | orange | campaign-review |
| builtin-editorial | 杂志编辑风 | 品牌故事 / 内容叙事 | （无） | 编辑、图文、叙事 | 浅 | orange | city-features, brand-story |
| builtin-engineering | 工程项目汇报 | 工程项目 / 制造业汇报 | （无） | 工程、进度、蓝图 | 深 | orange | project-weekly |
| builtin-esg | 可持续 ESG | ESG 报告 / 可持续发展 | （无） | 绿色、披露、可信 | 浅 | green | esg-disclosure |
| builtin-exec-review | 高管经营汇报 | 季度汇报 / 经营复盘 | 商务 | 数据、克制 | 深 | blue | quarterly-review |
| builtin-government | 政务汇报 | 政务汇报 / 党建宣讲 | （无） | 政务、庄重、规范 | 浅 | red | government-report |
| builtin-healthcare | 医疗健康 | 健康科普 / 医疗行业 | （无） | 医疗、柔和、科普 | 浅 | blue | health-monthly, health-education |
| builtin-marketing | 市场营销方案 | 营销提案 / 活动策划 | 活力、渐变 | 品牌 | 浅 | red | marketing |
| builtin-minimal | 极简主义 | 设计 / 品牌调性 | 极简 | 留白、现代 | 浅 | neutral | design-principles, brand-tonality |
| builtin-product-launch | 产品发布 | 产品发布 / 对外宣讲 | （无） | 品牌、发布、大图 | 深 | red | product-launch, feature-deep-dive |
| builtin-teaching | 教学课件 | 教学课件 / 培训 | （无） | 教育、图示、渐进 | 浅 | orange | teaching |
| builtin-tech-sharing | 技术架构分享 | 技术分享 / 方案评审 | 科技 | 架构、图示 | 浅 | blue | tech-sharing |
| builtin-weekly-report | 工作周报 | 周报月报 / 述职 | （无） | 职场、克制、列表 | 浅 | blue | weekly-report, promotion-review |

补充：全表只有 3 个红桶（government / marketing / product-launch）、2 个绿桶（esg）/ 青系（tech-sharing 是 blue）、1 个 neutral（minimal）；没有紫色桶基包；深色 6 个（bp-roadshow / dark-dashboard / ecommerce / engineering / exec-review / product-launch），浅色 10 个。

### 2.3 版式库

#### 2.3.1 核心 19 版式（全部字段与上限）

| id | family | 关键 goals（节选） | 槽位 schema（max_chars / min-max） | 宏/原子 | 备注 |
|---|---|---|---|---|---|
| agenda-2col | agenda | agenda, overview, 目录, 议程 | items 4–8：heading 14, body 24 opt | bullet | valign middle |
| agenda-rows | agenda | agenda, overview, 目录, 议程 | items 3–5：title 16, body 30 opt | step | valign middle |
| bullets-1col | bullets | content, points, 要点, 说明 | items 3–5：string 34 | bullet | valign middle |
| bullets-2col | bullets | content, points, reasons, 原因 | items 4–8：string 26 | bullet | |
| cards-3 | cards | features, pillars, 亮点, 维度 | items 2–3：heading 10, body 40, number 3 opt | card | |
| cards-4 | cards | …highlights, 策略 | items 4：heading 8, body 28, number 3 opt | card | |
| chart-takeaway | chart | trend, share, chart, 趋势, 占比 | chart{chart_type≤20, categories 2–8≤8, series 1–3{name≤10, values 2–8}}, takeaway 22, points 1–3≤24 opt | native_chart + bullet | 原生可编辑图表 |
| compare-2 | compare | compare, before, after, 对比, 前后 | left/right{heading 12, points 2–4≤22} | panel_list×2 | |
| image-right | image-text | image, case, 图文, 案例 | **requires:[image]**；image, points 2–4≤28, caption 30 opt | bullet + photo_panel | 无图时路由明确拒绝 |
| kpi-hero-2 | metrics | metrics, kpi, results, 指标 | hero{number≤9,label≤12}, items 2{number,label,trend 8 opt,trend_up} | primitives + kpi_card | 低密度 |
| kpi-row-3 | metrics | metrics, kpi, 数据卡, 关键数字 | items 2–3{number≤9,label≤10,trend 8 opt,trend_up}, points 2–4≤26 opt | kpi_card + bullet | valign middle |
| matrix-2x2 | matrix | matrix, swot, quadrant, 2x2, 象限 | items 4：heading 8, body 30 opt | matrix_cell | SWOT 已在此命中 |
| process-h-4 | process | process, steps, 流程, 步骤 | items 3–4：title 10, body 24 opt | step | |
| process-h-5 | process | …roadmap, 流程, 步骤 | items 5：title 8, body 18 opt | step | |
| quote-center | quote | quote, insight, 引言, 观点 | quote{text 60, attr 20 opt} | quote | valign middle |
| statement-center | statement | statement, big-idea, 宣言, 结论 | text 36, sub 40 opt | statement | 无页眉（header:false） |
| table-4x3 | table | table, schedule, budget, pricing, 报价, 表格 | table{columns 2–4≤8, rows 2–4×2–4≤14} | table | 实际上限 4 列×4 行 + 表头 |
| team-3 | team | team, speakers, 团队, 讲师 | items 2–4：name 8, role 12 opt, initials 2 opt | avatar | valign middle |
| timeline-h | timeline | timeline, milestones, roadmap, plan, 里程碑, 规划 | items 3–5：date 10, label 12, body 20 opt | timeline_item | |

14 个 family：agenda / bullets / cards / chart / compare / image-text / matrix / metrics / process / quote / statement / table / team / timeline（REQUIRED_FAMILIES 同集，build:52）。所有核心版式均 `fixed_base:"chrome"`、`header:true`（statement-center 除外），`density` 低/中/高仅描述信息，不参与计算。

#### 2.3.2 包内特色版式 48 个（每包 3 个）

| 基包 | 特色版式（id · family · 标题 · goals 要点） |
|---|---|
| academic | acd-core-contribution · statement · 核心结论与三条贡献（conclusion/贡献/创新点）；acd-experiment-setup · table · 实验设置对照表（experiment/baseline/参数）；acd-method-route · process · 研究问题+方法路线四步（method/技术路线） |
| bp-roadshow | bp-growth-curve · chart · 增长曲线（growth/ARR/增长/曲线）；bp-market-hero · metrics · 市场机会双大数字（market/TAM/规模）；bp-milestone-road · timeline · 里程碑+资金用途（milestone/funding/融资） |
| dark-dashboard | dash-hero-kpi · metrics · 双指标大屏（dashboard/大屏）；dash-service-table · table · 服务健康清单（service/status/服务）；dash-trend-monitor · chart · 实时趋势监控（realtime/监控/实时） |
| ecommerce | ec-funnel-chart · chart · 渠道转化漏斗（funnel/漏斗/转化/流失，横向条形图）；ec-gmv-hero · metrics · GMV 大数字战报（gmv/战报/大促）；ec-phase-timeline · timeline · 大促阶段节奏（phase/节奏） |
| editorial | ed-cover-lede · quote · 封面专题导语（lede/导语）；ed-data-column · chart · 数据短柱笔记（chart/占比）；ed-lede-2col · bullets · 长文两栏要点（lede/要点） |
| engineering | eng-milestones-timeline · timeline · 里程碑时间线（milestone/节点/工期）；eng-progress-table · table · 分项工程进度表（progress/分项/施工）；eng-risk-actions · compare · 风险与应对（risk/风险/措施） |
| esg | esg-action-list · bullets · 绿色举措清单（action/举措）；esg-green-kpi · metrics · 环境三指标+结论（carbon/减碳/绿电）；esg-pillar-matrix · matrix · E/S/G 三维矩阵（esg/治理） |
| exec-review | exr-dashboard-kpi-chart · metrics · 经营仪表盘（dashboard/经营数据）；exr-risk-action-table · table · 风险与对策表（risk/风险/对策）；exr-verdict-signals · cards · 结论先行+三信号（verdict/结论/证据） |
| government | gov-livelihood-kpi · metrics · 四枚民生指标（livelihood/民生）；gov-measure-effect · compare · 举措与成效对照（measure/举措/成效）；gov-priority-cards · cards · 重点工作部署 2×2（priorities/部署） |
| healthcare | hc-advice-clauses · bullets · 健康建议条款（advice/建议）；hc-vitals-3 · metrics · 健康指标三卡（vitals/体征）；hc-vitals-trend · chart · 体征趋势折线（vitals/体征） |
| marketing | mkt-budget-table · table · 预算分配表（budget/预算/投放）；mkt-campaign-rhythm · timeline · 活动节奏排期（campaign/蓄水/爆发/返场）；mkt-funnel-kpis · metrics · 投放漏斗四指标（funnel/漏斗/ROI） |
| minimal | min-principles-3 · bullets · 三条原则大字（principle/原则）；min-quote-less · quote · 少即是多引言；min-statement-solo · statement · 一句话主张 |
| product-launch | plt-countdown-hero · statement · 发布倒计时大字 Hero（countdown/倒计时/宣告）；plt-pillars-3 · cards · 三大卖点描边卡（selling-points/卖点）；plt-week-one-chart · chart · 首周全宽走势（first-week/首周/战绩） |
| teaching | teach-homework-cards · cards · 课后作业+下讲预告（homework/作业/预告）；teach-knowledge-list · bullets · 知识点清单+学习目标（knowledge/知识点/学习目标）；teach-practice-steps · process · 课堂练习三步（exercise/练习/课堂） |
| tech-sharing | tech-arch-cols · cards · 三层架构框图（architecture/架构/分层）；tech-bench-table · table · 压测对比表（benchmark/压测/基线）；tech-perf-wall · metrics · 性能基线六宫格（benchmark/performance/性能） |
| weekly-report | wrk-done-next · compare · 本周完成/下周计划（done/next/复盘）；wrk-progress-hero · metrics · 完成率主数字（progress/完成率）；wrk-week-table · table · 周数据快照（snapshot/周数据） |

#### 2.3.3 槽位 schema 约定（写新版式必读）

- 结构：`{schema:"ppts-layout/1.0", id, family, variant_id, title, goals[], density?, header:true, valign?:"middle", requires?[], slots{}, atoms[], fixed_base:"chrome"}`；validate_layout 只强制 id/family/variant_id/goals/slots/atoms（layouts.py:55-82）。
- 槽位类型：string（max_chars）、array（min/max + item 为 string 或对象）、object（fields 递归）、boolean、number（**budget.check_slots 只校验 string/array/object，number/boolean 不做范围校验**，budget.py:89-114）。
- 页眉槽位（kicker opt 30 / title 28 等）来自 context.layout_variant.header.slots，由 effective_slots 自动并入（layouts.py:524-530）；页眉原子由 expand 先铺（layouts.py:533-562）。
- 宏共 11 个（layouts.py:497-509）：kpi_card / card / bullet / step / timeline_item / quote / panel_list / avatar / table / matrix_cell / statement。宏只认 grid.cols / gap / max_cols / min_cell_w 与 fields 改名。
- atoms 可以是基本原子（text / multiline_text / rect / shape / native_chart / code_block / image / photo_panel）或 `{macro, bind, ...}`；基本原子必须有 bind/literal（rect/shape 可无）与 box/grid（layouts.py:70-81）。
- 几何与估算：英寸、13.333×7.5；TEXT_INSET_X 0.2 / Y 0.1；行距 1.25；CJK 1em、大写数字 0.6em、小写 0.5em（budget.py:17, 31-53）；超预算产出 estimated_overflow，不缩字号。
- 样例：全局 `assets/layouts/samples.json` 含 framework + 19 个核心版式；每个基包另有 `samples.json` 覆盖/补充自己的特色版式（优先级最高，build:128-140）。ceiling 门用「上限样例」，floor 门用「取到 min 项、剔除可选字段」的下限样例（build:175-195, 253-284）。**新特色版式若没有样例，ceiling/floor 必然因缺必填槽位 FAIL**。

### 2.4 模板包、变体与宿主索引

#### 2.4.1 包元数据与运行时投影

- 变体 meta 追加 `variantOf / variantKind`（build:113-115）；`name` 加「 · 浅色版/深色版/强调色版/行业名」，`description` 加「（后缀）」，scenario 行业前缀，tags 追加行业词（variants.py:137-172）。
- 宿主 `BuiltinTemplate`：id/name/description/scenario/tags/ratio/accent/thumbSvg/samplePages + 可选 `pack`、`thumb`（builtin-templates.ts:23-52）；`BuiltinPack`：directory/layouts[{id,family,variantId,title,goals,thumb}]/frameworkRoles/frameworkSlots/headerSlots/darkMode/engineMin/narratives/samplesPath/variantOf/variantKind（57-94）。
- `loadBuiltinTemplates`：启动读一次 index.json 并缓存；缺失/损坏回落硬编码 16 条（builtin-templates.ts:793-803）；`packOf` 要求目录存在 base.pptx，布局 JSON 先读本包再回退 core（681-724）；**index 独有的新包会被合成追加**（758-789），但文字兜底 SVG 只有继承基包或「强调色条+名字」两种；变体兜底继承基包手绘 SVG（766-774）。
- 缩略图路由：`/super-ppts/templates/builtin-thumb/<pack>/thumbs/<id>.jpg`，正则 `[a-z0-9-]+`；缺失时若 meta.variantOf 是合法基包 id 则回退基包同名图（framework-section/closing、全部版式图）；否则 404（routes.ts:316-336）。面板卡片 `thumb` 仅在 `thumbs/framework-cover.jpg` 存在时出现（builtin-templates.ts:751-755, 763-766, 787）。
- 面板：四维筛选（industry/style/color/scenario）纯函数（client.js:4979-5009）；预览按钮固定进 `mode:"layouts"`（client.js:5400），翻阅 3 张框架页 + pack.layouts 的缩略图（5012-5027, 5063-5104）；`mode:"sample"` 分支存在但无入口（5345-5359），samplePages=25 实际未被该视图消费。旧样例路由 `builtin-thumbs/<id>[-N].jpg` 仅作无 pack.thumb 的回落（routes.ts:333-335；builtin-templates.ts:10-13）。
- 复制为自定义：`copy_builtin_pack` 拷贝 base/context/layouts/samples/thumbs（变体取基包 donor 的 layouts/samples），并使用渲染链重出封面预览（userpack.py:741-808）；本机缺 soffice 时复制包预览图会走不通（与缩略图同源问题）。

#### 2.4.2 变体机制（variants.py）

- 颜色变体（20-23）：`tone`（深基包→浅色版 -light；浅基包→深色版 -dark）、`vivid`（强调色版 -vivid，色相 +150°）。tone 反相背景/表面/文字/边框并自动校正 success/warning/danger/accent_text，重挑 on_primary；vivid 用 ensure_accent_foreground 避开「白字深字都不到 4.5」的死区，再校正 accent_text 与三语义色（177-229）。
- 行业变体（25-40）：7 套固定调色板（finance/tech/manufacturing 深色，education/government/healthcare/consumer 浅色），每套 11 色，逐色 ensure_contrast / ensure_accent_foreground（232-246）；会**覆盖基包明暗**（例如给浅色基包套 finance 变成深色）。
- 变体复用基包版式（几何不变）；`TemplatePack(variant_of=…)` 加载基包 layouts（pack.py:44-48）；构建用 light 门（跳过 coverage/ceiling/floor），只渲染封面缩略图（build:141-143, 203-212, 382-404）。
- 行业预设原文（完整 11 色）：

| key/tag/明暗 | bg | surface | ink | muted | border | accent | accent_text | on_primary | success | warning | danger |
|---|---|---|---|---|---|---|---|---|---|---|---|
| finance·金融·深 | #0F1B33 | #172644 | #FFFFFF | #A9B8D6 | #2C3F66 | #D4A24E | #F0CD88 | #1A122E | #5BD9A0 | #FBBF24 | #FF8C8C |
| tech·科技·深 | #0B1220 | #131C2E | #FFFFFF | #9DB0CC | #22314D | #22D3EE | #67E8F9 | #06121E | #34D399 | #FBBF24 | #FB7185 |
| education·教育·浅 | #FBF6EC | #FFFFFF | #3A2A12 | #6B5E48 | #E6DCC8 | #B45309 | #92400E | #FFFFFF | #15803D | #A16207 | #B91C1C |
| government·政务·浅 | #FBF5EF | #FFFFFF | #3A2A1E | #6B5644 | #E5D8CC | #C7351F | #A52A17 | #FFFFFF | #1E6B3A | #A15C07 | #B91C1C |
| healthcare·医疗·浅 | #F0FAF9 | #FFFFFF | #0F4F4A | #3F6E69 | #C8E8E4 | #0E7C72 | #0B6E66 | #FFFFFF | #15803D | #A16207 | #B91C1C |
| consumer·消费·浅 | #FFFFFF | #FFF5F6 | #1A1114 | #6B555C | #F0D9DD | #C42A45 | #B4233D | #FFFFFF | #15803D | #B45309 | #B91C1C |
| manufacturing·制造·深 | #1F2A30 | #2A373F | #FFFFFF | #B8C6CD | #3C4C56 | #F59E0B | #FCD34D | #1B2428 | #34D399 | #FBBF24 | #FF8C8C |

- 每基包 9 变体后缀（全部 144 个 = 16×9 由此表唯一确定）：`-light` 或 `-dark`（按基包明暗反相；16 个基包中 -light 有 6 个：bp-roadshow/dark-dashboard/ecommerce/engineering/exec-review/product-launch；-dark 有 10 个）、`-vivid`、`-finance`、`-tech`、`-education`、`-government`、`-healthcare`、`-consumer`、`-manufacturing`。变体总数 32 颜色（16 tone + 16 vivid）+ 112 行业 = 144；总外观 160。

### 2.5 构建链：token → base.pptx → context → meta → gates → thumbs → index，以及本机可跑通性

#### 2.5.1 逐步拆解（build-builtin-templates.py）

1. 读 token（THEMES/*.tokens.json，build:426）；`--only` 用 `tokens["id"]` 匹配（427-432）。
2. `basepainter.paint_base(tokens, tokens["framework"])`：画 4 页——封面（bg/bar/ghost/kicker/title/rule/subtitle/meta，44 个兜底 shape）、章节（side bar/大数字/标题/rule）、封底、chrome 参考页（bg/bar/page-number），写穿 OOXML 主题（clrScheme 12 槽 + fontScheme latin/ea/cs（theme.py:202-256）），存 `base.pptx`（build:69-74；basepainter.py:184-237）。
3. `context.json`：`theme.tokens_to_context` 派生 colors/semantic_roles/typography/dark_mode/decoration/layout_variant/type_scale + visual_grammar.safe_area + atom_styles（69 个命名样式，theme.py:57-151）+ framework_pages + content_slots（8 个，带 object_id 与 shape_index）+ fixed_bases.chrome（bg/bar/page-number 索引）+ locks + ppts_platform_font；`engine.normalize_context` 归一化后删 diagnostics；source 写入 template_path、template_fingerprint（base.pptx sha256）、reviewed:true（build:76-94）。
4. `meta.json`：id/name/description/scenario/tags/accent/dark_mode/framework_roles/layouts/families/narratives/sample_pages/engine{version,min}；变体加 variantOf/variantKind（build:96-116）。
5. 质量门（build:203-307）：coverage（REQUIRED_FAMILIES 子集）、contrast（ink/bg、muted/bg、on_primary/accent、accent-text/surface、成功/警告/危险 vs bg，**未取整原值 ≥4.5**）、theme（12 槽 + ea 字体）、ids（content_slots 的 object_id 存在、shape_index→name 不漂移、chrome 固定对象存在）、ceiling（每版式用上限样例 build_deck strict → status PASS 且无 OVERLAP_KINDS/fatal）、floor（下限样例 → PASS/PASS_WITH_WARNINGS）、framework（cover/section/closing 三页 → PASS）、leak（交付后不得残留 KICKER/SUBTITLE/META）；变体 light：coverage/ceiling/floor 继承基包。ceiling/floor 的渲染是 **builder.build_deck 写临时 pptx + 引擎 StructuralQA**，不依赖 soffice。
6. 缩略图（build:142-143, 347-404）：用样例拼 `all.pptx`（3 框架页 + 每个有样例的版式）→ `soffice --headless --convert-to pdf` → `pdftoppm -jpeg -scale-to 640` → 按页复制为 `thumbs/<label>.jpg`（label 依次 framework-cover/section/closing + layout id）；变体只拼 1 页封面 → `framework-cover.jpg`。**无 PowerPoint COM**；脚本里 soffice 仅有 `shutil.which("soffice")` 与 macOS 固定路径（365、390）。
7. `gate-report.json` 写盘（gates + 可选 thumbs）（144）。
8. `write_index()` 扫描所有含 meta.json 的目录 → index.json（409-415，455）；`main` 返回 0/1（457）。
9. `--variants` / `--variants-only`：对每个目标 token 调 `variants_mod.all_variants(base)` 得到 9 个内存 token，逐个 `build_pack(tokens=vt, variant=True)`；变体构建要求基包 layouts 已存在（pack.py:44-48），所以必须先 base 后 variants（或先单独构建过 base）（build:442-454）。
10. 另有一条旧链 `build-builtin-decks.py`：为 16 个方向各生成 4 页样例 deck（builtin-decks/<id>.pptx）并可选 `--render` 出首页及逐页缩略图到 builtin-thumbs/（697 行脚本；FONT 写死 PingFang SC；缺 soffice/pdftoppm 时 render_thumbs 打印 ERROR 并 SystemExit(1)（619-627, 690-692））。它服务于旧样例路由与面板兜底，不参与 2.0 包生成。

#### 2.5.2 本机跑通性判定（只读推演 + 环境实测）

| 步骤 | 依赖 | 本机结果 | 说明 |
|---|---|---|---|
| 读 token、校验、--only 过滤 | 标准库 | ✅ | |
| paint_base → base.pptx | pptx-designer≥b11、python-pptx、lxml、Pillow | ✅ | 但字体按本机 OS 解析（Windows→Microsoft YaHei） |
| normalize_context → context.json | pptx-designer | ✅ | 指纹随 base.pptx 变化 |
| meta.json | python-pptx（读 base 的 shape 名校对 tpl） | ✅ | |
| 8 道门（coverage/contrast/theme/ids/ceiling/floor/framework/leak） | 引擎 + 临时目录；Pillow 生成 sample-photo.png | ✅（推演） | 不依赖 soffice；新包只要样例齐、版式几何不超界即可过 |
| 缩略图（base 25 张 / variant 1 张） | soffice + pdftoppm | ❌ **卡住**：缺 soffice；pdftoppm 已在 PATH | 缺任一即 return `{ok:false,error:"缺 soffice/pdftoppm"}`（365-368、390-393）；gate-report.thumbs 记录失败但 gates.ok 仍 True、退出码 0 |
| write_index | 标准库 | ✅（即使有包 FAIL 也会写入） | 失败包会进 index |
| 变体（9 个/基包） | 同 base + 需先有 base layouts | 除缩略图外 ✅ | 每个变体也会再写一次 gate-report（thumbs 失败） |
| build-builtin-decks.py（不 --render） | python-pptx | ✅ | 生成 4 页样例 deck |
| build-builtin-decks.py --render / ppts_render / 复制包的封面预览 | soffice + pdftoppm | ❌ | 与缩略图同一卡点 |
| Python 契约测试（tests/python/test_ppts_vi.py） | 引擎 + pytest（实际可 unittest 直跑） | 可跑（未跑） | venv 无 pytest，用脚本入口 |
| 面板/宿主测试（node --test） | node（未探测版本） | 未跑 | 需改 §0 所列硬编码断言 |

**结论**：本机不装新东西的极限是 `--no-thumbs` 构建：token → base.pptx + context.json + meta.json + 8 门 + gate-report + index；**所有缩略图以及依赖缩略图的视觉验收不可在本机完成**。若要让新包完整出图，两条路：① 安装 LibreOffice（如 winget 装 TheDocumentFoundation.LibreOffice），并建议先在两个脚本补 Windows 候选路径；② 在装有 soffice+pdftoppm 的 Mac/CI 上构建。**不要在未装 soffice 时去掉 --no-thumbs 硬跑**——不是会崩，而是会产出无缩略图且 thumbs.ok=false 却退出 0 的「假 PASS」包。

## 3. 覆盖矩阵与缺口

### 3.1 16 基包 × 行业 / 场景 / 风格 / 明暗

见 §2.2.3 全表（含场景、风格 tag、按现规则归入行业的 tag、明暗、色相桶、narratives）。变体清单见 §2.4.2（每包 9 个后缀 + 7 套行业色板；32 色变体 + 112 行业变体）。

### 3.2 逐场景覆盖判断（任务点名的 10 个场景）

| 场景 | 判定 | 依据（现有包/版式/缺口） | 最接近基包 | 建议 |
|---|---|---|---|---|
| **发布会 keynote** | **已覆盖** | product-launch（场景=产品发布/对外宣讲；tags 品牌/发布/大图；深色红；特色 plt-countdown-hero 大字 Hero、plt-pillars-3 卖点、plt-week-one-chart；narratives product-launch、feature-deep-dive）。品牌年度大会可套用，缺「非产品发布」专属叙事词 | builtin-product-launch | 不新增基包；可给 token 增 narrative「keynote」+ 可选 1 个议程/章节版式 |
| **培训课件** | **已覆盖（学校/通用）** | teaching（教学课件/培训；teach-homework-cards / teach-knowledge-list / teach-practice-steps；narrative teaching）。企业内训/合规/新员工缺专属叙事与「课程地图/练习/考核」组合 | builtin-teaching | 不新增基包；优先增 narrative「corporate-onboarding」与 1–2 个特色页（如课程地图） |
| **述职竞聘 / 年终总结** | **部分覆盖** | weekly-report（场景=周报月报/述职，narrative promotion-review；克制浅色蓝）；exec-review 可做年终经营复盘；缺「个人业绩三亮点 + 竞聘优势 + 未来 90 天规划 + 能力证明」链路与配套版式 | builtin-weekly-report / exec-review | 新增基包 builtin-career-review（P1）；或先在 weekly-report 增 3 个特色页 + 2 个叙事 |
| **年度报告 / 数据年报** | **部分覆盖** | exec-review（季度复盘，深蓝）、dark-dashboard（实时运营监控）、esg（可持续披露）；缺年度大事记、董事长致辞、分部/分业务数据表、年度 KPI 组合与年度叙事 | builtin-exec-review / esg | 新增 builtin-annual-report（P1） |
| **销售方案** | **部分覆盖** | marketing（营销提案/活动策划）、bp-roadshow（融资/商业计划，深紫金）；table-4x3 的 goals 含 pricing/报价；缺客户痛点→方案匹配→三档报价→ROI→案例→异议处理链路；无定价档位版式 | builtin-marketing / bp-roadshow | 新增 builtin-sales-proposal（P1–P2），配 pricing-tiers 版式与宏 |
| **咨询 / 解决方案报告** | **未覆盖**（只有最近邻） | exec-review 是经营复盘而非咨询报告；无咨询 tag/scenario/narrative；核心无议题树/金字塔/甘特路线图；matrix/timeline/compare 存在但没有「现状-根因-方案-价值-路线」叙事骨架 | builtin-exec-review | 新增 builtin-consulting（P0，第一优先） + 议题树/金字塔/甘特/价值桥版式 |
| **作品集 / 简历** | **未覆盖** | minimal 只是「设计/品牌调性」，无作品集、个人履历、项目 case、图库网格；image-right 要求单图且偏图文说明，无多图阵列/全出血 Hero；无 persona/个人档案版式 | builtin-minimal（仅气质接近） | 新增 builtin-portfolio（P1），配 gallery/persona/project hero 版式 |
| **品牌手册** | **弱覆盖（仅品牌气质）** | minimal（设计/品牌调性）、editorial（品牌故事）、marketing（品牌 tag）；缺 logo 规范、色板 swatch、字体规范、正确/错误用法、语调原则；且色板/字体规范类页面无法用现有卡片宏精确表达 | builtin-minimal / editorial | 新增 builtin-brand-book（P2），配 swatch-grid / type-specimen / do-dont 版式与宏 |
| **研究海报** | **未覆盖 + 技术受限** | academic 只做开题/答辩 16:9；海报通常竖版 A0/A1；grid.py 固定 13.333×7.5（grid.py:4-11），引擎 _validate_layout 硬编码 13.333×7.5（研究文档 §2.3 第 4 条、p0 文档已知边界）。本季不做竖版基包 | builtin-academic（仅内容） | 本季不做「海报」竖版；可做 16:9「研究速览」页型或走 HTML 线交付；待引擎支持竖版/4:3 再评估 |
| **（补）企业内训 / 工作坊** | 部分（teaching 的培训场景） | 同上；可按行业变体/叙事扩展，不必独立基包 | builtin-teaching | 低优先，叙事扩展 |
| **（补）法律/合规、HR、地产、能源、公益** | 未覆盖 | 无对应 tag/scenario/narrative/色板；可先以新行业变体预设（§6）承载，不必立即新增基包 | — | 先加行业变体，观察使用后再决定是否升格基包 |

### 3.3 体系级缺口（与具体场景无关的能力缺口）

1. **内容版式骨架缺口**：19 核心中 process 只有步骤卡、timeline 只有横线时间轴、compare 只有双栏清单、table 只有 4×4；**漏斗/金字塔/甘特/路线图/定价档位/引用墙/persona/图库网格/色板/字体规范/代码页**都没有核心版式；漏斗仅有电商与营销两个包内特色页（ec-funnel-chart 用 native bar_horizontal；mkt-funnel-kpis 用 4 个 kpi_card），其他包要用漏斗只能靠这些包的特色页（变体继承但其它基包没有）。
2. **router 空 family**：FAMILY_GOALS 里 `code` 有 has 词（code/demo/api/代码/示例/演示，router.py:29）但 19 核心与 48 特色里**没有任何 code family 版式**；任何含「代码/示例/API」的 goal 会选中 code 再因候选为空抛 RouteError（router.py:106-108）。同理「funnel」被 _GOAL_ALIASES 强制映射到 process（34-41），不会优先走漏斗图；「persona/画像/竞聘/年报/咨询/复盘/路线图（roadmap 已在 timeline 词表但无专用 gantt）」等缺词或错落点。
3. **筛选字段缺失**：token/meta 无 industries/styles/color/tone/format；客户端以词表猜行业；base 的 30+ 个非行业词进入行业下拉；变体 `-tech` 的 tag「科技」被判为风格而不是行业；scenario 行业前缀让 160 个下拉项膨胀。颜色只是 accent 色相桶，无法按明暗筛选（明暗只在卡片徽标展示）。
4. **变体视觉一致性**：变体只有封面缩略图；版式图与 framework-section/closing 回退基包（routes.ts:322-329）→ 面板预览的版式颜色与本变体不一致（p2 文档也列为已知限制）；无风格变体（字体/字阶/圆角/顶栏）。
5. **核心版式扩容的连带成本**：pack.py 运行时动态读 core（pack.py:42, 48），新增 core 版式 vi_build 立刻可用；但 meta.layouts 是构建时快照（build:106-108），宿主 pack.layouts 来自 index meta（builtin-templates.ts:689-700），面板预览与卡片版式数要重建 **全部 160 包** 才有；每个包的预览还要一张该版式的缩略图（否则 404）。建议加「核心版式共享缩略图」回退（§5.4）或接受逐包重渲成本。
6. **渲染链单点依赖 + fail-open**：缩略图/验收/复制预览全部依赖 soffice（本机无）；build 不把 thumbs 计入 ok；write_index 收录失败包；Windows 缺 soffice 候选路径；错误文案把 soffice 与 pdftoppm 合并提示。
7. **跨平台一致性**：platform_font 构建期解析；非 platform_font 的 Songti SC 在 Windows 也不一定有；index/base 指纹随 OS 变。发布件需固定构建环境。
8. **内容接口粒度**：slots 只支持 string/array/object/boolean/number（number 不校验）；宏的 fields 改名能力只在部分宏实现；表格宏不支持单元格强调/合并/列宽；这些限制了定价表/对比表的表现力（可先用新宏或接受纯文本）。

---

## 4. 新增基包方案

### 4.1 候选与优先级

| 优先级 | 基包 id | token 文件名 | 定位 | 明暗/色相桶 | 预计工作量 | 本机缩略图 |
|---|---|---|---|---|---|---|
| **P0** | builtin-consulting | consulting.tokens.json | 咨询/解决方案报告：议题树→根因→方案→价值→路线图 | 浅 / orange | token 0.5d + 4 特色页 1.5–2d + samples/gate 0.5d + host/test/doc 0.5d ≈ **3–3.5d**（不含新宏） | ❌ 缺 soffice（装 LO 或 Mac/CI 后 ✅） |
| **P1** | builtin-annual-report | annual-report.tokens.json | 年度报告/数据年报：年度 KPI、大事记、致辞、分部数据 | 浅 / red | **1.5–2d** | ❌ 同上 |
| **P1** | builtin-career-review | career-review.tokens.json | 述职竞聘/年终总结：个人业绩、能力证据、90 天规划 | 浅 / purple | **1.5–2d** | ❌ 同上 |
| **P1–P2** | builtin-sales-proposal | sales-proposal.tokens.json | 销售方案/客户提案：痛点→方案→三档定价→ROI→案例→异议 | 浅 / green（teal） | **2–2.5d**（依赖 pricing-tiers 宏） | ❌ 同上 |
| **P2** | builtin-portfolio | portfolio.tokens.json | 作品集/简历/个人 IP：项目 hero、case、图库、履历 | 深 / green（荧光绿） | **2–2.5d**（依赖 gallery/persona 宏，需图素材） | ❌ 同上 |
| **P2** | builtin-brand-book | brand-book.tokens.json | 品牌手册/VI：logo 规范、色板、字体规范、用法正误、语调 | 浅 / purple | **2.5–3d**（依赖 swatch-grid/type-specimen 宏） | ❌ 同上 |
| 暂缓 | builtin-research-poster | research-poster.tokens.json | 研究海报（竖版） | — | 受 16:9 硬编码阻断，不建议本季做 | — |

说明：新增 1 个基包会自动多 1 个基包 + 2 颜色变体 + 7 行业变体 = **+10 包**；6 个基包全部落地则 160 → **220 包**（若同时加 3 个行业预设，见 §6 公式）。工作量估算含 3–9 个变体的自动构建（变体不单独写 token，只耗时跑门与封面缩略图）。

### 4.2 builtin-consulting 的 token 草案（可复制骨架）

#### 4.2.1 色板与字体（已过对比度门：ink/bg 14.60、muted/bg 5.54、on_primary/accent 5.18、accent-text/surface 5.91、success/bg 6.18、warning/bg 5.14、danger/bg 6.23）

| 角色 | 值 | 角色 | 值 |
|---|---|---|---|
| primary | #173F5F | accent | #A15C12 |
| accent_text | #8A5A12 | on_primary | #FFFFFF |
| bg | #F7F9FC | surface | #FFFFFF |
| ink | #12263A | muted | #52677D |
| border | #D7E0EA | success / warning / danger | #1E6B3A / #9A5B08 / #B42318 |
| data-series-2..6（建议） | #2E7D8F / #7A5AA6 / #B7791F / #2F6F3E / #A23B4E | dark_mode | false |

typography：`{ "platform_font": true }`（跨平台交给运行时；如需锁定出版观感用显式 PingFang SC + Microsoft YaHei 不可兼得，建议 platform_font）。type_scale：display 44 / title 28 / subtitle 18 / heading 16 / body 14 / caption 12 / micro 11。decoration：`{ "top_bar": true, "top_bar_height": 0.04, "cover_ghost": false, "card_radius": false, "panel_fill": "surface", "card_outline": true }`。

~~~json
{
  "id": "builtin-consulting",
  "name": "咨询解决方案",
  "description": "议题树、结论金字塔与实施路线图，适合咨询方案与解决方案报告。",
  "scenario": "咨询方案 / 解决方案报告",
  "tags": ["商务", "咨询", "解决方案"],
  "accent": "#A15C12",
  "dark_mode": false,
  "palette": {
    "primary": "#173F5F", "accent": "#A15C12", "accent_text": "#8A5A12", "on_primary": "#FFFFFF",
    "bg": "#F7F9FC", "surface": "#FFFFFF", "ink": "#12263A", "muted": "#52677D", "border": "#D7E0EA"
  },
  "semantic_roles": {
    "data-series-2": "#2E7D8F", "data-series-3": "#7A5AA6", "data-series-4": "#B7791F",
    "data-series-5": "#2F6F3E", "data-series-6": "#A23B4E",
    "success": "#1E6B3A", "warning": "#9A5B08", "danger": "#B42318"
  },
  "typography": {"platform_font": true},
  "type_scale": {"display": 44, "title": 28, "subtitle": 18, "heading": 16, "body": 14, "caption": 12, "micro": 11},
  "decoration": {"top_bar": true, "top_bar_height": 0.04, "cover_ghost": false, "card_radius": false, "panel_fill": "surface", "card_outline": true},
  "layout_variant": {
    "name": "consulting",
    "safe_area": {"left": 0.7, "top": 0.45, "width": 11.93, "height": 6.55},
    "content_top": 2.2,
    "header": {
      "atoms": [
        {"id": "kicker", "kind": "text", "bind": "slots.kicker", "style_ref": "kicker", "box": [0.8, 0.55, 11.7, 0.4], "optional": true},
        {"id": "title", "kind": "text", "bind": "slots.title", "style_ref": "title", "box": [0.8, 0.95, 11.7, 0.85]},
        {"id": "title.rule", "kind": "rect", "style_ref": "rule.accent", "box": [0.8, 1.84, 0.9, 0.05]}
      ],
      "slots": {
        "kicker": {"type": "string", "max_chars": 30, "optional": true, "desc": "议题/章节标签"},
        "title": {"type": "string", "max_chars": 28, "desc": "结论式标题（一句话主张）"}
      }
    }
  },
  "framework": {
    "pages": [
      {"role": "cover", "slots": [
        {"id": "kicker", "box": [0.8, 1.55, 9.5, 0.45], "size": 12, "cap": 30, "optional": true},
        {"id": "title", "box": [0.8, 2.05, 11.7, 1.7], "size": 40, "lines": 2, "cap": 32},
        {"id": "subtitle", "box": [0.8, 4.15, 10.5, 0.8], "size": 18, "lines": 2, "cap": 40},
        {"id": "meta", "box": [0.8, 6.55, 11.7, 0.4], "size": 12, "cap": 40, "optional": true}
      ]},
      {"role": "section", "slots": [
        {"id": "number", "box": [0.8, 1.75, 4.5, 1.8], "size": 96, "cap": 3},
        {"id": "title", "box": [0.8, 3.7, 11.7, 1.3], "size": 36, "lines": 1, "cap": 22}
      ]},
      {"role": "closing", "slots": [
        {"id": "title", "box": [0.8, 2.7, 11.73, 1.3], "size": 44, "cap": 16},
        {"id": "subtitle", "box": [0.8, 4.35, 11.73, 0.7], "size": 18, "cap": 40, "optional": true}
      ]}
    ]
  },
  "visual_grammar": {
    "allowed_atom_kinds": ["text", "multiline_text", "rect", "shape", "native_chart", "code_block", "photo_panel", "image"],
    "forbidden_zones": [],
    "min_font_size": 11
  },
  "locks": [{"field": "colors.background", "mode": "template-locked"}],
  "narratives": {
    "consulting-proposal": {"title": "咨询解决方案报告", "pages": ["cover", "agenda", "statement", "matrix", "process", "timeline", "metrics", "compare", "table", "closing"]},
    "issue-review": {"title": "议题诊断报告", "pages": ["cover", "agenda", "metrics", "matrix", "process", "cards", "statement", "closing"]}
  }
}
~~~

配套特色版式（放 `assets/builtin/builtin-consulting/layouts/`，id 只用小写字母数字连字符）：`cns-issue-tree`（process：议题树/问题拆解，一主三支；需新宏 issue_tree）、`cns-pyramid-4`（新 family pyramid：结论金字塔 4 层）、`cns-roadmap-gantt`（timeline：实施路线图/甘特，working-stream × 季度）、`cns-value-bridge`（metrics：现状→目标价值桥，或复用 compare-before-after + kpi）。样本放包内 `samples.json`（framework 可覆盖 + 4 个 layout 各一份上限样例）。

### 4.3 其余 5 个候选：色板、装饰、版式、叙事

共享 typography：一律 `{"platform_font": true}`；type_scale 沿用默认（portfolio 可 display 56 / title 30；consulting display 44）。以下色板均已按门口径核算（≥4.5）：

| 基包 | 明暗 | bg / surface / ink / muted / border | accent / accent_text / on_primary | primary | success / warning / danger | 关键对比度 |
|---|---|---|---|---|---|---|
| annual-report | 浅 | #FAF7F1 / #FFFFFF / #1B2430 / #5F6B7A / #DCD4C6 | #A61B29 / #8C1622 / #FFFFFF | #1F3A5F | #1E6B3A / #8A5A12 / #B42318 | ink/bg 14.64, muted 5.07, on_primary/accent 7.47, accent_text/surface 9.32 |
| career-review | 浅 | #FFFFFF / #F5F7FB / #111827 / #5B6678 / #DCE3EC | #4338CA / #3730A3 / #FFFFFF | #4338CA | #15803D / #B45309 / #B91C1C | 17.74 / 5.81 / 7.90 / 9.26 |
| sales-proposal | 浅 | #F7F9FB / #FFFFFF / #0E2233 / #526A7E / #D5E1EA | #0E7490 / #0B5E73 / #FFFFFF | #0F3D5C | #1E6B3A / #B45309 / #B91C1C | 15.36 / 5.35 / 5.36 / 7.34（success/warning/danger vs bg 6.18/4.76/6.13） |
| portfolio | 深 | #101014 / #1A1B21 / #FAFAFA / #A6A8B3 / #2E3038 | #D6FF3F / #D6FF3F / #101014 | #D6FF3F | #4ADE80 / #FBBF24 / #FB7185 | 18.19 / 8.02 / 16.48 / 14.91 |
| brand-book | 浅 | #FBFAF8 / #FFFFFF / #16141A / #6A6573 / #E3DFE6 | #6D28D9 / #5B21B6 / #FFFFFF | #6D28D9 | #15803D / #B45309 / #B91C1C | 17.52 / 5.41 / 7.10 / 8.98（success/warning vs bg 4.81） |

各候选的 tags/scenario/narratives/装饰/特色版式：

| 基包 | tags（建议；第一个为风格词表内词，第二三个为行业/场景词） | scenario | decoration 要点 | narratives | 需要的版式（特色 + 核心依赖） |
|---|---|---|---|---|---|
| annual-report | ["商务", "年报", "年度报告"] | 年度报告 / 年度总结 | top_bar 0.06、cover_ghost false、card_radius true、card_outline true | annual-review, annual-report | 特色：ann-year-hero（metrics 4 枚年度数字）、ann-milestones（timeline 年度大事记 5–6）、ann-letter（quote 致辞 + 3 要点）、ann-segment-table（table 分部数据，4 列×5 行）；核心：chart-takeaway / kpi-row-3 / timeline-h |
| career-review | ["商务", "职场", "述职竞聘"] | 述职竞聘 / 年终总结 | top_bar 0.05、cover_ghost false、card_radius true、card_outline true | promotion-review, annual-self-review | 特色：car-achievements（cards 业绩三亮点，带前后数字）、car-90day-plan（timeline 30/60/90 天）、car-profile-hero（statement/metrics 姓名+岗位+三数字）；核心：kpi-row-3 / compare-2 / matrix-2x2 |
| sales-proposal | ["商务", "销售", "客户方案"] | 销售提案 / 客户方案 | top_bar 0.05、cover_ghost false、card_radius true、card_outline false | sales-proposal, renewal-review | 特色：sal-pain-map（compare 现状 vs 目标）、sal-pricing-tiers（pricing-tiers，三档报价）、sal-roi-proof（metrics ROI/收益测算）、sal-objection-faq（bullets 异议处理）；核心：chart-takeaway / table-pricing / before-after |
| portfolio | ["极简", "作品集", "个人简历"] | 作品集 / 个人简历 | top_bar false、cover_ghost true、card_radius true、card_outline false、panel_fill surface | portfolio-showcase, resume | 特色：pf-profile-hero（statement 姓名/定位/联系）、pf-project-hero（image-text 项目大图+角色+成果）、pf-case-study（process 背景-行动-结果）、pf-gallery（gallery-grid 2–4 图）；核心：persona-1 / quote-wall |
| brand-book | ["极简", "品牌", "品牌手册"] | 品牌手册 / VI 规范 | top_bar false、cover_ghost false、card_radius false、card_outline true | brand-guidelines, brand-story | 特色：brd-color-swatches（swatch-grid 4–8 色值）、brd-type-specimen（字体规范样张）、brd-dos-donts（compare 正确/错误用法）、brd-logo-grid（gallery/logo 留白规范）；核心：compare-2 / cards-3 |

验收要点（所有新基包）：① 8 门全绿（尤其 contrast 未取整、theme 的 ea、framework 的严格文本契约、leak）；② 每个特色版式在包内 samples.json 有上限样例（否则 ceiling FAIL）；③ 特色版式固定层 `fixed_base:"chrome"`、带 `header:true`，与全局页眉不重叠（页眉下方从 y≈2.2–2.3 起）；④ 字阶不低于 11pt；⑤ 变体 9 个 light 门全 PASS（封面缩略图 1 张）；⑥ meta.sample_pages 自动为 25（3+22），若特色页数量不同则随之变化；⑦ 若用新宏，先过 §5 的宏单测与 ceiling/floor。

---

## 5. 新版式候选与 ppts_vi 渲染器改动

### 5.1 候选逐一判断（哪些真缺、哪些已有）

| 候选 | 现状 | 结论 |
|---|---|---|
| 漏斗 | 只有 ecommerce 的 ec-funnel-chart（chart family，bar_horizontal 原生图）与 marketing 的 mkt-funnel-kpis（4 个 kpi_card）；核心无 | **缺核心版式/宏**，做 funnel-4（新 family funnel 或 process） |
| 金字塔 | 无 | **缺**，做 pyramid-4（新 family pyramid） |
| 路线图 / 甘特 | timeline-h + eng-milestones-timeline（只有节点，无跨列色条/进度）；roadmap 关键字已映射 timeline | **缺**，做 gantt-h（timeline family，宏 gantt） |
| SWOT | matrix-2x2 的 goals 含 swot/象限，样式为 4 个 matrix_cell | **已可用**；可选增强 matrix-swot（加轴标签/近似结论行，布局级即可） |
| persona | 无；team-3 只有头像+姓名+角色 | **缺**，做 persona-1（新 family persona） |
| 定价表 | table-4x3 goals 含 pricing/报价，上限 4 列×4 行；无档位卡/高亮列 | **部分**：做 table-pricing（布局级，4 列×5 行）+ pricing-tiers（新宏，2–4 档卡片） |
| 大数字 hero | kpi-hero-2（左大数字面板+2 副指标）、dash-hero-kpi、ec-gmv-hero、plt-countdown-hero 已覆盖多种 | **已覆盖**；可选 kpi-hero-1（单个超大数字+注释，布局级，仅当需要「一屏一个数」） |
| 前后对比 | compare-2 goals 含 before/after，但只是双栏清单、无箭头/变化量 | **部分**；做 compare-before-after（布局级：两栏+中间 chevron+结论行） |
| 引用墙 | 只有 quote-center（单条引言） | **缺**，做 quote-wall-6（宏 quote_wall，3–6 条证言） |
| 代码页 | router 有 code family 词表但无版式 | **缺**，做 code-snippet（布局级 code_block 原子 + 要点，修死 family） |
| 图库网格 | image-right 只支持单图+要点 | **缺**，做 gallery-grid（宏 gallery，2–4 图+图注） |
| 色板 / 字体规范 | 无 | **缺**（品牌手册专用），swatch-grid 宏 + type-specimen 布局 |
| 议题树 | 无 | **缺**（咨询专用），issue_tree 宏（1 根 3 支） |

### 5.2 新版式 schema 草案（可直接落地）

| 版式 id | family | goals（中英） | slots 草案（上限） | 实现 |
|---|---|---|---|---|
| funnel-4 | funnel（新增） | funnel, conversion, 漏斗, 转化, 流失, 管道 | stages 3–5：label≤8、value≤9（字符串，宏取数值前缀定宽）、note≤10 opt；takeaway≤24 opt | 新宏 funnel：TRAPEZOID/居中矩形色带，自下而上或自上而下宽度随数值；样式 funnel.* |
| pyramid-4 | pyramid（新增） | pyramid, layered, 金字塔, 层级, 层次, 战略 | levels 3–5（自顶向下）：label≤8、body≤18 opt；takeaway≤24 opt | 新宏 pyramid：TRAPEZOID/居中色带，顶层最窄 |
| gantt-h | timeline | gantt, roadmap, 甘特, 路线图, 排期, 进度计划, 里程碑 | periods 3–6（每项≤8）；tasks 2–6：name≤12、start/end（number，列下标 1 起）、owner≤8 opt、progress 0–100 opt；takeaway≤24 opt | 新宏 gantt：左列任务名 + 顶部期间头 + 网格线 + 色条 + 进度覆盖 |
| persona-1 | persona（新增） | persona, 画像, 用户画像, 客户画像, 人物画像 | persona{name≤10, role≤16 opt, tagline≤36 opt, initials≤2 opt, image opt}；pains 2–4≤24；gains 2–4≤24 | 新宏 persona：左头像/照片+姓名角色，右侧痛点/期望两栏 bullet |
| quote-wall-6 | quote | quote-wall, testimonial, 引用墙, 证言, 客户之声, 口碑 | quotes 3–6：text≤40、attr≤12 opt | 新宏 quote_wall：2–3 列卡片，大引号+正文+署名 |
| pricing-tiers-3 | table | pricing, tiers, 定价, 套餐, 档位, 价格, 订阅 | tiers 2–4：name≤10、price≤10、unit≤10 opt、badge≤8 opt、highlight bool opt、features 2–4≤16；note≤40 opt | 新宏 pricing_tiers：档位卡，highlight 用 panel.accent + on_primary 文字 |
| table-pricing | table | pricing, 报价, 价格表, 套餐对比, 报价单 | table{columns 2–4≤8, rows 2–5×2–4≤14}；takeaway≤24 opt | **仅布局**（table 宏，box 高 4.6in，6 行行高≈0.77in；注意 12pt 行高下限） |
| kpi-hero-1 | metrics | hero, headline, 大数字, 核心数字, 一屏一个数 | hero{number≤8, label≤14, note≤24 opt} | **仅布局**（primitives；number 用 display 样式内联 font_size≈72、color on_primary/accent-text，盒高≥1.7in） |
| compare-before-after | compare | before-after, 前后对比, 改造前后, 变化, 提升 | left/right{heading≤12, points 2–4≤22}；takeaway≤26 opt | **仅布局**（panel_list×2 + flow.chevron 居中 + 结论 text；左右盒各 5.1in，中间留 1.5in 放箭头） |
| matrix-swot | matrix | swot, 战略分析, 态势, 优势劣势 | items 4：heading≤8、body≤28 opt；takeaway≤26 opt | **仅布局**（matrix_cell×4 + 可选结论行；或直接用 matrix-2x2） |
| code-snippet | code | code, api, demo, 代码, 示例, 演示 | code≤520 字符（多行）、points 1–3≤24 opt、language≤12 opt | **仅布局**（code_block 原子 + bullet；需回归验证原子路径的 code_block 可编译） |
| gallery-grid | image-text | gallery, portfolio, 图库, 作品集, 案例墙, 图集 | images 2–4：image 路径、caption≤20 opt；requires:["images"] | 新宏 gallery：photo_panel 网格 + 图注 |
| swatch-grid | cards（品牌手册包内） | swatch, palette, 色板, 色彩, 色值 | swatches 4–8：name≤10、hex≤7、usage≤14 opt | 新宏 swatch_grid：矩形内联 fill=hex（引擎支持任意 #hex）+ 名称/色值/用途 |
| type-specimen | statement 或 cards（品牌手册包内） | typography, specimen, 字体规范, 字阶 | samples{h1≤16,h2≤24,body≤40,caption≤30}；labels 可选 | **仅布局**（primitives + 内联 font_size/粗体，自下而上展示字阶） |
| cns-issue-tree | process（咨询包内） | issue-tree, 议题树, 问题树, 拆解, MECE | root{label≤14}；branches 3：heading≤10、points 2–3≤20 | 新宏 issue_tree：顶部根节点 + 3 分支列 + 连接线（rect 细线） |
| do-dont-2 | compare（品牌手册包内） | do-dont, 用法, 正确, 错误, 禁用 | do/dont{heading≤10, points 2–4≤20} | **仅布局**（panel_list×2 + 字面标签「DO / DON'T」） |

> 提示：V1 可不新增 family，把 funnel/pyramid/persona 暂挂到 process/metrics/cards，但**必须改 goals 词并接受容量打分**；更干净的做法是新 family + 在 router.FAMILY_GOALS 插入（顺序即优先），并删除 _GOAL_ALIASES 里 funnel→process 的别名。

### 5.3 ppts_vi 改动点（全部在薄层，引擎无需升级）

1. **layouts.py**：
   - 在 `MACROS`（497-509）注册新宏：`funnel / pyramid / gantt / persona / quote_wall / pricing_tiers / gallery / swatch_grid / issue_tree`；每个实现遵循现有签名 `macro_xxx(x: _Expander, spec: Mapping)`，用 `x.items / x.field / x.boxes_for / x.emit`（emit 自动做 text 溢出估算；对固定 literal 装饰（引号/轴标）传 `check_fit=False`）。
   - 新增宏里所有原子只允许 text/multiline_text/rect/shape/photo_panel/native_chart/code_block（都在 visual_grammar.allowed_atom_kinds 的 8 类内），不引入新原子种类 → 引擎不用改。
   - 校验型问题用 `x.issues.append({code:"gantt_range",...})` 走与 estimated_overflow 同一套预检驳回路径。
2. **theme.py**：`atom_styles_from_tokens` 追加命名样式（只引用角色名，不写死 hex）：
   - funnel/pyramid：`band.label`（caption/heading，on_primary 居中）、`band.value`（kpi.number，on_primary）、`band.note`（micro，on_primary）；色带用现有 `panel.accent` 与 `rule.accent` 或新增 `panel.accent.alt`（fill text_dark）区分层级。
   - gantt：`gantt.period`（caption bold text_muted center）、`gantt.task`（body bold text_dark left）、`gantt.bar`（shape ROUNDED_RECTANGLE fill accent）、`gantt.bar.progress`（fill on_primary 或 accent-text）、`gantt.owner`（micro muted center）、`gantt.grid`（rect border）。
   - persona：`persona.name`（heading）、`persona.role`（caption accent-text）、`persona.tagline`（body muted）、`persona.panel.heading`（card.heading.accent）。
   - quote_wall：`quote.wall.mark`（28pt accent）、`quote.wall.text`（14pt bold text_dark）、`quote.wall.attr`（caption muted）。
   - pricing_tiers：`price.name`（heading）、`price.value`（kpi.number 30pt accent-text）、`price.unit`（micro muted）、`price.feature`（caption text_body）、`price.badge`（caption on_primary 居中，配 badge rect accent）。
   - swatch：`swatch.name`（caption bold text_dark）、`swatch.hex`（micro muted）、`swatch.usage`（micro muted）。
   - 引擎内联样式只校验最小字号（vi_adapter.py:258-263），fill/color 接受角色名或 #hex（tools/shapes.py:25-30），SHAPE 名用 `getattr(MSO_SHAPE, name.upper())`（shapes.py:211-216，TRAPEZOID/FUNNEL/CHEVRON 均可用）；新宏可放心用。
3. **router.py**：`FAMILY_GOALS` 新增 `funnel / pyramid / persona`（或按你的落点挂现有 family），`timeline` 增 gantt/甘特/路线图/排期，`quote` 增 quote-wall/证言/口碑，`table` 增 定价/套餐/档位，`compare` 增 前后对比/改造前后，`metrics` 增 hero/大数字；删除 `_GOAL_ALIASES.funnel→process`（37-38）或改为 funnel；修复 code family（新增 code-snippet 后即可达；否则删词）。注意 family_for 按字典顺序首个命中（64-71），新词要放在不冲突的 family。
4. **budget.py**：给 type "number" 增加数字校验（或只在宏里校验 start/end / progress 越界）；给 type "boolean" 忽略；其余不变。
5. **grid.py**：可选新增 `spans(area, n)` / `band(area, i, n, frac)` 纯函数供 gantt/funnel 复用并补单测（现只有 box/from_list/grid_boxes/split_cols/split_rows/align_h/inset/safe_box）。
6. **qc.py**：`FIX_HINTS` 增补 gantt_range / invalid_hex / tier_overflow / missing_required 的说明（已有 missing_required，无需重复）。
7. **build-builtin-templates.py**：`REQUIRED_FAMILIES` 不含新 family 也不会 FAIL（coverage 只查子集）；但若希望「family 全覆盖」随新 family 升级，则把 funnel/pyramid/persona 加进集合，并保证每个包都有。建议不加，保持 REQUIRED_FAMILIES 为「内容必备底线」。
8. **样例与测试**：`assets/layouts/samples.json` 为每个新核心版式加上限样例（缺了 ceiling FAIL）；`tests/python/test_ppts_vi.py` 增宏单测（类似 ExpanderTests：给出最小 values 断言原子数/几何/关系全覆盖/无 issue）；**任何新宏若用 new atom kind 必须确认 token 的 allowed_atom_kinds 包含它**（16 个 token 目前都是 8 类白名单，未包含自定义 kind）。
9. **宿主（可选但推荐）**：`routes.ts` 的 resolveBuiltinThumbPath 在「变体→基包」回退之后再退到 `assets/layouts/core-thumbs/<layout>.jpg`，并把核心版式缩略图按 19+新 一次性渲染一份（放 core-thumbs/）——这样新增 core 版式不用为 160 包各渲染一张也能预览；否则每个包每新增 1 个核心版式需重渲 1 张图并重写 meta/index（build --no-thumbs 只重写 meta/index，不生成新图 → 新图必然 404）。
10. **布局编写坑位（p2 文档已记录，直接沿用）**：safe_area 右缘 12.63 浮点舍入（盒宽留 0.1in）；kpi_card 高度 <1.6in 会 text_text_overlap；statement 宏盒高扣 0.3in；panel_list 需 ≥2.7in 高（p2 文档:46）。

#### 宏实现伪代码（funnel / gantt，供直接改写）

~~~python
def macro_funnel(x: _Expander, spec):
    items = x.items(spec)                      # stages: [{label,value,note?}]
    if not 2 <= len(items) <= 6: return        # 数量由 schema min/max 先兜底
    area = grid.from_list(spec["box"])
    gap = float(spec.get("gap", 0.12))
    row_h = (area["height"] - gap * (len(items) - 1)) / len(items)
    widths = [float(re.sub(r"[^0-9.]", "", str(x.field(it, "value") or "")) or 0) for it in items]
    mx = max(widths) or 1.0
    for i, (it, v) in enumerate(zip(items, widths)):
        w = area["width"] * (0.38 + 0.62 * v / mx)     # 最窄 38%，保证 label 放得下
        cx = area["left"] + (area["width"] - w) / 2
        y = area["top"] + i * (row_h + gap)
        aid = f"{spec['id']}-{i}"
        x.emit(f"{aid}.band", "shape", grid.box(cx, y, w, row_h),
               style=dict(x.styles["panel.accent"], shape_type="TRAPEZOID"), z=0, slot=None)
        x.emit(f"{aid}.label", "text", grid.box(cx, y + 0.08, w, 0.38),
               style_ref="band.label", data=str(x.field(it, "label") or ""), z=1)
        x.emit(f"{aid}.value", "text", grid.box(cx, y + row_h - 0.55, w, 0.45),
               style_ref="band.value", data=str(x.field(it, "value") or ""), z=1)
~~~

~~~python
def macro_gantt(x: _Expander, spec):
    periods = x.field(x.values, "periods") or []      # 或者从 bind 取 {periods,tasks}
    tasks = x.field(x.values, "tasks") or []
    n = len(periods) or 1
    area = grid.from_list(spec["box"])
    label_w = float(spec.get("label_w", 2.7))
    head_h = float(spec.get("head_h", 0.4))
    bar_area = grid.box(area["left"] + label_w, area["top"], area["width"] - label_w, area["height"] - head_h)
    col_w = bar_area["width"] / n
    for j, p in enumerate(periods):
        x.emit(f"{spec['id']}.p{j}", "text", grid.box(bar_area["left"] + j*col_w, area["top"], col_w, head_h),
               style_ref="gantt.period", data=str(p), z=1)
    rows = len(tasks); row_h = (bar_area["height"]) / max(1, rows)
    for i, t in enumerate(tasks):
        y = bar_area["top"] + i * row_h
        start = max(1, int(x.field(t, "start") or 1)); end = min(n, int(x.field(t, "end") or start))
        if end < start:
            x.issues.append({"code": "gantt_range", "slot": spec.get("bind"), "message": f"任务「{x.field(t,'name')}」的 end < start"})
            end = start
        x.emit(f"{spec['id']}-{i}.name", "text", grid.box(area["left"], y + row_h/2 - 0.2, label_w - 0.15, 0.4),
               style_ref="gantt.task", data=str(x.field(t, "name") or ""), z=1)
        bx = bar_area["left"] + (start - 1) * col_w; bw = (end - start + 1) * col_w - 0.06
        x.emit(f"{spec['id']}-{i}.bar", "shape", grid.box(bx + 0.03, y + row_h/2 - 0.14, bw, 0.28),
               style_ref="gantt.bar", z=2)
        prog = float(x.field(t, "progress") or 0)
        if prog > 0:
            x.emit(f"{spec['id']}-{i}.progress", "rect", grid.box(bx + 0.03, y + row_h/2 - 0.14, bw * min(prog, 100)/100, 0.28),
                   style_ref="gantt.bar.progress", z=3)
~~~

（注：gantt 的绑定更建议为单对象 `slots.gantt: {periods, tasks, takeaway}`，由宏在对象内部取字段，避免在 _Expander.values 顶层「平铺」字段；上面为节省篇幅用平铺示意。schema 里用 object 嵌套更符合 budget/check_slots 的 fields 校验。）

### 5.4 结论

- **引擎不用动**：新宏只产出 text/shape/rect/photo_panel/code_block/native_chart；引擎 build_spec 对 shape 支持任意 MSO 形状名与 #hex 填充，内联 font_size/color 可用，最小字号校验已存在（vi_adapter.py:258-263）。引擎里已有 diagrams/funnel.py、pyramid.py、swot.py 等，但不在 atomic 路径，不应依赖。
- **改动集中在** layouts.py（约 300–400 行新宏）、theme.py（约 30–50 行样式）、router.py（词表/别名）、samples.json、tests；估 **3–5 人日**（8–10 个宏 + 10–12 个版式 + 样例 + 门调通 + 单测）。

---

## 6. 新增变体方案

### 6.1 新增行业预设（改 variants.py 的 INDUSTRIES；每个预设会被 16 个基包各派生 1 个包）

| key / name / tag / 明暗 | bg | surface | ink | muted | border | accent | accent_text | on_primary | success | warning | danger |
|---|---|---|---|---|---|---|---|---|---|---|---|
| consulting / 咨询行业 / 咨询 / 浅 | #F7F9FC | #FFFFFF | #12263A | #52677D | #D7E0EA | #A15C12 | #8A5A12 | #FFFFFF | #1E6B3A | #9A5B08 | #B42318 |
| saas / 互联网行业 / 互联网 / 深 | #0D1224 | #161D36 | #FFFFFF | #A3B1D1 | #2B365C | #6D4AFF | #B7A4FF | #FFFFFF | #34D399 | #FBBF24 | #FB7185 |
| realestate / 地产行业 / 地产 / 浅 | #F8F4EE | #FFFFFF | #2A2118 | #6E5F4E | #E3D8C8 | #8C5A2B | #74471F | #FFFFFF | #1E6B3A | #8A5A12 | #B42318 |
| energy / 能源行业 / 能源 / 深 | #0F1F1C | #17302B | #FFFFFF | #A7C4BC | #2A4A43 | #F2C14E | #FFD97D | #1A1608 | #34D399 | #FBBF24 | #FB7185 |
| nonprofit / 公益行业 / 公益 / 浅 | #FFF8F1 | #FFFFFF | #2B1D14 | #6F5B4D | #E9D8C8 | #C2410C | #9A3412 | #FFFFFF | #1E6B3A | #9A5B08 | #B42318 |

（已按对比度门口径核算：consulting 5.18/5.91、saas on_primary/accent 5.15 + accent_text/surface 7.73、realestate 5.81/7.88、energy 10.77/10.36、nonprofit 5.18/7.31；其余配对均 ≥4.5。实际仍以构建时 ensure_contrast 自动校正为准。）

**数量影响公式**：总包数 = 基包数 B × (1 + 2 + I)，I = len(INDUSTRIES)（当前 7）；当前 16×10=160。加 3 个行业（I=10）：16×13=208；同时加 6 个新基包（B=22）与 3 个行业：22×13=286。**建议先加 consulting / saas / realestate 三个**（覆盖咨询、互联网、地产三个高频缺口），energy/nonprofit 视需求再上。每个新行业预设会给每个基包多 1 个「暗/浅可能翻转」的外观；注意 consulting/realestate/nonprofit 为浅色，saas/energy 为深色。

### 6.2 新增颜色变体（改 COLOR_VARIANTS + derive_color_variant 分支）

- 候选 `calm`（-calm，柔和版）：`accent = ensure_accent_foreground(mix(base["accent"], base["muted"], 0.35))`（与行业预设同法），再按现有逻辑校正 accent_text 与 success/warning/danger；`on_primary` 重新挑白/深。16 个基包 ×1 = +16 包。适合政务/学术/年报等需要低饱和的场合。
- 不建议再加 `-mono`（accent=ink 会让强调面板与正文对比关系失真，需要改版式语义）。
- 修改后 `tests/python/test_ppts_vi.py`：`len(vs)==9` 改 10；`COLOR_VARIANTS` 长度、总公式同步。

### 6.3 新增风格变体（新 kind="style"，需要小改 variants.py）

在 variants.py 增 `STYLE_VARIANTS` 与 `derive_style_variant(base, key)`：deep copy base token 后只改 `typography/type_scale/decoration`（layout_variant/framework/layouts 不变），并设 `variantKind="style"`；构建仍走 light 门（contrast/theme/ids/framework/leak 覆盖）。候选：
- `serif`（-serif，书卷版）：`typography = {heading:"Songti SC", body:"PingFang SC", cjk_fallback:"PingFang SC"}`；Windows 缺 Songti SC 会回退（跨平台风险，建议只对浅色/学术类或统一用 "Noto Serif CJK SC" 等可分发字体，注意授权）。
- `compact`（-compact，紧凑版）：type_scale title 24 / subtitle 16 / heading 15 / body 13 / caption 11（micro 保持 11，勿低于 min_font_size 11）。
- `bold`（-bold，大字版）：display 52 / title 32 / subtitle 20。
注意：风格变体改了 base.pptx 的字体/装饰与 atom_styles，版式缩略图仍回退基包 → 预览会与真实观感有差距；若要精准预览，变体需渲染全部 25 张缩略图（144×25 级别成本），或只对 style 变体渲染（每包 25 张，3 个风格×16=48 套 = 1200 张，较重）。建议先只做 serif 一种，验证面板与复制链路（userpack.copy_builtin_pack 对 variant 取 donor 基包，variantKind 无需改拷贝逻辑；宿主注释与 meta 类型补 "style"）。

### 6.4 不加基包也能补的场景（低成本优先）

- 给现有 token 的 narratives 增条目并重跑（仅 meta/index 变化，可 --no-thumbs 保留旧图）：teaching 增 `corporate-onboarding`（企业内训）；product-launch 增 `keynote`（年度大会/发布会）；weekly-report 增 `annual-self-review`、`promotion-defense`（先于新基包验证需求）；academic 增 `research-overview`（16:9 研究速览，替代竖版海报）。
- 给现有基包加 1–2 个特色版式（如 weekly-report 加 `wrk-competency-matrix`，teaching 加 `teach-course-map`），避免整包新建。
- 变体缩略图一致性：可接受现状并在 UI 标注「版式预览沿用基包配色」；或在宿主侧对变体预览图做 CSS 染色（不推荐，失真）。

---

## 7. 「新增一个基包」精确操作步骤清单

> 以新增 builtin-consulting 为例；所有 id/文件名只用 `[a-z0-9-]`（pack id、layout id、thumb 文件名都受正则约束：routes.ts:317、builtin-templates.ts:661、pack.py:45；**禁止下划线/大写/中文**）。

**Step 0 · 命名与前置检查**
- 基包 id：`builtin-consulting`；token 文件名：`consulting.tokens.json`（文件名不必带 builtin- 前缀）；变体 id 自动为 `builtin-consulting-light`（基包浅色时是 -dark）/ `-vivid` / `-finance` 等。检查没有重名目录：`skills/ppts-pptx/assets/builtin/builtin-consulting*`。
- 确认本机/构建机的缩略图能力：`Get-Command soffice,pdftoppm`（Windows 建议先在 build 脚本补 `C:\Program Files\LibreOffice\program\soffice.exe` 候选路径，再装 LO）。

**Step 1 · 写 token** `skills/ppts-pptx/assets/themes/consulting.tokens.json`
- 按 §4.2 骨架（也可从 exec-review.tokens.json 复制改）；必填：id/name/description/scenario/tags/accent/dark_mode/palette/semantic_roles/typography/type_scale/decoration/layout_variant/framework/visual_grammar/locks/narratives。
- 自检对比度（门要求未取整 ≥4.5）：ink/bg、muted/bg、on_primary/accent、accent-text/surface、success/warning/danger vs bg。可在 Python 里直接 `theme.contrast_ratio` 核对。
- framework 三页槽位一定齐全（kicker/title/subtitle/meta、number/title、title/subtitle）；box 与 paint_base 默认坐标一致（除非同时改 basepainter）。
- tags 先按 §0 建议写成 `["商务","咨询","解决方案"]`（等筛选字段改造后改用显式 industries/styles）。

**Step 2 · 写包内特色版式** `skills/ppts-pptx/assets/builtin/builtin-consulting/layouts/*.json`
- 先建目录（build 只 mkdir 不删除已有文件）。每个版式：schema pptslayout/1.0、id、family、variant_id（=id）、title、goals、density、header:true、slots、atoms、fixed_base:"chrome"；建议 valign 按版面。
- 几何从 y≈2.2/2.3 起（页眉到 1.84–1.9）；右缘安全到 12.53；文字估算遵循 0.2/0.1 inset、1.25 行距；优先复用 11 个现有宏，少写新宏。
- 若要新宏/新样式：按 §5.3 先改 `ppts_vi/layouts.py`（MACROS）与 `theme.py`（atom_styles），并加单测。

**Step 3 · 写样例**（决定 ceiling/floor 与缩略图能否生成）
- 包内 `builtin-consulting/samples.json`：`{"framework":{"cover":…,"section":…,"closing":…},"layouts":{"cns-issue-tree":{…},…}}`（可只写 layouts，framework 用全局 samples.json 的默认，除非需要品牌化封面文案）。每个特色版式必须有上限样例（贴近但不超 max_chars/min-max）；否则 ceiling 直接 `missing_required` FAIL。
- 若新增了核心版式：还要把样例加入全局 `assets/layouts/samples.json`（否则任何包构建该版式都会 FAIL）。变体无需样例（读基包 samples.json）。

**Step 4 · 构建（本机极限 = 无缩略图）**
~~~powershell
$py = "$env:USERPROFILE\.dsh\venvs\dsh-super-ppts\Scripts\python.exe"
& $py scripts/build-builtin-templates.py --only builtin-consulting --no-thumbs
~~~
- 输出：`assets/builtin/builtin-consulting/{base.pptx,context.json,meta.json,gate-report.json,samples.json 保留}+ assets/sample-photo.png` 与更新后的 `index.json`；控制台打印 `[builtin] builtin-consulting: PASS | coverage=ok contrast=ok theme=ok ids=ok ceiling=ok floor=ok framework=ok leak=ok`。
- 看 `gate-report.json`：8 门 ok 必须全 true；失败时按 `failures[].gate/layout/error` 改版式几何或样例（ceiling 看 StructuralQA 的 fatal/warnings；floor 看是否 PASS/PASS_WITH_WARNINGS）。
- 说明：`--only` 匹配 token.id；不要漏 `--no-thumbs`（没有 soffice 时否则 gate-report.thumbs.ok=false 且退出码仍 0，见 §2.5）。

**Step 5 · 缩略图（在有 soffice+pdftoppm 的机器，或先装 LibreOffice）**
- 在 Mac/CI 或装好 LO 后（mac 用插件 venv 的 python3）：
~~~bash
python3 scripts/build-builtin-templates.py --only builtin-consulting --variants
~~~
  该命令先重建基包（8 门 + 25 张缩略图），再构建 9 个变体（light 门 + 封面 1 张）；或分开：`--only builtin-consulting` 后 `--only builtin-consulting --variants-only`。
- 验收：base 的 gate-report.thumbs = `{"ok":true,"count":25}`；每个变体 thumbs.ok=true、count=1；`thumbs/` 有 framework-cover/section/closing + 22 个 layout jpg。
- 若只做变体不重建基包：`--variants-only --only builtin-consulting`（基包 layouts 必须已存在）。

**Step 6 · 宿主元数据**
- `src/builtin-templates.ts` 的 `BUILTIN_TEMPLATES` 数组（384-577）追加一条：`{id:"builtin-consulting", source:"builtin", name:"咨询解决方案", description, scenario:"咨询方案 / 解决方案报告", tags:["商务","咨询","解决方案"], ratio:"16:9", accent:"#A15C12", samplePages:25, thumbSvg:<手绘 320×180 SVG>}`。不加也会由 index 合成（带通用兜底 SVG），但手绘 SVG 缺失会降低真图 404 时的兜底质感；变体的 thumbSvg 继承基包，因此基包必须入数组。
- 无需改 packOf / routes（它们按 index 与目录自动发现）；若新增 variantKind="style"，更新 BuiltinPack 注释与类型（builtin-templates.ts:91-93）。

**Step 7 · 可选旧样例 deck（不必须）**
- 把 builtin-consulting 加进 `scripts/build-builtin-decks.py` 的 DESIGNS/CONFIGS 并运行 `python scripts/build-builtin-decks.py --only builtin-consulting --render`，产出 `assets/builtin-decks/<id>.pptx` 与 `assets/builtin-thumbs/<id>[-1..4].jpg`。仅用于旧样例路由/兜底；新包走 pack.thumb 与 pack 内 thumbs 即可。脚本 FONT 写死 PingFang SC，Windows 上需注意。

**Step 8 · 同步测试与文档（必须）**
- `tests/builtin-pack-host.test.mjs`：`list.length` 160→（160 + 10×新增基包数 + 行业数×基包数）；`thumbs` 计数同步；`allBase.length` 16→16+新增；每包 `layouts.length===22` 的通用断言改为按包期望（新包 19+特色页数，例如 consulting 23）或 `>=19`，exec-review 的 22 断言保留。
- `tests/python/test_ppts_vi.py`：`len(vs)==9`、`COLOR_VARIANTS/INDUSTRIES` 数量与 `16×…` 公式；若加行业/颜色变体同步改。
- README.md（229-235、263 行附近「160 套外观」「16 个方向」）与 SKILL.md（249、298 行附近：160 套、变体清单、构建命令/flag）。
- 若改了 client.js 筛选逻辑：`npm run build:client` 重生成 `lib/client.js` 后跑面板测试（本次只读审计未跑）。

**Step 9 · 最终验证（有构建环境时）**
- `gate-report.json` 8 门 ok + thumbs.ok；`index.json` 出现新基包与 9 个变体（variantOf/variantKind 正确）；`node --test tests/builtin-pack-host.test.mjs` 与 `python tests/python/test_ppts_vi.py`（unittest 入口）通过；面板：新包卡片有缩略图、预览 25 页可翻、四维筛选能命中、复制为自定义可用。
- 无缩略图的降级验证：`builtinTemplatesFromIndex` 能合成新包（需 index 含它），卡片落 thumbSvg；预览版式会 404（client onError 隐藏），属预期缺口，不应发布为正式包。

**常见失败与处置**
- ceiling FAIL（某特色版式）：样例超 max_chars/项数，或宏盒子高度不足 → 精炼样例/改 box/减少条目；不要缩字号。
- floor FAIL：下限样例触发 kpi_card 重叠（高 <1.6in）或 panel_list 矮于 2.7in、statement 盒高不足 → 调整原子盒子。
- framework FAIL 或 leak：framework 槽位不全、paint_base 的文本未被认领、样例文字残留；按 qa 报告修 token.framework 或 samples.framework（不要动 paint_base 的坐标除非同步 slot box）。
- ids FAIL：content_slots 的 shape_index 对不上（改过 paint_base 绘制顺序或 top_bar 开关）→ 检查 basepainter 与 chrome_objects 判据。
- 变体未生成：忘记 --variants / 没先建基包 layouts / --only 写成了文件名而不是 id。
- 本机无 soffice 却自以为成功：gate-report.thumbs.ok=false 但退出码 0 —— 以 gate-report 为准，不以退出码为准。

---

## 8. 建议排期、工作量与风险

| 阶段 | 内容 | 工作量 | 验收 |
|---|---|---|---|
| **P0 止血（0.5–1d）** | ① 缩略图/门禁 fail-closed：thumbs 缺工具时分工具报错并计入 `ok`（除非 --no-thumbs）、write_index 跳过 gate-report.ok!=true 的包；② 两个脚本补 Windows soffice 候选路径；③ docstring/SKILL 补 --variants/--variants-only 与「先 base 后 variants」；④ token/meta 增 industries/styles/colorBucket/tone 字段 + client 优先读字段（保留旧推导回落） | 0.5–1d | 在本机 + LO 机器各跑一次构建演练；gate-report 与退出码一致；筛选计数正确 |
| **P1 版式与第一梯队基包（4–6d）** | ① 新宏/版式：funnel/pyramid/gantt/persona/quote_wall/pricing_tiers/gallery + 布局级 table-pricing/kpi-hero-1/compare-before-after/matrix-swot/code-snippet；样例 + 单测；② 新基包 consulting（P0）、annual-report、career-review（各配 3–4 特色页）；③ 构建机出缩略图（Mac/CI 或装 LO） | 版式 3–5d + 每基包 1.5–3.5d | 新基包 8 门 + 缩略图全绿；新增版式 ceiling/floor PASS；html host/python 测试通过 |
| **P2 第二梯队与变体（4–6d）** | sales-proposal、portfolio、brand-book（需 swatch/type-specimen/issue_tree 宏与图像素材通道）；新增 3 行业预设（consulting/saas/realestate）→ 若 22 基包则 286 包；calm 色变体；评估 serif 风格变体；core-thumb 共享回退；测试计数改公式化 | 4–6d | 面板可筛到新行业/风格；缩略图成本可接受；文档同步 |
| **P2 后（可选）** | 研究海报（等引擎竖版/4:3）；HTML 线承接海报；teaching/weekly-report 叙事扩充；变体版式缩略图策略 | — | 依使用数据决定 |

**风险与护栏**
- **引擎 beta**：pptx-designer 1.0.0b11 的 VI API 可能漂移；新宏只用稳定原子（text/shape/rect/photo_panel/native_chart/code_block），不碰新 API；保持 engine.py 兼容层与契约测试。
- **16:9 硬编码**：grid/engine 均固定 13.333×7.5；海报/A0/竖版、4:3 本季不做。
- **跨平台字体**：平台字体构建期解析；发布件固定 Mac/CI 生成；新 token 若用 Songti SC 需接受 Windows 回退或换可分发字体（注意授权）。
- **缩略图成本**：160 包已在 15.4 MB；每新增基包 +10 包 ≈ +0.9 MB（估算：base.pptx + 9 个变体 base.pptx + 缩略图），核心版式扩容需一次性重渲新图（建议共享 core-thumbs 回退）。
- **无图/无素材**：portfolio/brand-book 依赖用户提供图片（gallery/logo），缺图时版式应 `requires` 明确拒绝（像 image-right 一样），不要落空框。
- **筛选字段改造兼容性**：老 index/meta 无新字段时客户端必须回落旧推导；index.json 版本仍为 ppts-builtin/2.0（新增字段可选，不破 schema）。

---

## 9. 引用来源

### 9.1 仓库内证据（本地路径；行号以本次读取为准）

- 构建脚本：`scripts/build-builtin-templates.py`（2-27 用法/输出、52 REQUIRED_FAMILIES、62-145 build_pack、69-74 base.pptx、76-94 context、96-116 meta、118-140 样例合并、141-144 门与缩略图、175-195 floor、203-307 八门、215-222 contrast、225 theme、227-247 ids、249-284 ceiling/floor、286-303 framework/leak、305 ok、347-379 render_thumbs（365-368 soffice/pdftoppm 判定）、382-404 render_cover_thumb、409-415 write_index、418-457 main（421 --no-thumbs、422-423 --variants、427-432 --only、442-454 变体循环、455 write_index、457 退出码））。
- 旧样例链：`scripts/build-builtin-decks.py`（1-15 用法、30 FONT PingFang SC、225-290 CONFIGS、582-599 DESIGNS、619-660 render_thumbs、663-693 main）。
- 变体：`skills/ppts-pptx/ppts_vi/variants.py`（20-23 COLOR_VARIANTS、25-40 INDUSTRIES、62-80 rotate_hue/ensure_contrast、92-113 ensure_accent_foreground、137-172 _tokens_from_roles、177-229 derive_color_variant、232-246 derive_industry_variant、249-253 all_variants）。
- 版式展开：`skills/ppts-pptx/ppts_vi/layouts.py`（24 PRIMITIVE_KINDS、55-82 validate_layout、126-171 emit/_check_fit、249-509 宏实现、497-509 MACROS、512-530 header/effective_slots、533-578 expand/atomic_plan）。
- 路由：`skills/ppts-pptx/ppts_vi/router.py`（16-32 FAMILY_GOALS、34-41 别名、64-71 family_for、80-84 pick_variant、87-124 route）。
- 主题：`skills/ppts-pptx/ppts_vi/theme.py`（14 TYPE_SCALE、19-54 tokens_to_context、57-151 atom_styles、154-179 platform 字体/resolve_typography、196-199 contrast_ratio、202-256 theme_xml）。
- 包：`skills/ppts-pptx/ppts_vi/pack.py`（33-50 TemplatePack 读取基包 layouts、63-93 框架槽位/几何、120-154 sample_texts、169-178 discover）；`builder.py`（41-74 probe_page、109-152 build_deck、133-134 strict、140-144 平台字体覆盖）；`basepainter.py`（178-181 _fonts、184-237 paint_base、248-287 framework_slots、290-297 framework_pages、300-335 chrome）；`budget.py`（17 行距、74-115 check_slots）；`grid.py`（4-11 固定画布）；`engine.py`（19 MIN_ENGINE_VERSION、54-67 版本门、116-129 compile）。
- 主题 token：`skills/ppts-pptx/assets/themes/exec-review.tokens.json`（1-69）、`academic.tokens.json`（1-388）、其余 14 个；字段与取值见 §2.2。
- 版式与样例：`skills/ppts-pptx/assets/layouts/core/*.json`（19 个）、`assets/layouts/samples.json`（1-54）、`assets/builtin/*/layouts/*.json`（48 个）、每基包 `samples.json`（如 exec-review 1-118）。
- 包产物：`assets/builtin/builtin-exec-review/{meta.json, context.json, gate-report.json}`、`builtin-exec-review-light/{context.json, meta.json}`、`assets/builtin/index.json`、`assets/builtin/*/meta.json`（160 个）。
- 宿主：`src/builtin-templates.ts`（23-94 类型、384-577 硬编码 16、584-812 加载/投影/合并/兜底）；`src/routes.ts`（316-336 resolveBuiltinThumbPath、356 templates.list、803-839 缩略图路由）；`src/client/client.js`（4932-4933 风格词表、4940-4946 isStyleTag、4949-4972 色相桶、4979-5009 筛选/选项、5012-5027 版式页序列、5063-5104 预览、5133-5145 卡片回退、5345-5359 与 5400 预览入口）；`src/tools.ts`（324-399 builtinTemplates 返回）；`src/job-qc.ts`（251-345 vi_build 接线）；`src/userpacks.ts` 与 `skills/ppts-pptx/ppts_vi/userpack.py`（741-808 copy_builtin_pack）。
- 测试：`tests/builtin-pack-host.test.mjs`（283-347 变体/22 版式/160 包断言）；`tests/python/test_ppts_vi.py`（180-213 变体与对比度）；`tests/client-browser.test.mjs`（428-435、597-607）。
- 文档：`docs/benchmarks/2026-12-26-template-2.0-p0.md`（1-65）、`p2.md`（1-52）、`docs/research/2026-12-26-template-system-research.md`（12-16、43-54、71-75、147-210、288-314）、`docs/benchmarks/2026-10-04-competitive-landscape.md`（1-6、61-66）、`docs/benchmarks/regression-briefs.md`（25-41）、`README.md`（229-235、263）、`skills/ppts-pptx/SKILL.md`（241-299）。
- 引擎边界（venv site-packages，只读）：`pptx_designer/core/build_spec.py`（17-101 原子渲染；fill/color/shape_type/code_block）、`enterprise/vi_adapter.py`（90-174 compile_atomic；258-263 仅校验最小字号）、`tools/shapes.py`（25-30 _resolve_color 支持 #hex；211-216 getattr(MSO_SHAPE)）、`tools/text.py`（38-62）。

### 9.2 外部来源 URL（方法/工具口径参考）

- 插件仓库（package.json 声明）：https://github.com/kkutysllb/dsh-super-ppts
- pptx-designer（PyPI 引擎，版本门 ≥1.0.0b11）：https://pypi.org/project/pptx-designer/
- LibreOffice（soffice headless 转 PDF 所需）：https://www.libreoffice.org/download/download-libreoffice/
- Poppler（pdftoppm 出 JPEG）：https://poppler.freedesktop.org/
- PowerPoint Open XML 主题色/字体方案（clrScheme/fontScheme 写穿依据）：https://learn.microsoft.com/en-us/dotnet/api/documentformat.openxml.drawing.theme （以及 ECMA-376 DrawingML theme 规范）
- W3C Design Tokens Community Group（三层 token 口径参考，见调研文档 §3.4）：https://www.w3.org/community/design-tokens/
- Anthropic skills / PPTX skill（质量门与版式校验方法对照）：https://github.com/anthropics/skills
- Presenton（outline→template→layout→element 四层与 Copy to custom 对照）：https://github.com/presenton/presenton

---

> 说明：本报告未完成/待补项——无。所有章节均基于本次只读审计证据；§5 的宏实现为草案伪代码，§4 的色板与 §6 的新行业预设已按质量门口径手算对比度，但落地仍需以实际构建的 gate-report 为准。构建/测试/缩略图渲染按任务约束未执行。

