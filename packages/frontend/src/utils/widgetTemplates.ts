import { copyElementIdentity, newId } from './editorIds'
import type {AnyElement,NativeChannelStrip} from '@cwp/shared'
export { newId } from './editorIds'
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
 return data.elements.map(e=>({...copyElementIdentity(e),x:x+e.x-left,y:y+e.y-top}))
}
export function downloadTemplate(elements:AnyElement[],name:string){const url=URL.createObjectURL(new Blob([exportTemplate(elements,name)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name.replace(/[^a-zA-Z0-9_-]/g,'_')+'.cwp.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}

export function templateHostIds(elements: readonly AnyElement[]): string[] {
  const found = new Set<string>()
  transformBindings(elements, id => { if (id) found.add(id); return id })
  return [...found].sort()
}

export type TemplateConnection = { hostId: string; connectionId: string }
export function templateConnectionKey(hostId: string, connectionId: string): string {
  return JSON.stringify([hostId, connectionId])
}

export function templateConnections(elements: readonly AnyElement[]): TemplateConnection[] {
  const found = new Map<string, TemplateConnection>()
  transformBindings(elements, id => id, (hostId, connectionId) => {
    if (connectionId && connectionId !== 'internal') {
      found.set(templateConnectionKey(hostId, connectionId), { hostId, connectionId })
    }
    return connectionId
  })
  return [...found.values()]
}

/** Only rewrite structural host/connection references; Companion action options are opaque. */
function transformBindings(elements: readonly AnyElement[], resolve: (id: string) => string,
  resolveConnection = (_host: string, connection: string): string => connection): AnyElement[] {
  const visit = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(visit)
    if (!value || typeof value !== 'object') return value
    const record = value as Record<string, unknown>
    return Object.fromEntries(Object.entries(record).map(([key, field]) => [key,
      key === 'options' ? field : key === 'hostId' && typeof field === 'string' ? resolve(field) :
        (key === 'connectionId' || key === 'onlineConnectionId') && typeof field === 'string' && typeof record.hostId === 'string'
          ? resolveConnection(record.hostId, field) :
        key === 'hostIds' && Array.isArray(field) ? field.map(id => typeof id === 'string' ? resolve(id) : id) : visit(field),
    ]))
  }
  return elements.map(value => visit(value) as AnyElement)
}

export function remapTemplateHosts(elements: readonly AnyElement[], mappings: ReadonlyMap<string, string>,
  connectionMappings: ReadonlyMap<string, string> = new Map()): AnyElement[] {
  return transformBindings(elements, id => mappings.get(id) ?? id,
    (hostId, id) => id === 'internal' ? id : connectionMappings.get(templateConnectionKey(hostId, id)) ?? id)
}

type Rect = Pick<AnyElement, 'x' | 'y' | 'w' | 'h'>
export function templatePlacement(existing: readonly Rect[], incoming: readonly Rect[], size?: { width: number; height: number }): { x: number; y: number; fits: boolean } {
  if (!incoming.length) return { x: 20, y: 20, fits: true }
  const left = Math.min(...incoming.map(e => e.x)), top = Math.min(...incoming.map(e => e.y))
  const w = Math.max(...incoming.map(e => e.x + e.w)) - left, h = Math.max(...incoming.map(e => e.y + e.h)) - top
  const x = Math.max(20, ...existing.map(e => e.x + e.w + 20))
  const y = Math.max(20, ...existing.map(e => e.y + e.h + 20))
  const maxX = size?.width ?? Math.max(x + w + 20, 1280)
  const maxY = size?.height ?? Math.max(y + h + 20, 720)
  const pointsX = [...new Set([20, 0, ...existing.map(e => e.x + e.w + 20)])].sort((a,b)=>a-b)
  const pointsY = [...new Set([20, 0, ...existing.map(e => e.y + e.h + 20)])].sort((a,b)=>a-b)
  const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
  const candidates = [{ x: 20, y: 20 }, { x, y: 20 }, { x: 20, y }]
  for (const y of pointsY.slice(0,80)) for (const x of pointsX.slice(0,80)) candidates.push({x,y})
  for (const point of candidates) {
    if (point.x < 0 || point.y < 0 || point.x + w > maxX || point.y + h > maxY) continue
    const r = { ...point, w, h }
    if (!existing.some(e => overlaps(r, e))) return { ...point, fits: true }
  }
  return { x: 20, y, fits: !size }
}
