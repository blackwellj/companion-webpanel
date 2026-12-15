export function knobPosition(value:number,min:number,max:number,log:boolean):number{
 if(!Number.isFinite(value)||!(max>min))return 0
 const v=Math.min(max,Math.max(min,value))
 return log&&min>0?Math.log(v/min)/Math.log(max/min):(v-min)/(max-min)
}
export function knobValue(position:number,min:number,max:number,step:number,log:boolean):number{
 if(!(max>min)||!(step>0))return min
 const p=Math.max(0,Math.min(1,position))
 const v=log&&min>0?min*Math.pow(max/min,p):min+(max-min)*p
 return Math.max(min,Math.min(max,Number((min+Math.round((v-min)/step)*step).toPrecision(12))))
}
