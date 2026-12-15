import {useEffect,useState} from 'react'
import {defaultLayerFor,stripControl,type NativeChannelStrip,type ModuleVariableBinding,type StripSlot} from '@cwp/shared'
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
  if(!c)return <div style={{border:'1px dashed #536070',borderRadius:4,fontSize:10,display:'grid',placeItems:'center',height:'100%',color:'#a0a9b4'}}> {slot} </div>
  return c.type==='moduleInput'?<ModuleInput key={slot} element={c} parentId={element.id} slot={slot} panelId={panelId} mode={mode}/>:<ModuleActionButton key={slot} element={c} parentId={element.id} slot={slot} panelId={panelId} mode={mode}/>
 }
 const meter=(v:string|null)=>{const n=meterFraction(v,element.meterMin,element.meterMax);return <div title={v===null?'Meter unavailable':v+' dB'} style={{width:9,height:'100%',background:'#111923',position:'relative',borderRadius:2,overflow:'hidden'}}>{n!==null&&<div style={{position:'absolute',bottom:0,width:'100%',height:(n*100)+'%',background:n>.95?'#f05252':n>.75?'#f6c453':'#35b975'}}/>}</div>}
 return <div style={{...(mode==='edit'?{width:'100%',height:'100%'}:{position:'absolute',left:element.x,top:element.y,width:element.w,height:element.h,zIndex:(element.layer??defaultLayerFor(element.type))*1000+(element.z??0)+100}),boxSizing:'border-box',display:'flex',flexDirection:'column',gap:5,padding:6,border:'1px solid #46566b',borderRadius:6,background:'#17212d',color:'#fff',overflow:'hidden',pointerEvents:live?'auto':'none'}}>
 <strong style={{textAlign:'center',fontSize:13,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{name??element.text}</strong>
 {element.controls.nameInput&&<div style={{height:65}}>{child('nameInput')}</div>}
 <div style={{height:75}}>{child('pan')}</div>
 <div style={{display:'flex',gap:4,height:44}}><div style={{flex:1,minWidth:0}}>{child('mute')}</div><div style={{flex:1,minWidth:0}}>{child('solo')}</div></div>
 <div style={{flex:1,minHeight:50,display:'flex',gap:4}}><div style={{flex:1,minWidth:0}}>{child('fader')}</div><div style={{display:'flex',gap:3}}>{meter(left)}{element.meterRight&&meter(right)}</div></div>
 </div>
}
