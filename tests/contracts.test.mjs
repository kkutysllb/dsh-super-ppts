import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const HOME = mkdtempSync(join(tmpdir(), 'ppts-contracts-'))
process.env.HOME = HOME
delete process.env.DSH_HOME
delete process.env.QILIN_HOME

const { normalizeSpec, contractFile, readContract, ensureContract } = await import('../lib/contracts.js')
const spec = JSON.parse(readFileSync(new URL('./fixtures/contract-spec.json', import.meta.url), 'utf8'))

test('normalizeSpec maps declared levels, fonts and colors', () => {
  const contract = normalizeSpec({
    templateId: 'tpltest',
    sourceHash: 'sha256:abc',
    spec,
    description: '字体严格按照PPT内容页的要求实现，包括字号尺寸。整体PPT文字不要多。',
  })
  assert.equal(contract.status, 'parsed')
  assert.equal(contract.levels.length, 2)
  assert.equal(contract.levels[0].role, 'title')
  assert.equal(contract.levels[0].sizePt, 18)
  assert.equal(contract.levels[0].font, '微软雅黑')
  assert.equal(contract.levels[0].color, '#8B0000')
  assert.equal(contract.levels[0].enforced, true)
  assert.equal(contract.levels[1].role, 'body')
  assert.equal(contract.levels[1].sizePt, 12)
  assert.equal(contract.levels[1].lineSpacing, 1.5)
  assert.equal(contract.observed.sizesPt.includes(9), true)
  assert.equal(contract.observed.sizesPt.includes(21), true)
  assert.equal(contract.constraints.some((item) => item.text.includes('字体严格')), true)
})

test('normalizeSpec marks missing rules', () => {
  const contract = normalizeSpec({ templateId: 'tpl-x', sourceHash: 'h', spec: { ok: true, levelRules: [] } })
  assert.equal(contract.status, 'missing')
  assert.ok(contract.error)
})

test('normalizeSpec marks conflicting levels ambiguous', () => {
  const contract = normalizeSpec({
    templateId: 'tpl-x',
    sourceHash: 'h',
    spec: { ok: true, levelRules: [
      { level: '正文', sizePt: 12, font: '微软雅黑' },
      { level: '正文', sizePt: 16, font: '微软雅黑' },
    ] },
  })
  assert.equal(contract.status, 'ambiguous')
})

test('contract path stays inside template-contracts', () => {
  assert.match(contractFile('tpltest'), /template-contracts[\\/]tpltest\.json$/)
  assert.throws(() => contractFile('../escape'))
})

test('ensureContract writes cache and reuses it when hash matches', async () => {
  const templateFile = join(HOME, 'tpl.pptx')
  writeFileSync(templateFile, 'fake-pptx')
  const record = { id: 'tplcache', name: 'T', description: '正文 12', file: templateFile, size: 9, uploadedAt: '', thumb: null }
  let calls = 0
  const first = await ensureContract(record, { runSpec: async () => { calls += 1; return spec } })
  assert.equal(first.status, 'parsed')
  assert.equal(calls, 1)
  assert.ok(readContract('tplcache'))
  const second = await ensureContract(record, { runSpec: async () => { calls += 1; return spec } })
  assert.equal(second.status, 'parsed')
  assert.equal(calls, 1)
})

test('readContract tolerates corrupt files', () => {
  const file = contractFile('tplcorrupt')
  mkdirSync(join(HOME, '.dsh', 'super-ppts', 'template-contracts'), { recursive: true })
  writeFileSync(file, '{not json')
  assert.equal(readContract('tplcorrupt'), null)
})

process.on('exit', () => rmSync(HOME, { recursive: true, force: true }))
