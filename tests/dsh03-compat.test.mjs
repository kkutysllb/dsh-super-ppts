import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const { registerPptsRoutes } = await import('../lib/routes.js')

test('manifest declares DSH 0.3 and 0.4 lines via engines.dsh and peers', () => {
  assert.equal(manifest.engines.dsh, '^0.3.0-rc.2 || ^0.4.0-rc.1')
  for (const name of ['@deepseek-ai/dsh', '@deepseek-ai/dsh-client-locale', '@deepseek-ai/dsh-client-ui-slots', '@deepseek-ai/dsh-client-ui-conversation', '@deepseek-ai/dsh-client-ui-workspace']) {
    assert.match(manifest.peerDependencies[name], /0\.3\.0-rc\.2/, name)
    assert.match(manifest.peerDependencies[name], /<0\.5\.0$/, name)
  }
})

test('every plugin HTTP route explicitly declares DSH auth=required', () => {
  const specs = new Map()
  const ctx = {
    webServer: {
      host: '127.0.0.1',
      register(route) {
        const key = route.kind === 'exact' ? route.path : route.path + '/*'
        specs.set(key, route)
        return () => specs.delete(key)
      },
    },
    effect(fn) { return fn() },
    get(name) { return name === 'webStartup' ? { trustedHosts: ['dsh.internal'] } : undefined },
  }
  const dispose = registerPptsRoutes(ctx, { uploadLimitBytes: 1024 })
  try {
    assert.equal(specs.size, 8)
    for (const key of ['/super-ppts/api/*', '/super-ppts/upload', '/super-ppts/jobs/artifact-upload', '/super-ppts/jobs/material-upload', '/super-ppts/templates/thumb/*', '/super-ppts/templates/builtin-thumb/*', '/super-ppts/user-packs/thumb/*', '/super-ppts/tasks/upload']) {
      const route = specs.get(key)
      assert.ok(route, 'missing route ' + key)
      assert.equal(route.auth, 'required', key + ' must explicitly require DSH admission')
      assert.equal(typeof route.handler, 'function')
    }
  } finally { dispose() }
})

test('client bundle registers DSH 0.3 stylesheet meta descriptor', () => {
  const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
  assert.match(source, /meta: function \(\)/)
  assert.match(source, /"src\/client\/client\.css"/)
  assert.match(source, /__SP_CLIENT_CSS__ = CSS/)
  assert.match(source, /style\[data-plugin="dsh-super-ppts"\]\[data-path\]/)
})
