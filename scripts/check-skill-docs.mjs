#!/usr/bin/env node
/**
 * 技能文档防漂移校验（零依赖）：node scripts/check-skill-docs.mjs [--json] [--strict-forms]
 *
 * 校验 skills 目录下全部 .md（SKILL、references、prompts）与 README.md：
 *   [missing-script]   明确引用 scripts/xxx.py | compiler/xxx.py 的脚本不存在
 *   [unknown-flag]     同一行里脚本名旁的 --flag 不在该脚本源码（argparse / argv）里
 *   [broken-link]      Markdown 相对链接目标不存在
 *   [banned-term]      禁用词（已废弃形态名 / 与模板 2.0 冲突的旧口径 / 旧宿主写法）
 *   [forms-checklist]  forms/<name>/SKILL.md 缺交付前 checklist（--strict-forms 时计入失败）
 * 退出码：0 通过；1 有 violation。供 test:unit / smoke 调用。
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { dirname, join, resolve, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const strictForms = process.argv.includes('--strict-forms')
const asJson = process.argv.includes('--json')

const FORMS_ROOT = join(ROOT, 'skills/ppts-html/forms')
const SCRIPT_DIRS = [
  'skills/ppts-pptx/scripts',
  'compiler',
  'scripts',
  'skills/ppts-html/scripts',
  ...readdirSync(FORMS_ROOT).map(f => 'skills/ppts-html/forms/' + f + '/scripts'),
].filter(d => existsSync(join(ROOT, d)))
const BANNED = [
  [/ppt-animation/, '已废弃形态名 ppt-animation（应为 slide-deck）'],
  [/模板任务在生成前必须先用 ppts_contract/, '模板 2.0 口径：内置/自定义模板包不走 ppts_contract，只有未转换上传模板才走契约'],
  [/<DSH_HOME\|QILIN_HOME>/, '统一写 <DSH_HOME>（QiLin 口径不再出现在技能里）'],
]

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) { if (name !== 'node_modules') walk(full, out) }
    else if (name.endsWith('.md')) out.push(full)
  }
  return out
}

const docs = [...walk(join(ROOT, 'skills')), join(ROOT, 'README.md')]

// 已知脚本：basename → { path, flags }
const scripts = new Map()
for (const dir of SCRIPT_DIRS) {
  const abs = join(ROOT, dir)
  for (const f of readdirSync(abs)) {
    if (!/\.(py|js|mjs)$/.test(f)) continue
    const text = readFileSync(join(abs, f), 'utf8')
    const flags = new Set()
    if (f.endsWith('.py')) {
      for (const m of text.matchAll(/add_argument\(\s*['"](--[A-Za-z0-9-]+)['"]/g)) flags.add(m[1])
    } else {
      for (const m of text.matchAll(/['"`](--[a-z][a-z0-9-]*)['"`]/g)) flags.add(m[1])
    }
    // 用法行（文件头部的「用法 / usage / [--x」）也作为 flag 真源：兼容 '--' + name 这类拼接解析
    for (const line of text.split(/\r?\n/).slice(0, 40)) {
      if (!/用法|usage|Usage|\[--/.test(line)) continue
      for (const m of line.matchAll(/(--[a-z][a-z0-9-]*)/g)) flags.add(m[1])
    }
    scripts.set(f, { path: join(dir, f), flags })
  }
}

const violations = []
const rel = p => relative(ROOT, p).replace(/\\/g, '/')
const SCRIPT_RE = /(?:scripts|compiler)\/([A-Za-z0-9_-]+\.(?:py|js|mjs))|\b([A-Za-z0-9_-]+\.(?:py|js|mjs))\b/g
const FLAG_RE = /--[a-z][a-z0-9-]*/g

for (const doc of docs) {
  const lines = readFileSync(doc, 'utf8').split(/\r?\n/)
  lines.forEach((line, i) => {
    const mentioned = new Set()
    const explicit = new Set()
    for (const m of line.matchAll(SCRIPT_RE)) {
      const name = m[1] ?? m[2]
      if (m[1] !== undefined) explicit.add(name) // 带目录前缀：做存在性校验
      if (scripts.has(name)) mentioned.add(name)
    }
    for (const name of explicit) if (!scripts.has(name)) violations.push({ rule: 'missing-script', file: rel(doc), line: i + 1, message: name })
    if (mentioned.size > 0 && !/^\s*\|?\s*-{3,}/.test(line)) {
      const allowed = new Set()
      for (const name of mentioned) for (const f of scripts.get(name).flags) allowed.add(f)
      for (const m of line.matchAll(FLAG_RE)) {
        if (!allowed.has(m[0])) violations.push({ rule: 'unknown-flag', file: rel(doc), line: i + 1, message: m[0] + ' 不在 ' + [...mentioned].join('/') })
      }
    }
    for (const [re, why] of BANNED) if (re.test(line)) violations.push({ rule: 'banned-term', file: rel(doc), line: i + 1, message: why })
    for (const m of line.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = m[1]
      if (/^(https?:|mailto:|#)/.test(target)) continue
      let clean = target.split('#')[0]
      try { clean = decodeURIComponent(clean) } catch { /* 原样 */ }
      if (clean && !existsSync(resolve(dirname(doc), clean))) violations.push({ rule: 'broken-link', file: rel(doc), line: i + 1, message: target })
    }
  })
}

for (const f of readdirSync(FORMS_ROOT)) {
  const p = join(FORMS_ROOT, f, 'SKILL.md')
  if (!existsSync(p)) continue
  if (!/交付前|交付标准|自查清单|checklist/i.test(readFileSync(p, 'utf8'))) violations.push({ rule: 'forms-checklist', file: rel(p), line: 0, message: '缺交付前 checklist' })
}

const byRule = {}
for (const v of violations) byRule[v.rule] = (byRule[v.rule] ?? 0) + 1
if (asJson) console.log(JSON.stringify({ total: violations.length, byRule, violations }, null, 1))
else {
  for (const v of violations) console.log(v.rule + '  ' + v.file + (v.line ? ':' + v.line : '') + '  ' + v.message)
  console.log('check-skill-docs: ' + violations.length + ' violation(s) ' + JSON.stringify(byRule))
}
const blocking = violations.filter(v => strictForms || v.rule !== 'forms-checklist')
process.exit(blocking.length ? 1 : 0)
