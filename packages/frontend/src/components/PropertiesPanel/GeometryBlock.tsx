/**
 * GeometryBlock.tsx — x/y/w/h Felder für alle Element-Typen.
 * Multi-Select: gemeinsame Werte; null wenn unterschiedlich.
 */
import React from 'react'
import { useTranslation } from 'react-i18next'
import { AnyElement } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'
import { NumericInput } from './NumericInput'

interface Props { elements: AnyElement[]; panelId: string }

function commonValue(elements: AnyElement[], key: 'x' | 'y' | 'w' | 'h'): number | null {
  const vals = elements.map((el) => el[key])
  return vals.every((v) => v === vals[0]) ? vals[0] : null
}

export function GeometryBlock({ elements, panelId }: Props) {
  const { t } = useTranslation()
  const updateElementGeometry = useAppStore((s) => s.updateElementGeometry)
  const saveUndoSnapshot = useAppStore(s => s.saveUndoSnapshot)
  const updateElement = useAppStore(s => s.updateElement)
  const editable = elements.filter(el => !el.locked)
  const allLocked = editable.length === 0
  const setAll = (patch: Partial<{ x: number; y: number; w: number; h: number }>) => {
    const changes = editable.filter(el => (Object.keys(patch) as Array<keyof typeof patch>).some(key => patch[key] !== el[key]))
    saveUndoSnapshot(changes.map(el => el.id), panelId)
    for (const el of changes) updateElementGeometry(panelId, el.id, patch)
  }
  const sl: React.CSSProperties = {
    fontSize: 12, color: '#4a5568', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8,
  }
  const group: React.CSSProperties = {
    background: '#121821', borderRadius: 6, padding: '10px 10px', display: 'flex', flexDirection: 'column', gap: 8,
  }
  const row: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={sl}>{t('propertiesPanel.positionSize')}</div>
      <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
        <input type="checkbox" checked={allLocked} onChange={e => {
          const locked = e.currentTarget.checked
          for (const el of elements) updateElement(panelId, el.id, { locked })
        }} />
        Lock selected elements
      </label>
      <fieldset disabled={allLocked} style={{ ...group, border: 0, margin: 0, minWidth: 0 }}>
        <div style={row}>
          <NumericInput label="X" value={commonValue(elements, 'x') ?? 0} onChange={(v) => setAll({ x: v })} compact />
          <NumericInput label="Y" value={commonValue(elements, 'y') ?? 0} onChange={(v) => setAll({ y: v })} compact />
        </div>
        <div style={row}>
          <NumericInput label={t('propertiesPanel.width')} value={commonValue(elements, 'w') ?? 0} min={8} onChange={(v) => setAll({ w: v })} compact />
          <NumericInput label={t('propertiesPanel.height')} value={commonValue(elements, 'h') ?? 0} min={8} onChange={(v) => setAll({ h: v })} compact />
        </div>
      </fieldset>
    </div>
  )
}
