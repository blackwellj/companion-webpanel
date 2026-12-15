import type { Modifier } from '@dnd-kit/core'

type Point = { x: number; y: number }

/** Snap the grabbed widget's top-left to a major grid line, in canvas pixels. */
export function snapWidgetDelta(start: Point, delta: Point, gridSize: number): Point {
  if (!Number.isFinite(gridSize) || gridSize <= 0) return delta
  const nearest = (position: number) => Math.round(position / gridSize) * gridSize
  return {
    x: nearest(start.x + delta.x) - start.x,
    y: nearest(start.y + delta.y) - start.y,
  }
}

/** dnd-kit measures preview transforms in screen pixels, not canvas pixels. */
export function createGridSnapModifier(gridSize: number, zoom: number): Modifier {
  return ({ transform, active }) => {
    const start = active?.data.current as Partial<Point> | undefined
    if (!start || typeof start.x !== 'number' || typeof start.y !== 'number' || !Number.isFinite(zoom) || zoom <= 0) return transform
    const delta = snapWidgetDelta({ x: start.x, y: start.y }, { x: transform.x / zoom, y: transform.y / zoom }, gridSize)
    return { ...transform, x: delta.x * zoom, y: delta.y * zoom }
  }
}
