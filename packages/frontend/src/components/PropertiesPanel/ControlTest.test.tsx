import type { AnyElement, Settings } from '@cwp/shared'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useAppStore } from '../../store/useAppStore'
import { ControlTestButton } from './ControlTest'

vi.mock('../../api/useSettings', () => ({ getSettingsRevision: () => '"test-revision"' }))
const cue: AnyElement = { id:'cue', type:'companionButton', ref:{hostId:'c1',page:1,row:0,col:0}, render:{showBgColor:true,showText:true,textAlign:'center',borderRadius:4}, x:0,y:0,z:0,w:100,h:25 }
const moduleAction: AnyElement = { id:'action', type:'moduleAction', text:'Test cue', x:0,y:0,z:0,w:100,h:25,
  action:{hostId:'c1',connectionId:'internal',definitionId:'demo',options:{}},
  feedback:{hostId:'c1',connectionId:'internal',definitionId:'is_demo',options:{}} }
const settings: Settings = { version:'1.8.0', activeHostId:'c1',
  hosts:[{id:'c1',name:'Rehearsal Companion',host:'127.0.0.1',satellite:{wsPort:1111}}],
  panels:[{id:'panel',name:'Panel',zoom:1,defaultMode:'edit',grid:{enabled:false,size:20,snap:false},elements:[cue,moduleAction]}] }
beforeEach(()=>useAppStore.setState({settings,savedSettings:settings,activePanelId:'panel',mode:'edit',locked:false,
  accessRole:'editor',selectedIds:new Set(['cue']),sessionStatus:{c1:'connected'}}))
afterEach(()=>vi.unstubAllGlobals())

it('does not dispatch on open or while reading and sends only after explicit confirmation', async()=>{
  const request=vi.fn().mockResolvedValue({ok:true,json:async()=>({status:'sent'})})
  vi.stubGlobal('fetch',request)
  render(<ControlTestButton element={cue} panelId="panel"/>)
  fireEvent.click(screen.getByRole('button',{name:'Test this control'}))
  expect(screen.getByRole('dialog',{name:'Test this control'})).toBeVisible()
  expect(request).not.toHaveBeenCalled()
  expect(screen.getByRole('button',{name:'Send test command'})).toBeDisabled()
  fireEvent.click(screen.getByRole('button',{name:'Read feedback only'}))
  expect(await screen.findByText(/Read only. No command sent/)).toBeVisible()
  expect(request).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('checkbox',{name:/ready to send/}))
  fireEvent.click(screen.getByRole('button',{name:'Send test command'}))
  await waitFor(()=>expect(request).toHaveBeenCalledTimes(1))
  const [url, options]=request.mock.calls[0]
  expect(url).toBe('/api/control-test')
  expect(options.headers['If-Match']).toBe('"test-revision"')
  expect(JSON.parse(options.body)).toEqual({panelId:'panel',elementId:'cue'})
  expect(await screen.findByText(/no cue acknowledgement is available/)).toBeVisible()
})

it('blocks an unavailable cue and hides the tester outside Edit access', ()=>{
  useAppStore.setState({sessionStatus:{c1:'stale'}})
  const { rerender }=render(<ControlTestButton element={cue} panelId="panel"/>)
  fireEvent.click(screen.getByRole('button',{name:'Test this control'}))
  expect(screen.getByText('The selected Companion binding is unavailable.')).toBeVisible()
  expect(screen.getByRole('button',{name:'Send test command'})).toBeDisabled()
  fireEvent.click(screen.getByRole('button',{name:'Close'}))
  useAppStore.setState({mode:'view'})
  rerender(<ControlTestButton element={cue} panelId="panel"/>)
  expect(screen.queryByRole('button',{name:'Test this control'})).toBeNull()
})

it('separates an acknowledged action from unchanged readback', async()=>{
  useAppStore.setState({selectedIds:new Set(['action'])})
  const request=vi.fn().mockImplementation(async (url:string)=>({
    ok:true,json:async()=>url==='/api/control-test' ? {status:'accepted'} : {value:true}
  }))
  vi.stubGlobal('fetch',request)
  render(<ControlTestButton element={moduleAction} panelId="panel"/>)
  fireEvent.click(screen.getByRole('button',{name:'Test this control'}))
  fireEvent.click(screen.getByRole('checkbox',{name:/ready to send/}))
  fireEvent.click(screen.getByRole('button',{name:'Send test command'}))
  expect(await screen.findByText(/does not confirm equipment state/)).toBeVisible()
  expect(await screen.findByText(/unchanged; outcome not confirmed/,undefined,{timeout:2500})).toBeVisible()
  expect(request.mock.calls.filter(([url])=>url==='/api/control-test')).toHaveLength(1)
})
