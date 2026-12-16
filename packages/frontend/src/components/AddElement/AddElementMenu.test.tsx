import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Settings } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'
import { AddElementMenu } from './AddElementMenu'

function setup(withHost = true) {
  const settings: Settings = {
    version: '1.8.0', activeHostId: 'bench',
    hosts: withHost ? [{ id: 'bench', host: '127.0.0.1', name: 'Bench', satellite: { wsPort: 16623 } }] : [],
    panels: [{ id: 'p', name: 'Test', defaultMode: 'edit', zoom: 1, grid: { enabled: true, size: 40, snap: true }, elements: [] }],
  }
  useAppStore.setState({ settings, activePanelId: 'p', mode: 'edit', selectedIds: new Set() })
  return render(<AddElementMenu screenPos={{ x: 20, y: 20 }} canvasPos={{ x: 40, y: 28 }} panelId="p" onClose={vi.fn()} />)
}
const catalog = {
  connections: [],
  variables: {
    custom: [{ id: 'score', label: 'Score' }],
    mixer: [{ id: 'level', label: 'Read-only mixer level' }],
  },
  actions: { internal: [{ id: 'custom_variable_set_value', options: ['name', 'value', 'create'].map(id => ({ id })) }] },
  feedbacks: {},
}
beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => catalog })))
afterEach(() => vi.unstubAllGlobals())

it('puts common display and control tools ahead of advanced widgets', () => {
  setup()
  const add = within(screen.getByRole('dialog', { name: 'Add widget' }))
  expect(add.getByRole('button', { name: /Web widget/ })).toBeVisible()
  expect(add.getByRole('button', { name: 'Display something' })).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(add.getByRole('button', { name: 'Control something' }))
  expect(add.getByRole('button', { name: /Companion\s?Button/i })).toBeVisible()
  expect(add.getByRole('button', { name: 'Device action' })).toBeVisible()
  expect(add.getByText('Advanced widgets')).toBeVisible()
  expect(add.getByText('Text input')).not.toBeVisible()
})

it('binds an existing custom variable for writing and separate live readback', async () => {
  setup()
  fireEvent.click(screen.getByRole('button', { name: 'Edit a value' }))
  const picker = within(screen.getByRole('dialog', { name: 'Choose custom variable' }))
  const variable = await picker.findByRole('button', { name: /Score/ })
  expect(picker.queryByRole('button', { name: /Read-only mixer level/ })).toBeNull()
  expect(picker.getByRole('button', { name: 'Add variable editor' })).toBeDisabled()
  fireEvent.click(variable)
  fireEvent.click(picker.getByRole('button', { name: 'Add variable editor' }))
  const binding = { hostId: 'bench', name: 'score', label: 'custom' }
  expect(useAppStore.getState().getActivePanel()?.elements).toMatchObject([
    {
      type: 'moduleInput', inputKind: 'text', text: 'Score', parameter: 'value',
      action: { hostId: 'bench', connectionId: 'internal', definitionId: 'custom_variable_set_value', options: { name: 'score', create: false, value: '' } },
      readback: binding, requireReadback: true,
    },
    { type: 'label', text: 'Observed:' },
    { type: 'label', variable: binding },
  ])
})

it('does not offer a writer if Companion lacks the compatible action', async () => {
  vi.mocked(fetch).mockResolvedValue({ ok: true, json: async () => ({ ...catalog, actions: {} }) } as Response)
  setup()
  fireEvent.click(screen.getByRole('button', { name: 'Edit a value' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(/does not expose the compatible/)
  expect(screen.queryByRole('button', { name: 'Add variable editor' })).toBeNull()
})

it('explains the host prerequisite rather than staying in a loading state', () => {
  setup(false)
  fireEvent.click(screen.getByRole('button', { name: 'Edit a value' }))
  expect(screen.getByRole('status')).toHaveTextContent(/No Companion host configured/)
  expect(fetch).not.toHaveBeenCalled()
})
