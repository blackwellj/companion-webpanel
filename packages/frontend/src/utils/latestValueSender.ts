/** Leading dispatch, latest-value coalescing, trailing delivery, no automatic replay after errors. */
export class LatestValueSender<T> {
  private pending: T | undefined
  private inFlight = false
  private timer: ReturnType<typeof setTimeout> | undefined
  private lastStart = -Infinity
  private disposed = false
  constructor(private readonly send: (value:T)=>Promise<void>, private readonly interval=50, private readonly onError:(error:unknown)=>void=()=>{}) {}
  push(value:T) {
    if(this.disposed)return
    this.pending=value
    this.pump()
  }
  get busy() { return this.inFlight || this.pending!==undefined }
  private pump() {
    if(this.disposed||this.inFlight||this.pending===undefined||this.timer!==undefined)return
    const delay=Math.max(0,this.interval-(Date.now()-this.lastStart))
    if(delay>0){this.timer=setTimeout(()=>{this.timer=undefined;this.pump()},delay);return}
    const value=this.pending
    this.pending=undefined;this.inFlight=true;this.lastStart=Date.now()
    void Promise.resolve().then(()=>this.send(value)).catch(error=>{this.pending=undefined;if(!this.disposed)this.onError(error)}).finally(()=>{this.inFlight=false;this.pump()})
  }
  dispose(){this.disposed=true;this.pending=undefined;if(this.timer!==undefined)clearTimeout(this.timer);this.timer=undefined}
}
