import type {MediaElement} from '@cwp/shared'
import {useAppStore} from '../../store/useAppStore'
import {resolveMediaUrl} from '../../utils/mediaUrl'
export function MediaProps({element,panelId}:{element:MediaElement;panelId:string}){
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
 <small>{element.url?(url?'Resolved source: '+url:'Enter a valid embeddable HTTP(S) URL. HTTPS pages require HTTPS sources.'):'Enter source URL. Content loads in view mode.'}</small>
 <small>External sites may block embedding or require login/HTTPS. Use a provider-supported player or chat URL. Direct video requires browser-supported media; RTMP, RTSP and NDI need an external gateway.</small>
 </section>
}
