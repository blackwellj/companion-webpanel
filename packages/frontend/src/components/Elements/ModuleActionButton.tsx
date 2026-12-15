import { useEffect, useRef, useState } from 'react'
import { defaultLayerFor, type ModuleActionElement } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'

export function ModuleActionButton({ element, panelId, mode, parentId, slot }: { element: ModuleActionElement; panelId: string; mode: 'view' | 'edit'; parentId?:string; slot?:string }) {
  const busy = useRef(false)
  const [feedback, setFeedback] = useState<boolean | null>(null)
  const binding = JSON.stringify(element.feedback ?? null)
  useEffect(() => {
    setFeedback(null)
    if (mode !== 'view' || binding === 'null') return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      try {
        const res = await fetch('/api/module-feedback?' + new URLSearchParams({ panelId, elementId: parentId??element.id, ...(slot?{slot}:{}) }), { signal: controller.signal })
        if (!res.ok) throw new Error('Feedback unavailable')
        const data = await res.json()
        if (!controller.signal.aborted) setFeedback(typeof data.value === 'boolean' ? data.value : null)
      } catch { if (!controller.signal.aborted) setFeedback(null) }
      if (!controller.signal.aborted) timer = setTimeout(poll, 500)
    }
    void poll()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [mode, panelId, element.id, binding,parentId,slot])
  const [status, setStatus] = useState<'idle' | 'busy' | 'accepted' | 'error'>('idle')
  const [detail, setDetail] = useState('')
  const toast = useAppStore(s => s.showToast)
  async function activate() {
    if (mode !== 'view' || busy.current) return
    busy.current = true; setStatus('busy'); setDetail('')
    try {
      const response = await fetch('/api/module-action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ panelId, elementId: parentId??element.id, ...(slot?{slot}:{}) }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? 'Action failed')
      setStatus('accepted'); setDetail('Dispatched to Companion (not equipment confirmation)')
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Action unavailable'
      setStatus('error'); setDetail(message); toast({ kind: 'error', text: message })
    } finally { busy.current = false }
  }
  return <button type="button" onClick={() => void activate()} disabled={mode === 'view' && status === 'busy'} aria-label={element.text} title={detail || element.text}
    style={{ ...((mode === 'edit'||parentId) ? { width: '100%', height: '100%' } : { position: 'absolute', left: element.x, top: element.y, width: element.w, height: element.h, zIndex: (element.layer ?? defaultLayerFor(element.type)) * 1000 + (element.z ?? 0) + 100 }),
      pointerEvents: mode === 'edit' ? 'none' : 'auto', background: feedback === true ? element.activeColor ?? '#b51c29' : element.color ?? '#29384b', color: '#fff', border: '2px solid ' + (status === 'error' ? '#d75d5d' : status === 'busy' ? '#e2b04b' : '#526981'), borderRadius: 7, fontWeight: 600, cursor: 'pointer', overflow: 'hidden', whiteSpace: 'normal', touchAction: 'manipulation' }}>
    {element.text}{element.feedback && mode === 'view' && feedback === null && <small style={{ display: 'block', opacity: .75 }}>Feedback unavailable</small>}{status === 'busy' && <small style={{ display: 'block' }}>Sending…</small>}
    {status === 'error' && <small style={{ display: 'block' }}>Failed</small>}
  </button>
}
