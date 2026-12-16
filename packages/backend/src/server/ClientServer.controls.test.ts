import { once } from 'node:events'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { WebSocket } from 'ws'
import type { AnyElement, ModuleActionElement, Settings } from '@cwp/shared'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ClientServer } from './ClientServer'
import { runModuleAction } from './moduleActions'

vi.mock('./moduleActions', async importOriginal => ({
  ...await importOriginal<typeof import('./moduleActions')>(),
  runModuleAction: vi.fn(),
}))

let server: ClientServer | undefined
let sockets: WebSocket[] = []
const onVirtualPress = vi.fn()
const onCuePress = vi.fn()
const onRotate = vi.fn()

async function start(elements: AnyElement[] = []) {
  const settings: Settings = {
    version: '1.8.0', activeHostId: 'host',
    hosts: [{ id: 'host', name: 'Simulator', host: '127.0.0.1', satellite: { wsPort: 16622 } }],
    panels: [{ id: 'panel', name: 'Panel', defaultMode: 'view', zoom: 1, grid: { enabled: false, size: 10, snap: false }, elements }],
  }
  server = new ClientServer(0, settings, 'unused-by-control-tests.json', onCuePress, undefined, undefined, undefined, onRotate, onVirtualPress)
  const http = (server as unknown as { httpServer: Server }).httpServer
  if (!http.listening) await once(http, 'listening')
  return (http.address() as AddressInfo).port
}

async function connect(port: number) {
  const ws = new WebSocket('ws://127.0.0.1:' + port)
  sockets.push(ws)
  await once(ws, 'open')
  return ws
}

function sendPress(ws: WebSocket, pressed: boolean, keyIndex = 3) {
  ws.send(JSON.stringify({ t: 'vPress', deviceId: 'device:with:colons', keyIndex, pressed }))
}

async function flushMessages(ws: WebSocket) {
  const previousCalls = onRotate.mock.calls.length
  ws.send(JSON.stringify({ t: 'rotate', hostId: 'host', page: 1, row: 0, col: 0, direction: 1 }))
  await vi.waitFor(() => expect(onRotate).toHaveBeenCalledTimes(previousCalls + 1), { interval: 5 })
}

afterEach(async () => {
  for (const socket of sockets) socket.terminate()
  sockets = []
  await server?.close()
  server = undefined
  vi.resetAllMocks()
})

describe('ClientServer live controls', () => {
  it('dispatches unrelated actions concurrently but prevents two widgets creating the same trigger', async () => {
    const button = (id: string, channel: number): ModuleActionElement => ({
      id, type: 'moduleAction', text: id, x: 0, y: 0, w: 20, h: 20, z: 0,
      action: { hostId: 'host', connectionId: 'mixer', definitionId: 'mute', options: { channel } },
    })
    const port = await start([button('first', 1), button('same-binding', 1), button('independent', 2)])
    let finishFirst!: () => void
    const held = new Promise<void>(resolve => { finishFirst = resolve })
    vi.mocked(runModuleAction).mockImplementation((_rpc, binding) => binding.options.channel === 1 ? held : Promise.resolve())
    const dispatch = (elementId: string) => fetch('http://127.0.0.1:' + port + '/api/module-action', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ panelId: 'panel', elementId }),
    })
    const first = dispatch('first')
    try {
      await vi.waitFor(() => expect(runModuleAction).toHaveBeenCalledTimes(1), { interval: 5 })
      expect((await dispatch('same-binding')).status).toBe(409)
      const other = await dispatch('independent')
      expect(other.status).toBe(202)
      expect(await other.json()).toEqual({ accepted: true })
    } finally {
      finishFirst()
      expect((await first).status).toBe(202)
    }
    expect((await dispatch('same-binding')).status).toBe(202)
    expect(runModuleAction).toHaveBeenCalledTimes(3)
  })

  it('releases disconnected virtual keys only when the last client lets go', async () => {
    const port = await start()
    const a = await connect(port), b = await connect(port)
    sendPress(a, true)
    sendPress(a, true)
    sendPress(a, true, 4)
    await flushMessages(a)
    sendPress(b, true)
    await flushMessages(b)
    expect(onVirtualPress.mock.calls).toEqual([
      ['device:with:colons', 3, true],
      ['device:with:colons', 4, true],
    ])

    a.terminate()
    await vi.waitFor(() => expect(onVirtualPress).toHaveBeenCalledTimes(3), { interval: 5 })
    expect(onVirtualPress).toHaveBeenLastCalledWith('device:with:colons', 4, false)
    sendPress(b, false)
    sendPress(b, false)
    await flushMessages(b)
    expect(onVirtualPress).toHaveBeenCalledTimes(4)
    expect(onVirtualPress).toHaveBeenLastCalledWith('device:with:colons', 3, false)
  })

  it('releases held virtual keys before the server finishes closing', async () => {
    const a = await connect(await start())
    sendPress(a, true)
    await flushMessages(a)
    await server!.close()
    server = undefined
    expect(onVirtualPress.mock.calls).toEqual([
      ['device:with:colons', 3, true], ['device:with:colons', 3, false],
    ])
  })
})

it('only sends a control test for a saved cue at the current revision', async () => {
  const cue: AnyElement = {id:'cue',type:'companionButton',x:0,y:0,w:20,h:20,z:0,ref:{hostId:'host',page:8,row:1,col:5},render:{showBgColor:true,showText:true,textAlign:'center',borderRadius:4}}
  const port = await start([cue])
  onCuePress.mockReturnValue(true)
  const base = 'http://127.0.0.1:' + port
  const rev = (await fetch(base+'/api/settings')).headers.get('ETag')!
  const send=(id:string, revision:string)=>fetch(base+'/api/control-test',{method:'POST',headers:{'Content-Type':'application/json','If-Match':revision},body:JSON.stringify({panelId:'panel',elementId:id,row:999,col:999,page:999})})
  expect((await send('cue','"stale"')).status).toBe(412)
  expect((await send('unsaved',rev)).status).toBe(404)
  expect(onCuePress).not.toHaveBeenCalled()
  const response=await send('cue',rev)
  expect(response.status).toBe(202)
  expect(await response.json()).toEqual({status:'sent'})
  expect(onCuePress.mock.calls).toEqual([['host',8,1,5,true],['host',8,1,5,false]])
})

it('does not report a cue as sent when Companion is unavailable', async () => {
  const cue: AnyElement = {id:'cue',type:'companionButton',x:0,y:0,w:20,h:20,z:0,ref:{hostId:'host',page:8,row:1,col:5},render:{showBgColor:true,showText:true,textAlign:'center',borderRadius:4}}
  const base='http://127.0.0.1:' + await start([cue])
  onCuePress.mockReturnValue(false)
  const rev=(await fetch(base+'/api/settings')).headers.get('ETag')!
  const response=await fetch(base+'/api/control-test',{method:'POST',headers:{'Content-Type':'application/json','If-Match':rev},body:JSON.stringify({panelId:'panel',elementId:'cue'})})
  expect(response.status).toBe(503)
  expect(onCuePress.mock.calls).toEqual([['host',8,1,5,true]])
})
