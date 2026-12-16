'use strict'

// Runs only against two intentionally disposable, loopback-bound Companion instances.
const assert = require('node:assert/strict')
const { mkdtemp, writeFile, unlink, rmdir } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { randomBytes } = require('node:crypto')
const { createBackend } = require('../packages/backend/dist/index.js')
const { companionRpc } = require('../packages/backend/dist/server/moduleActions.js')
const { readModuleValue } = require('../packages/backend/dist/server/moduleCatalog.js')

const local = '127.0.0.1'
async function main() {
  if (process.env.SIDEKICK_DISPOSABLE_DEMO !== '1') throw Error('This test requires two disposable Companion instances')
  const [sourcePort, targetPort, sidekickPort] = ['SOURCE_COMPANION_PORT', 'TARGET_COMPANION_PORT', 'REHEARSAL_SIDEKICK_PORT'].map(key => Number(process.env[key]))
  assert.ok([sourcePort, targetPort, sidekickPort].every(port => Number.isInteger(port) && port >= 1024 && port <= 65535))
  assert.equal(new Set([sourcePort, targetPort, sidekickPort]).size, 3)
  process.env.SIDEKICK_BIND_ADDRESS = local
  const variable = 'sidekick_rehearsal_' + randomBytes(5).toString('hex')
  const host = (id, httpPort) => ({ id, name: id, host: local, httpPort, autoConnect: false, satellite: { wsPort: 16623 } })
  const hosts = [host('source-rig', sourcePort), host('target-rig', targetPort)]
  const input = (hostId) => ({
    id:'score-entry', x:10,y:10,w:280,h:90,z:0,type:'moduleInput',inputKind:'text',text:'Rehearsal score',
    action:{ hostId, connectionId:'internal',definitionId:'custom_variable_set_value',options:{name:variable,create:false,value:''} },
    parameter:'value', readback:{hostId,label:'custom',name:variable}, min:0,max:100,step:1,
  })
  const settings = {
    version:'1.8.0', server:{port:sidekickPort}, hosts, activeHostId:'source-rig',
    panels:[{id:'portable-panel',name:'Portable panel',zoom:1,defaultMode:'view',grid:{enabled:false,size:20,snap:true},elements:[input('source-rig')]}],
  }
  for (const [port, initial] of [[sourcePort, 'source before'], [targetPort, 'target before']]) {
    const rpc = companionRpc(local, port)
    await rpc('mutation','customVariables.create',{name:variable,defaultVal:initial})
    await rpc('mutation','customVariables.setCurrent',{name:variable,value:initial})
    assert.equal(await readModuleValue(local,port,'custom',variable),initial)
  }
  const dir = await mkdtemp(join(tmpdir(),'sidekick-two-rig-'))
  const filename = join(dir,'fixture.json')
  let backend
  const sidekick = 'http://' + local + ':' + sidekickPort
  try {
    await writeFile(filename, JSON.stringify(settings), {flag:'wx'})
    backend = await createBackend(settings, sidekickPort, filename)
    const baseline = await fetch(sidekick + '/api/settings')
    const migrated = await baseline.json()
    assert.equal(migrated.panels[0].elements[0].action.hostId,'source-rig')
    migrated.panels[0].elements = [input('target-rig')]
    const save = await fetch(sidekick + '/api/settings', {
      method:'POST', headers:{'Content-Type':'application/json','If-Match':baseline.headers.get('ETag')}, body:JSON.stringify(migrated),
    })
    assert.equal(save.status,200,await save.text())
    const dispatch = await fetch(sidekick + '/api/module-input', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({panelId:'portable-panel', elementId:'score-entry', value:'target confirmed'}),
    })
    assert.equal(dispatch.status,202,await dispatch.text())
    await new Promise(resolve => setTimeout(resolve,150))
    const bindings = ['source-rig','target-rig'].map(hostId=>({hostId,label:'custom',name:variable}))
    const response = await fetch(sidekick + '/api/module-values?' + new URLSearchParams({bindings:JSON.stringify(bindings)}))
    assert.equal(response.status,200)
    assert.deepEqual((await response.json()).values,['source before','target confirmed'])
    console.log('PASS: remapped saved control changed only the destination Companion instance and read back its value.')
  } finally {
    if (backend) await backend.stop()
    await unlink(filename).catch(err => { if(err.code !== 'ENOENT') throw err })
    await rmdir(dir)
  }
}
main().catch(error => { console.error(error); process.exitCode=1 })
