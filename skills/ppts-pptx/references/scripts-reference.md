# 脚本参数速查（scripts reference）

> 用途：每个脚本的用途、必填/可选参数、默认值、退出码、产物——以 argparse/argv 真源为准，不再靠猜。
> 配套：[../SKILL.md](../SKILL.md)、[review-and-delivery.md](review-and-delivery.md)、[template-pack-and-outline.md](template-pack-and-outline.md)、[speaker-notes.md](speaker-notes.md)、[pptx-cjk-typography.md](pptx-cjk-typography.md)。

## 0. 使用规则（路径与解释器）

- `<包根>` = 插件安装根目录（含 `skills/`、`compiler/`、`scripts/`）；文档中相对路径均以仓库/包根为基准，命令里的脚本一律写全 `<包根>/skills/ppts-pptx/scripts/<name>`，不依赖 cwd。
- `<引擎解释器>` = 专属 venv 的 Python：macOS/Linux `~/.dsh/venvs/dsh-super-ppts/bin/python`；**Windows `~/.dsh/venvs/dsh-super-ppts/Scripts/python.exe`**（`build_pptx.py --ensure-deps` 自动建/升级，同时装可选 playwright）。宿主侧用同一引擎。
- **何时用 python3**：纯标准库脚本（`validate_pptx.py`、`check_typography.py`、`template_spec.py`、`add_transitions.py`）任何 Python 3.10+ 都可跑；其余需要 `pptx_designer` 或 `python-pptx`（`vi_build.py`、`user_pack.py`、`build-builtin-templates.py`、`embed_animation.py`、`add_speaker_notes.py`、`check_template_conformance.py`、`render_pptx.py`、`template_thumbnails.py`、`html_capture.py`）一律用 `<引擎解释器>`；HTML 线的 `shot.js`、`export_html.js`、`qc_html.js` 用 Node。
- 工具优先：任务流里优先用 `ppts_qc`（一次跑结构/排版/一致性）、`ppts_render`（结构化返回）、`ppts_speaker_notes`、`ppts_theme`、`ppts_icons`；脚本用于对话直跑、排查与复现。

## 1. PPTX 机检四件套

| 脚本 | 用途 | 参数（必填/可选/默认） | 退出码与产物 |
|---|---|---|---|
| `validate_pptx.py` | 容器完整性（zip/CRC/必要部件）、rels 引用闭包、内容 QA（lorem/TODO/待补充/空页等占位符） | `<deck.pptx>`；可选 `--json`（JSON 报告）、`--selftest`（内建最小自检） | 0=无 FAIL（WARN 不阻断）；1=有 FAIL 或文件不可读；stdout 文本/JSON |
| `check_typography.py` | 最小字号 / 字体白名单 / 配色数 / 规范外字号（WARN）；`--spec` 只取规范字体白名单 + 规范字号集合，**不从 `levelRules` 推导全局最小字号** | `<deck.pptx>`；`--min-size-pt N`（显式传才检）、`--font <字体>`（可重复，白名单）、`--max-colors N`、`--spec <template-spec.json>`、`--font-ea <字体>`（2.3.3 新增：东亚字体白名单，并对缺 `a:ea` 的 run 告警）、`--json`、`--selftest` | 0=无 FAIL；1=有 FAIL/文件不可读；全不传参数时只做 `--spec`/`--font` 等已启用项 |
| `check_template_conformance.py` | 按 `sp:<role>` 逐层级核对字号/字体/行距/颜色（契约带 ea 字段时同时核对东亚字体）；未打标签 = UNVERIFIED | `<deck.pptx>`；`--contract <契约.json>`（必填，status 必须 parsed）；`--json` | 0=无 FAIL/UNVERIFIED；1=门失败；2=输入错误（契约不可读/非 parsed/文件不存在）；stdout 文本或 JSON `{ok,items,summary}` |
| `template_spec.py` | 从模板文字解析分层规范（字体/字号/行距/颜色，px 按 0.75 折 pt）+ 模板实际字体/字号分布（含 `observed.eaFonts` 东亚字体观测） | `<模板.pptx>`；`--json`（供程序消费） | 0=提取成功（即使无规则）；1=文件不可读/非 PPTX；产物为 stdout（JSON 或文本） |

## 2. 渲染与版式预览

| 脚本 | 用途 | 参数（必填/可选/默认） | 产物与退出码 |
|---|---|---|---|
| `render_pptx.py` | PPTX → PDF（LibreOffice soffice）→ 逐页 PNG（pdftoppm） | `<deck.pptx>`；可选 `--out <dir>`（默认 <deck 同目录>/render_review/）、`--width 1280`、`--height 720` | 0=成功；1=缺 soffice/pdftoppm 或转换失败；产物 `render_review/<stem>.pdf` + `<stem>-NN.png`。新工具 `ppts_render` 返回结构化 `{outDir,pdfPath,pngPaths[],pageCount}`（保留文本 output） |
| `template_thumbnails.py` | 把模板逐页渲染成带页码小图（VI Build 选版式前「逐页看完」） | `<模板.pptx>`；可选 `--out <dir>`（默认 <模板同目录>/template_thumbs/）、`--scale-to 360`（每页长边 px）、`--grid`（额外拼 grid.jpg，需 Pillow，缺则跳到） | 0=成功；1=缺渲染链/失败；产物 `page-01.png`…、`index.txt`、可选 `grid.jpg` |

## 3. 模板 2.0 链路

| 脚本 | 用途 | 参数（必填/可选/默认） | 产物与退出码 |
|---|---|---|---|
| `vi_build.py` | 模板包 + outline JSON → 原生可编辑 PPTX + QC 报告（strict 默认） | `--pack <包目录>`、`--outline <outline.json>`（均必填）；`--output <deck.pptx>`（非 check-only 必填）、`--report <report.json>`、`--lenient`（有问题也渲染）、`--check-only`（只预检不渲染）、`--core-layouts <dir>`（默认 `assets/layouts/core`） | 0=PASS/PASS_WITH_WARNINGS；2=NEEDS_REVISION（预算/几何问题，不落盘）；1=FAIL；stdout 打印 report JSON |
| `user_pack.py` | 用户模板包 CLI：`convert`/`copy`/`review`/`patch`/`verify` | convert：`--pptx --out-dir --id --name`（必填）、`--description --scenario --tags --no-thumbs`；copy：`--from --out-dir --id`（必填）、`--name`；review/verify：`--pack`；patch：`--pack --patch <json 或 ->` | 0=ok；2=业务/校验错误（stdout 仍输出 JSON `{ok:false,error,code}`）；1=未预期异常；stdout 末行 JSON |
| `build-builtin-templates.py` | 由 `assets/themes/<id>.tokens.json` 构建内置模板包 + 8 道质量门 + 缩略图 | `--only <id>`（可逗号分隔；按 tokens.id 匹配）、`--no-thumbs`、`--variants`（基包后追加 10 个派生变体 = 3 颜色 tone/vivid/calm + 7 行业）、`--variants-only`（只构建变体）、`--variant-keys <keys>`（定向补指定变体，如 calm）、`--thumbs-only`（只补缩略图并同步 meta.layouts/gate-report，不重建 base.pptx）、`--check-only`（只读演练，仅基包） | 0=全部门通过；1=有门失败/异常；产物 `assets/builtin/<id>/`（base.pptx/context.json/meta.json/thumbs/gate-report.json）与 `assets/builtin/index.json`。**注意脚本位于仓库根 `<包根>/scripts/`，需引擎解释器**：`<引擎解释器> <包根>/scripts/build-builtin-templates.py --only <id> --variants` |
| `ppts_vi/` 薄层模块 | engine 兼容封装 / layouts 展开 / budget / router / builder / pack / qc / theme / basepainter / userpack / **variants** / **grid** | 库模块（非 CLI） | `__init__.py` 导出与文档一致；`variants.py` 派生 2 颜色 + 7 行业变体与对比度校正；`grid.py` 12 栏网格/安全区 |

## 4. 后处理（构建后独立步骤，需留痕）

| 脚本 | 用途 | 参数（必填/可选/默认） | 产物与退出码 |
|---|---|---|---|
| `add_speaker_notes.py` | 把逐页备注写入 PPTX notes 页（详见 [speaker-notes.md](speaker-notes.md)） | `<deck.pptx>`；`--notes <notes.json>` 或 `--note <页码> <文本>`（可重复，至少一种）；`--in-place`（默认输出 `<stem>.notes.pptx`）；`--no-validate`（跳过写入后结构复核） | 0=成功；1=失败（页码越界/JSON/空备注/结构校验失败）；默认不改原文件；写入后自动跑结构校验 |
| `add_transitions.py` | 页间切换与自动翻页（PML 1st edition `<p:transition>`，兼容 PowerPoint 2007+/WPS/LibreOffice） | `<deck.pptx>`；`--type fade`（fade/push/wipe/cut）、`--advance-after <秒>`、`--advance-on-click`、`--slides 1,3-5`（默认全部页）、`--in-place`（默认输出 `<stem>.trans.pptx`） | 0=成功；1=失败；仅 Brief 显式要求动效时启用 |
| `embed_animation.py` | 把 GIF/快照嵌入指定页，并给图片挂随附 HTML 的超链接（GIF 优先，快照兜底） | `--pptx <deck>`、`--slide <N>`（均必填）；`--gif <gif>` 或 `--snapshot <png>`（至少一种）；`--html <原件.html>`、`--box "L,T,W,H"`（英寸）、`--note <图下小字>`、`--link-absolute`、`--output <pptx>`（默认 `<stem>.anim.pptx`） | 0=成功；1=失败；需 python-pptx；交付时动画 HTML 原件同目录成对交付 |

## 5. 混合交付捕获与 HTML 脚本

| 脚本 | 用途 | 参数（必填/可选/默认） | 产物与退出码 |
|---|---|---|---|
| `html_capture.py` | 动画 HTML → 快照 PNG / 动图 GIF（Phase 1 素材） | `--html <本地.html>`（必填）；`--mode snapshot`（snapshot/gif/both）、`--width 1280`、`--height 720`（**视口**）、`--max-width 800`（GIF 输出最大宽）、`--fps 10`、`--duration 6`、`--colors 128`、`--delay-ms 800`、`--out-dir <dir>`（默认与 HTML 同目录）、`--clip "X,Y,W,H"`、`--keep-frames` | 0=成功；1=失败（缺 playwright/ffmpeg/浏览器）；产物 `<name>.snapshot.png`、`<name>.poster.png`、`<name>.anim.gif`（>3MB 打 WARN，不阻断） |
| `shot.js` | 分镜页无头截图质检：虚拟时钟快进到指定毫秒取静帧 | `node shot.js <页面.html> <目标毫秒> <输出.png> [fx fy scale | raw tx ty scale]`（相机推近可选） | 0=成功；1=用法/文件/浏览器错误；产物为指定 PNG；浏览器可用 `BROWSER_PATH` 指定 |
| `export_html.js` | HTML 演示导出静态 PDF/PNG（零依赖直驱 Chrome/Edge headless） | `<页面.html>`；`--pdf <out.pdf>`、`--png <out.png>`（至少一个）、`--width 1920`、`--height 1080`、`--budget 8000`（虚拟时间预算 ms） | 0=成功；1=用法/文件/未找到浏览器/未产出；PDF 为 16:9 单页零边距；动画页指定时刻帧用 `shot.js` |
| `qc_html.js` | （2.3.3 新增）HTML 静态 + 运行时质检：舞台安全区/裁切/文本重叠/横向滚动/缺 `prefers-reduced-motion`/`ppts-data`/体积超线 | `<页面.html>`；`--json [报告.json]`、`--no-browser`（跳过运行时探针）、`--strict`（warning 也判失败） | 退出码 0=ok；1=有错误/失败（`--no-browser` 时运行时 skipped 仍算 ok）；报告写到指定 json 或 stdout |

## 6. 引擎编译桥（`compiler/build_pptx.py`）

| 参数 | 说明 |
|---|---|
| `--check` | 环境自检报告（Python/pip/pptx-designer/渲染链）；发现缺依赖或版本低于 `MIN_ENGINE=1.0.0b11` 时退出码 1 |
| `--ensure-deps` | 安装/升级缺失的 `pptx-designer`（`pip --user` 优先，PEP 668 时降级到专属 venv）与可选 playwright |
| `--quick --query "..." --style <风格> --output <deck.pptx>` | FreeStyle 快路径（`generate_ppt(query=...)`）；缺 `--query`/`--output` 报错 |
| `--run <脚本.py> [--expect <glob>]` | 运行 Build Mode 生成脚本（脚本内直接 `import pptx_designer`），可选校验产物 glob |

退出码 0=成功/自检通过；1=失败/自检不通过。需引擎环境（`<引擎解释器>` 或 `python3` 且已装 pptx-designer）。

## 7. 退出码与 JSON 约定、常见报错对照

- 机检类（validate/check_typography/conformance/render/thumbnails）统一 **0=通过/成功，1=有 FAIL/失败**；conformance 2=输入错误（契约非 parsed/不可读/文件不存在）；`vi_build.py` **0=PASS/PASS_WITH_WARNINGS、2=NEEDS_REVISION、1=FAIL**；`user_pack.py` **0=ok、2=业务错误、1=未预期异常**（stdout 末行 JSON）。
- `--json` 输出的脚本：validate_pptx.py、check_typography.py、check_template_conformance.py、template_spec.py；`vi_build.py` 始终 stdout JSON；`user_pack.py` 末行 JSON。`ppts_qc` 返回 `{ok, code?, message, checks:[{id,status,blockers[],reportPath}], blockers[], reports[], slideCount?}`，报告默认落 `<pptx 同目录>/qc_review/`；未过 `ok:false` + `code=qc-blocked`。

| 症状 | 处置 |
|---|---|
| `NEEDS_REVISION` | 读报告 `budget_issues[].fix`/`pages[].issues[].fix`，改 outline 文案/换 goal 或 layout 后重跑（≤3 轮）；禁止缩字号 |
| `UNVERIFIED` | 文本 shape 未打 `sp:<role>` 或字段无法从 run/段落/占位符/母版解析 → 补标签/显式设字体字号；或契约 role 无强制层级 |
| `FAIL: 未找到 soffice / pdftoppm` | 装 LibreOffice 与 poppler 后重试；装不了按 [review-and-delivery.md](review-and-delivery.md) 降级协议写 `BLOCKED: 视觉验收不可用` |
| `spec 文件不可读 / 规范文件不可读` | `template_spec.py --json > spec.json` 重新产出；路径用绝对路径 |
| `--spec` 后最小字号没报错 | 符合设计：`--spec` 不推导全局最小字号；显式加 `--min-size-pt`，按 role 的字号交给 conformance |
| `ERROR: 无法解析` / 退出码 2 | PPTX 非法或契约 status≠parsed；先 `validate_pptx.py` 与 `ppts_contract action=get` 排查 |
| `ppts_speaker_notes` `ok:false` | 按 `message`（页码越界/空备注/notes 与 notesPath 同时缺）修复后重试；`inPlace=false` 时交付 `outputPath` |

## 8. 一页速查（每个脚本一行）

- `validate_pptx.py`：deck → 结构/占位符机检（`--json`、`--selftest`）
- `check_typography.py`：deck → 字号/字体/色数机检（`--min-size-pt`、`--font`、`--max-colors`、`--spec`、`--font-ea`、`--json`、`--selftest`）
- `check_template_conformance.py`：deck + `--contract` → 按 role 核对（`--json`）
- `template_spec.py`：模板 → 分层规范与观测（`--json`）
- `render_pptx.py`：deck → PDF+PNG（`--out`、`--width`、`--height`）
- `template_thumbnails.py`：模板 → 逐页小图（`--out`、`--scale-to`、`--grid`）
- `vi_build.py`：pack+outline → PPTX+报告（`--output`、`--report`、`--lenient`、`--check-only`、`--core-layouts`）
- `user_pack.py`：用户包 convert/copy/review/patch/verify
- `add_speaker_notes.py`：deck+notes → notes 页（`--notes`、`--note`、`--in-place`、`--no-validate`）
- `add_transitions.py`：deck → 切换（`--type`、`--advance-after`、`--advance-on-click`、`--slides`、`--in-place`）
- `embed_animation.py`：deck+GIF/快照 → 嵌入页（`--pptx`、`--slide`、`--gif`、`--snapshot`、`--html`、`--box`、`--note`、`--link-absolute`、`--output`）
- `html_capture.py`：HTML → GIF/快照（`--html`、`--mode`、`--width`、`--height`、`--max-width`、`--fps`、`--duration`、`--colors`、`--delay-ms`、`--out-dir`、`--clip`、`--keep-frames`）
- `build-builtin-templates.py`（仓库根 scripts）：tokens → 内置包+变体（`--only`、`--no-thumbs`、`--variants`、`--variants-only`）
- `compiler/build_pptx.py`：环境/编译桥（`--check`、`--ensure-deps`、`--quick`、`--query`、`--style`、`--output`、`--run`、`--expect`）
- `shot.js`：HTML 指定毫秒截图（位置参数）
- `export_html.js`：HTML → PDF/PNG（`--pdf`、`--png`、`--width`、`--height`、`--budget`）
- `qc_html.js`：HTML 质检（`--json`、`--no-browser`、`--strict`）
