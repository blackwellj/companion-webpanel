import { describe, expect, it } from 'vitest'
import { companionRpc, runModuleAction, triggerName } from './moduleActions'
import { readModuleCatalog, readModuleValue } from './moduleCatalog'
import { ensureFeedback, feedbackName, parseBooleanFeedback } from './moduleFeedback'
import { dispatchInput,inputName } from './moduleInputs'
import type { ModuleInputElement } from '@cwp/shared'

const port = Number(process.env.COMPANION_INTEGRATION_PORT || 0)

describe.skipIf(!port)('Companion 5.1.4 real integration', () => {
  it('discovers module definitions and executes a saved action without a grid button', async () => {
    const rpc = companionRpc('127.0.0.1', port)
    const variable = 'webpanel_ci_' + Date.now()
    const binding = {
      hostId: 'test', connectionId: 'internal', definitionId: 'custom_variable_set_value',
      options: { name: variable, create: true, value: 'webpanel integration passed' },
    }
    try {
      const catalog = await readModuleCatalog('127.0.0.1', port)
      expect(catalog.actions.internal.some(a => a.id === binding.definitionId)).toBe(true)
      expect(catalog.variables.internal.length).toBeGreaterThan(0)
      await runModuleAction(rpc, binding)
      await expect.poll(() => readModuleValue('127.0.0.1', port, 'custom', variable).catch(() => ''), { timeout: 5000 }).toBe('webpanel integration passed')
      await rpc('mutation', 'customVariables.setCurrent', { name: variable, value: 'reset' })
      await runModuleAction(rpc, binding)
      await expect.poll(() => readModuleValue('127.0.0.1', port, 'custom', variable).catch(() => ''), { timeout: 5000 }).toBe('webpanel integration passed')
      const snapshot = await rpc('subscription', 'controls.triggers.watch') as { triggers: Record<string, { name: string; enabled: boolean }> }
      const matches = Object.values(snapshot.triggers).filter(t => t.name === triggerName(binding))
      expect(matches).toHaveLength(1)
      expect(matches[0].enabled).toBe(false)
    } finally {
      const snapshot = await rpc('subscription', 'controls.triggers.watch') as { triggers: Record<string, { name: string }> }
      for (const [controlId, info] of Object.entries(snapshot.triggers)) {
        if (info.name === triggerName(binding)) await rpc('mutation', 'controls.triggers.delete', { controlId })
      }
      await rpc('mutation', 'customVariables.delete', { name: variable })
    }
  }, 90000)
  it('tracks boolean feedback changes without grid buttons', async () => {
    const rpc = companionRpc('127.0.0.1', port)
    const variable = 'webpanel_feedback_ci_' + Date.now()
    const binding = {hostId:'test',connectionId:'internal',definitionId:'variable_value',options:{variable:'custom:' + variable,op:'eq',value:'on'}}
    try {
      await rpc('mutation','customVariables.create',{name:variable,defaultVal:'off'})
      const name = await ensureFeedback(rpc,binding)
      expect(name).toBe(feedbackName(binding))
      const read = async () => parseBooleanFeedback(await readModuleValue('127.0.0.1',port,'expression',name).catch(()=>''))
      await expect.poll(read,{timeout:5000}).toBe(false)
      await rpc('mutation','customVariables.setCurrent',{name:variable,value:'on'})
      await expect.poll(read,{timeout:5000}).toBe(true)
      await rpc('mutation','customVariables.setCurrent',{name:variable,value:'off'})
      await expect.poll(read,{timeout:5000}).toBe(false)
      expect(await ensureFeedback(rpc,binding)).toBe(name)
    } finally {
      const snapshot = await rpc('subscription','controls.expressionVariables.watch') as {variables:Record<string,{variableName:string}>}
      for (const [controlId, info] of Object.entries(snapshot.variables)) if (info.variableName === feedbackName(binding)) await rpc('mutation','controls.expressionVariables.delete',{controlId})
      await rpc('mutation','customVariables.delete',{name:variable})
    }
  },90000)
  it('dispatches dynamic text using one trigger across multiple values',async()=>{
    const rpc=companionRpc('127.0.0.1',port), identity='test-'+Date.now(), variable='webpanel_input_ci_'+Date.now()
    const action={hostId:'test',connectionId:'internal',definitionId:'custom_variable_set_value',options:{name:variable,create:true,value:''}}
    const el:ModuleInputElement={id:'input',type:'moduleInput',inputKind:'text',x:0,y:0,w:100,h:100,z:0,text:'Text',action,parameter:'value',min:0,max:100,step:1}
    const name=inputName(action,'value',identity)
    try{
      for(const value of ['hello','second text','', '0']){
        await dispatchInput(rpc,el,identity,value)
        await expect.poll(()=>readModuleValue('127.0.0.1',port,'custom',variable).catch(()=>''),{timeout:5000}).toBe(value)
      }
      await dispatchInput(rpc,el,identity,'$(custom:not_a_real_variable)')
      await expect.poll(()=>readModuleValue('127.0.0.1',port,'custom',variable).catch(()=>''),{timeout:5000}).toBe('')
      const fader={...el,inputKind:'fader' as const,min:-60,max:10,step:0.1}
      for(const value of [-60,-20.5,0,10]){
        await dispatchInput(rpc,fader,identity,value)
        await expect.poll(()=>readModuleValue('127.0.0.1',port,'custom',variable).catch(()=>''),{timeout:5000}).toBe(String(value))
      }
      const snap=await rpc('subscription','controls.triggers.watch') as {triggers:Record<string,{name:string}>}
      expect(Object.values(snap.triggers).filter(t=>t.name===name)).toHaveLength(1)
    }finally{
      const snap=await rpc('subscription','controls.triggers.watch') as {triggers:Record<string,{name:string}>}
      for(const [controlId,t] of Object.entries(snap.triggers))if(t.name===name)await rpc('mutation','controls.triggers.delete',{controlId})
      for(const v of [name,variable])await rpc('mutation','customVariables.delete',{name:v})
    }
  },90000)
})
