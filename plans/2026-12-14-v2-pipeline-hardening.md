# dsh-super-ppts v2 流水线加固（1+2+3+4+5+6）

## Goal
把 v2.0.0 的 Job 流水线从“骨架已通”补到“门禁可信、PPTX/HTML 双线可跑、契约可裁决、面板可闭环、客户端单一真源、关键路径有测试”。

## Task List

### Phase A — 状态机与交付完整性（建议 1）
- [x] 闸门顺序与前置守卫（G0→G5）：乱序 approve/reject、机器门由用户调用、G1 无规划均拒绝
- [x] G1 必须已有 plan（逐页大纲+视觉方向）才能批准
- [x] G5 交付前校验最新 revision 全门通过 + 产物 hash 存在 + manifest 生成
- [x] 交付 manifest.json（工件 sha256/size、闸门状态、证据、时间）与 job.delivery 引用
- [x] 用户闸门 HTTP 接口要求每进程 UI token；移除公开 gates.record / artifacts.add
- [x] 相关单测（乱序、G5 空产物、token、路由收缩）

### Phase B — 分格式 QC 与证据绑定（建议 2 + 3 部分）
- [x] runJobQc 按 format 分流：pptx 三检（用户模板）/ 结构+通用排版（builtin/无模板）；html 走静态检查
- [x] HTML QC：文件存在、可读、单文件自包含（允许外链白名单）、非空；G4 截图证据（Playwright/本机 Chrome，依赖可注入）
- [x] PPTX G4 渲染证据（PDF/PNG 数量=页数）；渲染链缺失明确阻断，不静默放行
- [x] QC 报告按 `r<rev>-<sha12>-<contractHash8>` 分目录；GateCheck 带 sha256/revision/contractHash
- [x] 契约不可解析 → G3 `actionRequired=contract`，不派 builder 修复工单
- [x] 证据失效：主产物新 revision 重置 G2–G5；契约/模板 hash 变更使 G3/G4/G5 失效；approve G4/G5 校验证据新鲜度
- [x] 单测（builtin 也跑两三检、HTML、契约缺失不派修复、hash 失效、报告分目录）

### Phase C — 契约生命周期与工单恢复（建议 3 + 4 后端）
- [x] 模板契约 override：契约 status=free（不套模板规范，仍跑通用门）或用户手填 levels（source=user）
- [x] contracts.set 路由 + 变更后失效同模板未交付 Job 的 G3/G4/G5 证据
- [x] ppts_job 新增 action=plan（逐页大纲 + 视觉方向）→ job.plan；planner 工单提示更新
- [x] 工单 retry（failed→queued, attempt+1）/ repairs.reset（blocked→可重新 QC）路由
- [x] 用户驳回修订工单去重只复用 queued/running；failed 不再阻塞新建
- [x] 单测（契约 free/override/失效、plan 校验、retry、reset、failed 后驳回）

### Phase D — 面板闭环（建议 4 前端）
- [x] Job 详情每 3s 轮询 jobs.get（仅 active/waiting-user），离开卸载
- [x] 闸门按钮按前置条件禁用；G1 无 plan 禁用并提示；显示 plan 逐页大纲+视觉方向
- [x] 契约面板：展示 source/enforced；missing/ambiguous 时提供“自由设计/重新解析”，手填规则入口（最小可用）
- [x] failed 工单“重试”，blocked Job“开始新一轮修复”
- [x] 交付 manifest 路径展示；新文案 zh/en

### Phase E — 客户端单一真源（建议 5）
- [x] 把手写 `lib/client.js` 移入 `src/client/client.js` 作为唯一真源；`lib/client.js` 由 `scripts/build-client.mjs` 生成
- [x] `npm run build` = tsc + 客户端构建；删除过时 `src/client/index.ts` 占位；文档/注释更新
- [x] 单测校验 lib 与 source 一致

### Phase F — 验证与收口（建议 6）
- [x] `npm run build`、`npm run test:unit`、`node scripts/smoke-plugin.mjs` 全绿（Python 链可用时跑 Python 测试）
- [x] Playwright 浏览器验收：Job 详情轮询更新、闸门禁用、plan 展示、failed 重试按钮（本机 Playwright + Chrome）
- [x] 更新 README / release notes（v2.1.0）/ 设计文档实施状态
- [x] 审查 differential，无调试残留

## Findings
- 现状 v2.0.0：jobs.ts 无闸门前置校验；approveGate G5 直接 delivered；无 manifest（grep 无）。
- job-qc.ts 只找 pptx；builtin/无模板直接记 G3 conformance PASS 并 return，validate/typography 都不跑。
- HTML Job 到 G2 永远 no-artifact。
- 契约 missing/ambiguous 被 scheduleRepair 送入 builder 修复循环；无 contracts.set。
- `lib/client.js` 为手写真源（293KB），`src/client/index.ts` 不参与编译且尾部是 return null 占位；tsconfig 明确排除 src/client。
- Job 详情无轮询；仅旧 SP_VIEW_TASK 每 3s 轮询；Agent 通过 ppts_job 写盘后 UI 不会自动刷新。
- ppts_job 无 outline/plan action；G1 审批没有可读的规划依据。
- addJobArtifact 只重置 G3–G5，不重置 G2；GateCheck 无 sha/contractHash；报告固定文件名。
- check_typography.py --spec 把声明最小字号当全局下限，模板合法小字（脚注）会被误杀。
- 无 UI token；gates.record、artifacts.add、gates.approve/reject 都在同一公开 JSON API。
- 环境：Playwright 1.63 Node 模块在 `/opt/homebrew/lib/node_modules/playwright`；Chrome 与 LibreOffice/pdftoppm 均在；默认 python3 缺 python-pptx。
- 现有 `npm run test:unit` 41/41 通过。

## Progress Log
- 2026-12-14：完成只读分析，用户确认实施 1+2+3+4+5+6。创建立项计划，开始 Phase A。
- Phase A/B/C 完成：src/jobs.ts（闸门顺序、plan、manifest、evidence freshness、契约失效、retry/reset）、src/routes.ts（UI token / 移除 gates.record+artifacts.add / contracts.set / workorders.retry / repairs.reset）、src/tools.ts（ppts_job action=plan / ppts_contract free）、src/contracts.ts（free/manual levels/content hash）、src/qc.ts + src/job-qc.ts + src/html-qc.ts + src/render.ts（分格式 QC、G4 渲染/截图、证据 hash）。新测试 tests/jobs-hardening.test.mjs、tests/pipeline-qc.test.mjs 全绿。
- Phase D 完成：src/client/client.js（UI token、Job 3s 轮询、闸门禁用与提示、plan/契约编辑/自由设计/manifest 展示、failed 重试、blocked 修复重置）
- Phase E 完成：src/client/client.js 成为唯一真源（原 lib/client.js 迁移）、删除 src/client/index.ts、新增 scripts/build-client.mjs、npm run build 同步生成 lib/client.js、tests/client-build.test.mjs。
- Phase F 进行：新增真实浏览器测试 tests/client-browser.test.mjs + tests/browser/*（Playwright 1.63 + React 18.3.1，7/7 通过）；真实 PPTX/HTML Job 集成跑通（demos/pptx-demo.pptx → 5 页 PDF/PNG + G4 PASS；demos/slide-deck-plugin-dev.html → 静态门 + 截图 PASS）。
- Phase F 完成：npm run build 通过；npm run test:unit 73/73；smoke 396 PASS / 0 FAIL / 4 SKIP；Python test_template_conformance 7/7；check_typography --selftest PASS；release v2.1.0 + README + 设计文档 §26 已更新。

## Errors
- 旧单测按 v2.0 语义直接 approve G1/无 plan/无 G4 证据/G5 交付：已按 v2.1 新守卫更新测试夹具（jobs/job-qc/job-routes/jobs-tool）。
- smoke 断言的旧行为：双源同构哨兵（src/client/index.ts 已删除→改为单一真源字节一致）、check_typography --spec 全局最小字号（已按 role 化设计更新）、版本号 2.0.0（bump 到 2.1.0 后更新）。
- 浏览器测试重试用例最初 jobs.get 返回已 claim 状态，导致自动派单判非 queued：改为未 claim 状态后通过。
- 真实集成发现 validate_pptx 的页数在 item.check 而非 detail；已解析两字段。HTML 静态门发现 Google Fonts @import 误报；已放行 fonts.googleapis.com / fonts.gstatic.com。
- 注意：默认 python3 无 python-pptx；本次 Python 验证用 /usr/bin/python3（1.0.2）。
