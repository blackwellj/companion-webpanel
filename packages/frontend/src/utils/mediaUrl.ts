import type {MediaElement} from '@cwp/shared'

/** Never allow script URLs, local files, credentials or same-origin application frames. */
export function resolveMediaUrl(raw:string,kind:MediaElement['mediaKind'],source:MediaElement['source'],pageOrigin:string,autoplay=false,muted=true):string|null{
 if(!raw.trim()||raw.length>4096)return null
 let u:URL,origin:URL
 try{u=new URL(raw.trim());origin=new URL(pageOrigin)}catch{return null}
 if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.origin===origin.origin)return null
 if(origin.protocol==='https:'&&u.protocol!=='https:')return null
 if(source==='direct')return kind==='video'?u.href:null
 const host=u.hostname.toLowerCase()
 if(host==='youtu.be'||['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(host)){
  let id=host==='youtu.be'?u.pathname.split('/')[1]:u.searchParams.get('v')??(u.pathname.startsWith('/embed/')||u.pathname.startsWith('/live/')?u.pathname.split('/')[2]:null)
  if(u.pathname==='/live_chat')id=u.searchParams.get('v')
  if(!id||!/^[A-Za-z0-9_-]{11}$/.test(id))return null
  if(kind==='chat'){const out=new URL('https://www.youtube.com/live_chat');out.searchParams.set('v',id);out.searchParams.set('embed_domain',origin.hostname);return out.href}
  if(kind==='video'){const out=new URL('https://www.youtube-nocookie.com/embed/'+id);out.searchParams.set('playsinline','1');out.searchParams.set('autoplay',autoplay?'1':'0');out.searchParams.set('mute',muted?'1':'0');return out.href}
 }
 if(['twitch.tv','www.twitch.tv','player.twitch.tv'].includes(host)){
  const channel=u.searchParams.get('channel')??(u.pathname.startsWith('/embed/')?u.pathname.split('/')[2]:u.pathname.split('/')[1])
  if(!channel||!/^[A-Za-z0-9_]{1,25}$/.test(channel))return null
  if(kind==='video'){const out=new URL('https://player.twitch.tv/');out.searchParams.set('channel',channel);out.searchParams.set('parent',origin.hostname);out.searchParams.set('autoplay',autoplay?'true':'false');out.searchParams.set('muted',muted?'true':'false');return out.href}
  if(kind==='chat'){const out=new URL('https://www.twitch.tv/embed/'+channel+'/chat');out.searchParams.set('parent',origin.hostname);out.searchParams.set('darkpopout','');return out.href}
 }
 return u.href
}
