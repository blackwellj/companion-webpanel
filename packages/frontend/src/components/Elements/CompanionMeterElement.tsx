import { useEffect, useState } from 'react'
import { defaultLayerFor, type MeterElement } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'

/** Accept a plain numeric value or a single value labelled dB/dBFS. */
export function parseMeterDb(text: string | undefined): number | undefined {
  const normalized = text?.trim().replace(/\u2212/g, '-')
  if (!normalized) return undefined
  const number = '[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)|-(?:inf(?:inity)?|∞)'
  const plain = normalized.match(new RegExp('^(' + number + ')$', 'i'))
  const labelled = [...normalized.matchAll(new RegExp('(?<![\\w.+-])(' + number + ')\\s*dB(?:FS)?\\b', 'gi'))]
  const value = plain?.[1] ?? (labelled.length === 1 ? labelled[0][1] : undefined)
  if (!value) return undefined
  if (/^-(?:inf(?:inity)?|∞)$/i.test(value)) return -Infinity
  const db = Number(value)
  return Number.isFinite(db) ? db : undefined
}

export function CompanionMeterElement({ element, isContained }: { element: MeterElement; isContained: boolean }) {
  const { ref } = element.source
  const text = useAppStore(s => s.getButtonState(ref.hostId, ref.page, ref.row, ref.col)?.text)
  const connected = useAppStore(s => s.getSessionStatus(ref.hostId) === 'connected')
  const db = connected ? parseMeterDb(text) : undefined
  const min = element.style?.min ?? -60
  const max = Math.max(min + 1, element.style?.max ?? 0)
  const hold = Math.max(0, element.style?.peakHoldMs ?? 800)
  const [peak, setPeak] = useState<{ value: number; expires: number }>()
  const pct = (value: number) => Math.min(100, Math.max(0, (value - min) / (max - min) * 100))

  useEffect(() => {
    setPeak(undefined)
  }, [ref.hostId, ref.page, ref.row, ref.col])
  useEffect(() => {
    if (db === undefined || !hold) {
      if (peak !== undefined) setPeak(undefined)
      return
    }
    if (!peak || db > peak.value) {
      setPeak({ value: db, expires: Date.now() + hold })
      return
    }
    if (db === peak.value) return
    const timer = setTimeout(() => setPeak({ value: db, expires: Date.now() + hold }), Math.max(0, peak.expires - Date.now()))
    return () => clearTimeout(timer)
  }, [db, hold, peak])

  const zones = [...(element.style?.zones ?? [{ to: -18, color: '#29c97e' }, { to: -6, color: '#efbe3d' }, { to: max, color: '#f35656' }])]
    .sort((a, b) => a.to - b.to)
  const reason = !connected ? 'Companion link unavailable' : text?.trim() ? 'Source does not report a dB level' : 'Waiting for level feedback'
  const textValue = db === undefined ? 'No level data: ' + reason : db === -Infinity ? '−∞ dB' : db.toFixed(1) + ' dB'
  const parts = [...zones, { to: max, color: zones[zones.length - 1]?.color ?? '#29c97e' }]
  const fill = db === undefined ? 0 : pct(db)
  return (
    <div
      role={db === undefined ? 'img' : 'meter'} aria-label={db === undefined ? 'Meter: no level data' : 'Companion audio level'}
      aria-valuemin={db === undefined ? undefined : min} aria-valuemax={db === undefined ? undefined : max}
      aria-valuenow={db === undefined ? undefined : Math.min(max, Math.max(min, db))} aria-valuetext={db===undefined?undefined:textValue}
      aria-description={db===undefined?reason:undefined}
      title={textValue}
      style={{
        position: isContained ? 'relative' : 'absolute',
        left: isContained ? undefined : element.x, top: isContained ? undefined : element.y,
        width: isContained ? '100%' : element.w, height: isContained ? '100%' : element.h,
        border: '1px solid #2b3443', background: '#10151d', borderRadius: 3, overflow: 'hidden', boxSizing: 'border-box',
        zIndex: isContained ? undefined : (element.layer ?? defaultLayerFor(element.type)) * 1000 + (element.z ?? 0) + 100,
        pointerEvents: isContained ? 'none' : undefined,
      }}
    >
      {parts.map((zone, i) => {
        const bottom = i === 0 ? 0 : pct(parts[i - 1].to)
        const height = Math.max(0, Math.min(fill, pct(zone.to)) - bottom)
        return height > 0 && <div key={i} style={{ position: 'absolute', insetInline: 0, bottom: bottom + '%', height: height + '%', background: zone.color }} />
      })}
      {db !== undefined && peak !== undefined && hold > 0 && (
        <div style={{ position: 'absolute', insetInline: 0, bottom: 'min(calc(100% - 2px), ' + pct(peak.value) + '%)', height: 2, background: '#e9edf2' }} />
      )}
      {db === undefined && <div aria-hidden style={{position:'absolute',inset:0,display:'grid',placeContent:'center',gap:3,textAlign:'center',padding:2,color:'#b7c3d1',fontSize:12,lineHeight:1.12}}><span>No level</span>{element.w>=72 && <span style={{fontSize:11}}>{reason}</span>}</div>}
    </div>
  )
}
