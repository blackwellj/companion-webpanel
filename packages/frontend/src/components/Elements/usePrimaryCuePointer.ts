import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react'

const PAN_THRESHOLD = 10
const TOUCH_HOLD_MS = 650
type Cue = (pressed: boolean) => void
type Active = { source: number | string; send: Cue; down: boolean; start?: { x: number; y: number }; timer?: ReturnType<typeof setTimeout> }

export function usePrimaryCuePointer(enabled: boolean, send: Cue) {
  const [pressed, setPressed] = useState(false)
  const hold = useRef<Active | null>(null)

  function release(source?: Active['source']) {
    const active = hold.current
    if (!active || (source !== undefined && active.source !== source)) return
    hold.current = null
    clearTimeout(active.timer)
    if (active.down) active.send(false)
    return active
  }

  function cancel(source?: Active['source']) {
    if (release(source)) setPressed(false)
  }

  function press(active: Active) {
    active.down = true
    setPressed(true)
    active.send(true)
  }

  useEffect(() => { if (!enabled) cancel() }, [enabled])
  useEffect(() => {
    const reset = () => { if (hold.current) cancel() }
    window.addEventListener('blur', reset)
    document.addEventListener('visibilitychange', reset)
    return () => {
      window.removeEventListener('blur', reset)
      document.removeEventListener('visibilitychange', reset)
      release()
    }
  }, [])

  const moved = (event: PointerEvent, start: { x: number; y: number }) =>
    Math.hypot(event.clientX - start.x, event.clientY - start.y) > PAN_THRESHOLD
  const key = (event: KeyboardEvent) => event.key === ' ' || event.key === 'Enter'
  const pulse = (dispatch: Cue) => { dispatch(true); dispatch(false) }

  return { pressed, pointerHandlers: {
    onPointerDown(event: PointerEvent) {
      if (event.pointerType === 'touch' && !event.isPrimary && hold.current?.start) cancel()
      if (!enabled || !event.isPrimary || event.button !== 0 || hold.current) return
      const active: Active = { source: event.pointerId, send, down: false }
      hold.current = active
      if (event.pointerType !== 'touch') { press(active); return }
      active.start = { x: event.clientX, y: event.clientY }
      // A stationary long press preserves Companion's hold actions, while normal taps
      // wait for release and any movement or browser scroll cancels the pending cue.
      active.timer = setTimeout(() => { if (hold.current === active) press(active) }, TOUCH_HOLD_MS)
    },
    onPointerMove(event: PointerEvent) {
      const active = hold.current
      if (active?.source === event.pointerId && active.start && moved(event, active.start)) cancel(event.pointerId)
    },
    onPointerUp(event: PointerEvent) {
      const active = release(event.pointerId)
      if (!active) return
      setPressed(false)
      if (enabled && active.start && !active.down && !moved(event, active.start)) pulse(active.send)
    },
    onPointerLeave: (event: PointerEvent) => cancel(event.pointerId),
    onPointerCancel: (event: PointerEvent) => cancel(event.pointerId),
    onLostPointerCapture: (event: PointerEvent) => cancel(event.pointerId),
    onKeyDown(event: KeyboardEvent) {
      if (!enabled || !key(event)) return
      event.preventDefault()
      event.stopPropagation()
      if (hold.current || event.repeat) return
      const active: Active = { source: event.key, send, down: false }
      hold.current = active
      press(active)
    },
    onKeyUp(event: KeyboardEvent) {
      if (!enabled || !key(event)) return
      event.preventDefault()
      event.stopPropagation()
      cancel(event.key)
    },
    onBlur: () => cancel(),
    // Screen readers and other assistive technology can activate a button directly.
    onClick(event: MouseEvent) { if (enabled && event.detail === 0 && !hold.current) pulse(send) },
    onContextMenu(event: MouseEvent) { if (enabled && hold.current?.start) event.preventDefault() },
  } }
}
