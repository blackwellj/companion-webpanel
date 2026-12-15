import { useEffect, useRef, type RefObject } from 'react'

export function useFaderWheel(
  enabled: boolean,
  current: RefObject<number | string>,
  min: number,
  max: number,
  step: number,
  move: (value: number) => void,
) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const fader = ref.current
    if (!enabled || !fader || !Number.isFinite(step) || step <= 0) return

    const wheel = (event: WheelEvent) => {
      if (fader.disabled || event.ctrlKey || event.metaKey || !Number.isFinite(event.deltaY) ||
          Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
      const value = Number(current.current)
      if (!Number.isFinite(value)) return

      // React's delegated wheel listener is passive in Chromium, so bind to
      // the fader itself to stop the dashboard from scrolling.
      event.preventDefault()
      event.stopPropagation()
      const index = (value - min) / step
      const nextIndex = event.deltaY < 0
        ? Math.floor(index + 1e-8) + 1
        : Math.ceil(index - 1e-8) - 1
      const next = Math.min(max, Math.max(min, Number((min + nextIndex * step).toPrecision(12))))
      if (next !== value) move(next)
    }
    fader.addEventListener('wheel', wheel, { passive: false })
    return () => fader.removeEventListener('wheel', wheel)
  }, [enabled, current, min, max, step, move])
  return ref
}
