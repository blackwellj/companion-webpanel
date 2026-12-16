import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'

/** A release is paired with the pointer and original binding that sent the press. */
export function usePrimaryCuePointer(enabled: boolean, send: (pressed: boolean) => void) {
  const [pressed, setPressed] = useState(false)
  const hold = useRef<{ pointerId: number; send: (pressed: boolean) => void } | null>(null)

  function release(pointerId?: number): boolean {
    const active = hold.current
    if (!active || (pointerId !== undefined && active.pointerId !== pointerId)) return false
    hold.current = null
    active.send(false)
    return true
  }

  useEffect(() => {
    if (!enabled && release()) setPressed(false)
  }, [enabled])
  useEffect(() => () => { release() }, [])

  const onPointerDown = (event: PointerEvent) => {
    if (!enabled || !event.isPrimary || event.button !== 0 || hold.current) return
    hold.current = { pointerId: event.pointerId, send }
    setPressed(true)
    send(true)
  }
  const finish = (event: PointerEvent) => {
    if (release(event.pointerId)) setPressed(false)
  }
  return { pressed, pointerHandlers: {
    onPointerDown, onPointerUp: finish, onPointerLeave: finish,
    onPointerCancel: finish, onLostPointerCapture: finish,
  } }
}
