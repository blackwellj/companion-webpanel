import type {AnyElement,NativeChannelStrip,Panel} from '@cwp/shared'
export function newId(){return globalThis.crypto?.randomUUID?.()??'widget-'+Date.now()+'-'+Math.random().toString(36).slice(2)}
// Explicit paths avoid accidentally changing unrelated frequencies, gains or IDs.
export type ChannelRule={path:string;mode:'number'|'text';pattern:string}
export function channelPaths(strip:NativeChannelStrip):{path:string;value:string|number}[]{
 const out:{path:string;value:string|number}[]=[]
 function walk(v:unknown,p:string){if(typeof v==='string'||typeof v==='number'){if(p==='text'||p.endsWith('.name')||p.endsWith('.label')||p.includes('.options.'))out.push({path:p,value:v});return}if(v&&typeof v==='object'&&!Array.isArray(v))for(const [k,x] of Object.entries(v))walk(x,p?p+'.'+k:k)}
 walk(strip,'');return out
}
export function generateChannels(strip:NativeChannelStrip,first:number,count:number,rules:ChannelRule[],gap=4):NativeChannelStrip[]{
 if(!Number.isInteger(first)||!Number.isInteger(count)||first<0||count<1||count>64)throw Error('Choose 1–64 channels')
 const allowed=new Set(channelPaths(strip).map(x=>x.path))
 if(rules.some(r=>!allowed.has(r.path)))throw Error('Invalid binding path')
 if(!rules.some(r=>r.path!=='text'))throw Error('Select at least one channel binding, not only the label')
 return Array.from({length:count},(_,i)=>{
  const channel=first+i,copy=JSON.parse(JSON.stringify(strip)) as NativeChannelStrip
  copy.id=newId();copy.x=strip.x+(i+1)*(strip.w+gap);copy.text='Channel '+channel
  for(const rule of rules){const keys=rule.path.split('.');if(keys.some(k=>['__proto__','constructor','prototype'].includes(k)))throw Error('Invalid path')
   let obj=copy as unknown as Record<string,unknown>;for(const k of keys.slice(0,-1))obj=obj[k] as Record<string,unknown>
   const value=rule.pattern.replace(/\{ch\}/g,String(channel)).replace(/\{ch2\}/g,String(channel).padStart(2,'0')).replace(/\{zero\}/g,String(channel-1))
   const n=Number(value);if(rule.mode==='number'&&(!value.trim()||!Number.isFinite(n)))throw Error('Invalid numeric channel rule')
   obj[keys[keys.length-1]]=rule.mode==='number'?n:value
  }
  return copy
 })
}
export type WidgetTemplate={format:'cwp-template-v1';elements:AnyElement[];name:string}
export function exportTemplate(elements:AnyElement[],name:string):string{return JSON.stringify({format:'cwp-template-v1',name,elements},null,2)}
export function importTemplate(raw:string,x:number,y:number):AnyElement[]{
 if(raw.length>2_000_000)throw Error('Template too large')
 const data=JSON.parse(raw) as WidgetTemplate
 if(data.format!=='cwp-template-v1'||!Array.isArray(data.elements)||data.elements.length<1||data.elements.length>256)throw Error('Invalid template')
 const types=['companionButton','shape','label','moduleAction','moduleInput','nativeChannelStrip','media','meter','channelStrip','virtualCompanionDeck','productionTool']
 for(const e of data.elements){if(!e||!types.includes(e.type)||![e.x,e.y,e.w,e.h].every(Number.isFinite)||e.w<=0||e.h<=0)throw Error('Invalid widget geometry/type')}
 const left=Math.min(...data.elements.map(e=>e.x)),top=Math.min(...data.elements.map(e=>e.y))
 return data.elements.map(e=>({...e,id:newId(),x:x+e.x-left,y:y+e.y-top}))
}
export function downloadTemplate(elements:AnyElement[],name:string){const url=URL.createObjectURL(new Blob([exportTemplate(elements,name)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name.replace(/[^a-zA-Z0-9_-]/g,'_')+'.cwp.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
