import {useState} from 'react'
import type {NativeChannelStrip} from '@cwp/shared'
import {useAppStore} from '../../store/useAppStore'
import {channelPaths,generateChannels,downloadTemplate,type ChannelRule} from '../../utils/widgetTemplates'
export function ChannelGenerator({element,panelId}:{element:NativeChannelStrip;panelId:string}){
 const [open,setOpen]=useState(false),[first,setFirst]=useState(2),[count,setCount]=useState(7),[rules,setRules]=useState<ChannelRule[]>([]),[error,setError]=useState('')
 const setSettings=useAppStore(s=>s.setSettings)
 const paths=channelPaths(element)
 function generate(){try{const items=generateChannels(element,first,count,rules);const settings=useAppStore.getState().settings;if(!settings)throw Error('No panel');setSettings({...settings,panels:settings.panels.map(p=>p.id===panelId?{...p,elements:[...p.elements,...items]}:p)});setOpen(false);setError('')}catch(e){setError(String(e))}}
 return <section style={{display:'grid',gap:6}}><button onClick={()=>setOpen(!open)}>Generate channels</button><button onClick={()=>downloadTemplate([element],element.text)}>Export strip template</button>{open&&<>
 <label>First channel<input type="number" min={0} value={first} onChange={e=>setFirst(Number(e.target.value))}/></label><label>Count<input type="number" min={1} max={64} value={count} onChange={e=>setCount(Number(e.target.value))}/></label>
 <small>Choose exact channel-dependent parameters. Use {'{ch}'} for channel, {'{ch2}'} for zero-padded channel or {'{zero}'} for zero-based index. Unselected parameters are unchanged.</small>
 {paths.map(p=>{const rule=rules.find(r=>r.path===p.path);return <div key={p.path} style={{borderTop:'1px solid #455365'}}><label><input type="checkbox" checked={!!rule} onChange={e=>setRules(rs=>e.target.checked?[...rs,{path:p.path,mode:typeof p.value==='number'?'number':'text',pattern:'{ch}'}]:rs.filter(r=>r.path!==p.path))}/>{p.path}: {String(p.value)}</label>{rule&&<input aria-label={p.path+' pattern'} value={rule.pattern} onChange={e=>setRules(rs=>rs.map(r=>r.path===p.path?{...r,pattern:e.target.value}:r))}/>}</div>})}
 <button onClick={generate}>Create {count} strips</button>{error&&<small role="alert">{error}</small>}</>}</section>
}
