#!/usr/bin/env node
/**
 * Build the DSH client bundle from its single source of truth.
 *
 * `src/client/client.js` is hand-written but the browser bundle format is a
 * self-registering ModuleLoader script (not a plain ESM module), so it is
 * copied verbatim into `lib/client.js`. `npm run build` runs this after tsc.
 * A unit test asserts source and bundle stay byte-identical.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sourcePath = join(root, 'src', 'client', 'client.js')
const targetPath = join(root, 'lib', 'client.js')

export function renderClient(source = readFileSync(sourcePath, 'utf8')) {
  if (typeof source !== 'string' || !source.includes('window.__ModuleLoader__.load')) {
    throw new Error('client source must register via window.__ModuleLoader__.load')
  }
  return source
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const output = renderClient()
  mkdirSync(dirname(targetPath), { recursive: true })
  writeFileSync(targetPath, output, 'utf8')
  process.stdout.write('built lib/client.js from src/client/client.js (' + Buffer.byteLength(output) + ' bytes)\n')
}
