import { afterEach, describe, expect, it, vi } from 'vitest'
import { HostManager } from './HostManager'
import { StateStore } from './state/StateStore'
import type { ClientServer } from './server/ClientServer'
import type { Settings } from '@cwp/shared'

const fixture = vi.hoisted(() => ({ clients: [] as Array<{
  host: string; port: number; stop: ReturnType<typeof vi.fn>; press: ReturnType<typeof vi.fn>
}> }))
vi.mock('./satellite/SatelliteClient', () => {
  const { EventEmitter } = require('node:events')
  return { SatelliteClient: class extends EventEmitter {
    stop = vi.fn().mockResolvedValue(undefined)
    press = vi.fn()
    start = vi.fn()
    subscribe = vi.fn()
    unsubscribe = vi.fn()
    getStatus = () => 'connected'
    constructor(_id: string, public host: string, public port: number) { super(); fixture.clients.push(this) }
  } }
})

const config: Settings = { version:'1.8.0', activeHostId:'h', hosts:[
  { id:'h',name:'Test Companion',host:'127.0.0.1',satellite:{wsPort:16623} },
], panels:[] }
function setup() {
  const clientServer = { onNewClient: vi.fn(), broadcast: vi.fn() }
  const manager = new HostManager(new StateStore(), clientServer as unknown as ClientServer)
  manager.start(config)
  return { manager, clientServer }
}
afterEach(() => { fixture.clients.length = 0 })
describe('HostManager connection lifecycle', () => {
  it('stops the old endpoint and dispatches ordinary presses only to the replacement', async () => {
    const { manager } = setup()
    manager.syncSubscriptions({ ...config, hosts:[{ ...config.hosts[0], satellite:{ wsPort:16624 } }] })
    expect(fixture.clients.map(client => client.port)).toEqual([16623,16624])
    expect(fixture.clients[0].stop).toHaveBeenCalledOnce()
    manager.handlePress('h',1,0,0,true)
    expect(fixture.clients[0].press).not.toHaveBeenCalled()
    expect(fixture.clients[1].press).toHaveBeenCalledOnce()
    await manager.stop()
  })
  it('stops a deleted host and no longer sends commands to it', async () => {
    const { manager, clientServer } = setup()
    manager.syncSubscriptions({ ...config, hosts: [] })
    manager.handlePress('h',1,0,0,true)
    expect(fixture.clients[0].stop).toHaveBeenCalledOnce()
    expect(fixture.clients[0].press).not.toHaveBeenCalled()
    expect(clientServer.broadcast).toHaveBeenCalledWith({ t:'sessionStatus',hostId:'h',status:'stale' })
    await manager.stop()
  })
})
