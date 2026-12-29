#!/usr/bin/env node
/* HTML 演示导出 PDF/PNG：零依赖直驱 Chrome/Edge headless。
   用法:
     node export_html.js <页面.html> [--pdf out.pdf] [--png out.png] [--page N]
                         [--all-pages <dir>] [--width 1920] [--height 1080] [--budget 8000]
   说明:
     - 静态快照：PDF/PNG 都定格到入场动效后的终态；默认视口 1920x1080。
     - --page N：追加 #p=N（1 起）hash 深链后再截图/导出，用于逐页或多状态页面。
     - --all-pages <dir>：用浏览器读取页面 window.__ppts.pages，逐页输出 <name>-pNN.png；
       省略 <dir> 时写到页面同目录 _qc/pages/；页面未暴露 __ppts.pages 时退化为单页整屏。
     - 多页 PDF：模板自带 @media print（舞台回文档流、每页 break-after）；配 --width 1280 --height 720 更省纸。
     - 每次启动都用独立临时 profile（避免占着用户默认 profile 时 exit 21），用完清理。
     - 找不到浏览器时设环境变量 BROWSER_PATH 指定 chrome/edge 可执行文件。
   测试可 import { parseArgs, pageUrl, outName, findBrowser }（import 不会启动浏览器）。 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const USAGE = '用法: node export_html.js <页面.html> [--pdf out.pdf] [--png out.png] [--page N] [--all-pages <dir>] [--width 1920] [--height 1080] [--budget 8000]';

const VALUE_FLAGS = new Set(['pdf', 'png', 'page', 'all-pages', 'width', 'height', 'budget']);

/** 解析 CLI 参数（纯函数，不启动浏览器）。--page N 为 1 起的页码/状态页号。 */
export function parseArgs(argv) {
  const out = { file: null, pdf: null, png: null, page: null, allPages: null, width: 1920, height: 1080, budget: 8000, unknown: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const name = a.slice(2);
      if (!VALUE_FLAGS.has(name)) { out.unknown.push(name); continue; }
      const v = argv[i + 1];
      const hasVal = v !== undefined && !v.startsWith('--');
      if (hasVal) i++;
      if (name === 'page') {
        if (!hasVal) throw new Error('--page 需要页码（1 起的整数）');
        const n = Number(v);
        if (!Number.isInteger(n) || n < 1) throw new Error('--page 页码必须是 >=1 的整数：' + v);
        out.page = n;
      } else if (name === 'all-pages') {
        out.allPages = hasVal ? v : true;
      } else if (name === 'width' || name === 'height' || name === 'budget') {
        if (!hasVal) throw new Error('--' + name + ' 需要数值');
        const n = Number(v);
        if (!Number.isFinite(n) || n <= 0) throw new Error('--' + name + ' 必须是正数：' + v);
        out[name] = n;
      } else {
        if (!hasVal) throw new Error('--' + name + ' 需要输出路径');
        out[name] = v;
      }
    } else if (!out.file) {
      out.file = a;
    }
  }
  return out;
}

/** 给页面 URL 追加 #p=N 深链（page 为空则原样返回）。 */
export function pageUrl(baseUrl, page) {
  return page ? baseUrl + '#p=' + page : baseUrl;
}

/** 逐页 PNG 的命名：<name>-pNN.png（至少两位，页数多时自动加宽）。 */
export function outName(base, index, total) {
  const pad = Math.max(2, String(total).length);
  return base + '-p' + String(index).padStart(pad, '0') + '.png';
}

/** 探测本机 Chrome/Edge：BROWSER_PATH > 常见安装位置 > PATH。 */
export function findBrowser() {
  const cands = [];
  if (process.env.BROWSER_PATH) cands.push(process.env.BROWSER_PATH);
  if (process.platform === 'win32') {
    cands.push(
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      path.join(process.env.LOCALAPPDATA || '', 'Microsoft\\Edge\\Application\\msedge.exe'),
      path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe')
    );
  } else if (process.platform === 'darwin') {
    cands.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium');
  } else {
    cands.push('/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/usr/bin/microsoft-edge');
  }
  for (const c of cands) { try { if (c && fs.existsSync(c)) return c; } catch (e) { /* try next */ } }
  const names = process.platform === 'win32'
    ? ['msedge.exe', 'chrome.exe', 'chromium.exe']
    : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'msedge'];
  const dirs = String(process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const name of names) for (const dir of dirs) {
    const p = path.join(dir, name);
    try { if (fs.existsSync(p) && fs.statSync(p).isFile()) return p; } catch (e) { /* try next */ }
  }
  return null;
}

/** 注入到临时副本 body 末尾的探针：等 __ppts 就绪/稳定后把 pages 写入 #__ppts_meta（会被 toString 序列化）。 */
function exportPagesProbe() {
  function emit() {
    try {
      var api = window.__ppts || {};
      var raw = Array.isArray(api.pages) ? api.pages : [];
      var pages = raw.map(function (p, i) {
        if (typeof p === 'string') return { id: p, title: p };
        return { id: String((p && p.id) || ('p' + (i + 1))), title: String((p && p.title) || '') };
      });
      var s = document.createElement('script');
      s.type = 'application/json';
      s.id = '__ppts_meta';
      s.textContent = JSON.stringify({ pages: pages, hasApi: !!window.__ppts }).replace(/</g, String.fromCharCode(92) + 'u003c');
      document.body.appendChild(s);
    } catch (e) { /* ignore */ }
  }
  function waitApi() {
    var api = window.__ppts || {};
    Promise.resolve(api.ready).catch(function () {}).then(function () {
      return api.settle ? api.settle() : null;
    }).catch(function () {}).then(function () { setTimeout(emit, 60); });
  }
  if (document.readyState === 'complete') waitApi();
  else window.addEventListener('load', waitApi);
}

export function extractMeta(dom) {
  const m = /<script[^>]*\bid=["']?__ppts_meta["']?[^>]*>([\s\S]*?)<\/script>/i.exec(dom);
  if (!m) return null;
  try { return JSON.parse(m[1].trim()); } catch (e) { return null; }
}

function run(browser, o) {
  const srcPath = path.resolve(o.file);
  if (!fs.existsSync(srcPath)) throw new Error('页面不存在: ' + srcPath);
  const src = fs.readFileSync(srcPath, 'utf8');
  const tmpFiles = [];
  const profileDirs = [];

  function freshProfile() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-export-profile-'));
    profileDirs.push(dir);
    return dir;
  }
  /* 临时副本放页面同目录，保证相对资源仍可解析；每次启动独立 profile 用完即删。 */
  function tmpCopy(inject) {
    const tmp = path.join(path.dirname(srcPath), '_export_tmp_' + Date.now() + Math.random().toString(36).slice(2, 6) + '.html');
    let html = src;
    if (inject && inject.head) html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, inject.head + '\n</head>') : inject.head + html;
    if (inject && inject.bodyEnd) html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, inject.bodyEnd + '\n</body>') : html + inject.bodyEnd;
    fs.writeFileSync(tmp, html);
    tmpFiles.push(tmp);
    return pathToFileURL(tmp).href;
  }
  function launch(args) {
    return execFileSync(browser, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
      '--user-data-dir=' + freshProfile(),
    ].concat(args), { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'] });
  }
  function cleanup() {
    for (const t of tmpFiles) { try { fs.unlinkSync(t); } catch (e) { /* ignore */ } }
    for (const d of profileDirs) { try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { /* ignore */ } }
  }

  try {
    if (o.pdf) {
      /* @page 钉死页面尺寸、零边距；模板自带 @media print 负责把舞台切成逐页文档流。 */
      const head = '<style>@page{size:' + o.width + 'px ' + o.height + 'px;margin:0}html,body{margin:0;padding:0}</style>';
      const url = pageUrl(tmpCopy({ head: head }), o.page);
      launch(['--virtual-time-budget=' + o.budget, '--print-to-pdf=' + path.resolve(o.pdf), url]);
      if (!fs.existsSync(o.pdf)) throw new Error('PDF 未产出');
      console.log('saved: ' + o.pdf + ' (' + o.width + 'x' + o.height + (o.page ? ' · #p=' + o.page : '') + ')');
    }
    if (o.allPages) {
      const metaUrl = tmpCopy({ bodyEnd: '<script>(' + exportPagesProbe.toString() + ')();</script>' });
      let meta = { pages: [], hasApi: false };
      try {
        const dom = launch(['--window-size=' + o.width + ',' + o.height, '--virtual-time-budget=' + o.budget, '--dump-dom', metaUrl]);
        const m = extractMeta(dom);
        if (m) meta = m;
      } catch (e) {
        console.error('! 读取 __ppts.pages 失败：' + String(e.message || e).slice(0, 160));
      }
      const dir = o.allPages === true ? path.join(path.dirname(srcPath), '_qc', 'pages') : path.resolve(o.allPages);
      fs.mkdirSync(dir, { recursive: true });
      const base = path.basename(srcPath).replace(/\.html?$/i, '');
      const pages = meta.pages && meta.pages.length ? meta.pages : [];
      if (!pages.length) console.error('! 页面未暴露 __ppts.pages，--all-pages 退化为单页导出（当前整屏）');
      const total = pages.length || 1;
      const shotBase = tmpCopy(null);
      for (let i = 0; i < total; i++) {
        const out = path.join(dir, outName(base, i + 1, total));
        const url = pages.length ? pageUrl(shotBase, i + 1) : shotBase;
        launch(['--virtual-time-budget=' + o.budget, '--screenshot=' + out, '--window-size=' + o.width + ',' + o.height, url]);
        if (!fs.existsSync(out)) throw new Error('PNG 未产出：' + out);
        const title = pages[i] && pages[i].title ? ' · ' + pages[i].title : '';
        console.log('saved: ' + out + ' (第 ' + (i + 1) + '/' + total + ' 页' + title + ')');
      }
    }
    if (o.png) {
      const url = pageUrl(tmpCopy(null), o.page);
      launch(['--virtual-time-budget=' + o.budget, '--screenshot=' + path.resolve(o.png), '--window-size=' + o.width + ',' + o.height, url]);
      if (!fs.existsSync(o.png)) throw new Error('PNG 未产出');
      console.log('saved: ' + o.png + ' (视口 ' + o.width + 'x' + o.height + (o.page ? ' · #p=' + o.page : '') + ')');
    }
  } finally {
    cleanup();
  }
}

function main() {
  let o;
  try { o = parseArgs(process.argv.slice(2)); } catch (e) { console.error('✗ ' + e.message); console.error(USAGE); process.exit(1); }
  if (!o.file || (!o.pdf && !o.png && !o.allPages)) { console.error(USAGE); process.exit(1); }
  const browser = findBrowser();
  if (!browser) { console.error('✗ 未找到 Chrome/Edge，请设置环境变量 BROWSER_PATH'); process.exit(1); }
  try { run(browser, o); } catch (e) { console.error('✗ ' + String(e.message || e).slice(0, 300)); process.exitCode = 1; }
}

const invokedDirectly = Boolean(process.argv[1]) && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (invokedDirectly) main();
