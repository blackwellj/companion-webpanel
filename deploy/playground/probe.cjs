const assert = require('node:assert/strict')
const WebSocket = require('ws')

async function main() {
  const base = process.argv[2] ?? 'http://127.0.0.1:8080'
  const sha = process.argv[3]
  const get = async (path) => {
    const res = await fetch(base + path, { signal: AbortSignal.timeout(5000) })
    assert.equal(res.status, 200, path)
    return res
  }
  const html = await (await get('/')).text()
  assert.ok(html.includes(sha), 'WebPanel index identifies the candidate')
  const asset = html.match(/<script[^>]+src="(\/assets\/[^"]+)"/)?.[1]
  assert.ok(asset, 'WebPanel index includes the compiled frontend')
  assert.match((await get(asset)).headers.get('content-type'), /javascript/)
  assert.equal((await (await get('/deployed-commit.txt')).text()).trim(), sha)
  const settings = await (await get('/api/settings')).json()
  assert.ok(Array.isArray(settings.panels) && Array.isArray(settings.hosts))
  const origin = new URL(base).origin
  const ws = new WebSocket(origin.replace(/^http/, 'ws') + '/ws', { origin, handshakeTimeout: 5000 })
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      ws.terminate()
      reject(new Error('WebPanel did not send its initial WebSocket payload'))
    }, 5000)
    ws.once('error', (err) => {
      clearTimeout(timeout)
      reject(err)
    })
    ws.on('message', (data) => {
      if (JSON.parse(data).t === 'discovery') {
        clearTimeout(timeout)
        ws.close()
        resolve()
      }
    })
  })
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
