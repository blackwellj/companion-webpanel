import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Settings } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'
import { HostManagerModal } from './HostManagerModal'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
afterEach(() => vi.unstubAllGlobals())

it('keeps the declared mode when editing a host and allows clearing it', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
  const settings: Settings = {
    version: '1.8.0', activeHostId: 'primary', panels: [],
    hosts: [{ id: 'primary', name: 'Companion', host: 'localhost', satellite: { wsPort: 16623 }, declaredMode: 'production' }],
  }
  useAppStore.setState({ settings, discoveredHosts: [] })
  const saveSettings = vi.fn().mockResolvedValue(true)
  render(<HostManagerModal onClose={vi.fn()} saveSettings={saveSettings} />)
  fireEvent.click(screen.getByRole('button', { name: 'hostManager.edit' }))
  const mode = screen.getByRole('combobox', { name: 'Declared host mode' })
  expect(mode).toHaveValue('production')
  fireEvent.change(mode, { target: { value: 'rehearsal' } })
  fireEvent.click(screen.getByRole('button', { name: 'hostManager.save' }))
  expect(saveSettings.mock.calls[0][0].hosts[0].declaredMode).toBe('rehearsal')
  await waitFor(() => expect(screen.queryByRole('button', { name: 'hostManager.save' })).toBeNull())
  fireEvent.click(screen.getByRole('button', { name: 'hostManager.edit' }))
  fireEvent.change(screen.getByRole('combobox', { name: 'Declared host mode' }), { target: { value: '' } })
  fireEvent.click(screen.getByRole('button', { name: 'hostManager.save' }))
  expect(saveSettings.mock.calls[1][0].hosts[0].declaredMode).toBeUndefined()
  await waitFor(() => expect(screen.queryByRole('button', { name: 'hostManager.save' })).toBeNull())
})

it('keeps the host edit open when a save is rejected and allows retry', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
  useAppStore.setState({ settings: { version:'1.8.0', activeHostId:'primary', panels:[],
    hosts:[{ id:'primary', name:'Companion', host:'localhost', satellite:{ wsPort:16623 } }] } })
  const saveSettings = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true)
  render(<HostManagerModal onClose={vi.fn()} saveSettings={saveSettings} />)
  fireEvent.click(screen.getByRole('button', { name: 'hostManager.edit' }))
  fireEvent.change(screen.getByRole('combobox', { name: 'Declared host mode' }), { target: { value:'rehearsal' } })
  fireEvent.click(screen.getByRole('button', { name: 'hostManager.save' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('hostManager.retrySave')
  expect(screen.getByRole('combobox', { name: 'Declared host mode' })).toHaveValue('rehearsal')
  fireEvent.click(screen.getByRole('button', { name: 'hostManager.save' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'hostManager.save' })).toBeNull())
  expect(saveSettings).toHaveBeenCalledTimes(2)
})

it('warns about a host used only by a meter and removes linked widgets only when asked', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
  const base = { x:0,y:0,w:80,h:80,z:0 }
  const settings: Settings = { version:'1.8.0', activeHostId:'primary',
    hosts:[{ id:'primary', name:'Companion', host:'localhost', satellite:{ wsPort:16623 } }],
    panels:[{ id:'p', name:'P', zoom:1, defaultMode:'view', grid:{ enabled:false,snap:false,size:20 },
      elements:[{ ...base,id:'meter',type:'meter',source:{ field:'text',parser:'db',ref:{ hostId:'primary',page:1,row:0,col:0 } } },
        { ...base,id:'label',type:'label',text:'Local' }] }] }
  useAppStore.setState({ settings, discoveredHosts:[] })
  const saveSettings = vi.fn().mockResolvedValue(true)
  render(<HostManagerModal onClose={vi.fn()} saveSettings={saveSettings} />)
  fireEvent.click(screen.getByRole('button', { name: 'hostManager.delete' }))
  expect(screen.getByText('hostManager.deleteWarning')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('checkbox', {name:'hostManager.deleteLinkedButtons'}))
  fireEvent.click(screen.getByRole('button', { name: 'hostManager.deleteHost' }))
  await waitFor(() => expect(screen.queryByText('hostManager.deleteWarning')).toBeNull())
  expect(saveSettings.mock.calls[0][0].panels[0].elements.map((el: {id:string}) => el.id)).toEqual(['label'])
  expect(saveSettings.mock.calls[0][0].activeHostId).toBe('')
})
