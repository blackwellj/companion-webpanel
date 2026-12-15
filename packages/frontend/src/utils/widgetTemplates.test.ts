import {describe,it,expect} from 'vitest'
import {generateChannels,exportTemplate,importTemplate} from './widgetTemplates'
import type {NativeChannelStrip} from '@cwp/shared'
const strip:NativeChannelStrip={id:'one',type:'nativeChannelStrip',text:'Channel 1',x:10,y:20,w:100,h:500,z:0,meterMin:-60,meterMax:0,controls:{fader:{id:'fader',type:'moduleInput',inputKind:'fader',x:0,y:0,w:100,h:100,z:0,text:'Level',action:{hostId:'h',connectionId:'c',definitionId:'level',options:{channel:1,level:0}},parameter:'level',min:-60,max:10,step:.1}}}
describe('channel templates',()=>{
 it('generates independent channels without changing gain',()=>{const result=generateChannels(strip,2,3,[{path:'controls.fader.action.options.channel',mode:'number',pattern:'{ch}'}]);expect(result.map(s=>s.controls.fader?.action.options.channel)).toEqual([2,3,4]);expect(result.map(s=>s.controls.fader?.action.options.level)).toEqual([0,0,0]);expect(new Set(result.map(s=>s.id)).size).toBe(3)})
 it('rejects unrelated geometry substitutions',()=>expect(()=>generateChannels(strip,2,1,[{path:'x',mode:'number',pattern:'{ch}'}])).toThrow())
 it('round trips widget geometry with new identity',()=>{const [e]=importTemplate(exportTemplate([strip],'one'),50,60);expect([e.x,e.y,e.type]).toEqual([50,60,'nativeChannelStrip']);expect(e.id).not.toBe(strip.id)})
})
