// Generates an isolated demo panel backed by actual Companion custom variables.
const fs=require('node:fs')
const hostId='sidekick-demo'
const geometry=(id,x,y,w,h)=>({id,x,y,w,h,z:0})
const action=(name,value)=>({hostId,connectionId:'internal',definitionId:'custom_variable_set_value',options:{name,create:true,value}})
const variable=name=>({hostId,label:'custom',name})
const feedback=(name,value)=>({hostId,connectionId:'internal',definitionId:'variable_value',options:{variable:'custom:'+name,op:'eq',value}})
const initial={}
function input(slot,name,text,min,max,step,value){initial[name]=String(value);return {...geometry(slot,0,0,100,100),type:'moduleInput',inputKind:'fader',text,action:action(name,value),parameter:'value',readback:variable(name),min,max,step}}
function button(id,name,value,text,x=0,y=0,w=100,h=40){return {...geometry(id,x,y,w,h),type:'moduleAction',text,action:action(name,value),feedback:feedback(name,value),activeColor:'#d6444d'}}
const elements=[]
for(let i=1;i<=4;i++){
 const prefix='sidekick_demo_ch'+i+'_'
 initial[prefix+'mute']='off';initial[prefix+'meter']=String(-42+i*7)
 elements.push({...geometry('ch'+i,16+(i-1)*150,72,140,570),type:'nativeChannelStrip',text:'Channel '+i,meterLeft:variable(prefix+'meter'),meterMin:-60,meterMax:0,showEq:false,showDynamics:false,showAux:false,controls:{fader:input('fader',prefix+'level','Level',-60,10,0.5,-20),pan:input('pan',prefix+'pan','Pan',-100,100,1,0),mute:button('mute',prefix+'mute','on','Mute')}})
 elements.push(button('unmute'+i,prefix+'mute','off','Unmute',16+(i-1)*150,650,140,38))
}
initial.sidekick_demo_program='1';initial.sidekick_demo_preview='2';initial.sidekick_demo_record='off';initial.sidekick_demo_stream='off';initial.sidekick_demo_title='Sidekick demo'
function label(id,text,x,y,w,h,name){return {...geometry(id,x,y,w,h),type:'label',text,style:{fontSize:18,color:'#ffffff'},...(name?{variable:variable(name)}:{})}}
elements.push(label('heading','SIDEKICK • SIMULATED PRODUCTION',16,10,800,45))
elements.push(label('vision','Vision switching (simulated)',635,70,550,36))
for(let i=1;i<=4;i++){
 elements.push(button('program'+i,'sidekick_demo_program',String(i),'PGM '+i,635+(i-1)*145,115,135,65))
 elements.push({...button('preview'+i,'sidekick_demo_preview',String(i),'PVW '+i,635+(i-1)*145,190,135,65),activeColor:'#27985c'})
}
elements.push(label('recordLabel','Recording / streaming (simulated)',635,275,550,30))
for(const [j,[key,value,text]] of [['record','on','Record'],['record','off','Stop record'],['stream','on','Stream'],['stream','off','Stop stream']].entries())elements.push(button('transport'+j,'sidekick_demo_'+key,value,text,635+j%2*285,315+Math.floor(j/2)*65,275,55))
elements.push({...geometry('title',635,460,560,80),type:'moduleInput',inputKind:'text',text:'Graphics title',action:action('sidekick_demo_title',''),parameter:'value',readback:variable('sidekick_demo_title'),min:0,max:100,step:1})
elements.push(label('titleReadback','Title',635,550,560,40,'sidekick_demo_title'))
elements.push({...geometry('health',635,610,560,78),type:'productionTool',tool:'health',text:'Companion connection',hostIds:[hostId]})
const panel={id:'sidekick-demo',name:'Sidekick demo (simulated)',zoom:1,defaultMode:'view',grid:{enabled:false,size:20,snap:true},canvas:{width:1220,height:710,background:'#121b26'},elements}
const settings={version:'1.8.0',server:{port:8080},activeHostId:hostId,hosts:[{id:hostId,name:'Demo Companion',host:process.env.DEMO_COMPANION_HOST||'127.0.0.1',httpPort:Number(process.env.DEMO_COMPANION_PORT||8000),satellite:{wsPort:16623},autoConnect:true}],panels:[panel]}
module.exports={settings,initial}
if(require.main===module){const destination=process.argv[2];if(!destination)throw Error('Usage: node scripts/demo-panel.cjs new-settings.json');fs.writeFileSync(destination,JSON.stringify(settings,null,2)+'\n',{flag:'wx'});console.log('Created '+destination+' (simulated equipment only)')}
