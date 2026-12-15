import { useState } from 'react'
import type { ModuleInputElement } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'
import { ModuleItemPicker } from '../AddElement/ModuleItemPicker'
import { ColorPicker } from './ColorPicker'

export function ModuleInputProps({element,panelId}:{element:ModuleInputElement;panelId:string}) {
  const [picker,setPicker]=useState<'action'|'variable'|null>(null)
  const settings=useAppStore(s=>s.settings), setSettings=useAppStore(s=>s.setSettings)
  const update=(patch:Partial<ModuleInputElement>)=>{
    if(settings) setSettings({...settings,panels:settings.panels.map(p=>p.id!==panelId?p:{...p,elements:p.elements.map(e=>e.id===element.id&&e.type==='moduleInput'?{...e,...patch}:e)})})
  }
  const keys=Object.keys(element.action.options).filter(k=>typeof element.action.options[k]===(element.inputKind==='fader'?'number':'string'))
  return <div style={{display:'grid',gap:8,overflowWrap:'anywhere'}}>
    <strong>{element.inputKind==='fader'?'Native fader':'Text input'}</strong>
    <label>Label<input value={element.text} onChange={e=>update({text:e.target.value})}/></label>
    <small>{element.action.connectionId}: {element.action.definitionId}</small>
    <button onClick={()=>setPicker('action')}>Change module action</button>
    <label>Value parameter<select value={element.parameter} onChange={e=>update({parameter:e.target.value})}><option value="">Select parameter</option>{keys.map(k=><option key={k}>{k}</option>)}</select></label>
    {element.inputKind==='fader'&&<>
      {(['min','max','step'] as const).map(k=><label key={k}>{k}<input type="number" value={element[k]} onChange={e=>{if(e.target.value!==''&&Number.isFinite(Number(e.target.value)))update({[k]:Number(e.target.value)})}}/></label>)}
      <label>Orientation<select value={element.orientation??'vertical'} onChange={e=>update({orientation:e.target.value as 'vertical'|'horizontal'})}><option>vertical</option><option>horizontal</option></select></label>
    </>}
    <ColorPicker label="Accent colour" value={element.color??'#4a9eff'} onChange={color=>update({color})}/>
    <strong>Readback variable</strong>
    {element.readback&&<><small>{element.readback.label}:{element.readback.name}</small><button onClick={()=>update({readback:undefined})}>Remove readback</button></>}
    <button onClick={()=>setPicker('variable')}>Select readback variable</button>
    {picker&&<ModuleItemPicker actionOnly={picker==='action'} variableOnly={picker==='variable'} onClose={()=>setPicker(null)} onConfirm={readback=>{update({readback});setPicker(null)}} onAction={action=>{const parameter=Object.keys(action.options).find(k=>typeof action.options[k]===(element.inputKind==='fader'?'number':'string'))??'';update({action,parameter});setPicker(null)}}/>}
    <small>Choose an expression-capable action parameter. Save before use. Faders transmit continuously (up to 20 updates per second); text sends on Enter or Send.</small>
  </div>
}
