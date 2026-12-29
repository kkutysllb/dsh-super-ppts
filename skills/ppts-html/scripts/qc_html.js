#!/usr/bin/env node
/**
 * 零依赖 HTML 质检：静态扫描 + 无头浏览器运行时探针。
 * 用法:
 *   node qc_html.js <页面.html> [--json [报告.json]] [--no-browser] [--strict]
 * 说明:
 *   - 静态：外链 script/link/img（白名单仅 fonts.googleapis.com / fonts.gstatic.com；data:/# 允许）、
 *     emoji 当图标（<i> 或 class 含 icon 的元素）、prefers-reduced-motion、<html lang>、
 *     <title>、id="ppts-data" 数据块、单文件体积。
 *   - 运行时：找到 Chrome/Edge（BROWSER_PATH > 常见安装位置 > PATH）时，把页面复制到临时副本并注入探针，
 *     用 --headless=new --dump-dom 取回 __qc_report：超出舞台安全区/被裁元素、文本块重叠对数、
 *     横向滚动条、脚本错误。找不到浏览器时只跑静态，runtime.status="skipped"。
 *   - 退出码 0/1：error 级（外链、emoji 图标、缺 lang/title、运行时溢出/裁切/重叠/横向滚动/脚本错误）→ 1；
 *     加 --strict 时 warning（缺 prefers-reduced-motion、缺 ppts-data、体积超线）也判失败。
 *   - 豁免：装饰/背景元素加 data-bleed；允许叠压的文字块加 data-overlap-ok；舞台根加 data-ppts-stage；
 *     滚动长页根加 data-ppts-mode="scroll"（只查横向溢出，不按视口裁切判定）。
 *   - JSON 报告：{ ok, file, size, strict, static:{...}, runtime:{...} }。
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { findBrowser } from './export_html.js';

export const USAGE = '用法: node qc_html.js <页面.html> [--json [报告.json]] [--no-browser] [--strict]';

const FONT_WHITELIST = /^https:\/\/fonts\.(googleapis|gstatic)\.com(\/|$)/i;
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/u;

/** 解析 CLI 参数（纯函数，不启动浏览器）。 */
export function parseArgs(argv) {
  const out = { file: null, json: false, jsonPath: null, noBrowser: false, strict: false, unknown: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') {
      out.json = true;
      const v = argv[i + 1];
      if (v && !v.startsWith('--') && /\.json$/i.test(v)) { out.jsonPath = v; i++; }
    } else if (a === '--no-browser') out.noBrowser = true;
    else if (a === '--strict') out.strict = true;
    else if (a.startsWith('--')) out.unknown.push(a.slice(2));
    else if (!out.file) out.file = a;
  }
  return out;
}

function attrOf(attrs, name) {
  const re = new RegExp('\\b' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i');
  const m = re.exec(attrs);
  if (!m) return null;
  return m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3];
}

/** 静态扫描（不启动浏览器，任何 HTML 可跑）。 */
export function scanStatic(html) {
  const errors = [];
  const warnings = [];
  const clean = html.replace(/<!--[\s\S]*?-->/g, '');

  // 1) 外链：script/link/img/iframe/source/video/audio 的 src 或 link 的 href
  const external = [];
  const tagRe = /<(script|link|img|iframe|source|video|audio)\b([^>]*)>/gi;
  let m;
  while ((m = tagRe.exec(clean))) {
    const tag = m[1].toLowerCase();
    const attrs = m[2];
    const url = tag === 'link' ? attrOf(attrs, 'href') : attrOf(attrs, 'src');
    if (url === null) continue;
    const u = String(url).trim();
    if (/^(data:|#|about:blank$)/i.test(u)) continue;
    if (FONT_WHITELIST.test(u)) continue;
    external.push({ tag: tag, url: u });
  }
  if (external.length) errors.push({ rule: 'external', message: '发现 ' + external.length + ' 处非白名单外链（仅允许 fonts.googleapis.com / fonts.gstatic.com）', detail: external });

  // 2) emoji 当图标：只在 <i> 或 class 含 icon 的元素的文本内容里查
  const emojiIcons = [];
  const inlineRe = /<([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>([^<]*)/g;
  while ((m = inlineRe.exec(clean))) {
    const tag = m[1].toLowerCase();
    const attrs = m[2];
    const text = (m[3] || '').trim();
    if (!text) continue;
    const cls = attrOf(attrs, 'class') || '';
    const isIcon = tag === 'i' || /icon/i.test(cls);
    if (!isIcon) continue;
    if (EMOJI_RE.test(text)) emojiIcons.push({ tag: tag, class: cls, text: text.slice(0, 24) });
  }
  if (emojiIcons.length) errors.push({ rule: 'emoji-icon', message: 'emoji 被当作图标使用（' + emojiIcons.length + ' 处，改为内联 SVG）', detail: emojiIcons });

  // 3) 动效降级
  const reducedMotion = /prefers-reduced-motion\s*:\s*reduce/i.test(clean);
  if (!reducedMotion) warnings.push({ rule: 'reduced-motion', message: '未声明 @media (prefers-reduced-motion: reduce) 降级' });

  // 4) lang / title
  const langM = /<html\b[^>]*\blang\s*=\s*["']?([^"'\s>]+)/i.exec(clean);
  const lang = langM ? langM[1].trim() : '';
  if (!lang) errors.push({ rule: 'lang', message: '<html> 缺少非空 lang 属性' });
  const titleM = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(clean);
  const title = titleM ? titleM[1].replace(/\s+/g, ' ').trim() : '';
  if (!title || /^(TODO|改这里|待定|placeholder|lorem ipsum)/i.test(title)) errors.push({ rule: 'title', message: '<title> 缺失、为空或仍是占位词' });

  // 5) 数据块
  let pptsData = false;
  const scriptRe = /<script\b([^>]*)>/gi;
  while ((m = scriptRe.exec(clean))) {
    const attrs = m[1];
    const type = (attrOf(attrs, 'type') || '').toLowerCase();
    const id = attrOf(attrs, 'id') || '';
    if (id === 'ppts-data' && /application\/json/.test(type)) { pptsData = true; break; }
  }
  if (!pptsData) warnings.push({ rule: 'ppts-data', message: '缺少 <script type="application/json" id="ppts-data"> 数据块（新形态必填）' });

  // 6) 体积
  const sizeBytes = Buffer.byteLength(html, 'utf8');
  if (sizeBytes > 800 * 1024) warnings.push({ rule: 'size', message: '单文件 ' + Math.round(sizeBytes / 1024) + 'KB 超过 800KB 红线（新形态上限 350–400KB）' });

  const ok = errors.length === 0;
  return {
    ok: ok,
    errors: errors,
    warnings: warnings,
    sizeBytes: sizeBytes,
    external: { ok: external.length === 0, count: external.length, violations: external },
    emojiIcons: { ok: emojiIcons.length === 0, count: emojiIcons.length, violations: emojiIcons },
    reducedMotion: reducedMotion,
    lang: lang,
    title: title,
    pptsData: pptsData,
    checks: {
      external: external.length === 0,
      emojiIcons: emojiIcons.length === 0,
      reducedMotion: reducedMotion,
      lang: Boolean(lang),
      title: Boolean(title),
      pptsData: pptsData,
    },
  };
}

/* 下面两个函数会被 toString() 后注入临时副本，必须自包含（不引用外部变量）。 */
function qcInstallHooks() {
  window.__qcErrors = [];
  function push(msg) { try { window.__qcErrors.push(String(msg).slice(0, 300)); } catch (e) { /* ignore */ } }
  window.addEventListener('error', function (e) { push((e.message || 'error') + ' @ ' + (e.filename || '') + ':' + (e.lineno || 0)); }, true);
  window.addEventListener('unhandledrejection', function (e) { push('rejection: ' + ((e.reason && e.reason.message) || e.reason)); });
}

function qcProbe() {
  function txt(el) { return String(el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim(); }
  function box(el) { var r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; }
  function measure() {
    var R = { errors: (window.__qcErrors || []).slice(0, 20), overflow: [], clipped: [], overlaps: [], hScroll: false, misc: {} };
    try {
      var docEl = document.documentElement;
      var stage = document.querySelector('[data-ppts-stage]') || document.querySelector('#stage') || document.querySelector('main') || document.body;
      var sr = box(stage);
      var scale = 1;
      try { if (stage.offsetWidth) scale = sr.width / stage.offsetWidth; } catch (e) { scale = 1; }
      if (!(scale > 0.1) || !isFinite(scale)) scale = 1;
      var pad = 48 * scale;
      var scrollMode = document.body.getAttribute('data-form') === 'scroll-story' || stage.getAttribute('data-ppts-mode') === 'scroll';
      var docW = Math.max(docEl.clientWidth, window.innerWidth || 0);
      R.misc = { h1: document.querySelectorAll('h1').length, lang: docEl.lang || '', title: document.title || '', scrollMode: scrollMode, stage: [Math.round(sr.left), Math.round(sr.top), Math.round(sr.width), Math.round(sr.height)] };
      var sel = 'h1,h2,h3,h4,h5,h6,p,li,button,td,th,label,figcaption,blockquote,dd,dt';
      var nodes = [].slice.call(stage.querySelectorAll(sel));
      if (stage.matches && stage.matches(sel)) nodes.unshift(stage);
      var els = [];
      nodes.forEach(function (el) {
        if (el.closest('[data-bleed]') || el.closest('.print-only')) return;
        var cs;
        try { cs = getComputedStyle(el); } catch (e) { return; }
        if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return;
        var t = txt(el);
        if (!t) return;
        var r = box(el);
        if (r.width < 1 || r.height < 1) return;
        els.push({ el: el, t: t, r: r });
      });
      els.forEach(function (o) {
        var r = o.r;
        var bad = false;
        if (!scrollMode) {
          if (r.left < sr.left + pad - 2 || r.right > sr.right - pad + 2 || r.top < sr.top + pad - 2 || r.bottom > sr.bottom - pad + 2) bad = true;
        } else {
          if (r.left < -2 || r.right > docW + 2) bad = true;
        }
        if (bad && R.overflow.length < 40) R.overflow.push({ tag: o.el.tagName.toLowerCase(), cls: String(o.el.className || '').slice(0, 60), text: o.t.slice(0, 28), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] });
        if (o.el.scrollWidth > o.el.clientWidth + 2 || o.el.scrollHeight > o.el.clientHeight + 2) {
          if (R.clipped.length < 40) R.clipped.push({ tag: o.el.tagName.toLowerCase(), cls: String(o.el.className || '').slice(0, 60), text: o.t.slice(0, 28), sw: o.el.scrollWidth, cw: o.el.clientWidth, sh: o.el.scrollHeight, ch: o.el.clientHeight });
        }
      });
      for (var i = 0; i < els.length; i++) {
        if (R.overlaps.length >= 40) break;
        for (var j = i + 1; j < els.length; j++) {
          var a = els[i];
          var b = els[j];
          if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
          if (a.el.closest('[data-overlap-ok]') || b.el.closest('[data-overlap-ok]')) continue;
          var w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
          var h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
          if (w > 4 && h > 4 && w * h > 64) {
            R.overlaps.push({ a: a.t.slice(0, 20), b: b.t.slice(0, 20), area: Math.round(w * h) });
            if (R.overlaps.length >= 40) break;
          }
        }
      }
      R.hScroll = docEl.scrollWidth > Math.max(window.innerWidth, docEl.clientWidth) + 1;
    } catch (e) {
      R.probeError = String((e && e.message) || e);
    }
    var s = document.createElement('script');
    s.type = 'application/json';
    s.id = '__qc_report';
    s.textContent = JSON.stringify(R).replace(/</g, String.fromCharCode(92) + 'u003c');
    document.body.appendChild(s);
  }
  function wait() {
    Promise.resolve(window.__ppts && window.__ppts.ready).catch(function () {}).then(function () {
      return window.__ppts && window.__ppts.settle ? window.__ppts.settle() : null;
    }).catch(function () {}).then(function () { setTimeout(measure, 80); });
  }
  if (document.readyState === 'complete') wait();
  else window.addEventListener('load', wait);
}

/** 从 --dump-dom 输出里提取指定 id 的 JSON 报告。 */
export function extractReport(dom, id) {
  const target = id || '__qc_report';
  const re = new RegExp('<script[^>]*\\bid=["\']?' + target + '["\']?[^>]*>([\\s\\S]*?)<\\/script>', 'i');
  const m = re.exec(dom);
  if (!m) return null;
  try { return JSON.parse(m[1].trim()); } catch (e) { return null; }
}

/** 运行时探针：无浏览器返回 status=skipped；探针失败返回 status=error。 */
export function runRuntime(filePath, opts) {
  opts = opts || {};
  const browser = opts.browser || findBrowser();
  if (!browser) return { status: 'skipped', ok: true, browser: null, reason: '未找到 Chrome/Edge（可设 BROWSER_PATH）', errors: [], overflow: [], clipped: [], overlaps: [], hScroll: false };
  const abs = path.resolve(filePath);
  const src = fs.readFileSync(abs, 'utf8');
  const head = '<script>(' + qcInstallHooks.toString() + ')();</script>';
  const body = '<script>(' + qcProbe.toString() + ')();</script>';
  const tmp = path.join(path.dirname(abs), '_qc_tmp_' + Date.now() + Math.random().toString(36).slice(2, 6) + '.html');
  let html = /<\/head>/i.test(src) ? src.replace(/<\/head>/i, head + '\n</head>') : head + src;
  html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, body + '\n</body>') : html + body;
  fs.writeFileSync(tmp, html);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-qc-profile-'));
  try {
    const url = pathToFileURL(tmp).href;
    const dom = execFileSync(browser, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
      '--user-data-dir=' + profile,
      '--window-size=1920,1080', '--virtual-time-budget=6000', '--dump-dom', url,
    ], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'] });
    const data = extractReport(dom, '__qc_report');
    if (!data) return { status: 'error', ok: false, browser: path.basename(browser), message: 'dump-dom 输出中未找到 __qc_report（页面脚本被阻断或浏览器不支持？）', errors: [], overflow: [], clipped: [], overlaps: [], hScroll: false };
    const runtime = {
      status: data.probeError ? 'error' : 'ok',
      ok: !data.probeError && data.errors.length === 0 && data.overflow.length === 0 && data.clipped.length === 0 && data.overlaps.length === 0 && !data.hScroll,
      browser: path.basename(browser),
      errors: data.errors,
      overflow: data.overflow,
      clipped: data.clipped,
      overlaps: data.overlaps,
      hScroll: data.hScroll,
      misc: data.misc || {},
    };
    if (data.probeError) runtime.message = data.probeError;
    return runtime;
  } catch (e) {
    return { status: 'error', ok: false, browser: path.basename(browser), message: String((e && e.message) || e).slice(0, 300), errors: [], overflow: [], clipped: [], overlaps: [], hScroll: false };
  } finally {
    try { fs.unlinkSync(tmp); } catch (e) { /* ignore */ }
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  }
}

function printSummary(report) {
  const st = report.static;
  const rt = report.runtime;
  const mark = function (b) { return b ? '✓' : '✗'; };
  console.log(mark(report.ok) + ' qc_html.js  ' + report.file + '  (' + Math.round(report.size / 1024) + ' KB)');
  console.log('  静态：外链 ' + st.external.count + ' · emoji 图标 ' + st.emojiIcons.count + ' · reduced-motion ' + mark(st.reducedMotion) + ' · lang ' + (st.lang || '缺失') + ' · title ' + mark(Boolean(st.title)) + ' · ppts-data ' + mark(st.pptsData));
  if (rt.status === 'skipped') console.log('  运行时：skipped（' + (rt.reason || '未找到浏览器') + '）');
  else if (rt.status === 'error') console.log('  运行时：error（' + (rt.message || '探针失败') + '）');
  else console.log('  运行时：' + (rt.ok ? 'ok' : 'FAIL') + '（溢出 ' + rt.overflow.length + ' · 裁切 ' + rt.clipped.length + ' · 重叠 ' + rt.overlaps.length + ' · 横向滚动 ' + (rt.hScroll ? '有' : '无') + ' · 脚本错误 ' + rt.errors.length + '）');
  for (const e of st.errors) console.log('  error · ' + e.rule + ' · ' + e.message);
  for (const w of st.warnings) console.log('  warn  · ' + w.rule + ' · ' + w.message);
  if (rt.status === 'ok') {
    for (const o of rt.overflow.slice(0, 8)) console.log('  运行时溢出 · <' + o.tag + '> ' + o.text + ' @[' + o.rect.join(',') + ']');
    for (const o of rt.clipped.slice(0, 8)) console.log('  运行时裁切 · <' + o.tag + '> ' + o.text + ' (' + o.sw + '>' + o.cw + ')');
    for (const o of rt.overlaps.slice(0, 8)) console.log('  运行时重叠 · "' + o.a + '" × "' + o.b + '" area=' + o.area);
    for (const o of rt.errors.slice(0, 8)) console.log('  脚本错误 · ' + o);
  }
}

function main() {
  let o;
  try { o = parseArgs(process.argv.slice(2)); } catch (e) { console.error('✗ ' + e.message); process.exit(1); }
  if (!o.file) { console.error(USAGE); process.exit(1); }
  const abs = path.resolve(o.file);
  if (!fs.existsSync(abs)) { console.error('✗ 文件不存在: ' + abs); process.exit(1); }
  const html = fs.readFileSync(abs, 'utf8');
  const st = scanStatic(html);
  const rt = o.noBrowser
    ? { status: 'skipped', ok: true, browser: null, reason: '--no-browser', errors: [], overflow: [], clipped: [], overlaps: [], hScroll: false }
    : runRuntime(abs);
  const ok = st.ok && rt.ok && (!o.strict || st.warnings.length === 0);
  const report = { ok: ok, file: abs, size: Buffer.byteLength(html, 'utf8'), strict: Boolean(o.strict), static: st, runtime: rt };
  if (o.jsonPath) {
    fs.mkdirSync(path.dirname(path.resolve(o.jsonPath)), { recursive: true });
    fs.writeFileSync(path.resolve(o.jsonPath), JSON.stringify(report, null, 2));
  }
  if (o.json || o.jsonPath) console.log(JSON.stringify(report, null, 1));
  else printSummary(report);
  process.exitCode = ok ? 0 : 1;
}

const invokedDirectly = Boolean(process.argv[1]) && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (invokedDirectly) main();
