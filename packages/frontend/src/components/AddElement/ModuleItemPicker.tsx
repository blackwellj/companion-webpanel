import { useEffect, useState } from 'react'
import type { ModuleVariableBinding } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'

interface Item { id: string; label: string; description?: string }
interface Catalog {
  connections: { id: string; label: string; moduleId: string; enabled: boolean }[]
  variables: Record<string, Item[]>
  actions: Record<string, Item[]>
  feedbacks: Record<string, Item[]>
}
type Kind = 'variables' | 'actions' | 'feedbacks'
const field = { background: '#121821', color: '#e9edf2', border: '1px solid #39465a', borderRadius: 5, padding: 8, width: '100%' }

export function ModuleItemPicker({ onClose, onConfirm }: { onClose: () => void; onConfirm: (binding: ModuleVariableBinding, label: string) => void }) {
  const settings = useAppStore(s => s.settings)
  const [hostId, setHost] = useState(settings?.activeHostId ?? settings?.hosts[0]?.id ?? '')
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [error, setError] = useState('')
  const [connection, setConnection] = useState('')
  const [kind, setKind] = useState<Kind>('variables')
  const [search, setSearch] = useState('')
  useEffect(() => {
    if (!hostId) return
    const controller = new AbortController()
    setCatalog(null); setError(''); setConnection('')
    fetch('/api/module-catalog?' + new URLSearchParams({ hostId }), { signal: controller.signal })
      .then(async res => { if (!res.ok) throw new Error('Unable to load module catalogue'); return res.json() as Promise<Catalog> })
      .then(data => { if (!controller.signal.aborted) { setCatalog(data); setConnection(data.connections[0]?.label ?? Object.keys(data.variables)[0] ?? '') } })
      .catch(() => { if (!controller.signal.aborted) setError('Module catalogue unavailable. Check Companion 5.1 and the HTTP API.') })
    return () => controller.abort()
  }, [hostId])
  const labels = [...new Set([...(catalog?.connections.map(c => c.label) ?? []), ...Object.keys(catalog?.variables ?? {})])]
  const id = catalog?.connections.find(c => c.label === connection)?.id ?? ''
  const items = (catalog?.[kind][kind === 'variables' ? connection : id] ?? []).filter(item =>
    (item.label + ' ' + item.id + ' ' + (item.description ?? '')).toLowerCase().includes(search.toLowerCase()))
  return <div role="dialog" aria-modal="true" aria-label="Module item picker" style={{ position: 'fixed', inset: 0, zIndex: 3000, background: '#0009', display: 'grid', placeItems: 'center', padding: 12 }}>
    <div style={{ width: 'min(560px, 100%)', maxHeight: '90vh', overflowY: 'auto', background: '#1a2030', color: '#e9edf2', border: '1px solid #39465a', padding: 16, borderRadius: 10, display: 'grid', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><strong>Select module item</strong><button onClick={onClose}>Close</button></div>
      <label>Companion host<select style={field} value={hostId} onChange={e => setHost(e.target.value)}>{settings?.hosts.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
      <label>Module connection<select style={field} value={connection} onChange={e => setConnection(e.target.value)}>{labels.map(label => <option key={label} value={label}>{label}</option>)}</select></label>
      <label>Item type<select style={field} value={kind} onChange={e => setKind(e.target.value as Kind)}><option value="variables">Variables</option><option value="actions">Actions (browse)</option><option value="feedbacks">Feedbacks (browse)</option></select></label>
      <input aria-label="Search module items" placeholder="Search module items" style={field} value={search} onChange={e => setSearch(e.target.value)} />
      {error ? <div role="alert">{error}</div> : !catalog ? <div>Loading module items…</div> : <>
        {kind !== 'variables' && <div style={{ color: '#f4bc73' }}>Catalogue preview: direct execution and feedback binding are not yet implemented.</div>}
        <div style={{ maxHeight: 320, overflowY: 'auto', display: 'grid', gap: 4 }}>
          {items.length === 0 && <div>No matching items</div>}
          {items.map(item => <button key={item.id} disabled={kind !== 'variables'} style={{ ...field, textAlign: 'left' }} onClick={() => onConfirm({ hostId, label: connection, name: item.id }, item.label)}>{item.label}<div style={{ fontSize: 11, opacity: .65 }}>{item.id}</div></button>)}
        </div>
      </>}
    </div>
  </div>
}
