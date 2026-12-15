// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { useRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useFaderWheel } from './useFaderWheel'

function Harness({ initial, enabled = true, send }: { initial: number; enabled?: boolean; send: (n: number) => void }) {
  const current = useRef(initial)
  const [value,setValue]=useState(initial)
  const ref=useFaderWheel(enabled,current,-90,10,0.5,n=>{current.current=n;setValue(n);send(n)})
  return <input ref={ref} aria-label="Mic level" type="range" min={-90} max={10} step={0.5} value={value} disabled={!enabled} onChange={()=>{}}/>
}
function wheel(el: HTMLElement, deltaY: number, extra: WheelEventInit={}) {
  const event=new WheelEvent('wheel',{deltaY,bubbles:true,cancelable:true,...extra})
  fireEvent(el,event)
  return event.defaultPrevented
}
describe('Mixer fader wheel',()=>{
  it('moves one step per wheel event and consumes dashboard scrolling',()=>{
    const send=vi.fn()
    render(<Harness initial={-5} send={send}/>)
    const fader=screen.getByRole('slider')
    expect(wheel(fader,-120)).toBe(true)
    expect(wheel(fader,-3)).toBe(true)
    expect(wheel(fader,120)).toBe(true)
    expect(send.mock.calls).toEqual([[-4.5],[-4],[-4.5]])
  })
  it('does not dispatch at the limit, on a disabled fader, or on zoom or horizontal scroll',()=>{
    const send=vi.fn()
    const {rerender}=render(<Harness initial={10} send={send}/>)
    const fader=screen.getByRole('slider')
    expect(wheel(fader,-120)).toBe(true)
    expect(wheel(fader,-120,{ctrlKey:true})).toBe(false)
    expect(wheel(fader,1,{deltaX:30})).toBe(false)
    rerender(<Harness initial={10} enabled={false} send={send}/>)
    expect(wheel(fader,120)).toBe(false)
    expect(send).not.toHaveBeenCalled()
  })
  it('uses the next valid step after an off-grid mixer readback',()=>{
    const send=vi.fn()
    render(<Harness initial={-0.3} send={send}/>)
    expect(wheel(screen.getByRole('slider'),120)).toBe(true)
    expect(send).toHaveBeenCalledWith(-0.5)
  })
})
