import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Settings } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'
import { HostManagerModal } from './HostManagerModal'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
afterEach(() => vi.unstubAllGlobals())

it('keeps the declared mode when editing a host and allows clearing it', () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
  const settings: Settings = {
    version: '1.8.0', activeHostId: 'primary', panels: [],
    hosts: [{ id: 'primary', name: 'Companion', host: 'localhost', satellite: { wsPort: 16623 }, declaredMode: 'production' }],
  }
  useAppStore.setState({ settings, discoveredHosts: [] })
  const saveSettings = vi.fn()
  render(<HostManagerModal onClose={vi.fn()} saveSettings={saveSettings} />)
  fireEvent.click(screen.getByRole('button', { name: 'hostManager.edit' }))
  const mode = screen.getByRole('combobox', { name: 'Declared host mode' })
  expect(mode).toHaveValue('production')
  fireEvent.change(mode, { target: { value: 'rehearsal' } })
  fireEvent.click(screen.getByRole('button', { name: 'hostManager.save' }))
  expect(saveSettings.mock.calls[0][0].hosts[0].declaredMode).toBe('rehearsal')
  fireEvent.click(screen.getByRole('button', { name: 'hostManager.edit' }))
  fireEvent.change(screen.getByRole('combobox', { name: 'Declared host mode' }), { target: { value: '' } })
  fireEvent.click(screen.getByRole('button', { name: 'hostManager.save' }))
  expect(saveSettings.mock.calls[1][0].hosts[0].declaredMode).toBeUndefined()
})
