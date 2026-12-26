# v2.3.1 用户模板包（User Packs）接口契约

日期：2026-12-26 ｜ 状态：Python 侧已实现并实测（copy/convert/verify 通过），宿主与面板按此并行接线。

## 1. Python 侧（已完成，勿改语义；可读源码）

- 模块：`skills/ppts-pptx/ppts_vi/userpack.py`；CLI：`skills/ppts-pptx/scripts/user_pack.py`（用引擎解释器跑：findEnginePython()）。
- 子命令（stdout 末行输出 JSON；退出码 0=ok，2=业务错误 {ok:false,error,code}，1=内部错误）：
  - copy --from <内置包目录> --out-dir <用户包目录> --id <id> [--name <名称>] → {ok:true, review}
  - convert --pptx <上传 pptx 路径> --out-dir <用户包目录> --id <id> --name <名称> [--description ..] [--scenario ..] [--tags a,b] [--no-thumbs] → {ok:true, review}
  - review --pack <目录> → {ok:true, review}
  - patch --pack <目录> --patch <patch.json 路径或 -（stdin）> → {ok:true, review}（非法 code=bad-request）
  - verify --pack <目录> → {ok:true, verify}
- 用户包目录：<DSH_HOME>/super-ppts/user-packs/<id>/{base.pptx, context.json, meta.json, layouts/*.json?, samples.json?, thumbs/*.jpg?}；id 需满足 /^[a-z0-9-]+$/。
- review JSON（面板直接消费；宿主原样透传）：
  {
    "ok": true,
    "pack": {"id","name","description","scenario","tags":["..."],"accent":"#hex","darkMode":true,"kind":"copy"|"converted","copiedFrom":"builtin-exec-review-light"|null,"layouts":22,"frameworkRoles":["cover","section","closing"]},
    "palette": {"background","surface","ink","muted","border","accent","accent-text","on_primary","success","warning","danger":"#hex"},
    "typography": {"heading","body","cjkFallback":"字体名"},
    "header": [{"name":"kicker","maxChars":30,"optional":true},{"name":"title","maxChars":28,"optional":false}],
    "locks": ["colors.background","typography"],
    "lockFields": ["colors.background","typography","colors.accent"],
    "framework": [
      {"role":"cover","referenceSlide":1,"thumb":"/super-ppts/user-packs/thumb/<id>/framework-cover.jpg",
       "slots":[{"id":"cover.title","name":"title","shapeIndex":5,"objectId":"fw:cover:title","maxChars":41,"required":true,"fontSize":40,"bounds":{},"placeholder":"原页文字前 60 字"}]}
    ],
    "contentSlotsTotal": 0,
    "contrast": {"ok":true,"ratios":{"ink/bg":13.2,"muted/bg":5.5,"on_primary/accent":10.2,"accent-text/surface":4.5,"success/bg":6.8,"warning/bg":7.9,"danger/bg":5.9},"min":4.5},
    "thumbBase": "/super-ppts/user-packs/thumb/<id>",
    "editable": {"paletteKeys":["background","surface","ink","muted","border","accent","accent-text","on_primary","success","warning","danger"],"lockFields":["colors.background","typography","colors.accent"]}
  }
- patch JSON（审校保存）——所有字段可选，只传想改的：
  {"name","description","scenario","tags":["..."],
   "palette":{"accent":"#hex", ...},           // 只改变更的键；非法色 bad-request
   "typography":{"heading":"字体","body":"字体","cjkFallback":"字体"},
   "locks":["colors.background","typography"], // 全量替换；合法值 colors.background / typography / colors.accent
   "slots":[{"id":"cover.title","name":"title","maxChars":41,"required":true}]}  // 按槽位 id；可只带部分字段
  语义：改 palette/typography 只影响新生成内容页（core 版式 atom_styles），框架页原型（base.pptx）不变；改 slot name 同步改 id 与 object_id（同 role 重名报错）。
- verify JSON：{"ok":true,"verify":{"ok":true,"status":"PASS","fatal":[],"warnings":[],"fatalCount":0,"warningCount":0,"contrast":{...}}}
- 转换包（kind=converted）启发式框架页：首张 cover、末张 closing（>1 张）、最稀疏大字中间页 section；每个非空文本框变槽位（cover: title/subtitle/kicker/meta；section: number/title/...；closing: title/subtitle/body/meta；其余 textN）。样例文字泄漏门对 converted 跳过（严格文本契约仍生效）。

## 2. 宿主侧接口（新建 src/userpacks.ts；改 routes.ts / tools.ts / jobs.ts / job-qc.ts）

### 2.1 模块导出（建议名）
- USER_PACKS_ROOT = join(STORE_ROOT, 'user-packs')；USER_PACK_SCRIPT = join(packageRoot, 'skills','ppts-pptx','scripts','user_pack.py')。
- listUserPacks(): UserPackSummary[]（扫目录含 meta.json+base.pptx+context.json；meta.id 校验 /^[a-z0-9-]+$/；不调 Python）。summary 字段：{id,name,description,scenario,tags,accent,darkMode,kind,copiedFrom,source:'user',frameworkRoles,layouts:string[],layoutCount,createdAt}。
- findUserPackDirectory(id): string | null（id 正则 + base.pptx & context.json 存在）。
- userPackPackInfo(id): BuiltinPack | null（directory, layouts[{id,family,variantId,title,goals,thumb:'/super-ppts/user-packs/thumb/<id>/<layoutId>.jpg'}], frameworkRoles, frameworkSlots, headerSlots, darkMode, engineMin, narratives:{}, samplesPath；layouts 来自 meta.layouts，JSON 先包内 layouts/ 再核心版式库）。
- copyBuiltinToUserPack(builtinId, opts?:{name?}, deps?) → id 自动 copy-<短名>-<4hex> 唯一；内置目录用 findBuiltinPackDirectory；CLI copy（--out-dir USER_PACKS_ROOT/<id>）；返回 review。
- convertTemplateToUserPack(templateId, opts?, deps?) → 从 loadRegistry().templates 找上传模板 file；id 自动 up-<6hex>；CLI convert（--name 默认 <模板名> 模板包）；返回 review。
- getUserPackReview(id, deps?) → CLI review → review；缺包 not-found。
- patchUserPack(id, patch, deps?) → CLI patch（写临时文件或 stdin）→ review。
- verifyUserPack(id, deps?) → CLI verify → verify。
- deleteUserPack(id) → 仅 USER_PACKS_ROOT 下 /^[a-z0-9-]+$/ 目录 rmSync recursive。
- resolveUserPackThumbPath(rest): string|null：rest 匹配 ^([a-z0-9-]+)/([a-z0-9-]+\.jpg)$ → join(USER_PACKS_ROOT, id, 'thumbs', file)；否则 null。
- CLI 运行器 runUserPackCli(args, deps?)：deps.findEngine ?? findEnginePython → runPython(python,[USER_PACK_SCRIPT,...args])（或 child_process，参照 job-qc.ts）；解析末行 JSON；ok:false 抛出带 code 的错误。deps 可注入 {findEngine?, runCli?} 供测试。

### 2.2 API 方法（buildPptsApiHandlers；信封沿用 {ok,value}/{ok,error}）
- packs.list → { packs: UserPackSummary[] }
- packs.get {id} → { review }
- packs.copyBuiltin {builtinId, name?} → { review, packs }
- packs.fromTemplate {templateId, name?} → { review, packs }
- packs.patch {id, patch} → { review, packs }
- packs.verify {id} → { verify }
- packs.delete {id} → { packs }
- 错误映射：缺参/非法 → PptsRouteError('bad-request')；不存在 → 'not-found'；CLI code 透传（bad-request/not-found/conflict/environment）。
- templates.list 返回增加 userPacks: UserPackSummary[]（不破坏既有字段）。
- 缩略图路由：prefix /super-ppts/user-packs/thumb（auth:'required'，fenceRequest 同 builtin-thumb，GET/HEAD only，缺文件 404），用 resolveUserPackThumbPath + 现有发文件方式（content-type image/jpeg）。

### 2.3 管线（jobs.ts / job-qc.ts）
- 用户模板包任务：brief.templateId = <user pack id>，brief.templateSource = 'custom'，format 'pptx'；fastMode 同样适用。
- jobs.ts：导出 isUserPackJob(job)（format pptx && templateSource==='custom' && templateId 非空）；isFastModeJob 扩为 (isBuiltinPackJob || isUserPackJob) && fastMode===true；templateInstruction/G1 后 builder 工单提示对 custom pack 用与内置包相同的 vi_build 宿主生成说明（文案改「自定义模板包（用户模板包）」）；所有把非 builtin 当「用户上传模板契约路径」的分支排除 'custom'（job-qc.ts isUserTemplateJob 等）。
- job-qc.ts：runJobQc 解析 pack job：builtin → findBuiltinPackDirectory；custom → findUserPackDirectory；有 slots outline 时走 runBuiltinPackJobQc（扩展参数 packDirectory + kind + 缺包文案）。缺包：G3 阻断 actionRequired environment（文案「自定义模板包缺失或损坏（user-packs/<id>）」），不派修复工单。其余闸门/G4/快速模式不变。
- tools.ts ppts_templates：
  - list 结果增加 userPacks（summary 数组）；
  - detail：registry 与内置均未命中时按 user pack id 或精确名称查；返回 {ok:true, template:{id,name,description,source:'user',kind:'custom-pack',...}, pack: userPackPackInfo(id), userPack: summary, path: <base.pptx 绝对路径>}；不破坏既有 detail 返回结构/测试。

### 2.4 测试（tests/user-packs-host.test.mjs 新增；node:test + 临时 DSH_HOME）
覆盖：packs.list/copyBuiltin/get/patch/verify/delete handler 行为与错误映射；resolveUserPackThumbPath 白名单/穿越；userPackPackInfo 读 layouts/槽位；isUserPackJob/isFastModeJob；runJobQc 对 custom pack job：NEEDS_REVISION→G3 rejected+修复工单、PASS→G4、fastMode→delivered（mock runViBuild 断言 packDirectory 指向 user-packs/<id>）；缺包→environment；templates.list 含 userPacks；ppts_templates detail 返回 user pack。真实引擎 E2E 由 lead 统一跑。

## 3. 面板侧（src/client/client.js 唯一真源；tests/browser/harness.js + tests/client-browser.test.mjs）

- i18n：zh/en 两份同步加键（keys 一致）。
- 模板选择器 makeTemplatePicker：opts 增 userPacks；「我的模板」分组渲染 user packs（badge class sp-tpl-source，文字「自定义模板包」；缩略图 /super-ppts/user-packs/thumb/<id>/framework-cover.jpg，onError 回落占位底）；选中 → onPick({id, name, source:'custom'})；搜索匹配 name/description/scenario/tags；内置卡片加「复制为自定义」按钮 sp-tpl-copy（调 api('packs.copyBuiltin',{builtinId:item.id})，成功后把新 pack 并入 userPacks 并提示/可审校；失败显示错误）。保留既有 class 契约与测试。
- 设置页新增「自定义模板包」分组：列 userPacks（名称、kind 徽标 复制自/上传转换、描述、版式数、深浅色），行操作「审校」「删除」；上方「从内置模板复制」：内置模板 select + 复制按钮（调 packs.copyBuiltin）；空态提示。
- 上传模板列表（TemplateList 行）：新增「转为模板包」按钮 sp-tpl-convert（调 api('packs.fromTemplate',{templateId:item.id})）→ 成功打开审校视图。
- 审校视图（modal/overlay，makePackReviewView）：
  - 名称/描述输入；kind/dark 徽标；
  - 调色板：review.editable.paletteKeys 每键：色块 input[type=color] + hex 输入 + 标签；
  - 对比度：review.contrast.ratios 逐项比率与 PASS/WARN（≥4.5 通过）；
  - 字体：review.typography.heading/body/cjkFallback 输入；
  - 锁：review.editable.lockFields 复选（勾选=在 locks 数组）；
  - 框架页：review.framework[] 每 role：缩略图 f.thumb（onError 隐藏）+ 槽位行（name 输入、maxChars 数字、required 复选、fontSize 只读、placeholder 只读）；review.header 只读展示；contentSlotsTotal 展示；
  - 操作：「保存」api('packs.patch',{id, patch})，patch 由纯函数 buildPackPatchFromReviewDraft(review, draft) 产出（name/description、palette、typography、locks、slots[{id,name,maxChars,required}]），成功更新 review 并刷新列表；「校验」api('packs.verify',{id}) 显示 verify.status/fatalCount/warningCount/contrast；「关闭」；错误显示，busy 禁用。
  - 挂载：设置页 state review → 覆盖层；选择器内的复制成功后可选打开审校（至少设置页可打开）。
- __testHooks 导出审校纯函数/组件供测试。
- tests/browser/harness.js 增桥 + 测试：
  1) 选择器「我的模板」组出现 userPacks，点击使用后 onPick 收到 source:'custom'；
  2) 内置卡片「复制为自定义」点击 → 调用 packs.copyBuiltin({builtinId})；
  3) 设置页上传模板行「转为模板包」→ 调用 packs.fromTemplate({templateId}) 且审校视图出现（调色板、槽位名、锁复选、框架图）；
  4) 审校视图改动（槽位名/maxChars、颜色、锁）点保存 → packs.patch 负载包含对应 palette/slots/locks；点校验 → packs.verify；
  5) 设置页「自定义模板包」列表展示 + 删除 → packs.delete。
  保持既有测试全过（npm run test:unit）。
- 样式：.sp- 前缀 CSS，风格与现有面板一致。

## 4. 版本与发布（lead 统一）
- package.json → 2.3.1；smoke 版本断言；release/v2.3.1.md；README；最终 build/test:unit/smoke/python 全量 + 真实 E2E；npm/git 发布。
- 子代理不要改 package.json / release notes / README；write scope：宿主 = src/*.ts（非 client）、tests/user-packs-host.test.mjs；面板 = src/client/client.js、src/client/client.css、tests/browser/harness.js、tests/client-browser.test.mjs。
