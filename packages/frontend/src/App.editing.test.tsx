import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { Settings } from '@cwp/shared'
import { App } from './App'
import { useAppStore } from './store/useAppStore'

const { saveSettings } = vi.hoisted(() => ({ saveSettings: vi.fn().mockResolvedValue(true) }))
vi.mock('./api/useSettings', () => ({ useSettings: () => ({ saveSettings }) }))
vi.mock('./ws/useWebSocket', () => ({ useWebSocket: () => ({ sendPress: vi.fn(), sendRotate: vi.fn(), sendVPress: vi.fn() }) }))
vi.mock('./components/Canvas/Canvas', () => ({ Canvas: () => <textarea aria-label="Widget label" /> }))

const settings: Settings = {
  version: '1.8.0', activeHostId: '', hosts: [],
  panels: [{ id: 'panel', name: 'Edit test', zoom: 1, defaultMode: 'view',
    grid: { enabled: false, size: 40, snap: false },
    elements: [{ id:'label', type:'label', x:10, y:10, w:50, h:50, z:0, text:'Old', style:{} }] }],
}

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/')
  saveSettings.mockClear()
  const s = useAppStore.getState()
  const fresh = structuredClone(settings)
  s.setSettings(fresh)
  s.markSaved(fresh)
  useAppStore.setState({ mode:'edit', kiosk:false, locked:false, accessRole:'editor' })
})

afterEach(() => cleanup())

it('saves with Ctrl+S and Cmd+S even when a widget field has focus', () => {
  render(<App />)
  const field = screen.getByRole('textbox', { name:'Widget label' })
  field.focus()
  fireEvent.keyDown(field, { key:'s', ctrlKey:true })
  fireEvent.keyDown(field, { key:'s', metaKey:true })
  expect(saveSettings).toHaveBeenCalledTimes(2)
})

it('leaves focused text undo native, but handles panel undo, redo, and toolbar controls', () => {
  const s = useAppStore.getState()
  const x = () => useAppStore.getState().getActivePanel()?.elements[0].x
  s.updateElement('panel', 'label', { x:20 })
  render(<App />)
  const field = screen.getByRole('textbox', { name:'Widget label' })
  fireEvent.keyDown(field, { key:'z', ctrlKey:true })
  expect(x()).toBe(20)
  fireEvent.keyDown(document.body, { key:'z', ctrlKey:true })
  expect(x()).toBe(10)
  fireEvent.keyDown(document.body, { key:'Z', metaKey:true, shiftKey:true })
  expect(x()).toBe(20)
  fireEvent.click(screen.getByRole('button', { name:'Undo' }))
  expect(x()).toBe(10)
  fireEvent.click(screen.getByRole('button', { name:'Redo' }))
  expect(x()).toBe(20)
})


it('requires explicit panel selection when a saved link no longer resolves', () => {
  window.history.replaceState(null, '', '/?panelId=removed')
  useAppStore.setState({ activePanelId: null, kiosk: true })
  render(<App />)
  expect(screen.getByRole('heading', { name: 'This panel link is no longer available' })).toBeVisible()
  expect(screen.queryByRole('textbox', { name: 'Widget label' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Edit test' }))
  expect(screen.getByRole('textbox', { name: 'Widget label' })).toBeVisible()
  expect(new URL(window.location.href).searchParams.get('panelId')).toBe('panel')
})
