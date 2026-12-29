# HTML 导出与质检协议（window.__ppts · 逐页 PNG · 多页 PDF · qc_html.js）

> 适用：本目录三个新形态（[scroll-story](../forms/scroll-story/SKILL.md)、[data-dashboard](../forms/data-dashboard/SKILL.md)、[interactive-quiz](../forms/interactive-quiz/SKILL.md)），以及后续按此接入的老形态模板。
> 基线：零依赖，Node ≥18 + 本机 Chrome/Edge；不安装 Playwright/Puppeteer。
> 脚本真源：[../scripts/export_html.js](../scripts/export_html.js)、[../scripts/qc_html.js](../scripts/qc_html.js)。

## 1. window.__ppts 协议

模板在渲染完成后把下列对象挂到 `window.__ppts`；导出脚本与质检探针只认这套钩子。

| 字段 | 类型 | 必填 | 判定口径 |
|---|---|---|---|
| `version` | string | 是 | 固定 `"1.0"` |
| `kind` | string | 是 | `"scroll"`（滚动长页）/ `"stage"`（固定舞台，含看板与答题）/ `"clock"`（虚拟时钟，老形态）/ `"deck"` / `"diagram"` |
| `pages` | `{id,title}[]` | 是 | 多页/多状态形态必填；顺序即导出顺序；`title` 用于日志与文件名提示 |
| `ready` | Promise | 是 | 字体与首屏渲染完成 |
| `goto(i, opts)` | function | 是 | `i` 为 **0 基**索引，越界夹到 `[0, pages.length-1]`；`opts.instant=true` 时不做入场动画/平滑滚动，直接到终态 |
| `step(n)` | function | 否 | **1 基**（第 n 页/题）的简写，等价 `goto(n-1, {instant:true})` |
| `setState(patch)` | function | 是 | 只切状态不换页；字段随形态不同，见 `1.2；返回 Promise |
| `settle()` | function → Promise | 是 | `fonts.ready` + 过渡/数字滚动/描线结束；无头探针先 `await settle()` 再量 DOM |
| `printMode(on)` | function | 否 | 预留给同时需要屏幕/打印两套布局的形态；当前三个模板只靠 `@media print` |

最小接入（在模板脚本末尾）：

```js
window.__ppts = {
  version: '1.0',
  kind: 'stage',
  pages: [{ id: 'overview', title: '经营总览' }],
  ready: document.fonts ? document.fonts.ready.catch(function () {}) : Promise.resolve(),
  goto: goto,                                   // 0 基
  step: function (n) { return goto(n - 1, { instant: true }); },  // 1 基
  setState: setState,
  settle: settle,
  printMode: function () {}
};
```

### 1.1 hash 深链约定

| 写法 | 含义 | 说明 |
|---|---|---|
| `#p=N` | 第 N 页（**1 起**，`N=1` 对应 `pages[0]`） | 模板启动时读取；越界夹紧到有效范围；变化时同步 ```history.replaceState`，不刷新页面 |
| `#p=N&range=y2026` | data-dashboard 切时间范围 | `range` 取 `filters.timeRanges[].id` |
| `#p=N&focus=mrr` | data-dashboard 聚焦某组图表 | `focus` 取 KPI/chart 的 `focus` 键；其余图表降到 55% 透明度 |
| `#p=N&s=reviewed` | interactive-quiz：选第 1 个选项并判定 | 用于截「已判定/解析」态；第 1 个选项可能是错的，正是要看错题态 |
| `#p=N&s=picked` | interactive-quiz：只选第 1 个选项，不判定 | 用于截「已选未判定 / 多选题确认」态 |
| `#p=N&s=done` | interactive-quiz：按 `answer` 自动答对全部并进入结算 | **仅用于静态终态截图/演示**，不是真实作答 |
| `#p=N`（scroll-story） | 第 N 页的**快照视图** | 只显示第 N 页并置顶，不滚动文档；滚动/点击章节点/改 hash 即退出回到正常阅读流 |
| `#<scene-id>`（scroll-story） | 直接定位某章 | 用 `scenes[].id`；滚动到该章顶部 |

**带 hash 启动 = 静态终态**：三个模板只要 URL 带 `#p=`（或 `&range=`/`&s=`/`&focus=`）就以静态终态渲染——dashboard/quiz 跳过数字滚动、描线、生长与过渡并加 `html.instant`，scroll-story 进快照视图并停用过渡。这样 `--screenshot`/`--all-pages` 命中时不会因字体网络延迟把数字停在 328.3 这类中间值；不带 hash 的交互打开才播入场动效。

**为什么 scroll-story 的 `#p=N` 是快照视图**：Edge/Chrome headless 的 `--screenshot` 对「已滚动过的文档」会拍出纯背景空白图（本机 Edge 实测：`scrollTo` 与原生锚点滚动都会复现，`--dump-dom` 里 DOM/scrollY 正常）。因此不要用「先 scrollTo 再截图」做逐页导出；深链截图走「只渲染目标页并置顶」的快照视图。人类读者滚动或点击章节点时自动退出快照并回到文档流。

### 1.2 setState 可用字段

| 形态 | patch 示例 | 效果 |
|---|---|---|
| data-dashboard | `{ range: 'y2026' }` | 重算 KPI、折线/柱/环、表格与洞察；同步 `#range=y2026` |
| data-dashboard | `{ page: 1, range: 'q4', focus: 'mrr' }` | `page` 为 0 基；重建该页并聚焦与 `mrr` 关联的图表 |
| data-dashboard | `{ focus: null }` | 取消聚焦（全部图表恢复 100%） |
| interactive-quiz | `{ idx: 1, picked: { q2: ['a'] }, phase: 'reviewed' }` | `idx` 为 0 基题号；用 `picked` 判定并展示解析（空 `picked` 时自动取第 1 个选项） |
| interactive-quiz | `{ idx: 2, picked: { q3: ['a','b'] }, phase: 'reviewed' }` | 多选题：两个选项全对才得分 |
| interactive-quiz | `{ reset: true }` | 清空作答与得分，回到第 1 题 |
| scroll-story | `{ page: 2 }`（0 基，进入快照）或 `{ state: 'step-2' }` | 切到第 3 页；强制该章第 2 个步骤高亮并联动图形 |

## 2. 逐页 PNG 导出

### 2.1 export_html.js 参数

```text
node export_html.js <页面.html> [--pdf out.pdf] [--png out.png] [--page N]
                     [--all-pages <dir>] [--width 1920] [--height 1080] [--budget 8000]
```

- `--page N`：给页面 URL 追加 `#p=N`（1 起）后再截图/打印；与 `--png`、`--pdf` 组合使用。不是所有形态都吃 `#p` 以外的参数——要切 `range`/`focus`/`s` 时，直接用浏览器命令拼 hash，或先 `setState`（脚本不负责）。
- `--all-pages <dir>`：先启动一次浏览器（`--dump-dom`）读取 `window.__ppts.pages`，再对每一页用 `#p=N` 各截一张，输出 `<name>-pNN.png`（至少两位，页数多自动加宽）。省略 `<dir>` 写到页面同目录 `_qc/pages/`；页面未暴露 `__ppts.pages` 时打印警告并退化为单页整屏，不失败。
- `--width`/`--height`：截图视口；`--budget` 是虚拟时间预算（ms），保证入场动效跑到终态。每次启动都用独立临时 profile，用完删除。
- 退出码：0 成功；1 参数错误/找不到浏览器/产物未落盘。

```bash
# 逐页 PNG（推荐交付前批量出图）
node skills/ppts-html/scripts/export_html.js "项目/X/index.html" --all-pages "项目/X/_qc/pages"
# 指定某一页 / 某状态页
node skills/ppts-html/scripts/export_html.js "项目/X/index.html" --page 3 --png "项目/X/_qc/p3.png"
# 零依赖直驱 Edge（等价于 --page 3 --png，注意 URL 要带 #p=3）
& 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe' --headless=new --disable-gpu --hide-scrollbars --window-size=1920,1080 --virtual-time-budget=6000 --screenshot="C:\x\p3.png" 'file:///D:/x/index.html#p=3'
```

带 `range`/`focus`/`s` 的状态截图用浏览器直驱拼完整 hash（`#p=1&range=y2026`、`#p=2&s=reviewed`、`#p=6&s=done`）。截图仍放同目录、命名 `preview-*.png` 或 `_qc/*.png`。

### 2.2 命名与体积

- 逐页 PNG 命名 `<name>-pNN.png`；模板自带的示例预览命名 `assets/preview-NN-<状态>.png`，单张 ≤300KB（超出用 Pillow `optimize=True` 或 256 色量化压到线下）。
- 每形态至少保留 3–4 张预览：初始态、中间态（筛选/已判定/已选）、终态（结算/收束）。

## 3. 多页 PDF（打印 CSS 回文档流）

`--pdf` 走 `--print-to-pdf`，页面里的 `@media print` 决定分页；导出脚本只在 `</head>` 前注入 `@page{size:Wpx Hpx;margin:0}` 与 `html,body{margin:0;padding:0}`。**PDF 页面建议 `--width 1280 --height 720`**（13.33in×7.5in，进 PPT/打印不巨大），截图仍用 1920×1080。

```bash
node skills/ppts-html/scripts/export_html.js "项目/X/index.html" --pdf "项目/X/deck.pdf" --page 1 --width 1280 --height 720
```

固定舞台模板（data-dashboard / interactive-quiz）的打印 CSS 要点：

```css
@media print {
  @page { size: 1280px 720px; margin: 0; }
  html, body { width: 1280px; height: 720px; overflow: hidden !important; }
  #stage { position: static; left: auto; top: auto; transform: none !important; width: 1920px; height: 1080px; zoom: .6666667; overflow: hidden; }
  .seg, .asof, .pager, .page-label, .sr-only { display: none !important; }  /* 交互控件不打印 */
  * { animation: none !important; transition: none !important; }
  .line-path.draw { stroke-dasharray: none !important; stroke-dashoffset: 0 !important; }
  .chart-card.is-dim { opacity: 1 !important; }
}
```

- 舞台模板必须重置 `position`/`transform`（`translate(-50%,-50%) scale(var(--s))` 打印会裁切）；用 `zoom` 缩到 1280×720，不用 `transform`。
- data-dashboard 打印当前筛选状态单屏；要另一筛选态就带 `--page` 拼 hash 或先切换再导。
- interactive-quiz 用 `.print-only` 输出「试卷模式」：全部题干+选项一页接一页，答案与解析 `break-before: page` 另起；屏幕 DOM 不受影响。
- scroll-story 打印时隐藏进度条/章节点/滚动提示，`.reveal` 强制可见、`position: sticky` 改回 static，长篇自然分页；`break-inside: avoid` 放在章节头/图/结论/卡片上。
- 导出后务必数 PDF 页数（零依赖读字节）：匹配 `/\/Type\s*\/Page\b/g` 并排除 `/Pages`，与预期页数比对；再人工翻一遍 PDF 检查裁切与空白页。

## 4. qc_html.js 质检

```text
node qc_html.js <页面.html> [--json [报告.json]] [--no-browser] [--strict]
```

- `--json`：把 `{ ok, file, size, strict, static, runtime }` 打到 stdout；紧跟 `.json` 路径时同时写文件。
- `--no-browser`：只跑静态扫描，`runtime.status="skipped"`（单元测试用）。
- `--strict`：warning 也判失败。
- 退出码：0 通过；1 有 error（或 `--strict` 下有 warning）。
- 浏览器探测顺序：`BROWSER_PATH` → 常见安装位置（Windows Edge/Chrome、macOS、Linux）→ `PATH`。找不到浏览器不算失败，只标 `runtime.status="skipped"`。

### 4.1 静态扫描（error / warning）

| 规则 | 级别 | 判定口径 |
|---|---|---|
| `external` | error | `<script src>`/`<link href>`/`<img src>`/`iframe/source/video/audio` 指向非白名单；白名单仅 `fonts.googleapis.com`、`fonts.gstatic.com`（接受裸域名做 preconnect）、`data:`、`#` |
| `emoji-icon` | error | 常见 emoji 码位出现在 `<i>` 或 `class` 含 `icon` 的元素的文本里（正文里的 emoji 不拦；图标一律内联 SVG） |
| `lang` | error | `<html>` 缺非空 `lang` |
| `title` | error | 缺 `<title>`、为空或仍是 `TODO`/`改这里`/`placeholder` 占位 |
| `reduced-motion` | warning | 全局无 `prefers-reduced-motion: reduce` 降级 |
| `ppts-data` | warning | 缺 `<script type="application/json" id="ppts-data">`（新形态必填，老资产暂记 warning） |
| `size` | warning | 单文件 > 800KB（新形态预算 ≤350–400KB） |

### 4.2 运行时探针（Edge/Chrome `--headless=new --dump-dom`）

把页面复制到同目录临时副本（保证相对资源可解析），在 `<head>` 前注入错误钩子、在 `</body>` 前注入探针；探针等 `load` → `__ppts.ready` → `__ppts.settle()` → 80ms 后统计并写入 `<script id="__qc_report" type="application/json">`，Node 端从 dump-dom 输出里解析。

| 项 | 判定口径 |
|---|---|
| `overflow` | 文本类元素（`h1–h6,p,li,button,td,th,label,figcaption,blockquote,dd,dt`）的包围盒越过舞台安全区 `48px`（按舞台实际缩放换算）；滚动长页（`data-ppts-mode="scroll"` 或 `body[data-form="scroll-story"]`）只查横向越界 |
| `clipped` | `scrollWidth > clientWidth+2` 或 `scrollHeight > clientHeight+2`（文字被裁/溢出自身盒子） |
| `overlaps` | 非包含关系的文本块两两相交，交集 `w>4 且 h>4 且面积>64`；最多记 40 对 |
| `hScroll` | `documentElement.scrollWidth > max(innerWidth, clientWidth)+1` |
| `errors` | 注入后捕获的 `error` 事件与 `unhandledrejection`（最多 20 条） |

**豁免**：纯装饰/背景元素加 `data-bleed`；允许设计性叠压的文字块加 `data-overlap-ok`；舞台根加 `data-ppts-stage`（探针优先找它，其次 `#stage`、`main`、`body`）；滚动长页根再加 `data-ppts-mode="scroll"`。假阳性先想豁免是否缺失，不要直接删检查。

### 4.3 报告与判读

```json
{
  "ok": true,
  "file": "D:/.../template.html",
  "size": 46500,
  "strict": false,
  "static": {
    "ok": true, "errors": [], "warnings": [],
    "external": { "ok": true, "count": 0, "violations": [] },
    "emojiIcons": { "ok": true, "count": 0, "violations": [] },
    "reducedMotion": true, "lang": "zh-CN", "title": "…", "pptsData": true
  },
  "runtime": {
    "status": "ok", "ok": true, "browser": "msedge.exe",
    "errors": [], "overflow": [], "clipped": [], "overlaps": [], "hScroll": false,
    "misc": { "h1": 1, "lang": "zh-CN", "title": "…", "scrollMode": false, "stage": [0, 0, 1920, 1080] }
  }
}
```

- 交付门：`ok === true`（error 全 0）；warning 逐条确认；有浏览器时必须看到 `runtime.status="ok"` 且溢出/裁切/重叠/横向滚动/脚本错误全 0；`skipped` 只能用于无浏览器的 CI 或静态单测。
- 探针在 `dump-dom` 下拿到的视口可能不是 1920×1080（本机实测 1920×985），所以安全边距按舞台缩放比例换算；截图验收仍以 1920×1080 的 PNG 为准。

## 5. file:// 离线坑位（新模板已规避，改模板时别踩回去）

1. 不写 `<script type="module" src`、相对 `import`、`fetch()/XHR` 读本地 JSON/SVG/字体——`file://` 下按跨源拒绝；数据放 `id="ppts-data"`，图形直接内联 SVG。
2. 不依赖 Service Worker / 外部 Worker；`localStorage/sessionStorage` 一律 `try/catch`，状态要能重算（quiz 断存只影响刷新恢复，不丢当前页面状态）。
3. 字体只允许 Google Fonts 渐进增强，fallback 栈必须完整（离线时退到系统黑体/宋体/等宽，版式不塌）；`document.fonts.ready` 要在 `settle()` 里等。
4. 无头截图的滚动坑（见 `1.1）：深链截图靠快照/状态切换，不靠 `scrollTo`。
5. `@page` 与舞台 `transform` 冲突：打印 CSS 必须把舞台还原为文档流并用 `zoom` 缩放。
6. 数字滚动/入场动画要有「终值兜底」：rAF 在无头虚拟时间下可能跑不满，用 `setTimeout` 在 duration+120ms 落到精确终值，避免 328.3 冒充 328.4。

## 6. 新形态速查

| 形态 | kind | pages | 状态 hash | 预览 |
|---|---|---|---|---|
| [scroll-story](../forms/scroll-story/SKILL.md) | `scroll` | 开篇 + 各章 + 收束 | `#p=N`（快照）/ `#<scene-id>` | `assets/preview-01-hero.png` … `preview-04-ending.png` |
| [data-dashboard](../forms/data-dashboard/SKILL.md) | `stage` | 每页一张看板屏 | `#p=N&range=…&focus=…` | `assets/preview-01-initial.png` … `preview-04-detail-y2026.png` |
| [interactive-quiz](../forms/interactive-quiz/SKILL.md) | `stage` | 每题一页 + 结算 | `#p=N&s=reviewed|picked|done` | `assets/preview-01-idle.png` … `preview-04-result.png` |
