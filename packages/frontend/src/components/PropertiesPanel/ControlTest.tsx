import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { STRIP_SLOTS, stripControl, type AnyElement, type ModuleActionElement, type ModuleInputElement } from '@cwp/shared'
import { getSettingsRevision } from '../../api/useSettings'
import { selectDirty, useAppStore } from '../../store/useAppStore'

type BoundModule = ModuleActionElement | ModuleInputElement
type Reading = string | boolean | null

function supportsInspection(element: AnyElement) {
  return ['companionButton','moduleAction','moduleInput','nativeChannelStrip','virtualCompanionDeck','channelStrip','label','meter'].includes(element.type)
}

function boundedValue(el: BoundModule | undefined, raw: string): string | number | undefined {
  if (el?.type !== 'moduleInput') return undefined
  if (el.inputKind === 'text') return raw.length <= 2048 ? raw : undefined
  if (!raw.trim()) return undefined
  const value = Number(raw)
  return Number.isFinite(value) && value >= el.min && value <= el.max ? value : undefined
}

function formatReading(value: Reading): string {
  if (value === null) return 'Unavailable or not configured'
  if (typeof value === 'boolean') return value ? 'True' : 'False'
  return value || '(empty)'
}

export function ControlTestButton({ element, panelId }: { element: AnyElement; panelId: string }) {
  const mode = useAppStore(s => s.mode)
  const locked = useAppStore(s => s.locked)
  const role = useAppStore(s => s.accessRole)
  const [open, setOpen] = useState(false)
  useEffect(() => { if (mode !== 'edit' || locked || role === 'operator') setOpen(false) }, [mode, locked, role])
  if (mode !== 'edit' || locked || role === 'operator' || !supportsInspection(element)) return null
  return <div style={{ borderTop: '1px solid #40516a', paddingTop: 8 }}>
    <button type="button" onClick={() => setOpen(true)}>Test this control</button>
    {open && <ControlTestDialog element={element} panelId={panelId} onClose={() => setOpen(false)}/>}
  </div>
}

function ControlTestDialog({element, panelId, onClose}: {element: AnyElement; panelId: string; onClose: () => void}) {
  const dirty = useAppStore(selectDirty)
  const hosts = useAppStore(s => s.settings?.hosts)
  const ordinaryStatus = useAppStore(s => s.sessionStatus)
  const virtualStatus = useAppStore(s => s.virtualSessionStatus)
  const [slot, setSlot] = useState('')
  const [keyIndex, setKeyIndex] = useState<number | undefined>()
  const [raw, setRaw] = useState('')
  const [argsConfirmed, setArgsConfirmed] = useState(false)
  const [summary, setSummary] = useState('')
  const [feedback, setFeedback] = useState<string | undefined>()
  const [before, setBefore] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const controller = useRef(new AbortController())
  useEffect(() => {
    const current = new AbortController()
    controller.current = current
    return () => current.abort()
  }, [])
  const module = element.type === 'moduleAction' || element.type === 'moduleInput' ? element :
    element.type === 'nativeChannelStrip' ? stripControl(element, slot) : undefined
  const cue = element.type === 'companionButton' || element.type === 'meter' ? element.type === 'meter' ? element.source.ref : element.ref :
    element.type === 'channelStrip' ? slot === 'main' ? element.refs.button.ref : slot === 'solo' ? element.refs.solo : undefined : undefined
  const isDeck = element.type === 'virtualCompanionDeck'
  const variable = module?.type === 'moduleInput' ? module.readback : element.type === 'label' ? element.variable : undefined
  const hostId = module?.action.hostId ?? cue?.hostId ?? (isDeck ? element.hostId : variable?.hostId)
  const host = hosts?.find(item => item.id === hostId)
  const feedbackHost = module?.type === 'moduleAction' ? hosts?.find(item => item.id === module.feedback?.hostId) :
    variable ? hosts?.find(item => item.id === variable.hostId) : undefined
  const keySelected = isDeck && keyIndex !== undefined && keyIndex >= 0 && keyIndex < element.grid.cols * element.grid.rows
  const testable = !!module || (!!cue && element.type !== 'meter') || keySelected
  const available = !!host && (isDeck ? virtualStatus[element.deviceId] === 'connected' : cue ? ordinaryStatus[host.id] === 'connected' : true)
  const canRead = !!host && (isDeck ? keySelected : !!cue || !!feedbackHost)
  const value = boundedValue(module, raw)
  const valueValid = module?.type !== 'moduleInput' || value !== undefined
  const invalidReason = dirty || !getSettingsRevision() ? 'Save the panel before testing the configured control.' :
    !testable ? 'Choose an assigned control to send, or read feedback only.' :
    !available ? 'The selected Companion binding is unavailable.' :
    !valueValid ? 'Enter a value within the configured range.' : undefined

  async function read(signal: AbortSignal): Promise<Reading> {
    try {
      const state = useAppStore.getState()
      if (cue || (isDeck && keyIndex !== undefined)) {
        const keyState = cue && state.sessionStatus[cue.hostId] === 'connected' ? state.getButtonState(cue.hostId, cue.page, cue.row, cue.col) :
          isDeck && keyIndex !== undefined && state.virtualSessionStatus[element.deviceId] === 'connected' ? state.getVirtualKeyState(element.deviceId, keyIndex) : undefined
        if (!keyState) return null
        const parts = [keyState.text, keyState.bgColor].filter(Boolean)
        return parts.length ? parts.join(' · ') : null
      }
      if (module?.type === 'moduleAction' && module.feedback && feedbackHost) {
        const qs = new URLSearchParams({panelId, elementId: element.id, ...(slot ? {slot} : {})})
        const res = await fetch('/api/module-feedback?' + qs, {signal, cache:'no-store'})
        const observed = res.ok ? (await res.json()).value : null
        return typeof observed === 'boolean' ? observed : null
      }
      if (variable && feedbackHost) {
        const qs = new URLSearchParams({ bindings: JSON.stringify([variable]) })
        const res = await fetch('/api/module-values?' + qs, {signal, cache:'no-store'})
        const observed = res.ok ? (await res.json()).values?.[0] : null
        return typeof observed === 'string' ? observed : null
      }
      return null
    } catch { return null }
  }

  async function run(send: boolean) {
    if (pending.current) return
    const state = useAppStore.getState()
    const revision = getSettingsRevision()
    if (state.mode !== 'edit' || state.locked || state.accessRole === 'operator' || state.activePanelId !== panelId ||
        !state.selectedIds.has(element.id)) return
    if (send && (invalidReason || selectDirty(state) || !argsConfirmed || !revision)) return
    pending.current = true; setBusy(true); setBefore(undefined); setFeedback(undefined)
    setSummary(send ? 'Reading baseline feedback…' : 'Reading feedback…')
    const alive = controller.current.signal
    const signal = AbortSignal.any([alive, AbortSignal.timeout(12000)])
    let attempted = false
    try {
      const baseline = await read(signal)
      if (signal.aborted) throw Error('Timed out reading feedback. No further command was sent.')
      if (!send) {
        setFeedback(formatReading(baseline)); setSummary('Read only. No command sent.'); return
      }
      setBefore(formatReading(baseline))
      const latest = useAppStore.getState()
      if (latest.mode !== 'edit' || latest.locked || latest.accessRole === 'operator' || latest.activePanelId !== panelId ||
          !latest.selectedIds.has(element.id) || selectDirty(latest) || revision !== getSettingsRevision()) {
        setSummary('Selection or saved settings changed. No command sent.'); return
      }
      if (module?.type === 'moduleInput' && module.requireReadback && baseline === null) {
        setSummary('Required readback is unavailable. No command sent.'); return
      }
      setSummary('Sending the confirmed test command…')
      attempted = true
      const res = await fetch('/api/control-test', {method:'POST', signal, headers:{ 'Content-Type':'application/json', 'If-Match': revision! },
        body: JSON.stringify({panelId, elementId:element.id, ...(slot ? {slot} : {}), ...(keySelected ? {keyIndex} : {}), ...(value === undefined ? {} : {value})})})
      const reply = await res.json()
      if (!res.ok) throw new Error(reply.error ?? 'Test command could not be sent')
      const ack = reply.status === 'accepted' ? 'Accepted by Companion; this does not confirm equipment state.' :
        'Cue press and release sent to Companion; no cue acknowledgement is available.'
      setSummary(ack)
      if (!canRead) { setFeedback('No feedback source configured'); return }
      let after: Reading = null
      for (let i=0; i<4 && !signal.aborted; i++) {
        await new Promise(resolve => setTimeout(resolve, 240))
        if (signal.aborted) break
        after = await read(signal)
        if (after !== null && baseline !== null && after !== baseline) break
      }
      if (!alive.aborted) setFeedback(after === null ? 'Unavailable after test' :
        formatReading(after) + (baseline === null ? ' (no baseline; change not established)' :
          after === baseline ? ' (unchanged; outcome not confirmed)' : ' (changed since baseline; verify the equipment if needed)'))
    } catch (e) {
      if (!alive.aborted) setSummary(attempted && signal.aborted ? 'Test response timed out. Check the equipment before trying again.' : e instanceof Error ? e.message : 'Test unavailable')
    } finally {
      pending.current = false
      if (!alive.aborted) { setBusy(false); setArgsConfirmed(false) }
    }
  }

  function reset() { setRaw(''); setSummary(''); setFeedback(undefined); setBefore(undefined); setArgsConfirmed(false) }
  return createPortal(
    <div style={{position:'fixed', inset:0, zIndex:9000, background:'#0009', display:'grid', placeItems:'center', padding:12}}>
      <section role="dialog" aria-modal="true" aria-label="Test this control" onKeyDown={e => {
        e.stopPropagation()
        if (e.key === 'Escape' && !busy) { onClose(); return }
        if (e.key !== 'Tab') return
        const all = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled)')]
        if (!all.length) { e.preventDefault(); return }
        const first = all[0], last = all[all.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }} style={{width:'min(460px, 100%)', maxHeight:'90vh', overflow:'auto', display:'grid', gap:10, color:'#eef3f9', background:'#1b2535', border:'1px solid #7289a8', borderRadius:10, padding:16}}>
        <header style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
          <strong>Test this control</strong><button type="button" autoFocus onClick={onClose} disabled={busy}>Close</button>
        </header>
        <p>Opening this window sends nothing. Run only on a rehearsal setup or when it is safe to operate the connected equipment.</p>
        {element.type === 'nativeChannelStrip' && <label>Strip control <select value={slot} disabled={busy} onChange={e=>{setSlot(e.target.value);reset()}}>
          <option value="">Choose an assigned control</option>
          {STRIP_SLOTS.filter(s => !!stripControl(element, s)).map(s => <option key={s} value={s}>{stripControl(element,s)?.text || s} ({s})</option>)}
        </select></label>}
        {element.type === 'channelStrip' && <label>Strip control <select value={slot} disabled={busy} onChange={e=>{setSlot(e.target.value);reset()}}>
          <option value="">Choose a Companion cue</option><option value="main">Main cue</option>{element.refs.solo && <option value="solo">Solo cue</option>}
        </select></label>}
        {isDeck && <label>Deck key <select value={keyIndex ?? ''} disabled={busy} onChange={e=>{setKeyIndex(e.target.value === '' ? undefined : Number(e.target.value));reset()}}>
          <option value="">Choose a key</option>
          {Array.from({length: Math.min(256, element.grid.cols * element.grid.rows)},(_,i)=><option key={i} value={i}>Key {i+1}</option>)}
        </select></label>}
        <dl style={{margin:0}}>
          <dt><strong>Configured binding</strong></dt>
          <dd>{host ? host.name : hostId ? 'Host not found' : 'No binding selected'}
            {cue ? ` · Page ${cue.page}, row ${cue.row + 1}, column ${cue.col + 1}` : ''}
            {module ? ` · ${module.action.connectionId} / ${module.action.definitionId}` : ''}
            {isDeck && keySelected ? ` · ${element.surfaceName}, key ${keyIndex! + 1}` : ''}
          </dd>
          {module && <dd style={{overflowWrap:'anywhere'}}>
            {module.type === 'moduleInput' ? `Input parameter: ${module.parameter}` : 'Saved action options'}
            {Object.entries(module.action.options)
              .filter(([name]) => (module.type !== 'moduleInput' || name !== module.parameter) && !/password|secret|token|credential|key/i.test(name))
              .map(([name,value]) => <div key={name}>{name}: {String(value).slice(0,120)}</div>)}
          </dd>}
          <dt><strong>Feedback source</strong></dt>
          <dd>{variable ? `${feedbackHost?.name ?? 'Host not found'} · ${variable.label}:${variable.name}` : cue || keySelected ? 'Companion key text and colour, not equipment confirmation' : module?.type === 'moduleAction' && module.feedback ? `${feedbackHost?.name ?? 'Host not found'} · ${module.feedback.definitionId}` : 'Not assigned'}</dd>
        </dl>
        {module?.type === 'moduleInput' && <label>Test value {module.inputKind === 'fader' && `(${module.min}–${module.max})`} <input aria-label="Test value" type={module.inputKind === 'fader' ? 'number' : 'text'} value={raw}
          min={module.inputKind === 'fader' ? module.min : undefined} max={module.inputKind === 'fader' ? module.max : undefined}
          step={module.inputKind === 'fader' ? module.step : undefined} maxLength={2048} disabled={busy}
          onChange={e=>{setRaw(e.target.value);setArgsConfirmed(false)}} /></label>}
        {invalidReason && <div>{invalidReason}</div>}
        <button type="button" disabled={busy || !canRead || dirty} onClick={()=>void run(false)}>Read feedback only</button>
        {testable && <><label><input type="checkbox" disabled={busy || !!invalidReason} checked={argsConfirmed} onChange={e=>setArgsConfirmed(e.target.checked)}/> I am ready to send this test command.</label>
          <button type="button" disabled={busy || !!invalidReason || !argsConfirmed} onClick={()=>void run(true)}>Send test command</button></>}
        <div role="status" aria-live="polite">{summary && <div><strong>Dispatch:</strong> {summary}</div>}
          {before !== undefined && <div><strong>Before:</strong> {before}</div>}
          {feedback !== undefined && <div><strong>Observed feedback:</strong> {feedback}</div>}
        </div>
      </section>
    </div>,document.body)
}
