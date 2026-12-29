import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

// 技能文档防漂移：SKILL/references 引用的脚本必须存在、--flag 必须在脚本真源里、
// 相对链接必须有效、禁用词不得回流、每个 HTML 形态必须有交付前 checklist。
test('skill docs lint (scripts / flags / links / banned terms / forms checklist)', () => {
  const r = spawnSync(process.execPath, [join(root, 'scripts', 'check-skill-docs.mjs'), '--strict-forms'], { cwd: root, encoding: 'utf8' })
  assert.equal(r.status, 0, (r.stdout || '') + (r.stderr || ''))
})
