import { useEffect, useId, useState } from 'react'
import type { ModuleVariableBinding } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'

interface VariableItem { id: string; label: string }
interface Catalog {
  variables: Record<string, VariableItem[]>
  actions: Record<string, { id: string; options?: { id: string }[] }[]>
}
const field = { background: '#121821', color: '#e9edf2', border: '1px solid #52617a', borderRadius: 5, padding: 8, width: '100%', boxSizing: 'border-box' as const }

export function CustomVariablePicker({ onClose, onConfirm }: {
  onClose: () => void
  onConfirm: (binding: ModuleVariableBinding, label: string) => void
}) {
  const titleId = useId()
  const settings = useAppStore(s => s.settings)
  const hosts = settings?.hosts ?? []
  const [chosenHost, setChosenHost] = useState('')
  const hostId = [chosenHost, settings?.activeHostId].find(id => hosts.some(host => host.id === id)) ?? hosts[0]?.id ?? ''
  const [results, setResults] = useState<{ hostId: string; catalog?: Catalog; error?: string }>()
  const [selection, setSelection] = useState('')
  const [search, setSearch] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!hostId) return
    const controller = new AbortController()
    fetch('/api/module-catalog?' + new URLSearchParams({ hostId }), { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw Error('Catalogue unavailable')
        const catalog = await response.json() as Catalog
        if (!catalog?.variables || !catalog.actions) throw Error('Invalid catalogue')
        if (!controller.signal.aborted) setResults({ hostId, catalog })
      })
      .catch(() => {
        if (!controller.signal.aborted) setResults({ hostId, error: 'Could not load Companion custom variables. Check the host and its HTTP API.' })
      })
    return () => controller.abort()
  }, [hostId, retry])
  const result = results?.hostId === hostId ? results : undefined
  const setter = result?.catalog?.actions.internal?.find(item => item.id === 'custom_variable_set_value')
  const supportsWrite = !!setter && ['name', 'create', 'value'].every(option => setter.options?.some(o => o.id === option))
  const variables = (result?.catalog?.variables.custom ?? []).filter(variable => variable.id && variable.id !== '.' && variable.id !== '..')
  const visible = variables.filter(item => (item.label + ' ' + item.id).toLowerCase().includes(search.trim().toLowerCase()))
  const selected = visible.find(item => item.id === selection)
  return <div role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose() }
  }} style={{ position: 'fixed', inset: 0, zIndex: 3000, background: '#0009', display: 'grid', placeItems: 'center', padding: 12 }}>
    <section style={{ width: 'min(520px, 100%)', maxHeight: '90vh', overflow: 'auto', boxSizing: 'border-box', background: '#1a2030', color: '#e9edf2', border: '1px solid #39465a', borderRadius: 10, padding: 16, display: 'grid', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <strong id={titleId}>Choose custom variable</strong>
        <button type="button" onClick={onClose}>Cancel</button>
      </div>
      <div>Pick an existing Companion custom variable. Sidekick adds an input and a separate live value so you can check what Companion reports after Send.</div>
      {!hostId ? <div role="status">No Companion host configured. Add one in Host Manager, then try again.</div> : <>
        {hosts.length > 1 && <label>Companion host<select style={field} value={hostId} onChange={event => {
          setChosenHost(event.target.value); setSelection(''); setSearch('')
        }}>{hosts.map(host => <option key={host.id} value={host.id}>{host.name}</option>)}</select></label>}
        {result?.error ? <div role="alert">{result.error} <button type="button" onClick={() => { setResults(undefined); setRetry(n => n + 1) }}>Retry</button></div>
          : !result?.catalog ? <div role="status">Loading custom variables…</div>
          : !supportsWrite ? <div role="alert">This Companion host does not expose the compatible custom-variable write action. You can still use Live value to display a variable.</div>
          : !variables.length ? <div role="status">No custom variables found. Create a custom variable in Companion, then refresh. <button type="button" onClick={() => { setResults(undefined); setRetry(n => n + 1) }}>Refresh</button></div>
          : <>
            <input aria-label="Search custom variables" placeholder="Search custom variables" style={field} autoFocus value={search} onChange={event => setSearch(event.target.value)} />
            <div style={{ display: 'grid', gap: 4, maxHeight: 240, overflowY: 'auto' }}>
              {!visible.length && <div>No matching custom variables.</div>}
              {visible.map(item => <button type="button" key={item.id} aria-pressed={selection === item.id} style={{ ...field, textAlign: 'left', borderColor: selection === item.id ? '#6caeff' : '#52617a' }} onClick={() => setSelection(item.id)}>
                {item.label}{item.label !== item.id && <small style={{ display: 'block' }}>{item.id}</small>}
              </button>)}
            </div>
            <button type="button" disabled={!selected} onClick={() => {
              if (selected && supportsWrite) onConfirm({ hostId, label: 'custom', name: selected.id }, selected.label)
            }}>Add variable editor</button>
          </>}
      </>}
      <small>Save the panel, then switch to View to send a value. Existing variables are used; this does not create a new user variable.</small>
    </section>
  </div>
}
