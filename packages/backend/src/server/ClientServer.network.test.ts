import { once } from 'node:events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WebSocket } from 'ws'
import type { Settings } from '@cwp/shared'
import { ClientServer } from './ClientServer'

afterEach(() => vi.unstubAllEnvs())

describe('local Sidekick network routes', () => {
  it('reports the real assigned port and supports both browser and legacy WebSockets', async () => {
    vi.stubEnv('SIDEKICK_BIND_ADDRESS', undefined)
    vi.stubEnv('SIDEKICK_PUBLIC_ORIGIN', undefined)
    vi.stubEnv('SIDEKICK_PROXY_KEY', undefined)
    const settings: Settings = { version: '1.8.0', activeHostId: '', hosts: [], panels: [] }
    const server = new ClientServer(0, settings, 'unused-by-network-tests.json', () => {})
    const sockets: WebSocket[] = []
    try {
      const port = await server.ready()
      const origin = 'http://127.0.0.1:' + port
      const response = await fetch(origin + '/api/server-info', { signal: AbortSignal.timeout(2000) })
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({ port, addresses: [] })
      expect(response.headers.get('access-control-allow-origin')).toBeNull()

      for (const pathname of ['/ws', '/']) {
        const ws = new WebSocket('ws://127.0.0.1:' + port + pathname, { origin, handshakeTimeout: 2000 })
        sockets.push(ws)
        await once(ws, 'open')
        expect(ws.readyState).toBe(WebSocket.OPEN)
      }
    } finally {
      for (const ws of sockets) ws.terminate()
      await server.close()
    }
  })
})
