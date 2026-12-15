import { useState } from 'react'
import type { MeterElement } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'
import { NumericInput } from './NumericInput'
import { CompanionButtonPickerDialog } from '../AddElement/CompanionButtonPickerDialog'

export function CompanionMeterProps({ element, panelId }: { element: MeterElement; panelId: string }) {
  const [bindingOpen, setBindingOpen] = useState(false)
  const hosts = useAppStore(s => s.settings?.hosts)
  const status = useAppStore(s => s.sessionStatus)
  const update = useAppStore(s => s.updateElement)
  const { ref } = element.source
  const host = hosts?.find(h => h.id === ref.hostId)
  const connected = host !== undefined && status[host.id] === 'connected'
  const availableHost = (connected ? host : undefined) ?? hosts?.find(h => status[h.id] === 'connected')
  const min = element.style?.min ?? -60
  const max = element.style?.max ?? 0
  const setStyle = (patch: Partial<NonNullable<MeterElement['style']>>) => {
    update(panelId, element.id, { style: { ...element.style, ...patch } })
  }

  return (
    <section style={{ color: '#e9edf2', fontSize: 13 }}>
      <strong>Companion level meter</strong>
      <p>Reads a level in dB from a Companion button’s text. It does not press the button or read the mixer directly.</p>
      <p>{host?.name ?? ref.hostId} · Page {ref.page} · Row {ref.row} / Column {ref.col}</p>
      <button type="button" disabled={Boolean(element.locked || !availableHost)} onClick={() => setBindingOpen(true)}>
        {availableHost ? 'Change source' : 'No connected Companion host'}
      </button>
      <fieldset disabled={!!element.locked} style={{ border: 0, margin: '10px 0 0', padding: 0 }}>
        <NumericInput label="Minimum dB" value={min} max={max - 1} onChange={v => setStyle({ min: v })} compact />
        <NumericInput label="Maximum dB" value={max} min={min + 1} onChange={v => setStyle({ max: v })} compact />
        <NumericInput label="Peak hold (ms)" value={element.style?.peakHoldMs ?? 800} min={0} max={60_000} onChange={v => setStyle({ peakHoldMs: v })} compact />
      </fieldset>
      {bindingOpen && availableHost && !element.locked && (
        <CompanionButtonPickerDialog
          singleButton
          confirmLabel="Use as meter source"
          initialRef={connected ? ref : { hostId: availableHost.id }}
          initialGridCols={availableHost.gridCols}
          initialGridRows={availableHost.gridRows}
          onClose={() => setBindingOpen(false)}
          onConfirm={refs => {
            if (refs.length !== 1) return
            update(panelId, element.id, { source: { ...element.source, ref: refs[0] } })
            setBindingOpen(false)
          }}
        />
      )}
    </section>
  )
}
