import {describe,it,expect} from 'vitest'
import {eqResponse,eqX,eqFrequency} from './eqResponse'
describe('estimated EQ response',()=>{it('matches center gain',()=>expect(eqResponse(1000,[{frequency:1000,gain:6,q:1}])).toBeCloseTo(6,5));it('is flat at zero gain',()=>expect(eqResponse(200,[{frequency:1000,gain:0,q:1}])).toBeCloseTo(0));it('round trips logarithmic coordinates',()=>expect(eqFrequency(eqX(350))).toBeCloseTo(350))})
