import type { HostProfile, Panel, ProductionTool } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'
import { companionLinkLabel, sidekickLinkLabel, useSidekickLink } from '../../utils/linkStatus'
import { useLiveVariable } from '../../utils/liveVariables'

type NativeStrip = Extract<Panel['elements'][number], { type: 'nativeChannelStrip' }>
type FeedbackSource = { key: string; label: string; binding: NonNullable<NativeStrip['meterLeft']> }

export function panelMeterSources(panel: Panel | undefined, hostIds: ReadonlySet<string>): FeedbackSource[] {
  return (panel?.elements ?? []).flatMap(element => {
    if (element.type !== 'nativeChannelStrip') return []
    return (['meterLeft', 'meterRight'] as const).flatMap(side => {
      const binding = element[side]
      if (!binding || !hostIds.has(binding.hostId)) return []
      const channel = side === 'meterLeft' ? (element.meterRight ? ' L' : '') : ' R'
      return [{ key: element.id + ':' + side, label: (element.text || 'Channel') + channel, binding }]
    })
  })
}

function MeterStatus({ source }: { source: FeedbackSource }) {
  const value = useLiveVariable(source.binding, true, 500)
  const available = value !== null && value.trim() !== '' && Number.isFinite(Number(value))
  return <div title={source.binding.label + ': ' + source.binding.name}>
    {source.label}: {available ? 'Value received' : 'Unavailable'}
  </div>
}

export function ProductionHealth({ element, mode }: { element: ProductionTool; mode: 'view' | 'edit' }) {
  const sidekickLink = useSidekickLink(s => s.status)
  const settings = useAppStore(s => s.settings)
  const activePanel = useAppStore(s => s.activePanelId)
  const statuses = useAppStore(s => s.sessionStatus)
  const hosts: HostProfile[] = (settings?.hosts ?? []).filter(h => !element.hostIds?.length || element.hostIds.includes(h.id))
  const meters = panelMeterSources(settings?.panels.find(p => p.id === activePanel), new Set(hosts.map(host => host.id)))
  return <div style={{ overflow: 'auto', padding: 6, display: 'grid', gap: 5, fontSize: 12 }}>
    <strong>{sidekickLinkLabel(sidekickLink)}</strong>
    <strong>Companion Satellite</strong>
    {!hosts.length && <small>No Companion hosts selected or configured</small>}
    {hosts.map(host => {
      const status = statuses[host.id]
      const enabled = host.autoConnect !== false
      const modeLabel = host.declaredMode === 'rehearsal' ? 'Rehearsal (declared)'
        : host.declaredMode === 'production' ? 'Production (declared)' : 'Mode not declared'
      return <div key={host.id} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
        <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 8, background: status === 'connected' ? '#36c47a' : '#d99a48' }} />
        <span style={{ flex: 1 }}>{host.name}<small style={{ display: 'block' }}>{modeLabel}</small></span>
        <small>{companionLinkLabel(status, enabled)}</small>
      </div>
    })}
    <strong>Meter feedback on this page</strong>
    {!meters.length
      ? <small>No native strip meter bindings for these hosts</small>
      : mode === 'edit'
        ? <small>{meters.length} configured · readings in view mode</small>
        : meters.map(source => <MeterStatus key={source.key} source={source} />)}
    <small>Equipment source not verified. A link or reading does not distinguish a simulator from a physical device.</small>
  </div>
}
