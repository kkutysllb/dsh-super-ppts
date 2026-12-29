# 版本发布说明 / Release Notes

本目录是 dsh-super-ppts 的版本发布事实源：每个发布版本一份 `v<semver>.md`，
与 git tag 一一对应。`package.json` 的 `version` 是 KCoder 插件管理检测
新版本的信号——**每次发布必须 bump 版本号**；检测到新版本后由用户手动更新。

## 版本索引

| 版本 | 日期 | 说明 |
|---|---|---|
| [v2.3.3](v2.3.3.md) | 2026-12-29 | DSH 0.4.0-rc.1 兼容（engines.dsh 放宽为 0.3/0.4 双线）+ Windows 宿主适配（venv 路径 / Python 输出编码 / 测试隔离）+ 内置技能、工具、模板全面丰富升级 |
| [v2.2.1](v2.2.1.md) | 2026-12-22 | headless Chrome 启动器隔离 profile（export_html / shot.js / 宿主 G4 截图回退各用临时 --user-data-dir）：修复 ProcessSingleton profile 占用导致「无产物、Command failed」的偶发失败；新增启动器契约测试；冒烟失败详情带退出码 + stderr 尾部 |
| [v2.2.0](v2.2.0.md) | 2026-12-14 | DSH 0.3.0-rc.2+ 兼容：engines.dsh 锁定 0.3 线 + 7 条 WebServer 路由显式 auth=required + 客户端 meta.stylesheets 交给宿主 renderer + 真实 DSH 准入/浏览器 meta 测试 |
| [v2.1.0](v2.1.0.md) | 2026-12-14 | 流水线加固：闸门顺序/交付 manifest/UI token、分格式 QC（HTML+内建通用门+G4 渲染截图）、契约裁决与证据 hash 失效、ppts_job plan/工单重试/修复重置、Job 轮询与面板闭环、客户端单一真源与 Playwright 浏览器测试 |
| [v2.0.0](v2.0.0.md) | 2026-11-07 | 流水线（Job）成为唯一制作模型：工作区收敛 + 六闸门/工单/QC/自动派单 + 创建页重做与模型选择 + G4/G5 驳回闭环 + 模板契约严格门（内置/用户模板分流） |
| [v1.5.1](v1.5.1.md) | 2026-10-09 | DSH `0.2.1-alpha.2` 适配（`webRuntime`→`webStartup` 信任来源，修 LAN 部署 403）+ 模板规范链路（`constraints` 拆条 / `template_spec.py` 规范提取 / `check_typography.py` 排版机检）+ 面板限宽 960 与控件归一 13px + 死代码清理 |
| [v1.5.0](v1.5.0.md) | 2026-10-05 | 安全加固（审计 M1–M5）+ 对标整改 P0–P2（结构机检/切换/备注/版式预览/重建线/画像/评测集/HTML 导出/CJK）+ 内置模板 16 方向（真缩略图 + 完整样例预览） |
| [v1.4.6](https://github.com/kkutysllb/dsh-super-ppts/commit/9477128) | 2026-10-04 | fix(peer)!: dsh 兼容门上界 <0.2.0 → <1.0.0——0.2.1-alpha.1 下插件被兼容门静默禁用 |
| [v1.4.5](v1.4.5.md) | 2026-09-27 | 任务面板宽度吃满宿主列（解除 1.4.1 限宽居中）+ 滚动条隐藏样式 + 模板入口按钮暗色主题修复 |
| [v1.4.4](v1.4.4.md) | 2026-09-27 | 设置页菜单式版式：DSH 原生 group recipe 分组卡片 + 菜单式设置行，`--dsw-alias-*` 跟随明暗主题 |
| [v1.4.3](v1.4.3.md) | 2026-09-25 | DSH 0.1.7-rc.2 适配：会话桥 v4（mainView/openSession/using 契约）+ peer 版本键 + 死包收口 |
| [v1.4.2](v1.4.2.md) | 2026-09-16 | QiLin（麒麟）框架适配：双通道 manifest + 编译链 venv 跟随宿主家目录 |
| [v1.4.1](v1.4.1.md) | 2026-09-16 | 面板样式注入加固：三通道 + 注入自检（修复真实宿主裸控件问题）；面板限宽居中（v1.4.5 解除） |
| [v1.4.0](v1.4.0.md) | 2026-09-16 | 演示任务面板：一句话到成片完整闭环（任务存储 + 会话桥 v3 + 大纲确认门 + 进度/结果视图 + 轮询） |
| [v1.3.1](v1.3.1.md) | 2026-09-16 | 模板库数据根跟随 `$DSH_HOME`（旧根自动迁移）+ 工作台视觉重做 + 内置提示词模板 |
| [v1.3.0](v1.3.0.md) | 2026-09-15 | DSH 0.1.16 适配：预设模式移除 + 原生工作台（工作区选择 + 输入框草稿桥） |
| [v1.1.2](v1.1.2.md) | 2026-09-08 | 修复 dsh-persona preset schema 升级（`text:` → `prefix:`） |
| [v1.1.1](v1.1.1.md) | 2026-09-03 | 混合交付 Phase 1：HTML 动画捕获嵌入 PPTX（GIF + 快照超链接，显式声明）；设置页导航图标语义化 |
| [v1.1.0](v1.1.0.md) | 2026-08-31 | 设置页「演示文稿」：用户模板库（上传/命名/默认）+ 生成偏好 + `ppts_templates` 工具 |
| [v1.0.1](v1.0.1.md) | 2026-08-30 | `--check` 专属 venv 口径修复；npm registry 首发渠道 |
| [v1.0.0](v1.0.0.md) | 2026-08-30 | 首个公开发布：双交付形态（可编辑 PPTX / HTML 8 形态） |

## 发版约定

每个版本说明固定以下章节（缺项写「无」）：

1. **版本信息**：版本号 / 日期 / tag / 功能提交 / 发布渠道
2. **新增**：新功能、新文件、新渠道
3. **变更**：行为、默认值、文档、元数据的改动
4. **修复**：缺陷修复（写清症状 → 根因 → 修后行为）
5. **删除**：移除的功能、文件、渠道
6. **兼容性与升级说明**：接口契约、退出码、配置语义的变化；升级方式
7. **验证**：本版本实际跑过的验证与结果

## 发版 checklist

1. `package.json` bump `version`（semver：修复 → patch，功能 → minor，破坏性 → major）
2. 写 `release/vX.Y.Z.md`（对照上述章节）
3. 提交并打 tag：`git tag -a vX.Y.Z -m "..."`
4. 推送（含 tag）；npm 渠道：`npm publish --registry https://registry.npmjs.org`
5. GitHub Release 页面：`node scripts/create-github-releases.mjs`
   （把 `release/vX.Y.Z.md` 发布为对应 tag 的 Release 页面；幂等可重跑）
6. `node scripts/sync-to-dsh-plugins.mjs` 同步镜像仓并提交推送
7. 双入口对账：`node scripts/sync-to-dsh-plugins.mjs --check` 零差异
