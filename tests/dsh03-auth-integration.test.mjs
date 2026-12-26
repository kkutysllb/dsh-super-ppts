import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const electron = process.env.DSH_NODE_EXECUTABLE || '/Applications/DeepSeek Harness.app/Contents/MacOS/DeepSeek Harness'
const appAsar = '/Applications/DeepSeek Harness.app/Contents/Resources/app.asar'
const installDir = process.env.DSH_INSTALL_DIR || appAsar + '/dsh/node_modules/@deepseek-ai/dsh'
// Normal Node cannot stat inside app.asar; rely on the Electron runtime probe itself.
const canRun = process.platform === 'darwin' && existsSync(electron) && (process.env.DSH_INSTALL_DIR !== undefined || existsSync(appAsar))

test('real DSH WebServer admission treats all plugin routes as auth-required', { skip: !canRun }, () => {
  const output = execFileSync(electron, [join(root, 'tests/dsh03-auth-probe.cjs')], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', DSH_INSTALL_DIR: installDir, PPTS_ROOT: root },
    encoding: 'utf8',
    timeout: 60_000,
    maxBuffer: 4 * 1024 * 1024,
  })
  const line = output.split(/\r?\n/).find(item => item.startsWith('__PPTS_AUTH_RESULT__'))
  assert.ok(line, 'probe did not return a result (output: ' + output.slice(-500) + ')')
  const result = JSON.parse(line.slice('__PPTS_AUTH_RESULT__'.length))
  assert.equal(result.count, 8)
  for (const route of result.results) {
    assert.equal(route.auth, 'required', route.path)
    // No authenticated Peer in this probe: the real DSH WebServer must deny with 503 (never reach the handler).
    assert.equal(route.admission.kind, 'deny', route.path)
    assert.equal(route.admission.status, 503, route.path)
  }
})
