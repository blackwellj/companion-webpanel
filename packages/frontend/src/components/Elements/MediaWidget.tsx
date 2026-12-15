import {useEffect,useState,useRef} from 'react'
import {defaultLayerFor,venuePublicEventUrl,type MediaElement} from '@cwp/shared'
import {resolveMediaUrl} from '../../utils/mediaUrl'
import {useLiveVariable} from '../../utils/liveVariables'
import {mediaCropStyle} from '../../utils/mediaCrop'
export function MediaWidget({element,mode,contained=false}:{element:MediaElement;mode:'view'|'edit';contained?:boolean}){
 const sharedUrl=useLiveVariable(element.urlVariable,mode==='view',1800)
 const eventUrl=useLiveVariable(element.externalEventVariable,mode==='view',1800)
 const external=venuePublicEventUrl(eventUrl??'')
 const raw=element.urlVariable?(sharedUrl??''):element.url
 const url=element.venuePublicEventOnly?(venuePublicEventUrl(raw)??''):raw
 const src=resolveMediaUrl(url,element.mediaKind,element.source,window.location.origin,element.autoplay,element.muted!==false)
 const [revision,setRevision]=useState(0),[error,setError]=useState(false),[loaded,setLoaded]=useState(false)
 const video=useRef<HTMLVideoElement>(null)
 useEffect(()=>{setError(false);setLoaded(false)},[src,revision,mode])
 useEffect(()=>{if(video.current)video.current.muted=element.muted!==false},[element.muted,src,revision])
 const live=mode==='view',direct=element.mediaKind==='video'&&element.source==='direct'
 const frameSrc=src??''
 return <div style={{...(live&&!contained?{position:'absolute',left:element.x,top:element.y,width:element.w,height:element.h,zIndex:(element.layer??defaultLayerFor(element.type))*1000+(element.z??0)+100}:{width:'100%',height:'100%'}),display:'flex',flexDirection:'column',overflow:'hidden',background:'#101720',border:'1px solid #46566b',borderRadius:6,boxSizing:'border-box',color:'#e9edf2',pointerEvents:live?'auto':'none',touchAction:'auto'}}>
 {element.showHeader!==false&&<div style={{height:30,flexShrink:0,display:'flex',alignItems:'center',gap:6,padding:'0 8px',background:'#243244',fontSize:12}}><strong style={{flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{element.text}</strong>{live&&src&&<><button type="button" onClick={()=>setRevision(n=>n+1)} title="Reload stream">↻</button><a href={src} target="_blank" rel="noopener noreferrer" title="Open source separately" style={{color:'#a9cdfa'}}>↗</a></>}</div>}
 {!live||!src?<div style={{flex:1,display:'grid',placeItems:'center',textAlign:'center',padding:12,color:'#a7b5c7'}}><div><div style={{fontSize:28}}>{element.mediaKind==='video'?'▶':element.mediaKind==='chat'?'▤':'▣'}</div><strong>{element.text}</strong><p style={{fontSize:11,marginTop:5}}>{src?'Live source loads in view mode':raw?'Invalid or unsupported URL':element.emptyMessage??'Set source URL in Properties'}</p>{live&&external&&<a href={external} target="_blank" rel="noopener noreferrer" style={{color:'#a9cdfa'}}>Open Venue.fan event and chat</a>}</div></div>:<>
 <div style={{flex:1,minHeight:0,position:'relative',overflow:'hidden'}}>
 {direct?<video key={revision+':'+src} ref={video} src={src} autoPlay={element.autoplay===true} muted={element.muted!==false} controls playsInline preload="metadata" onLoadedData={()=>setLoaded(true)} onError={()=>setError(true)} style={{width:'100%',height:'100%',objectFit:element.fit??'contain',background:'#000'}}/>:
 <iframe key={revision+':'+src} title={element.text} src={frameSrc} sandbox="allow-scripts allow-same-origin allow-forms" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" onLoad={()=>setLoaded(true)} style={mediaCropStyle(element.crop)}/>}
 {error&&<div style={{position:'absolute',inset:0,display:'grid',placeItems:'center',background:'#101720ee',padding:12,textAlign:'center'}}>Video cannot be played by this browser. Check source format and access.</div>}
 {!loaded&&!error&&<div style={{position:'absolute',left:8,top:8,pointerEvents:'none',fontSize:11,background:'#101720cc',padding:4}}>Loading source…</div>}
 </div>
 {element.showHeader===false&&<div style={{height:20,fontSize:10,display:'flex',justifyContent:'flex-end',gap:8,padding:'0 6px'}}><button onClick={()=>setRevision(n=>n+1)}>Reload</button><a href={src} target="_blank" rel="noopener noreferrer" style={{color:'#a9cdfa'}}>Open</a></div>}
 </>}
 </div>
}
