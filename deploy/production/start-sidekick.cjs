const fs=require('node:fs')
const path=require('node:path')
const {spawn}=require('node:child_process')
const target=process.env.SETTINGS_PATH||'/data/settings.json'
if(!fs.existsSync(target)){
 const settings=JSON.parse(fs.readFileSync(path.join(__dirname,'example.json'),'utf8'))
 settings.hosts[0].host='companion'
 settings.hosts[0].httpPort=8000
 fs.writeFileSync(target,JSON.stringify(settings,null,2)+'\n',{flag:'wx',mode:0o600})
}
const child=spawn(process.execPath,[path.join(__dirname,'packages/backend/dist/standalone.js')],{stdio:'inherit'})
for(const sig of ['SIGTERM','SIGINT'])process.on(sig,()=>child.kill(sig))
child.on('exit',code=>process.exit(code??1))
child.on('error',err=>{console.error(err);process.exit(1)})
