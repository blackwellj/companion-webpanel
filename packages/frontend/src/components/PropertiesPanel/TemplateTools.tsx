import { useEffect, useState } from 'react'
import type { Panel, AnyElement } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'
import { downloadTemplate, importTemplate, remapTemplateHosts, templateConnectionKey, templateConnections, templateHostIds, templatePlacement } from '../../utils/widgetTemplates'

type Draft = { file: string; elements: AnyElement[]; x: number; y: number; map: Map<string,string>; connections: Map<string,string> }
type ListedConnection = { id: string; label: string; enabled: boolean }
const plural = (total: number) => total === 1 ? 'widget' : 'widgets'

export function TemplateTools({ panel, selected }: { panel: Panel; selected: AnyElement[] }) {
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [catalogs, setCatalogs] = useState<{ key: string; byHost: Record<string, ListedConnection[] | null> }>({ key: '', byHost: {} })
  const [retry, setRetry] = useState(0)
  const add = useAppStore(s => s.addElements)
  const select = useAppStore(s => s.selectElements)
  const hosts = useAppStore(s => s.settings?.hosts)
  const announce = useAppStore(s => s.showToast)
  const active = useAppStore(s => s.activePanelId)
  const fixed = panel.canvas?.width && panel.canvas.height ? { width: panel.canvas.width, height: panel.canvas.height } : undefined
  const hostIds = draft ? templateHostIds(draft.elements) : []
  const missing = hostIds.filter(id => !hosts?.some(host => host.id === id))
  const remapped = missing.some(id => draft?.map.has(id))
  const moved = draft ? templateConnections(draft.elements).flatMap(connection => {
    const destination = draft.map.get(connection.hostId)
    return destination && destination !== connection.hostId ? [{ ...connection, destination,
      key: templateConnectionKey(connection.hostId, connection.connectionId) }] : []
  }) : []
  const catalogKey = JSON.stringify([...new Set(moved.map(item => item.destination))].sort())
  const loaded = catalogs.key === catalogKey ? catalogs.byHost : {}
  const pendingConnection = moved.some(item => !loaded[item.destination]?.some(connection => connection.enabled && connection.id === draft?.connections.get(item.key)))
  useEffect(() => {
    const ids = JSON.parse(catalogKey) as string[]
    if (!ids.length) return
    const abort = new AbortController()
    const timer = setTimeout(() => abort.abort(), 7000)
    let current = true
    setCatalogs({ key: catalogKey, byHost: {} })
    void Promise.all(ids.map(async id => {
      try {
        const response = await fetch('/api/module-catalog?' + new URLSearchParams({ hostId: id }), { signal: abort.signal })
        if (!response.ok) return [id, null] as const
        const data = await response.json() as { connections?: ListedConnection[] }
        return [id, Array.isArray(data.connections) ? data.connections : null] as const
      } catch { return [id, null] as const }
    })).then(entries => { if (current) setCatalogs({ key: catalogKey, byHost: Object.fromEntries(entries) }) })
    return () => { current = false; clearTimeout(timer); abort.abort() }
  }, [catalogKey, retry])
  const positionValid = !!draft && Number.isFinite(draft.x) && Number.isFinite(draft.y) && draft.x >= 0 && draft.y >= 0
    && (!fixed || draft.elements.every(el => el.x + draft.x + el.w <= fixed.width && el.y + draft.y + el.h <= fixed.height))
  const overlaps = !!draft && draft.elements.some(a => panel.elements.some(b =>
    a.x + draft.x < b.x + b.w && a.x + draft.x + a.w > b.x &&
    a.y + draft.y < b.y + b.h && a.y + draft.y + a.h > b.y))
  const confirm = () => {
    if (!draft || !positionValid || pendingConnection || missing.some(id => !hosts?.some(host => host.id === draft.map.get(id)))) return
    const resolved = remapTemplateHosts(draft.elements, draft.map, draft.connections).map(el => ({ ...el, x: el.x + draft.x, y: el.y + draft.y }))
    add(panel.id, resolved)
    select(resolved.map(el => el.id))
    announce({ kind: 'info', text: `Placed ${resolved.length} ${plural(resolved.length)}. Save to keep the template or Undo to remove it.` })
    setDraft(null)
  }
  return <section style={{ display: 'grid', gap: 7, borderTop: '1px solid #45566a', paddingTop: 8 }}>
    <strong>Reusable templates</strong>
    <button disabled={!selected.length} onClick={() => downloadTemplate(selected, 'widgets')}>Export selected widgets</button>
    <button disabled={!panel.elements.length} onClick={() => downloadTemplate(panel.elements, panel.name)}>Export control surface</button>
    <label>Import template<input type="file" accept=".json" onChange={async e => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (!file) return
      try {
        if (file.size > 2_000_000) throw new Error('Template too large')
        const elements = importTemplate(await file.text(), 0, 0)
        if (useAppStore.getState().activePanelId !== active) return
        const next = templatePlacement(panel.elements, elements, fixed)
        setDraft({ file: file.name, elements, x: next.x, y: next.y, map: new Map(), connections: new Map() })
        setError('')
      } catch (err) { setDraft(null); setError(String(err)) }
    }}/></label>
    {error && <small role="alert">{error}</small>}
    {draft && <div aria-label="Review template" role="region" style={{ display: 'grid', gap: 6, border: '1px solid #45566a', padding: 8 }}>
      <strong>Review template</strong>
      <span>{draft.file}: {draft.elements.length} {plural(draft.elements.length)}</span>
      <label>Position X <input type="number" min={0} value={Number.isNaN(draft.x) ? '' : draft.x} onChange={e => setDraft({ ...draft, x: e.target.valueAsNumber })}/></label>
      <label>Position Y <input type="number" min={0} value={Number.isNaN(draft.y) ? '' : draft.y} onChange={e => setDraft({ ...draft, y: e.target.valueAsNumber })}/></label>
      {!positionValid && <small role="status">Choose a position that fits on this canvas, or resize the canvas first.</small>}
      {overlaps && <small role="status">This position overlaps existing widgets. Change X or Y to move the group.</small>}
      {hostIds.length > 0 && <small>Review device, action and feedback bindings before putting these controls into use.</small>}
      {missing.map(id => <label key={id}>Replace missing host {id}
        <select value={draft.map.get(id) ?? ''} onChange={e => {
          const map = new Map(draft.map)
          if (e.target.value) map.set(id, e.target.value); else map.delete(id)
          const connections = new Map(draft.connections)
          for (const item of templateConnections(draft.elements).filter(connection => connection.hostId === id)) {
            connections.delete(templateConnectionKey(id, item.connectionId))
          }
          setDraft({ ...draft, map, connections })
        }}>
          <option value="">Choose a Companion host</option>
          {hosts?.map(host => <option key={host.id} value={host.id}>{host.name}</option>)}
        </select>
      </label>)}
      {moved.map(item => {
        const options = loaded[item.destination]?.filter(connection => connection.enabled) ?? []
        return <div key={item.key}>
          <label>Replace connection {item.connectionId} from {item.hostId}
            <select disabled={!options.length} value={draft.connections.get(item.key) ?? ''} onChange={e => {
              const connections = new Map(draft.connections)
              if (e.target.value) connections.set(item.key, e.target.value); else connections.delete(item.key)
              setDraft({ ...draft, connections })
            }}>
              <option value="">Choose a destination connection</option>
              {options.map(connection => <option key={connection.id} value={connection.id}>{connection.label}</option>)}
            </select>
          </label>
          {loaded[item.destination] === undefined && <small role="status">Loading destination connections.</small>}
          {loaded[item.destination] === null && <small role="alert">Could not read destination connections. <button onClick={() => setRetry(x => x + 1)}>Retry</button></small>}
          {Array.isArray(loaded[item.destination]) && !options.length && <small role="status">No enabled connections on this host.</small>}
        </div>
      })}
      {remapped && <small>Check cue coordinates, module options and variable names on the destination rig before going live.</small>}
      <button disabled={!positionValid || pendingConnection || missing.some(id => !hosts?.some(host => host.id === draft.map.get(id)))} onClick={confirm}>Place {draft.elements.length} {plural(draft.elements.length)}</button>
      <button onClick={() => setDraft(null)}>Cancel import</button>
    </div>}
  </section>
}
