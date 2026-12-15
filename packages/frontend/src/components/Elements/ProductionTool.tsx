import type {ProductionTool as Tool,MediaElement} from '@cwp/shared'
import {defaultLayerFor} from '@cwp/shared'
import {useAppStore} from '../../store/useAppStore'
import {useLiveVariable} from '../../utils/liveVariables'
import {MediaWidget} from './MediaWidget'
function Feed({feed,mode}:{feed:NonNullable<Tool['feeds']>[number];mode:'view'|'edit'}){
 const tally=useLiveVariable(feed.tally,mode==='view',100)
 const state=tally?.toLowerCase().trim(),active=state==='true'||state==='1'||state==='program'||state==='live',preview=state==='preview'
 const media:MediaElement={id:feed.id,type:'media',mediaKind:'video',source:feed.source,url:feed.url,text:feed.label,x:0,y:0,w:100,h:100,z:0,muted:true,autoplay:true,showHeader:true}
 return <div style={{position:'relative',minWidth:0,minHeight:0,border:'3px solid '+(active?'#e44c50':preview?'#3cc980':'#344657')}}><MediaWidget element={media} mode={mode} contained/>{feed.tally&&<small style={{position:'absolute',right:5,bottom:5,background:'#111c',padding:3,color:'#fff',pointerEvents:'none'}}>{tally??'Tally unavailable'}</small>}</div>
}
export function ProductionTool({element,mode}:{element:Tool;mode:'view'|'edit'}){
 const settings=useAppStore(s=>s.settings),active=useAppStore(s=>s.activePanelId),navigate=useAppStore(s=>s.setActivePanelId),status=useAppStore(s=>s.sessionStatus)
 const panels=(settings?.panels??[]).filter(p=>!element.panelIds?.length||element.panelIds.includes(p.id))
 const hosts=(settings?.hosts??[]).filter(h=>!element.hostIds?.length||element.hostIds.includes(h.id))
 return <div style={{...(mode==='view'?{position:'absolute',left:element.x,top:element.y,width:element.w,height:element.h,zIndex:(element.layer??defaultLayerFor(element.type))*1000+(element.z??0)+100}:{width:'100%',height:'100%'}),display:'flex',flexDirection:'column',background:'#182332',border:'1px solid #45566a',borderRadius:5,overflow:'hidden',color:'#fff',pointerEvents:mode==='edit'?'none':'auto'}}>
 <strong style={{padding:6,fontSize:12}}>{element.text}</strong>
 {element.tool==='navigation'&&<div style={{flex:1,display:'flex',gap:4,flexWrap:'wrap',padding:4,overflow:'auto'}}>{panels.map(p=><button key={p.id} onClick={()=>navigate(p.id)} disabled={mode==='edit'} style={{flex:'1 0 auto',background:active===p.id?'#325b89':'#263648',color:'#fff',border:'1px solid #58718d',padding:8,borderRadius:4}}>{p.name}</button>)}</div>}
 {element.tool==='health'&&<div style={{overflow:'auto',padding:6,display:'grid',gap:5}}>{hosts.map(h=><div key={h.id} style={{display:'flex',alignItems:'center',gap:7}}><span style={{width:10,height:10,borderRadius:10,background:status[h.id]==='connected'?'#36c47a':'#d99a48'}}/><span style={{flex:1}}>{h.name}</span><small>{status[h.id]??'Unknown'}</small></div>)}</div>}
 {element.tool==='multiview'&&<div style={{flex:1,minHeight:0,display:'grid',gridTemplateColumns:'repeat('+Math.max(1,Math.min(4,element.columns??2))+',minmax(0,1fr))',gridAutoRows:'minmax(0,1fr)',gap:3,padding:3}}>{(element.feeds??[]).map(feed=><Feed key={feed.id} feed={feed} mode={mode}/>)}</div>}
 </div>
}
