// Run against a dedicated disposable Companion instance and isolated Sidekick settings.
const assert=require('node:assert/strict')
const {settings,initial}=require('./demo-panel.cjs')
const {companionRpc}=require('../packages/backend/dist/server/moduleActions.js')
const rpc=companionRpc(settings.hosts[0].host,settings.hosts[0].httpPort)
const companion='http://'+settings.hosts[0].host+':'+settings.hosts[0].httpPort
const sidekick=process.env.DEMO_SIDEKICK_URL||'http://127.0.0.1:8080'
async function json(url,opts){const r=await fetch(url,{...opts,signal:AbortSignal.timeout(12000)});assert.ok(r.ok,url+' '+r.status+' '+(!r.ok?await r.text():''));return r.json()}
async function value(name,expected){
 for(let i=0;i<30;i++){const r=await fetch(companion+'/api/variable/custom/'+name+'/value',{signal:AbortSignal.timeout(3000)});if(r.ok&&(await r.text()).trim()===String(expected))return;await new Promise(r=>setTimeout(r,200))}
 throw Error('Expected Companion variable '+name+' = '+expected)
}
async function dispatch(endpoint,elementId,slot,value){await json(sidekick+'/api/module-'+endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({panelId:'sidekick-demo',elementId,slot,value})})}
async function main(){
 if(process.env.SIDEKICK_DISPOSABLE_DEMO!=='1')throw Error('Set SIDEKICK_DISPOSABLE_DEMO=1 only against dedicated test Companion')
 for(const [name,v] of Object.entries(initial)){await rpc('mutation','customVariables.create',{name,defaultVal:v});await rpc('mutation','customVariables.setCurrent',{name,value:v})}
 await dispatch('input','ch1','fader',-12.5);await value('sidekick_demo_ch1_level','-12.5')
 await dispatch('input','ch2','pan',40);await value('sidekick_demo_ch2_pan','40')
 await dispatch('action','ch1','mute');await value('sidekick_demo_ch1_mute','on')
 await dispatch('action','unmute1');await value('sidekick_demo_ch1_mute','off')
 await dispatch('action','program3');await value('sidekick_demo_program','3')
 await dispatch('action','preview4');await value('sidekick_demo_preview','4')
 await dispatch('action','transport0');await value('sidekick_demo_record','on')
 await dispatch('action','transport3');await value('sidekick_demo_stream','off')
 await dispatch('input','title',undefined,'Demo graphics');await value('sidekick_demo_title','Demo graphics')
 const bindings=['sidekick_demo_ch1_level','sidekick_demo_program','sidekick_demo_title'].map(name=>({hostId:'sidekick-demo',label:'custom',name}))
 const data=await json(sidekick+'/api/module-values?'+new URLSearchParams({bindings:JSON.stringify(bindings)}));assert.deepEqual(data.values,['-12.5','3','Demo graphics'])
 const feedback=await json(sidekick+'/api/module-feedback?'+new URLSearchParams({panelId:'sidekick-demo',elementId:'program3'}));assert.equal(feedback.value,true)
 console.log('PASS: isolated Companion-backed Sidekick demo: nine control commands, batched readback and program tally')
}
main().catch(e=>{console.error(e);process.exitCode=1})
