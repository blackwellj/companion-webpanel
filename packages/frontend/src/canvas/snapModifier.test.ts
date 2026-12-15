import { describe, expect, it } from 'vitest'
import { createGridSnapModifier, snapWidgetDelta } from './snapModifier'

describe('widget grid snapping', () => {
  it('always aligns to the nearest major line from an off-grid start', () => {
    const start = { x: 603, y: 288 }
    expect(snapWidgetDelta(start, { x: 14, y: -34 }, 10)).toEqual({ x: 17, y: -38 })
    expect(snapWidgetDelta(start, { x: -1, y: 5 }, 10)).toEqual({ x: -3, y: 2 })
  })
  it('uses the configured spacing and supports negative positions', () => {
    expect(snapWidgetDelta({ x: 3, y: 12 }, { x: -31, y: 53 }, 40)).toEqual({ x: -43, y: 68 })
  })
  it('leaves the delta alone for invalid spacing', () => {
    expect(snapWidgetDelta({ x: 0, y: 0 }, { x: 5, y: -5 }, 0)).toEqual({ x: 5, y: -5 })
  })
  it.each([0.5, 1, 1.75])('uses the same grid in preview and on drop at zoom %s', zoom => {
    const start = { x: 603, y: 288 }
    const move = { x: 14, y: -34 }
    const modifier = createGridSnapModifier(10, zoom)
    const args: Parameters<typeof modifier>[0] = {
      active: { id: 'widget', data: { current: start }, rect: { current: { initial: null, translated: null } } },
      activatorEvent: null, activeNodeRect: null, draggingNodeRect: null, containerNodeRect: null,
      over: null, overlayNodeRect: null, scrollableAncestors: [], scrollableAncestorRects: [], windowRect: null,
      transform: { x: move.x * zoom, y: move.y * zoom, scaleX: 1, scaleY: 1 },
    }
    const preview = modifier(args)
    expect({ x: preview.x / zoom, y: preview.y / zoom }).toEqual(snapWidgetDelta(start, move, 10))
  })
})
