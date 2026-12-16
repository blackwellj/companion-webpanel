import { useState } from 'react'
import type { Panel, AnyElement } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'
import { downloadTemplate, importTemplate, remapTemplateHosts, templateHostIds, templatePlacement } from '../../utils/widgetTemplates'

type Draft = { file: string; elements: AnyElement[]; x: number; y: number; map: Map<string,string> }
const plural = (total: number) => total === 1 ? 'widget' : 'widgets'

export function TemplateTools({ panel, selected }: { panel: Panel; selected: AnyElement[] }) {
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const add = useAppStore(s => s.addElements)
  const select = useAppStore(s => s.selectElements)
  const hosts = useAppStore(s => s.settings?.hosts)
  const announce = useAppStore(s => s.showToast)
  const active = useAppStore(s => s.activePanelId)
  const fixed = panel.canvas?.width && panel.canvas.height ? { width: panel.canvas.width, height: panel.canvas.height } : undefined
  const hostIds = draft ? templateHostIds(draft.elements) : []
  const missing = hostIds.filter(id => !hosts?.some(host => host.id === id))
  const remapped = missing.some(id => draft?.map.has(id))
  const positionValid = !!draft && Number.isFinite(draft.x) && Number.isFinite(draft.y) && draft.x >= 0 && draft.y >= 0
    && (!fixed || draft.elements.every(el => el.x + draft.x + el.w <= fixed.width && el.y + draft.y + el.h <= fixed.height))
  const overlaps = !!draft && draft.elements.some(a => panel.elements.some(b =>
    a.x + draft.x < b.x + b.w && a.x + draft.x + a.w > b.x &&
    a.y + draft.y < b.y + b.h && a.y + draft.y + a.h > b.y))
  const confirm = () => {
    if (!draft || !positionValid || missing.some(id => !draft.map.has(id))) return
    const resolved = remapTemplateHosts(draft.elements, draft.map).map(el => ({ ...el, x: el.x + draft.x, y: el.y + draft.y }))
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
        setDraft({ file: file.name, elements, x: next.x, y: next.y, map: new Map() })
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
          setDraft({ ...draft, map })
        }}>
          <option value="">Choose a Companion host</option>
          {hosts?.map(host => <option key={host.id} value={host.id}>{host.name}</option>)}
        </select>
      </label>)}
      {remapped && <small>Host names are remapped. Verify module connections, cues and variable names on the destination rig.</small>}
      <button disabled={!positionValid || missing.some(id => !draft.map.has(id))} onClick={confirm}>Place {draft.elements.length} {plural(draft.elements.length)}</button>
      <button onClick={() => setDraft(null)}>Cancel import</button>
    </div>}
  </section>
}
