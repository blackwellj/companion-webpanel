import type {MediaCrop} from '@cwp/shared'
export const DEFAULT_CROP:MediaCrop={top:0,right:0,bottom:0,left:0,zoom:100}
export function normalizeCrop(crop?:Partial<MediaCrop>):MediaCrop{
 const clamp=(value:unknown,min:number,max:number,fallback:number)=>typeof value==='number'&&Number.isFinite(value)?Math.max(min,Math.min(max,value)):fallback
 return {top:clamp(crop?.top,0,4096,0),right:clamp(crop?.right,0,4096,0),bottom:clamp(crop?.bottom,0,4096,0),left:clamp(crop?.left,0,4096,0),zoom:clamp(crop?.zoom,25,300,100)}
}
/** Crop distances are unscaled CSS pixels in the embedded page. The iframe is
 * larger than the visible aperture and translated behind an overflow clip. */
export function mediaCropStyle(crop?:Partial<MediaCrop>){
 const c=normalizeCrop(crop),s=c.zoom/100
 return {position:'absolute' as const,top:0,left:0,width:'calc('+100/s+'% + '+(c.left+c.right)+'px)',height:'calc('+100/s+'% + '+(c.top+c.bottom)+'px)',transform:'translate('+(-c.left*s)+'px, '+(-c.top*s)+'px) scale('+s+')',transformOrigin:'top left',border:0,background:'#0e131b'}
}
