import {useEffect,useState} from 'react'
import {defaultLayerFor,stripControl,STRIP_LABELS,type NativeChannelStrip,type ModuleVariableBinding,type StripSlot} from '@cwp/shared'
import {ModuleInput} from './ModuleInput'
import {ModuleActionButton} from './ModuleActionButton'
function useVariable(binding:ModuleVariableBinding|undefined,enabled:boolean,interval:number){
 const [value,setValue]=useState<string|null>(null)
 const key=JSON.stringify(binding??null)
 useEffect(()=>{
  setValue(null);if(!binding||!enabled)return
  const controller=new AbortController();let timer:ReturnType<typeof setTimeout>
  const poll=async()=>{try{const r=await fetch('/api/module-value?'+new URLSearchParams({hostId:binding.hostId,label:binding.label,name:binding.name}),{signal:controller.signal});if(!r.ok)throw Error();const data=await r.json();if(!controller.signal.aborted)setValue(String(data.value))}catch{if(!controller.signal.aborted)setValue(null)}if(!controller.signal.aborted)timer=setTimeout(poll,interval)}
  void poll();return()=>{controller.abort();clearTimeout(timer)}
 },[key,enabled,interval]);return value
}
export function meterFraction(raw:string|null,min:number,max:number):number|null{
 if(raw===null||raw.trim()===''||max<=min)return null
 const value=Number(raw);return Number.isFinite(value)?Math.max(0,Math.min(1,(value-min)/(max-min))):null
}
export function NativeStrip({element,panelId,mode}:{element:NativeChannelStrip;panelId:string;mode:'view'|'edit'}){
 const live=mode==='view',name=useVariable(element.nameVariable,live,500),left=useVariable(element.meterLeft,live,100),right=useVariable(element.meterRight,live,100)
 const child=(slot:StripSlot)=>{
  const c=stripControl(element,slot)
  if(!c)return <div style={{border:'1px dashed #536070',borderRadius:4,fontSize:10,display:'grid',placeItems:'center',height:'100%',color:'#a0a9b4'}}> {STRIP_LABELS[slot]} </div>
  return c.type==='moduleInput'?<ModuleInput key={slot} element={slot==='fader'||slot==='nameInput'?c:{...c,presentation:'knob'}} parentId={element.id} slot={slot} panelId={panelId} mode={mode}/>:<ModuleActionButton key={slot} element={c} parentId={element.id} slot={slot} panelId={panelId} mode={mode}/>
 }
 const optional=(slot:StripSlot)=>element.controls[slot]?<div key={slot} style={{minWidth:0,height:74}}>{child(slot)}</div>:null
 const row=(keys:StripSlot[])=>keys.some(k=>element.controls[k])?<div style={{display:'grid',gridTemplateColumns:'repeat('+Math.max(1,keys.filter(k=>element.controls[k]).length)+',minmax(0,1fr))',gap:3}}>{keys.map(optional)}</div>:null
 const eqRows:StripSlot[][]=[['eqHighGain','eqHighFrequency'],['eqHighMidGain','eqHighMidFrequency','eqHighMidQ'],['eqLowMidGain','eqLowMidFrequency','eqLowMidQ'],['eqLowGain','eqLowFrequency']]
 const hasEq=eqRows.some(keys=>keys.some(k=>element.controls[k]))||!!element.controls.eqEnable
 const section=(title:string,toggle:StripSlot,rows:StripSlot[][])=>element.controls[toggle]||rows.some(keys=>keys.some(k=>element.controls[k]))?<div style={{display:'grid',gap:3,flexShrink:0}}><div style={{textAlign:'center',fontSize:10,color:'#aab8c9'}}>{title}</div>{element.controls[toggle]&&<div style={{height:28}}>{child(toggle)}</div>}{rows.map((keys,i)=><div key={i}>{row(keys)}</div>)}</div>:null
 const meter=(v:string|null)=>{const n=meterFraction(v,element.meterMin,element.meterMax);return <div title={v===null?'Meter unavailable':v+' dB'} style={{width:9,height:'100%',background:'#111923',position:'relative',borderRadius:2,overflow:'hidden'}}>{n!==null&&<div style={{position:'absolute',bottom:0,width:'100%',height:(n*100)+'%',background:n>.95?'#f05252':n>.75?'#f6c453':'#35b975'}}/>}</div>}
 return <div style={{...(mode==='edit'?{width:'100%',height:'100%'}:{position:'absolute',left:element.x,top:element.y,width:element.w,height:element.h,zIndex:(element.layer??defaultLayerFor(element.type))*1000+(element.z??0)+100}),boxSizing:'border-box',display:'flex',flexDirection:'column',gap:5,padding:6,border:'1px solid #46566b',borderRadius:6,background:'#17212d',color:'#fff',overflow:'hidden',pointerEvents:live?'auto':'none'}}>
 <strong style={{textAlign:'center',fontSize:13,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{element.stripRole&&element.stripRole!=='channel'?element.stripRole.toUpperCase()+' · ':''}{name??element.text}</strong>
 {element.controls.nameInput&&<div style={{height:65}}>{child('nameInput')}</div>}
 {row(['gain','hpfFrequency','pan'])}
 {element.controls.hpf&&<div style={{height:30}}>{child('hpf')}</div>}
 {hasEq&&element.showEq!==false&&<div style={{display:'grid',gap:3,flexShrink:0}}><div style={{fontSize:10,color:'#aab8c9',textAlign:'center'}}>EQUALISER</div>{element.controls.eqEnable&&<div style={{height:28}}>{child('eqEnable')}</div>}{eqRows.map((keys,i)=><div key={i}>{row(keys)}</div>)}</div>}
 {element.showDynamics!==false&&<>{section('COMPRESSOR','compressor',[['compThreshold','compRatio','compMakeup'],['compAttack','compRelease']])}{section('GATE','gate',[['gateThreshold','gateRange'],['gateAttack','gateRelease']])}</>}
 {element.showAux!==false&&(['aux1','aux2','aux3','aux4','aux5','aux6','aux7','aux8'] as const).some(k=>element.controls[k])&&<><small style={{textAlign:'center'}}>AUX SENDS</small>{row(['aux1','aux2','aux3','aux4'])}{row(['aux5','aux6','aux7','aux8'])}</>}
 <div style={{display:'flex',gap:4,height:44}}><div style={{flex:1,minWidth:0}}>{child('mute')}</div><div style={{flex:1,minWidth:0}}>{child('solo')}</div></div>
 <div style={{flex:1,minHeight:50,display:'flex',gap:4}}><div style={{flex:1,minWidth:0}}>{child('fader')}</div><div style={{display:'flex',gap:3}}>{meter(left)}{element.meterRight&&meter(right)}</div></div>
 </div>
}
