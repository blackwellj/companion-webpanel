import type {StripSlot,ModuleInputElement} from '@cwp/shared'
export function stripDefaults(slot:StripSlot):Pick<ModuleInputElement,'min'|'max'|'step'|'orientation'|'presentation'|'scale'|'unit'>{
 const base={min:-60,max:10,step:.1,orientation:'vertical' as const,presentation:'slider' as const,scale:'linear' as const,unit:'dB'}
 if(slot==='fader'||slot==='nameInput')return base
 const knob={...base,presentation:'knob' as const}
 if(slot==='pan')return {...knob,min:-1,max:1,step:.01,unit:''}
 if(slot==='gain')return {...knob,min:-12,max:60}
 if(slot==='hpfFrequency')return {...knob,min:20,max:400,step:1,unit:'Hz',scale:'log'}
 if(slot.endsWith('Frequency'))return {...knob,min:20,max:20000,step:1,unit:'Hz',scale:'log'}
 if(slot.endsWith('Q'))return {...knob,min:.1,max:10,step:.1,unit:'Q',scale:'log'}
 if(slot==='compThreshold'||slot==='gateThreshold')return {...knob,min:-80,max:0}
 if(slot==='compRatio')return {...knob,min:1,max:20,step:.1,unit:':1',scale:'log'}
 if(slot.endsWith('Attack'))return {...knob,min:1,max:200,step:1,unit:'ms',scale:'log'}
 if(slot.endsWith('Release'))return {...knob,min:10,max:2000,step:1,unit:'ms',scale:'log'}
 if(slot==='compMakeup')return {...knob,min:0,max:24}
 if(slot==='gateRange')return {...knob,min:0,max:80}
 if(slot.startsWith('aux'))return {...knob,min:-60,max:10}
 return {...knob,min:-15,max:15}
}
