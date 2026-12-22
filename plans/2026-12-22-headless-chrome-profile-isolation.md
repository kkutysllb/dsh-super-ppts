# dsh-super-ppts headless Chrome 启动器隔离 profile（v2.2.1）

## Goal
把冒烟「export_html：PDF + PNG 双产物落盘」的偶发失败修到根因上（不是加重试），并让所有 headless Chrome 启动点不再与用户浏览器 / 其它 headless 实例争用默认 profile。

## Findings（证据）
- 09:14–09:16 冒烟 3/3 失败（Chrome `Command failed`，无产物），09:25 起 6/6 通过：时序相关，不是确定性回归；单独跑同一脚本总能过。
- 控制实验 A/B：后台 headless 占住 `--user-data-dir=P` 后再以 P 启动 `--print-to-pdf` → **exit 21**，stderr `Failed to create …/SingletonLock: File exists` + `Failed to create a ProcessSingleton… Aborting now to avoid profile corruption`，无 PDF；换全新临时目录 → exit 0、PDF 225626 B。
- 启动点盘点：`export_html.js`（2 次）、`shot.js`（1 次）、`src/render.ts` Chrome 回退（1 次）均不传 `--user-data-dir` → 共享用户默认 profile。
- 触发条件（本机同时具备）：用户 Chrome（pid 662，build .108）在运行而盘上已原地升级到 .113；任何并行 headless。
- 排除项：冒烟把 `HOME` 重定向到 fakeHome —— 以 HOME=临时目录运行导出仍通过（macOS Chrome 不按 $HOME 解析 profile）。

## Task List
- [x] 捕获 + 根因（A/B 机制实验；临时诊断已移除，冒烟失败详情改为「退出码 + stderr 尾部」）
- [x] 先红后绿的回归测试：`tests/html-launchers.test.mjs`（BROWSER_PATH 桩浏览器记录 argv）
- [x] 最小修复：`export_html.js` / `shot.js` / `src/render.ts` 各用 mkdtemp 临时 profile + `--no-first-run`，用后清理
- [x] 验证：build ✓；test:unit 81/81；冒烟连续 3 次 + bump 后 1 次全部通过；真实导出 / 截图产物字节数与修复前一致；临时 profile 零残留；`git diff --check` ✓
- [x] 文档：release/v2.2.1.md + 索引 + package.json 2.2.1 + 冒烟版本断言

## Progress Log
- 2026-12-22：完成。
- 未做（留给后续）：profile 目录在进程被强杀时可能残留（可安全删除）；render.ts 的 Chrome 回退由产物级契约测试覆盖，未做真机回退路径 e2e（Playwright 主路径本机可用，回退不可达）。
