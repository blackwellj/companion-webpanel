import {useRef} from 'react'
import {knobPosition,knobValue} from '../../utils/knobScale'
export function RotaryKnob({value,min,max,step,log,disabled,label,color,onChange,onTouch}:{value:number;min:number;max:number;step:number;log:boolean;disabled:boolean;label:string;color:string;onChange:(v:number)=>void;onTouch:(active:boolean)=>void}){
 const drag=useRef<{y:number;p:number;id:number}|null>(null)
 const position=knobPosition(value,min,max,log),angle=-135+position*270
 const change=(v:number)=>onChange(Math.max(min,Math.min(max,Number(v.toPrecision(12)))))
 return <div role="slider" aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-disabled={disabled} tabIndex={disabled?-1:0}
 onPointerDown={e=>{if(disabled||e.button!==0)return;e.preventDefault();e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);drag.current={y:e.clientY,p:position,id:e.pointerId};onTouch(true)}}
 onPointerMove={e=>{const d=drag.current;if(d&&d.id===e.pointerId)onChange(knobValue(d.p+(d.y-e.clientY)/(e.shiftKey?800:150),min,max,step,log))}}
 onPointerUp={()=>{drag.current=null;onTouch(false)}} onPointerCancel={()=>{drag.current=null;onTouch(false)}} onLostPointerCapture={()=>{drag.current=null;onTouch(false)}}
 onKeyDown={e=>{if(disabled)return;const direction=e.key==='ArrowUp'||e.key==='ArrowRight'?1:e.key==='ArrowDown'||e.key==='ArrowLeft'?-1:0;if(direction){e.preventDefault();change(value+direction*step*(e.shiftKey?10:1))}else if(e.key==='Home'||e.key==='End'){e.preventDefault();change(e.key==='Home'?min:max)}}}
 style={{width:'100%',maxWidth:44,aspectRatio:'1',touchAction:'none',cursor:disabled?'default':'ns-resize',flexShrink:0}}>
 <svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true">
 <path d="M 9.86 38.14 A 20 20 0 1 1 38.14 38.14" fill="none" stroke="#536071" strokeWidth="3" strokeLinecap="round"/>
 <path d="M 9.86 38.14 A 20 20 0 1 1 38.14 38.14" pathLength="100" fill="none" stroke={color} strokeWidth="3" strokeDasharray={position*100+' 100'} strokeLinecap="round"/>
 <circle cx="24" cy="24" r="15" fill="#344154" stroke="#8493a4"/>
 <path d="M24 12 L24 20" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" transform={'rotate('+angle+' 24 24)'}/>
 </svg></div>
}
