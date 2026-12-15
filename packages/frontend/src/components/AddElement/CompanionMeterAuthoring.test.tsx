import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MeterElement, Settings } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'
import { CompanionMeterProps } from '../PropertiesPanel/CompanionMeterProps'
import { AddElementMenu } from './AddElementMenu'

const meter: MeterElement = {
  id: 'meter', type: 'meter', x: 10, y: 20, w: 28, h: 160, z: 0,
  source: { ref: { hostId: 'mixer', page: 1, row: 0, col: 0 }, field: 'text', parser: 'db' },
}
function configure(elements: MeterElement[] = []) {
  const settings: Settings = {
    version: '1.8.0', activeHostId: 'mixer',
    hosts: [{ id: 'mixer', host: '127.0.0.1', name: 'Mixer', satellite: { wsPort: 16623 }, gridCols: 4, gridRows: 2 }],
    panels: [{ id: 'p', name: 'Test', defaultMode: 'edit', zoom: 1, grid: { enabled: true, size: 40, snap: true }, elements }],
  }
  useAppStore.setState({ settings, activePanelId: 'p', sessionStatus: { mixer: 'connected' }, selectedIds: new Set(), buttons: {} })
}

describe('author a Companion level meter', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ names: {} }) }))
    configure()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('adds exactly one read-only meter when selecting multiple cells with modifiers', async () => {
    const onClose = vi.fn()
    render(<AddElementMenu screenPos={{ x: 10, y: 10 }} canvasPos={{ x: 12, y: 34 }} panelId="p" onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: /Companion level meter/ }))
    expect(screen.getByRole('button', { name: 'Add meter' })).toBeDisabled()
    fireEvent.click(await screen.findByTitle('R0 / C0'))
    fireEvent.click(screen.getByTitle('R1 / C3'), { shiftKey: true })
    fireEvent.click(screen.getByRole('button', { name: 'Add meter' }))
    expect(useAppStore.getState().getActivePanel()!.elements).toEqual([
      expect.objectContaining({
        type: 'meter', x: 12, y: 34,
        source: { ref: { hostId: 'mixer', page: 1, row: 1, col: 3 }, field: 'text', parser: 'db' },
      }),
    ])
    expect(onClose).toHaveBeenCalledOnce()
    expect(vi.mocked(fetch).mock.calls.every(([url]) => /^\/api\/(preview-page|page-names)/.test(String(url)))).toBe(true)
  })

  it('rebinds from properties and refuses to bind a host that goes stale before confirmation', async () => {
    configure([meter])
    render(<CompanionMeterProps element={meter} panelId="p" />)
    fireEvent.click(screen.getByRole('button', { name: 'Change source' }))
    fireEvent.click(await screen.findByTitle('R1 / C2'))
    act(() => useAppStore.setState({ sessionStatus: { mixer: 'stale' } }))
    expect(useAppStore.getState().getActivePanel()!.elements[0]).toMatchObject({ source: { ref: meter.source.ref } })
    act(() => useAppStore.setState({ sessionStatus: { mixer: 'connected' } }))
    fireEvent.click(await screen.findByTitle('R1 / C2'))
    fireEvent.click(screen.getByRole('button', { name: 'Use as meter source' }))
    expect(useAppStore.getState().getActivePanel()!.elements[0]).toMatchObject({
      source: { ref: { ...meter.source.ref, row: 1, col: 2 } },
    })
  })
})
