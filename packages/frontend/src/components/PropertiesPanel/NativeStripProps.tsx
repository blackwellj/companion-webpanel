import {ChannelGenerator} from './ChannelGenerator'
import {useState} from 'react'
import type {NativeChannelStrip,StripSlot,ModuleInputElement,ModuleActionElement,ModuleVariableBinding,ModuleActionBinding} from '@cwp/shared'
import {useAppStore} from '../../store/useAppStore'
import {STRIP_SLOTS,STRIP_LABELS,stripSlotIsButton} from '@cwp/shared'
import {stripDefaults} from '../../utils/stripDefaults'
import {ModuleItemPicker} from '../AddElement/ModuleItemPicker'
type VariableSlot='nameVariable'|'meterLeft'|'meterRight'
type Target={slot:StripSlot;kind:'action'|'feedback'|'readback'}|{slot:VariableSlot;kind:'variable'}
const slots:StripSlot[]=[...STRIP_SLOTS]
export function NativeStripProps({element,panelId}:{element:NativeChannelStrip;panelId:string}){
 const [target,setTarget]=useState<Target|null>(null)
 const settings=useAppStore(s=>s.settings),setSettings=useAppStore(s=>s.setSettings)
 const update=(patch:Partial<NativeChannelStrip>)=>{if(settings)setSettings({...settings,panels:settings.panels.map(p=>p.id!==panelId?p:{...p,elements:p.elements.map(e=>e.id===element.id&&e.type==='nativeChannelStrip'?{...e,...patch}:e)})})}
 const setChild=(slot:StripSlot,child:ModuleInputElement|ModuleActionElement|undefined)=>update({controls:{...element.controls,[slot]:child}})
 const pickAction=(action:ModuleActionBinding)=>{
  if(!target||target.kind!=='action')return
  const slot=target.slot,base={id:slot,x:0,y:0,w:100,h:100,z:0,text:STRIP_LABELS[slot],action}
  if(stripSlotIsButton(slot))setChild(slot,{...base,type:'moduleAction',activeColor:slot==='mute'?'#b51c29':'#c58b20'})
  else {const inputKind=slot==='nameInput'?'text':'fader';const parameter=Object.keys(action.options).find(k=>typeof action.options[k]===(inputKind==='text'?'string':'number'))??'';setChild(slot,{...base,type:'moduleInput',inputKind,parameter,...stripDefaults(slot)})}
  setTarget(null)
 }
 const pickVariable=(v:ModuleVariableBinding)=>{
  if(target?.kind==='variable')update({[target.slot]:v})
  if(target?.kind==='readback'){const c=element.controls[target.slot];if(c?.type==='moduleInput')setChild(target.slot,{...c,readback:v})}
  setTarget(null)
 }
 return <div style={{display:'grid',gap:8,overflowWrap:'anywhere'}}>
 <strong>Native channel strip</strong><ChannelGenerator element={element} panelId={panelId}/><label>Strip role<select value={element.stripRole??'channel'} onChange={e=>update({stripRole:e.target.value as NativeChannelStrip['stripRole']})}><option value="channel">Channel</option><option value="group">Group</option><option value="master">Master</option></select></label>{(['showDynamics','showAux'] as const).map(k=><label key={k}><input type="checkbox" checked={element[k]!==false} onChange={e=>update({[k]:e.target.checked})}/>{k==='showDynamics'?'Show dynamics':'Show aux sends'}</label>)}<label><input type="checkbox" checked={element.showEq!==false} onChange={e=>update({showEq:e.target.checked})}/>Show EQ section</label><label><input type="checkbox" checked={element.showEqGraph===true} onChange={e=>update({showEqGraph:e.target.checked})}/>Show interactive EQ graph</label><label>Channel name<input value={element.text} onChange={e=>update({text:e.target.value})}/></label>
 {(['nameVariable','meterLeft','meterRight'] as const).map(slot=><div key={slot}><small>{slot}: {element[slot]?element[slot]!.label+':'+element[slot]!.name:'not bound'}</small><button onClick={()=>setTarget({slot,kind:'variable'})}>Select</button>{element[slot]&&<button onClick={()=>update({[slot]:undefined})}>Clear</button>}</div>)}
 {(['meterMin','meterMax'] as const).map(k=><label key={k}>{k}<input type="number" value={element[k]} onChange={e=>{if(e.target.value!=='')update({[k]:Number(e.target.value)})}}/></label>)}
 {slots.map(slot=>{const c=element.controls[slot];return <section key={slot} style={{borderTop:'1px solid #46566b',paddingTop:6,display:'grid',gap:4}}>
 <strong>{STRIP_LABELS[slot]}</strong><small>{c?c.action.connectionId+': '+c.action.definitionId:'Not configured'}</small>
 <button onClick={()=>setTarget({slot,kind:'action'})}>{c?'Change action':'Select action'}</button>
 {c?.type==='moduleInput'&&<>
 <label>Value parameter<select value={c.parameter} onChange={e=>setChild(slot,{...c,parameter:e.target.value})}><option value="">Select</option>{Object.keys(c.action.options).filter(k=>typeof c.action.options[k]===(c.inputKind==='text'?'string':'number')).map(k=><option key={k}>{k}</option>)}</select></label>
 {c.inputKind==='fader'&&(['min','max','step'] as const).map(k=><label key={k}>{k}<input type="number" value={c[k]} onChange={e=>{if(e.target.value!=='')setChild(slot,{...c,[k]:Number(e.target.value)})}}/></label>)}
 {c.inputKind==='fader'&&<><label>Unit<input value={c.unit??''} onChange={e=>setChild(slot,{...c,unit:e.target.value})}/></label><label>Scale<select value={c.scale??'linear'} onChange={e=>setChild(slot,{...c,scale:e.target.value as 'linear'|'log'})}><option value="linear">Linear</option><option value="log">Logarithmic</option></select></label></>}
 <button onClick={()=>setTarget({slot,kind:'readback'})}>{c.readback?'Change readback':'Bind readback'}</button>{c.readback&&<button onClick={()=>setChild(slot,{...c,readback:undefined})}>Clear readback</button>}
 </>}
 {c?.type==='moduleAction'&&<><button onClick={()=>setTarget({slot,kind:'feedback'})}>{c.feedback?'Change feedback':'Bind feedback'}</button>{c.feedback&&<button onClick={()=>setChild(slot,{...c,feedback:undefined})}>Clear feedback</button>}<label>Active colour<input type="color" value={c.activeColor??'#b51c29'} onChange={e=>setChild(slot,{...c,activeColor:e.target.value})}/></label></>}
 {c&&<button onClick={()=>setChild(slot,undefined)}>Remove control</button>}
 </section>})}
 {target&&<ModuleItemPicker actionOnly={target.kind==='action'} variableOnly={target.kind==='variable'||target.kind==='readback'} onClose={()=>setTarget(null)} onConfirm={pickVariable} onAction={pickAction} onFeedback={target.kind==='feedback'?feedback=>{const c=element.controls[target.slot];if(c?.type==='moduleAction')setChild(target.slot,{...c,feedback});setTarget(null)}:undefined}/>}
 <small>EQ ranges are defaults only; match them to your mixer's actual action units. Resize the strip to fit all enabled controls.</small>
 <small>Duplicate the strip and configure each channel's bindings. Save before operating.</small>
 </div>
}
