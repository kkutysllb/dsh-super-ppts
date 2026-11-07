import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const HOME = mkdtempSync(join(tmpdir(), 'ppts-contract-tool-'))
process.env.HOME = HOME
delete process.env.DSH_HOME
delete process.env.QILIN_HOME

const store = join(HOME, '.dsh', 'super-ppts')
const templates = join(store, 'templates')
const contracts = join(store, 'template-contracts')
mkdirSync(templates, { recursive: true })
mkdirSync(contracts, { recursive: true })
const templateFile = join(templates, 'tpltest.pptx')
writeFileSync(templateFile, 'fake-pptx-bytes')
const hash = 'sha256:' + createHash('sha256').update('fake-pptx-bytes').digest('hex')
const record = {
  id: 'tpltest', name: '公司分析模板', description: '字体严格按照内容页要求', file: templateFile,
  size: 15, uploadedAt: '2026-11-07T00:00:00.000Z',
}
writeFileSync(join(store, 'registry.json'), JSON.stringify({
  templates: [record], defaultTemplate: null,
  prefs: { defaultFormat: 'ask', renderReview: 'deliverable-only', outputDir: '', styleNotes: '' },
}, null, 2))
writeFileSync(join(contracts, 'tpltest.json'), JSON.stringify({
  schemaVersion: 1, templateId: 'tpltest', sourceHash: hash, parsedAt: '2026-11-07T00:00:00.000Z',
  status: 'parsed',
  levels: [{ level: '顶部标题', role: 'title', font: '微软雅黑', sizePt: 18, color: '#8B0000', enforced: true, source: 'file' }],
  constraints: [], observed: { fonts: ['微软雅黑'], sizesPt: [9, 12, 18] },
  tolerances: { sizePt: 0.5, colorDeltaE: 3, lineSpacing: 0.05 },
  enforcement: { declared: 'strict', observed: 'advisory', exemptRatioWarn: 0.15 },
}, null, 2))

const { runTemplates, pptsContractTool } = await import('../lib/tools.js')

test('ppts_templates detail carries contract summary', () => {
  const result = runTemplates({ action: 'detail', id: 'tpltest' })
  assert.equal(result.ok, true)
  assert.equal(result.template.contract.status, 'parsed')
  assert.match(result.template.contract.path, /template-contracts[\\/]tpltest\.json$/)
  assert.equal(result.template.contract.hash, hash)
})

test('ppts_contract get returns the materialized contract', async () => {
  const result = await pptsContractTool.execute({ action: 'get', id: 'tpltest' })
  assert.equal(result.ok, true)
  assert.equal(result.contract.levels[0].role, 'title')
  assert.equal(result.contract.levels[0].sizePt, 18)
})

test('ppts_contract ensure reuses matching cache', async () => {
  const result = await pptsContractTool.execute({ action: 'ensure', id: '公司分析模板' })
  assert.equal(result.ok, true)
  assert.equal(result.contract.status, 'parsed')
})

test('ppts_contract rejects unknown template', async () => {
  const result = await pptsContractTool.execute({ action: 'get', id: 'nope' })
  assert.equal(result.ok, false)
  assert.match(result.message, /模板不存在/)
})

process.on('exit', () => rmSync(HOME, { recursive: true, force: true }))
