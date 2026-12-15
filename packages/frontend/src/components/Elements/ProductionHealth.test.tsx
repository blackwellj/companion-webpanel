import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NativeChannelStrip, Panel, ProductionTool, Settings } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'
import { useSidekickLink } from '../../utils/linkStatus'
import { useLiveVariable } from '../../utils/liveVariables'
import { ProductionHealth, panelMeterSources } from './ProductionHealth'

vi.mock('../../utils/liveVariables', () => ({ useLiveVariable: vi.fn() }))

const box = { x: 0, y: 0, w: 100, h: 100, z: 0 }
const tool: ProductionTool = { ...box, id: 'health', type: 'productionTool', tool: 'health', text: 'Health' }
const input: NativeChannelStrip = {
  ...box, id: 'strip', type: 'nativeChannelStrip', text: 'Commentator', controls: {},
  meterMin: -60, meterMax: 0,
  meterLeft: { hostId: 'primary', label: 'Mixer', name: 'meter1' },
  meterRight: { hostId: 'secondary', label: 'Mixer', name: 'meter2' },
}
const panel: Panel = { id: 'p', name: 'Production', defaultMode: 'view', zoom: 1, grid: { enabled: true, size: 10, snap: true }, elements: [input] }
const settings: Settings = { version: '1.8.0', panels: [panel], activeHostId: 'primary',
  hosts: ['primary', 'secondary'].map(id => ({ id, name: id, host: 'localhost', satellite: { wsPort: 16623 } })),
}

describe('Sidekick health view', () => {
  beforeEach(() => {
    useAppStore.setState({ settings, activePanelId: 'p', sessionStatus: { primary: 'connected', secondary: 'stale' } })
    useSidekickLink.setState({ status: 'connected' })
    vi.mocked(useLiveVariable).mockReturnValue(null)
  })

  it('distinguishes the app link, Companion link, and missing equipment feedback', () => {
    render(<ProductionHealth element={tool} mode="view" />)
    expect(screen.getByText('Sidekick link connected')).toBeInTheDocument()
    expect(screen.getByText('Link connected')).toBeInTheDocument()
    expect(screen.getByText('Link lost or stale')).toBeInTheDocument()
    expect(screen.getByText('Commentator L: Unavailable')).toBeInTheDocument()
    expect(screen.getByText(/Equipment source not verified/)).toBeInTheDocument()
  })

  it('treats a zero reading as feedback, not proof of real equipment', () => {
    vi.mocked(useLiveVariable).mockReturnValue('0')
    render(<ProductionHealth element={{ ...tool, hostIds: ['primary'] }} mode="view" />)
    expect(screen.getByText('Commentator L: Value received')).toBeInTheDocument()
    expect(screen.queryByText('Commentator R: Value received')).not.toBeInTheDocument()
    expect(screen.getByText(/Equipment source not verified/)).toBeInTheDocument()
  })

  it('shows declared modes independently of Companion and meter feedback', () => {
    useAppStore.setState({ settings: {
      ...settings,
      hosts: [{ ...settings.hosts[0], declaredMode: 'rehearsal' }, { ...settings.hosts[1], declaredMode: 'production' }],
    } })
    render(<ProductionHealth element={tool} mode="view" />)
    expect(screen.getByText('Rehearsal (declared)')).toBeInTheDocument()
    expect(screen.getByText('Production (declared)')).toBeInTheDocument()
    expect(screen.getByText('Link lost or stale')).toBeInTheDocument()
    expect(screen.getByText(/Equipment source not verified/)).toBeInTheDocument()
  })

  it('distinguishes edit mode from missing feedback and scopes bindings to selected hosts', () => {
    expect(panelMeterSources(panel, new Set(['secondary'])).map(x => x.label)).toEqual(['Commentator R'])
    render(<ProductionHealth element={tool} mode="edit" />)
    expect(screen.getByText('2 configured · readings in view mode')).toBeInTheDocument()
    expect(screen.queryByText(/Commentator L:/)).not.toBeInTheDocument()
  })
})
