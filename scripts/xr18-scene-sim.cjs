const dgram=require('node:dgram'); const loop='127.0.0.1';
const fs=require('node:fs');
const file=process.argv[2];
const log=process.argv[3];
const state=new Map();
const f=(db)=>db<=-90?0:db>=-10?(db+30)/40:db>=-30?(db+50)/80:db>=-60?(db+70)/160:(db+90)/480;
const row=(key,typ,val)=>state.set(key,[typ,val]);
const baseScene=['/ch/01/config "Red"','/ch/02/config "Green"','/bus/1/config "Red Out"','/bus/2/config "Green Out"','/ch/01/mix ON -12.0 ON +0','/ch/02/mix ON -12.0 ON +0','/bus/1/mix ON -12.0 ON +0','/bus/2/mix ON -12.0 ON +0'].join('\n');
for(const line of (file?fs.readFileSync(file,'utf8'):baseScene).split(/\r?\n/)){
 let p=line.match(/^(\/ch\/0[12]|\/bus\/[12])\/config "([^"]*)"/);
 if(p)row(p[1]+'/config/name','s',p[2]);
 p=line.match(/^(\/ch\/0[12]|\/bus\/[12])\/mix (ON|OFF) +(-?\d+\.\d+) (ON|OFF) ([+-]?\d+)/);
 if(p){row(p[1]+'/mix/on','i',+(p[2]==='ON'));row(p[1]+'/mix/fader','f',f(+p[3]));row(p[1]+'/mix/lr','i',+(p[4]==='ON'));row(p[1]+'/mix/pan','f',(+p[5]+100)/200);}
 p=line.match(/^(\/headamp\/0[12]) +([+-]?\d+\.\d+) (ON|OFF)/);
 if(p){row(p[1]+'/gain','f',(+p[2]+12)/72);row(p[1]+'/phantom','i',+(p[3]==='ON'));}
 p=line.match(/^(\/ch\/0[12]|\/bus\/[12])\/(eq|dyn|gate) (ON|OFF)/);
 if(p)row(p[1]+'/'+p[2]+'/on','i',+(p[3]==='ON'));
}
for(const n of [1,2]) {row('/ch/0'+n+'/preamp/hpon','i',0);row('/ch/0'+n+'/preamp/hpf','f',0); }
function defaults(path){
   const end=path.split('/').at(-1);
   if(end==='name')return ['s',''];
   if(end==='pan')return ['f',.5];
   if(end==='gain')return ['f',12/72];
   if(['fader','level','rtntrim','hpf'].includes(end))return ['f',0];
   return ['i',0];
 }
 function pad(s){const a=Buffer.from(s+'\0');return Buffer.concat([a,Buffer.alloc((4-a.length%4)%4)]);}
function pack(a,args){return Buffer.concat([pad(a),pad(','+args.map(r=>r[0]).join('')),...args.map(([t,v])=>{if(t==='s')return pad(v);let b=Buffer.alloc(4);if(t==='f')b.writeFloatBE(v);else b.writeInt32BE(v);return b;})]);}
function rd(b,i){let j=b.indexOf(0,i);if(j<0)throw Error('bad osc');return [b.toString('utf8',i,j),Math.ceil((j+1)/4)*4];}

const clients=new Map();
const traffic=process.argv[4];
const append=(p,o)=>{if(p)fs.appendFileSync(p,JSON.stringify(o)+'\n')};
function send(a,args,remote){remote.socket.send(pack(a,args),remote.port,remote.address)}
function broadcast(a,item,remote){
 const now=Date.now();const original=remote.address+':'+remote.port;
 send(a,[item],remote);
 for(const [key,c] of clients){
   if(c.expires<now){clients.delete(key);continue;}
   if(key!==original)send(a,[item],c);
 }
}
function listen(bind){const udp=dgram.createSocket('udp4');
udp.on('message',(b,remote)=>{
 try{
 if(remote.address!==bind)return; remote.socket=udp;
 const [a,i]=rd(b,0); const [tag,j]= i<b.length?rd(b,i):['',i];
 if(a==='/status'){append(traffic,{a,port:remote.port}); send(a,[['s','active'],['s',bind],['s','XR18Sim']],remote);return;}
 if(a==='/xinfo'||a==='/info'){
   append(traffic,{a,port:remote.port});
   send(a,[['s',a==='/xinfo'?bind:'V0.04'],['s','XR18Sim'],['s','XR18'],['s','1.20']],remote);return;
 }
 if(a==='/xremote'||a==='/xremotenfb'){
   const key=remote.address+':'+remote.port;const initial=!clients.has(key);
   clients.set(key,{address:remote.address,port:remote.port,socket:udp,expires:Date.now()+13000});
   append(traffic,{a,port:remote.port,initial});
   if(initial)for(const [address,item] of state)send(address,[item],remote);
   return;
 }
 const normalized=a.replace(/^\/bus\/0([12])\//,'/bus/$1/');
 if(!/^\/(?:ch|bus|rtn|fxsend|headamp|lr|config|dca|-stat|-prefs|-snap|main)\//.test(normalized)){
   if(a!=='/meters')append(traffic,{a,port:remote.port,unknown:true});return;
 }
 if(!state.has(normalized))state.set(normalized,defaults(normalized));
 if(tag===',i'||tag===',f'||tag===',s'){
   const val=tag===',i'?b.readInt32BE(j):tag===',f'?b.readFloatBE(j):rd(b,j)[0];
   if(typeof val==='number'&&!Number.isFinite(val))return;
   const item=[tag[1],val];state.set(normalized,item);
   append(log,{path:normalized,value:val});
   append(traffic,{a,port:remote.port,forwarded:clients.size});
   broadcast(a,item,remote);return;
 }
 send(a,[state.get(normalized)],remote);
 }catch{}
});
udp.bind(10024,bind,()=>console.log('XR18 scene simulator on '+bind+' UDP port 10024'));}
listen(loop);
