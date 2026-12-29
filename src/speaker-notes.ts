/**
 * ppts_speaker_notes：把逐页演讲备注写入 PPTX notes 页。
 * 复用 skills/ppts-pptx/scripts/add_speaker_notes.py（写入 + 内嵌 validate_pptx 结构校验），
 * 解释器走 findPptxPython()（PATH → 插件 venv 回落）。
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { packageRoot } from './paths.js'
import { findPptxPython, runPython, type PythonCommand, type PythonRunResult } from './python.js'
import { definePptsTool, fail, jsonRender, asRecord, isNonEmptyString, type DshToolDefinition } from './tool-utils.js'

export const SPEAKER_NOTES_CODES = ['bad-args', 'not-found', 'python-missing', 'missing-dependency', 'qc-blocked', 'io-error'] as const

export interface SpeakerNote {
  page: number
  text: string
}

export interface PptsSpeakerNotesParams {
  /** 待写入备注的 PPTX 绝对路径（或相对当前工作目录）。 */
  pptxPath: string
  /** 逐页备注（与 notesPath 二选一）；page 从 1 起，未列出的页保持原备注。 */
  notes?: SpeakerNote[]
  /** 逐页备注 JSON 文件（键=1 起页码字符串，值=备注文本）；与 notes 二选一。 */
  notesPath?: string
  /** true=原地改写 pptxPath；缺省 false，另存 <deck>.notes.pptx。 */
  inPlace?: boolean
}

export interface PptsSpeakerNotesResult {
  ok: boolean
  code?: string
  message: string
  outputPath?: string
  pagesWritten?: number
  totalPages?: number
  validated?: boolean
}

export interface SpeakerNotesDeps {
  findPptx?: () => Promise<PythonCommand | null>
  runPython?: (python: PythonCommand, args: readonly string[], timeoutMs: number) => Promise<PythonRunResult>
  scriptPath?: string
  timeoutMs?: number
}

const DEFAULT_SCRIPT = join(packageRoot, 'skills', 'ppts-pptx', 'scripts', 'add_speaker_notes.py')

/** 校验 notes 数组；返回错误消息或 null。 */
function validateNotes(notes: unknown): { pages?: Array<{ page: number; text: string }>; error?: string } {
  if (!Array.isArray(notes) || notes.length === 0) return { error: 'notes 必须是非空数组（[{page,text}]）' }
  const pages: Array<{ page: number; text: string }> = []
  const seen = new Set<number>()
  for (let index = 0; index < notes.length; index += 1) {
    const item = notes[index]
    if (item === null || typeof item !== 'object' || Array.isArray(item)) {
      return { error: 'notes[' + String(index) + '] 必须是 {page,text} 对象' }
    }
    const record = item as Record<string, unknown>
    const page = record.page
    if (typeof page !== 'number' || !Number.isInteger(page) || page < 1) {
      return { error: 'notes[' + String(index) + '].page 必须是 ≥1 的整数' }
    }
    if (seen.has(page)) return { error: 'notes 中页码重复：' + String(page) }
    seen.add(page)
    if (typeof record.text !== 'string' || record.text.trim() === '') {
      return { error: 'notes[' + String(index) + '].text 必须是非空字符串' }
    }
    pages.push({ page, text: record.text.trim() })
  }
  return { pages }
}

/** 校验 notesPath 文件内容（与脚本同口径：键=1 起页码，值=非空文本）。 */
function validateNotesFile(file: string): { error?: string } {
  if (!existsSync(file) || !statSync(file).isFile()) return { error: 'notesPath 文件不存在：' + file }
  if (extname(file).toLowerCase() !== '.json') return { error: 'notesPath 必须是 .json 文件：' + file }
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    return { error: 'notesPath 不是可读 JSON：' + String((error as Error)?.message ?? error) }
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { error: 'notes JSON 必须是对象（键=1 起页码字符串，值=备注文本）' }
  }
  const entries = Object.entries(parsed as Record<string, unknown>)
  if (entries.length === 0) return { error: 'notes JSON 为空：没有可写入的备注' }
  for (const [key, value] of entries) {
    const number = Number(key)
    if (!Number.isInteger(number) || number < 1) return { error: 'notes 键不是有效页码：' + key }
    if (typeof value !== 'string' || value.trim() === '') return { error: '第 ' + key + ' 页备注为空' }
  }
  return {}
}

function classifyFailure(text: string): string {
  if (/缺 python-pptx|No module named|python-pptx/i.test(text)) return 'missing-dependency'
  if (/页码越界|notes 文件读取失败|notes JSON|notes 键|备注为空|没有可写入|页码无效|页码不是数字/.test(text)) return 'bad-args'
  if (/结构校验未通过|结构校验：FAIL/.test(text)) return 'qc-blocked'
  return 'io-error'
}

/** 核心实现（deps 可注入；execute 用缺省 deps）。 */
export async function runSpeakerNotes(params: PptsSpeakerNotesParams, deps: SpeakerNotesDeps = {}): Promise<PptsSpeakerNotesResult> {
  const raw = asRecord(params)
  if (!isNonEmptyString(raw.pptxPath)) return fail('bad-args', 'pptxPath 必填（待写入备注的 .pptx 路径）') as PptsSpeakerNotesResult
  const pptxPath = resolve(raw.pptxPath)
  if (!existsSync(pptxPath) || !statSync(pptxPath).isFile()) {
    return fail('not-found', 'PPTX 文件未找到：' + pptxPath) as PptsSpeakerNotesResult
  }
  if (extname(pptxPath).toLowerCase() !== '.pptx') {
    return fail('bad-args', '不是 .pptx 文件：' + pptxPath) as PptsSpeakerNotesResult
  }
  if (raw.inPlace !== undefined && typeof raw.inPlace !== 'boolean') {
    return fail('bad-args', 'inPlace 必须是布尔值') as PptsSpeakerNotesResult
  }
  const inPlace = raw.inPlace === true
  const hasNotes = raw.notes !== undefined
  const hasNotesPath = raw.notesPath !== undefined
  if (hasNotes && hasNotesPath) return fail('bad-args', 'notes 与 notesPath 只能二选一') as PptsSpeakerNotesResult
  if (!hasNotes && !hasNotesPath) return fail('bad-args', '需要 notes（[{page,text}]）或 notesPath（JSON 文件）') as PptsSpeakerNotesResult

  let notesFile: string | null = null
  let tempDir: string | null = null
  let noteCount = 0
  try {
    if (hasNotes) {
      const checked = validateNotes(raw.notes)
      if (checked.error !== undefined) return fail('bad-args', checked.error) as PptsSpeakerNotesResult
      const pages = checked.pages ?? []
      noteCount = pages.length
      tempDir = mkdtempSync(join(tmpdir(), 'ppts-notes-'))
      notesFile = join(tempDir, 'notes.json')
      const payload: Record<string, string> = {}
      for (const item of pages) payload[String(item.page)] = item.text
      writeFileSync(notesFile, JSON.stringify(payload, null, 2) + '\n', 'utf8')
    } else {
      if (!isNonEmptyString(raw.notesPath)) return fail('bad-args', 'notesPath 必须是非空字符串') as PptsSpeakerNotesResult
      notesFile = resolve(raw.notesPath)
      const checked = validateNotesFile(notesFile)
      if (checked.error !== undefined) {
        return fail(/不存在/.test(checked.error) ? 'not-found' : 'bad-args', checked.error) as PptsSpeakerNotesResult
      }
      const parsed = JSON.parse(readFileSync(notesFile, 'utf8')) as Record<string, unknown>
      noteCount = Object.keys(parsed).length
    }

    const script = deps.scriptPath ?? DEFAULT_SCRIPT
    if (!existsSync(script)) return fail('missing-dependency', '备注脚本缺失：' + script) as PptsSpeakerNotesResult
    const findPptx = deps.findPptx ?? findPptxPython
    const python = await findPptx()
    if (python === null) {
      return fail('python-missing', '未找到可导入 python-pptx 的 Python 3（已尝试 PATH 候选与插件 venv 回落）') as PptsSpeakerNotesResult
    }
    const args: string[] = [script, pptxPath, '--notes', notesFile]
    if (inPlace) args.push('--in-place')
    const runner = deps.runPython ?? runPython
    const result = await runner(python, args, deps.timeoutMs ?? 120_000)
    const combined = (result.stdout + '\n' + result.stderr).trim()
    const outputPath = inPlace
      ? pptxPath
      : join(dirname(pptxPath), basename(pptxPath, extname(pptxPath)) + '.notes.pptx')
    if (!result.ok) {
      const code = classifyFailure(combined)
      const written = existsSync(outputPath) && statSync(outputPath).size > 0
      return fail(
        code,
        (code === 'qc-blocked' ? '写入备注后结构校验未通过——产物已写出但不要交付：' : '写入备注失败：') + combined.slice(-600),
        written ? { outputPath } : {},
      ) as PptsSpeakerNotesResult
    }
    if (!existsSync(outputPath) || statSync(outputPath).size === 0) {
      return fail('io-error', '备注脚本报告成功但产物不存在或为空：' + outputPath) as PptsSpeakerNotesResult
    }
    const match = /已写入\s*(\d+)\s*页备注（共\s*(\d+)\s*页）/.exec(combined)
    const pagesWritten = match ? Number(match[1]) : noteCount
    const totalPages = match ? Number(match[2]) : undefined
    const validated = !/结构校验：FAIL|结构校验未通过/.test(combined)
    return {
      ok: true,
      message: '已写入 ' + String(pagesWritten) + ' 页备注' + (validated ? '（结构校验通过）' : '') + '：' + outputPath,
      outputPath,
      pagesWritten,
      ...(totalPages !== undefined ? { totalPages } : {}),
      validated,
    }
  } catch (error) {
    return fail('io-error', '写入备注失败：' + String((error as Error)?.message ?? error)) as PptsSpeakerNotesResult
  } finally {
    if (tempDir !== null) {
      try { rmSync(tempDir, { recursive: true, force: true }) } catch { /* 临时目录清理尽力而为 */ }
    }
  }
}

const outputSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    code: { type: 'string', enum: [...SPEAKER_NOTES_CODES], description: '失败码：qc-blocked=写入后结构校验未通过（产物不要交付）；其余见描述' },
    message: { type: 'string' },
    outputPath: { type: 'string', description: '写入后的 PPTX 路径（inPlace=true 时即原文件）' },
    pagesWritten: { type: 'number', description: '本次写入的页数' },
    totalPages: { type: 'number', description: 'deck 总页数' },
    validated: { type: 'boolean', description: '写入后 validate_pptx.py 是否通过' },
  },
  required: ['ok', 'message'],
}

export const pptsSpeakerNotesTool: DshToolDefinition = definePptsTool({
  name: 'ppts_speaker_notes',
  description:
    '把逐页演讲备注写入 PPTX 的 notes 页（放映者视图可见）。notes=[{page,text}]（page 从 1 起，未列出的页保持原备注）' +
    '或 notesPath（JSON 文件 {页码:文本}）；缺省另存 <deck>.notes.pptx，inPlace=true 才原地改写（校验失败会留下已改文件，勿交付）。' +
    '写入后脚本自动跑结构校验；返回 outputPath、pagesWritten、totalPages、validated。' +
    '失败 code：bad-args / not-found / python-missing / missing-dependency / qc-blocked / io-error。',
  parameters: {
    type: 'object',
    properties: {
      pptxPath: { type: 'string', description: '待写入备注的 PPTX 绝对路径（或相对当前工作目录）' },
      notes: {
        type: 'array',
        description: '逐页备注（与 notesPath 二选一；未列出的页保持原备注）',
        items: {
          type: 'object',
          properties: {
            page: { type: 'integer', description: '1 起页码' },
            text: { type: 'string', description: '该页备注（非空）' },
          },
          required: ['page', 'text'],
          additionalProperties: false,
        },
      },
      notesPath: { type: 'string', description: '逐页备注 JSON 文件路径（与 notes 二选一；键=1 起页码字符串，值=非空文本）' },
      inPlace: { type: 'boolean', description: 'true=原地改写 pptxPath；缺省 false，输出同目录 <deck>.notes.pptx' },
    },
    required: ['pptxPath'],
    additionalProperties: false,
  },
  output: { schema: outputSchema, render: jsonRender },
  timeoutMs: 180_000,
  execute: async (args: PptsSpeakerNotesParams) => runSpeakerNotes(args),
})
