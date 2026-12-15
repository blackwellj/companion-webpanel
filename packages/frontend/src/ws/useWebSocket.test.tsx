import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useSidekickLink } from '../utils/linkStatus'
import { useAppStore } from '../store/useAppStore'
import { useWebSocket } from './useWebSocket'

class TestSocket {
  static OPEN = 1
  static CONNECTING = 0
  static sockets: TestSocket[] = []
  readyState = TestSocket.CONNECTING
  onopen?: () => void
  onclose?: () => void
  onmessage?: (event: { data: string }) => void
  constructor() { TestSocket.sockets.push(this) }
  open() {
    this.readyState = TestSocket.OPEN
    this.onopen?.()
  }
  close() {
    this.readyState = 3
    this.onclose?.()
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('WebSocket', TestSocket)
  TestSocket.sockets = []
  useAppStore.setState({ settings: null, sessionStatus: {} })
  useSidekickLink.setState({ status: 'connecting' })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('reports socket transitions without marking Companion connected on app reconnect', () => {
  const view = renderHook(() => useWebSocket())
  const first = TestSocket.sockets[0]
  expect(useSidekickLink.getState().status).toBe('connecting')
  act(() => {
    first.open()
    first.onmessage?.({ data: '{"t":"sessionStatus","hostId":"host","status":"connected"}' })
  })
  expect(useSidekickLink.getState().status).toBe('connected')
  expect(useAppStore.getState().sessionStatus.host).toBe('connected')
  act(() => first.close())
  expect(useSidekickLink.getState().status).toBe('disconnected')
  expect(useAppStore.getState().sessionStatus.host).toBe('stale')
  act(() => vi.advanceTimersByTime(2000))
  expect(TestSocket.sockets).toHaveLength(2)
  expect(useSidekickLink.getState().status).toBe('connecting')
  act(() => TestSocket.sockets[1].open())
  expect(useSidekickLink.getState().status).toBe('connected')
  expect(useAppStore.getState().sessionStatus.host).toBe('stale')
  view.unmount()
  act(() => vi.advanceTimersByTime(5000))
  expect(TestSocket.sockets).toHaveLength(2)
  expect(useSidekickLink.getState().status).toBe('disconnected')
})
