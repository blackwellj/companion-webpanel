import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Settings } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'
import { WidgetContextMenu } from './WidgetContextMenu'

function renderMenu() {
  const close = vi.fn()
  render(<WidgetContextMenu panelId="p" position={{x: 10, y: 10}} onClose={close} />)
  return close
}
const item = (name: string) => screen.getByRole('menuitem', {name})
const widgets = () => useAppStore.getState().settings!.panels[0].elements

describe('widget context actions', () => {
  beforeEach(() => {
    const settings: Settings = {
      version: '1.8.0', activeHostId: '', hosts: [],
      panels: [{id:'p', name:'Test', zoom:1, defaultMode:'view', grid:{enabled:false,snap:false,size:20},
        elements:['a','b','c'].map(id=>({id,type:'label',text:id,x:0,y:0,w:60,h:40,z:0,locked:id==='c'}))}],
    }
    useAppStore.getState().setSettings(settings)
    useAppStore.setState({mode:'edit', locked:false,accessRole:'editor',activePanelId:'p',selectedIds:new Set(['a','b'])})
  })

  it('deletes only the intended selection', () => {
    const close=renderMenu()
    fireEvent.click(item('Delete'))
    expect(widgets().map(({id})=>id)).toEqual(['c'])
    expect(close).toHaveBeenCalledOnce()
  })

  it('respects locked widgets and makes unlock available', () => {
    useAppStore.getState().selectElements(['a','c'])
    renderMenu()
    expect(item('Delete')).toBeDisabled()
    expect(item('Background')).toBeDisabled()
    fireEvent.click(item('Unlock'))
    expect(widgets().find(({id})=>id==='c')?.locked).toBe(false)
  })

  it('moves a selection to a layer and can be driven by the keyboard', () => {
    const close=renderMenu()
    fireEvent.keyDown(screen.getByRole('menu'), {key:'End'})
    expect(item('Overlay')).toHaveFocus()
    fireEvent.click(item('Overlay'))
    expect(widgets().slice(0,2).map(e=>e.layer)).toEqual([3,3])
    expect(close).toHaveBeenCalledOnce()
  })
})
