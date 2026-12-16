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

it('touch taps fire on release and swipes never dispatch', () => {
  const send = vi.fn()
  const { result } = renderHook(() => usePrimaryCuePointer(true, send))
  const p = result.current.pointerHandlers
  const touch = (x: number) => ({ ...pointer(1), pointerType: 'touch', clientX: x, clientY: 15 }) as PointerEvent
  act(() => p.onPointerDown(touch(15)))
  expect(send).not.toHaveBeenCalled()
  act(() => { p.onPointerMove(touch(40)); p.onPointerUp(touch(15)) })
  expect(send).not.toHaveBeenCalled()
  act(() => { p.onPointerDown(touch(15)); p.onPointerUp(touch(17)) })
  expect(send.mock.calls).toEqual([[true], [false]])
})

it('releases an intentional touch hold on browser cancellation', () => {
  vi.useFakeTimers()
  try {
    const send = vi.fn()
    const { result } = renderHook(() => usePrimaryCuePointer(true, send))
    const p = result.current.pointerHandlers
    const touch = { ...pointer(1), pointerType: 'touch', clientX: 15, clientY: 15 } as PointerEvent
    act(() => { p.onPointerDown(touch); vi.advanceTimersByTime(649) })
    expect(send).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1))
    expect(send.mock.calls).toEqual([[true]])
    act(() => { p.onPointerCancel(touch); p.onPointerUp(touch) })
    expect(send.mock.calls).toEqual([[true], [false]])
  } finally { vi.useRealTimers() }
})

it('pairs keyboard press and blur release without repeating or arming edit mode', () => {
  const send = vi.fn()
  const { result, rerender } = renderHook(({ enabled }) => usePrimaryCuePointer(enabled, send), { initialProps: { enabled: true } })
  const key = { key: ' ', repeat: false, preventDefault: vi.fn(), stopPropagation: vi.fn() } as unknown as import('react').KeyboardEvent
  act(() => {
    const p = result.current.pointerHandlers
    p.onKeyDown(key)
    p.onKeyDown({ ...key, repeat: true })
    p.onKeyUp({ ...key, key: 'Enter' })
  })
  expect(send.mock.calls).toEqual([[true]])
  act(() => { result.current.pointerHandlers.onBlur(); result.current.pointerHandlers.onKeyUp(key) })
  rerender({ enabled: false })
  act(() => result.current.pointerHandlers.onKeyDown(key))
  expect(send.mock.calls).toEqual([[true], [false]])
})
