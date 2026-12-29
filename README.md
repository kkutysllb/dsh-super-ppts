# dsh-super-ppts

**DSH 原生演示文稿超级插件**：一个插件交付三种演示能力——可编辑 PPTX、
HTML 在线演示与参考图重建，统一「设计导演」工作流与渲染验收闭环。

**DSH native presentation super-plugin**: one plugin, three delivery
capabilities — editable PPTX, self-contained HTML presentations, and
reference-image rebuild, unified under a design-director workflow with
render-review loops.

## 安装 / Install

```bash
# npm registry（推荐：版本可被插件管理检测，用户手动更新）
# npm registry (recommended: version detection with manual updates)
dsh plugin --profile web add dsh-super-ppts

# GitHub 直装 / install straight from GitHub
dsh plugin --profile web add github:kkutysllb/dsh-super-ppts

# 或从 dsh-plugins 真源仓 / or from the dsh-plugins monorepo
dsh plugin --profile web add github:kkutysllb/dsh-plugins#dsh-super-ppts
```

直接在对话里说需求（例：「把这份季度数据做成一页高管汇报 PPT」），插件的
能力通告会自动把对话路由到 PPTX / HTML / 重建技能线。侧边栏「演示文稿」是
**流水线唯一制作模型**：一个任务列表（Jobs + 历史任务）、一个「新建制作」入口、
一个 Job 详情（阶段轨 / 闸门 / 工单 / QC / 产物 / 模板契约）。新建制作是完整
Brief（主题 / 形态 / 受众 / 场景 / 页数 / 风格 / 模板 / 素材 / 工作区 / 模型），
提交即创建 Job 并自动立项；G0/G1 规划门、G2/G3 机器门、G4/G5 人工验收都在面板内
完成。G4/G5 驳回会要求填写原因/修改要求，自动生成修改工单并派给 Agent；新 revision
落盘后自动复跑 QC。旧任务保留在「历史任务」中只读打开，不再新建。

Just state your request in chat — the capability announcement routes it to the
PPTX / HTML / rebuild skill lines. The sidebar Presentations panel is now a
**pipeline-only production workspace**: one list (Jobs + historical tasks), one
"New production" entry, and one Job detail (stage rail, gates, work orders, QC,
artifacts, template contract). The create form is a complete brief (topic,
format, audience, scenario, pages, style, template, materials, workspace,
model); submitting creates a Job and approves G0 automatically. G4/G5 rejection
requires a reason and revision requirements, creates a revision work order,
dispatches it to the Agent, and reruns QC after the new revision. Historical
tasks remain read-only under "History"; no new legacy tasks are created.

每个版本的变更说明（新增 / 变更 / 修复 / 删除 / 兼容性）见 [`release/`](release/)；
`package.json` 的 `version` 是插件管理检测新版本的信号，更新由用户手动触发。

Per-version changes (added / changed / fixed / removed) live under
[`release/`](release/); the `package.json` version drives update detection.

## QiLin（麒麟）双通道适配（v1.4.2 起）

> 历史兼容说明：QiLin 通道与 manifest 保留，但 2.3.x 只在 DSH 0.3 / 0.4 上做回归，QiLin 引擎未再验证；当前宿主以 DSH 0.4.0-rc.1 为准。

manifest 同时声明 `qilin` 与 `dsh` 两个通道的 `bundle.patch` / `client`：
QiLin（dsh 0.1.6-alpha.2 合并后）的插件管理器只认原生键
`qilin.bundle.patch`（缺失会报「没有声明组合包」），DSH 宿主仍读
`dsh.*`；两通道指向同一份 `cordis.patch.yml` 与 client 交付物，
行为完全一致。

## 麒麟（QiLin）引擎安装

```bash
# npm registry（推荐：版本可被插件管理检测，用户手动更新）
qilin plugin --profile qilin add dsh-super-ppts

# GitHub 直装 / install straight from GitHub
qilin plugin --profile qilin add github:kkutysllb/dsh-super-ppts
```

装完在 QiLin 设置 → 插件里可见、可启停；演示文稿任务数据落
`<QILIN_HOME|DSH_HOME>/super-ppts/tasks/`（本仓既有口径）。

### 注意事项（QiLin）

- **必须经 `qilin plugin add` 装进 profile**：包会落到 profile 私有的
  `~/.qilin/profiles/<name>/node_modules`——裸包名原生解析的第一跳。
  **不要**手工把包目录放进共享的 `~/.qilin/profiles/node_modules`：
  dsh alpha.2 合并后的 runtime+enforce 解析把该目录划为安装保留区，
  放那里的 bundle 层包激活时直接 `failed to import`。
- **引擎版本**：运行需要带 dsh 兼容层的 QiLin 3.0.0+；插件**管理**
  （设置页展示/启停）要求 3.0.2+（alpha.2 合并后只认
  `qilin.bundle.patch` 原生键）。
- **运行时解析**：dsh alpha.2 起依赖解析默认运行时模式（PR #4471），
  插件运行期导入由 profile 安装图经进程内 generation 解析；引擎包按
  框架契约声明于 peerDependencies（`peerDependenciesMeta.optional`，
  由宿主安装副本统一解析、包管理器不自动拉取）。
- **兼容目标（v2.3.3 起）**：承诺 DSH 0.3.0-rc.2+ 的 0.3 线与 0.4.0-rc.1+ 的 0.4 线；QiLin 通道与 manifest 仍保留，
  但 `engines.dsh` 显式声明后旧 QiLin 引擎可能拒绝加载，本轮未做 QiLin 回归验证。

## 宿主兼容与契约声明（v2.2.0 起）

- **目标宿主**：**DSH 0.3.0-rc.2 及以上 0.3 线**（`0.3.x`）与 **0.4.0-rc.1 及以上 0.4 线**（`0.4.x`）。`package.json` 显式声明
  `engines.dsh = "^0.3.0-rc.2 || ^0.4.0-rc.1"`（DSH 0.2.1-alpha.3+ 的兼容门以 `engines.dsh` 为唯一判定；
  semver 里 `^0.3.0-rc.2` 只覆盖 `<0.4.0`，0.4 的 rc 已越界，所以必须显式并列 0.4 线），
  `peerDependencies` 中五条 DSH 包范围同步为 `>=0.3.0-rc.2 <0.5.0`（声明 `engines.dsh` 后仅作口径一致）。
  0.1.x / 0.2.x 不再在本插件的兼容承诺内；`qilin` 通道保留但本轮未在 QiLin 引擎上验证。
- **WebServer 认证准入**：自 DSH 0.2.2-rc.2 起 `webServer.register` 的 `auth` 默认 `required`。
  插件 8 条 `/super-ppts/*` 路由（api / upload / jobs artifact-upload / jobs material-upload / tasks upload / templates thumb / builtin-thumb / user-packs thumb）
  全部显式声明 `auth: 'required'`，依赖 DSH 登录态的 Peer；插件原有 Host/Origin 信任围栏与
  每进程 UI token 作为纵深防御继续保留。没有匿名 HTTP 入口。
- **Client bundle 模块元信息（0.2.2-rc.2+）**：`lib/client.js` 仍由
  `src/client/client.js` 逐字生成，但注册改为 `window.__ModuleLoader__.load({ id, factory, meta })`：
  `meta()` 延迟返回 `stylesheets['src/client/client.css']` 的文本描述器，由 DSH 0.3 的
  `ui-renderer` 安装为 `<style data-plugin="dsh-super-ppts" data-path="src/client/client.css">`
  并随模块回收。`ensureStyles()` 检测到宿主托管样式时不再重复注入；无渲染器环境
  （smoke / 独立浏览器 harness）保留旧三通道 fallback。
- **slot / 服务面**：`settings.section` / `sidebar.panellist` / `main` 三注册与
  `sessions` / `uiConversation` / `uiWorkspace` / `workspaces` / `layout` / `locale`
  服务在 DSH 0.3.0-rc.2 源码中仍存在；`webStartup.trustedHosts` 与可选的
  `modelDirectories` 仍可用。会话投递仍走 0.1.7 契约的会话桥 v4
  （`retainedBy.mainView` / `uiWorkspace.openSession` / `sessions.using` / `conversation.input`）。
- **测试**：`tests/dsh03-compat.test.mjs` 断言 manifest 与路由 auth；`tests/dsh03-auth-integration.test.mjs`
  在装有 DSH 0.3 Desktop 的机器上经 Electron runtime 加载真实 `@deepseek-ai/dsh-host-webserver`，
   验证 8 条路由在无 Peer 时都被真实准入判为 `deny 503`（无桌面运行时自动 skip）；
  `tests/client-browser.test.mjs` 在真实 Chrome+React 中验证 meta 样式文本与宿主样式复用。
- **PPTX 编译链的 python 依赖**（pptx-designer）由 `--ensure-deps`
  现场安装（pip --user，PEP 668 时落 venv），与插件包的 profile
  安装图无关。

## 三条交付线 / Three delivery lines

### 1. 可编辑 PPTX / Editable PPTX（skills/ppts-pptx）

引擎为 PyPI 公共库 `pptx-designer`。设计导演七步工作流：Brief 契约 →
视觉预检 → 页面规划（叙事框架与场景页序见 references/storyline-and-outline.md）→
视觉方向锁定 → 生成路径（Build Mode / FreeStyle / VI Build 企业模板 / 模板包 2.0）→
构建检视循环 → 用户确认。交付前过**三层验收**：机检三道（`validate_pptx.py` 结构 /
`check_typography.py` 排版 / `check_template_conformance.py` 模板一致性，可经 `ppts_qc`
一次跑完）→ 渲染视觉门（PPTX → PDF → PNG 逐页复核，`ppts_render` 返回 pdf/png 路径）→
缺陷门；交付级任务不得跳过；交付包含 `.pptx` + `.pdf` 成对产物。

Engine: the public `pptx-designer` Python library. A seven-step
design-director workflow with a three-layer gate before delivery — machine
checks (structure / typography / template conformance), page-by-page render review,
and a defect gate.
Deliverables pair the `.pptx` with a `.pdf` copy. Three modes: Build Mode
(element-level control), FreeStyle (fast path), and VI Build (enterprise
template compliance).

### 2. HTML 在线演示 / HTML presentations（skills/ppts-html）

单文件自包含 HTML，浏览器直接打开即交付。11 种形态 / 11 forms:

| 形态 Form | 目录 | 适用 |
|---|---|---|
| 翻页演示 Slide deck | `skills/ppts-html/forms/slide-deck` | 视频科普、技术讲解、教学 |
| 流程原理图 Flowchart | `skills/ppts-html/forms/flowchart` | 教育/科普流程与模型原理（AI/ML 子集） |
| 协议可视化 Protocol viz | `skills/ppts-html/forms/protocol-viz` | TCP/IP、TLS 等协议结构与交互 |
| 工程架构图 Arch diagram | `skills/ppts-html/forms/arch-diagram` | 架构/时序/状态机/数据流，可导出 PNG/SVG/GIF/WebM |
| 3D 卡片剧场 Card theater | `skills/ppts-html/forms/card-theater` | 叙事式分步讲解、模式对比 |
| 手写笔记 Scholar notes | `skills/ppts-html/forms/scholar-notes` | 手写本风格学习笔记 |
| 电影化分镜 Video shots | `skills/ppts-html/forms/video-shots` | 成片级分镜演示（双角色立绘体系） |
| 手机系统 UI Phone UI | `skills/ppts-html/forms/phone-ui` | 把产品做成「真手机录屏」演示 |
| 滚动叙事长页 Scroll story | `skills/ppts-html/forms/scroll-story` | 阅读型深度内容（年报/复盘/长文），sticky 章节 + 滚动驱动 |
| 数据看板 Data dashboard | `skills/ppts-html/forms/data-dashboard` | KPI 同屏态势、手写 SVG 图表、筛选切换 |
| 课堂互动答题 Interactive quiz | `skills/ppts-html/forms/interactive-quiz` | 作答状态机、即时反馈与计分、键盘操作 |

交付红线：零外链（仅 Google Fonts 渐进增强）、图形用 CSS/SVG、图标一律内联 SVG。
含 CDN 的示例资产（card-theater / protocol-viz 部分 demo）标为「仅参考」，交付前须内联化或改用合规基座；
`node skills/ppts-html/scripts/qc_html.js <页面.html>` 零依赖质检（外链 / emoji 图标 / 溢出重叠 / reduced-motion）。
新形态以「内联 JSON 数据块 + 渲染器」组织内容，并实现 `window.__ppts` 导出协议（逐页截图 / 多页导出）。

### 3. 参考图重建 / Reference rebuild（skills/ppts-rebuild）

用户给截图 / 参考图说「复刻成可编辑 PPT」：元素盘点（文本/形状/图表/位图
分类处置）→ Build Mode 原生重建 → 渲染并排对比 → **逐元素对账**（最多三轮
修订）。照片/logo 裁剪嵌入、图标图表原生重绘；整页贴图是底线违例。

Given a screenshot or reference image, the rebuild line recreates it as a
natively editable slide: element inventory → Build Mode rebuild → side-by-side
render compare → per-element audit (up to three revision rounds). Photos/logos
are cropped in; icons and charts are redrawn natively — full-page pasted images
are a hard violation.

## 效果展示 / Showcase

以下均由本插件技能线实际生成（源文件在 [`demos/`](demos/) ，clone 后直接用浏览器打开即可体验；
PPTX 样例可用 [`demos/build-pptx-demo.py`](demos/build-pptx-demo.py) 本地重放）。
All demos below were generated by this plugin's skill lines (open the files under
[`demos/`](demos/) in a browser; replay the PPTX sample locally with `demos/build-pptx-demo.py`).

**HTML 线 / HTML line**

| 翻页演示 Slide deck（warm-paper 报纸风） | 手写笔记 Scholar notes |
|---|---|
| ![slide-deck demo](docs/screenshots/demo-slide-deck.png) | ![scholar-notes demo](docs/screenshots/demo-scholar-notes.png) |
| **3D 卡片剧场 Card theater（coverflow）** | |
| ![card-theater demo](docs/screenshots/demo-card-theater.png) | |

**PPTX 线 / PPTX line**（Build Mode + 渲染验收 / Build Mode with render review）

| 关键数字页 KPI | 验收闭环页 Review loop |
|---|---|
| ![pptx kpi demo](docs/screenshots/demo-pptx-kpi.png) | ![pptx flow demo](docs/screenshots/demo-pptx-flow.png) |

## 原生工具 / Native tools

| 工具 | 作用 |
|---|---|
| `ppts_check` | 环境自检：Python ≥3.10 / pptx-designer（≥1.0.0b11 版本门）/ 渲染链（soffice + pdftoppm） |
| `ppts_render` | PPTX → PDF → PNG 渲染验收（跨平台；Win COM 可选加速路径见脚本） |
| `ppts_templates` | 查询用户模板库与生成偏好（`list` 精简投影 / `detail` 按名称取单条，内置模板返回 pack：layouts + thumb + frameworkSlots + samples / `history` 生成画像 / `recommend` 按场景·行业·受众·明暗推荐内置包） |
| `ppts_contract` | 读取/物化用户模板排版契约（仅未转换的上传模板；`levels[]`：role/字体/字号/行距/颜色）；`status=free` 表示用户已选择自由设计（不套模板层级规则） |
| `ppts_job` | 流水线工单桥：`action=plan` 提交逐页规划+视觉方向（G1 前置）、认领/完成/失败/重试工单、登记产物、读取 Job 与 nextAction |
| `ppts_task` | 历史任务状态桥（旧 task 兼容）：上报阶段、提交大纲、登记产物、请求补充、记录失败 |
| `ppts_qc` | 一次跑完结构 / 排版 / 模板一致性三道机检，返回逐项 checks + blockers + 报告路径（`qc-blocked` 表示未通过） |
| `ppts_speaker_notes` | 把逐页备注写入 PPTX（复用 add_speaker_notes.py），返回产物路径与写入页数 |
| `ppts_theme` | 由品牌色 / 行业 / 情绪生成与 themes/*.tokens.json 同 schema 的主题 token，正文 ≥4.5、大字 ≥3 对比度自动校正 |
| `ppts_icons` | 内置 Lucide 图标库检索（231 个，中英文别名），返回可直接内联的 SVG 字符串 |

生成主体由技能编排（agent 直跑 Python / 写 HTML），host 侧零本地服务、
零端口占用（仅插件自有设置页通道 `/super-ppts/*`，带信任围栏）。
全部工具声明 `host: independent`，成功返回值经无损净化并与 output.schema 对齐（DSH 0.4 输出契约），
失败统一 `{ok:false, code, message}`（bad-args / not-found / state-conflict / missing-dependency / qc-blocked …）。

### 流水线加固（v2.1）

- **闸门顺序与交付完整性**：G0→G5 顺序由 `jobs.ts` 强制（乱序批准/驳回拒绝）；G1 必须先经 `ppts_job action=plan` 提交规划；G4 必须有宿主渲染（PPTX 的 PDF+逐页 PNG）或 HTML 截图证据才能批准；G5 校验最新主产物 sha256 与证据新鲜度，并生成 `delivery/manifest.json`。已交付 Job 不可修改。
- **用户闸门只经面板**：`gates.approve` / `gates.reject` / `contracts.set` / `repairs.reset` 需要每进程 UI token（`ui.session` 领取后随 `x-super-ppts-ui-token` 发送）；公开 JSON API 已移除 `gates.record` 与 `artifacts.add`，机器门仅宿主 QC 写入。
- **分格式 QC**：PPTX 无论内置/无模板/自由设计都跑结构 + 通用排版门（字号下限 8pt）；用户模板严格模式再加模板一致性门。HTML 走文件存在/文档结构/单文件自包含静态门 + 截图。报告按 `r<revision>-<sha12>-<hash|generic>` 分目录并绑定产物/契约 hash。
- **模板契约可裁决**：模板解析 missing/ambiguous 时 G3 标 `actionRequired=contract`（不派 builder 修复循环）；面板可重新解析、手动填写层级规则 JSON、或选择自由设计。契约变化会让同模板未交付 Job 的 G3–G5 证据失效并重置修复轮次。
- **闭环与可观测**：Job 详情每 3 秒轮询；面板展示逐页规划、契约状态/编辑、交付清单路径；失败工单可重试，blocked 可“开始新一轮修复”。
- **客户端单一真源**：`src/client/client.js` 是唯一手写真源，`npm run build` 同时编译 host 并复制生成 `lib/client.js`；`tests/client-build.test.mjs` 与 smoke 校验字节一致。

Generation is orchestrated by the skills (the agent runs Python / writes
HTML directly); the host side runs zero local services and listens on no
ports (only the plugin's own settings-page channel `/super-ppts/*` behind
a trust fence).

## 模板 2.0：模板包 + 版式库 + 宿主生成管线（v2.3.0 / v2.3.1）

模板从「方向元数据 + 缩略图」升级为**模板包**——模板是数据，LLM 只填槽位，几何由规则引擎算：

```
skills/ppts-pptx/assets/
├── themes/<id>.tokens.json        # 唯一真源：语义色/字体/字号阶梯/装饰/框架页/样例
├── builtin/<id>/                  # 模板包（由 scripts/build-builtin-templates.py 从 token 生成）
│   ├── base.pptx                  # 母版(theme 槽位写穿) + 封面/章节/封底/chrome 参考页
│   ├── context.json               # 审校版 design_context（框架槽位 + atom_styles + 固定层 + 锁）
│   ├── meta.json  thumbs/*.jpg  gate-report.json
├── builtin/index.json             # 面板与 ppts_templates 的索引（ppts-builtin/2.0）
├── layouts/core/*.json            # 核心版式库：26 版式 / 18 family（slots 契约 + atoms 骨架）
├── builtin/<id>/layouts/*.json    # 模板特色页：每基包 3 个（共 63 个）+ samples.json（包内样例）
└── layouts/samples.json           # 每版式上限样例（LLM few-shot + 质量门）
```

- **薄层** `skills/ppts-pptx/ppts_vi/`：引擎兼容封装（`pptx-designer >= 1.0.0b11`）、版式展开器（21 种宏组件 → 原生原子）、预算（schema 级 + CJK 几何估算）、路由（goal→family 查表 + variant 轮换）、builder（框架页克隆原型 + 内容页原子构建计划 + StructuralQA）、模板包加载、变体派生（`variants.py`：3 颜色 + 7 行业，对比度自动校正）。
- **231 套外观**：21 基模板 + 63 颜色变体（深浅反相 / 强调色旋转 / 柔和版）+ 147 行业变体（金融/科技/教育/政务/医疗/消费/制造）；变体复用基包版式，只换主题 token，各带封面缩略图，版式缩略图路由回退基包。2.3.3 新增 5 个基包：咨询/解决方案报告、年度报告、述职竞聘/年终总结、销售方案、作品集；新增 7 个核心版式（漏斗、金字塔、路线图/甘特、SWOT、人物卡、引用墙、代码块）。
- **构建**：`<引擎解释器> scripts/build-builtin-templates.py [--only <id>] [--variants|--variants-only] [--no-thumbs] [--check-only] [--thumbs-only]`；基包 8 门、变体 light 门；**fail-closed**：门或缩略图失败的包不入 index 且退出码 1（`--no-thumbs` 只看门）；缩略图需 soffice + pdftoppm（Windows 会探测 `%LOCALAPPDATA%\LibreOffice` 与 WinGet Poppler）。
- **CLI**：`vi_build.py --pack <包> --outline <json> --output <pptx> [--report <json>] [--lenient] [--check-only]`；strict 模式预检不过（Needs-Revision）不落盘并给逐页 fix 提示。
- **构建质量门**（8 道，`scripts/build-builtin-templates.py`）：coverage / contrast（≥4.5，未取整判定）/ theme 槽位 / ids 一致 / 上限样例渲染 0 fatal 0 warning / 下限渲染 / 框架页 / 样例文字不泄漏。
- **宿主管线**：内置包 Job 在 G1 批准后由宿主跑 `vi_build.py`（strict）→ 报告进 G2/G3 闸门；NEEDS_REVISION 自动派修复工单（≤3 轮）；PASS 后正常模式停在 G4 等视觉验收，**快速模式**（`Brief.fastMode`，面板开关）自动批准 G4→G5 交付。
- **面板**：逐版式预览、四维筛选（行业×风格×颜色×场景，优先读包的 `industries/styles/colorBucket/tone` 字段，旧包回落词表）、深浅色/引擎版本徽标、快速模式开关、Job 详情报告区。
- **兼容**：未转换的用户上传模板仍走 VI Build 契约路径（`ppts_contract`）；Build Mode 自由构图继续作为特色页兜底。

### 用户模板包（User Packs，v2.3.1）

内置包之外，用户也可以有**自己的模板包**——同一套 `vi_build` 管线、同样的槽位/预算/StructuralQA 闸门：

- **Copy to custom（复制为自定义）**：模板选择器内置卡片点「复制为自定义」（或设置页「自定义模板包」里选内置模板复制）→ 生成 `user-packs/copy-<短名>-<4hex>/`；复制 `base.pptx / context.json / layouts（含变体继承的基包特色页）/ samples / thumbs`，meta 记 `copiedFrom`；可继续在审校视图里改色/改字体/改槽位。
- **上传模板 → 转为模板包**：设置页上传模板行点「转为模板包」（`packs.fromTemplate`）→ `user-packs/up-<6hex>/`。转换器（`ppts_vi/userpack.py` + `scripts/user_pack.py`）自动：
  - 推断调色板（背景/表面/墨色/弱化色/边框/强调色/`accent-text`/`on-primary`/成功/警示/危险，全部按 ≥4.5 对比度校正）、深浅色、标题/正文字体；
  - 识别框架页（首张 cover、末张 closing、最稀疏大字中间页 section），每个非空文本框 → 槽位（`shape_index/object_id/bounds/font_size/max_chars/required`，严格文本契约）；
  - 追加 chrome 页码固定层参考页；生成 3 张框架页缩略图（soffice + pdftoppm，best-effort）。
- **审校视图（Review UI）**：设置页「自定义模板包」→「审校」：名称/描述、10 个语义色色块+hex、对比度逐项 PASS/WARN（≥4.5）、heading/body/cjkFallback 字体、锁（`colors.background / typography / colors.accent`）、框架页缩略图与槽位（name / maxChars / required 可编辑，fontSize / 原文 placeholder 只读）、页眉槽位只读；「保存」→ `packs.patch`（只改 context.json/meta.json 与 atom_styles），「校验」→ `packs.verify`（真实框架页小样构建 + StructuralQA）。**改色/字体只影响新生成的内容页；框架页原型（base.pptx）保持不变**；typography 锁定后不再应用平台字体覆盖。
- **同一管线**：用户模板包任务 = `brief.templateId=<user pack id>` + `brief.templateSource='custom'`。宿主 G1 后对 custom pack 跑同一 `vi_build.py`（G2/G3 闸门、NEEDS_REVISION 修复工单、快速模式自动批 G4/G5）；缺包时 G3 显式阻断为 environment。Agent 经 `ppts_templates`：`list` 含 `userPacks`，`detail` 按包 id/名称返回 `template(source=user, kind=custom-pack) + pack + path`。
- **存储与 API**：`<DSH_HOME>/super-ppts/user-packs/<id>/`；API `packs.list / get / copyBuiltin / fromTemplate / patch / verify / delete`（`/super-ppts/api/*`）；缩略图 `GET /super-ppts/user-packs/thumb/<id>/<name>.jpg`（auth=required + 白名单，插件路由共 8 条）。
- **CLI**：`<引擎解释器> skills/ppts-pptx/scripts/user_pack.py copy|convert|review|patch|verify`（stdout 末行 JSON；退出码 0/2/1）。
- **测试**：`tests/user-packs-host.test.mjs`（21）、`tests/python/test_user_pack.py`（5）、`tests/client-browser.test.mjs` +5 审校/Copy-to-custom 用例。

## 用户模板库与生成偏好 / User templates & preferences

Web 设置页新增「演示文稿 / Presentations」菜单项：

- **上传模板**：选择 .pptx（默认 ≤100 MB，可经 `cordis.yml` patch
  `uploadLimitMb` 调整），命名（唯一）+ 可选描述；支持重命名 / 改描述 /
  设为默认 / 删除。
- **生成偏好**：默认交付形态（每次询问 / PPTX / HTML）、渲染验收策略
  （仅交付级 / 每轮 / 关闭）、输出目录、风格偏好备注——与模板库一起经
  `ppts_templates` 打包提供给 Agent，影响每次 PPT 制作。
- **内置模板库**：21 个设计方向（经营/发布/技术/教学/路演/周报/营销/大屏/极简/学术/编辑/医疗/政务/电商/ESG/工程 + 2.3.3 新增咨询报告/年度报告/述职竞聘/销售方案/作品集），**全部为模板包 2.0**：每个带 base.pptx 母版、审校 context.json、26 个核心版式 + 3 个模板特色页（如结论+三信号、三层架构框图、增长曲线、战报大数字、举措成效对照…）与 32 张逐版式缩略图；再由 `variants.py` 派生 10 个变体/方向（3 颜色变体 + 7 行业变体）= **231 套可用外观**（21 基包 + 63 个颜色外观 + 147 个行业外观），变体继承基包特色页。agent 经 `ppts_templates` 取 pack 全量（layouts / frameworkSlots / samples）或 `recommend` 推荐；面板可「预览版式」并四维筛选（行业×风格×颜色×场景）。
- **转为模板包 / 审校**（v2.3.1）：每个上传模板行有「转为模板包」按钮（转换后进审校视图）；设置页另有「自定义模板包」分组（列表 / 从内置复制 / 审校 / 删除）。选择器把自定义模板包放在「我的模板」组里（徽标「自定义模板包」），选中即 `templateSource=custom`。
- **对话调用**：上传命名后，直接说「按模板 <名称> 制作」，Agent 查询
  `ppts_templates` 拿模板路径与偏好，按 VI Build 模板化路径生成。

数据落盘 `~/.dsh/super-ppts/`（`templates/<id>.pptx` + 原子写
`registry.json`），不进模型上下文的只有模板二进制本身。

A "Presentations" entry in the web settings lets users upload .pptx
templates (named, unique), mark a default, and set generation preferences;
the agent resolves them by name via the `ppts_templates` tool when asked
to "use my template <name>".

## 演示任务数据面 / Presentation task surface

新流水线数据落在 `<QILIN_HOME|DSH_HOME>/super-ppts/jobs/`（`<jobId>/job.json` + artifacts + materials + qc）；旧任务兼容保留在 `super-ppts/tasks/`，只在「历史任务」中只读打开。旧任务数据形态：
`index.json` 存列表所需轻量字段（**无损缓存**——磁盘任务目录才是真源，缺失 /
损坏 / 条目不足时自动重建），`<taskId>/task.json` 存详情（含事件流与产物引用），
`<taskId>/outline-vN.json` 存每次大纲版本，`<taskId>/materials/` 存本次素材。
活跃任务由面板按 3 秒轮询刷新，终态即停；不新增事件流服务、不监听新端口。

host 侧 HTTP 面（沿用 `/super-ppts` 信任围栏与 `{ok,value}` 信封）：

| 路由 | 作用 |
|---|---|
| `POST /super-ppts/api/tasks.list` | 任务列表（可按状态 / 工作区筛选） |
| `POST /super-ppts/api/tasks.get` | 任务详情（含大纲、产物、事件） |
| `POST /super-ppts/api/tasks.create` | 创建任务 |
| `POST /super-ppts/api/tasks.update` | 改标题 / 推进状态 / 绑定会话 |
| `POST /super-ppts/api/tasks.delete` | 删除任务记录与任务目录（不删产物文件） |
| `POST /super-ppts/api/tasks.outline` | 保存大纲（版本自增） |
| `POST /super-ppts/api/tasks.confirmOutline` | 确认大纲版本（版本不符即拒绝） |
| `POST /super-ppts/api/tasks.materialDelete` | 删除单个素材（失败素材可删后继续） |
| `POST /super-ppts/api/tasks.materialStatus` | 回报素材读取结果（ready / error） |
| `POST /super-ppts/tasks/upload?taskId=&name=` | 素材流式上传落盘到任务目录 |

Task data lives under `<QILIN_HOME|DSH_HOME>/super-ppts/tasks/`; the routes above mirror the
template store's trust fence and envelope conventions.

## 环境要求 / Requirements

- **PPTX 线**：Python ≥ 3.10 + pip（`pptx-designer >= 1.0.0b11` 由编译桥自动安装 / 升级；模板 2.0 的 VI Build 子系统所需）；`--ensure-deps` 同时把可选 `playwright`（HTML 快照/帧捕获）装入专属 venv（失败仅 WARN）；
- **Windows**：引擎 venv 解释器为 `~/.dsh/venvs/dsh-super-ppts/Scripts/python.exe`（POSIX 为 `bin/python`，宿主按平台解析）；子进程 Python 强制 UTF-8 输出，`ppts_*` 报告与契约里的中文不乱码；缩略图/渲染链会探测用户目录下的 LibreOffice 与 WinGet Poppler。
  G4 渲染证据需要 LibreOffice（soffice）+ poppler（pdftoppm），缺失会在 G4 显式阻断而不是静默放行——
  macOS `brew install --cask libreoffice poppler`。
  PPTX line: Python ≥ 3.10 with pip (`pptx-designer` auto-installed);
  G4 render evidence requires LibreOffice + poppler.
- **HTML 线**：现代浏览器即可；G4 截图证据需要 Playwright CLI（`playwright screenshot`，优先 Chrome channel）或 macOS Chrome headless；
  也可用 `SUPER_PPTS_PLAYWRIGHT=/path/to/playwright` 指定可执行文件。`ppts_check` 的 playwright 探测同时看系统解释器与专属 venv；
装在 venv 时用 `~/.dsh/venvs/dsh-super-ppts/bin/python skills/ppts-pptx/scripts/html_capture.py`（Windows 为 `~/.dsh/venvs/dsh-super-ppts/Scripts/python.exe`；未下载 chromium 时走系统 Chrome/Edge channel）。
  HTML line: any modern browser; G4 screenshot evidence needs Playwright CLI or macOS Chrome headless.
- **浏览器测试（dev）**：`pnpm install` 后 `npm run test:unit` 会跑 Playwright + React 的 `tests/client-browser.test.mjs`（找不到 Playwright 模块时自动 skip；可用 `PLAYWRIGHT_MODULE` 指定 ESM 入口）。
- 全平台可用（macOS / Linux / Windows）；平台差异由脚本内探测处理。

## 目录结构 / Layout

```
dsh-super-ppts/
├── package.json          # dsh manifest（bundle patch + client inject[web]）
├── cordis.patch.yml      # 插件注册 patch
├── src/                  # 源码（Host 壳 index/tools + templates/routes/jobs/job-qc/userpacks/qc/render；client/client.js 为客户端唯一手写真源）
├── lib/                  # 构建产物：tsc 编译 host；client.js 由 scripts/build-client.mjs 从 src/client/client.js 复制生成
├── scripts/              # 冒烟测试 / 客户端构建 / 镜像同步（不随 npm 发布）
├── compiler/build_pptx.py        # pptx-designer 编译桥（--check/--ensure-deps/--run/--quick；含引擎最低版本门）
├── scripts/build-builtin-templates.py  # 模板包构建器 + 8 道质量门 + 自动缩略图
├── demos/                # 实机样例（README 展示图的源文件 + PPTX 生成脚本）
├── release/              # 版本发布说明（每版本一份：新增/变更/修复/删除）
└── skills/
    ├── ppts-pptx/        # PPTX 交付线（SKILL.md + references + 机检/渲染/切换/备注/版式预览脚本）
    │   ├── ppts_vi/      #   模板 2.0 薄层（engine/layouts/budget/router/builder/pack/qc/theme/basepainter/userpack）
    │   ├── assets/themes/   # 主题 token（唯一真源）
    │   ├── assets/builtin/  # 模板包（base.pptx + context.json + thumbs + index.json）
    │   ├── assets/layouts/  # 核心版式库（19 版式 / 14 family）+ samples.json
    │   └── scripts/user_pack.py  # 用户模板包 CLI（copy/convert/review/patch/verify；数据落 <DSH_HOME>/super-ppts/user-packs/）
├── ppts-html/        # HTML 交付线（入口 + forms/ 11 形态 + 导出/质检脚本）
    ├── ppts-rebuild/     # 参考图重建线（元素盘点 → 原生重建 → 逐元素对账）
    └── shared/           # 双线共享设计 token（含 CJK 排版红线）
```

## 致谢 / Credits

- [PPT-Design-Skill](https://github.com/z953218350) — PPTX 设计方法论底料（MIT）
- [KAnimation](https://github.com/z953218350) — 8 个 HTML 形态技能底料（MIT）；
  其中 scholar-notes © UncleCheng（MIT）、arch-diagram 基于
  tt-a1i/Archify（MIT，原 Cocoon-AI/architecture-diagram-generator，MIT）
- [dsh-np-ppt](https://github.com/z953218350/dsh-np-ppt) — dsh 插件工程形态参考

以上素材均已按本插件架构重构（原目录结构不保留）；各素材 LICENSE 随对应
目录分发。All upstream material was re-architected for this plugin; licenses
ship alongside the respective directories.

## License

MIT
