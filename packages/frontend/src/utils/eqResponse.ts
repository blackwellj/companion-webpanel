export type EqBand={frequency:number;gain:number;q:number}
export function eqX(f:number){return Math.log(Math.max(20,Math.min(20000,f))/20)/Math.log(1000)}
export function eqFrequency(x:number){return 20*Math.pow(1000,Math.max(0,Math.min(1,x)))}
export function eqResponse(frequency:number,bands:EqBand[],sampleRate=48000):number{
 const w=2*Math.PI*frequency/sampleRate, c=Math.cos(w),s=Math.sin(w),c2=Math.cos(2*w),s2=Math.sin(2*w)
 return bands.reduce((sum,b)=>{
  if(!Number.isFinite(b.frequency)||!Number.isFinite(b.gain)||!Number.isFinite(b.q)||b.q<=0||b.frequency<=0||b.frequency>=sampleRate/2)return sum
  const a=Math.pow(10,b.gain/40),w0=2*Math.PI*b.frequency/sampleRate,alpha=Math.sin(w0)/(2*b.q),b0=1+alpha*a,b1=-2*Math.cos(w0),b2=1-alpha*a,a0=1+alpha/a,a1=b1,a2=1-alpha/a
  const num=Math.pow(b0+b1*c+b2*c2,2)+Math.pow(b1*s+b2*s2,2),den=Math.pow(a0+a1*c+a2*c2,2)+Math.pow(a1*s+a2*s2,2)
  return sum+10*Math.log10(Math.max(1e-20,num)/Math.max(1e-20,den))
 },0)
}
