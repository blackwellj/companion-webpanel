import { act, renderHook } from '@testing-library/react'
import type { PointerEvent } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { usePrimaryCuePointer } from './usePrimaryCuePointer'

const pointer = (pointerId: number, button = 0, isPrimary = true) =>
  ({ pointerId, button, isPrimary }) as PointerEvent

describe('primary pointer cue', () => {
  it('ignores right, middle and secondary touch; pairs only the active pointer', () => {
    const send = vi.fn()
    const { result } = renderHook(() => usePrimaryCuePointer(true, send))
    act(() => {
      const p = result.current.pointerHandlers
      p.onPointerDown(pointer(1, 2))
      p.onPointerDown(pointer(1, 1))
      p.onPointerDown(pointer(2, 0, false))
    })
    expect(send).not.toHaveBeenCalled()
    act(() => {
      const p = result.current.pointerHandlers
      p.onPointerDown(pointer(1))
      p.onPointerDown(pointer(1))
      p.onPointerUp(pointer(2))
      p.onPointerCancel(pointer(2))
    })
    expect(result.current.pressed).toBe(true)
    expect(send.mock.calls).toEqual([[true]])
    act(() => {
      const p = result.current.pointerHandlers
      p.onPointerCancel(pointer(1))
      p.onPointerUp(pointer(1))
    })
    expect(result.current.pressed).toBe(false)
    expect(send.mock.calls).toEqual([[true], [false]])
  })

  it('does not trigger in edit mode and releases the original binding on unmount', () => {
    const send = vi.fn()
    const newBinding = vi.fn()
    const { result, rerender, unmount } = renderHook(
      ({ enabled, callback }) => usePrimaryCuePointer(enabled, callback),
      { initialProps: { enabled: false, callback: send } },
    )
    act(() => result.current.pointerHandlers.onPointerDown(pointer(1)))
    expect(send).not.toHaveBeenCalled()
    rerender({ enabled: true, callback: send })
    act(() => result.current.pointerHandlers.onPointerDown(pointer(1)))
    rerender({ enabled: true, callback: newBinding })
    unmount()
    expect(send.mock.calls).toEqual([[true], [false]])
    expect(newBinding).not.toHaveBeenCalled()
  })
})
