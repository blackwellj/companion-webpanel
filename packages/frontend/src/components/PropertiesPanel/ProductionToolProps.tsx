import {useState} from 'react'
import type {ProductionTool} from '@cwp/shared'
import {useAppStore} from '../../store/useAppStore'
import {newId} from '../../utils/widgetTemplates'
import {ModuleItemPicker} from '../AddElement/ModuleItemPicker'
export function ProductionToolProps({element,panelId}:{element:ProductionTool;panelId:string}){
 const update=useAppStore(s=>s.updateElement),settings=useAppStore(s=>s.settings),[tally,setTally]=useState<string|null>(null)
 const set=(patch:Partial<ProductionTool>)=>update(panelId,element.id,patch)
 const scope = element.navigationScope ?? (element.panelIds?.length ? 'selected' : 'all')
 const feeds=element.feeds??[]
 const move=(index:number,delta:number)=>{
 const target=index+delta
 if(target<0||target>=feeds.length)return
 const next=[...feeds];[next[index],next[target]]=[next[target],next[index]];set({feeds:next})
 }
 const change=(id:string,patch:Partial<NonNullable<ProductionTool['feeds']>[number]>)=>set({feeds:feeds.map(f=>f.id===id?{...f,...patch}:f)})
 return <div style={{display:'grid',gap:8}}><label>Title<input value={element.text} onChange={e=>set({text:e.target.value})}/></label>
 {element.tool==='navigation'&&<><label>Pages shown<select value={scope} onChange={e=>set({navigationScope:e.target.value === 'selected' ? 'selected' : 'all'})}><option value="all">All pages</option><option value="selected">Selected pages</option></select></label>{scope === 'selected' && <>{settings?.panels.map(p=><label key={p.id}><input type="checkbox" checked={element.panelIds?.includes(p.id)??false} onChange={e=>set({navigationScope:'selected',panelIds:e.target.checked?[...(element.panelIds??[]),p.id]:(element.panelIds??[]).filter(id=>id!==p.id)})}/>{p.name}</label>)}{!settings?.panels.some(p=>element.panelIds?.includes(p.id)) && <small role="status">No pages selected</small>}</>}<small>These links do not restrict access to other pages.</small></>}
 {element.tool==='health'&&<><small>No selection means all Companion hosts.</small>{settings?.hosts.map(h=><label key={h.id}><input type="checkbox" checked={element.hostIds?.includes(h.id)??false} onChange={e=>set({hostIds:e.target.checked?[...(element.hostIds??[]),h.id]:(element.hostIds??[]).filter(id=>id!==h.id)})}/>{h.name}</label>)}</>}
 {element.tool==='multiview'&&<><label>Columns<input type="number" min={1} max={4} value={element.columns??2} onChange={e=>set({columns:Math.max(1,Math.min(4,Number(e.target.value)))})}/></label>{feeds.map((f,index)=><section key={f.id} style={{display:'grid',gap:4,borderTop:'1px solid #45566a'}}><input aria-label="Source label" value={f.label} onChange={e=>change(f.id,{label:e.target.value})}/><input aria-label="Feed URL" value={f.url} onChange={e=>change(f.id,{url:e.target.value})}/><select value={f.source} onChange={e=>change(f.id,{source:e.target.value as 'embed'|'direct'})}><option value="embed">Embed</option><option value="direct">Direct video</option></select><button onClick={()=>setTally(f.id)}>{f.tally?'Change tally':'Bind tally variable'}</button>{f.tally&&<button onClick={()=>change(f.id,{tally:undefined})}>Clear tally</button>}<div style={{ display:"flex", gap:4, flexWrap:"wrap" }}><button type="button" disabled={index===0} aria-label={"Move "+f.label+" earlier"} onClick={()=>move(index,-1)}>Move earlier</button><button type="button" disabled={index===feeds.length-1} aria-label={"Move "+f.label+" later"} onClick={()=>move(index,1)}>Move later</button><button type="button" onClick={()=>set({feeds:feeds.filter(x=>x.id!==f.id)})}>Remove feed</button></div></section>)}<button disabled={feeds.length>=16} onClick={()=>set({feeds:[...feeds,{id:newId(),label:'Camera '+(feeds.length+1),url:'',source:'embed'}]})}>Add video source</button></>}
 {tally&&<ModuleItemPicker variableOnly onClose={()=>setTally(null)} onAction={()=>{}} onConfirm={binding=>{change(tally,{tally:binding});setTally(null)}}/>}
 </div>
}
