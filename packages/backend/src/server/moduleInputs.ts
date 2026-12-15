import { createHash } from 'node:crypto'
import { venuePublicEventUrl, xairDbToFader, type ModuleInputElement, type ModuleActionBinding } from '@cwp/shared'
import { validateBinding, type CompanionRpc } from './moduleActions'

export function inputValue(element: ModuleInputElement, value: unknown): string | number {
  if (!validateBinding(element.action) || !Object.prototype.hasOwnProperty.call(element.action.options, element.parameter)) throw new Error('Invalid action parameter')
  if (element.inputKind === 'text') {
    if (typeof value !== 'string' || value.length > 2048) throw new Error('Invalid text value')
    if (element.inputValidation === 'venue-event-url') {
      if (!value.trim()) return ''
      const venueUrl = venuePublicEventUrl(value)
      if (!venueUrl) throw new Error('Use the public Pro-V Venue.fan event URL without a ticket or login token')
      return venueUrl
    }
    return value
  }
  if (element.inputKind !== 'fader' || typeof value !== 'number' || !Number.isFinite(value) ||
      !Number.isFinite(element.min) || !Number.isFinite(element.max) || !Number.isFinite(element.step) ||
      element.min >= element.max || element.step <= 0 || value < element.min || value > element.max) throw new Error('Invalid fader value')
  return element.wireScale === 'xair-db' ? xairDbToFader(value) : value
}
export function inputName(binding: ModuleActionBinding, parameter: string, identity: string): string {
  return 'webpanel_input_' + createHash('sha256').update(JSON.stringify([identity,binding.connectionId,binding.definitionId,parameter,Object.entries(binding.options).sort(([a],[b])=>a.localeCompare(b))])).digest('hex').slice(0,32)
}
interface Control {
  type: string
  options: { name:string; enabled:boolean }
  events: unknown[]
  condition: unknown[]
  localVariables: unknown[]
  actions: { id:string; type:string; connectionId:string; definitionId:string; disabled?:boolean; storeResult?:unknown; options:Record<string,{isExpression:boolean;value:unknown}> }[]
}
export function matchesInput(config:Control|undefined, binding:ModuleActionBinding, parameter:string, name:string, literal=false):boolean {
  const a=config?.actions?.[0]
  return !!(config?.type==='trigger' && config.options?.name===name && config.options.enabled===false &&
    config.events?.length===0 && config.condition?.length===0 && config.localVariables?.length===0 &&
    config.actions?.length===1 && a?.type==='action' && !a.disabled && a.storeResult==null &&
    a.connectionId===binding.connectionId && a.definitionId===binding.definitionId &&
    Object.keys(a.options??{}).length===Object.keys(binding.options).length &&
    Object.entries(binding.options).every(([k,v])=>k===parameter
      ? (literal ? a.options[k]?.isExpression===false && typeof a.options[k].value==='string' : a.options[k]?.isExpression===true && a.options[k].value==='$'+'(custom:'+name+')')
      : a.options[k]?.isExpression===false && JSON.stringify(a.options[k].value)===JSON.stringify(v)))
}
export async function dispatchInput(rpc:CompanionRpc, element:ModuleInputElement, identity:string, raw:unknown):Promise<void> {
  const value=inputValue(element,raw), binding=element.action, parameter=element.parameter
  const literal=element.inputDispatch==='literal'
  const name=inputName(binding,parameter,identity+(literal?':literal':''))
  const snap=await rpc('subscription','controls.triggers.watch') as {type:string;triggers:Record<string,{name:string}>}
  if(snap?.type!=='init'||!snap.triggers) throw new Error('Invalid trigger catalogue')
  const found=Object.entries(snap.triggers).filter(([,t])=>t.name===name)
  if(found.length>1) throw new Error('Duplicate input trigger')
  let id=found[0]?.[0], created=false
  let verified: Control|undefined
  try {
    if(!id) {
      const result=await rpc('mutation','controls.triggers.create')
      if(typeof result!=='string'||!result.startsWith('trigger:')) throw new Error('Unable to create input trigger')
      id=result; created=true
      for(const [key,v] of [['name',name],['enabled',false],['notes','WebPanel managed input; do not edit']] as const)
        if(await rpc('mutation','controls.setOptionsField',{controlId:id,key,value:v})!==true) throw new Error('Unable to configure input trigger')
      const entityId=await rpc('mutation','controls.entities.add',{controlId:id,entityLocation:'trigger_actions',ownerId:null,connectionId:binding.connectionId,entityType:'action',entityDefinition:binding.definitionId})
      if(typeof entityId!=='string') throw new Error('Action rejected')
      for(const [key,v] of Object.entries(binding.options)) {
        const option=key===parameter ? literal?{isExpression:false,value:String(value)}:{isExpression:true,value:'$'+'(custom:'+name+')'}:{isExpression:false,value:v}
        if(await rpc('mutation','controls.entities.setOption',{controlId:id,entityLocation:'trigger_actions',entityId,key,value:option})!==true) throw new Error('Unable to configure '+key)
      }
    }
    const result=await rpc('subscription','controls.watchControl',{controlId:id}) as {type:string;config?:Control}
    if(result.type!=='init'||!matchesInput(result.config,binding,parameter,name,literal)) throw new Error('Managed input trigger differs')
    verified=result.config
  } catch(e) {
    if(created&&id) await rpc('mutation','controls.triggers.delete',{controlId:id}).catch(()=>{})
    throw e
  }
  if(literal) {
    const entityId=verified?.actions[0]?.id
    if(!entityId || await rpc('mutation','controls.entities.setOption',{controlId:id,entityLocation:'trigger_actions',entityId,key:parameter,value:{isExpression:false,value:String(value)}})!==true) throw new Error('Unable to set mixer input')
    await rpc('mutation','controls.triggers.testActions',{controlId:id})
    return
  }
  // create is idempotent only in the sense that an existing variable is not overwritten.
  // setCurrent then updates the same variable; every input has its own variable.
  if(created) await rpc('mutation','customVariables.create',{name,defaultVal:''})
  if(await rpc('mutation','customVariables.setCurrent',{name,value})===false) {
    await rpc('mutation','customVariables.create',{name,defaultVal:''})
    if(await rpc('mutation','customVariables.setCurrent',{name,value})===false) throw new Error('Unable to set input variable')
  }
  await rpc('mutation','controls.triggers.testActions',{controlId:id})
}
