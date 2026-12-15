import {useEffect,useState} from 'react'
import type {ModuleVariableBinding} from '@cwp/shared'
type Listener=(value:string|null)=>void
type Entry={binding:ModuleVariableBinding;listeners:Set<Listener>;value:string|null;interval:number;due:number}
const entries=new Map<string,Entry>()
let timer:ReturnType<typeof setTimeout>|undefined,busy=false
export function variableKey(b:ModuleVariableBinding){return JSON.stringify([b.hostId,b.label,b.name,b.onlineConnectionId??''])}
function schedule(){if(timer!==undefined||busy||!entries.size)return;timer=setTimeout(()=>{timer=undefined;void tick()},50)}
async function tick(){
 if(busy)return;busy=true
 try{
 const now=Date.now(),due=[...entries.entries()].filter(([,e])=>e.due<=now)
 for(let i=0;i<due.length;i+=32){const batch=due.slice(i,i+32),controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),3000)
 let values:(string|null)[]=[]
 try{const r=await fetch('/api/module-values?'+new URLSearchParams({bindings:JSON.stringify(batch.map(([,e])=>e.binding))}),{signal:controller.signal});if(r.ok){const result=await r.json();if(Array.isArray(result.values))values=result.values}}catch{}finally{clearTimeout(timeout)}
 batch.forEach(([key,e],j)=>{if(entries.get(key)!==e)return;const v=values[j];e.value=typeof v==='string'?v:null;e.due=Date.now()+e.interval;for(const cb of e.listeners)cb(e.value)})
 }
 }finally{busy=false;schedule()}
}
export function subscribeVariable(binding:ModuleVariableBinding,interval:number,listener:Listener){
 const key=variableKey(binding);let entry=entries.get(key)
 if(!entry){entry={binding,listeners:new Set(),value:null,interval,due:0};entries.set(key,entry)}
 entry.interval=Math.min(entry.interval,interval);entry.listeners.add(listener);listener(entry.value);schedule()
 return()=>{entry!.listeners.delete(listener);if(!entry!.listeners.size&&entries.get(key)===entry)entries.delete(key)}
}
export function useLiveVariable(binding:ModuleVariableBinding|undefined,enabled=true,interval=500){
 const [value,setValue]=useState<string|null>(null),key=binding?variableKey(binding):''
 useEffect(()=>{setValue(null);if(!binding||!enabled)return;return subscribeVariable(binding,interval,setValue)},[key,enabled,interval])
 return value
}
