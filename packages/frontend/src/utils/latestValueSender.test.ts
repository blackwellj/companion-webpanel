import { describe,it,expect,vi } from 'vitest'
import { LatestValueSender } from './latestValueSender'
describe('continuous fader dispatcher',()=>{
 it('coalesces rapid movement and delivers the final value',async()=>{
  vi.useFakeTimers()
  try{
   const send=vi.fn(async (_n:number)=>{})
   const queue=new LatestValueSender(send,50)
   queue.push(1);queue.push(2);queue.push(3)
   await vi.advanceTimersByTimeAsync(50)
   expect(send.mock.calls.map(c=>c[0])).toEqual([1,3])
   queue.dispose()
  }finally{vi.useRealTimers()}
 })
 it('never sends a queued value after disposal',async()=>{
  vi.useFakeTimers()
  try{
   const send=vi.fn(async (_n:number)=>{})
   const queue=new LatestValueSender(send,50)
   queue.push(1);queue.push(2);queue.dispose()
   await vi.advanceTimersByTimeAsync(200)
   expect(send).toHaveBeenCalledTimes(1)
  }finally{vi.useRealTimers()}
 })
})
