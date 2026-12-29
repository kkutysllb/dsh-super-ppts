/**
 * ppts_* 工具公共层（零 npm 依赖）：
 * - sanitizeToolOutput：DSH 0.4 成功返回值契约的无损净化（JSON 往返、去 undefined；
 *   schema 声明为 object/array 的字段若为 null 则省略该键，避免 ToolOutputError）；
 * - assertOutputMatchesSchema / validateToolOutput：按 DSH 受支持子集（type/properties/
 *   required/additionalProperties/items/enum/const/oneOf/description）校验输出；
 * - fail：统一失败信封 { ok:false, code, message }；
 * - definePptsTool：raw definition 封装（host:'independent' + execute 返回前自动净化）。
 */

/** 统一失败码（各工具在 output.schema 的 code enum 中声明自己会出现的子集）。 */
export const ERROR_CODES = [
  'bad-args',
  'not-found',
  'state-conflict',
  'missing-dependency',
  'python-missing',
  'qc-blocked',
  'io-error',
] as const

export type ErrorCode = (typeof ERROR_CODES)[number]

/** 统一失败信封（ok:false 是正常返回的业务结果，不 throw）。 */
export interface ToolFailure {
  ok: false
  code: string
  message: string
  [key: string]: unknown
}

export function fail(code: string, message: string, extra: Record<string, unknown> = {}): ToolFailure {
  return { ok: false, code, message, ...extra }
}

/** dsh tools registry 接受的最小定义形态（见 @deepseek-ai/dsh-tools ToolDefinition）。 */
export interface DshToolDefinition {
  name: string
  description: string
  parameters: Record<string, unknown>
  output: {
    schema: Record<string, unknown>
    render: (args: unknown, value: unknown) => Array<{ type: string; text: string }>
  }
  timeoutMs?: number
  /** DSH 0.4：本机 python/文件操作，不依赖调用目标主机。 */
  host?: 'bound' | 'explicit' | 'independent'
  /** DSH 0.4：仅只读 action 可声明并行安全（缺省 exclusive）。 */
  isConcurrencySafe?: (args: unknown) => boolean
  execute: (args: any, exec?: { signal?: AbortSignal }) => Promise<unknown>
}

/** 工具输出的标准 JSON 呈现（content-block 数组）。 */
export function jsonRender(_args: unknown, value: unknown): Array<{ type: string; text: string }> {
  return [{ type: 'text', text: JSON.stringify(value) }]
}

export function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/** JSON 往返（Date→ISO 字符串、NaN/Infinity→null、对象里的 undefined/函数属性被丢弃）。 */
function jsonRoundtrip(value: unknown): unknown {
  if (value === undefined) return undefined
  try {
    const text = JSON.stringify(value)
    if (text === undefined) return undefined
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

function schemaType(schema: unknown): string | undefined {
  if (schema === null || typeof schema !== 'object' || Array.isArray(schema)) return undefined
  const type = (schema as Record<string, unknown>).type
  return typeof type === 'string' ? type : undefined
}

/** 去掉 schema 声明为 object/array 字段上的 null（改省略键）。 */
function stripNullContainers(value: unknown, schema: unknown): unknown {
  if (schema === null || typeof schema !== 'object' || Array.isArray(schema)) return value
  const node = schema as Record<string, unknown>
  if (Array.isArray(node.oneOf)) {
    for (const branch of node.oneOf) {
      if (branchMatchesType(value, branch)) return stripNullContainers(value, branch)
    }
    return value
  }
  if (node.type === 'array' && Array.isArray(value)) {
    return value.map(item => stripNullContainers(item, node.items))
  }
  if (node.type === 'object' && isPlainObject(value)) {
    const props = isPlainObject(node.properties) ? node.properties as Record<string, unknown> : {}
    const out: Record<string, unknown> = {}
    for (const [key, child] of Object.entries(value)) {
      const childSchema = props[key]
      if (child === null) {
        const declared = schemaType(childSchema)
        if (declared === 'object' || declared === 'array') continue
        out[key] = null
        continue
      }
      out[key] = stripNullContainers(child, childSchema)
    }
    return out
  }
  return value
}

function branchMatchesType(value: unknown, schema: unknown): boolean {
  const type = schemaType(schema)
  if (type === undefined) return true
  switch (type) {
    case 'object': return isPlainObject(value)
    case 'array': return Array.isArray(value)
    case 'string': return typeof value === 'string'
    case 'number': return typeof value === 'number' && Number.isFinite(value)
    case 'integer': return typeof value === 'number' && Number.isInteger(value)
    case 'boolean': return typeof value === 'boolean'
    case 'null': return value === null
    default: return true
  }
}

/**
 * 无损净化工具返回值（在 execute 返回前调用）：
 * 1) JSON 往返，丢弃 undefined 属性；
 * 2) 若给出 output.schema，把 schema 声明为 object/array 的字段上的 null 省略掉。
 */
export function sanitizeToolOutput(value: unknown, schema?: Record<string, unknown>): unknown {
  const clean = jsonRoundtrip(value)
  if (clean === undefined) return undefined
  return schema === undefined ? clean : stripNullContainers(clean, schema)
}

function deepEqual(left: unknown, right: unknown): boolean {
  if (left === right) return true
  try {
    return JSON.stringify(left) === JSON.stringify(right)
  } catch {
    return false
  }
}

/** 扫描无损 JSON 违规（显式 undefined 属性、非有限数、类实例、函数/symbol/bigint）。 */
function losslessIssues(value: unknown, path: string, out: string[]): void {
  if (value === undefined) return
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) out.push(path + ' must be a finite number')
    return
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      if (item === undefined) out.push(path + '[' + index + '] is undefined')
      else losslessIssues(item, path + '[' + index + ']', out)
    })
    return
  }
  if (typeof value === 'object') {
    if (!isPlainObject(value)) {
      out.push(path + ' must be a plain JSON object')
      return
    }
    for (const [key, child] of Object.entries(value)) {
      if (child === undefined) out.push(path + '.' + key + ' is undefined')
      else losslessIssues(child, path + '.' + key, out)
    }
    return
  }
  out.push(path + ' is not lossless JSON')
}

/** 按 DSH 子集校验一个值；返回违规列表（空数组 = 通过）。 */
export function validateToolOutput(schema: unknown, value: unknown): string[] {
  const out: string[] = []
  losslessIssues(value, 'value', out)
  if (out.length > 0) return out
  checkNode(schema, value, 'value', out)
  return out
}

function checkNode(schema: unknown, value: unknown, path: string, out: string[]): void {
  if (schema === null || typeof schema !== 'object' || Array.isArray(schema)) return
  const node = schema as Record<string, unknown>
  if (Array.isArray(node.oneOf)) {
    const passed = node.oneOf.filter(branch => {
      const probe: string[] = []
      checkNode(branch, value, path, probe)
      return probe.length === 0
    })
    if (passed.length !== 1) out.push(path + ' must match exactly one oneOf branch (matched ' + passed.length + ')')
    return
  }
  const type = node.type
  if (typeof type === 'string') {
    const actual = typeOfValue(value)
    if (!typeMatches(type, value)) {
      out.push(path + ' must be ' + article(type) + ' ' + type + ' (got ' + actual + ')')
      return
    }
  }
  if (Array.isArray(node.enum)) {
    if (!node.enum.some(item => deepEqual(item, value))) {
      out.push(path + ' must be one of ' + JSON.stringify(node.enum))
    }
  }
  if (Object.prototype.hasOwnProperty.call(node, 'const')) {
    if (!deepEqual(node.const, value)) out.push(path + ' must equal ' + JSON.stringify(node.const))
  }
  if (type === 'object' && isPlainObject(value)) {
    const props = isPlainObject(node.properties) ? node.properties as Record<string, unknown> : {}
    if (Array.isArray(node.required)) {
      for (const key of node.required) {
        if (typeof key === 'string' && !Object.prototype.hasOwnProperty.call(value, key)) {
          out.push(path + " must have required property '" + key + "'")
        }
      }
    }
    for (const [key, child] of Object.entries(value)) {
      if (Object.prototype.hasOwnProperty.call(props, key)) {
        checkNode(props[key], child, path + '.' + key, out)
      } else if (node.additionalProperties === false) {
        out.push(path + ' must NOT have additional property ' + JSON.stringify(key))
      }
    }
  }
  if (type === 'array' && Array.isArray(value) && node.items !== undefined) {
    value.forEach((item, index) => checkNode(node.items, item, path + '[' + index + ']', out))
  }
}

function typeOfValue(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  if (typeof value === 'number' && Number.isInteger(value)) return 'integer'
  return typeof value
}

function typeMatches(type: string, value: unknown): boolean {
  switch (type) {
    case 'object': return isPlainObject(value)
    case 'array': return Array.isArray(value)
    case 'string': return typeof value === 'string'
    case 'number': return typeof value === 'number' && Number.isFinite(value)
    case 'integer': return typeof value === 'number' && Number.isInteger(value)
    case 'boolean': return typeof value === 'boolean'
    case 'null': return value === null
    case 'json': return true
    default: return true
  }
}

function article(type: string): string {
  return /^[aeiou]/i.test(type) ? 'an' : 'a'
}

/** 断言工具输出合规；不合规直接 throw（测试与调试用，运行时由 DSH 自身再校验）。 */
export function assertOutputMatchesSchema(schema: Record<string, unknown>, value: unknown): void {
  const violations = validateToolOutput(schema, value)
  if (violations.length > 0) {
    throw new Error('tool output does not match schema: ' + violations.slice(0, 8).join('; '))
  }
}

/**
 * 定义 ppts_* 工具的封装：
 * - 统一声明 host:'independent'（本机 python/文件操作，不依赖调用目标主机）；
 * - execute 返回前用自身 output.schema 做无损净化，避免 undefined/null 触发 ToolOutputError。
 */
export function definePptsTool(
  spec: Omit<DshToolDefinition, 'host' | 'execute'> & {
    host?: DshToolDefinition['host']
    execute: (args: any, exec?: { signal?: AbortSignal }) => Promise<unknown>
  },
): DshToolDefinition {
  const schema = spec.output.schema
  const tool: DshToolDefinition = {
    ...spec,
    host: spec.host ?? 'independent',
    execute: async (args: any, exec?: { signal?: AbortSignal }) => {
      const raw = await spec.execute(args, exec)
      return sanitizeToolOutput(raw, schema)
    },
  }
  return tool
}
