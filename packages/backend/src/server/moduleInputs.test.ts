import {describe,it,expect} from 'vitest'
import {inputValue,inputName} from './moduleInputs'
import type {ModuleInputElement} from '@cwp/shared'
const el:ModuleInputElement={id:'a',type:'moduleInput',inputKind:'fader',x:0,y:0,w:100,h:100,z:0,text:'Fader',action:{hostId:'host',connectionId:'internal',definitionId:'level',options:{level:0}},parameter:'level',min:-60,max:10,step:1}
describe('native input validation',()=>{
 it('rejects non-finite and out-of-range input',()=>{expect(inputValue(el,-20)).toBe(-20);for(const n of [NaN,Infinity,-61,11,'1'])expect(()=>inputValue(el,n)).toThrow()})
 it('validates text and preserves empty strings',()=>{const e={...el,inputKind:'text' as const};expect(inputValue(e,'')).toBe('');expect(()=>inputValue(e,'a'.repeat(2049))).toThrow()})
 it('uses stable per-widget names',()=>{expect(inputName(el.action,'level','a')).toBe(inputName(el.action,'level','a'));expect(inputName(el.action,'level','a')).not.toBe(inputName(el.action,'level','b'))})
})
