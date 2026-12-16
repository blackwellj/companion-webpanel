import {renderToStaticMarkup} from 'react-dom/server'
import {describe, expect, it} from 'vitest'
import type {ModuleActionElement, NativeChannelStrip} from '@cwp/shared'
import {NativeStrip} from './NativeStrip'
const box={x:0,y:0,w:160,h:300,z:0}
const base:NativeChannelStrip={id:'test-strip',type:'nativeChannelStrip',text:'Commentator',...box,controls:{},meterMin:-60,meterMax:0}
const mute:ModuleActionElement={id:'test-mute',type:'moduleAction',text:'Mute',...box,action:{hostId:'framework',connectionId:'xair',definitionId:'mute',options:{}}}
describe('Mapped strip controls',()=>{
  it('omits the operator button row completely when unassigned',()=>{
    const markup=renderToStaticMarkup(<NativeStrip element={base} panelId="test" mode="view"/>)
    expect(markup).not.toContain('strip-operator-buttons')
    expect(markup).not.toMatch(/>\s*(Mute|Solo)\s*</)
  })
  it('shows a mapped mute with no empty solo button beside it',()=>{
    const markup=renderToStaticMarkup(<NativeStrip element={{...base,controls:{mute}}} panelId="test" mode="view"/>)
    expect(markup).toContain('aria-label="Mute"')
    expect(markup).not.toMatch(/>\s*Solo\s*</)
  })
})

it('names missing operator level and meter controls without pretending to be interactive', () => {
  const markup=renderToStaticMarkup(<NativeStrip element={base} panelId="test" mode="view"/>)
  expect(markup).toContain('Level not assigned')
  expect(markup).toContain('Meter not assigned')
  expect(markup).not.toContain('type="range"')
})
