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
- **v2.2.0 兼容目标**：仅承诺 DSH 0.3.0-rc.2+ 的 0.3 线；QiLin 通道与 manifest 仍保留，
  但 `engines.dsh` 收紧后旧 QiLin 引擎可能拒绝加载，本轮未做 QiLin 回归验证。

## 宿主兼容与契约声明（v2.2.0 起）

- **目标宿主**：**DSH 0.3.0-rc.2 及以上 0.3 线**（`0.3.x`）。`package.json` 显式声明
  `engines.dsh = "^0.3.0-rc.2"`（DSH 0.2.1-alpha.3+ 的兼容门以 `engines.dsh` 为唯一判定），
  `peerDependencies` 中五条 DSH 包范围同步收紧为 `>=0.3.0-rc.2 <0.4.0`。
  0.1.x / 0.2.x 不再在本插件的兼容承诺内；`qilin` 通道保留但本轮未在 QiLin 引擎上验证。
- **WebServer 认证准入**：自 DSH 0.2.2-rc.2 起 `webServer.register` 的 `auth` 默认 `required`。
  插件 7 条 `/super-ppts/*` 路由（api / upload / jobs upload / tasks upload / thumb / builtin-thumb）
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
  验证 7 条路由在无 Peer 时都被真实准入判为 `deny 503`（无桌面运行时自动 skip）；
  `tests/client-browser.test.mjs` 在真实 Chrome+React 中验证 meta 样式文本与宿主样式复用。
- **PPTX 编译链的 python 依赖**（pptx-designer）由 `--ensure-deps`
  现场安装（pip --user，PEP 668 时落 venv），与插件包的 profile
  安装图无关。

## 三条交付线 / Three delivery lines

### 1. 可编辑 PPTX / Editable PPTX（skills/ppts-pptx）

引擎为 PyPI 公共库 `pptx-designer`。设计导演七步工作流：Brief 契约 →
视觉预检 → 页面规划 → 视觉方向锁定 → 生成路径（Build Mode / FreeStyle /
VI Build 企业模板）→ 构建检视循环 → 用户确认。交付前过**结构机检 + 渲染
验收**双重门（validate_pptx.py 容器/引用闭包/内容 QA；PPTX → PDF → PNG
逐页视觉复核），交付级任务不得跳过；交付包含 `.pptx` + `.pdf` 成对产物。

Engine: the public `pptx-designer` Python library. A seven-step
design-director workflow with a dual gate before delivery — structural
validation (container/closure/content QA) plus page-by-page render review.
Deliverables pair the `.pptx` with a `.pdf` copy. Three modes: Build Mode
(element-level control), FreeStyle (fast path), and VI Build (enterprise
template compliance).

### 2. HTML 在线演示 / HTML presentations（skills/ppts-html）

单文件自包含 HTML，浏览器直接打开即交付。8 种形态 / 8 forms:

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
| `ppts_check` | 环境自检：Python ≥3.10 / pptx-designer / 渲染链（soffice + pdftoppm） |
| `ppts_render` | PPTX → PDF → PNG 渲染验收（跨平台；Win COM 可选加速路径见脚本） |
| `ppts_templates` | 查询用户模板库与生成偏好（设置页维护的数据；`list` 全量 / `detail` 按名称取单条 / `history` 生成画像——常用形态/模板/风格与大纲返工率，Brief 确认时作默认值提案） |
| `ppts_contract` | 读取/物化用户模板排版契约（levelRules：role/字体/字号/行距/颜色）；`status=free` 表示用户已选择自由设计（不套模板层级规则） |
| `ppts_job` | 流水线工单桥：`action=plan` 提交逐页规划+视觉方向（G1 前置）、认领/完成/失败/重试工单、登记产物、读取 Job 与 nextAction |
| `ppts_task` | 历史任务状态桥（旧 task 兼容）：上报阶段、提交大纲、登记产物、请求补充、记录失败 |

生成主体由技能编排（agent 直跑 Python / 写 HTML），host 侧零本地服务、
零端口占用（仅插件自有设置页通道 `/super-ppts/*`，带信任围栏）。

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

## 用户模板库与生成偏好 / User templates & preferences

Web 设置页新增「演示文稿 / Presentations」菜单项：

- **上传模板**：选择 .pptx（默认 ≤100 MB，可经 `cordis.yml` patch
  `uploadLimitMb` 调整），命名（唯一）+ 可选描述；支持重命名 / 改描述 /
  设为默认 / 删除。
- **生成偏好**：默认交付形态（每次询问 / PPTX / HTML）、渲染验收策略
  （仅交付级 / 每轮 / 关闭）、输出目录、风格偏好备注——与模板库一起经
  `ppts_templates` 打包提供给 Agent，影响每次 PPT 制作。
- **内置模板库**：16 个设计方向（经营/发布/技术/教学/路演/周报/营销/大屏/极简/学术/编辑/医疗/政务/电商/ESG/工程），面板缩略图是随包样例 deck 的真实首页截图，卡片「预览样例」可翻阅完整 4 页样例；agent 侧经 `ppts_templates` 获取方向元数据与生成偏好。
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

- **PPTX 线**：Python ≥ 3.10 + pip（`pptx-designer` 由编译桥自动安装）；
  G4 渲染证据需要 LibreOffice（soffice）+ poppler（pdftoppm），缺失会在 G4 显式阻断而不是静默放行——
  macOS `brew install --cask libreoffice poppler`。
  PPTX line: Python ≥ 3.10 with pip (`pptx-designer` auto-installed);
  G4 render evidence requires LibreOffice + poppler.
- **HTML 线**：现代浏览器即可；G4 截图证据需要 Playwright CLI（`playwright screenshot`，优先 Chrome channel）或 macOS Chrome headless；
  也可用 `SUPER_PPTS_PLAYWRIGHT=/path/to/playwright` 指定可执行文件。
  HTML line: any modern browser; G4 screenshot evidence needs Playwright CLI or macOS Chrome headless.
- **浏览器测试（dev）**：`pnpm install` 后 `npm run test:unit` 会跑 Playwright + React 的 `tests/client-browser.test.mjs`（找不到 Playwright 模块时自动 skip；可用 `PLAYWRIGHT_MODULE` 指定 ESM 入口）。
- 全平台可用（macOS / Linux / Windows）；平台差异由脚本内探测处理。

## 目录结构 / Layout

```
dsh-super-ppts/
├── package.json          # dsh manifest（bundle patch + client inject[web]）
├── cordis.patch.yml      # 插件注册 patch
├── src/                  # 源码（Host 壳 index/tools + templates/routes/jobs/qc/render；client/client.js 为客户端唯一手写真源）
├── lib/                  # 构建产物：tsc 编译 host；client.js 由 scripts/build-client.mjs 从 src/client/client.js 复制生成
├── scripts/              # 冒烟测试 / 客户端构建 / 镜像同步（不随 npm 发布）
├── compiler/build_pptx.py        # pptx-designer 编译桥（--check/--ensure-deps/--run/--quick）
├── demos/                # 实机样例（README 展示图的源文件 + PPTX 生成脚本）
├── release/              # 版本发布说明（每版本一份：新增/变更/修复/删除）
└── skills/
    ├── ppts-pptx/        # PPTX 交付线（SKILL.md + references + 机检/渲染/切换/备注/版式预览脚本）
    ├── ppts-html/        # HTML 交付线（入口 + forms/ 8 形态 + 导出脚本）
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
