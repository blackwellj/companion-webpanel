import { describe, expect, it } from 'vitest'
import type { Settings } from '@cwp/shared'
import { operatorMayUseControl, operatorMayUseRoute, operatorSettings, operatorVariableKeys } from './operatorPolicy'

const profile: Settings = {
  version: '1.8.0', settingsPath: 'not-public', activeHostId: 'host',
  hosts: [{ id: 'host', name: 'Sound', host: '127.0.0.1', satellite: { wsPort: 16622 }, notes: 'private setup note' }],
  panels: [{
    id: 'desk', name: 'Desk', defaultMode: 'view', zoom: 1, grid: { enabled: true, snap: true, size: 40 },
    elements: [{ id: 'cue', type: 'companionButton', x: 0, y: 0, w: 40, h: 40, z: 0, ref: { hostId: 'host', page: 1, row: 0, col: 0 }, render: {} }],
  }],
}
describe('configured operator policy', () => {
  it('permits normal saved controls but keeps settings editing with the editor', () => {
    expect(operatorMayUseRoute('GET','/api/settings')).toBe(true)
    expect(operatorMayUseRoute('POST','/api/module-action')).toBe(true)
    expect(operatorMayUseRoute('POST','/api/settings')).toBe(false)
    expect(operatorMayUseControl(profile, { t: 'press', pressed: true, hostId: 'host', page: 1, row: 0, col: 0 })).toBe(true)
    expect(operatorSettings(profile).settingsPath).toBeUndefined()
    expect(operatorSettings(profile).hosts[0].notes).toBeUndefined()
    expect(profile.hosts[0].notes).toBe('private setup note')
  })

  it('excludes recently deleted panel data, cue authorizations and readback from operators', () => {
    const panel = profile.panels[0]
    const dead = { ...panel, id: 'archived', elements: [
      { ...panel.elements[0], type:'companionButton' as const, ref: { hostId:'host', page:99, row:0, col:0 }, render: {} },
      { id:'read', type:'label' as const, x:0, y:0, w:40, h:40, z:0, text:'Archived', variable:{hostId:'host',label:'custom',name:'archived'} },
    ] }
    const archived: Settings = { ...profile, deletedPanels: [{ panel: dead, index:0, deletedAt:0 }] }
    expect(operatorSettings(archived).deletedPanels).toBeUndefined()
    expect(operatorMayUseControl(archived, { t:'press', pressed:true, hostId:'host', page:99, row:0, col:0 })).toBe(false)
    expect(operatorVariableKeys(archived).size).toBe(0)
    expect(archived.deletedPanels?.[0].panel).toEqual(dead)
  })
})
