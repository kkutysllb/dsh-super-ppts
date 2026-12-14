/**
 * HTML 交付物的宿主静态门（零依赖）：文件存在、像 HTML、单文件自包含。
 * - 外链 CSS/JS 仅放行 Google Fonts（fonts.googleapis.com / fonts.gstatic.com）；
 * - 外链 script/iframe/object/embed 与 CSS @import 一律 FAIL；
 * - 截图证据由 render.ts 的 screenshotHtml 提供（G4）。
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, extname } from 'node:path';
const FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
function hostOf(raw) {
    try {
        const url = new URL(raw.startsWith('//') ? 'https:' + raw : raw);
        return url.hostname.toLowerCase();
    }
    catch {
        return null;
    }
}
export function checkHtmlFile(filePath) {
    const items = [];
    const blockers = [];
    const fail = (id, detail) => { items.push({ id, status: 'FAIL', detail }); blockers.push({ check: id, detail }); };
    const name = basename(filePath);
    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
        fail('html-file', 'HTML 产物不存在或不是文件：' + filePath);
        return { ok: false, items, blockers };
    }
    if (statSync(filePath).size === 0)
        fail('html-file', 'HTML 产物为空文件');
    else
        items.push({ id: 'html-file', status: 'PASS', detail: name + ' · ' + statSync(filePath).size + ' bytes' });
    const ext = extname(filePath).toLowerCase();
    if (ext !== '.html' && ext !== '.htm')
        fail('html-file', '产物扩展名不是 .html/.htm：' + ext);
    let text = '';
    try {
        text = readFileSync(filePath, 'utf8');
    }
    catch (error) {
        fail('html-file', 'HTML 无法读取：' + String(error?.message ?? error));
    }
    if (text !== '') {
        if (!/<!doctype\s+html|<html[\s>]/i.test(text))
            fail('html-document', '缺少 HTML 文档结构（<!doctype html> / <html>）');
        else
            items.push({ id: 'html-document', status: 'PASS', detail: '包含 HTML 文档结构' });
        const violations = [];
        const tags = text.match(/<(script|link|iframe|object|embed|img|source|video|audio)\b[^>]*>/gi) ?? [];
        for (const tag of tags) {
            const kind = (/^<([a-z0-9]+)/i.exec(tag)?.[1] ?? '').toLowerCase();
            const attr = kind === 'link' ? /\bhref\s*=\s*['"]([^'"]+)['"]/i.exec(tag)?.[1] : /\bsrc\s*=\s*['"]([^'"]+)['"]/i.exec(tag)?.[1];
            if (attr === undefined)
                continue;
            if (!/^(https?:)?\/\//i.test(attr))
                continue;
            const host = hostOf(attr);
            if (kind === 'link' && host !== null && FONT_HOSTS.has(host))
                continue;
            if ((kind === 'script' || kind === 'link' || kind === 'iframe' || kind === 'object' || kind === 'embed') || kind === 'img' || kind === 'source' || kind === 'video' || kind === 'audio') {
                violations.push(kind + ' → ' + attr);
            }
        }
        const importRegex = /@import\s+(?:url\(\s*)?['"]?((?:https?:)?\/\/[^'")\s;]+)['"]?\s*\)?/gi;
        let importMatch;
        while ((importMatch = importRegex.exec(text)) !== null) {
            const importHost = hostOf(importMatch[1] || '');
            if (importHost !== null && FONT_HOSTS.has(importHost))
                continue;
            violations.push('CSS @import → ' + importMatch[0].slice(0, 120));
        }
        if (violations.length > 0)
            fail('html-self-contained', '存在外链资源：' + violations.slice(0, 8).join('；') + (violations.length > 8 ? '…' : ''));
        else
            items.push({ id: 'html-self-contained', status: 'PASS', detail: '未发现外链 CSS/JS/媒体资源（Google Fonts 除外）' });
    }
    return { ok: blockers.length === 0, items, blockers };
}
