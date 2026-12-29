# 11 · Agent 工具审计与升级方案（dsh-super-ppts v2.3.3 / DSH 0.4.0-rc.1）

> 范围：只读审计，未修改仓库代码、未运行构建/测试/安装、未做 git 操作。所有行号以本次读取的 `src/*.ts`（tools.ts 当前 1003 行）与 DSH 安装包（`@deepseek-ai/dsh-tools@0.4.0-rc.1`）为准。
> 审计对象：`ppts_check` / `ppts_render` / `ppts_templates` / `ppts_contract` / `ppts_job` / `ppts_task` 六个工具，以及候选新能力 `ppts_qc` / `ppts_speaker_notes` / `ppts_export` / `ppts_templates.recommend` / `ppts_theme` / `ppts_icons`。

---

## 0. 结论速览

| 优先级 | 结论 | 证据 | 修法落点 |
|---|---|---|---|
| **P0 阻断** | `ppts_contract action=status` 在契约尚未物化时返回 `contract: null` 与 `contractPath: undefined`；DSH 0.4 会对**成功返回值**做「无损 JSON 快照 + output.schema 校验」，`undefined` 属性与 `null` 对 `type: object` 都会抛 `ToolOutputError`——「契约尚未物化」消息永远到不了模型，调用直接失败。 | `src/tools.ts:525-534`；DSH `pipeline.ts:653-657, 743-750` | 改为条件展开字段；补一条走真实输出校验的回归测试 |
| **P1 高** | 成功返回值字段未在 `output.schema` 完整声明：`ppts_templates` 的 `pack` / `userPack` / `path`、`ppts_contract` 的 `mode`/`error`/`observed` 等（嵌套对象 open，但顶层字段缺失）。PTC 模式下 TS SDK 的返回类型**按 output.schema 生成**，未声明字段在生成 SDK 里不可类型化访问。 | `src/tools.ts:443-462, 358-377`；DSH `dsh-tool-registry-ptc/src/ts-types.ts` | 所有返回键都在 output.schema 声明；`pack`/`path` 可空时用 `oneOf:[object,null]` 或直接省略键 |
| **P1 高** | `ppts_templates action=list` 把 `builtinTemplates` 原样返回——每条含 `thumbSvg`（320×180 SVG 源码）与 `pack.layouts`；且全局 `styleNotes` 拆出的 constraints 在每个模板条目里重复。单次 list 返回会膨胀到数十 KB，抬高每一轮上下文成本。 | `src/tools.ts:398`；`src/builtin-templates.ts:40-41, 785, 796-803`；`src/tools.ts:272-283` | 列表用精简投影（去 thumbSvg/去 pack 细节），完整信息留给 `detail` |
| **P1 高** | 错误只有 `ok:false + message`，只有 `ppts_task done` 带稳定 `code`；Agent 无法按错误类型分支，也无法区分「参数错 / 状态冲突 / 缺依赖 / 门未过」。 | `src/tools.ts:341, 379, 521-523, 620, 918, 937` | 统一 envelope `{ok, code?, message, ...}` + 每个工具一份 code 枚举 |
| **P1 高** | `ppts_render` 只回 `output` 文本（stdout/stderr 尾部），不回 `pdfPath` / `pngPaths` / `pageCount`；而 `render.ts` 的 `renderPptxDeck` 已经能返回结构化路径，工具却没复用它。 | `src/tools.ts:96-132`；`src/render.ts:27-44` | `runRender` 改调 `renderPptxDeck`，输出 schema 增 `pdfPath/pngPaths/outDir/pageCount`；新增 `ppts_export` 复用同一函数 |
| **P2 中** | `ppts_task action=stage` 的 `stageKey` 只有 type:string、无 enum，未知键仍 `ok:true`（如拼错 `buiding`），仅状态不变；静默成功比报错更危险。 | `src/tools.ts:610-615, 624-644, 965` | schema 加 `enum: ['analyzing','planning','building','reviewing']`，execute 内不匹配返回 `code: 'bad-args'` |
| **P2 中** | 描述与系统提示重复：`SUPER_PPTS_GUIDANCE` 常驻约 1683 字，`ppts_templates` 描述 1048 字；工作流说明（VI Build、template_spec.py、check_typography.py）写进了工具描述，违反 tool-design「一件事只说一次」「参数规则放参数上」「描述行为不描述实现」。 | `src/index.ts:50`；`src/tools.ts:417-433` | 工具描述收敛为「用途 + action 一句话 + 何时调用」；工作流留技能层；可用 `guidance`/`deferLoading` |
| **P2 中** | 原始（raw）工具注册只校验 `output.schema` 与 `timeoutMs`，**不校验 `parameters`，也不校验模型入参**；`defineTool` 的 `validateArgs` 包装不适用于本插件。`timeoutMs` 仅声明、不强制执行；`execute` 未接收/响应 `exec.signal`。 | DSH `entries.ts:40-58`；`pipeline.ts:150-180, 653-657`；`README.md:139,208` | 本地 `schema-lite` 校验入参；`runOne` 传 `signal`；内部 timeout 兜底；接口加 `host`/`isConcurrencySafe` |
| **P2 中** | 解释器探测口径不一致：`qc.ts` 与 `contracts.ts` 用 `findPythonFor(['pptx'])` 只探 PATH，不回落插件私有 venv；而 `findEnginePython` 有 venv 回落。只把 python-pptx 装进插件 venv 的机器上，质检/契约解析会误报缺依赖。 | `src/qc.ts:71`；`src/contracts.ts:277`；`src/python.ts:54-63, 86-92` | 新增 `findPptxPython()`（PATH → `engineVenvPython()` 回落），qc/contracts/notes 共用 |
| **P3 低** | `constraintsOf`（tools.ts）与 `constraintsFrom`（contracts.ts）两份实现；`templates` 条目缺 description 声称的 `source: 'user'` 字段；`ppts_templates action=detail` 会顺手触发契约解析（写缓存），描述未提示。 | `src/tools.ts:242-252, 272-284, 418-431, 464-471`；`src/contracts.ts:138-148` | 合并为单一实现；条目补 `source`；描述注明 detail 可能触发解析 |

**一句话结论**：6 个工具对 DSH schema 子集的静态合规性没问题（无 type 数组、无非法关键字），真正的问题在「运行时输出契约」「错误语义」「上下文经济性」与「描述职责错位」；能力面缺口集中在 **质检、演讲备注、成对导出、模板推荐、主题/图标** 五处。建议 6 个现有工具不拆不并（`ppts_task` 与 `ppts_job` 是两套独立存储与入口，合并会丢语义），新增 5 个工具 + 1 个 action，并按 §6 分三批落地。

---

## 1. 审计范围与 DSH 0.4.0-rc.1 契约事实

### 1.1 已读文件

- 插件：`src/tools.ts`（全 1003 行）、`src/index.ts`、`src/contracts.ts`、`src/templates.ts`、`src/builtin-templates.ts`（模板元数据/加载）、`src/userpacks.ts`（头部/导出）、`src/jobs.ts`（规划/工件/工单/闸门/nextAction）、`src/tasks.ts`、`src/qc.ts`、`src/job-qc.ts`、`src/html-qc.ts`、`src/render.ts`、`src/python.ts`、`src/paths.ts`；`skills/ppts-pptx/SKILL.md`、`skills/ppts-pptx/scripts/add_speaker_notes.py`、`render_pptx.py`（头部）；`tests/contract-tool.test.mjs`；`package.json`。
- DSH（`app.asar` 内，仅 `read` 工具）：`@deepseek-ai/dsh-agent-preset/skills/dsh-doc/references/tool-design.md`（14 行）与 `practices.md`（39 行）；`@deepseek-ai/dsh-tools/src/{schema.ts,json-schema.ts,entries.ts,pipeline.ts,registry.ts,native-registry.ts,index.ts}`、`README.md`、`package.json`；`@deepseek-ai/dsh-tool-registry-ptc/src/{index.ts,ts-types.ts}`、`README.md`；`@deepseek-ai/dsh-util-values/src/index.ts`（snapshot 规则）。

### 1.2 DSH 0.4.0-rc.1 的工具契约（直接影响本插件）

| 事实 | 证据（DSH 包内路径） | 对插件的含义 |
|---|---|---|
| 原始定义 `ctx.tools.register(def)` 在 `assertToolDefinition` 中**只校验** `output` 形状、`output.schema` 的受支持子集、`timeoutMs` 为正有限数、工具名不是保留的 `run_code`；**不校验 `parameters`**。 | `src/entries.ts:40-58` | 参数 schema 的合规性要作者自证（当前 6 个都合规）；建议加本地 schema 断言测试，并自建入参校验（raw execute 没有 `defineTool` 的自动校验）。 |
| 成功的工具返回值先 `snapshotToolValue`（无损 JSON；对象中值为 `undefined` 的属性即判失败、`NaN`/`Infinity`/类实例/`Date` 等同样失败），再 `validateJsonSchemaValue(output.schema, value)`，二者任一不通过即 `ToolOutputError`，模型收到 `Error: ...`。 | `src/pipeline.ts:652-657, 743-750`；`dsh-util-values/src/index.ts:82-175` | **返回对象里不能有显式 `undefined` 属性；`null` 不能用在 `type: object/array/number/...` 的字段上**。所有工具返回前应做 `JSON.parse(JSON.stringify(value))` 等价的净化，并用测试锁住。 |
| 参数在 `defineTool` 内部才做 `validateJsonSchemaValue(parameters, args)`；raw 定义绕过它，模型给的 `args` 原样进入 `execute`。 | `src/schema.ts:559-639`（`validate` 在 `execute` 中）；`src/pipeline.ts` 无入参校验 | `ppts_*` 的 `execute` 必须自己防御：`action` 缺省/未知、`pages` 非数组、`stageIndex` 非数字等都要返回稳定错误而不是落盘脏值。 |
| `timeoutMs` 仅声明式，注册表不执行截止时间；需要 `@deepseek-ai/dsh-tool-call-timeout-policy` 包装器才强制。 | `README.md:208` | 不能把安全超时寄托在 `timeoutMs`；`runOne` 的 10–360s `execFile` timeout 才是实际兜底；`timeoutMs` 应 ≥ 内部所有串行超时之和。 |
| `guidance` 是挂在工具定义上的系统提示段，随工具「当前作用域可见」而渲染/隐藏；同名 section 的多条注册必须声明相同 guidance。 | `README.md:64`；`src/index.ts:156-205` | 现在 `index.ts` 用 `systemPrompt.section` 注册的 1683 字能力通告**不随工具隐藏**（即使 agent 被 restrict 掉工具仍占上下文）。可把工具级规则迁到 `guidance`，或至少裁剪常驻通告。 |
| `deferLoading: true` 可请求延迟加载工具定义；由 provider 决定是否生效，文档明确「provider 执行能力有限」。 | `README.md:211`；`src/schema.ts:600` | 可给低频工具（`ppts_job`、`ppts_theme`、`ppts_icons`）试挂，但别把它当成必然省钱；真正的省钱是缩短描述/输出。 |
| `host`: `'bound'`（在选定目标主机跑）/ `'explicit'`（自己收主机参数）/ `'independent'`（不依赖目标主机，在插件所在主机自行找机器）。调用带 host 目标而工具未声明 `'bound'` 时会 `HOST_UNSUPPORTED`；PTC 里嵌套调用继承父 `run_code` 的目标。 | `README.md:101`；`dsh-tool-registry-ptc/README.md:49` | 插件工具都是本机 `execFile` python + 本机绝对路径，语义上是 `'independent'`。在 0.4 多执行主机或 PTC + bound `run_code` 场景下，不声明就可能被目标主机语义拦下；建议 `DshToolDefinition` 增 `host?: 'independent'` 并在 6 个工具声明（同时文档写明「路径指 DSH 主机本地路径」）。 |
| 并发缺省是 exclusive（未声明 `isConcurrencySafe` 的工具调用串行）。 | `src/pipeline.ts:170-180` | 只读工具（`ppts_templates` list/detail/history、`ppts_contract` get/status、`ppts_job` get、`ppts_task` get、`ppts_check`）可声明并行；写类保持 exclusive。收益有限，属可选优化。 |
| PTC 模式由 `parameters` 生成入参 TS 类型、由 `output.schema` 生成返回 TS 类型。 | `dsh-tool-registry-ptc/src/ts-types.ts:1-20`（`ToolSdkSchema.output`） | **output.schema 必须覆盖所有实际返回字段**，否则 PTC 里模型写 `result.pack` 会被类型系统判为不存在；同时 `parameters` 虽注册不校验，PTC 生成 SDK 时会 `assertSupportedJsonSchema`（同一子集边界）。 |

### 1.3 受支持的 JSON Schema 子集（`assertSupportedJsonSchema` 规则核对）

**允许**（`json-schema.ts:25-50, 70-81, 221-369`；`schema.ts:178-198, 405-409`）：

- `type`：单个字符串，取值 `object | array | string | number | integer | boolean | null`（以及 DSL 作者层的 `json`，编译后成「无约束注解节点」）。
- `oneOf`：至少 2 个分支；**不可与 `type` 同时出现**；`properties/required/additionalProperties/items/enum/const` 不得与 `oneOf` 并列（`ONE_OF_SIBLING_KEYWORDS`）。
- `properties`、`required`（字符串数组，且每项必须出现在 `properties` 中）、`additionalProperties`（**必须是布尔**；`false` 拒绝未声明键）、`items`（单个 schema，不是元组）。
- 标量节点上的 `enum`（非空、元素类型必须与 `type` 一致）与 `const`（类型一致；同时给 enum 时必须属于 enum）。**`enum`/`const` 不能用于 object/array**。
- 注解：`description`/`title`（字符串）、`default`/`examples`（必须是无损 JSON 数据）。
- 各关键字只能用在匹配的类型上：`properties/required/additionalProperties` 仅 object；`items` 仅 array；`enum/const` 仅标量。

**拒绝**：

- **类型数组**（`type: ['string','null']`）→ `"type arrays are not supported"`；`anyOf` / `allOf` / `not` / `nullable` / `$ref` / `$defs` / `definitions` / `if-then-else` / `dependentRequired` / `propertyNames` / `patternProperties`。
- 数值约束 `minimum/maximum/exclusiveMinimum/exclusiveMaximum/multipleOf`；字符串约束 `minLength/maxLength/pattern/format`；数组约束 `minItems/maxItems/uniqueItems/contains`；对象约束 `minProperties/maxProperties`。（要表达范围/位数只能写进 `description`，在 `execute` 里校验。）
- `additionalProperties` 用 schema 对象（非布尔）；元组式 `items: [...]`；`enum` 用在对象/数组；不认识的任何关键字都会报 `is not a supported keyword`。
- 循环引用、非普通对象（class 实例）、稀疏数组。

**对现有 6 个工具的逐项核对结果**：全部在子集内。无 `type` 数组；`enum` 均为字符串标量数组；`items` 均为 `{type:'object'}` 或无 items（`ppts_check` 空 properties）；`required` 均出现在 properties；注解只用 `description`；`additionalProperties:false` 用在参数根对象（合法）。**唯一静态层面可指摘的是「声明不完整」**（见 H-2），而非「声明不合法」。

---

## 2. 横切问题与修法（H-1 … H-12）

### H-1【阻断】`ppts_contract action=status` 未物化时输出契约不合规

`src/tools.ts:525-534`：

```ts
if (action === 'status') {
  const cached = readContract(record.id)
  return {
    ok: true,
    message: cached === null ? '契约尚未物化' : `契约状态：${cached.status}`,
    contract: cached,                    // ← null
    contractStatus: cached?.status ?? 'none',
    contractPath: cached === null ? undefined : contractFile(record.id), // ← undefined 属性
  }
}
```

- 输出 schema 声明 `contract: { type: 'object' }`（`src/tools.ts:508`）。DSH `snapshotToolValue` 遇到值为 `undefined` 的自有属性即判「value is not lossless JSON」；`validateJsonSchemaValue` 对 `null` 会报 `"value.contract" must be an object`。两条路都是 `ToolOutputError`。
- 单测 `tests/contract-tool.test.mjs:46-63` 直接调用 `pptsContractTool.execute()`，**绕过了 DSH 的输出校验**，所以没暴露。
- 影响：模板尚未 materialize 时，Agent 调 `action=status` 本想得到「尚未物化」提示，却收到工具错误（`Error: ...`），可能误判为环境/工具故障。`action=get`/`ensure` 会先物化，不走这个分支，所以只在 status 前置探测时触发。

**修法**（保持「字段缺失」语义，不返回 null/undefined）：

```ts
if (action === 'status') {
  const cached = readContract(record.id)
  return {
    ok: true,
    message: cached === null ? '契约尚未物化（action=get 或 ensure 可物化）' : `契约状态：${cached.status}`,
    contractStatus: cached?.status ?? 'none',
    ...(cached === null ? {} : { contract: cached, contractPath: contractFile(record.id) }),
  }
}
```

并增加「走真实输出校验」的测试夹具：每个工具每条 representative 调用，返回值先做 `JSON.stringify` 往返无损断言（不得丢键/丢数组项），再按 output.schema 校验。

### H-2【高】output.schema 声明不完整（PTC 类型不可见）

- `ppts_templates` 顶层实际会返回 `pack`、`userPack`、`path`（`src/tools.ts:358-377` 的 user pack detail 分支），但 `output.schema` 只声明到 `template`（`src/tools.ts:443-462`）。`templates[]` 内新增的 `source` 也建议声明在条目约定里（条目是 open object，schema 层面不会报错，但 PTC SDK 里 `Record<string, JsonValue>` 不可读）。
- `ppts_contract` 的 `contract` 声明为 open object，nested 字段可读性依赖 `Record<string, JsonValue>`；在 PTC 里访问 `result.contract.levels[0].role` 会退化为 `JsonValue` 索引，可读但无类型。若要更好体验，可把 `contract` 关键字段（`status/mode/levels/constraints/observed/error`）声明出来。
- 其余工具（check/render/job/task）实际返回字段均已在 schema 中声明；`ppts_job` 的 `job` 与 `ppts_task` 的 `blockers` 是故意开放的嵌套对象。
- 建议：新增字段时同步 output.schema；对可空字段用 `oneOf: [{type:'object'},{type:'null'}]`（合法子集）**或**（更推荐）缺省键不出现。禁止返回 `undefined` 值属性。

### H-3【高】错误语义统一：`code` + envelope

现状：除 `ppts_task done` 的 `contract-missing/no-artifact/invalid-artifact/qc-error/qc-blocked` 与 `qc-required`（`src/tools.ts:714-721, 845`）外，失败只有 `message`；且成功/失败都在同一个 `ok` 布尔里（`ok:false` 是正常成功结果，不是工具失败）。

**建议约定**（不改变「业务拒绝返回 ok:false」这一正确选择；只有参数装载失败才抛错）：

```ts
interface ToolFail { ok: false; code: FailCode; message: string; [detail: string]: unknown }
type FailCode = 'bad-args' | 'not-found' | 'conflict' | 'missing-dependency' | 'contract-missing'
  | 'no-artifact' | 'invalid-artifact' | 'qc-error' | 'qc-blocked' | 'render-failed'
  | 'io-error' | 'unsupported' | 'internal'
```

| 工具 | 建议失败码 |
|---|---|
| `ppts_check` | `ok:false` 时 `code: 'missing-dependency'`（缺 Python/编译桥）；`report` 保留 |
| `ppts_render` | `not-found`（文件不存在）/ `bad-args`（outDir 非已存在目录）/ `missing-dependency`（缺 Python/脚本/渲染链）/ `render-failed` |
| `ppts_templates` | `bad-args`（detail 缺 id）/ `not-found`（模板不存在）/ `io-error`（模板库读取失败） |
| `ppts_contract` | `bad-args`（缺 id）/ `not-found` / `unsupported`（模板包/内置模板不走契约） |
| `ppts_job` | `bad-args`（缺 jobId/workOrderId/kind/path）/ `not-found` / `conflict`（Job 状态或闸门顺序不允许） |
| `ppts_task` | `bad-args` / `not-found` / `conflict` / 既有 done 门五码；`qc-required` 可保留为兼容别名 |

每次失败都带 `code`；`message` 保持可读中文；输出 schema 给每个工具加 `code: { type: 'string', enum: [...] }`。`ok:false` 依旧在 `content` 里正常呈现（Agent 能读），不要 throw——throw 只会让模型看到 `Error: message` 并丢失结构化字段。

### H-4【高】有界输出：`ppts_templates list` 与 `ppts_render`

1. `ppts_templates list`：`builtinTemplates: loadBuiltinTemplates()`（`src/tools.ts:398`）直接返回 `BuiltinTemplate[]`，每项含 `thumbSvg`（320×180 SVG 源码，见 `src/builtin-templates.ts:99-156` 等每模板一段）与 `pack`（含 `layouts[]`、`frameworkSlots`、`samplesPath` 等）。内置模板 16 个基模板 + index.json 变体，单次返回可达数十 KB。Agent 选模板只需要 `id/name/scenario/tags/accent/darkMode/ratio/samplePages/thumb`，需要 layout 时再 `detail`。
   - 修法：新增 `leanBuiltinEntry(t)`（复用 `builtinToolEntry` 但去掉 `thumbSvg`；`list` 给 `pack: { darkMode, engineMin, layoutCount }` 或完全不给）；`detail` 继续返回完整 pack。
   - 同时 `constraints` 中由**全局 styleNotes** 拆出的条目在每个模板条目重复 N 次（`toToolEntry` 每次都 `constraintsOf(description, styleNotes)`，`src/tools.ts:272-283`）。建议条目 `constraints` 只放该模板自身的 `description` 拆条；全局 styleNotes 的约束在 `prefs` 之外单独返回一个 `globalConstraints: string[]`（或只保留在 `prefs.styleNotes` 原串，由技能层拆解）。
2. `ppts_render` 返回 `output` 文本（`src/tools.ts:128-131`）；成功时只给 message + 一段日志。改为结构化 `{ ok, message, outDir, pdfPath, pngPaths, pageCount }`（详见 §4.5）；日志可裁到 ≤1KB 或写文件。
3. `ppts_check` 的 `report` 可长达数千字；建议同时给结构化 `checks: [{id,status,detail}]`（解析 `--check` 输出或让 `build_pptx.py --check --json`），`report` 保留但截断到固定长度并给 `reportPath`。

### H-5【中】入参防御、枚举与约束

- raw 定义不做入参校验（§1.2）。建议新增零依赖 `src/schema-lite.ts`：实现子集所需的最小校验（type/required/additionalProperties/enum/items/嵌套 object），在 `execute` 开头调用 `validateArgs(parameters, args)`；不合法直接返回 `{ ok:false, code:'bad-args', message: violations.join('；') }`，不落盘。约 120 行，可避免 `stageKey` 拼错、`pages` 传字符串、`limit` 负数等。
- 具体修正：
  - `ppts_task.stageKey` 加 `enum: ['analyzing','planning','building','reviewing']`（schema 与 execute 双保险；目前 `STAGE_STATUS` 查不到时静默成功，`src/tools.ts:635-636`）。
  - `ppts_templates.action` / `ppts_contract.action` 是可选的（默认 list/get），而 `ppts_job.action` / `ppts_task.action` 是 required——口径不统一。建议保留默认但把「缺省值」写进参数 description（已有）并在 execute 用 `params.action ?? 'list'` 显式化；或统一 required。至少别在示例/文档里时有时无。
  - 数值范围只能写 description（子集无 minimum/maximum），但 execute 要校验并夹紧/拒绝：`stageIndex`（q 1 起正整数）、`stageTotal`（正整数）、`limit`（1–5）、`ppts_theme` 的 `width/height`（正整数且 ≤ 8192）。
  - `ppts_task.pages` / `ppts_job.pages` 目前 items 为 generic object：在 description 里已列字段，可接受；若要强约束可把 `items.properties` 展开（子集支持），但注意 `slots` 是开放对象、`page_goal` 别名等动态字段，保持 `additionalProperties:true`。

### H-6【中】描述与系统提示收敛（按 tool-design 逐条对照）

| tool-design 条款 | 现状问题 | 修法 |
|---|---|---|
| Start with minimal context（L1） | `ppts_templates` 描述 1048 字，前置大段 VI Build/脚本工作流；`SUPER_PPTS_GUIDANCE` 1683 字常驻 | 描述只留：用途、action 枚举一句话、何时调用、硬约束一句；工作流归 `skills/` |
| Make discovery explicit（L2） | detail 会隐式触发契约解析；`ppts_templates` 的 `pack` 字段不在 schema/描述中已列（且未声明） | 描述写明副作用；schema 声明 `pack/userPack/path`；`detail` 说明含 layouts/frameworkSlots |
| Keep critical constraints visible（L3） | 「模板契约 status=parsed 才能继续」在 contract、templates、guidance 三处重复；`ppts_job plan` 需 G0 已批准未写 | 只在 `ppts_contract` 描述+参数保留一次；`ppts_job` 的 plan 参数描述加「需 G0 已批准」 |
| Prefer bounded outputs（L4） | templates list 含 SVG；render 只回日志不回路路径；check 整段 report | 见 H-4；日志/报告给路径+摘要 |
| Use locality（L5） | `ppts_job get` 只回整个 job（含所有工单/证据，可能很大） | 可选 `action=get` 参数 `brief?: boolean`（缺省 false 只回 status/stage/nextAction/gates 摘要）；完整 job 另给 `detail=true` |
| Evaluate total work（L6） | Agent 为了查一个模板要先 list（数十 KB）再 detail；为拿 PDF/PNG 路径还要 glob 文件 | list 精简 + detail 完整 + render/export 直接回路径 |
| Describe behavior, not implementation（L11） | 描述里写 `template_spec.py`、`check_typography.py`、`vi_build`、`Presentation(path)` 等实现细节 | 这些留在 SKILL.md / references；工具描述说「读取模板契约」「返回契约」 |
| Put parameter rules on the parameter（L12） | `ppts_task` 的 action 描述重复枚举；同时 `detail` 的双重用途靠工具描述解释 | 参数规则写进对应参数描述；action 枚举已在 schema，描述不必逐项重抄 |
| Say each fact once（L13） | 同一规则在 guidance + 工具描述 + 参数描述重复 | guidance 瘦身为能力通告；细节仅一处 |
| Measure the change（L14） | 无改前后测量 | 加 `scripts/measure-tool-prompt.mjs`（统计 6 个工具定义 JSON 字符数与 `SUPER_PPTS_GUIDANCE` 字符数），改描述前后对比；建议目标：工具描述合计从约 2.7k 字降到 ≤1.2k 字，常驻 guidance 从 1683 字降到 ≤400 字 |

**描述改写示例（ppts_templates，目标 ≤320 字）**：

```text
查询插件模板库与生成偏好（Web 设置页「演示文稿」维护）。
action=list 全部模板+偏好+内置模板+用户模板包；detail 单条（模板/偏好/契约摘要；用户模板首次可能触发契约解析并缓存）；
history 生成画像（常用形态/模板/风格、大纲返工率）；recommend 按场景/行业/受众推荐候选。
用户说「按模板 X 制作 / 用我的模板」或 Brief 涉及模板时先调用本工具拿到 id/路径与偏好；
模板任务生成前必须再用 ppts_contract 读取排版契约（内置/自定义模板包除外）。
```

并把「constraints 是硬性验收项」「template_spec.py」「check_typography.py」「VI Build」等移到 `skills/ppts-pptx/SKILL.md`（已有对应章节）或 `ppts_templates` 的 `guidance`（随工具可见性渲染）。

**常驻 guidance 瘦身**：`src/index.ts:50` 建议只留「本机已装 dsh-super-ppts：三条交付线 + 何时用哪些工具 + 模板任务先读契约」，约 300–400 字；其余流程细节技能层已有（`skills/ppts-pptx/SKILL.md` 311 行、`skills/ppts-html/SKILL.md`），不要重复。

### H-7【中】取消与超时

- `runOne`（`src/python.ts:32-39`）与 `run`（`src/render.ts:19-25`）都没有传 `signal`；`execute` 也没有接收 DSH 的第二个参数 `exec`。DSH 0.4 明确「每个工具体接收调用方持有的 `exec.signal` 并应观察它」（`dsh-tools/README.md:139`）。
- 修法：`DshToolDefinition.execute: (args: any, exec?: { signal?: AbortSignal }) => Promise<unknown>`；`runOne(cmd,args,timeoutMs,signal?)` 传给 `execFile` 的 `{ signal }`；`runTasks` 里把 `exec?.signal` 透传到每个工具（`runCheck/runRender/...` 增加可选 signal 参数），`runTask/runJob` 每步写盘前检查 `signal?.aborted`（快速失败，不留半写文件——现有写入是 tmp+rename 原子写，安全）。
- `timeoutMs` 只是声明（DSH 不强制），保持现有 `execFile` timeout；注意 `ppts_task` 的 timeoutMs 300s 与 `runTemplateGate` 内 3×180s 串行脚本上界 540s 不匹配，`ppts_render` 360s vs 300s（当前 ok）。建议 `ppts_task` 调至 600s，或 `runPptxQc` 单脚本 timeout 降到 120s。

### H-8【中】解释器探测统一（venv 回落）

- `qc.ts:71` 与 `contracts.ts:277` 用 `findPythonFor(['pptx'])`（只探 PATH 的 python3//usr/bin/python3/python/py -3），不像 `findEnginePython` 那样回落 `~/.dsh/venvs/dsh-super-ppts/bin/python`（`python.ts:70-92`）。`ppts_check` 的安装指引把依赖装进这个 venv，结果「能生成、质检报缺 python-pptx」。
- 修法：在 `python.ts` 增 `findPptxPython()`：`findPythonFor(['pptx'])` → 若 `existsSync(engineVenvPython())` 再探一次 import pptx（直接返回 venv 解释器亦可，缺依赖由脚本报错暴露）；`qc.ts`、`contracts.ts`、新 `speaker-notes`/`ppts_qc` 共用。`runCheck`/`runRender` 只需要任意 Python 3（render 仅用 stdlib + soffice/pdftoppm），可继续 `findPython`。

### H-9【低】重复实现与口径漂移

- `constraintsOf`（`tools.ts:242-252`）与 `constraintsFrom`（`contracts.ts:138-148`）逻辑相同；`constraints` 的产物形状不同（`string[]` vs `{text,source}[]`）。统一：`contracts.ts` 导出 `constraintsFrom(description, styleNotes)`，tools 侧映射为 `entry.constraints = constraints.map(c => c.text)`，避免两处正则漂移。
- `findUserTemplate`（tools.ts:263-270）与 `findTemplateInRegistry`（job-qc.ts:50-52）各自查 registry；可复用 `findUserTemplate`（它已做 trim/大小写/id 精确逻辑）。
- 文件头注释与实际不符：`tools.ts:4-8` 写「工具面刻意收敛为 4 个」并只列 4 个；`index.ts:11-13` 同样只列 4 个；实际注册 6 个（`index.ts:118-123`）。更新为 6 个并补 `ppts_contract`/`ppts_job`/`ppts_task` 的一行说明。
- `ppts_templates` 描述称 `templates` 是「source=user 口径」，但 `TemplateToolEntry` 没有 `source` 字段（`tools.ts:216-229`）；`builtinToolEntry` 有 `source:'builtin'`，`userPacks` 有 `source:'user'`。给 `toToolEntry` 补 `source: 'user'`。

### H-10【低】副作用透明度

- `ppts_templates action=detail`（user 模板）会 `ensureContract`（`tools.ts:464-471`），首次触发 Python 解析并写 `<DSH_HOME>/super-ppts/template-contracts/<id>.json`，耗时可能数秒；描述只说「取单条」。在 `detail` 与 `ppts_contract` 描述注明；或把 `detail` 改为只读摘要、契约解析只留在 `ppts_contract ensure`（更干净，但 SKILL 当前依赖 detail 里 contract 摘要变 parsed？SKILL 要求再调 ppts_contract，故可改为不解析，`contract.status=none` 提示用 ppts_contract）。推荐后者，减少读工具的隐藏写副作用。
- `ppts_job action=artifact` 不校验路径存在/扩展名（`jobs.ts:572-617` 只在存在时记 size/sha）；`ppts_task action=artifact` 完全不校验（`tasks.ts:633-641`）。建议登记时校验 `existsSync` + 后缀；不存在则 `code:'invalid-artifact'` 并拒绝（门失败要到 done 才暴露，返工更贵）。

### H-11【低】host / 并发声明（DSH 0.4 新字段）

在 `DshToolDefinition` 增加可选字段并填：`host: 'independent'`（全部 6 个；都是本机 python/文件操作，路径为 DSH 主机本地路径）、`isConcurrencySafe?: (args) => boolean`（仅只读 action 为 true：`ppts_templates` 全部 action、`ppts_contract` 仅 status、`ppts_job` 仅 get、`ppts_task` 仅 get、`ppts_check`；写类一律 false/不声明）。同时给 `DshToolDefinition` 补 `deferLoading?: true` 与 `guidance?: { section?: string; text: string | ((tools: string[]) => string); order?: number }`，便于后续不用改注册代码。

### H-12【低】路径/权限护栏延续

- `runRender` 对显式 `outDir` 的「必须是已存在目录」护栏（`tools.ts:101-117`）是好实践；新工具 `ppts_qc.outDir`、`ppts_export.outDir`、`ppts_speaker_notes.outPath` 要沿用同一逻辑（不存在的显式目录拒绝；缺省输出到源文件同目录的子目录可以创建）。
- `ppts_speaker_notes` 的 `outPath` 建议限制在 `pptxPath` 同目录或已存在目录内，避免「顺手写任意路径」；`inPlace=true` 与 `outPath` 互斥。

---

## 3. 现有工具逐项评估

### 3.1 `ppts_check`（环境自检）

| 维度 | 优点（现状） | 问题/风险 | 修法（含落点） |
|---|---|---|---|
| 描述 | 224 字，短、可发现（「生成 PPTX 前先调用」），给了缺依赖时的手动修复命令 | 让 Agent 去跑 `python3 ... --ensure-deps` 正确；但未说明「已装/未装/缺渲染链」三种结果怎么读 | 保持；补一句「ok:false 时先读 report，再按其中提示处理；不要重复空跑」 |
| 参数 schema | 空对象 `required: []` + `additionalProperties:false`，合法 | 无参数，PTC 下为 `Record<string, never>`，正常 | 不动 |
| 输出 schema | `ok/message/report?` 声明的 3 字段与实际一致；report 为 `--check` 文本，含环境细节 | `report` 是未结构化长文本；Agent 要自己 parse；失败时 `ok:false` 但无 `code` | 新增 `code`（缺 Python→`missing-dependency`）；可选增 `checks: [{id,status,detail}]` + `reportPath`（完整报告落盘，模型拿摘要）；H-3/H-4 |
| 错误/超时 | `runOne` timeout 120s，`timeoutMs` 180s，含 4 次 python 探测（各 10s）上界约 160s，够 | 未响应 `exec.signal`；无 `host` 声明 | `signal` 透传；`host:'independent'`；H-7/H-11 |
| 上下文/成本 | 只读、低频（每次任务开头一次）；无状态 | — | 可声明 `isConcurrencySafe: true`（纯探测） |

**判定**：六个工具中最健康的一个；只做 H-3 失败码 + H-4 结构化报告增强，不动描述。

### 3.2 `ppts_render`（渲染验收：PPTX→PDF→PNG）

| 维度 | 优点（现状） | 问题/风险 | 修法（含落点） |
|---|---|---|---|
| 描述 | 143 字，短；说清「交付级 PPTX 在宣告完成前必须调用并通过视觉复核」 | 未说明成功返回值只有日志；未提「outDir 须已存在」只在参数里 | 描述补「成功返回 outDir/pdfPath/pngPaths/pageCount」；outDir 规则已在参数 description，OK |
| 参数 schema | `pptxPath` 必填 + `outDir` 可选；`additionalProperties:false`，合法 | 无页码范围/DPI 参数；`outDir` 必须已存在（护栏本身合理），但错误消息 only message 无 code | 可选保留；新 `ppts_export` 提供 width/height；错误加 `code: 'bad-args'` |
| 输出 schema | `ok/message/output?` 与实际一致（`tools.ts:191-201`） | **未回结构化路径**；`output` 是 stdout/stderr 截尾，Agent 需自己拼路径：`<outDir 或 deck 同目录/render_review>/<base>.pdf` 与 `<base>-NN.png`；`runRender` 直接起 `render_pptx.py`（`tools.ts:125-127`），没复用已写好且会校验 PDF/PNG 非空的 `renderPptxDeck`（`render.ts:27-44`） | `runRender` 改调 `renderPptxDeck`；output 增 `outDir/pdfPath/pngPaths/pageCount`（schema 同步），`output` 保留为裁剪日志（≤1KB）或删；`render.ts` 增 width/height/signal 入参 |
| 错误处理 | 缺文件、outDir 非目录、缺 Python/脚本都有中文说明 | 无 `code`；`outDir` 非目录与文件不存在分支没有结构化区分 | 按 H-3 补 `not-found/bad-args/missing-dependency/render-failed` |
| 上下文/成本 | 300s 串行渲染；输出截到 500 字符（失败时） | 成功时 `output` 可能数百行（soffice 日志 + pdftoppm 进度）。会整段进上下文 | 成功日志只留尾部 ≤800 字符或落盘 `render.log` |
| 安全/取消 | `outDir` 已存在目录护栏（M5）；`execFile` 参数数组、固定 cwd、timeout | 未响应 `exec.signal`；未声明 `host` | H-7/H-11；注意 `runRender` 里的 `statSync(candidate)` 需 try 已做 |

**判定**：引擎能力已到位、工具面没接好。优先改造（P1），并与新 `ppts_export` 共用 `renderPptxDeck`。

### 3.3 `ppts_templates`（模板库与生成偏好）

| 维度 | 优点（现状） | 问题/风险 | 修法（含落点） |
|---|---|---|---|
| 描述 | 信息全：list/detail/history 三 action、约束是硬性验收项、contract 摘要、builtin/user/userPacks 三分；有「何时必须调用」 | **1048 字**，含大量工作流/脚本实现细节（template_spec.py、check_typography.py、VI Build、Presentation(path)）；把工具描述写成了技能；templates 描述与「source=user」实际字段不符 | 按 H-6 改写为 ≤320 字；细节进 SKILL；补 `source` 字段或修正文案；`action` 描述改为只列 4 项（加 recommend 后） |
| action 枚举 | `['list','detail','history']`，默认 list（description 说明） | 缺 `recommend`（候选能力）；`history` 返回画像模型若没读 hint 可能把历史当强制 | 新增 `recommend`（见 §4.4）；history 的 hint 已说「历史让位于用户当下要求」，保留 |
| 参数 schema | `id` 可选、`additionalProperties:false`；detail 缺 id 时 execute 返回 ok:false 提示 | `id` 仅对 detail 必需，未在 schema 表达（子集无法表达条件必填）；缺 `scenario/industry/audience/query/limit`（recommend 需要）；无 `action` enum 的 recommend 值 | 加 recommend 五个参数；`id` description 已写「detail 时必填」，保留；H-5 入参校验 |
| 输出 schema | 顶层字段覆盖 list/detail/history 主要字段；`defaultTemplate` 缺省不出现（用了条件展开，正确） | **未声明 `pack` / `userPack` / `path`**（detail 命中自定义模板包时返回）；`builtinTemplates` 声明为 object 数组但内容含重型 `thumbSvg`；`templates` 条目内字段无类型约束；`history`、`prefs` 仅 `type:object` | 补声明 `pack`/`userPack`/`path`（可空用 `oneOf` 或省略）；list 精简（§H-4）；`prefs` 可显式列出字段；条目开放 object 可接受 |
| 错误处理 | 捕获 `TemplateStoreError` 与未知错误，返回 ok:false；detail not found 给「用 action=list 查看全部」 | 无 `code`；`runTemplates` 返回类型竞赛（`pack?: unknown`），与输出 schema 不一致；输入 `action` 若拼错（`histroy`）走默认 list 且 ok:true——**拼错动作静默降级** | `action` 非法值应返回 `bad-args`（而不是落回 list）；H-5；H-3 |
| 上下文/成本 | 一次调用给全模板+偏好，适合 Brief 阶段；每模板带 contract 摘要（帮 Agent 判断 parsed） | 见 H-4：SVG + 重复 constraints + 全量 pack；detail 有隐藏写（ensureContract） | list 精简；detail 不再隐式 ensureContract（或描述注明）；H-9 统一 constraints |
| 安全/取消 | 只读 registry（除 ensureContract）；路径来自 registry 白名单（templates.ts 的 id/路径防御）；`detail` 会写契约缓存 | 未声明 host、并发；detail 写盘副作用未标注 | 仅 `list/detail/history` 声明并发安全；detail 去写副作用或标注 |

**判定**：数据面最全、描述面最臃肿。先做 list 瘦身 + output 声明 + recommend，再做描述裁剪。

### 3.4 `ppts_contract`（模板排版契约）

| 维度 | 优点（现状） | 问题/风险 | 修法（含落点） |
|---|---|---|---|
| 描述 | 356 字，说清「模板任务生成前必须调用」「parsed 才能继续」「missing/ambiguous 用 needs-input 让用户裁决」「levels[].role 即 sp:<role>」——关键约束前置，符合 tool-design L3 | 未说明 `get` 无缓存会自动物化（其实描述里 action=get 写了「必要时物化」）；未说明内置/自定义模板包不适用（其他工具说，重复） | 基本保留；补「status=status 在未物化时仅返回 contractStatus；不含契约对象」即可 |
| action 枚举 | `['get','ensure','status']`，默认 get；参数说明清楚 | 无 `code`——ok:false 时 Agent 只能读 message；`status` 分支有阻断 bug（H-1） | 修 H-1；补 `code`（`bad-args/not-found/unsupported`）；H-3 |
| 参数 schema | `id` required；`action` 可选；合法 | 无 `source` 提示；id 同时支持 id 或名称，精确匹配（描述已说明） | 保留；H-5 |
| 输出 schema | `contract/contractPath/contractStatus/levels/constraints` 声明；`ok` 与 business 语义正确（parsed/free 才 ok） | **H-1**：status 未物化时 `contract:null` + `contractPath:undefined` → ToolOutputError；`levels/constraints` 与 `contract.levels/contract.constraints` 双份返回，payload 重复（层级多时增大）；`contract` 仅 open object | 条件展开；可选：默认只回 `contract`（完整），`levels/constraints` 仅在显式 `flat=true` 时返回，或保留兼容但 schema 声明；`contract` 关键字段可显式声明 |
| 错误处理 | 模板不存在、缺 id 都给中文可执行提示；`ensure` 失败会返回 contract.status=missing/ambiguous 而非抛错；`fallback` 清晰 | 没有错误码；`ensureContract` 里 `defaultRunSpec` 用 `findPythonFor(['pptx'])` 无 venv 回落（H-8）→ 只装 venv 的机器报「未找到可导入 python-pptx 的 Python 3」 | H-8；H-3；`status` 修后「未物化」语义可被 Agent 读取 |
| 上下文/成本 | 一次给 levelRules，正是生成需要的最小事实源；contract 摘要与 levels 重复但可接受 | 若模板层级多 + constraints 多，返回较大；`contract.observed.fonts/sizesPt` 也随 contract 回 | 可裁剪 `observed`（advisory）到必要字段或只在 `ensure` 回 |
| 安全/取消 | 契约缓存路径由 id 白名单正则约束（contracts.ts:67,150-154）；写用 tmp+rename；`ensure` 会起 Python（120s timeout） | 未响应 `signal`；未声明 host；`readContract` 校验不严（仅 shape 粗检）但风险低 | H-7/H-11 |

**判定**：语义设计是对的（parsed/free 才继续、不静默回落），但 `status` 分支是当前唯一的「必然失败」缺陷，必须最先修。

### 3.5 `ppts_job`（Job 流水线工单桥）

| 维度 | 优点（现状） | 问题/风险 | 修法（含落点） |
|---|---|---|---|
| 描述 | 367 字，入口条件清晰（消息以「【流水线工单】」开头）；说明机器门由宿主判定、用户门不能操作；action 一行一个 | 未写「action=plan 需 G0 已批准」；未说明各 action 的返回（job 全量）；未写 `workOrderId` 在 claim/complete/fail 必填之外的 `artifact` 不需要 | 把 plan 的 G0 前置写进 `pages`/`plan` 参数或描述；`workOrderId` 规则已在参数描述，够；补一句「返回 job 对象（含 gates/nextAction/workorders）」 |
| action 枚举 | 6 个齐全：get/claim/complete/fail/artifact/plan；`action` required，`jobId` required | 无 `plan` 的校验提示（`visualDirection` 必填在 jobs.ts:559，schema 未标 required，execute 不校验）→ 模型漏传时只得到 `页面规划缺少 visualDirection` 的 catch 消息；`complete` 的 summary 可为空，`fail` 的 reason 可为空（`tools.ts:935-936`） | execute 前校验：plan 需 non-empty visualDirection；fail 需 non-empty reason（否则 `bad-args`）；`workOrderId` 对 claim/complete/fail 的必填在 execute 已判（`tools.ts:933`）保持 |
| 参数 schema | `pages` items `{type:'object'}`（通用），`kind` enum 与 ArtifactKind 一致；`additionalProperties:false`；合法 | `pages` 字段未文档化到 items（description 里写了 `[{title,purpose,bullets,pageType}]`，但实际还接受 id/page_role/page_goal/layout/slots——jobs.ts:530-555，描述未同步） | 参数描述补「也接受 id/page_role/page_goal/layout/slots（模板包 outline）」；H-5 |
| 输出 schema | `ok/message/job?` 与实际一致；job 是 open object（含完整 gates/workorders/plan/artifacts） | 无 `code`；错误消息统一 `Job 工单操作失败：...`（把 `not-found` 与 `conflict` 混在一起）；`job` 全量返回，大 Job 的 gates.checks/evidence 可把上下文撑大 | 按 H-3 加 `code`（从 `JobStoreError.code` 透传：`bad-request→bad-args`、`not-found→not-found`、`conflict→conflict`）；可选 `action=get` 加 `lean` 参数（H-6 L5） |
| 错误处理 | 全部 try/catch 包住，不裸抛；状态机清晰（claim 检查 queued/串行/依赖；complete 只允许 running） | `addJobArtifact` 的 `kind` 未传/`path` 空时返回 message 而非 code；`artifact` 不校验文件存在（见 H-10）；未传 `producedBy` 固定 builder（无 sessionId 记录） | H-10 校验路径存在 + 后缀与 kind 匹配（pptx/pdf/png/html/script/report）；`claimWorkOrder(jobId, workOrderId, sessionId)` 可传 `exec` 的会话标识（若 DSH 提供）或新增 `sessionId` 可选参数 |
| 上下文/成本 | 只在流水线入口使用，低频；`job` 一读即含 `nextAction`，Agent 不用猜下一步 | `job` 体积可能大（累积的 artifacts/workorders/gates checks） | 可选 lean get；默认保留完整（流水线调试需要） |
| 安全/取消 | Job id 正则白名单（jobs.ts:22,212-216）；路径写入在 job 目录；时间短（timeoutMs 30s） | 未声明 host/并发；`complete`/`fail` 无写入校验 | H-11；`host:'independent'` |

**判定**：结构清楚，属于「补错误码 + 补必填校验 + 文档同步」的小修；`get` 的返回体量可选优化。

### 3.6 `ppts_task`（演示任务状态桥）

| 维度 | 优点（现状） | 问题/风险 | 修法（含落点） |
|---|---|---|---|
| 描述 | 687 字，把「何时必须用」「outline 后立即停止等确认」「confirmedOutlineVersion」「done 前产物登记」「模板门 blockers」「material ready/error」全部讲清——三态闸门的关键约束前置 | 很长，且与 `SUPER_PPTS_GUIDANCE` 的「任务状态桥」段重复；`done` 的闸门细节（code 列表、blockers 字段）在工具描述与 output 描述重复；action 描述重复枚举 | 保留「outline 后必须停止」「done 前登记产物」「模板任务先跑门」三条硬约束；把字段形状/枚举移到参数与 output 描述；GUIDANCE 里同一段删掉 |
| action 枚举 | 8 个齐全：stage/outline/artifact/material/needs-input/fail/done/get；`action`+`taskId` required | `stageKey` 无 enum（H-5）；`artifactType` enum 仅 pptx/pdf/html（没有 png，而新 export 产出 png 交付，登记不了）；`done` 在非模板任务完全跳过产物检查（`tools.ts:710-731`）——没登记产物也能 completed | `stageKey` 加 enum；`artifactType` 增 `png`（需同步 tasks.ts 的 `TaskArtifact` 类型与面板）；`done` 至少对非模板任务要求已登记主产物（pptx/html），否则 `code:'no-artifact'`（保留模板任务的 qc 门）；H-5 |
| 参数 schema | `pages` 通用 object 数组；`artifactPath/question/reason/detail` 等参数描述具体；`additionalProperties:false` | `artifactPath` 不校验存在/扩展名/是否在工作区（done 门才校验路径在工作区，`tools.ts:804-809`）；`pages` 形状只靠 description；`detail` 双用途（stage 说明 / material 错误原因）已在描述写明，可接受 | execute 校验 artifact：`existsSync` + `.pptx/.pdf/.html` 与 `artifactType` 一致 + 在工作区内（若 task.workspace.path 有）；否则 `invalid-artifact` 并提示 |
| 输出 schema | `ok/message/taskId/status/outlineVersion/confirmedOutlineVersion/pageCount/materialId/materialStatus/code/blockers/reports` 均已声明；`done` 失败时 `reports` 给证据路径——很好；`runTask`/`runTaskDone` 对未知 action 显式失败（`tools.ts:745-752`，避免拼错静默成功） | 除 `done` 外所有失败无 `code`；`status` 只是 `type:string`（可写枚举 taskStatus 值，但 `TaskStatus` 不在该包内暴露给 schema，可选）；`blockers` items 为 open object，可接受 | 补 `code`（H-3）；`status` 可枚举化（analyzing/waiting-outline/building/reviewing/needs-input/failed/completed/cancelled 等，需与 tasks.ts 对齐） |
| 错误/校验 | 缺少 taskId 返回中文提示；`stageKey` 为空；`artifactType/artifactPath` 缺失；`materialId/materialStatus` 校验；`question/reason` 必填校验；`TaskStoreError` 捕获；`runTask` 内部有模板任务绕过守卫（`tools.ts:711-721`） | `stageIndex/stageTotal` 用 `Number(...)` 可为 NaN 落盘（JSON 成 null，后续面板读不到）；`stageKey` 拼错静默 ok（H-5）；`action=outline` 空 pages 会在 `saveOutline` 抛 `bad-request`（被 catch 成「任务状态桥失败：大纲至少需要一页」，可读但无 code） | `stageIndex/stageTotal`：非正整数→`bad-args`；`stageKey` enum；`pages` 空数组提前返回 `bad-args`；H-3 |
| 上下文/成本 | 只回状态与版本号，**不发 task 全量**（比 `ppts_job` 更克制）；`blockers` 只在 done 失败时给——有界 | `done` 的 `blockers` 可能很多（逐 shape），全量进上下文（但修脚本需要） | 保留；可选 `blockers` 限 50 条 + `blockersTruncated`（tool-design L5 的省略标注），默认先全给 |
| 安全/取消 | `runTemplateGate` 用 `ensureContract` + `runPptxQc`（固定脚本、参数数组）；qc 报告写 `<taskDir>/qc`；`artifactPath` 工作区校验；未改模板文件 | `ppts_task` timeoutMs 300s < 3×180s 串行上界（H-7）；未响应 signal；`artifact` 不校验文件；`'done'` 对非模板无产物门；`host` 未声明 | H-7（timeout 提到 600s）；H-10；H-11；done 产物检查 |

**判定**：语义最复杂、描述最必要；当前问题是「校验缺口 + 错误码 + 非模板任务无产物门」。修完后再考虑把 `done` 的门迁移到新 `ppts_qc`（同一 runner）。

### 3.7 合并 / 拆分判断

| 工具或候选 | 判断 | 理由 |
|---|---|---|
| `ppts_task` vs `ppts_job` | **保持两个工具**，不合并 | 两套存储（`tasks.ts` vs `jobs.ts`）、两套入口信号（「任务 ID：」 vs 「【流水线工单】」）、两套状态机（waiting-outline 大纲确认门 vs G0–G5 闸门+工单队列）。合并需要判别字段且会模糊「outline 后立即停止」的强约束 |
| `ppts_check` vs `ppts_render` | **保持分开** | 一个是环境探测（只读、无产物），一个是产物渲染（写文件、耗时、交付级必须验收）。合并会让「交付前必须调用」的约束指向一个含探测分支的工具 |
| `ppts_templates` vs `ppts_contract` | **保持分开**，但 `detail` 不再隐式物化契约 | templates 是低频只读数据面；contract 是生成前硬门（parsed/free 语义 + 触发 Python 解析/写缓存）。拆开才能让 `ppts_contract` 的「必须先调用」保持聚焦 |
| `ppts_render` vs 新 `ppts_export` | 推荐**独立 `ppts_export`**；若严控工具数，可退化为 `ppts_render action='review'|'deliver'`（缺省 review） | 两者共享 `renderPptxDeck`；区别在输出目录/是否成对交付/是否回结构化路径。独立工具语义清楚；合并可少一条工具定义（约 150 字描述） |
| 新 `ppts_qc` vs `ppts_task done` 内部门 | **新工具独立 + 共用 `runPptxQc`** | Agent 需要在登记/done 之前就能自检；`done` 门继续保留为状态机兜底（防绕过），两者调同一 `runPptxQc`，不两套实现 |
| `ppts_speaker_notes` | 独立工具（不并入 export） | 它是「写回 PPTX」的独立动词，与导出成对产物无关；复用已有 `add_speaker_notes.py`，描述可很短 |
| `ppts_templates.recommend` | **作为 action，不新增工具** | 同一数据域（模板库+偏好），只是查询方式变了；新增 `recommend` action 无需多一条工具定义 |
| `ppts_theme` / `ppts_icons` | 独立工具（纯本地计算/检索） | 与现有 6 个工具无共享状态；都可声明为并发安全、host independent；描述可控制在 ~200 字 |

---

## 4. 新工具 / 新 action 方案（按价值排序）

> 所有 schema 均按 §1.3 的受支持子集书写：单 `type`、标量 `enum`、`oneOf`（可空时）、`additionalProperties` 布尔、无 `minimum/maximum/pattern/minLength`。数值范围写在 `description` 里、在 execute 内校验。
> 公共约定：每个新工具的成功/失败都沿用 `{ ok, code?, message, ... }` envelope（H-3）；不返回 `undefined` 值属性；`execute(args, exec)` 可访问 `exec.signal`；`host: 'independent'`；只读类声明 `isConcurrencySafe`。

### 4.1 【P0】`ppts_qc`：PPTX 三道机器门 / HTML 静态门一次跑完

**价值**：目前 `runPptxQc` 只在 `ppts_task done` 与 Job 流水线内可达（`tools.ts:811-832`、`job-qc.ts`）；Agent 想在登记/done 之前自检，只能手跑 Python 脚本，容易漏跑 conformance 或错用参数。一个只读（除报告落盘）的 `ppts_qc` 把「结构 + 排版 + 模板一致性」一次跑完，并给出 `blockers`，是最能减少返工的缺口。

**name**：`ppts_qc`

**description 草案**：
```text
对 PPTX 跑机器质检（结构 → 排版 → 模板一致性），或对 HTML 跑静态门（存在/文档结构/自包含）。
生成后、登记产物或 done 之前先自检；交付级任务必须 ok:true 才算过。
templateId 只传用户上传模板（内置/自定义模板包不跑一致性门）。
不替代 ppts_render 的逐页视觉复核。
```

**parameters（JSON Schema 草案）**：
```json
{
  "type": "object",
  "properties": {
    "path": {
      "type": "string",
      "description": "待检查的 .pptx 绝对路径（或相对当前工作目录）；也接受 .html/.htm（只跑 HTML 静态门）"
    },
    "templateId": {
      "type": "string",
      "description": "可选：用户上传模板 id 或名称；给了就额外跑模板一致性门（要求契约 parsed/free）。内置模板包/自定义模板包不要传"
    },
    "outDir": {
      "type": "string",
      "description": "可选：报告输出目录；必须是已存在的目录。缺省为 path 同目录下 qc_review/"
    }
  },
  "required": ["path"],
  "additionalProperties": false
}
```

**返回结构（output.schema 草案）**：
```json
{
  "type": "object",
  "properties": {
    "ok": { "type": "boolean" },
    "code": {
      "type": "string",
      "enum": ["bad-args", "not-found", "missing-dependency", "contract-missing", "qc-error", "qc-blocked", "unsupported-template", "io-error"]
    },
    "message": { "type": "string" },
    "format": { "type": "string", "enum": ["pptx", "html"] },
    "checks": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": { "type": "string" },
          "status": { "type": "string", "enum": ["PASS", "FAIL", "WARN", "UNVERIFIED", "ERROR"] },
          "reportPath": { "type": "string" },
          "detail": { "type": "string" }
        },
        "additionalProperties": true
      }
    },
    "blockers": { "type": "array", "items": { "type": "object" }, "description": "失败项原始结构（check/detail/…），供修生成脚本" },
    "reports": { "type": "array", "items": { "type": "string" } },
    "slideCount": { "type": "number" },
    "template": { "type": "object", "description": "{id,name,contractStatus,contractHash}；未传 templateId 时不出现" }
  },
  "required": ["ok", "message"]
}
```

**返回示例（摘要）**：`{ "ok": true, "message": "机器门通过（3 项）", "format": "pptx", "checks": [{"id":"structure","status":"PASS","reportPath":"..."},{"id":"typography","status":"PASS","reportPath":"..."},{"id":"conformance","status":"PASS","reportPath":"..."}], "blockers": [], "reports": ["..."], "slideCount": 12, "template": {"id":"tplx","name":"公司模板","contractStatus":"parsed"} }`

**实现落点**：
- 复用：`src/qc.ts` 的 `runPptxQc`（已返回 `{ok,checks,blockers,reports,slideCount,error}`，`qc.ts:62-136`）；`src/html-qc.ts` 的 `checkHtmlFile`；`src/tools.ts` 的 `findUserTemplate`；`src/contracts.ts` 的 `ensureContract`。
- 新增：在 `src/qc.ts` 加 `runQcRequest({ path, templateId?, outDir? }): Promise<QcResult & {format; template?}>`（或在 `src/tools.ts` 内实现 `execute`，不新增文件亦可）。
- 伪代码：
```ts
const target = resolve(args.path)
if (!existsSync(target)) return fail('not-found', ...)
const ext = extname(target).toLowerCase()
if (ext === '.html' || ext === '.htm') {
  const html = checkHtmlFile(target)
  return { ok: html.ok, ...(html.ok ? {} : {code:'qc-blocked'}), message: ..., format:'html', checks: html.items, blockers: html.blockers, reports: [] }
}
if (ext !== '.pptx') return fail('bad-args', ...)
let contract = null; let template
if (args.templateId) {
  const record = findUserTemplate(args.templateId)
  if (!record) return fail('not-found', '模板不存在...')
  contract = await ensureContract(record)
  if (contract.status !== 'parsed' && contract.status !== 'free') return fail('contract-missing', ...)
  template = { id: record.id, name: record.name, contractStatus: contract.status, contractHash: contractContentHash(contract) }
}
const qcDir = args.outDir !== undefined ? requireExistingDir(args.outDir) : join(dirname(target), 'qc_review')
const qc = await runPptxQc({ deckPath: target, contract, qcDir, deps: { signal: exec?.signal } })
if (qc.error !== undefined) return fail('qc-error', qc.error, { reports: qc.reports })
return { ok: qc.ok, ...(qc.ok ? {} : {code:'qc-blocked'}), message: qc.ok ? `机器门通过（${qc.checks.length} 项）` : `机器门未通过：${qc.blockers.length} 项`, format:'pptx', checks: qc.checks, blockers: qc.blockers, reports: qc.reports, ...(qc.slideCount !== undefined ? {slideCount: qc.slideCount} : {}), ...(template ? {template} : {}) }
```
- 另建议把 `ppts_task done` 内部门（`runTemplateGate`，`tools.ts:776-832`）改为调用同一 `runQcRequest`，确保「自检」与「收口门」参数永不漂移。

**风险**：
- 3 个 Python 脚本串行上界 540s（`qc.ts:112` 每个 180s）；`timeoutMs` 需设 600000，并接受 `signal` 以在取消时终止。
- 无模板契约时只跑 structure + generic typography（最小字号 8pt，`qc.ts:37`）；不要向 Agent 暗示「无模板也跑 conformance」。
- 传内置/自定义模板包 id 会得 `not-found`（`findUserTemplate` 只查 registry）；可在 execute 先区分并给 `unsupported-template` 语义化提示。
- `outDir` 写盘目录需沿用 `runRender` 的「已存在目录」护栏（`tools.ts:101-117`）。

### 4.2 【P1】`ppts_speaker_notes`：写入逐页演讲备注

**价值**：SKILL.md:82-84 要求「Brief 要求演讲备注时在页面规划阶段起草，构建后用 `add_speaker_notes.py` 写入」，但 Agent 只能手写 JSON 临时文件再跑 Python（已存在脚本 `skills/ppts-pptx/scripts/add_speaker_notes.py`），容易漏跑写后结构校验。工具化后 1 次调用完成写入 + 结构校验 + 返回路径。

**name**：`ppts_speaker_notes`

**description 草案**：
```text
把逐页演讲备注写入 PPTX 的 notes 页（放映者视图可见）。
notes 为 [{page,text}]，page 从 1 起，未列出的页保持原备注；
缺省另存为 <deck>.notes.pptx（不覆盖原文件），inPlace=true 才原地改写。
写入后自动跑结构校验；校验失败时产物不要交付。
```

**parameters（JSON Schema 草案）**：
```json
{
  "type": "object",
  "properties": {
    "pptxPath": { "type": "string", "description": "待写入备注的 PPTX 绝对路径（或相对当前工作目录）" },
    "notes": {
      "type": "array",
      "description": "逐页备注（最多 200 条；每页文本建议 ≤2000 字）",
      "items": {
        "type": "object",
        "properties": {
          "page": { "type": "integer", "description": "1 起页码" },
          "text": { "type": "string", "description": "该页备注（非空）；未列出的页保持原备注" }
        },
        "required": ["page", "text"],
        "additionalProperties": false
      }
    },
    "inPlace": { "type": "boolean", "description": "true=原地改写 pptxPath；缺省 false，输出同目录 <deck>.notes.pptx（或 outPath）" },
    "outPath": { "type": "string", "description": "可选：输出 .pptx 路径（不得与 inPlace=true 同用；必须在 pptxPath 同目录或已存在目录内）" }
  },
  "required": ["pptxPath", "notes"],
  "additionalProperties": false
}
```

**返回结构（output.schema 草案）**：
```json
{
  "type": "object",
  "properties": {
    "ok": { "type": "boolean" },
    "code": { "type": "string", "enum": ["bad-args", "not-found", "missing-dependency", "out-of-range", "validation-failed", "io-error"] },
    "message": { "type": "string" },
    "outPath": { "type": "string", "description": "写入后的 PPTX 路径" },
    "written": { "type": "number", "description": "写入的页数" },
    "totalPages": { "type": "number", "description": "deck 总页数" },
    "validated": { "type": "boolean", "description": "写入后 validate_pptx.py 是否 PASS" }
  },
  "required": ["ok", "message"]
}
```

**实现落点**：
- 复用：`skills/ppts-pptx/scripts/add_speaker_notes.py`（`--notes <json>` / `--note` / `--in-place`；已内嵌写入后 `validate_pptx.py` 结构校验，`add_speaker_notes.py:105-123`）。
- 新增 `src/speaker-notes.ts`：`runSpeakerNotes(input, deps)`：
```ts
// 1) 校验：pptx 存在且后缀 .pptx；notes 非空、page 为 ≥1 整数、text 非空、page 不重复；
//    inPlace && outPath 互斥；outPath 后缀 .pptx；
// 2) 写 notes JSON 到 mkdtempSync(join(tmpdir(),'ppts-notes-'))，形如 {"1":"...","3":"..."}；
// 3) python = await findPptxPython()（H-8）；args = [script, pptxPath, '--notes', tmpJson]；
//    inPlace 则追加 '--in-place'，否则追加 '--out', outPath（需给脚本加 --out 参数；或运行时改名为 outPath）；
// 4) runPython(python, args, 120_000, exec?.signal)；解析 stdout 的「已写入 N 页备注（共 M 页）」；
//    result.ok=false → 按 stderr 是否含「页码越界」→ out-of-range，含「结构校验未通过」→ validation-failed，否则 io-error；
// 5) 成功返回 { ok:true, outPath, written, totalPages, validated:true }；finally 清理临时目录。
```
- 为 `add_speaker_notes.py` 增加 `--out <path>`（可选；不传保持旧行为）比在 Node 里 `copyFileSync` 更干净；两种都行。
- 可选的技能层接线：SKILL.md:82-84 与 `references/review-and-delivery.md` 把「构建后用 add_speaker_notes.py」改为「用 ppts_speaker_notes 工具」。

**风险**：
- `inPlace=true` 会在校验失败时留下已改写的原文件（脚本先保存再校验，`add_speaker_notes.py:105-123`）；默认 `inPlace=false`，并在描述里警告；若校验失败，返回 `ok:false` 并提示「文件已写出但校验失败，不要交付」。
- 需要 python-pptx（脚本自带检查）；`findPptxPython()` 无 venv 回落会失败（H-8 必须一起做）。
- 备注只写 notes 页，不改幻灯片内容；不应把长段落硬塞进备注（description 给出 2000 字建议上限）。
- 未与 `ppts_task` 的 artifact 自动挂钩；调用方需照常登记产物（outPath 作为 pptx 产物；若 inPlace，路径即原 pptx）。

### 4.3 【P1】`ppts_export`：PPTX → PDF + PNG 成对交付

**价值**：`render_pptx.py` 本来就同时产 PDF 和逐页 PNG，但 `ppts_render` 把它们放在 `render_review/` 且只回日志；用户要「PDF + PNG 成对交付」时，Agent 得自己找路径、复制到交付目录并登记。导出工具复用 `render.ts` 的 `renderPptxDeck`，返回三件套路径，并可在 Job 里登记 `pdf`/`png` 工件。

**name**：`ppts_export`

**description 草案**：
```text
PPTX 成对导出交付件：LibreOffice 转 PDF + poppler 逐页 PNG，输出到 outDir（缺省 PPTX 同目录 deliver/）。
返回 pdfPath、pngPaths、pageCount；交付时把 PDF 与 PNG 路径一起登记/交付。
仅做导出，不替代 ppts_render 的逐页视觉复核。需要本机 soffice + pdftoppm。
```

**parameters（JSON Schema 草案）**：
```json
{
  "type": "object",
  "properties": {
    "pptxPath": { "type": "string", "description": "待导出的 PPTX 绝对路径（或相对当前工作目录）" },
    "outDir": { "type": "string", "description": "可选：导出目录；必须是已存在的目录。缺省为 PPTX 同目录下 deliver/" },
    "width": { "type": "number", "description": "可选：PNG 宽度像素（正整数，缺省 1280）" },
    "height": { "type": "number", "description": "可选：PNG 高度像素（正整数，缺省 720）" }
  },
  "required": ["pptxPath"],
  "additionalProperties": false
}
```

**返回结构（output.schema 草案）**：
```json
{
  "type": "object",
  "properties": {
    "ok": { "type": "boolean" },
    "code": { "type": "string", "enum": ["bad-args", "not-found", "missing-dependency", "render-failed", "io-error"] },
    "message": { "type": "string" },
    "outDir": { "type": "string" },
    "pdfPath": { "type": "string", "description": "导出 PDF 的绝对路径" },
    "pngPaths": { "type": "array", "items": { "type": "string" }, "description": "逐页 PNG 绝对路径（按页序）" },
    "pageCount": { "type": "number", "description": "PNG 页数（= PDF 页数）" }
  },
  "required": ["ok", "message"]
}
```

**实现落点**：
- 复用：`src/render.ts:27-44` 的 `renderPptxDeck`（已校验 `pdf` 非空与 PNG 列表）；`skills/ppts-pptx/scripts/render_pptx.py`（已有 `--width/--height`，`render_pptx.py:59-60`，但 `renderPptxDeck` 还没透传，需加可选 `width`/`height` 参数并拼进 args；再透传 `signal` 到 `run`）。
- 新增 `src/export.ts` 或直接在 `render.ts` 加 `exportDeck(input, signal)`：校验 pptx 存在且 `.pptx`；显式 outDir 用 `requireExistingDir` 护栏；缺省 `outDir = join(dirname(pptx), 'deliver')`；调用 `renderPptxDeck`；成功返回 `{ok:true, outDir, pdfPath, pngPaths, pageCount: pngPaths.length}`；失败映射 `render-failed` / `missing-dependency`（错误文本含「未找到」）。
- 注意 `outDir` 缺省由 `renderPptxDeck` 内 `mkdirSync(outDir, {recursive:true})` 创建（`render.ts:30`）；只对**显式** outDir 要求已存在。
- 与 `ppts_render` 的关系：`ppts_render` 改调同一 `renderPptxDeck`（§4.5），二者共用脚本实现与超时逻辑，不再各自 `runOne`。

**风险**：
- 渲染链依赖（soffice + pdftoppm）不可用时返回 `missing-dependency`；`ppts_check` 已探测，但不应假设一定可用。
- 同名覆盖：`outDir` 中已存在 `<base>.pdf` / `<base>-NN.png` 会被覆盖（脚本行为）；如需保留旧版，由调用方选不同 outDir。
- 页码命名与 PDF 页数：`renderPptxDeck` 只按 `<base>*.png` 排序收集；建议在 export 里断言 `pngPaths.length > 0` 并作为 `pageCount`（已有）；不额外解析 PDF（pdftoppm 已保证页数一致）。
- 仍然需要视觉复核（`ppts_render` + 模型逐页看图）；description 已写明不替代视觉复核。

### 4.4 【P1】`ppts_templates` 新增 `action=recommend`（不新增工具）

**价值**：`list` 一次约几十 KB（16+ 内置模板 + 用户模板 + 用户模板包），而 Agent 在 Brief 阶段只需要 2–3 个候选。按场景/行业/受众的确定性打分把「读全量再挑」变成「一次推荐 + 理由」，既省上下文又提升选模板质量；历史画像（已有 `history`）可作为并列依据。

**name**：`ppts_templates`（`action=recommend`）

**description 增补**：list 段后加「recommend：按 scenario/industry/audience/query 推荐 1–5 个候选（含得分与理由；仅候选，不代替用户确认）。」其余按 H-6 裁剪。

**parameters（增量 JSON Schema 草案）**：
```json
{
  "type": "object",
  "properties": {
    "action": {
      "type": "string",
      "enum": ["list", "detail", "history", "recommend"],
      "description": "list（缺省）=全部模板+偏好；detail=单条；history=生成画像；recommend=按场景/行业/受众推荐"
    },
    "id": { "type": "string", "description": "action=detail 时必填：模板 id 或名称（精确，不区分大小写）" },
    "scenario": { "type": "string", "description": "recommend：使用场景（如 季度汇报/融资路演/教学培训/技术分享/产品发布）" },
    "industry": { "type": "string", "description": "recommend：行业或领域（如 医疗/政务/制造/教育/电商/金融/能源）" },
    "audience": { "type": "string", "description": "recommend：受众（如 高管/客户/学生/投资人/同行工程师）" },
    "query": { "type": "string", "description": "recommend：补充关键词或用户原话（与 scenario/industry/audience 合并打分）" },
    "limit": { "type": "integer", "description": "recommend：返回条数（1–5，缺省 3；超界夹紧）" }
  },
  "required": [],
  "additionalProperties": false
}
```

**返回结构（output.schema 增量）**：
```json
{
  "recommendations": {
    "type": "array",
    "items": {
      "type": "object",
      "properties": {
        "id": { "type": "string" },
        "source": { "type": "string", "enum": ["builtin", "user", "user-pack"] },
        "name": { "type": "string" },
        "scenario": { "type": "string" },
        "tags": { "type": "array", "items": { "type": "string" } },
        "accent": { "type": "string" },
        "darkMode": { "type": "boolean" },
        "score": { "type": "number" },
        "reasons": { "type": "array", "items": { "type": "string" } },
        "path": { "type": "string", "description": "内置包=base.pptx 路径；用户模板=.pptx 路径；用户包=base.pptx 路径" },
        "thumb": { "type": "string" },
        "layoutCount": { "type": "number" }
      },
      "additionalProperties": true
    }
  },
  "gaps": { "type": "array", "items": { "type": "string" }, "description": "recommend：还缺的决策信息（如未给受众/场景），供向用户追问" }
  "hint": { "type": "string" }
}
```

**打分实现（`src/recommend.ts`，确定性、零依赖、不调 LLM）**：
```ts
// 候选集：内置模板（loadBuiltinTemplates，投影 scenario/tags/description/darkMode/pack.layouts）
//       + 用户上传模板（registry.templates：name/description；无 scenario/tags）
//       + 用户模板包（listUserPacks：scenario/tags/accent/darkMode/layoutCount）
// 关键词语料：把 query/scenario/industry/audience 按空白与标点切分 + 中文 2-gram；
// 同义词表（内置常量）：如 汇报→周报/季度汇报/述职、路演→融资/BP、医疗→healthcare、
//   政务→government、教育→teaching/academic、发布→product-launch、数据→数据/监控、
//   品牌→marketing/minimal/editorial、架构→tech-sharing、绿色→esg、工程→engineering。
// 得分（每命中一次 +1 权重，可叠加）：
//   scenario 命中 scenario 文本 +3；tags 命中 +2；description 命中 +1；
//   行业同义词映射到模板 tags/scenario +2；history 的 byTemplate 次数作 tie-break +0.5；
//   受众词若命中（高管→exec-review、投资人→bp-roadshow、学生→teaching/academic） +1；
// 排序：score desc；同分：内置优先于用户，再按 id。取 top limit。
// 全 0 分：回退 builtin-minimal（或用户默认模板）并 reasons=["无明确匹配，回退中性模板"]；
// gaps：未给 scenario 且未给 query → ["未提供使用场景或主题"]；未给 audience → ["未提供受众"]；
//       scenario 有而 industry 空且候选前两名分差 <=1 → ["可补充行业以缩小候选"]。
// 返回：{ ok:true, message:`推荐 N 个候选（…）`, recommendations, gaps, hint:'推荐只是候选，最终模板由用户确认；不要替用户拍板' }
```

**实现落点**：`src/recommend.ts`（新文件，纯函数 `recommendTemplates(input, deps)`，deps 注入 registry/builtin/userPacks 以便测试）；`src/tools.ts` 的 `runTemplates` 增加 `recommend` 分支；`output.schema` 增加 `recommendations`/`gaps`。

**风险**：
- 打分是启发式，可能有误配；必须返回 `reasons` 与 `hint`，让 Agent 把理由展示给用户确认，而不是直接按推荐生成。
- 用户上传模板没有 `scenario/tags`，命中率低；`gaps` 应提示可让用户补充模板描述。
- 中文分词仅到 2-gram/同义词表，不做语义向量；不要宣称「智能推荐」。
- `limit` 上限 5、返回条目只带轻量字段（不带 thumbSvg/layouts 全量）。

### 4.5 【P1】现有 `ppts_render` 结构化输出升级（不是新工具）

**改动**：description 补「成功返回 outDir/pdfPath/pngPaths/pageCount」；parameters 不变（可加 `width`/`height` 可选，与 export 对齐）；output.schema 改为：
```json
{
  "type": "object",
  "properties": {
    "ok": { "type": "boolean" },
    "code": { "type": "string", "enum": ["bad-args", "not-found", "missing-dependency", "render-failed"] },
    "message": { "type": "string" },
    "outDir": { "type": "string" },
    "pdfPath": { "type": "string" },
    "pngPaths": { "type": "array", "items": { "type": "string" } },
    "pageCount": { "type": "number" },
    "output": { "type": "string", "description": "可选：裁剪后的渲染日志（≤800 字符）" }
  },
  "required": ["ok", "message"]
}
```
**实现**：`runRender`（`tools.ts:96-132`）保留 pptx 存在性与 outDir 护栏后，改调 `renderPptxDeck({ deckPath: pptxPath, outDir: outDir ?? join(dirname(pptxPath), 'render_review') })`；成功返回 `renderPptxDeck` 的 `pdfPath/pngPaths`；失败返回 `render-failed` + error 尾段；日志不再单独起进程，`output` 可从脚本 stdout 取得（需要 `renderPptxDeck` 增可选 `onLog` 或返回 `stdout` 尾段）。

### 4.6 【P2】`ppts_theme`：品牌色/行业/情绪 → 主题 token 色板 + WCAG 对比度校验

**价值**：SKILL.md:93-96 要求视觉方向锁定「背景主色/强调色/语义色/文字色 + 字体 + 栅格」，并要求用 `ThemeComposer` 固化显式取值；但没有任何机器校验保证配色可读。一个纯计算工具把「品牌色 → 语义 token + 对比度报告」确定化，既减少「AI 乱配色」，也能作为 HTML/PPTX 共用的主题源。

**name**：`ppts_theme`

**description 草案**：
```text
由品牌主色（或行业/情绪）生成成对的语义主题 token（浅色或深色），并逐对做 WCAG 对比度校验。
返回 tokens（bg/surface/text/textMuted/primary/onPrimary/accent/success/warning/danger/border/chart[]）、checks、css 变量与是否做了明度微调。
用于视觉方向锁定：先把 token 定下来，再用于生成；缺省自动微调至 AA，strict=true 时不达标即失败。
```

**parameters（JSON Schema 草案）**：
```json
{
  "type": "object",
  "properties": {
    "brandColor": { "type": "string", "description": "主品牌色 #RRGGBB（与 industry/mood 至少给一个）" },
    "mode": { "type": "string", "enum": ["light", "dark"], "description": "浅色或深色主题（缺省 light）" },
    "industry": { "type": "string", "description": "行业（医疗/政务/金融/科技/教育/制造/消费/能源）；未给 brandColor 时据此取默认色相" },
    "mood": { "type": "string", "enum": ["专业", "克制", "活力", "温暖", "科技", "高级", "庄重"], "description": "情绪基调，影响饱和度与对比策略" },
    "audience": { "type": "string", "description": "可选：受众，仅作记录与文案提示，不参与颜色计算" },
    "strict": { "type": "boolean", "description": "true=任一必需对比度不达标就 ok:false；缺省 false：自动微调并报告" }
  },
  "additionalProperties": false
}
```

**返回结构（output.schema 草案）**：
```json
{
  "type": "object",
  "properties": {
    "ok": { "type": "boolean" },
    "code": { "type": "string", "enum": ["bad-args", "contrast-failed"] },
    "message": { "type": "string" },
    "tokens": { "type": "object", "description": "bg/surface/surfaceAlt/text/textMuted/primary/primaryHover/onPrimary/accent/success/warning/danger/border/chart[]（全部 #RRGGBB）" },
    "checks": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "pair": { "type": "string", "description": "如 text/bg、onPrimary/primary" },
          "fg": { "type": "string" },
          "bg": { "type": "string" },
          "ratio": { "type": "number", "description": "WCAG 对比度（1–21）" },
          "min": { "type": "number", "description": "要求下限：正文 4.5，大字号/UI 3" },
          "level": { "type": "string", "enum": ["AA", "AAA", "fail"] },
          "pass": { "type": "boolean" }
        },
        "additionalProperties": false
      }
    },
    "adjusted": { "type": "boolean", "description": "是否对派生色做了明度微调以满足对比度" },
    "css": { "type": "string", "description": "可直接内联的 :root CSS 变量（--ppts-*）；ok 时给出" }
  },
  "required": ["ok", "message"]
}
```

**实现落点（`src/theme.ts`，纯函数、零依赖）**：
```ts
// sRGB → 线性：c<=0.04045 ? c/12.92 : ((c+0.055)/1.055)^2.4；
// 相对亮度 L = 0.2126*R + 0.7152*G + 0.0722*B；对比度 = (Lmax+0.05)/(Lmin+0.05)。
// 输入解析：brandColor 过 /^#[0-9a-f]{6}$/i（否则 bad-args）；无 brandColor 时：
//   INDUSTRY_HUE = { 医疗: 200, 政务: 355, 金融: 220, 科技: 245, 教育: 30, 制造: 210, 消费: 18, 能源: 150 }；
//   MOOD 只调饱和度/亮度（如 沉稳 降饱和、活力 提饱和）。
// 浅色：bg = hue 极淡混合白（L 97% 左右）；surface = #FFFFFF；text = hue 极深（L 12%）；
//   primary = brandColor 或 hsl(hue, 60%, 45%)；onPrimary 选白/黑中对比度更高者；
//   textMuted = 混合(text, bg, 0.35)；border = 混合(text, bg, 0.85)；
//   success/warning/danger 固定语义色随 mode 微调；chart[] = 6 个 hue 旋转步进（保持区分度）。
// 校验对（必需）：text/bg >= 4.5；text/surface >= 4.5；textMuted/bg 与 textMuted/surface >= 4.5；
//   onPrimary/primary >= 4.5；primary/bg >= 3（UI 组件/大字）；report 级别：>=7 记 AAA，否则 AA。
// 自动微调（strict=false）：对不达标的文字/派生色，以 2% 亮度步进向对比方向调整（上限 50 步）；
//   仍不达标 → ok:false, code:contrast-failed（strict=true 时不微调直接失败）。
// css：`:root{--ppts-color-bg:...;--ppts-color-text:...;...--ppts-chart-1:...}`。
// 返回 { ok, tokens, checks, adjusted, css, message }；所有字段非 undefined。
```

**风险**：自动微调会让 `primary` 偏离品牌色（返回 `adjusted:true` 明示；`strict:true` 可关闭微调）；`#RGB` 简写、透明色、渐变、图片背景不支持（只接收 #RRGGBB；图片上的可读性仍需视觉复核）；chart 色只保证彼此可区分，不等于无障碍全通过；行业/情绪映射是启发式。

### 4.7 【P2】`ppts_icons`：内置扁平 SVG 图标库检索（Lucide 子集，ISC）

**价值**：三交付线都需要图标（PPTX 的 CTA/目录/流程节点、HTML 各形态、流程图/架构图）。模型现画 SVG 质量不稳且费 token；内置一个离线可检索的图标子集，返回 `svgPath` 或 `svg` 源码即可在 HTML 内联；PPTX 侧可转 PNG 或作为装饰元素（需另用 rsvg/转换能力，见风险）。

**name**：`ppts_icons`

**description 草案**：
```text
检索插件内置的扁平 SVG 图标库（Lucide 子集，24×24、stroke=currentColor，ISC 许可；随插件离线提供，不联网）。
action=search 按关键词/分类检索（返回 id/标签/svgPath，不直接回 SVG 源码）；get 按 ids 取 SVG 源码（一次最多 20 个）；list 列分类。
用于 HTML 内联图标与 PPTX 视觉元素；图标只是风格统一的线性图标，不等同于品牌插画。
```

**parameters（JSON Schema 草案）**：
```json
{
  "type": "object",
  "properties": {
    "action": { "type": "string", "enum": ["search", "get", "list"], "description": "search=关键词检索（缺省）；get=按 id 取 SVG；list=分类与条目统计" },
    "query": { "type": "string", "description": "search：关键词（中英文均可，如 chart/trend/团队/security/增长）" },
    "category": { "type": "string", "description": "search/list：分类过滤（business/tech/data/communication/objects/symbols/navigation）" },
    "ids": { "type": "array", "items": { "type": "string" }, "description": "get：图标 id 数组（最多 20 个）" },
    "limit": { "type": "integer", "description": "search：返回条数（1–50，缺省 12；超界夹紧）" }
  },
  "additionalProperties": false
}
```

**返回结构（output.schema 草案）**：
```json
{
  "type": "object",
  "properties": {
    "ok": { "type": "boolean" },
    "code": { "type": "string", "enum": ["bad-args", "not-found"] },
    "message": { "type": "string" },
    "icons": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": { "type": "string" },
          "category": { "type": "string" },
          "tags": { "type": "array", "items": { "type": "string" } },
          "svgPath": { "type": "string", "description": "插件内绝对路径（assets/icons/svg/<id>.svg）" },
          "license": { "type": "string", "description": "ISC 或 MIT（Feather 派生图标）" }
        },
        "additionalProperties": true
      }
    },
    "svgs": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": { "id": { "type": "string" }, "svg": { "type": "string" } },
        "additionalProperties": false
      },
      "description": "get：图标 id 与 SVG 源码（24×24，stroke=currentColor）"
    },
    "total": { "type": "number" },
    "truncated": { "type": "boolean" }
  },
  "required": ["ok", "message"]
}
```

**实现落点**：
- 资产：`assets/icons/registry.json`（条目 `{id, name, category, tags[], license, file}`）+ `assets/icons/svg/<id>.svg`；`assets/icons/LICENSE`（ISC 全文 + Feather 派生图标的 MIT 声明）与 `assets/icons/NOTICE.md`（来源、版本、筛选范围）。建议首版 150–250 个精选图标（business/data/tech/communication/objects/symbols/navigation 七类），总量可控。
- 构建脚本（仅开发期，运行时不依赖 npm）：`scripts/build-icons.mjs`：固定 lucide 版本（如 `lucide-static` 的 SVGs），按白名单/分类拷贝 `svgPath` 与 `tags`（Lucide 的 tags 元数据随包提供）到 `assets/icons/`，生成 `registry.json`，并断言每个条目都有 `license` 与文件存在；产物提交进仓库。需在 `package.json` 的 `files` 加 `assets`（当前 `files` 未包含 assets：`package.json` `files: lib, skills, compiler, demos, docs, release, cordis.patch.yml, README.md, LICENSE`——务必补）。
- 运行时 `src/icons.ts`：模块加载 `registry.json`（失败时返回空库并 `ok:false code:'missing-dependency'`，不抛错）；检索：query 小写化 + 中文同义词表（增长→trending-up/chart、团队→users、安全→shield、钱→wallet/coins、时间→clock、目标→target、想法→lightbulb、数据→database/chart、流程→workflow/git-branch、设置→settings）；命中的 name（+3）/tags（+2）/category（+1）；`get` 只按 registry id 查表读文件（不拼用户输入路径，防穿越），上限 20；返回 `total`/`truncated`（tool-design L5 的截断标注）。
- 图标在 PPTX 中的使用：SVG 不能直接进 python-pptx 形状；需 `rsvg-convert`/浏览器截图转 PNG，或仅用于 HTML 内联。若要做 PPTX 图标，建议后续在 `ppts_icons action=get` 增 `pngPath`（用本机 `rsvg-convert` 或已有 Chrome headless），本版先只保证 HTML 路径。

**风险**：
- 许可证：Lucide 主许可证 ISC，但其中部分图标来自 Feather（MIT）；必须在 `assets/icons/LICENSE` 同时保留两份许可与版权声明，并在 `NOTICE.md` 记录来源与筛选版本。
- 包体与维护：每图标 ~0.5–1.5KB，250 个约 0.25–0.4MB；`assets/` 不进 `package.json files` 会导致安装后找不到图标。
- 名称/标签是英文，中文查询依赖同义词表；覆盖不全时返回 `truncated` 或空并提示改用英文关键词。
- 图标风格为线性 stroke，与「品牌插画/彩色图标」不等价；description 已说明。

### 4.8 其它缺口（审计中发现）

| 缺口 | 现状 | 建议 | 优先级 |
|---|---|---|---|
| `ppts_task.artifact` 不校验文件 | `tasks.ts:633-641` 直接登记，路径可不存在/不存在工作区 | 登记时 `existsSync` + 后缀与 `artifactType` 一致 + 工作区内；否则 `invalid-artifact`（同一套在 `ppts_task` 与 `ppts_job` 复用） | P1 |
| `artifactType` 缺 `png`/`json` | `ppts_task` enum 仅 pptx/pdf/html（`tools.ts:970`）；`TaskArtifact` 类型在 tasks.ts | 新 export 的成对 PNG 需要登记时增 `png`（同步 tasks.ts 的 `TaskArtifact['type']` 与面板）；`json` 仅在需要时 | P1 |
| `ppts_job get` 返回全量 job | 大 Job 的 gates.checks/evidence/workorders 很大（`tools.ts:920`） | 可选 `lean?: boolean`（缺省 false？或 true）：lean 只回 `{id,title,stage,status,nextAction,gates: {id,status},artifactKinds}`；完整用默认或 `detail=true` | P2 |
| `ppts_job` 缺错误码 | `tools.ts:938-940` 统一 catch 成一句 | 从 `JobStoreError.code` 透传（`bad-request→bad-args`、`not-found`、`conflict`、`fs-error→io-error`） | P1 |
| `ppts_check` 无结构化 checks | `report` 纯文本 | 加 `checks: [{id,status,detail}]`（Python 侧可加 `--json`，或 Node 端轻量解析 `[OK]/[WARN]/[FAIL]` 行）；`report` 保留 | P2 |
| 工具代码单文件 1003 行 | `src/tools.ts` 已接近千行，新增 5 个工具后约 2000+ 行 | 拆 `src/tools/{check,render,export,qc,templates,contract,notes,theme,icons,job,task}.ts` + `src/tools/index.ts`；公共 `src/tool-kit.ts`（`fail` / `jsonRender` / `requireExistingDir` / schema） | P2 |
| 无本地 schema 断言测试 | 目前仅 `tests/contract-tool.test.mjs` 等直调 execute；无输出校验 | 新增 `tests/tool-schemas.test.mjs`：遍历 6+N 个工具定义，按 §1.3 子集校验 `parameters` 与 `output.schema`（自实现最小断言，不依赖 DSH npm）；新增 `tests/tool-outputs.test.mjs`：每条 action representative 调用后做 `JSON.stringify` 往返无损断言 + 最小 output 校验（尤其 `ppts_contract status`） | P0/P1 |
| 无入参校验 | raw execute 不校验 args | `src/schema-lite.ts`（见 H-5）覆盖 type/required/enum/additionalProperties/items，在 execute 入口统一调用 | P1 |
| `ppts_templates` 的 `action` 拼错静默 list | `runTemplates` 不校验 action，未知值落到 list 分支 | 显式：`if (params.action !== undefined && !ACTIONS.includes(params.action)) return { ok:false, code:'bad-args', ... }` | P1 |
| HTML 交付的导出/打包 | HTML 是单文件；`checkHtmlFile` 与 `screenshotHtml` 已存在，但无工具触发 | 现有 Job 流水线会自动跑；如需要，后续让 `ppts_qc` 的 path 支持 `.html` 即覆盖静态门（本方案已含） | P2 |

---

## 5. 与 DSH 0.4 的兼容注意点（检查清单）

| # | 注意点 | 证据/要求 | 本插件要做什么 |
|---|---|---|---|
| C1 | **成功返回值必须是无损 JSON** | `pipeline.ts:653-657`；`snapshotToolValue` 对自有 `undefined` 属性、`NaN`、类实例直接失败（`pipeline.ts:743-750`） | 不返回 `undefined` 值属性；`null` 不得用于对象/数组/数字字段；返回前用 `JSON.parse(JSON.stringify(x))` 净化并测试；优先修 H-1 |
| C2 | **output.schema 必须完整** | `pipeline.ts:655` 校验输出；PTC `ts-types.ts` 用 `output.schema` 生成 SDK 返回类型 | 补全 `pack/userPack/path`；新增字段同步 schema；避免只有 `type:object` 的顶层（可接受但类型弱） |
| C3 | **parameters 注册不校验，PTC 生成 SDK 时才断言** | `entries.ts:40-48`（仅 output）；`dsh-tool-registry-ptc/src/ts-types.ts:12` 导入 `assertSupportedJsonSchema` | 本地 schema 测试覆盖 parameters + output；保持只用受支持子集（当前合规） |
| C4 | **raw execute 的入参不校验** | `defineTool` 才在 execute 内 `validateJsonSchemaValue`（`schema.ts:604-607`）；raw def 直接调用 `execute` | 加 `schema-lite` 或逐工具显式校验；所有 `action`/`required`/枚举/数值范围自检 |
| C5 | **timeoutMs 是声明，不是强制** | `dsh-tools/README.md:208`（需 `dsh-tool-call-timeout-policy`）；`defineTool` 也只检查正数（`schema.ts:579-581`） | 继续用 `execFile` 的 `timeout` 兜底；`timeoutMs` 应 ≥ 内部串行超时之和（`ppts_task` 300→600s）；不要依赖框架杀进程 |
| C6 | **exec.signal 协作取消** | `dsh-tools/README.md:139`（每个工具 body 必须观察 caller signal） | `runOne`/`runPptxQc`/`renderPptxDeck` 透传 signal；`execute(args, exec)` 接收；取消后 DSH 会把成功替换成 `ABORTED`（无需自定义码） |
| C7 | **host 语义（0.4 多执行主机）** | `dsh-tools/README.md:101`；PTC 嵌套调用继承父 `run_code` 目标（`dsh-tool-registry-ptc/README.md:49`） | 6 个工具都加 `host: 'independent'`（本机 python/本机路径，不依赖目标主机）；路径参数文档写明「DSH 主机本地路径」；若未来支持远端执行主机再评估重设计 |
| C8 | **并发** | 缺省 exclusive（`pipeline.ts:170-180`）；无 `isConcurrencySafe` 即串行 | 只读 action 声明并行安全（templates、contract status、job/task get、check）；写操作保持 exclusive；在 PTC 中并行还要 `maxParallelSubCalls` 配置配合，收益中等 |
| C9 | **guidance 随工具可见性渲染；systemPrompt.section 不会** | `dsh-tools/README.md:64,209` | 把 1683 字 `SUPER_PPTS_GUIDANCE` 裁剪为约 300–400 字能力通告；工具级规则迁到各工具的 `guidance`（若 0.3 不识别该字段，可检测版本或继续用 section 但缩短）；同名 section 的 guidance 必须一致 |
| C10 | **deferLoading 只是请求，provider 支持有限** | `dsh-tools/README.md:211`；`schema.ts:600` | 可作为低频工具（job/theme/icons/qc）的实验项；不要把它当作必然省 token；预算以「描述+schema 字符数」实测为准 |
| C11 | **注册必须经 `ctx.tools.register` 且返回 disposer** | `index.ts:117-124` 已把 disposer 收集进数组；`index.ts:136-144` 错误隔离；`inject = ['systemPrompt','tools','webServer']` 正确 | 拆文件只搬实现，不改变注册方式；新增工具也要 push disposer；不要把注册移到 `agent.ctx` 或 `systemPrompt/assemble` |
| C12 | **Session 事件/数据** | `practices.md:21`：不要 append 新 type 的 session event；插件状态放自有存储 | 本插件不写 session 事件（只写 `<DSH_HOME>/super-ppts` 自有文件）；新增工具继续遵守；不要往 session 里写自定义记录 |
| C13 | **PTC 模式暴露面** | PTC 下只有 `run_code` 直调，其余成为 SDK 绑定（`dsh-tool-registry-ptc/README.md:28,41`） | 确认 6+5 个工具在 PTC 下参数/返回类型可生成；体积大的返回（templates list）会进程序内存，仍应裁剪；`run_code` 名字与插件工具不冲突（保留名只有 `run_code`） |
| C14 | **0.4 错误结果形态** | 失败/拒绝统一渲染为 `Error: <message>`，不额外附加结构化 detail（`dsh-tools/README.md:189`） | 业务拒绝保持 `ok:false` 成功结果，以携带 `code/blockers/reports`；不要把业务失败 throw 掉；真正非法输入可以 throw（模型看到 Error 文案） |
| C15 | **版本声明** | `package.json`：`engines.dsh: ^0.3.0-rc.2 || ^0.4.0-rc.1`；`peerDependencies`：`@deepseek-ai/dsh >=0.3.0-rc.2 <0.5.0` | 0.4 兼容改动（`host`/`guidance`/`deferLoading` 字段）要在 0.3 安装上回归一次；若 0.3 的 `assertToolDefinition` 对未知字段敏感，用能力探测/版本分支，不硬绑 0.4 |
| C16 | **提示词成本需实测** | tool-design L14：Measure the change | 加测量脚本统计工具定义 JSON 字符数与 guidance 长度；改描述前后对比；不要只凭感觉删 |

---

## 6. 实施顺序与验收

**批次 A（P0，v2.3.4 补丁，先修正确性）**

1. 修 `ppts_contract action=status` 的 null/undefined（H-1，`src/tools.ts:525-534`）；补走真实输出校验的回归测试。
2. 补全 `ppts_templates` 的 output 声明（`pack`/`userPack`/`path`），并为 `templates` 条目补 `source:'user'`（H-2/H-9）。
3. 统一错误码 envelope（H-3）：先做 `ppts_render`、`ppts_contract`、`ppts_templates`、`ppts_job`、`ppts_task`（`done` 五码保持稳定）。
4. `ppts_task`：`stageKey` 加 enum 并在 execute 拒绝未知值；`artifact` 校验存在/后缀/工作区（H-5/H-10）；`done` 对非模板任务要求主产物（保持模板任务门不变）。
5. `ppts_render` 改调 `renderPptxDeck` 并返回结构化路径（§4.5）；`ppts_templates list` 精简投影（H-4）。
6. 测试：`tests/tool-schemas.test.mjs`（子集断言）+ `tests/tool-outputs.test.mjs`（无损 JSON + 代表性输出校验）+ 现有测试全绿（由实施者执行）。

**批次 B（P1，能力补缺）**

7. `ppts_qc`（§4.1）并让 `runTemplateGate` 复用同一 runner。
8. `ppts_speaker_notes`（§4.2）；`add_speaker_notes.py` 增 `--out`；`findPptxPython()`（H-8）。
9. `ppts_export`（§4.3）；`renderPptxDeck` 透传 `width/height/signal`；`artifactType` 增 `png`。
10. `ppts_job` 错误码透传 + `ppts_templates action` 非法值拒绝 + `detail` 去隐式物化（文档/行为二选一）。

**批次 C（P2，体验与上下文）**

11. `ppts_templates recommend`（§4.4）；`ppts_theme`（§4.6）；`ppts_icons`（§4.7，含 `assets/` 加入 `files` 与许可证文件）。
12. H-6 描述裁剪 + 常驻 guidance 瘦身 + 工具 `guidance`/`deferLoading`/`host`/`isConcurrencySafe` 声明 + `exec.signal` 透传。
13. 拆 `src/tools.ts` 为 `src/tools/*`；加 `scripts/measure-tool-prompt.mjs` 与 `src/schema-lite.ts`。

**验收清单**

- [ ] 新增的 `scripts/check-tool-schemas.mjs` 对 6+N 个工具的 `parameters` 与 `output.schema` 全部通过（无 type 数组/非法关键字；`oneOf` 规则满足）。
- [ ] 每个工具的每条成功路径返回值：`JSON.stringify` 往返后键集合不变、无 `undefined`；代表性调用通过 output 校验；`ppts_contract action=status` 在空缓存下返回 `ok:true, contractStatus:'none'`。
- [ ] `ppts_contract status`、`ppts_templates` 未知 action、`ppts_task` 未知 `stageKey` 均返回 `ok:false + code`（且不落盘脏状态）。
- [ ] `ppts_render`/`ppts_export` 成功返回 `pdfPath`、`pngPaths`、`pageCount` 且文件真实存在（用一份样例 deck 验证）。
- [ ] `ppts_templates action=list` 返回字符数相对当前基准下降 ≥ 60%（16 个内置模板 + 1 个用户模板的基准环境实测），且 `detail` 仍含完整 pack 信息。
- [ ] 新工具冒烟：`ppts_qc`（正常 deck → ok:true；破坏一个 shape 字号 → blockers 非空）；`ppts_speaker_notes`（写入后 notes 页可读、validated=true）；`ppts_templates recommend`（给 scenario/industry/audience 时 recommendations 非空且每条有非空 reasons）；`ppts_theme`（品牌色生成后 checks 全部 pass，或 strict 时 code=contrast-failed）；`ppts_icons`（search/get 命中且 get 返回含 `<svg` 的合法 SVG）。
- [ ] 提示词成本实测：6 个工具定义 JSON 字符数合计、`SUPER_PPTS_GUIDANCE` 字符数在改前/改后各记一次；工具描述合计目标 ≤ 1.2k 字，常驻 guidance ≤ 400 字。
- [ ] DSH 0.3 与 0.4.0-rc.1 各装一次：`ctx.tools.register` 不抛错、6 个工具在模型可见面中齐全；`ppts_contract status` 在真实 DSH 0.4 输出校验下不报 ToolOutputError。

---

## 7. 引用来源

**DSH 规范与源码（本机安装于 `D:\DeepSeek Harness\resources\app.asar\dsh\node_modules\@deepseek-ai\`，仅用 read 读取）**

- `dsh-agent-preset/skills/dsh-doc/references/tool-design.md`（14 行）与 `practices.md`（39 行）
- `dsh-tools/src/schema.ts`、`json-schema.ts`、`entries.ts`、`pipeline.ts`、`registry.ts`、`index.ts`；`dsh-tools/README.md`；`dsh-tools/package.json`（version 0.4.0-rc.1）
- `dsh-tool-registry-ptc/src/ts-types.ts`、`index.ts`；`dsh-tool-registry-ptc/README.md`
- `dsh-util-values/src/index.ts`（`snapshotJsonValue`/`isJsonValue`）
- 公开文档与仓库：
  - [DSH 工具子系统文档](https://deepseek-harness.github.io/deepseek-harness/reference/subsystems/tools.md)
  - [deepseek-harness 仓库](https://github.com/deepseek-ai/deepseek-harness)
  - [json-schema.ts（master）](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/tools/src/json-schema.ts)
  - [schema.ts（master）](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/tools/src/schema.ts)
  - [dsh-tools README（master）](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/tools/README.md)
  - [tool-design.md（commit da0d984）](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/preset/agent-preset/skills/dsh-doc/references/tool-design.md)

**dsh-super-ppts 仓库（`D:\Projects\dsh-super-ppts`）**

- `src/tools.ts`（1003 行）、`src/index.ts`、`src/contracts.ts`、`src/templates.ts`、`src/builtin-templates.ts`、`src/userpacks.ts`、`src/jobs.ts`、`src/tasks.ts`、`src/qc.ts`、`src/job-qc.ts`、`src/html-qc.ts`、`src/render.ts`、`src/python.ts`、`src/paths.ts`
- `skills/ppts-pptx/SKILL.md`、`skills/ppts-pptx/scripts/add_speaker_notes.py`、`render_pptx.py`、`template_spec.py`、`validate_pptx.py`、`check_typography.py`、`check_template_conformance.py`、`user_pack.py`
- `tests/contract-tool.test.mjs`、`tests/tools-gate.test.mjs` 等；`package.json`
- [dsh-super-ppts 仓库（GitHub）](https://github.com/kkutysllb/dsh-super-ppts)

**外部标准/工具**

- [Lucide 图标许可（ISC；部分图标 MIT）](https://lucide.dev/license)
- [WCAG 2.2 对比度最低要求（1.4.3 Contrast Minimum）](https://www.w3.org/TR/WCAG22/#contrast-minimum)
- [python-pptx Notes Slide 说明](https://python-pptx.readthedocs.io/en/stable/dev/analysis/sld-notes-slide.html)
- [LibreOffice 官网（soffice --convert-to）](https://www.libreoffice.org/)；[Poppler（pdftoppm）](https://poppler.freedesktop.org/)

---

*本报告仅作审计结论与方案草案，未改动仓库任何源码；实施时请按 §6 的顺序与验收清单执行。*

