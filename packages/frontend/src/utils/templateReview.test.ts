import { describe, expect, it } from 'vitest'
import type { AnyElement } from '@cwp/shared'
import { remapTemplateHosts, templateConnectionKey, templateConnections, templateHostIds, templatePlacement } from './widgetTemplates'

const base = { id: 'cue', x: 0, y: 0, w: 120, h: 40, z: 0 }

describe('template review and placement', () => {
  it('uses a non-overlapping position when the same layout is imported twice', () => {
    const incoming = [{ ...base }]
    const first = templatePlacement([], incoming, { width: 500, height: 300 })
    const second = templatePlacement([{ ...base, x: first.x, y: first.y }], incoming, { width: 500, height: 300 })
    expect(first).toEqual({ x: 20, y: 20, fits: true })
    expect(second).toEqual({ x: 160, y: 20, fits: true })
  })
  it('flags a layout that cannot fit a fixed canvas', () => {
    expect(templatePlacement([], [{ ...base, w: 600 }], { width: 500, height: 300 }).fits).toBe(false)
  })
  it('maps only structural bindings, never action option payloads', () => {
    const element: AnyElement = {
      ...base, type: 'moduleAction', text: 'Preset',
      action: { hostId: 'old', connectionId: 'id', definitionId: 'def', options: { hostId: 'literal-name' } },
      feedback: { hostId: 'old', connectionId: 'id', definitionId: 'fb', options: {} },
    }
    expect(templateHostIds([element])).toEqual(['old'])
    const [mapped] = remapTemplateHosts([element], new Map([['old', 'new']]))
    expect(mapped).toEqual({ ...element, action: { ...element.action, hostId: 'new' }, feedback: { ...element.feedback, hostId: 'new' } })
    expect(element.action.hostId).toBe('old')
  })
  it('reattaches actions and readiness bindings without changing their opaque options', () => {
    const action = { hostId: 'source', connectionId: 'mixer-1', definitionId: 'set', options: { connectionId: 'unchanged', value: '0' } }
    const input: AnyElement = { ...base, type: 'moduleInput', inputKind: 'text', text: 'Caption', action, parameter: 'value',
      readback: { hostId: 'source', onlineConnectionId:'mixer-1', label:'custom', name:'caption' }, min:0,max:100,step:1 }
    const internal: AnyElement = { ...base, id:'internal', type: 'moduleAction', text:'Internal preset',
      action: { ...action, connectionId:'internal' } }
    expect(templateConnections([input,internal])).toEqual([{ hostId:'source',connectionId:'mixer-1' }])
    const mapped = remapTemplateHosts([input,internal], new Map([['source','target']]),
      new Map([[templateConnectionKey('source','mixer-1'),'new-mixer']]))
    expect(mapped[0]).toMatchObject({ action:{hostId:'target',connectionId:'new-mixer',options:{connectionId:'unchanged'}},
      readback:{ hostId:'target',onlineConnectionId:'new-mixer',label:'custom',name:'caption' } })
    expect(mapped[1]).toMatchObject({ action:{hostId:'target',connectionId:'internal'} })
    expect(input.action.connectionId).toBe('mixer-1')
  })
})
