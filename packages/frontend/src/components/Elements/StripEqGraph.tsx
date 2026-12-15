import {useEffect,useRef,useState} from 'react'
import type {NativeChannelStrip,StripSlot,ModuleInputElement} from '@cwp/shared'
import {stripControl} from '@cwp/shared'
import {subscribeVariable} from '../../utils/liveVariables'
import {LatestValueSender} from '../../utils/latestValueSender'
import {eqResponse,eqX,eqFrequency} from '../../utils/eqResponse'
const bands=[['eqLowGain','eqLowFrequency',null,100],['eqLowMidGain','eqLowMidFrequency','eqLowMidQ',350],['eqHighMidGain','eqHighMidFrequency','eqHighMidQ',2500],['eqHighGain','eqHighFrequency',null,10000]] as const
const colors=['#d68a77','#e8bd69','#5bc5a8','#65b7ed']
export function StripEqGraph({element,panelId,mode}:{element:NativeChannelStrip;panelId:string;mode:'view'|'edit'}){
 const [values,setValues]=useState<Partial<Record<StripSlot,number>>>({}),[error,setError]=useState('')
 const queues=useRef(new Map<StripSlot,LatestValueSender<number>>()),drag=useRef<number|null>(null),recent=useRef(new Map<StripSlot,number>())
 const bound=(slot:StripSlot|null):ModuleInputElement|undefined=>{if(!slot)return;const c=stripControl(element,slot);return c?.type==='moduleInput'?c:undefined}
 const signature=JSON.stringify(bands.flatMap(b=>b.slice(0,3)).filter((s):s is StripSlot=>typeof s==='string').map(slot=>[slot,bound(slot)]))
 useEffect(()=>{
  setValues({});setError('');const cleanup:(()=>void)[]=[]
  if(mode!=='view')return
  const controller=new AbortController()
  for(const band of bands)for(const slot of band.slice(0,3)){
   if(typeof slot!=='string')continue
   const c=bound(slot as StripSlot);if(!c)continue
   const s=slot as StripSlot
   queues.current.set(s,new LatestValueSender(async value=>{
    const r=await fetch('/api/module-input',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({panelId,elementId:element.id,slot:s,value}),signal:controller.signal})
    if(!r.ok)throw Error('EQ dispatch failed')
   },50,e=>{if(!controller.signal.aborted)setError(String(e))}))
   if(c.readback)cleanup.push(subscribeVariable(c.readback,250,raw=>{if(raw===null||raw.trim()===''||drag.current!==null||Date.now()-(recent.current.get(s)??0)<400)return;const value=Number(raw);if(Number.isFinite(value))setValues(v=>({...v,[s]:value}))}))
  }
  return()=>{controller.abort();cleanup.forEach(fn=>fn());queues.current.forEach(q=>q.dispose());queues.current.clear()}
 },[signature,panelId,element.id,mode])
 const read=(s:StripSlot|null,fallback:number)=>{const c=bound(s);const initial=c?.action.options[c.parameter];return s&&values[s]!==undefined?values[s]!:typeof initial==='number'?initial:fallback}
 const data=bands.map(([g,f,q,frequency])=>({gain:read(g,0),frequency:read(f,frequency),q:read(q,0.707)}))
 const active=bands.map(([g,f])=>!!bound(g)&&!!bound(f))
 const y=(gain:number)=>60-Math.max(-18,Math.min(18,gain))*3
 const curve=Array.from({length:101},(_,i)=>[i*2.4,y(eqResponse(eqFrequency(i/100),data.filter((_,j)=>active[j])))])
 function update(slot:StripSlot,value:number){const c=bound(slot);if(!c||!c.parameter||c.step<=0||c.max<=c.min)return;const v=Math.max(c.min,Math.min(c.max,Number((c.min+Math.round((value-c.min)/c.step)*c.step).toPrecision(10))));recent.current.set(slot,Date.now());setValues(old=>({...old,[slot]:v}));queues.current.get(slot)?.push(v)}
 return <div style={{background:'#101822',border:'1px solid #45566a',borderRadius:4,padding:3}}>
 <svg viewBox="0 0 240 120" width="100%" style={{touchAction:'none',display:'block'}} onPointerMove={e=>{if(drag.current===null)return;const r=e.currentTarget.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,gy=(e.clientY-r.top)/r.height*120;const [g,f]=bands[drag.current];update(f,eqFrequency(x));update(g,(60-gy)/3)}} onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}} onLostPointerCapture={()=>{drag.current=null}}>
 {[20,100,1000,10000,20000].map(f=><line key={f} x1={eqX(f)*240} x2={eqX(f)*240} y1={0} y2={120} stroke="#344556"/>)}
 {[-12,0,12].map(g=><line key={g} x1={0} x2={240} y1={y(g)} y2={y(g)} stroke={g===0?'#65768a':'#344556'}/>)}
 <polyline points={curve.map(p=>p.join(',')).join(' ')} fill="none" stroke="#8cc9ff" strokeWidth={1.6}/>
 {data.map((b,i)=>active[i]&&<circle key={i} cx={eqX(b.frequency)*240} cy={y(b.gain)} r={6} fill={colors[i]} style={{cursor:'grab'}} onPointerDown={e=>{if(mode!=='view')return;drag.current=i;e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId)}}/>)}
 </svg><small style={{fontSize:9,color:'#aab8c9'}}>Estimated bell response · drag frequency/gain</small>{error&&<small role="alert">{error}</small>}</div>
}
