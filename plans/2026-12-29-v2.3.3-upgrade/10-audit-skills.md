# 10 · 内置技能文档现状与缺口审计（v2.3.3 升级前置）

> 审计：`audit-skills`（共享任务 task-4）｜日期：2026-12-29｜仓库：D:\Projects\dsh-super-ppts｜版本：`package.json:3` = 2.3.3
> 范围：只读审查 + 仅写本文件；未改其它文件、未运行构建/测试/安装、未做 git 操作。
> 证据口径：结论均落到仓库文件行号（2026-12-29 工作树现状）。外部库 `pptx-designer` 的 API 签名未在本地安装验证，只核对技能文档与仓库内脚本/源码；HTML 资产未在浏览器实跑。

## 0. 关键结论（先读这段）

1. **脚本全部真实存在，没有「幽灵脚本」**：`skills/ppts-pptx/scripts/` 12 个脚本、`compiler/build_pptx.py`、仓库根 `scripts/build-builtin-templates.py`、`ppts_vi/` 12 个模块均存在。不一致集中在**参数语义/默认值/路径/遗漏参数**（见 §3.1）。
2. **参考文档总量 407 行、偏「原则」轻「可执行」**：`domain-paradigms.md` 34 行/6 行业、`design-principles.md` 79 行（任务书写的 21 行/60 行为旧数据）。**没有**叙事/大纲、演讲备注/讲稿、PPTX 语境 CJK 落地、配色主题、无障碍、返工案例的专题参考文件。
3. **最严重不一致在能力通告**：`src/index.ts:50` 仍写「模板任务在生成前必须先用 ppts_contract」，与模板 2.0 冲突——内置模板包 / 自定义用户包不走 contract（`src/jobs.ts:707-719`、`src/tools.ts:361,430-433`、`skills/ppts-pptx/SKILL.md:241-290`）；通告还**未点名 `ppts_render`**，并混用 `levelRules`（契约实际字段为 `levels[]`，`src/contracts.ts:46`）。
4. **8 个 HTML 形态 SKILL 无过时 QiLin/旧宿主表述**（全 `skills/` 扫描，仅 `skills/ppts-pptx/SKILL.md:253` 残留 `<DSH_HOME|QILIN_HOME>`）；但质量不一致：只有 `arch-diagram`（自查清单）、`phone-ui`（交付标准）、`video-shots`（交付标准）有交付前 checklist；`slide-deck/flowchart/protocol-viz/card-theater` 无清单；4 份 `prompts.md` 为上游遗留，含与共享红线冲突的「斜体强调」，且流程图引用了不存在的 `RNN-2.html`。
5. **红线与形态实况冲突**：`skills/ppts-html/SKILL.md:72` 只允许 Google Fonts CDN，但 `scholar-notes` 模板实际加载 unpkg（Lucide）与 jsdelivr（Remix Icon）CSS（`assets/template.html:7-8`、`assets/template-journal.html:7-8`）。
6. **价值最高的纯文档升级**（按序）：叙事/大纲框架 → 行业范式扩到 14+ → 图表选型与数据叙事 → CJK 排版落地 → 演讲备注与讲稿 → 配色与主题 → 无障碍/投影可读性 → 常见返工案例库。
7. **低风险高收益的卫生项**：新增 `scripts` 参数速查参考 + 一个文档 lint 脚本（自动比对 SKILL 提到的脚本/`--flag` 与 argparse 真源），一次性消灭 §3.1 类漂移。

## 1. 审计范围与方法

- 必读全量已读：`skills/ppts-pptx/SKILL.md`（311 行）+ 4 份 references（166/79/34/128）；`skills/ppts-html/SKILL.md`（76）；8 个 `forms/*/SKILL.md`；4 份 `forms/*/references/prompts.md`；`phone-ui` 4 份、`scholar-notes` 4 份、`video-shots` 3 份参考；`ppts-rebuild/SKILL.md`（82）；`shared/design-tokens.md`（70）；`README.md`（355）；`src/index.ts`（145，通告在 :50）、`src/tools.ts`（1003）、`src/contracts.ts`（402）、`src/qc.ts`、`src/jobs.ts`（工单文案段）、`src/routes.ts`（路由段）；`docs/` 下 specs/benchmarks/distribution 相关文件。
- 脚本/参数核对方法：对 `scripts/*.py`、`compiler/build_pptx.py`、根 `scripts/build-builtin-templates.py`、HTML `shot.js`/`export_html.js` 提取 argparse/`process.argv` 定义，与 SKILL/references/README 的逐条引用比对；对照 `ppts_vi/` 文件与 `__init__.py` 导出。
- 未验证项：① `pptx_designer` 公共 API（`generate_ppt`、`svg_chart`、`ThemeComposer` 等）签名以安装包为准；② HTML 8 形态资产的实际渲染（未跑浏览器）；③ 未运行任何脚本、测试、构建或安装。

## 2. 文件级覆盖矩阵（文件 → 主题 → 深度 1–5）

**深度标尺**：1=仅提及/口号；2=要点清单、无示例或参数；3=可照做的规则清单；4=含决策表/示例/反例/机检映射；5=端到端可执行且带验证脚本或案例库。

### 2.1 PPTX 线、重建线、共享 token

| 文件 | 行数 | 覆盖主题 | 深度 | 简评 |
|---|---:|---|---:|---|
| `skills/ppts-pptx/SKILL.md` | 311 | 七步工作流、三模式、模板 2.0/VI 契约、混合交付 Phase0/1、脚本入口、交付纪律 | 4 | 主线完整；但叙事/图表/CJK/备注都只落一句话或外链；与模板 2.0 之外的上传模板路径并存，读起来有两套半工作流 |
| `references/content-and-api.md` | 166 | content schema、公共导入、ThemeComposer 两时刻、Build Mode 模块、图表决策树、图片策略、编译桥 | 3 | 图表只到「三条优先级 + 8 条防坑」，无选型矩阵/数据叙事；API 只列 import 名、无签名与可运行示例 |
| `references/design-principles.md` | 79 | 设计师心态、内容规则、视觉反模式、提案规则、量化护栏、动效与无障碍、重设计协议 | 3 | 原则正确但可判定参数少（仅字号/形状数/层级数）；无障碍仅一段，无 WCAG/alt text/阅读顺序 |
| `references/domain-paradigms.md` | 34 | 6 个行业各 1 段（商业与产品/科研/学术答辩/工程/医疗/政务） | 2 | 太薄：无「行业→模板包 id/版式/图表/配色/反模式/验收」结构，远低于 12+ 行业目标 |
| `references/review-and-delivery.md` | 128 | 三层验收、issue 记录格式、渲染降级协议、VI Build、交付包 | 4 | 质量门与降级协议扎实；缺备注校验方法、无障碍具体项、返工案例库、回归评测集入口 |
| `skills/ppts-rebuild/SKILL.md` | 82 | 元素盘点表、Build Mode 重建、并排对账、三轮封顶、红线 | 3 | 流程清晰；无参考件（坐标反推/字体匹配/chart 读数/多页合并/失败案例） |
| `skills/shared/design-tokens.md` | 70 | 字体栈、CJK 排版 8 条、字级、色彩、动效、图标图形、舞台 | 3 | CJK 规则是双线红线，但 PPTX 侧多写「由文案层保证/靠逐页复核」，没有 OOXML 落地 |

### 2.2 HTML 主线与 8 个形态 SKILL

| 形态（`forms/*/SKILL.md`） | 行数 | 参数/输入表 | 主题/模板表 | 工作流骨架 | 质检清单 | 配套参考件 | 深度 | 主要缺口 |
|---|---:|---|---|---|---|---|---:|---|
| `ppts-html`（入口） | 76 | 有（共享四步：主题/受众/页数/风格/语言） | 形态路由表 | 四步 | 红线 5 条 | `shared/design-tokens.md` | 3.5 | 无统一交付 checklist；只有通用验收句；红线与 scholar-notes 外链冲突 |
| `arch-diagram` | 117 | 图类型 5 行表 | 无（Design System 类名表） | **无 Step 1–4**（Setup/类型/DS/硬性布局/动画/清单/导出/验收/参考） | ✅ 自查清单 5 条（可执行） | `examples/` 7 个、`schemas/` 6 个、renderers 5 套 + test | 4 | 缺输入 JSON 最小示例摘要（藏在 examples）；缺「何时不用本形态」更多案例；npm install 与 ajv 说明清楚 |
| `card-theater` | 78 | 卡片 YAML schema、5 模板表 | 有（5 模板） | Step1–4 | ❌ 仅验收句 | `prompts.md`（107） | 3 | 无交付 checklist；prompts.md 是上游用户 prompt 风格，未对齐红线；缺键盘/滚轮/触控可访问性说明 |
| `flowchart` | 71 | 类型表 7 行 | 有（类型表） | Step1–4 | ❌ 仅验收句 | `prompts.md`（148） | 2.5 | 无清单；无动画时长/元素预算参数；prompts.md 硬编码「1000 行以上」且引用不存在的 `RNN-2.html` |
| `phone-ui` | 100 | 分镜表列定义、镜头数/秒数约束 | 无模板表（统一 HyperOS 语言） | 第 0–3 步 | ✅ 交付标准 10 条 checkbox | 4 份 refs（49/58/52/63） | 4.5 | SKILL+refs 质量最高；缺「输入参数表」单表汇总（散在工作流）；参考件已足够 |
| `protocol-viz` | 68 | 协议表 9 行 | 有（协议子集） | Step1–4 | ❌ 仅验收句 | `prompts.md`（90） | 2.5 | 无清单；安全免责声明写得清楚；缺字段 hover/ARIA 说明 |
| `scholar-notes` | 77 | 两风格对照表 | 有（Style A/B） | Step1–4 | ⚠️ 外置 `checklist.md`（73 行，P0/P1/P2 很完整） | `layouts.md` 310、`layouts-journal.md` 292、`components.md` 113、`checklist.md` 73 | 3.5 | SKILL 本身薄、强依赖大 refs；P0 约束（禁 emoji、纸高≤封面）清楚；红线外链冲突（Lucide/Remix CDN） |
| `slide-deck` | 64 | 主题表 5 行（=参数默认） | 有（5 主题） | Step1–4 | ❌ 仅验收句 | `prompts.md`（107） | 2.5 | 无交付 checklist；无页数/字号下限量化；prompts.md 含斜体强调与「1000 行以上」旧口径 |
| `video-shots` | 87 | 风格分配表列定义、角色复制命令 | 风格卡外置 40+ | 第 0–3 步 | ✅ 交付标准 6 条 checkbox | 3 份 refs（101/41/63） | 4.5 | 已是成片级；缺「输入参数表」汇总；style-cards 有一辑样板目录名不存在于 assets（见 §3.2） |

### 2.3 HTML 参考件与 prompts.md

| 文件 | 行数 | 主题 | 深度 | 备注 |
|---|---:|---|---:|---|
| `forms/card-theater/references/prompts.md` | 107 | 用户 prompt 模板（基础/模板/规划/动画/模式切换/主题） | 2 | 段落全，但与「agent 执行技能」脱节；无参数表/质检 |
| `forms/flowchart/references/prompts.md` | 148 | prompt 模板（攻击链/对比/动画细化/流动/交互/加载） | 2 | 含斜体/下划线强调旧例、RNN-2.html 失效引用、「1000 行以上」硬口径 |
| `forms/protocol-viz/references/prompts.md` | 90 | prompt 模板（结构/握手/路由/安全/动画优化） | 2 | 安全免责声明与 SKILL 一致 |
| `forms/slide-deck/references/prompts.md` | 107 | prompt 模板（风格/翻页机制/UI 重构） | 2 | 斜体强调、颜文字、95% 相似度等旧上游口径 |
| `forms/phone-ui/references/*.md` | 49/58/52/63 | 播放器/手机舞台/背景大字幕/系统 UI 模式 | 4 | 有参数表、代码片段、实测规则、8 镜头对照，质量高 |
| `forms/scholar-notes/references/*.md` | 73/113/310/292 | checklist/组件/两套布局库 | 4 | 布局库接近逐段代码模板，组件表可直接照做 |
| `forms/video-shots/references/*.md` | 101/41/63 | 角色反应/播放器机制/风格卡 | 4 | 参数与实测模板扎实；style-cards 的 `examples/...` 样板目录不在 assets 内（需说明是外部样板编号） |
| `forms/arch-diagram/renderers/*/README.md`、`schemas/README.md` | — | renderer 参数、schema 说明 | 3.5 | 只扫了存在性与标题；未逐行读 |

### 2.4 通告 / 工具 / README / docs

| 文件 | 行数 | 覆盖主题 | 深度 | 简评 |
|---|---:|---|---:|---|
| `src/index.ts:50` `SUPER_PPTS_GUIDANCE` | 1 段 | 三交付线、8 形态、模板/契约、ppts_job/ppts_task 用法 | 3 | 覆盖了 6 工具中的 5 个；模板契约描述对模板包场景已过时；未点名 ppts_render（详见 §3.1） |
| `src/tools.ts` | 1003 | 6 工具定义与参数/返回 schema | 4 | 工具描述即 agent 侧第二套「技能」；与 SKILL 有 4 处口径漂移（§3.1） |
| `src/contracts.ts` | 402 | 模板契约状态机与字段 | 4 | 状态 `pending/parsed/missing/ambiguous/stale/free`；契约真字段 `levels[]` |
| `README.md` | 355 | 安装、三条线、工具表、模板 2.0/User Packs、环境要求、目录 | 3.5 | 功能叙述完整但多处落后于 SKILL/代码（路由数、双重门、12 方向、QiLin 章节） |
| `docs/distribution.md` | 46 | 分发渠道与提交文案 | 1.5 | 「四原生工具」与旧任务面板文案已过时 |
| `docs/specs/2026-09-16-presentation-task-panel-design.md` | 639 | 1.4.0 任务面板设计 | 历史 | 目标版本 1.3.1→1.4.0；已被流水线 Job 取代，无归档标记 |
| `docs/specs/2026-09-15-dsh-0.1.16-upgrade-design.md` | 146 | DSH 0.1.16 适配设计 | 历史 | 宿主 0.1.16、插件 1.2.1→1.3.0；无归档标记 |
| `docs/specs/2026-12-26-user-packs-v2.3.1.md` | 109 | 用户模板包接口契约 | 4 | 与现状一致，可作模板包参考的输入 |
| `docs/benchmarks/regression-briefs.md` | 47 | B1–B10 PPTX 回归 brief 集 + 三维评分 | 3 | **有价值但未被任何 SKILL/references 引用** |
| `docs/benchmarks/2026-12-26-template-2.0-p0.md` / `-p2.md` | 65 / — | 模板 2.0 纵切验证与外观规模 | 3 | 160 外观、19 版式/14 family 等事实来源 |
| `docs/research/2026-12-26-template-system-research.md`、`raw/*.md` | — | 模板系统/竞品调研 | 2 | 二手研究，可作行业范式升级素材 |

### 2.5 主题级覆盖总览（任务书点名的 8 个缺失主题 + 2 个隐含主题）

| 主题 | 现有承载 | 评分 | 缺口一句话 |
|---|---|---:|---|
| 叙事/大纲框架 | SKILL.md:78-85（每页 6 要素）、content-and-api.md:24-26（goal 枚举） | 1 | 无任何叙事框架（SCQA/金字塔/答案先行）、无大纲 JSON 结构、无页数与时长预算、无各场景页序模板 |
| 图表选型与数据叙事 | content-and-api.md:110-140（三级决策树 + 8 条防坑） | 2 | 无「数据关系→图型」选型矩阵、无标注/takeaway 写法、无双轴/小倍数/表格规则、无数据来源与口径规范 |
| PPTX 语境的 CJK 排版落地 | shared/design-tokens.md:18-37（HTML 为主）、SKILL.md:117-118（px→pt） | 2 | 无 python-pptx 的 `a:ea` 东亚字体设置、行距/段距、避头尾不可控的替代方案、微软雅黑/苹方回退验证、渲染差异 |
| 演讲备注/讲稿 | SKILL.md:55-56,82-84；review-and-delivery.md:123-124；脚本 `add_speaker_notes.py` | 1.5 | 无参考文件：notes JSON schema、每页备注写法、讲稿 markdown、时长口径、写入后如何验证 |
| 配色与主题 | shared/design-tokens.md:45-51、SKILL.md:93-96、16 个 `assets/themes/*.tokens.json`、`ppts_vi/theme.py` | 2 | 无配色构建方法（主/辅/强调比例、语义色、深色端值）、无 token schema 文档、无主题/变体选用表 |
| 行业范式（12+） | domain-paradigms.md:1-34（6 行业各 1 段） | 1.5 | 需扩到 14–16 行业并统一为「受众/弧线/页序/版式/图表/配色/反模式/模板包/验收」八字段 |
| 无障碍/投影可读性 | design-tokens.md:41-51、design-principles.md:48-65、review-and-delivery.md:40-44 | 2 | 无 WCAG 对照、无 alt text/图表文字替代/阅读顺序/表头、无投影距离-字号表、无色盲安全色板、无动效敏感 |
| 常见返工案例 | review-and-delivery.md:46-62（issue 格式）、docs/benchmarks/regression-briefs.md | 1.5 | 无「症状→根因→修法→预防」案例库；回归集未接入技能 |
| 模板包 2.0 / outline（隐含） | SKILL.md:241-290（50 行内联） | 3 | 无独立参考：outline JSON 全 schema、19 版式/14 family 槽位规则、NEEDS_REVISION fix 表、user_pack CLI、审校字段 |
| 图片/素材合规（隐含） | content-and-api.md:142-158 | 3 | 规则完整；缺「图片来源清单」可复制模板与宿主 material 通道对接示例 |

## 3. 不一致 / 过时清单（带行号）

### 3.1 脚本、参数与模块核对

**清点结果：技能提到的脚本全部存在。** `skills/ppts-pptx/scripts/` = `add_speaker_notes.py`、`add_transitions.py`、`check_template_conformance.py`、`check_typography.py`、`embed_animation.py`、`html_capture.py`、`render_pptx.py`、`template_spec.py`、`template_thumbnails.py`、`user_pack.py`、`validate_pptx.py`、`vi_build.py`（12 个）；另有 `compiler/build_pptx.py`、仓库根 `scripts/build-builtin-templates.py`；`ppts_vi/` = `engine/layouts/budget/router/builder/pack/qc/theme/basepainter/userpack/variants/grid` + `__init__.py`。HTML 线 `forms/video-shots/scripts/shot.js`、`scripts/export_html.js` 存在。**问题在描述与真实 CLI 的偏差：**

| ID | 严重度 | 位置 | 文档说的 | 实际代码 | 影响 / 建议 |
|---|---|---|---|---|---|
| I-01 | 高 | `skills/ppts-pptx/SKILL.md:39-42`；`references/review-and-delivery.md:12-13` | `check_typography.py deck.pptx --spec <模板规范.json>`「由规范推导字号下限」 | `check_typography.py:99-117,203-208`：`--spec` 只取字体白名单与「规范外字号」；**明确不从 levelRules 推导全局最小字号**，`--min-size-pt` 缺省 None 即不检最小字号 | 模板任务若只传 `--spec`，最小字号不会 FAIL（靠 `check_template_conformance.py` 按 role 查）。文案改为「`--spec` 校验字体白名单/规范外字号；全局最小字号需显式 `--min-size-pt`；按 role 字号由上界/一致性脚本查」 |
| I-02 | 高 | `skills/ppts-pptx/SKILL.md:298` | `python3 scripts/build-builtin-templates.py [--only <id>] [--no-thumbs]` | 脚本在**仓库根** `scripts/build-builtin-templates.py`（不在 `skills/ppts-pptx/scripts/`）；实际参数含 `--only/--no-thumbs/--variants/--variants-only`（:420-423）；未写需引擎解释器 | 照 SKILL 新建方向只跑基包，不会派生 9 变体（与 SKILL.md:249 的 160 外观、README:231 不一致）。改为 `<包根>/scripts/build-builtin-templates.py --only <id> --variants`，并注 `<引擎解释器>` |
| I-03 | 中 | `skills/ppts-pptx/SKILL.md:296` | 列 `ppts_vi/` 模块：engine/layouts/budget/router/builder/pack/qc/theme/basepainter/userpack | 另有 `variants.py`（派生 2 颜色+7 行业变体，`variants.py:1-11`）与 `grid.py`（12 栏网格/安全区，`grid.py:1-5`） | 补进模块清单；`__init__.py:12` 导出的 7 个模块也要与文档一致 |
| I-04 | 中 | `skills/ppts-pptx/SKILL.md:230-232` | 默认参数「宽 800 / fps 10 / 时长 6s」 | `html_capture.py:48-56`：`--width` 默认 **1280**、`--height` 720（视口）；`--max-width` 默认 **800**（GIF 输出宽）；`--fps 10`、`--duration 6`、`--colors 128`、`--max-width` 正确 | 文案改为「视口 1280×720、GIF 最大宽 800」；其余一致（3MB 软预算 WARN 在 `html_capture.py:34,188` 已实现） |
| I-05 | 中 | `skills/ppts-pptx/SKILL.md:82-84`；`references/review-and-delivery.md:123-124` | 提 `add_speaker_notes.py`，无任何 CLI/JSON 说明 | `add_speaker_notes.py:8-16,74-79`：`--notes notes.json`（键=1 起页码字符串→备注文本）或可重复 `--note 页码 文本`；`--in-place`（默认输出 `<deck>.notes.pptx`）；`--no-validate` | 缺参数速查导致 agent 现猜；且「写入 notes 页后照常过机检与视觉门」不严谨——PNG 不含 notes，视觉门无法验证备注（回归集 B3 也要求「notes 页逐页有文字」，`docs/benchmarks/regression-briefs.md:31`） |
| I-06 | 低 | `skills/ppts-pptx/SKILL.md:44` | 「捕获 `scripts/html_capture.py`，嵌入 `scripts/embed_animation.py`」 | 实际均在 `skills/ppts-pptx/scripts/` | 统一为 `<包根>/skills/ppts-pptx/scripts/...`，避免 cwd 歧义 |
| I-07 | 低 | `skills/ppts-pptx/SKILL.md`（多处示例） | 多数命令写 `python3 <插件包根>/skills/...`，但 :295 指 `~/.dsh/venvs/dsh-super-ppts/bin/python` 为解释器，:298/299 又用 `python3` | `build_pptx.py --check` 有 venv 回退逻辑；`build-builtin-templates.py` 未注明解释器 | 在「引擎与解释器」统一声明：所有需要 `pptx_designer` 的命令用 `<引擎解释器>`，纯标准库机检可用 `python3` |
| I-08 | 低 | 未文档化的真实参数 | — | `template_spec.py --json`（:232）、`vi_build.py --core-layouts`（:40）、`embed_animation.py --link-absolute`（:63）、`add_transitions.py --advance-on-click`（:96）、`export_html.js --width/--height/--budget`（:27）、`html_capture.py --out-dir/--delay-ms/--clip/--keep-frames`（:45-62）、`template_thumbnails.py --scale-to`（:95）、`validate_pptx.py/check_typography.py --json --selftest` | 均非必需，但建议收进「脚本参数速查表」（§5 P0-2），减少现场试错 |
| I-09 | 已核对一致 | `SKILL.md:21-22`；`references/content-and-api.md:162-165` | `--check/--ensure-deps/--quick --query --style --output/--run --expect` | `compiler/build_pptx.py:472-479` 全部存在；版本门 `MIN_ENGINE=1.0.0b11`（:34）、`MIN_PYTHON=(3,10)`（:29）与 SKILL.md:294 一致 | 无需改 |
| I-10 | 已核对一致 | `SKILL.md:191-207`；`review-and-delivery.md:87-90` | `add_transitions.py --type fade/push/wipe/cut --advance-after --slides --in-place`；`template_thumbnails.py --grid`；`template_spec.py <模板.pptx>`；`check_template_conformance.py --contract`；`validate_pptx.py` | `add_transitions.py:31-35,94-99`（输出默认 `<deck>.trans.pptx`）；`template_thumbnails.py:92-96`；`template_spec.py:230-232`；`check_template_conformance.py:366-369`；`validate_pptx.py:226-229` | 无需改 |
| I-11 | 已核对一致 | `SKILL.md:279-288`；`README.md:250` | `vi_build.py --pack --outline --output --report --check-only --lenient`，退出码 0/2/1；`user_pack.py copy/convert/review/patch/verify` | `vi_build.py:33-40,9,73`（0=PASS/WARN，2=NEEDS_REVISION，1=FAIL）；`user_pack.py:32-54` 子命令与参数与 `docs/specs/2026-12-26-user-packs-v2.3.1.md:8-13` 一致 | 无需改 |
| I-12 | 已核对一致 | `SKILL.md:211-226`；`ppts-html/SKILL.md:62-68` | `html_capture.py --html --mode both --duration 6 --fps 10` → `.anim.gif/.poster.png/.snapshot.png`；`embed_animation.py --pptx --slide --gif --html --output --snapshot --box --note`；`shot.js 页面.html <毫秒> _t.png [fx fy scale]`；`export_html.js 页面.html --pdf --png` | `html_capture.py:44-62,144-146,167-174`；`embed_animation.py:55-65`；`shot.js:6,17`；`export_html.js:6,27` | 无需改（仅补漏列参数，见 I-08） |

### 3.2 通告 / 工具文案与 SKILL、代码的不一致（agent 会直接读到，优先级最高）

| ID | 严重度 | 位置 | 问题 | 证据 | 建议 |
|---|---|---|---|---|---|
| I-13 | **P0** | `src/index.ts:50`（SUPER_PPTS_GUIDANCE） | 通告称「模板任务在生成前必须先用 ppts_contract…按 levelRules…」；但模板 2.0 的内置包/自定义包**不调 ppts_contract**，只有未转换的上传模板走契约；这会诱导 agent 对内置包调 contract 或卡在 missing/ambiguous | `src/jobs.ts:707-719`（builtin/custom 明确「不要调用 ppts_contract」）；`src/tools.ts:361`（「用户模板包…不需要 ppts_contract」）；`skills/ppts-pptx/SKILL.md:241-290` vs `:126-142` | 改写通告：模板分三路——① 内置/自定义模板包：`ppts_templates detail` 拿 pack + 写 outline，宿主 `vi_build`；② 未转换上传模板：`ppts_contract` 契约路径；③ 无模板：Build Mode/FreeStyle |
| I-14 | **P0** | `src/index.ts:50` | 通告未点名 `ppts_render`（6 工具只出现 5 个：ppts_check/ppts_templates/ppts_contract/ppts_job/ppts_task）；只在流程里写「渲染验收」 | `src/tools.ts:177-205`（ppts_render）；`README.md:189`；`skills/ppts-pptx/SKILL.md:27-30` | 通告补「`ppts_render`（或 `render_pptx.py`）产出逐页 PNG + PDF，交付前必须复核」 |
| I-15 | 中 | `src/index.ts:50`；`src/tools.ts:489,492`；`skills/ppts-pptx/SKILL.md:134` | 契约字段术语漂移：通告/工具描述写 `levelRules`，实际对外契约是 `levels[]`（`role/font/sizePt/lineSpacing/color`），`levelRules` 是解析中间态 | `src/contracts.ts:39-56`（ContractLevel[] levels；template_spec 的 levelRules 另列）；SKILL.md:134 用 `levels[]` | 统一为「`ppts_contract` 返回的 `levels[]`（role/font/sizePt/lineSpacing/color）」，生成脚本从 `levels[]` 读值并打 `sp:<role>` |
| I-16 | 中 | `src/tools.ts:430-433,453` | 输出 schema 注释仍写 `builtinTemplates`「无 .pptx 基底，由技能线按大纲生成」；与模板 2.0（base.pptx 母版 + 宿主 vi_build）不符；:423 也称模板化 PPTX 走「以模板为基底 Presentation(path)」，只适用于未转换上传模板 | `skills/ppts-pptx/SKILL.md:241-253`；`README.md:212-236`；`src/jobs.ts:740-756` | 更新工具描述与 schema 注释：内置/自定义包走 outline+vi_build；上传模板走 VI Build 契约路径 |
| I-17 | 中 | `skills/ppts-pptx/SKILL.md:181-182` | 写「ppts-html 技能线（flowchart / arch-diagram / **ppt-animation** 等 8 形态）」，`ppt-animation` 不是现有 8 形态之一 | `skills/ppts-html/SKILL.md:5-8,23-32`（slide-deck/flowchart/protocol-viz/arch-diagram/card-theater/scholar-notes/video-shots/phone-ui） | 改为 `slide-deck`（翻页演示），并统一形态名 |
| I-18 | 中 | `src/qc.ts:37`；`README.md:202` | 宿主通用排版门硬下限 `GENERIC_MIN_SIZE_PT = 8`，而技能给的设计下限是正文 14pt / 图注 11pt（`design-principles.md:50`）、示例机检 `--min-size-pt 10`（SKILL.md:40） | `src/qc.ts:36-37,98-101`；`shared/design-tokens.md:41` | 不要求改门，但在 SKILL/验收页写明「8pt 是宿主机检兜底，不是设计目标；交付级按 14pt/11pt 自查」 |
| I-19 | 低 | `skills/ppts-pptx/SKILL.md:253` | 残留 `<DSH_HOME|QILIN_HOME>` 口径；README:51-95 大段 QiLin 兼容说明（:86-87 已有未回归声明） | `README.md:51-95,249-253` | 技能内统一为 `<DSH_HOME>`；README 可将 QiLin 收进「历史兼容」折叠节并保留声明 |
| I-20 | 中 | `README.md:97-99` | 称「7 条 `/super-ppts/*` 路由（api / upload / jobs upload / tasks upload / thumb / builtin-thumb）」 | `src/routes.ts` 实际 8 条：api、upload、jobs/artifact-upload、jobs/material-upload、templates/thumb、templates/builtin-thumb、user-packs/thumb、tasks/upload；README:249 又说「7→8」 | 更新为 8 条并补全清单 |
| I-21 | 中 | `README.md:236` | 「其余 **12 个方向**与未转换的用户上传模板仍走既有路径」 | 与 `README.md:263`「16 个方向已全部升级为模板包 2.0」自相矛盾 | 改为「未转换的上传模板仍走 VI Build 契约路径」 |
| I-22 | 中 | `README.md:125-127`；`README.md:188` | 概述仍写「结构机检 + 渲染验收双重门」；`ppts_check` 描述没提 playwright/HTML 快照探测 | `skills/ppts-pptx/SKILL.md:146-157` 与 `review-and-delivery.md:6-30` 已是三层验收（机检三脚本 → 视觉门 → 缺陷门）；SKILL.md:297、README.md:304-311 已有 playwright 探测 | 同步为「机检三道+视觉门+缺陷门」，补 ppts_check 的 HTML 能力 |
| I-23 | 低 | `README.md:45-46` | 指向 `release/` 的版本说明，但 `package.json` 已是 2.3.3，`release/` 只有到 `v2.3.2.md` | `release/` glob 结果 | 发版前补 `release/v2.3.3.md`（本轮若允许） |
| I-24 | 低 | `README.md:97` 等 | README 仍有 `document.title` 式旧口径（如「任务面板」）与新流水线叙述并用；`docs/distribution.md:27-28` 仍写 4 原生工具 + 旧任务面板 | `README.md:25-43,198-205`；`docs/distribution.md:25-29` | docs/distribution 更新为 6 工具 + G0–G5 流水线；两处口径统一 |
| I-25 | 低 | `docs/specs/2026-09-15-*.md`、`docs/specs/2026-09-16-*.md` | 历史设计文档无「已归档/仅历史参考」banner，目标版本 1.2–1.4、宿主 0.1.16，与当前 2.3.3/DSH 0.3–0.4 冲突 | 文件头 :1-6 | 顶部加一行 `> 历史设计（已归档）：仅记录当时决策，不代表当前实现` |

### 3.3 HTML 8 形态一致性与过时表述

| ID | 严重度 | 位置 | 问题 | 证据 | 建议 |
|---|---|---|---|---|---|
| I-26 | 高 | `skills/ppts-html/SKILL.md:72`（红线 1）；`forms/scholar-notes/SKILL.md:20-23`、`references/checklist.md:20,32` | 入口红线「外部资源仅允许 Google Fonts CDN」与 scholar-notes 模板实况冲突（加载 unpkg Lucide CSS 与 jsdelivr Remix Icon CSS，且 checklist 要求校验它们） | `forms/scholar-notes/assets/template.html:7-8`；`assets/template-journal.html:7-8`；`forms/scholar-notes/references/components.md:47` | 二选一：① 红线放宽为「仅 Google Fonts 与图标字体 CDN，且必须离线可降级」并在各形态说明；② 模板改为内联 SVG 图标（需改模板资产）。推荐 ①+在 scholar-notes SKILL 写明离线时图标缺失的降级 |
| I-27 | 中 | 4 份 `prompts.md`：`forms/slide-deck/references/prompts.md:15,88`；`forms/flowchart/references/prompts.md:69-74` | 鼓励「加粗、下划线、**斜体**、文字颜色…」强调，与共享 token「中文禁用 italic/斜体」冲突 | `skills/shared/design-tokens.md:22-23` | 重写 4 份 prompts 或加顶部「已对齐版本」注记：删斜体，强调改为字重/颜色/下划线/背景色 |
| I-28 | 中 | `forms/flowchart/references/prompts.md:146`；`:9,15,28` | 引用不存在的 `RNN-2.html`（assets 只有 `RNN.html`）；硬编码「1000 行以上代码」「800 行以上」与 SKILL「600-1200 行」冲突 | `forms/flowchart/assets/` 实际 5 个示例；`forms/flowchart/SKILL.md:57` | 改为 `RNN.html`；行数改为「600–1200 行，密度优先」或删掉硬指标 |
| I-29 | 中 | 8 形态结构 | 质量一致性不齐：仅 arch-diagram/phone-ui/video-shots 交付前 checklist 完整；slide-deck/flowchart/protocol-viz/card-theater 只有一句验收；scholar-notes 外置 checklist；arch-diagram 不遵循共享「Step 1–4」骨架；仅 4/8 有 prompts.md | 见 §2.2 表 | 8 个 SKILL 统一最小结构：`输入参数表` + `主题/模板表` + `工作流` + `交付前 checklist（checkbox）` + `参考索引`；保留各自特色章节 |
| I-30 | 低 | `forms/video-shots/SKILL.md:69` 与其余 6 处（如 `card-theater/SKILL.md:71`、`ppts-html/SKILL.md:63`） | 同一脚本三种相对路径写法：`node scripts/shot.js`、`node ../video-shots/scripts/shot.js`、`forms/video-shots/scripts/shot.js`（取决于 cwd） | 相关行 | 统一为 `<ppts-html 根>/forms/video-shots/scripts/shot.js`，并注明 cwd 基准 |
| I-31 | 低 | `forms/video-shots/references/style-cards.md:11,47` | 表头引用 `examples/glm-5.3-range-test/`、`examples/doubao-paper-detective/` 样板编号，但 `forms/video-shots/` 下无 `examples/` 目录 | `skills/ppts-html/forms/video-shots/` glob 无 examples | 加一句「样板编号为外部成片索引，本包不随附样例」或删列 |
| I-32 | 低 | `forms/slide-deck/SKILL.md:58-59` | 接受「添加二次元颜文字元素」，与红线「禁 emoji 作图标」易混（颜文字是文本，不是图标） | 红线 `ppts-html/SKILL.md:73` | 在红线注明「颜文字/文本符号不属于图标，教学演示可用但不得替代图标」 |
| I-33 | 核对通过 | 8 个 forms SKILL + 4 份 prompts | 未发现 QiLin/麒麟/旧宿主（dsh 0.1/0.2）表述 | 全 `skills/` 正则扫描仅命中 `skills/ppts-pptx/SKILL.md:253` 与 arch-diagram 内联 gif.js 注释 | 无需改（除 I-19） |
| I-34 | 核对通过 | `forms/arch-diagram/SKILL.md:28-35,51` | 提到的 `renderers/`、`examples/`、`schemas/`、`template.html`、`gif.js`、`ajv` 均存在 | `package.json:15-17`（ajv）；目录 glob | 无需改 |

## 4. 缺失参考主题（逐项：现状 → 缺口 → 产物建议）

### 4.1 叙事 / 大纲框架（最高优先，`storyline-and-outline.md`，估 180–240 行，纯文档）
- **现状**：只有 `SKILL.md:78-85`（每页 角色/目标/要点/证据/视觉形式/密度/过渡）与 `content-and-api.md:24-26` 的 goal 枚举、`SKILL.md:261-277` 的模板 outline 字段。没有任何「怎样把一个命题组织成页序」的框架。
- **缺口**：① 场景化叙事框架：SCQA、金字塔原理/答案先行、What–So What–Now What、问题–洞察–方案–证据–行动、科研 IMRaD、教学「目标–讲解–练习–小结」、路演「问题–方案–产品–市场– traction–团队–融资」；② 页序模板与页数预算（按分钟/按决策类型）；③ 每页论证结构：assertion-evidence 标题、一页一论点、executive summary；④ outline JSON schema 与模板包 outline 的映射（`page_role/page_goal/pageType/slots/points/source_refs`）；⑤ 大纲闸门（`ppts_task action=outline` / `ppts_job action=plan`）与大屏/文档型 deck 的差异；⑥ 常见叙事病（目录页堆满、结论留到最后、每页同级并列）。
- **落地**：新增 `skills/ppts-pptx/references/storyline-and-outline.md`，`SKILL.md` §3 与 `content-and-api.md` 顶部互链；outline 对象字段草案：`{title, audience, decision, durationMin, pages:[{id, role, goal, assertionTitle, evidence[], visualForm, speakerNote, sourceRefs[], transition}]}`。可与 `ppts_task outline`/`ppts_job plan` 的现有 `{title,purpose,bullets,pageType}` 做字段映射表。

### 4.2 图表选型与数据叙事（`data-and-charts.md`，估 160–220 行，纯文档为主）
- **现状**：`content-and-api.md:110-140` 已有三级优先级（原生 chart → svg_chart → 自绘）、CSV/Excel 读取、8 条防坑。
- **缺口**：① 「数据关系 → 图型」矩阵（比较/趋势/构成/分布/相关/排名/流向/进度→柱/条/折线/面积/饼/环/散点/瀑布/漏斗/桑基/子弹/仪表/表格，以及禁用规则：>6 类目、3D 饼、双轴坑）；② 数据叙事：结论式标题公式、注释/标注、强调色只用一处、单位与时间范围、来源与口径、均值/中位数、不确定性、避免假精度（已在 design-principles:36 一条）；③ 表格型页 vs 图表页选择；④ 原生 chart 的真实能力边界（哪些图型引擎支持、双轴不支持时的退化方案）；⑤ 数据页验收清单（可编辑、可读、结论在场）；⑥ 「图表不落图」的可编辑性验收。
- **落地**：新增 `references/data-and-charts.md`，`content-and-api.md:110-140` 缩为指针+保留防坑；`SKILL.md:104-105` 指向新文件。可选配套：`check_typography.py` 之外新增图表文字最小字号扫描（需脚本，见 P1）。

### 4.3 PPTX 语境的 CJK 排版落地（`pptx-cjk-typography.md`，估 140–180 行；文档 + 可选脚本）
- **现状**：`shared/design-tokens.md:18-37` 的 8 条 CJK 红线主要为 HTML 写法；PPTX 侧只写「由文案层保证」「PPTX 无法引擎级控制，靠逐页渲染复核」「1.2–1.4 行距」；`SKILL.md:117-118` 给了 1px=0.75pt 折算。
- **缺口**：① python-pptx/OOXML 落地：`run.font.name` 只设拉丁 `a:latin`，必须写 `a:ea`（东亚）与必要时的 `a:cs`；主题字体 `majorFont/minorFont` 的 ea 设置；② `sizePt` 权威来源（契约 levels[]）与禁止手写字号；③ 行距（倍数 vs 固定 pt）、段前段后、`space_before/after`、文本框 `auto_size=None` + `word_wrap`、溢出靠预算而非缩字；④ 避头尾不可控的替代：文案改写规则（短句、断行点）、全角标点挤压、`……` 规范；⑤ 字体可用性矩阵（微软雅黑/苹方/思源黑体/Consolas 在 Win/Mac/LibreOffice 回退、缺失 tofu）；⑥ 渲染差异：PowerPoint vs WPS vs LibreOffice 行高/字距/标点、PDF 导出差异；⑦ 表格/图表标签 CJK 字号下限与单位空格；⑧ 验收方法：`check_typography.py` 字体白名单 + 逐页 PNG 的 CJK 回退检查清单。
- **落地**：新增 `references/pptx-cjk-typography.md`；`shared/design-tokens.md:18-37` 尾部加「PPTX 落地见 …」。**配套脚本改动（建议同批）**：`template_spec.py` 同时输出 `ea` 字体；`check_typography.py` 增加「东亚字体白名单」与「无 `a:ea`」告警项；`check_template_conformance.py` 按 role 校验 ea 字体。

### 4.4 演讲备注与讲稿（`speaker-notes.md`，估 120–160 行，纯文档；可选脚本增强）
- **现状**：`SKILL.md:55-56,82-84` 要求 Brief 捕获是否需要备注、页面规划时起草一句话备注、构建后写入；`review-and-delivery.md:123-124` 说 notes 与讲稿 markdown；脚本 `add_speaker_notes.py` 支持 `--notes JSON` / `--note 页码 文本` / `--in-place`。**没有任何参考文件**。
- **缺口**：① 何时问、默认是否写（交付级建议默认写）；② 每页备注结构：一句话主旨 / 证据 / 停顿与强调 / 过渡，长度口径（如 30–60 字/页，按语速 180–240 字/分钟估时）；③ notes JSON schema：`{ "1": "…", "2": "…" }`（键=1 起页码字符串，值与 python-pptx notes 页）；④ 讲稿全文 markdown 格式（每页一段、`## 第 N 页 · 标题`、标注 `[停顿]`）；⑤ 命令行示例（`--notes`、`--in-place`、`--no-validate`）与输出命名；⑥ 写入后如何验证（重开 PPTX 读 notes；notebook 视觉门看不到 notes，`validate_pptx.py` 只管结构）；⑦ 备注不要照念页面文字、不要把整段口播塞进 slide body；⑧ 与模板包/vi_build 的关系（宿主生成的 deck 是否带备注——当前无 slots 承载 notes，需确认是否走后处理）。
- **落地**：新增 `references/speaker-notes.md`，`SKILL.md:82-84,123-124` 与 `review-and-delivery.md:123-124` 互链。可选脚本：`add_speaker_notes.py --script-md notes.md --out script.md`（提取 notes 成讲稿/校验缺页），若做需改脚本并补测试。

### 4.5 配色与主题（`color-and-theme.md`，估 140–180 行，纯文档；可选脚本）
- **现状**：`shared/design-tokens.md:45-51` 语义色/对比度；`SKILL.md:93-96` 设计 brief 要求背景/主色/强调色/语义色/文字色；`assets/themes/*.tokens.json` 16 个 + `variants.py` 派生变体；`ppts_vi/theme.py` 可算对比度。
- **缺口**：① 配色构建法：主色/表面/墨色/弱化/边框/强调的 7 角色（与 `context.json` 的 palette 字段对齐），60-30-10、强调色用量上限、单色阶梯；② 深色主题端值（近黑/近白）、对比度 ≥4.5 自动校正机制（`variants.py:88-111` 已实现，但无文档）；③ 语义色（成功/警告/危险）与数据系列色；④ 16 个主题/160 外观的选用表（基模板 id × 场景 × 行业变体后缀 × 深浅色），并指向 `variants.py` 的 7 行业；⑤ 品牌色接入步骤（tokens→context→base.pptx，改色只影响新内容页，`SKILL.md:253`）；⑥ 禁止项：随机用色、中途换主题、无目的渐变、>4 色（`check_typography.py --max-colors`）。
- **落地**：新增 `references/color-and-theme.md`；可选脚本：`theme.py` 对比度检查做成 CLI 报告或纳入 `check_typography --contrast`（需脚本）。

### 4.6 行业范式扩到 12+ 行业（重写 `domain-paradigms.md`，估 240–300 行，纯文档）
- **现状**：`domain-paradigms.md` 34 行 6 行业，每行业 2–4 句。
- **建议行业清单（14–16）**：商业与产品（保留）、金融/投资与路演（新增）、咨询与战略（新增）、科学研究（保留）、学术答辩（保留）、教育与培训（新增）、工程与技术（保留）、医疗与临床（保留）、政务与公共部门（保留）、法律与合规（新增）、制造与供应链（新增）、能源与 ESG（新增）、零售与电商（新增）、营销与品牌（新增）、人力资源与组织（新增）、非营利与公益（可选）。
- **统一八字段**：`受众与决策` / `论证弧线` / `典型页序` / `版式与图示偏好` / `图表与数据类型` / `字体与配色语义` / `反模式（禁用项）` / `推荐模板包 id 与验收要点`（如学术→`builtin-academic*`、政务→`builtin-government*`、医疗→`builtin-healthcare*`、金融→`builtin-exec-review` / `-finance` 变体、教育→`builtin-teaching*`、制造→`-manufacturing`）。
- **落地**：重写 `references/domain-paradigms.md`；`SKILL.md:310-311` 描述同步为「14+ 行业」；行业↔模板包映射参考 `skills/ppts-pptx/assets/themes/*.tokens.json` 与 `assets/builtin/index.json` 的 tags/scenario。

### 4.7 无障碍 / 投影可读性（`accessibility-and-legibility.md`，估 120–160 行，纯文档；可选脚本）
- **现状**：`design-tokens.md:41-51`（对比度、字级下限）、`design-principles.md:48-65`（14pt/11pt、重要性不只靠动画/颜色）、`review-and-delivery.md:40-44`（缺陷门泛项）。无 WCAG 条款、无 alt text、无阅读顺序、无投影距离。
- **缺口**：① 对比度（正文 ≥4.5:1、大字 ≥3:1，WCAG 1.4.3/1.4.11）；② 每张图片/图表必须有 alt text 或文字替代（PowerPoint 选择窗格/替代文字）；③ 阅读顺序（z-order/选择窗格）与标题占位符、表格表头行标记；④ 色盲安全（不用红绿单靠颜色编码，形状/标签冗余）；⑤ 投影可读性：屏幕尺寸/观看距离/最小字号换算表（如 10 人会议室 vs 大礼堂）、行距、深色投影对比；⑥ 动效敏感与默认降级；⑦ HTML 线对应项（ARIA、键盘导航、focus、减少动效 `prefers-reduced-motion`——现 phone-ui/video-shots 只有键盘/暂停）；⑧ 验收清单：渲染 PNG 人工项 + 可机检项（字号、字体、alt 缺失可脚本扫）。
- **落地**：新增 `references/accessibility-and-legibility.md`，链接 `shared/design-tokens.md` 与 `design-principles.md`。可选脚本：`validate_pptx.py` 增加 alt-text 缺失/未设标题告警；`check_typography.py` 增加对比度抽检（需脚本，非纯文档）。

### 4.8 常见返工案例（`rework-casebook.md`，估 150–200 行，纯文档）
- **现状**：`review-and-delivery.md:46-62` 只有 issue 记录格式与「方向性/局部」二分；`docs/benchmarks/regression-briefs.md` 有 B1–B10 回归集但未被技能引用。
- **缺口**：按「症状→根因→最小修法→预防门」的案例库，建议至少 15 例：8pt 小字与宋体/Arial 混排（review-and-delivery.md:23-24 提到的实机事故）、标题 28pt 与正文颠倒、模板规范写在模板页上但只看了缩略图（SKILL.md:113-116）、框架页被重设计、母版/logo 位丢失、页图溢出/重叠、图表 6+ 低价值类目、数据画成截图、双轴硬造、模板预算超限（NEEDS_REVISION fix 不读）、大纲未确认就生成、渲染链缺失时静默跳过视觉门、切换/动效未获显式声明、备注未逐页写、图片来源无清单、重建线整页贴图、重建三轮后仍有差异未如实列出、HTML 中间态穿帮/收尾无定格。
- **落地**：新增 `references/rework-casebook.md`；`review-and-delivery.md` 末尾与 `SKILL.md:301-304` 互链；把 `docs/benchmarks/regression-briefs.md` 纳入发版前回归（见 P2-15）。

### 4.9 附加缺口（任务书未点名但价值高）
- **模板包 2.0 / outline 参考**（`template-pack-and-outline.md`，估 180–220 行，纯文档）：把 `SKILL.md:241-290` 的 50 行内联扩成独立参考——19 核心版式 / 14 family 表、`page_goal`→family 路由关键词、`max_chars/min/max/required` 规则、框架页 slots、`ppts_job action=plan` 的 outline 字段（page_role/layout/slots/pageType，`src/jobs.ts:749-751`）、NEEDS_REVISION `budget_issues[].fix`/`pages[].issues[].fix` 读法、`user_pack.py` CLI 与审校字段（`docs/specs/2026-12-26-user-packs-v2.3.1.md`）。
- **`scripts` 参数速查表**（`scripts-reference.md`，估 100–140 行，纯文档）：12 个 PPTX 脚本 + 2 个根脚本 + 2 个 HTML 脚本的用途、必填/可选参数、默认值、退出码、产物；一次消灭 I-01..I-08 类问题。
- **图片/素材合规模板**（并入 `review-and-delivery.md` 或 `assets-and-licensing.md`，估 60–90 行）：`图片来源清单` 可复制表格（文件→来源 URL→许可→作者→是否可识别主体），material 通道回报示例（`ppts_task action=material`）。
- **重建线 playbook**（`skills/ppts-rebuild/references/rebuild-playbook.md`，估 90–120 行）：坐标反推公式（%→英寸）、字体/字号估读、图表数值估读标注、多页合并策略、三轮对账话术与残留差异交付模板。

## 5. 按价值排序的「丰富升级清单」

排序依据：对每次生成的实际影响（被 agent 读到的频率 × 能减少的返工）÷ 改动风险与成本。类型标注：**[纯文档]** / **[文档 + 配套脚本/工具改动]**。

### 5.1 一页总表

| 序 | 优先级 | 升级项 | 目标文件（改/增） | 类型 | 预计行数 | 验收口径 |
|---|---|---|---|---|---:|---|
| 1 | P0 | 能力通告与 SKILL/工具对齐 | `src/index.ts:50`、`src/tools.ts`（:361,423,430-433,453,489-492） | 需配套代码改动（文案级） | 改写约 900 字 + 5 处 schema 注释 | 通告对内置/自定义包不再要求 ppts_contract；点名 ppts_render；统一 levels[]；与 jobs.ts:707-719 三路一致 |
| 2 | P0 | 脚本参数速查 + 现有不一致修正 | 新增 `skills/ppts-pptx/references/scripts-reference.md`；改 `SKILL.md:39-42,44,230-232,296,298`、`review-and-delivery.md:12-13` | 纯文档 | 120–140 | 每个脚本一行命令、参数、默认值、退出码；I-01..I-08 全部关闭 |
| 3 | P0 | 叙事/大纲框架 | 新增 `skills/ppts-pptx/references/storyline-and-outline.md`；`SKILL.md` §3、`content-and-api.md` 互链 | 纯文档 | 180–240 | 8 类场景页序 + 大纲 schema + 页数/时长预算 + 病征；SKILL §3 一行指向 |
| 4 | P0 | 行业范式扩到 14–16 行业 | 重写 `skills/ppts-pptx/references/domain-paradigms.md` | 纯文档 | 240–300 | 行业数 ≥14；每行业八字段齐全；含模板包 id 映射 |
| 5 | P0 | 图表选型与数据叙事 | 新增 `skills/ppts-pptx/references/data-and-charts.md`；缩 `content-and-api.md:110-140` | 纯文档 | 160–220 | 图型选型矩阵 + 数据叙事 6 条 + 验收清单；与三级优先级衔接 |
| 6 | P0 | CJK 排版 PPTX 落地 | 新增 `skills/ppts-pptx/references/pptx-cjk-typography.md`；`shared/design-tokens.md:37` 互链 | 文档 + 配套脚本（ea 字体检测，建议） | 140–180 | 含 python-pptx/OOXML 片段、字体回退矩阵、验收脚本项 |
| 7 | P0 | 演讲备注与讲稿 | 新增 `skills/ppts-pptx/references/speaker-notes.md`；`SKILL.md:82-84,123-124`、`review-and-delivery.md:123-124` 互链 | 纯文档（可选脚本增强） | 120–160 | notes JSON schema + CLI 示例 + 验证方法 + 讲稿模板 |
| 8 | P1 | 配色与主题 | 新增 `skills/ppts-pptx/references/color-and-theme.md` | 纯文档（可选脚本） | 140–180 | 7 角色 palette schema + 16 主题/变体选用表 + 深色/对比度规则 |
| 9 | P1 | 无障碍/投影可读性 | 新增 `skills/ppts-pptx/references/accessibility-and-legibility.md` | 文档 + 可选脚本 | 120–160 | WCAG 对照 + alt text/阅读顺序 + 投影距离字号表 + 清单 |
| 10 | P1 | 常见返工案例库 | 新增 `skills/ppts-pptx/references/rework-casebook.md`；链接 `docs/benchmarks/regression-briefs.md` | 纯文档 | 150–200 | ≥15 案例，症状/根因/最小修法/预防门四列 |
| 11 | P1 | 模板包 2.0 / outline 参考 | 新增 `skills/ppts-pptx/references/template-pack-and-outline.md`；`SKILL.md:241-290` 收敛为摘要+链接 | 纯文档 | 180–220 | outline 全字段、19 版式/14 family、fix 读法、user_pack CLI |
| 12 | P1 | HTML 8 形态一致化 | 8 个 `forms/*/SKILL.md`；4 份 `prompts.md`；`ppts-html/SKILL.md:72` | 纯文档（若改内联图标则需改模板资产） | 每形态 +20–30；prompts 重写 4×~90 | 每形态有参数表/checklist/参考索引；无失效引用；红线与 scholar-notes 一致 |
| 13 | P1 | README/docs/tools 文案清理 | `README.md:97,125-127,188,236`；`docs/distribution.md`；`docs/specs/2026-09-15/16`；`src/tools.ts` | 纯文档 + 少量 src 文案 | 改动分散，约 60 行 | I-16, I-20..I-25 关闭；历史 spec 有归档 banner |
| 14 | P2 | 重建线 playbook | 新增 `skills/ppts-rebuild/references/rebuild-playbook.md`；`ppts-rebuild/SKILL.md` 链接 | 纯文档 | 90–120 | 坐标反推/字体估读/多页/残留差异模板 |
| 15 | P2 | 素材合规附录 | 并入 `review-and-delivery.md` 或新增 `assets-and-licensing.md` | 纯文档 | 60–90 | 图片来源清单模板 + material 通道示例 |
| 16 | P2 | 回归评测集接入 | `review-and-delivery.md` 末尾一节；或移到 `references/regression-briefs.md` | 纯文档 | +20 | B1–B10 可在发版前直接照跑 |
| 17 | P2 | 文档 lint 防漂移 | 新增 `scripts/check-skill-docs.mjs` + `tests/skill-docs.test.mjs`（或并入现有 smoke） | **需配套工具改动** | 80–120 代码 | 引用不存在的脚本/`--flag`/相对链接即红；CI/test 可跑 |

### 5.2 P0 细化的章节提纲与要点

#### 5.2.1 通告对齐（[文档 + 工具文案改动]，风险低）
- **目标**：`src/index.ts:50` 的 `SUPER_PPTS_GUIDANCE`；`src/tools.ts` 的 `ppts_templates`/`ppts_contract`/`ppts_job` description 与 output schema 注释。
- **改写提纲（按段）**：
  1. 三交付线 + 8 形态（保留现有）；
  2. 工具清单显式化：`ppts_check`（环境）→ `ppts_templates`（模板/偏好/历史）→ 模板三路分流 → `ppts_render`（逐页 PNG+PDF 渲染验收，交付前必做）→ `ppts_task`/`ppts_job`（任务/工单）→ `ppts_contract`（仅未转换上传模板）→ `ppts_job`（流水线 plan/claim/complete/fail/artifact）；
  3. 模板三路（对齐 `src/jobs.ts:707-719`）：内置模板包（`templateSource=builtin`）→ 不要调 `ppts_contract`；用 `ppts_templates detail` 拿 `pack`（frameworkSlots/headerSlots/layouts/goals），写带 `slots` 的 outline，宿主 `vi_build`；自定义用户包（`custom`）同理；未转换上传模板 → `ppts_contract action=ensure/get` 拿 `levels[]`，每个文本 shape 打 `sp:<role>`，`missing/ambiguous` 停下请用户补规范或自由设计（`mode=free` 后只跑通用门）；
  4. 字段名统一：`levels[]`：`role/font/sizePt/lineSpacing/color`（`sizePt` 已按 1px=0.75pt 折算）；
  5. 流水线：`【流水线工单】` → `ppts_job`；规划工单 `action=plan` 提交 `pages/visualDirection`；**模板包生成工单**需 `action=plan` 重提带 `page_role/layout/slots`（`pageType` 可写 page_goal）的 outline（`src/jobs.ts:749-751`）；
  6. 任务桥：`任务 ID` → `ppts_task`（stage/outline/material/artifact/done/needs-input/fail/get），`outline` 后立即停止等确认；
  7. 机器门：结构/排版/模板一致性由宿主跑，`qc-blocked` 按 blockers 修生成脚本；用户闸门不代批。
- **验收**：在 `src/index.ts`、`src/tools.ts` 搜索「模板任务在生成前必须先用 ppts_contract」「levelRules」「无 .pptx 基底」为零；新增一句「内置模板包与自定义模板包不要调用 ppts_contract」。

#### 5.2.2 `scripts-reference.md`（[纯文档]，~120–140 行）
- **提纲**：
  1. 使用规则（`<包根>`、`<引擎解释器>`=`~/.dsh/venvs/dsh-super-ppts/bin/python`、何时用 `python3`）；
  2. PPTX 机检四件套表：`validate_pptx.py` / `check_typography.py`（含 `--spec` 语义纠正）/ `check_template_conformance.py` / `template_spec.py`（`--json`）；
  3. 渲染/预览：`render_pptx.py`（产物 `render_review/<deck>.pdf` + `<deck>-NN.png`）、`template_thumbnails.py`（`--grid`、`--scale-to`）；
  4. 模板 2.0：`vi_build.py`（全部参数、退出码 0/2/1）、`user_pack.py`（5 个子命令与参数）、`<包根>/scripts/build-builtin-templates.py`（`--only/--variants/--variants-only/--no-thumbs`，需引擎解释器）；
  5. 后处理：`add_transitions.py`（4 类型、`--advance-after/--advance-on-click/--slides/--in-place`、输出 `<deck>.trans.pptx`）、`add_speaker_notes.py`（`--notes/--note/--in-place/--no-validate`）、`embed_animation.py`（`--gif/--snapshot/--html/--box/--note/--link-absolute/--output`）；
  6. 捕获：`html_capture.py`（默认值：视口 1280×720、`--max-width 800`、`--fps 10`、`--duration 6`、`--colors 128`、3MB 软预算 WARN；产物三件套）；
  7. HTML：`shot.js`、`export_html.js`（`--pdf/--png/--width/--height/--budget`）；
  8. 退出码与 JSON 输出约定、常见报错对照（`NEEDS_REVISION`、`UNVERIFIED`、缺少 soffice/pdftoppm）。
- **同时修**：`SKILL.md:39-42`（`--spec` 不推导全局最小字号）、`:230-232`（800 是 GIF 宽不是视口）、`:296`（补 variants.py/grid.py）、`:298`（路径+`--variants`+解释器）、`:44`（绝对/包根路径）。

#### 5.2.3 `storyline-and-outline.md`（[纯文档]，~200 行）
- **提纲**：`1. 先定沟通目标（decision/action）` → `2. 五种叙事框架与选用` → `3. 页序模板（8 场景）` → `4. 每页论证结构（assertion-evidence）` → `5. 页数/时长预算` → `6. 大纲 JSON schema 与宿主字段映射` → `7. 大纲闸门与返工` → `8. 反模式`。
- **页序模板（8）**：高管汇报/经营复盘（结论摘要→关键指标→归因→举措→下一步）；项目进展/周报；产品发布；融资路演；学术答辩；教学课件；技术分享；方案/咨询提案。
- **预算规则**：`页数 ≈ 可用分钟 × (0.8–1.2)`（含封面/目录/结尾）；一页一论点；每页 ≤ 3 层信息；`executive summary` 只出现在前 2 页；附录不计主线。
- **大纲 schema 草案（Python dict 风格）**：`{'title':..., 'audience':..., 'decision':..., 'durationMin':..., 'pages':[{'id':'p1','role':'cover|summary|section|content|closing','goal':'metrics|chart|process|...','assertionTitle':'结论句','evidence':['...'],'visualForm':'kpi|chart|compare|...','speakerNote':'一句话备注','sourceRefs':['...'],'transition':'承接...'}]}`，并给与 `ppts_task outline {title,purpose,bullets,pageType}`、`ppts_job plan {pages,visualDirection}`、模板 `slots` 的字段映射。
- **反模式**：标题写主题不写结论、目录/ agenda 占页过多、把结论留到最后一页、一页多论点、同级并列无层级、先做页面后补逻辑。

#### 5.2.4 `domain-paradigms.md` 重写（[纯文档]，~260 行）
- **提纲**：`0. 使用法（先识别领域→取八字段，模糊且影响大时先问）` → `1..16 每个行业一节（统一 H3 标题 + 八字段）` → `附：行业↔模板包速查表`。
- **每行业固定结构**：`受众与决策 / 论证弧线 / 典型页序 / 版式与图示 / 图表类型 / 字体与配色语义 / 反模式（禁用） / 推荐模板包 id 与验收要点`。
- **ACADEMIC 示例**：学术答辩→`builtin-academic*`，`acd-core-contribution/acd-method-route/acd-experiment-setup` 特色页；禁用营销 hero 与装饰动效；正文答辩距离 ≥14pt（design-principles.md:50）。
- **验收**：行业数 ≥14；每个行业能直接映射到 `assets/themes/<id>.tokens.json` 的 16 个方向或 `variants.py:25-39` 的 7 行业变体；无与模板包 id 冲突。

#### 5.2.5 `data-and-charts.md`（[纯文档]，~180 行）
- **提纲**：`1. 图表决策树（保留三级：原生→svg_chart→自绘）` → `2. 数据关系→图型矩阵` → `3. 数据叙事六条` → `4. 原生 chart 能力与退化` → `5. 数据读取（CSV/Excel/口径）` → `6. 图表防坑（扩到 15 条）` → `7. 图表页验收清单`。
- **矩阵（示例行）**：比较少量类别→纵向柱；类别多/名称长→横向条（≤6，超了 Top N）；时间趋势→折线（≤4 系列）；构成→堆叠柱/环图（≤5 部分）；分布→直方/箱线；相关→散点；排名→条；转化→漏斗；进度→子弹；双指标慎用双轴→并列两图或索引化。
- **数据叙事**：标题=结论（「利润率提升 3.2pt 来自 SaaS 占比」不是「季度数据」）；每条图 ≤1 个强调色；标注关键点/拐点；标明单位/时间范围/来源；禁止假精度与未标注估算；单系列不配图例；注释用页脚角注。
- **验收**：每张图有 takeaway、可编辑数据、标签 ≥11pt（图注下限）、类目 ≤6、无 3D 饼/截断轴误导；含「精确数据用形状自绘=NEEDS_REVISION」规则（content-and-api.md:120-121）。

#### 5.2.6 `pptx-cjk-typography.md`（[文档 + 建议脚本]，~160 行）
- **提纲**：`1. 双线 CJK 红线（引用 shared/design-tokens）` → `2. python-pptx 落地：latin / ea / cs 三套字体` → `3. 字号与折算（sizePt，1px=0.75pt）` → `4. 行距/段距/换行/溢出` → `5. 标点与避头尾的文案替代` → `6. 字体可用性与回退矩阵` → `7. PowerPoint/WPS/LibreOffice 渲染差异` → `8. 验收与机检`。
- **代码要点（伪代码）**：设置 `run.font.name`（latin）后，对 `run._r.get_or_add_rPr()` 写 `a:ea` 的 `typeface`（如「微软雅黑」），并按契约 `levels[].sizePt` 设字号；关闭自动缩字、`word_wrap=True`；行距用 `paragraph.line_spacing`（倍数 1.2–1.4）而非固定 pt 时需实测。
- **避头尾替代**：因为 PPTX 无引擎级 kinsoku，验收改为逐页 PNG 找出行首标点/行尾开引号并改写文案断点；全角标点连续压缩（』」。等）在文案层处理。
- **配套脚本（建议）**：`template_spec.py` 同时输出 `ea` 字体；`check_typography.py` 增 `--font-ea` 或告警「run 缺 a:ea」；`check_template_conformance.py` 按 role 校验 `ea` 字体一致。需注意改动会改变门报告，应同步测试与 README:202（宿主通用门）。

#### 5.2.7 `speaker-notes.md`（[纯文档]，~140 行）
- **提纲**：`1. 何时需要（Brief 捕获+L2 升级默认写）` → `2. 每页备注四段式（主旨/证据/强调/过渡）` → `3. 长度与时间预算` → `4. notes JSON schema 与 CLI` → `5. 讲稿 markdown 模板` → `6. 写入后验证` → `7. 常见错误`。
- **schema（与脚本一致）**：`{'1':'开场 30 秒：只讲结论……','2':'三张卡从左到右，重点在第二张……'}`（键=1 起页码字符串，值非空；未提页保留原备注；`--note 页码 文本` 覆盖同页）。
- **CLI**：`python3 <包根>/skills/ppts-pptx/scripts/add_speaker_notes.py deck.pptx --notes notes.json --in-place`；不 `--in-place` 输出 `<deck>.notes.pptx`；写入后 `validate_pptx.py`，并用 python-pptx 重开读 `slide.notes_slide.notes_text_frame.text` 断言逐页非空（视觉门看不到 notes）。
- **模板包备注**：当前 `vi_build` 的 outline slots 无 notes 承载（`SKILL.md:260-277` 无 notes 字段），建议在参考里写明：模板包任务如需备注，G1 后在产物上跑 `add_speaker_notes.py` 后处理并留痕；如要原生支持，则需在 outline schema/slots 中加 `speaker_note`（**需工具改动**，见 §6）。

### 5.3 P1 / P2 细化（提纲摘要）

| 项 | 目标文件 | 章节提纲（要点） | 类型 | 行数 |
|---|---|---|---|---:
| 配色与主题 | `references/color-and-theme.md` | 7 角色 palette 与 `context.json` 字段对齐；60-30-10/强调色上限；深色端值与自动对比校正（`variants.py:88-111`）；语义色+数据系列色；16 主题/160 外观选用表；品牌改色链路（tokens→base.pptx；改色只影响新内容页）；禁止项 | 纯文档（可选脚本） | 160 |
| 无障碍/投影 | `references/accessibility-and-legibility.md` | WCAG 1.4.3/1.4.11 对比度；alt text/图表文字替代；阅读顺序与标题占位符；表头行；色盲安全；投影距离-字号表；动效敏感；HTML 侧 ARIA/键盘/`prefers-reduced-motion`；验收清单 | 文档+可选脚本（`validate_pptx` alt 告警、`check_typography` 对比度） | 140 |
| 返工案例库 | `references/rework-casebook.md` | 四列案例表（症状/根因/最小修法/预防门）×15+；与 `review-and-delivery.md:46-62` 的 issue 格式衔接；引用实机事故（8pt/宋体混排）；链到回归集 | 纯文档 | 180 |
| 模板包参考 | `references/template-pack-and-outline.md` | 包结构（base/context/layouts/samples/thumbs/meta）；flow（`page_role` + `page_goal/pageType` + `layout` + `slots` + `source_refs`）；14 family 与 19 版式三类场景（metrics/chart/process/timeline/compare/matrix/cards/bullets/agenda/image-text/quote/statement/table/team）；预算规则与 `fix` 读法；用户包 review 字段；CLI；NEEDS_REVISION 三轮回路；Build Mode 兜底 | 纯文档 | 200 |
| HTML 一致化 | 8×`forms/*/SKILL.md`、4×`prompts.md`、`ppts-html/SKILL.md:72` | 统一头部「输入参数表」（必填/可选/默认）；统一尾部「交付前 checklist（checkbox）+ 参考索引」；统一脚本路径；4 份 prompts 加「已对齐 v2.3.3」并删斜体/改行数/修 RNN-2.html；红线与 scholar-notes 外链二选一（推荐放宽红线+注明离线降级） | 纯文档（若内联图标则改资产） | 每 SKILL +20–30 |
| README/docs | `README.md`、`docs/distribution.md`、`docs/specs/2026-09-15/16`、`src/tools.ts` | 路由 8 条；三层验收；「其余 12 方向」改口；`ppts_check` 补 playwright；分布文案改 6 工具 + G0–G5；历史 spec 加归档 banner；tools 注释改模板 2.0 与 `levels[]` | 纯文档 + src 文案 | ~60 行改动 |
| 重建 playbook | `skills/ppts-rebuild/references/rebuild-playbook.md` | 参考图盘点量表；坐标反推（13.333×7.5in）；字体/字号估读；图表数值估读与标注；多页合并；三轮对账表与残留差异交付；案例 | 纯文档 | 100 |
| 素材合规 | `references/review-and-delivery.md` 末尾或 `assets-and-licensing.md` | 图片来源清单表（文件/来源/许可/作者/可识别主体确认）；material 通道回报（`ppts_task action=material` ready/error）；生成图边界（插画可生成、事实类不生成）；素材读取失败处理 | 纯文档 | 80 |
| 回归集接入 | `review-and-delivery.md` 末尾 | 引用 `docs/benchmarks/regression-briefs.md` B1–B10 与三维评分；发版前在干净会话跑；与「常见返工案例」互链 | 纯文档 | +20 |
| 文档 lint | `scripts/check-skill-docs.mjs`、`tests/skill-docs.test.mjs` | 见 §7.2 伪代码 | 需配套工具改动 | 100 代码 |

## 6. 建议文件面板（改/增清单与引用关系）

**新增（PPTX 线 references，7 个文件，约 1140–1380 行）**：
- `storyline-and-outline.md`（P0）← `SKILL.md` §3、`content-and-api.md` 顶部
- `data-and-charts.md`（P0）← `content-and-api.md:110-140`、`SKILL.md:104-105`
- `pptx-cjk-typography.md`（P0）← `shared/design-tokens.md:37` 尾、`SKILL.md:117-118`
- `speaker-notes.md`（P0）← `SKILL.md:82-84,123-124`、`review-and-delivery.md:123-124`
- `color-and-theme.md`（P1）← `SKILL.md:93-96,298-299`
- `accessibility-and-legibility.md`（P1）← `design-principles.md:58-65`、`review-and-delivery.md:40-44`
- `rework-casebook.md`（P1）← `review-and-delivery.md` 末尾、`SKILL.md:301-304`
- `template-pack-and-outline.md`（P1）← `SKILL.md:241-290` 收敛为摘要+链接
- `scripts-reference.md`（P0）← `SKILL.md:19-47` 与各脚本引用处
（以上 9 个；若按 P0 最小集合，只做前 4 + 行业重写 + scripts-reference = 5 个新文件 + 1 个重写，约 900 行。）

**修改（小而关键）**：`SKILL.md`（§3 指向、:39-42、:44、:82-84、:117-118、:230-232、:296、:298、:301-311）；`references/content-and-api.md`（:110-140 收敛、顶部指向）；`references/domain-paradigms.md`（重写）；`references/review-and-delivery.md`（:12-13 修正、:123-124、末尾案例/回归链接）；`references/design-principles.md`（:58-65 指向无障碍文件）；`shared/design-tokens.md`（:37 尾指向 PPTX CJK）；`skills/ppts-rebuild/SKILL.md`（链接 playbook）。

**需配套脚本/工具改动（另列，避免与纯文档升级混做）**：
1. `src/index.ts:50`、`src/tools.ts` 文案/schema（P0，纯文案替换，不改行为）；
2. `check_typography.py` + `template_spec.py` + `check_template_conformance.py` 增加 `a:ea` 字体检查/输出（P0 CJK 项配套，建议独立 PR + 回归测试）；
3. `add_speaker_notes.py` 可选 `--script-md`/缺页校验；
4. `validate_pptx.py` 可选 alt-text/缺标题告警；`check_typography.py` 可选对比度检查；
5. 模板包 outline 若要原生 `speaker_note` 字段：`ppts_vi/builder.py`、`layouts/*.json`、`src/jobs.ts:749-751` 提示、`src/index.ts` 通告随之调整（工作量最大，非 v2.3.3 必需）；
6. 新增 `scripts/check-skill-docs.mjs` + test（见 §7.2）。

## 7. 落地顺序与验证

### 7.1 建议排期（按依赖）
- **批次 1（半天）**：P0-1 通告对齐（先定口径，后面文档不再反复）；P0-2 scripts-reference + 6 处小修；README/docs 清理。
- **批次 2（1–1.5 天）**：P0-3 narrative、P0-4 行业范式、P0-5 图表；均为纯文档，可并行。
- **批次 3（1 天）**：P0-6 CJK（文档 + 脚本增项）、P0-7 演讲备注；随后 P1 color/accessibility/rework/template-pack。
- **批次 4（1 天）**：HTML 8 形态一致化与 prompts 重写（可拆给 HTML 线）；P2 项与 lint 脚本。
- **每批验收**：① 新增相对链接全部存在；② 文档内脚本/参数与 argparse 真源一致（lint）；③ `SKILL.md` 通读无两套矛盾口径；④ 至少用一个干净会话按新文档跑一条 brief（如回归集 B1/B8/B9）验证不返工。

### 7.2 文档 lint 草案（[需配套工具改动]，防再次漂移）
```js
// scripts/check-skill-docs.mjs —— 零依赖，可放进 npm run sync:check / test:unit
// 1) 扫描范围：skills/**/SKILL.md、skills/**/references/**/*.md、README.md
// 2) 收集被引用的脚本路径：正则 /(?:scripts\/|compiler\/)[A-Za-z0-9_-]+\.(py|js|mjs)/g
// 3) 实存集合：glob skills/ppts-pptx/scripts/*.py、compiler/*.py、scripts/*.py、
//    skills/ppts-html/scripts/*.js、skills/ppts-html/forms/**/scripts/*.js
//    -> 引用不存在 => 报 [missing-script] 文件:行
// 4) 参数校验：同一句里同时出现脚本名与 /--[a-z][a-z0-9-]+/g 的 flag：
//    - .py：读取源码里 add_argument 的字符串 + 模块 docstring 的用法行
//    - .js/.mjs：读取 argv.indexOf('--x') / 用法行
//    -> flag 集合外的引用 => 报 [unknown-flag] 文件:行
// 5) 链接校验：markdown 相对链接 ( ... ) 目标文件存在
// 6) 形态清单校验：forms/*/SKILL.md 必须命中 /交付前|交付标准|自查清单|checklist/i
// 7) 词表校验：禁止出现 ppt-animation、模板任务在生成前必须先用 ppts_contract（通告路径另查 src/index.ts）
// 退出码：0 通过；1 有 violation（打印 path:line: message）
```
落地时把它写成 `node:test` 用例（`tests/skill-docs.test.mjs`），或并入 `scripts/smoke-plugin.mjs` 的静态检查段；无需新依赖。

### 7.3 工作量估算
| 批次 | 新增/改动 | 预计文档行数 | 代码改动 |
|---|---|---:|---|
| 批次 1 | 通告 + scripts-ref + 小修 + README/docs | ~250 | `src/index.ts`、`src/tools.ts` 文案（~10 处） |
| 批次 2 | 叙事/行业/图表 | ~680 | 无 |
| 批次 3 | CJK/备注/配色/无障碍/返工/模板包参考 | ~960 | 可选脚本 3 处（ea 字体优先） |
| 批次 4 | HTML 一致化 + prompts + P2 + lint | ~600 + 100 代码 | 可选资产/模板改动 |
| **合计** | **9 个新参考 + 1 个重写 + 8 SKILL + 4 prompts + README/docs + lint** | **~2500 行文档** | 低风险文案改动 + 可选脚本增强 |

## 8. 引用来源（URL）与证据路径

**仓库内证据（行号已逐条写入正文）**：
- [skills/ppts-pptx/SKILL.md](https://github.com/kkutysllb/dsh-super-ppts/blob/main/skills/ppts-pptx/SKILL.md)
- [skills/ppts-pptx/references/content-and-api.md](https://github.com/kkutysllb/dsh-super-ppts/blob/main/skills/ppts-pptx/references/content-and-api.md)、[design-principles.md](https://github.com/kkutysllb/dsh-super-ppts/blob/main/skills/ppts-pptx/references/design-principles.md)、[domain-paradigms.md](https://github.com/kkutysllb/dsh-super-ppts/blob/main/skills/ppts-pptx/references/domain-paradigms.md)、[review-and-delivery.md](https://github.com/kkutysllb/dsh-super-ppts/blob/main/skills/ppts-pptx/references/review-and-delivery.md)
- [skills/ppts-html/SKILL.md](https://github.com/kkutysllb/dsh-super-ppts/blob/main/skills/ppts-html/SKILL.md) 与 `skills/ppts-html/forms/*/SKILL.md`、`forms/*/references/*.md`
- [skills/ppts-rebuild/SKILL.md](https://github.com/kkutysllb/dsh-super-ppts/blob/main/skills/ppts-rebuild/SKILL.md)、[skills/shared/design-tokens.md](https://github.com/kkutysllb/dsh-super-ppts/blob/main/skills/shared/design-tokens.md)
- [src/index.ts](https://github.com/kkutysllb/dsh-super-ppts/blob/main/src/index.ts)、[src/tools.ts](https://github.com/kkutysllb/dsh-super-ppts/blob/main/src/tools.ts)、[src/contracts.ts](https://github.com/kkutysllb/dsh-super-ppts/blob/main/src/contracts.ts)、[src/jobs.ts](https://github.com/kkutysllb/dsh-super-ppts/blob/main/src/jobs.ts)、[src/qc.ts](https://github.com/kkutysllb/dsh-super-ppts/blob/main/src/qc.ts)、[src/routes.ts](https://github.com/kkutysllb/dsh-super-ppts/blob/main/src/routes.ts)
- [README.md](https://github.com/kkutysllb/dsh-super-ppts/blob/main/README.md)、[docs/distribution.md](https://github.com/kkutysllb/dsh-super-ppts/blob/main/docs/distribution.md)、[docs/benchmarks/regression-briefs.md](https://github.com/kkutysllb/dsh-super-ppts/blob/main/docs/benchmarks/regression-briefs.md)、[docs/specs/2026-12-26-user-packs-v2.3.1.md](https://github.com/kkutysllb/dsh-super-ppts/blob/main/docs/specs/2026-12-26-user-packs-v2.3.1.md)
- 脚本真源：`skills/ppts-pptx/scripts/*.py`（12 个）、`compiler/build_pptx.py`、`scripts/build-builtin-templates.py`、`skills/ppts-pptx/ppts_vi/*.py`（12 个）、`skills/ppts-html/forms/video-shots/scripts/shot.js`、`skills/ppts-html/scripts/export_html.js`

**外部参考（用于拟新增参考文件的内容依据；本轮未联网抓取）**：
- pptx-designer（PyPI）：https://pypi.org/project/pptx-designer/
- python-pptx 文档（字体/段落/notes/图表 API）：https://python-pptx.readthedocs.io/
- OOXML 东亚字体 `a:ea`（python-pptx issue/文档检索入口）：https://python-pptx.readthedocs.io/en/latest/dev/analysis/txt-font.html
- WCAG 2.2（对比度 1.4.3、非文本对比 1.4.11、减少动效）：https://www.w3.org/TR/WCAG22/
- Microsoft Support：Make your PowerPoint presentations accessible to people with disabilities：https://support.microsoft.com/office/6f7772b2-2f33-4bd2-8ca7-dae3b2b3ef25
- 金字塔原理 / SCQA（Barbara Minto）：https://www.barbaraminto.com/
- 数据叙事（Storytelling with Data）：https://www.storytellingwithdata.com/
- 上游致谢（README.md:341-351）：https://github.com/z953218350 ；KAnimation：https://github.com/z953218350 ；scholar-notes：https://github.com/UncleCheng/scholar-notes ；Archify：https://github.com/tt-a1i/Archify ；architecture-diagram-generator：https://github.com/Cocoon-AI/architecture-diagram-generator ；dsh-np-ppt：https://github.com/z953218350/dsh-np-ppt
- 本仓库：https://github.com/kkutysllb/dsh-super-ppts

---
审计完成：`plans/2026-12-29-v2.3.3-upgrade/10-audit-skills.md`（仅写本文件）。