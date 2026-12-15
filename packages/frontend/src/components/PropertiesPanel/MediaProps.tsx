import {useState} from 'react'
import {createPortal} from 'react-dom'
import type {MediaElement,MediaCrop} from '@cwp/shared'
import {useAppStore} from '../../store/useAppStore'
import {resolveMediaUrl} from '../../utils/mediaUrl'
import {DEFAULT_CROP,normalizeCrop,mediaCropStyle} from '../../utils/mediaCrop'
export function MediaProps({element,panelId}:{element:MediaElement;panelId:string}){
 const [preview,setPreview]=useState(false)
 const crop=normalizeCrop(element.crop)
 const update=useAppStore(s=>s.updateElement)
 const set=(patch:Partial<MediaElement>)=>update(panelId,element.id,patch)
 const url=resolveMediaUrl(element.url,element.mediaKind,element.source,window.location.origin,element.autoplay,element.muted!==false)
 return <section style={{display:'grid',gap:9,overflowWrap:'anywhere'}}>
 <strong>{element.mediaKind==='video'?'Stream video':element.mediaKind==='chat'?'Stream chat':'Web widget'}</strong>
 <label>Title<input style={{width:'100%'}} value={element.text} onChange={e=>set({text:e.target.value})}/></label>
 <label>Source URL<textarea rows={3} style={{width:'100%',resize:'vertical'}} value={element.url} onChange={e=>set({url:e.target.value})} placeholder={element.mediaKind==='video'?'YouTube, Twitch, player URL or direct video':'Live stream or embeddable chat/page URL'}/></label>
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
 <button disabled={!url} onClick={()=>setPreview(true)}>Live crop preview</button>
 {preview&&url&&<CropPreview url={url} crop={crop} element={element} onChange={crop=>set({crop})} onClose={()=>setPreview(false)}/>}
 </section>}
 <small>{element.url?(url?'Resolved source: '+url:'Enter a valid embeddable HTTP(S) URL. HTTPS pages require HTTPS sources.'):'Enter source URL. Content loads in view mode or explicit crop preview.'}</small>
 <small>External sites may block embedding or require login/HTTPS. Use a provider-supported player or chat URL. Direct video requires browser-supported media; RTMP, RTSP and NDI need an external gateway.</small>
 </section>
}

function CropPreview({url,crop,element,onChange,onClose}:{url:string;crop:MediaCrop;element:MediaElement;onChange:(crop:MediaCrop)=>void;onClose:()=>void}){
 const width=Math.max(1,element.w-2),height=Math.max(1,element.h-2-(element.showHeader!==false?30:20))
 return createPortal(<div role="dialog" aria-modal="true" aria-label="Live crop preview" style={{position:'fixed',inset:0,zIndex:5000,background:'#000d',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:12,padding:12}}>
 <div style={{width:'100%',maxWidth:760,background:'#243244',padding:12,borderRadius:6,display:'grid',gap:8}}>
 <div style={{display:'flex',justifyContent:'space-between'}}><strong>Live crop preview</strong><button onClick={onClose}>Close</button></div>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(95px,1fr))',gap:8}}>{(['top','right','bottom','left','zoom'] as const).map(key=><label key={key}>{key}<input style={{width:'100%'}} type="number" min={key==='zoom'?25:0} max={key==='zoom'?300:4096} value={crop[key]} onChange={e=>{if(e.target.value!=='')onChange(normalizeCrop({...crop,[key]:Number(e.target.value)}))}}/></label>)}</div>
 <div style={{overflow:'auto',maxHeight:'65vh',maxWidth:'100%',background:'#111923'}}><div style={{width,height,position:'relative',overflow:'hidden',outline:'1px solid #6495cf'}}><iframe title="Crop preview" src={url} sandbox="allow-scripts allow-same-origin allow-forms" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" referrerPolicy="strict-origin-when-cross-origin" style={mediaCropStyle(crop)}/></div></div>
 <small>Preview uses the widget's actual CSS dimensions. Changes are saved to the panel draft; save the panel to retain them.</small>
 </div></div>,document.body)
}
