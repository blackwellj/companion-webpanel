import {useState} from 'react'
import {createPortal} from 'react-dom'
import type {MediaElement,MediaCrop} from '@cwp/shared'
import {useAppStore} from '../../store/useAppStore'
import {mediaWidgetSource} from '../../utils/mediaWidgetSource'
import {useLiveVariable} from '../../utils/liveVariables'
import {ModuleItemPicker} from '../AddElement/ModuleItemPicker'
import {DEFAULT_CROP,normalizeCrop} from '../../utils/mediaCrop'
import { MediaContent } from '../Elements/MediaWidget'
export function MediaProps({element,panelId}:{element:MediaElement;panelId:string}){
 const [preview,setPreview]=useState(false)
 const [chooseVariable,setChooseVariable]=useState(false)
 const crop=normalizeCrop(element.crop)
 const update=useAppStore(s=>s.updateElement)
 const set=(patch:Partial<MediaElement>)=>update(panelId,element.id,patch)
 const sourceHelp=element.source==='direct' ? 'Use a browser-playable video URL, such as MP4 or WebM. RTMP, RTSP and NDI require an external gateway.' : 'Use a public HTTPS page or a provider-supported player or chat link.'
 const shared=useLiveVariable(element.urlVariable,true,1800)
 const event=useLiveVariable(element.externalEventVariable,true,1800)
 const {src:url,openUrl,configured}=mediaWidgetSource(element,shared,event,window.location.origin)
 return <section style={{display:'grid',gap:9,overflowWrap:'anywhere'}}>
 <strong>{element.mediaKind==='video'?'Stream video':element.mediaKind==='chat'?'Stream chat':'Web widget'}</strong>
 <label>Title<input style={{width:'100%'}} value={element.text} onChange={e=>set({text:e.target.value})}/></label>
 <label>{element.urlVariable?'Fallback URL':'Source URL'}<textarea rows={3} style={{width:'100%',resize:'vertical'}} value={element.url} onChange={e=>set({url:e.target.value})} placeholder={element.mediaKind==='video'?'YouTube, Twitch, player URL or direct video':'Live stream or embeddable chat/page URL'}/></label>
 <div style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:6}}>
   {element.urlVariable&&<small>Following Companion variable: {element.urlVariable.label}:{element.urlVariable.name}</small>}
   <button type="button" onClick={()=>setChooseVariable(true)}>{element.urlVariable?'Change variable':'Use a Companion variable'}</button>
   {element.urlVariable&&<button type="button" onClick={()=>set({urlVariable:undefined})}>Use fixed URL only</button>}
 </div>
 {chooseVariable&&<ModuleItemPicker variableOnly onClose={()=>setChooseVariable(false)} onConfirm={urlVariable=>{set({urlVariable});setChooseVariable(false)}} onAction={()=>{}}/>}
 {element.urlVariable&&!shared&&<small>The variable has not provided a URL. {element.url.trim()?'Using the fixed fallback.':'Add a fallback URL if needed.'}</small>}
 {configured && !url && <small role="alert" style={{color:'#ffd88a'}}>Unsupported source. {sourceHelp} Do not use this Sidekick page as its own source.</small>}
 <button type="button" disabled={!url} onClick={()=>setPreview(true)}>Preview source</button>
 {element.mediaKind==='video'&&<>
 <label>Source type<select value={element.source} onChange={e=>set({source:e.target.value as MediaElement['source']})}><option value="embed">Embedded player</option><option value="direct">Direct browser video</option></select></label>
 <label><input type="checkbox" checked={element.autoplay===true} onChange={e=>set({autoplay:e.target.checked})}/> Autoplay</label>
 <label><input type="checkbox" checked={element.muted!==false} onChange={e=>set({muted:e.target.checked})}/> Start muted</label>
 {element.source==='direct'&&<label>Video fit<select value={element.fit??'contain'} onChange={e=>set({fit:e.target.value as 'contain'|'cover'})}><option value="contain">Fit entire video</option><option value="cover">Fill widget</option></select></label>}
 </>}
 <label><input type="checkbox" checked={element.showHeader!==false} onChange={e=>set({showHeader:e.target.checked})}/> Show header</label>
 {element.source==='embed'&&<section style={{borderTop:'1px solid #46566b',paddingTop:8,display:'grid',gap:6}}>
 <strong>Crop and zoom</strong>
 <small>Remove edges in source pixels. Zoom scales the entire embedded page.</small>
 {(['top','right','bottom','left','zoom'] as const).map(key=><label key={key} style={{display:'grid',gridTemplateColumns:'1fr 80px',alignItems:'center',gap:5}}>{key==='zoom'?'Zoom (%)':key+' (px)'}<input aria-label={key==='zoom'?'Page zoom':key+' crop'} type="number" min={key==='zoom'?25:0} max={key==='zoom'?300:4096} step={key==='zoom'?5:1} value={crop[key]} onChange={e=>{if(e.target.value!=='')set({crop:normalizeCrop({...crop,[key]:Number(e.target.value)})})}}/></label>)}
 <button onClick={()=>set({crop:{...DEFAULT_CROP}})}>Reset crop and zoom</button>
 </section>}
 {preview&&url&&<CropPreview url={url} openUrl={openUrl??url} crop={crop} element={element} onChange={crop=>set({crop})} onClose={()=>setPreview(false)}/>}
 <small>{sourceHelp}</small>
 {element.source==='embed'&& <small>If the preview stays blank, open the source separately. The provider may block embedding or require sign-in.</small>}
 </section>
}

function CropPreview({url,openUrl,crop,element,onChange,onClose}:{url:string;openUrl:string;crop:MediaCrop;element:MediaElement;onChange:(crop:MediaCrop)=>void;onClose:()=>void}){
 const width=Math.max(1,element.w-2),height=Math.max(1,element.h-2-(element.showHeader!==false?30:20))
 return createPortal(<div role="dialog" aria-modal="true" aria-label="Preview source" style={{position:'fixed',inset:0,zIndex:5000,background:'#000d',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:12,padding:12}}>
 <div style={{width:'100%',maxWidth:760,maxHeight:'96vh',overflow:'auto',boxSizing:'border-box',background:'#243244',padding:12,borderRadius:6,display:'grid',gap:8}}>
 <div style={{display:'flex',justifyContent:'space-between'}}><strong>Preview source</strong><div style={{display:'flex',gap:8}}><a href={openUrl} target="_blank" rel="noopener noreferrer" style={{color:'#a9cdfa'}}>Open in browser</a><button onClick={onClose}>Close</button></div></div>
 {element.source==='embed' && <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(95px,1fr))',gap:8}}>{(['top','right','bottom','left','zoom'] as const).map(key=><label key={key}>{key}<input style={{width:'100%'}} type="number" min={key==='zoom'?25:0} max={key==='zoom'?300:4096} value={crop[key]} onChange={e=>{if(e.target.value!=='')onChange(normalizeCrop({...crop,[key]:Number(e.target.value)}))}}/></label>)}</div>}
 <div style={{overflow:'auto',maxHeight:'65vh',maxWidth:'100%',background:'#111923'}}><div style={{width,height,position:'relative',display:'flex',overflow:'hidden',outline:'1px solid #6495cf'}}><MediaContent key={url} src={url} element={{...element,autoplay:false}}/></div></div>
 {element.source==='embed' && <small>Compare the preview with Open in browser if it looks blank. A frame finishing its load does not prove the provider allows embedding.</small>}
 </div></div>,document.body)
}
