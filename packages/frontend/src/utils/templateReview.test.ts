import { describe, expect, it } from 'vitest'
import type { AnyElement } from '@cwp/shared'
import { remapTemplateHosts, templateHostIds, templatePlacement } from './widgetTemplates'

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
})
