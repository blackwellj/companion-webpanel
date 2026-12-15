import { useEffect,useRef,useState } from 'react'
import { defaultLayerFor,type ModuleInputElement } from '@cwp/shared'
export function ModuleInput({element,panelId,mode}:{element:ModuleInputElement;panelId:string;mode:'view'|'edit'}) {
  const initial=element.action.options[element.parameter]
  const [value,setValue]=useState<string|number>(element.inputKind==='fader'?(typeof initial==='number'?initial:element.min):String(initial??''))
  const [status,setStatus]=useState('')
  const editing=useRef(false), busy=useRef(false), queued=useRef<string|number|null>(null), alive=useRef(true)
  const current=useRef(value)
  const readback=JSON.stringify(element.readback??null)
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;queued.current=null}},[])
  useEffect(()=>{
    if(mode!=='view'||readback==='null')return
    const b=element.readback!,controller=new AbortController()
    let timer:ReturnType<typeof setTimeout>
    async function poll(){
      try {
        const res=await fetch('/api/module-value?'+new URLSearchParams({hostId:b.hostId,label:b.label,name:b.name}),{signal:controller.signal})
        if(!res.ok)throw Error('Readback unavailable')
        const data=await res.json()
        if(!controller.signal.aborted&&!editing.current&&!busy.current){
          const next=element.inputKind==='fader'?Number(data.value):String(data.value)
          if(element.inputKind==='text'||(Number.isFinite(next)&&Number(next)>=element.min&&Number(next)<=element.max)){current.current=next;setValue(next);setStatus('')}
        }
      }catch{if(!controller.signal.aborted&&!busy.current)setStatus('Readback unavailable')}
      if(!controller.signal.aborted)timer=setTimeout(poll,500)
    }
    void poll();return()=>{controller.abort();clearTimeout(timer)}
  },[readback,mode,element.inputKind,element.min,element.max])
  function change(v:string|number){current.current=v;setValue(v)}
  async function send(v:string|number){
    if(mode!=='view'||!element.parameter)return
    if(busy.current){queued.current=v;return}
    busy.current=true;setStatus('Sending…')
    try{
      const res=await fetch('/api/module-input',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({panelId,elementId:element.id,value:v})})
      const result=await res.json()
      if(!res.ok)throw Error(result.error??'Dispatch failed')
      if(alive.current)setStatus('Sent')
    }catch(e){if(alive.current)setStatus(e instanceof Error?e.message:'Dispatch failed');queued.current=null}
    finally{busy.current=false;const next=queued.current;queued.current=null;if(next!==null&&alive.current)void send(next)}
  }
  const valid=element.parameter&& (element.inputKind==='text'||(element.max>element.min&&element.step>0))
  return <div style={{...(mode==='edit'?{width:'100%',height:'100%'}:{position:'absolute',left:element.x,top:element.y,width:element.w,height:element.h,zIndex:(element.layer??defaultLayerFor(element.type))*1000+(element.z??0)+100}),boxSizing:'border-box',display:'flex',flexDirection:'column',alignItems:'center',gap:4,padding:8,background:'#1b2635',border:'1px solid #526981',borderRadius:6,color:'#fff',overflow:'hidden',pointerEvents:mode==='edit'?'none':'auto'}}>
    <strong style={{fontSize:12,textAlign:'center'}}>{element.text}</strong>
    {element.inputKind==='fader'?<>
      <input aria-label={element.text} type="range" min={element.min} max={element.max} step={element.step} value={Number(value)} disabled={!valid||mode==='edit'} onPointerDown={e=>{editing.current=true;e.currentTarget.setPointerCapture(e.pointerId)}} onPointerUp={()=>{editing.current=false;void send(current.current)}} onPointerCancel={()=>{editing.current=false}} onChange={e=>{const v=Number(e.target.value);change(v);if(!editing.current)void send(v)}} style={{accentColor:element.color??'#4a9eff',flex:1,minHeight:0,width:element.orientation==='horizontal'?'100%':24,writingMode:element.orientation==='horizontal'?'horizontal-tb':'vertical-lr',direction:element.orientation==='horizontal'?'ltr':'rtl',touchAction:'none'}}/>
      <span>{value}</span>
    </>:<form style={{display:'flex',gap:4,width:'100%'}} onSubmit={e=>{e.preventDefault();void send(current.current);editing.current=false}}>
      <input aria-label={element.text} type="text" maxLength={2048} value={String(value)} disabled={!valid||mode==='edit'} onFocus={()=>{editing.current=true}} onBlur={()=>{editing.current=false}} onChange={e=>change(e.target.value)} style={{minWidth:0,flex:1}}/>
      <button disabled={!valid||mode==='edit'} type="submit">Send</button>
    </form>}
    <small role="status" style={{fontSize:10,overflowWrap:'anywhere'}}>{valid?status:'Configure parameter/range'}</small>
  </div>
}
