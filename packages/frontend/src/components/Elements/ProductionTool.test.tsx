import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { ProductionTool as Tool } from '@cwp/shared'
import { ProductionTool } from './ProductionTool'

vi.mock('../../store/useAppStore', () => ({
  useAppStore: (select: (state: unknown) => unknown) => select({
    activePanelId: 'lobby',
    settings: { panels: [{ id: 'lobby', name: 'Lobby' }, { id: 'stage', name: 'Stage' }] },
    setActivePanelId: () => {},
  }),
}))
vi.mock('./MediaWidget', () => ({ MediaWidget: () => null }))
vi.mock('./ProductionHealth', () => ({ ProductionHealth: () => null }))
vi.mock('../../utils/liveVariables', () => ({ useLiveVariable: () => null }))

const nav: Tool = { id: 'n', type: 'productionTool', tool: 'navigation', text: 'Navigate', x: 0, y: 0, w: 300, h: 90, z: 0 }

describe('production navigation scope', () => {
  it('does not disclose all pages after the final selected destination is removed', () => {
    const { rerender } = render(<ProductionTool element={{ ...nav, navigationScope: 'selected', panelIds: ['lobby'] }} mode="view" />)
    expect(screen.getByRole('button', { name: 'Lobby' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Stage' })).not.toBeInTheDocument()
    rerender(<ProductionTool element={{ ...nav, navigationScope: 'selected', panelIds: [] }} mode="view" />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('No pages selected')
  })

  it('keeps legacy empty selection as All; explicit All also overrides remembered IDs', () => {
    const { rerender } = render(<ProductionTool element={{ ...nav, panelIds: [] }} mode="view" />)
    expect(screen.getAllByRole('button')).toHaveLength(2)
    rerender(<ProductionTool element={{ ...nav, navigationScope: 'all', panelIds: ['lobby'] }} mode="view" />)
    expect(screen.getAllByRole('button')).toHaveLength(2)
  })
})
