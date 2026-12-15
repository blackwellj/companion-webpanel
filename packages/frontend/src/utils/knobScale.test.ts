import {describe,it,expect} from 'vitest'
import {knobPosition,knobValue} from './knobScale'
import {stripDefaults} from './stripDefaults'
describe('mixer knobs',()=>{
 it('maps bipolar linear ranges around zero',()=>{expect(knobPosition(0,-15,15,false)).toBe(.5);expect(knobValue(.5,-15,15,.1,false)).toBe(0)})
 it('maps logarithmic frequency around the geometric midpoint',()=>{expect(knobValue(.5,20,20000,1,true)).toBe(632);expect(knobPosition(200,20,20000,true)).toBeCloseTo(1/3)})
 it('clamps and quantizes',()=>{expect(knobValue(2,20,20000,1,true)).toBe(20000);expect(knobValue(-2,-15,15,.1,false)).toBe(-15)})
 it('assigns independent ranges to EQ bands and pan',()=>{expect(stripDefaults('eqLowMidQ').min).toBe(.1);expect(stripDefaults('eqHighFrequency').scale).toBe('log');expect(stripDefaults('pan').max).toBe(1)})
})
