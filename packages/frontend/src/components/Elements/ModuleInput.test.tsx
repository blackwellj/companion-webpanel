import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { ModuleInputElement } from '@cwp/shared'
import { ModuleInput } from './ModuleInput'

const simulator=vi.hoisted(()=>({report:undefined as ((value:string|null)=>void)|undefined}))
vi.mock('../../utils/liveVariables',()=>({subscribeVariable:(_binding: unknown,_interval: unknown,onValue:(value:string|null)=>void)=>{
  simulator.report=onValue;onValue('10');return ()=>{simulator.report=undefined}
}}))
afterEach(()=>vi.unstubAllGlobals())

const field:ModuleInputElement={
  id:'score',type:'moduleInput',inputKind:'text',text:'Score',x:0,y:0,w:210,h:120,z:0,min:0,max:100,step:1,parameter:'value',
  action:{hostId:'qa',connectionId:'internal',definitionId:'custom_variable_set_value',options:{name:'score',create:true,value:''}},
  readback:{hostId:'qa',label:'custom',name:'score'},
}

it('keeps a text draft when focus leaves and shows accepted and readback separately',async()=>{
  const send=vi.fn().mockResolvedValue({ok:true,json:async()=>({accepted:true})})
  vi.stubGlobal('fetch',send)
  render(<ModuleInput element={field} mode="view" panelId="panel"/>)
  const entry=screen.getByRole('textbox',{name:'Score'})
  expect(entry).toHaveValue('10')
  fireEvent.focus(entry)
  fireEvent.change(entry,{target:{value:'17'}})
  fireEvent.blur(entry)
  act(()=>simulator.report?.('11'))
  expect(entry).toHaveValue('17')
  expect(screen.getByText('Readback: 11')).toBeVisible()
  fireEvent.click(screen.getByRole('button',{name:'Send'}))
  await waitFor(()=>expect(screen.getByText('Sent to Companion')).toBeVisible())
  expect(JSON.parse(send.mock.calls[0][1].body).value).toBe('17')
  expect(screen.getByText('Readback: 11')).toBeVisible()
  act(()=>simulator.report?.('17'))
  expect(screen.getByText('Readback: 17')).toBeVisible()
  act(()=>simulator.report?.(null))
  expect(screen.getByText('Readback unavailable')).toBeVisible()
})
