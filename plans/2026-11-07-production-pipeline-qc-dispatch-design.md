# dsh-super-ppts 制作流水线、QC 闸门与派单设计

日期：2026-11-07
状态：待用户评审
范围：PPTX / HTML 两条交付线的「一次制作」全流程；本期以模板字号一致性为第一优先级。

## 1. 摘要

把现在的「面板发起、聊天执行、Agent 自觉上报」改造成「工单驱动、宿主验收、闸门阻断」的流水线：

- 任务从表单升级为 Job（一次制作），带工件、revision、事件流；
- 6 个阶段、6 个闸门，机器能判定的全部由宿主判定，用户只做审美与交付批准；
- 模板规范在生成前物化为结构化契约，生成脚本必须消费契约，生成后逐层级机检；
- 模板一致性门失败 → 自动修复 ≤3 轮 → 仍失败进入人工纠正门（上传纠正版、重检），**MUST 规则不允许放行**；
- 派单采用单会话 + 工位工单队列（A 方案），工单有 owner、依赖、验收标准、交接单；
- 用户可见的交付物必须 100% 通过全部门禁；「一次过门率」作为优化指标持续提升。

## 2. 背景

### 2.1 现状

- 面板：sidebar.panellist → main keyed 任务面板，顶部「新建/最近」，详情按状态落大纲/进度/结果三视图（[lib/client.js](../lib/client.js) 1472-1709）。
- 执行：新建任务落盘后把 Brief 投进聊天会话，Agent 通过 `ppts_task` 自报 stage/outline/artifact/done（[lib/tools.js](../lib/tools.js) 439-470）。
- 状态：creating / waiting-launch / analyzing / waiting-outline / needs-input / building / reviewing / completed / failed / cancelled（[lib/tasks.js](../lib/tasks.js) 28-39）。
- 现有 QC：`validate_pptx.py`、`check_typography.py`、`template_spec.py`、`render_pptx.py` 都有三态报告 + `--json` + 退出码，但只写在 SKILL.md 里靠 Agent 自觉；任务态没有验收证据。

### 2.2 实机问题：模板字号不落实

用户上传带字号规范的模板，交付物字号不对；需要再次强调、人工修改后才「参考完成」。

复现（/usr/bin/python3 + python-pptx，spec 为标题 18pt / 正文 12pt）：

| 实际 | 现有 `check_typography --spec` 结果 |
|---|---|
| 标题 28pt / 正文 20pt | `exit 0`；字号偏差只有 WARN |
| 标题 12pt / 正文 18pt（层级颠倒） | `exit 0`；PASS「仅用 [12.0, 18.0]」 |

### 2.3 根因

1. Brief 只带模板 id/name/source，分层规则不进入任务（[lib/client.js](../lib/client.js) 1770-1775）。
2. `constraints` 是模板描述 + 风格备注的散文拆句，不是模板文件解析结果（[lib/tools.js](../lib/tools.js) 170-182）。
3. 真正的规范解析（`template_spec.py`）只有 Agent 自愿执行，产出不落盘、不进交接、不传给生成脚本。
4. 现有排版门只比较「字号集合 ⊆ 规范集合」与最小字号，不做层级归属，不查上限；解析不到字号只 WARN（[skills/ppts-pptx/scripts/check_typography.py](../skills/ppts-pptx/scripts/check_typography.py) 89-165）。
5. 完成无前置：`done` 不要求机检证据，artifact 不校验文件存在（[lib/tools.js](../lib/tools.js) 399-409、349-358）。
6. 人工纠正没有入口：结果页是终态，用户改完文件无法回检、无法升版本。

## 3. 目标与非目标

### 3.1 目标

- 一次制作的全过程在面板内可见、可操作、可追溯：阶段、工单、工件、闸门、证据。
- 模板规范从「提示词」变成「契约 + 机器门」：生成前可见、生成中消费、生成后逐层级阻断。
- 所有已知失败模式（结构、占位符、字体、字号、层级、渲染、交付登记）都有机器门或明确的人工门。
- 交付物 100% 通过全部门禁；未过门的产物不可能被标记为 delivered/completed。
- 自动修复优先，人工纠正兜底；Agent 不能给自己发合格证。

### 3.2 非目标

- 不做多工位独立会话（B 方案列为后续演进）。
- 不做多用户/权限系统；仍是单用户本地面板。
- 不重写现有 PPTX/HTML 技能；在技能之上加契约与门。
- 不为内置模板造 .pptx 基底；内置模板仍走设计指引 + 通用排版门。

### 3.3 反目标

- 「有闸门但可一键放行」：MUST 规则不可放行。
- 「Agent 自报 has passed」：机器证据必须由宿主产生。
- 「过了门但产物不存在」：artifact 路径必须真实存在。
- 「失败静默」：任何阻断都要有结构化原因、责任阶段和下一步。

## 4. 已定决策

| ID | 决策 | 来源 |
|---|---|---|
| D1 | 模板 MUST 规则严格阻断：不通过不能交付，人工只能改文件后重检 | 用户 2026-11-07 |
| D2 | 执行模型 A：单会话 + 工位工单队列；B 多工位后续 | 本文建议，待评审 |
| D3 | QC 权威在宿主：机器检查由宿主执行，Agent 不能判定通过 | 本文 |
| D4 | 用户上传模板必须有模板契约；解析不出规则时禁止静默回落默认排版 | 本文 |
| D5 | 闸门批准只属于用户；Agent 只能提交工件、工单和修复 | 本文 |
| D6 | 本期每个 Job 串行执行工单；并行留给后续 | 本文 |
| D7 | 旧任务保持可读；新流程只对新任务启用 | 本文 |
| D8 | 默认节奏：机器门自动跑，Agent 工单在 Job 活跃且会话空闲时自动派发；用户门/人工纠正必须点击；v1 同时只自动推进一个 Job | 用户 2026-11-07 选择 A |
| D9 | 已交付 Job 不可变；要改就克隆为新 Job 重走全流程 | 本文 |
| D10 | HTML 线本期只做结构/截图门，逐层级 conformance 后续 | 本文 |

## 5. 方案总览

```
立项 G0 ──▶ 规划 G1 ──▶ 生成 G2 ──▶ 规范门 G3 ──▶ 视觉门 G4 ──▶ 交付门 G5
 用户        用户         机器          机器          用户          用户
 Brief       模板契约      产物存在      validate      PNG 全页       manifest
 验收表      页面规划      生成脚本      typography    用户确认      产物存在
 环境预检    视觉方向                    conformance                证据齐全
                                        │ 失败
                                        ▼
                                  自动修复工单 ≤3 轮
                                        │ 仍失败
                                        ▼
                                  人工纠正门 G3.5
                                  （下载/手工改/上传重检）
```

- 每个阶段产出一个或多个带 revision 的工件；闸门只认工件与证据。
- G3 是本期的核心：模板一致性由 `check_template_conformance.py` 逐层级判定。
- 自动修复与人工纠正都产生新 revision，旧版本标 stale；任何版本都必须重跑全部门。

## 6. 领域模型与存储

### 6.1 目录

```
<DSH_HOME>/super-ppts/jobs/<jobId>/
  job.json                 # 权威状态：stage/gates/currentWorkOrder/nextAction
  brief.json               # Brief + 验收表 R1..Rn
  plan.md                  # 页面规划 + 视觉方向
  template-contract.json   # 模板契约快照（引用模板 id + hash）
  outline-vN.json          # 页面大纲（已有能力，迁入 job）
  build/
    build.py               # 生成脚本（唯一可复现事实源）
    artifacts.json         # 本轮产物清单
  artifacts/
    deck-rN.pptx
    deck-rN.pdf
    index-rN.html
  qc/
    env-rN.json
    structure-rN.json
    typography-rN.json
    conformance-rN.json
    render-rN/             # PNG + render.log
  handoffs/
    ho-*.json
  workorders/
    wo-*.json
  events.jsonl             # 追加式事件
  delivery/
    manifest.json
```

### 6.2 Job

```json
{
  "schemaVersion": 1,
  "id": "job-xxxx",
  "title": "...",
  "format": "pptx | html",
  "stage": "brief|plan|build|conformance|visual|delivery|blocked",
  "status": "active|waiting-user|blocked|delivered|cancelled",
  "brief": {"topic": "...", "audience": "...", "pageCount": 12, "templateId": "tpl-x"},
  "templateContract": {"path": "...", "hash": "...", "status": "parsed|missing|stale"},
  "revisions": {"artifact": 2, "outline": 3},
  "gates": {"G0": {...}, "G1": {...}},
  "currentWorkOrderId": "wo-...",
  "nextAction": {"kind": "gate|workorder|manual|none", "targetId": "..."},
  "workspace": {"id": "...", "name": "...", "path": "..."},
  "sessionId": "session-...",
  "createdAt": "...", "updatedAt": "..."
}
```

### 6.3 Artifact

```json
{
  "id": "art-...",
  "kind": "pptx|pdf|html|png|report|script",
  "path": "绝对路径（必须在 job 目录内或用户模板目录内）",
  "revision": 2,
  "sha256": "...",
  "size": 12345,
  "status": "ready|stale|missing",
  "producedBy": "builder|host|user",
  "createdAt": "..."
}
```

规则：同名工件按 `kind+revision` 存储；新 revision 落盘后旧版标 stale；结果页默认展示最新 ready。

### 6.4 Gate

```json
{
  "id": "G3",
  "stage": "conformance",
  "status": "pending|ready|passed|approved|rejected|blocked",
  "checks": [
    {"id": "structure", "status": "PASS|WARN|FAIL", "reportPath": "qc/structure-r2.json"},
    {"id": "typography", "status": "PASS", "reportPath": "qc/typography-r2.json"},
    {"id": "conformance", "status": "FAIL", "reportPath": "qc/conformance-r2.json"}
  ],
  "blockers": [
    {"kind": "typography", "page": 3, "shape": "sp:title", "expected": "18pt 微软雅黑", "actual": "28pt 微软雅黑", "action": "rebuild"}
  ],
  "approvedBy": null,
  "approvedAt": null,
  "note": ""
}
```

- 机器门（G2/G3）由宿主根据报告计算：全部检查 PASS → `passed`，`approvedBy: "host:qc"`；任一 FAIL/UNVERIFIED → `rejected`。Schema 校验 + 路径存在校验后才写。
- 用户门（G0/G1/G4/G5）只能由用户动作批准（`approved`）；Agent 工具无批准权限。
- G4 ready 的前置是 G3 `passed`；G5 只接受全门 `passed/approved` 的 revision。
- G1 与现有大纲确认的关系：**不新增重复确认**。G1 含两个检查点——① 现有 `ppts_task action=outline` → `waiting-outline` → 用户确认（保留 confirmedOutlineVersion）；② 契约确认 + plan/视觉方向确认。两个都通过后 G1 才 `approved`；只确认大纲不构成 G1 通过。
- 严格阻断：G3 有 FAIL/UNVERIFIED 时，G4 不可进入，G5 不可交付；不存在 override 字段。

### 6.5 Work Order（工单）

```json
{
  "id": "wo-...",
  "jobId": "job-...",
  "role": "planner|builder|user",
  "stage": "plan|build|conformance|visual|delivery",
  "title": "...",
  "prompt": "自包含工单正文（含交接摘要与验收标准）",
  "inputs": [{"ref": "brief.json", "revision": 1}],
  "acceptance": ["逐条可判定"],
  "dependsOn": ["wo-..."],
  "status": "queued|running|done|failed|cancelled|blocked",
  "attempt": 1,
  "handoffId": "ho-...",
  "sessionId": "session-...",
  "createdAt": "...", "startedAt": "...", "finishedAt": "..."
}
```

规则：同一 Job 串行；依赖未完成不能开工；重复派单按 `jobId+stage+title` 去重；失败保留工单并记录原因。

### 6.6 验收表

`brief.json` 内嵌验收表，G0 由用户确认，G4/G5 逐条核对：

```json
{
  "requirements": [
    {"id": "R1", "text": "沉稳高级感", "evidence": "克制的色板、留白充足", "priority": "MUST", "pages": [1, 2]},
    {"id": "R2", "text": "讲清三段流程", "evidence": "一页可读的三阶段流程页", "priority": "MUST", "pages": [5]}
  ]
}
```

- 每条 MUST 必须有可观察证据与落点页；G1 检查「每条 MUST 至少映射一页」。
- G4 用户逐条确认；G5 manifest 记录未满足项（严格模式下不允许未满足 MUST 交付）。

### 6.7 事件

`events.jsonl` 追加 `job.created / workorder.created / workorder.claimed / workorder.done / artifact.registered / qc.ran / gate.ready / gate.approved / gate.rejected / repair.dispatched / manual.uploaded / delivered`。事件只追加，不修改。

## 7. 模板契约（Template Contract）

### 7.1 物化

- 模板上传/首次使用时，宿主执行：
  1. `template_spec.py <template.pptx> --json` → `levelRules/observed`；
  2. `template_thumbnails.py`（已有）生成版式缩略图；
  3. 归一化为 `template-contract.json`，记录 `sourceHash`（模板文件 sha256）。
- 同时合并模板描述与全局风格备注里的硬约束（沿用 `constraintsOf` 的拆句），逐条标 `source: "description" | "style-notes" | "file"`；与文件解析冲突时契约标 `ambiguous`，交用户裁决。
- 物化时机：上传时**异步 best-effort** 解析（不阻塞上传）；首次 `jobs.create` 时若仍 `pending`，先跑 G0 再解析。上传时 python 环境不可用 → 契约 `status: "pending"` 并把原因写进设置页；不标 `missing`、不静默回落。G0 通过后仍解析失败才转 `missing`，由 G1 处理。
- 缓存位置：`<STORE_ROOT>/template-contracts/<templateId>.json`；模板文件 hash 变化即 stale，重新解析；契约 revision 变化会使旧 gate 证据失效。
- 内置模板没有 .pptx 基底，不产生契约；走通用排版门（最小字号/字体白名单/配色数）。

### 7.2 契约结构

```json
{
  "templateId": "tpl-...",
  "sourceHash": "sha256:...",
  "parsedAt": "...",
  "status": "pending|parsed|missing|ambiguous|stale",
  "levels": [
    {"level": "顶部标题", "role": "title", "font": "微软雅黑", "sizePt": 18, "color": "#8B0000", "enforced": true, "source": "file"},
    {"level": "综述内容", "role": "body", "font": "微软雅黑", "sizePt": 12, "lineSpacing": 1.5, "color": "#000000", "enforced": true, "source": "file"},
    {"level": "KPI 数值", "role": "kpi-value", "font": "微软雅黑", "sizePt": 21, "enforced": false, "source": "observed"},
    {"level": "KPI 标签", "role": "kpi-label", "font": "微软雅黑", "sizePt": 10, "enforced": false, "source": "observed"},
    {"level": "小节标题", "role": "section", "font": "微软雅黑", "sizePt": 13, "enforced": false, "source": "observed"},
    {"level": "脚注/页码", "role": "footnote", "font": "微软雅黑", "sizePt": 9, "enforced": false, "source": "observed"}
  ],
  "enforcement": {"declared": "strict", "observed": "advisory", "exemptRatioWarn": 0.15},
  "fonts": ["微软雅黑"],
  "sizes": [12, 18],
  "palette": ["#1A1A1A", "#3B5FD9"],
  "tolerances": {"sizePt": 0.5, "colorDeltaE": 3, "lineSpacing": 0.05}
}
```

### 7.3 层级归一化

- 内置映射：顶部标题/标题/一级标题→title；副标题→subtitle；正文/内容/综述内容→body；注释/页脚/来源→footnote；页码→page-number；图表标签→chart-label。
- 未知层级保留原名 + `role: "custom:<name>"`；用户可在设置页改映射。
- 字体别名：`雅黑`→微软雅黑、`Microsoft YaHei`→微软雅黑、`宋体`↔SimSun 等；别名表写进契约，检查时按解析后的 face 比较。
- 颜色归一：中文色名（深红/黑色/…）查色名词典转 hex；无法归一化的规则在 G1 显示「无法解析颜色」并让用户选择/排除，排除后该条不参与机检且留事件。
- 行距/字号/字体三类规则必须是数值/枚举可判定的；否则契约标 `ambiguous`。
- 同一层级出现冲突规则（字号不一致）→ 契约 `status: "ambiguous"`，G1 阻断，要求用户裁决。

### 7.4 解析失败策略

- `status: missing`（模板没有可读规则）或 `ambiguous`：
  - G1 阻断，三个动作：①补充规范页并重解析；②在面板表单里逐级填写字体/字号（写入契约，`source: "user"`）；③显式选择「自由设计，不套模板规范」（该 Job 不启用 conformance 门，交付 manifest 标注）。
  - 不允许静默回落默认排版。
- 用户确认后的契约是 G1 的证据之一；解析结果与 `observed` 冲突时在面板高亮，要求用户确认。

### 7.5 实测样例（本机「公司分析模板」）

`~/.kcoder/super-ppts/templates/tmvfa2d3rhlqgbl.pptx`（描述：「字体严格按照PPT内容页的要求实现，包括字号尺寸」）解析结果：

```json
{
  "levelRules": [
    {"level": "顶部标题", "font": "雅黑", "sizePt": 18, "sizeAsWritten": "24px", "color": "深红"},
    {"level": "综述内容", "font": "雅黑", "sizePt": 12, "sizeAsWritten": "16px", "lineSpacing": 1.5, "color": "黑色"}
  ],
  "observed": {
    "sizesPt": {"9": 2, "10": 37, "10.5": 12, "12": 26, "13": 8, "14": 11, "16": 15, "18": 29, "21": 6, "24": 8, "40": 2, "48": 3},
    "fonts": {"微软雅黑": 241, "+mj-ea": 33, "+mn-ea": 30, "Arial": 4, "宋体": 4},
    "minSizePt": 9.0
  }
}
```

逐页检查还发现：声明规则只有 title 18pt / body 12pt，但模板示例页实际使用 9 / 10 / 10.5 / 13 / 21pt 的 KPI 数值、KPI 标签、小节标题、脚注/pagenumber；title 占位符本身不带 `sz`（继承版式）。由此确定五条实现约束：

1. **不能只看全局最小字号**：模板自身就有 9/10/10.5pt 的页码、图表标签、脚注；按 body 12pt 全局卡会把模板自己的合法元素判错。必须按 role 分级 + 显式豁免。
2. **契约要分「声明级」与「观察级」**：声明级（文件文字写明）默认 `enforced: true` 严格阻断；示例页观察到的层级作为 `observed` 候选，G1 用「自动分析 + 人工确认」决定哪些升级为 enforced。这样既覆盖用户真正写的规则，又不把模板自己的设计元素误杀。
3. **字体与颜色需要归一化**：`雅黑` → 微软雅黑（别名表）；`深红`/`黑色` 是中文色名，需查色名词典转 hex；无法归一化的规则在 G1 让用户确认或显式排除，不能静默当 PASS。
4. **继承字号必须解析**：title 占位符没有 `sz` 时要走 layout/master 解析；解析不到 `UNVERIFIED`，不能因为读不到就放过。
5. **规则句解析会混入示例正文**：该模板的 `source` 已包含整段示例文本，但层级/字号/行距解析正确。G1 必须把解析结果以表格给人确认，避免「解析对了但人不知道」。

验收时以该模板为本地真实样本（不入库）；仓库单测用同等规则的合成 fixture。

## 8. 生成消费契约

- Job 创建后把 `template-contract.json` 复制到 `jobs/<id>/template-contract.json`，Brief 与交接单只引用，不复制正文。
- 派给 builder 的工单正文包含「层级 → 字体/字号/行距/颜色」表 + 硬规则：
  - 必须从 `template-contract.json` 读取 token，不得手写字号；
  - 每个文本元素必须打层级标签：`shape.name = "sp:<role>"`（title/subtitle/body/footnote/page-number/chart-label/custom:*）；装饰性文本标 `sp:decoration`（不参与 conformance）；
  - 修改必须落在 `build/build.py`，不得只改导出的 pptx。
- 模板任务默认 VI Build：`Presentation(templatePath)` 为基底，保留母版/版式/主题字体；新增页复制版式，不另起默认排版。
- HTML 线：契约的字体/字号/色板转成 CSS 变量写入 `tokens.css` 片段（单文件内联），生成后由 HTML 门校验。

## 9. QC 引擎与闸门

### 9.1 宿主 QC 引擎

- 新增 `lib/qc.js`：固定命令 + 参数数组 + 超时 + cwd 闭合，禁用 shell 拼接（沿用 tools.js 的 execFile 纪律）。
- Python 解释器解析统一走 `lib/python.js`（新）：优先 `python3` → `python` → `py -3`，逐个探测 `pptx` 与 `pptx_designer` 可导入；结果缓存；探测失败由 G0 阻断。生成与 QC 用同一个解释器，避免「Agent 能跑、宿主不能跑」。
- 输入：jobId、工件路径、契约路径；输出：报告写入 `qc/`，返回 `{check, status, reportPath, summary}`。
- Python 解析：沿用 `python3/python/py -3` 候选链；优先使用插件可用的 python-pptx 环境；环境缺失 → G0 阻断。
- 宿主只调用固定脚本，不接受 Agent 传入任意命令/路径（路径必须解析在 job 目录内）。

### 9.2 检查清单

| 门 | 检查 | 实现 | 判定 |
|---|---|---|---|
| G0 环境 | python/pptx-designer/soffice/pdftoppm/ffmpeg | `build_pptx.py --check` / `ppts_check` | FAIL 阻断 |
| G0 立项 | Brief + 验收表 | 宿主 Schema 校验 + 用户批准 | FAIL 阻断；用户批准 |
| G1 规划 | 契约 parsed/confirmed；大纲每页完整；每条 MUST 映射页；视觉方向已确认 | 宿主校验 + 用户确认（含现有大纲确认） | FAIL 阻断；用户批准 |
| G2 产物 | 文件存在、zip 头/文件可读、build.py 已记录 | 宿主文件检查 + zip 头校验 | FAIL 阻断 |
| G3a 结构 | 容器/rels/占位符/空页 | `validate_pptx.py --json` | FAIL 阻断 |
| G3b 排版 | 最小字号/字体白名单/配色数 | `check_typography.py --spec --json` | FAIL 阻断 |
| G3c 模板一致性 | 层级→字体/字号/行距/颜色；上下界；继承解析 | 新 `check_template_conformance.py --json` | FAIL/UNVERIFIED 阻断 |
| G4 视觉 | PNG 数量=页数、非空、渲染日志无 error | `render_pptx.py` + 宿主清点 | FAIL 阻断；用户确认审美 |
| G5 交付 | 产物存在、pptx+pdf 成对、报告齐全、manifest 完整 | 宿主校验 | FAIL 阻断；用户接受 |

### 9.3 模板一致性检查算法

1. 遍历 slides → shapes → text frames。
2. 定级：
   - 优先 `shape.name` 的 `sp:<role>` 标签；
   - 其次占位符类型/idx（title/ctrTitle→title；subTitle→subtitle；body→body；footer/slide number→footnote/page-number）；
   - 都没有 → `UNVERIFIED`（模板任务阻断，要求 builder 补标签）；`sp:decoration` 跳过。
   - 人工纠正版可先跑「标注辅助」：按占位符 + 字号最近层级生成候选，面板要求用户确认后才写入 shape 标签；未确认仍 `UNVERIFIED`。
3. 解析有效字号：run → paragraph → text frame → placeholder → layout → master；主题字体（+mj/+mn）走 theme 解析；仍未知 → `UNVERIFIED`。
4. 逐项比较（只对 `enforced: true` 的 role 取对应规则，`observed` 仅作 G1 建议，不参与阻断）：
   - 字体：按别名表解析后的 face 精确匹配；主题字体（+mj/+mn）先解析 theme 再比较；
   - 字号：`|actual - expected| <= tolerance.sizePt`，同时检查「规范外字号」；
   - 行距/颜色：契约声明且已归一化时才检查；未归一化的规则在 G1 已被用户确认或排除；
   - 全局：字体/字号/配色不得超出契约集合。
5. 豁免与防滥用：
   - 豁免角色仅限契约枚举：footnote / page-number / chart-label / decoration；`sp:decoration` 不检查字体字号，但必须显式标记；
   - 豁免元素占全部文本元素比例超过阈值（默认 15%）→ WARN 并要求用户复核，不能无声通过；
   - 未打标签的文本没有豁免资格（UNVERIFIED 阻断）；
   - 模板自身合法的小字号（如 9pt 页码）只对对应 role 生效，不能外溢成全局下限。
5. 输出：
```json
{"ok": false, "contractHash": "...", "items": [
  {"page": 3, "shape": "sp:title", "role": "title", "check": "sizePt",
   "expected": 18, "actual": 28, "status": "FAIL"}
], "summary": {"fail": 1, "unverified": 0, "pass": 41}}
```
6. 退出码：有 FAIL/UNVERIFIED → 1；否则 0。
7. 容差与例外：契约内配置；图表标签、装饰文本需在契约中显式声明豁免，不能默认放过。

### 9.4 严格阻断语义

- G3 任一检查 FAIL/UNVERIFIED → Job `stage=conformance`，G4 未就绪；G5 拒绝。
- 不存在「接受偏差」按钮；`override` 字段不写入 Schema。
- 人工只能：
  1. 让 builder 修脚本重生成；
  2. 下载产物手工修改后上传纠正版；
  3. 修正模板契约（仅当确实是契约解析错误，需用户确认并留事件）。
- 交付 manifest 只接受「全门 PASS」的 revision。
- 修复轮次按 Job 计 `cycle 1..3`：每次 G3 FAIL 触发一轮；契约/模板变更或用户显式「开始新一轮」时 cycle 重置/加一，均写事件。到 3 轮后不再自动派发，只保留人工纠正。

### 9.5 HTML 交付线的门

- **本期范围**：HTML 只做结构/截图门，不做逐层级字体字号 conformance（PPTX 模板是本期主矛盾）；逐层级 HTML conformance 列为后续。
- G2：单文件存在、可读、无外链 CSS/JS（Google Fonts 除外）、无 emoji 图标、16:9 舞台。
- G3-html：静态检查（外链、内联完整性、viewport）+ `shot.js` 关键帧截图 + `tokens.css` 存在且被引用（有契约时）；截图失败阻断。
- G4：用户看关键帧截图确认；G5：单文件 + 截图 + 交付说明齐全。

### 9.6 证据绑定与失效

- 每份 QC 报告记录 `artifactSha256 + revision + contractHash`；gate 的 checks 引用报告路径与 sha。
- 工件 revision 变化、契约变化、模板文件变化 → 相关 gate 证据标 stale，G3/G4 回到未就绪，必须重跑。
- 人工上传纠正版 = 新 revision；旧版 resource 标 stale，不复用旧报告。

## 10. 派单模型（A：单会话 + 工位工单队列）

### 10.1 角色

| 角色 | 谁执行 | 职责 | 不能做 |
|---|---|---|---|
| producer | 宿主 + 用户 | 建 Job、算下一步、开/关闸门、派单 | 不改工件 |
| planner | Agent（主会话） | Brief、页面规划、视觉方向、大纲 | 不生成成品 |
| builder | Agent（主会话） | 读契约、写 build.py、生成、按修复单返工 | 不批准闸门 |
| inspector | 宿主 | 跑全部机器检查、写报告 | 不做审美判断 |
| user | 用户 | 审美确认、交付接受、契约裁决/纠正 | 不能放行 MUST 失败 |

v1 只有一个 Agent 会话；角色是工单上的逻辑标签 + 提示词边界，不是独立 session。

### 10.2 工单生命周期

`queued → running → done | failed | blocked`。

- 宿主计算 ready：`dependsOn` 全部 done、同 Job 无 running（v1 串行）。
- **注入通道已确认**：Client `ctx.sessions.using(id, {source:'dsh-super-ppts'}, ref => ref.binding.session.prompt([{type:'text',text}], 'queue'))`（Inspect Client Service `sessions`：`using` + `SessionBinding.session.prompt`；KToon 同款）。旧宿主无此能力时回退 `sendToChatV4`（fillDraft+submit）；两者都不可用 → 工单保持 queued，面板给「继续」CTA，不假装已派发。
- 默认节奏（待用户确认后可改为全手动）：机器门自动跑；Agent 工单在 Job 为当前活跃且会话空闲时自动派发；用户门（G0/G1/G4/G5）与人工纠正必须用户点击。v1 同时只自动推进一个 Job，其余 Job 排队并显示「等待当前 Job」；用户可手动切换活跃 Job。
- 派发 = 把工单正文（含交接摘要）投进 Job 会话；Agent 用 `ppts_task action=workorder` 认领/完成。
- 完成必须带产物与自检摘要；宿主随后独立跑 QC，不采信 Agent 自检。
- 失败保留工单与原因；可重派（attempt+1），或转人工。
- 去重：同 `jobId+stage+title` 的 queued/running 工单复用，不重复创建。
- 幂等：派单/完成/重派都走事件 + 状态 CAS（读 revision，写前校验）。

### 10.3 交接单

```json
{
  "schemaVersion": 1,
  "id": "ho-...",
  "jobId": "job-...",
  "from": "planner", "to": "builder",
  "stage": "build",
  "artifacts": [{"ref": "outline-v3.json", "revision": 3}, {"ref": "template-contract.json", "revision": 1}],
  "decisions": [{"id": "D-1", "text": "标题 18pt / 正文 12pt"}],
  "constraints": ["按 sp:role 打标签", "只改 build.py"],
  "acceptance": ["产物存在", "conformance PASS"],
  "nextAction": "读合同与大纲，改 build.py 后重建"
}
```

### 10.4 单一「下一步」

`nextAction` 纯函数推导，优先级：待用户批准的闸门 > 待人工纠正 > ready 工单 > running 工单 > 完成。面板所有卡片从同一结果派生，禁止各视图自行判断。

### 10.5 看门狗

- 工单 running 超过 `stageTimeout`（默认 15 分钟）无事件 → 标 stalled，面板给「重派 / 终止 / 转人工」。
- 自动派发失败（注入通道不可用/会话忙）→ 工单留在 queued，nextAction 显示「继续」，不重复消耗模型调用。
- 会话丢失：Job 保留在磁盘，可从 brief/交接/工件恢复；重派生成自包含工单。
- 状态永久 building 不再可能：completed 只能由 G5 批准产生。

## 11. UI/UX

### 11.1 信息架构

- 侧边栏入口不变（「演示文稿」）。
- 主面板：
  - 顶层：新建 / 最近（保留）。
  - 最近：按状态分组（待你处理 / 进行中 / 已交付 / 失败），每行显示阶段、下一闸门、更新时间、格式。
  - Job 工作区（替代现有详情三视图）：
    1. 头部：返回、标题、状态、格式、模板、当前阶段；
    2. 下一步卡（唯一 CTA：继续 / 批准闸门 / 修复 / 重派）；
    3. 阶段轨：6 段 + 闸门状态（未开始/进行中/待确认/通过/阻断）；
    4. 待你处理：闸门审批、人工纠正、needs-input；
    5. 工单队列：角色、状态、依赖、attempt；
    6. 产物与版本：按 revision 列，stale 标记；
    7. QC 报告：每项 PASS/FAIL/WARN，点开看明细；
    8. 模板规范（模板任务）：层级期望 vs 实际对照表 + 页缩略图；
    9. 交付：manifest、成对产物、证据清单。
- 新建任务：
  - 选模板后立即显示契约摘要；`missing/ambiguous` 时就地提供「补充规范 / 手动填写 / 自由设计」；
  - Brief 表单增加验收表编辑（R1..Rn），提交前可增删；
  - 创建成功后直接进入 Job 工作区，不再回聊天等推进。

### 11.2 模板规范面板

- 表格列：页 / 元素 / 层级 / 期望字体/字号 / 实际字体/字号 / 状态 / 证据；
- 失败行可跳转缩略图；顶部汇总「42 项通过 / 3 项失败 / 1 项未验证」；
- 行动：按规范重生成、下载产物、上传纠正版、重新检测（严格模式下没有「接受偏差」）；
- 上传纠正版：仅接受 .pptx/.html，大小上限，落新 revision，旧版 stale，重跑 G2/G3。
- **标注辅助本期做最小版**（否则手工纠正版几乎必然全 UNVERIFIED，G3.5 走不通）：按占位符类型 + 字号最近层级生成候选标签，用户在面板逐条确认/改选后写入 shape 标签；确认动作写事件。不做自动批量接受、不做学习。

### 11.3 设置页

- 模板列表增加契约状态（已解析/缺失/过期）与「重新解析」；
- 层级映射编辑（中文标签→role）；
- 生成偏好保留；严格模式无开关（MUST 始终阻断）。

### 11.4 国际化与主题

- 所有新文案进 zh/en 字典；沿用 --dsw-alias-* 令牌与现有控件样式；不自建全屏容器。

## 12. API 与工具面

### 12.1 Host 路由（fenced JSON，loopback 信任）

```
jobs.create | jobs.get | jobs.list | jobs.update
contracts.get | contracts.refresh | contracts.set
workorders.list | workorders.create | workorders.claim | workorders.complete | workorders.fail | workorders.dispatch
qc.run
gates.get | gates.approve | gates.reject
artifacts.uploadCorrected | artifacts.list
delivery.accept
```

- 人工纠正版走原始流上传：`POST /super-ppts/jobs/artifact-upload?jobId=&kind=pptx|html`，同 `/super-ppts/upload` 的 Origin 校验 + 大小上限 + 扩展名/魔数校验 + 落 job 目录新 revision；不接受 JSON base64（大文件）。
- 所有路径参数解析后必须仍在 job 目录/模板目录内；拒绝 `..`、绝对路径外溢。
- `gates.approve / gates.reject / delivery.accept` 需要 UI 会话令牌（页面启动时由宿主签发、只注入客户端，不暴露给工具面）；Agent 工具不暴露这些方法。审批事件记录 actor=ui。
- 响应统一 `{ok, ...}` 与稳定错误码。

### 12.2 Agent 工具

- `ppts_task` 扩展：
  - `action=workorder`：`op=get|claim|complete`，完成带 `summary + artifacts`；
  - `action=artifact` 增加 `revision/sha256`（宿主仍会校验存在与 hash）；
  - `action=done` 改为**仅提交交付申请**，宿主校验 G5 后才 completed；
  - 新增 `action=qc-report` 只读，便于 Agent 读取阻断原因（不能写入）。
- 新增 `ppts_contract`：读取模板契约（只读）与层级映射，便于 Agent 在生成前拿到结构化规则。
- 模式区分：Brief 的「任务 ID」以 `job-` 开头 → Job 流水线模式（workorder/gate/QC 语义）；以旧任务 id 形态（`k...`）开头 → 旧 tasks 模式，保持现有行为。宿主按前缀 + 查表双重判定，未知 id 报错。
- `ppts_check/ppts_render` 保留，但面板门以宿主执行为准。

### 12.3 安全

- 沿用现有 fenced API 的 loopback 403 规则；上传文件做扩展名/大小/zip 头校验；不执行 Agent 提供的脚本路径。
- 用户门令牌只用于「防误触/防 Agent 自批」，不是多用户安全边界：本地单用户下 Agent 仍有 shell 权限，若绕过 API 直接改文件，事件流会留下 artifact/gate 变更痕迹，面板标注「非 UI 批准」。真正的强隔离不在本期范围。
- 事件与报告写入走原子写；路径拼接前做 id 白名单校验（沿用 tasks.js 的 taskId 纪律）。

## 13. 失败语义

| 场景 | 行为 |
|---|---|
| 环境缺 python-pptx/soffice | G0 阻断，给出安装指引；不允许跳过视觉门交付 |
| 模板契约 missing/ambiguous | G1 阻断，三选一（补规范/手填/自由设计） |
| 结构/排版/一致性 FAIL | 自动修复工单，最多 3 轮；每轮留报告 |
| 修复 3 轮仍 FAIL | Job blocked；进入人工纠正门；不再自动重派 |
| 用户「开始新一轮修复」 | cycle+1（新的 3 轮预算），记录事件；仍严格阻断 |
| 契约/模板变更 | 现有 gate 证据失效；修复轮次 cycle 重置（新契约 = 新问题） |
| 交付后又想改 | 已交付 Job 不可变；克隆为新 Job 重走全流程 |
| 用户上传纠正版 | 新 revision；重跑全部门；旧版 stale |
| 渲染链不可用 | G4 阻断；不接受「降级交付」 |
| 会话/进程中断 | 工单 stalled；可重派；Job 从磁盘恢复 |
| 旧任务 | 只读展示，可「升级为流水线任务」（复制为新 Job） |
| Agent 直接 done | 只产生交付申请；G5 未过则保持 blocked |

## 14. 兼容与迁移

- 现有 `tasks/*` 数据保留；新 Job 存储与旧任务分离，最近列表合并展示（旧任务标「旧版」）。
- 为什么不直接扩 `tasks/*`：旧 schema 的 status 是 Agent 自述状态、没有工件 revision/gate/workorder 语义；硬扩会让旧任务/旧 smoke/旧面板同时背兼容分支。新 Job 从同一 store 根拆分，读取层做合并投影更可控。
- `tasks.*` API 继续可用；新 UI 优先走 jobs.*。
- 旧任务不自动迁移；用户点「升级」时复制 brief/outline/artifacts 到新 Job，重新走门。
- DSH / QiLin 双通道：新 routes/tools 不依赖 QiLin 专有服务；UI 仅用现有 slots。
- 内置模板：无契约，走通用排版门；用户上传模板才强制契约。

## 15. 测试与验收

### 15.1 新增测试

- Python：`check_template_conformance.py` 单测
  - 正确字号/字体 PASS；
  - 字号超出规范 FAIL；
  - 层级颠倒 FAIL（修正现有 false pass）；
  - 继承字号正确解析；
  - 未打标签文本 UNVERIFIED；
  - 装饰文本豁免。
- Node：gate 规则（严格阻断）、workorder 依赖/去重/串行、nextAction 优先级、路径校验。
- Smoke：现有套件 + 契约提取、conformance 报告、G3 阻断、done 被拒。
- Playwright：阶段轨、下一步、模板规范面板、上传纠正版、交付页。
- E2E：模板 18/12 → 生成 28/20 → G3 FAIL → 修复单 → 重建 PASS；以及 3 轮失败 → 人工纠正 → PASS。

### 15.2 验收标准

- 交付 Job 的 manifest 中所有机器门 PASS，且无 override 字段。
- 故意构造字号错误/层级颠倒的 deck 无法进入 G4/G5。
- 人工上传纠正版后必须重跑全部机器门；旧 revision 标 stale。
- 旧任务与新面板不崩溃；DSH 与 QiLin 下 UI 均可渲染。

## 16. 实施切片

1. **契约与一致性硬门（先做 legacy task 垂直切片，立即生效）**
   - `template_spec` 物化 + 契约存储/失效；
   - 新 `check_template_conformance.py` + 单测（含本次复现用例）；
   - `ppts_contract` 工具 + 模板条目返回契约摘要；
   - `ppts_task done` 对模板任务跑结构/排版/一致性门，FAIL 拒绝完成并回 blockers；
   - SKILL/系统通告改为「读契约 + 打层级标签 + 过门」；
   - 完整面板（阶段轨/工单/纠正 UI）仍放在切片 4。
2. **Job + 闸门 + 工单**
   - job store、事件流、gate 状态机、宿主 QC 引擎；
   - `jobs.* / gates.* / workorders.* / qc.run` 路由；
   - 严格阻断接入 `ppts_task`（done 降级为交付申请）。
3. **修复闭环**
   - 自动修复工单（≤3 轮）；
   - 人工纠正上传 + 重检 + revision/stale；
   - delivery manifest 与 G5。
4. **UI 收口**
   - 阶段轨、下一步卡、工单队列、QC 面板、产物版本；
   - 新建任务契约提示；i18n；Playwright 验收。

## 17. 指标

- `delivery_compliance`：交付物全门 PASS 比例（目标 100%）。
- `conformance_first_pass`：首次生成即过 G3 的比例。
- `repair_rounds`：平均修复轮次。
- `blocked_rate` 与阻断原因分布。
- `manual_correction_rate`：进入人工纠正的比例与耗时。
- `stage_time`：各阶段耗时。
- 事件流全量留痕，面板可查。

## 18. 方案比较

| 方案 | 内容 | 结论 |
|---|---|---|
| A 单会话 + 工位工单（选中） | 一个会话，工单队列 + 宿主 QC + 严格门 | 改动可控、风险低；先把门硬起来 |
| B 多工位独立会话 | 每阶段独立 preset/session，像 KToon | 需要会话生命周期、幂等、交接、重复派单全套；本期不做 |
| C 单会话 + QC 子 Agent | A 基础上 QC 由子 Agent 跑 | 宿主脚本已足够独立；子 Agent 只增加成本 |
| 只改 check_typography | 把 WARN 改 FAIL | 解决不了「规范没进任务/层级不映射/继承读不到」，否决 |
| 只改 UI | 加阶段轨展示 | 没有权威状态可展示，否决 |

## 19. 风险与待定

- 层级标签可靠性：builder 必须打标；未打标阻断。人工纠正版走本期最小版标注辅助（占位符 + 字号候选 + 用户逐条确认），不做自动学习。
- template_spec 解析准确率：用 G1 用户确认兜底；解析与 observed 冲突高亮。
- Python 环境碎片化：G0 预检 + 固定候选链；必要时缓存 venv。
- 单会话串行吞吐：v1 接受；后续按页并行再评估 B/子 Agent。
- 旧任务迁移：本期只读 + 手动升级，不做批量迁移。
- 契约豁免：装饰/图表标签的豁免范围需要真实模板样本校准（后续用用户模板回归）。


## 20. 实施状态（2026-11-07）

已落地（Inline 实现）：

- **Slice 1**：模板契约物化/归一化/缓存、`ppts_contract`、`check_template_conformance.py`、`ppts_task done` 硬门、SKILL/通告；
- **Slice 2**：`src/jobs.ts`（6 阶段/6 闸门/工件 revision/工单队列/自动修复 3 轮）、`src/qc.ts`（共享机器门）、`src/job-qc.ts`（G2/G3 宿主执行）、jobs/workorders/gates/artifacts/qc/contracts 路由；
- **Slice 3**：`ppts_job` 工单桥、客户端「流水线」tab（阶段轨/下一步/闸门/工单/产物/QC blockers/模板规范/纠正版上传）、工单自动派发（`sessions.binding.session.prompt`）、纠正版上传路由。

提交：a5cacbd / 5afbc40 / 23141ad / 1d125c2 / 87c126e / b1ce1cc / cb6771f / d4d8bb9 / 4fbe2d1 / 8b5cfe3 / 97d8868。

验证：

- Node 单测 37/37（jobs、job-qc、job-routes、jobs-tool、contracts、contract-tool、tools-gate）；
- Python 单测 7/7（28/20 与 12/18 均 FAIL、未打标签 UNVERIFIED、继承字号、字体别名）；
- smoke 通过（host + client 全部检查项；运行时 dsh 不可用时按既有约定 SKIP）；
- 真实 Job 集成：28/20 → G3 rejected + 修复工单；18/12 → G2/G3 passed、进入 G4；
- 真实模板「公司分析模板」契约：title 18pt #8B0000 / body 12pt 1.5 #000000。

仍待：

- 装进运行中的宿主 profile 并重启，做一次真实浏览器验收（本会话未改用户 profile）；
- Playwright 真 UI 验收替代目前的 stub React 渲染断言；
- 指标面板（一次过门率/修复轮次/人工纠正率）；
- 多 Job 并发（v1 单 Job 串行）与真实会话自动派发的幂等压测。


## 21. UI 收敛（2026-11-07，用户确认 A）

已从「三个并列 tab」改为单一工作区：

- 默认落工作区任务列表：Jobs（进行中/已交付/待处理）+ 历史任务（旧 task，只读打开）；
- 顶部单一「新建制作」主按钮：复用完整 Brief 表单（主题/形态/受众/场景/页数/风格/模板/素材/工作区），提交后创建 Job、上传素材、自动通过 G0（用户点「开始制作」即确认 Brief），直接进 Job 详情；
- G0 批准自动派规划工单；G1 批准自动派生成工单；G2 通过关闭生成工单；G3 失败自动修复（≤3 轮）；
- Job 详情沿用阶段轨/闸门/工单/QC/产物/模板契约，并新增素材列表与纠正版上传；
- 旧 task 不再新建，只在「历史任务」里只读打开；ppts_task 仅服务历史任务，新任务统一 ppts_job。

验证：Node 38/38、Python 7/7、smoke 通过。仍待：历史任务「一键升级为流水线」按钮、创建页内联模板契约预览、真实浏览器截图验收。


## 22. 新建制作页改版 + 模型选择（2026-11-07）

- 去掉与壳层重复的内页标题/导语，表单改为「左侧 Brief 主表单 + 右侧粘性摘要卡」两栏；
- 主题、快速开始、形态卡、工作区/模板/模型、更多选项、素材归左栏；摘要与主按钮归右栏；
- 新增模型选择：读取引擎 modelDirectories catalog（provider·model），选中项随 jobs.create 落库；派出工单时 sendToChatV4 将选择应用到承载工单的会话（失败只降级，不阻断派单）；
- 旧宿主/DSH 无 modelDirectories 时选择器自动隐藏，不影响创建；
- 验证：Node 39/39、Python 7/7、smoke 通过。


## 23. 驳回闭环（2026-11-07）

- G4/G5/G1 的「驳回」不再是空动作：先弹原因/修改要求编辑器（可点快捷原因，必填），提交后写 gate.note，并由宿主生成修改工单（G4/G5 → builder+build，G1 → planner+plan），回到 build/plan；
- 工单 prompt 带驳回原因、当前产物路径、Brief 与「不要整份重做、登记新 revision」要求；Job 详情的自动派单 effect 直接把工单投给 Agent；
- 新 revision 落盘会重置 G3/G4/G5；Job 详情在 G2/G3 就绪时自动跑 QC（失败保留手动重试入口），QC 通过后回到 G4，流程闭环；
- 验证：Node 40/40、Python 7/7、smoke 通过。


## 24. 驳回派单修正（2026-11-07）

- 排查：客户端「自动派单 effect」存在，但 KCoder 宿主进程启动于改动前，host 侧 rejectGate 仍是旧实现（只置 rejected，不建工单），因此页面上看不到新工单/Agent 消息；刷新页面只重载 client，不重载 host。
- 修正：提交驳回成功后**显式派单**（dispatchRevision）：优先使用 reject 返回的 nextAction 工单；旧宿主没有工单时，客户端调用 workorders.create 补一张修改工单，再 claim + send，不再只依赖 effect。
- 自动派单/自动 QC 的 status 守卫放宽为「非 delivered/cancelled/blocked」，兼容旧宿主 reject 后的 waiting-user 状态。
- 仍需重启 KCoder 才能加载 host 侧 rejectGate（gate.note/stage/workorder）改动。


## 25. 内置模板显示与提示修正（2026-11-07）

- 现象：Job brief 为 templateId=builtin-tech-sharing / templateSource=builtin，详情页「模板规范」却显示「未选择模板」。
- 原因：详情页只调用 contracts.get（只支持用户上传的 .pptx 模板）；内置模板没有 .pptx 契约，404 后统一落到空态。
- 修正：详情页区分 builtin 与用户模板，builtin 显示模板名 + 「内置模板」+「内置视觉风格；无用户 .pptx 契约，不走模板一致性门」；用户模板契约失败显示「契约不可用/未解析」；只有真的没选模板才显示空态。
- 同时修正工单 prompt：内置模板不再要求 ppts_contract，用户模板仍要求读契约并打 sp:<role> 标签。
- 验证：Node 41/41、Python 7/7、smoke 通过。

## 26. v2.1.0 加固实施状态（2026-12-14）

针对 v2.0.0 实现与本文设计的落差，v2.1.0 已落地以下加固（详见 `release/v2.1.0.md`）：

- **闸门顺序/交付完整性（§6.4/§9.4/§12）**：`jobs.ts` 强制 G0→G5 顺序；G1 必须有 `job.plan`（`ppts_job action=plan`）且用户模板契约 parsed/free；G4 必须有宿主视觉证据（PPTX 渲染 PDF+逐页 PNG 数量=页数 / HTML 截图）；G5 校验主产物 sha256 与证据新鲜度并写 `delivery/manifest.json`；已交付 Job 不可修改。
- **分格式 QC（§9.5）**：PPTX 的 builtin/无模板/自由设计也跑结构 + 通用排版门（最小字号 8pt）；用户模板严格模式再加 conformance。HTML 做文件/文档结构/单文件自包含静态门（Google Fonts 例外）+ 截图证据。QC 报告按 `r<rev>-<sha12>-<contractHash|generic>` 分目录，GateCheck 带 revision/sha256/contractHash。
- **模板契约生命周期（§7.4）**：新增 `contracts.set`（手填层级规则 source=user / mode=free 自由设计）；missing/ambiguous 转为 G3 `actionRequired=contract`（不再派 builder 修复）；契约变更失效同模板未交付 Job 的 G3–G5 并重置修复轮次；G4/G5 批准校验契约内容指纹与模板文件 hash。
- **用户门/机器门隔离（§12.2/§12.3）**：移除公开 `gates.record`/`artifacts.add`；机器门仅宿主 QC 写入；`gates.approve/reject`、`contracts.set`、`repairs.reset` 需要每进程 UI token（`ui.session` 领取；设计已声明这不是多用户安全边界）。
- **面板闭环（§11.1/§10.4）**：Job 详情每 3 秒轮询（active/waiting-user）；展示逐页规划/视觉方向、契约状态与规则编辑/自由设计入口、交付 manifest 路径；失败工单可重试；blocked 可“开始新一轮修复”；Job 闸门按钮按前置条件禁用并提示。
- **工单恢复与规划交接（§10.2/§10.4）**：`ppts_job action=plan`；`workorders.retry`；`repairs.reset`（blocked→可重新 QC）；失败工单不再阻塞同名修订工单。
- **仍属后续（未在本期完成）**：实时事件推送（当前为 3 秒轮询替代）；工单 watchdog/stalled 超时；多 Job 全局调度队列；Playwright 对真实 DSH Web GUI 的端到端验收（本期用独立 harness + 真实 React 18/Chrome 验证 Job 详情交互）；HTML 逐层级模板一致性（仍只做静态门+截图）。

验证：`npm run build`；`npm run test:unit` 73/73（含 7 个 Playwright 浏览器用例）；`node scripts/smoke-plugin.mjs` 396 PASS / 0 FAIL / 4 SKIP；`/usr/bin/python3 tests/python/test_template_conformance.py` 7/7；`check_typography.py --selftest` PASS。
