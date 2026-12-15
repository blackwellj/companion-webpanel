import {describe,it,expect} from 'vitest'
import {normalizeCrop,mediaCropStyle,DEFAULT_CROP} from './mediaCrop'
describe('embedded page crop',()=>{
 it('keeps existing widgets unchanged',()=>{expect(normalizeCrop()).toEqual(DEFAULT_CROP);expect(mediaCropStyle().width).toBe('calc(100% + 0px)')})
 it('expands the viewport and offsets the cropped edges',()=>{const s=mediaCropStyle({left:100,right:20,top:40,bottom:10,zoom:200});expect(s.width).toBe('calc(50% + 120px)');expect(s.height).toBe('calc(50% + 50px)');expect(s.transform).toBe('translate(-200px, -80px) scale(2)')})
 it('clamps malformed or excessive values',()=>{expect(normalizeCrop({left:-3,right:99999,top:NaN,bottom:Infinity,zoom:0})).toEqual({left:0,right:4096,top:0,bottom:0,zoom:25})})
})
