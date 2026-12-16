import { sidekickLinkLabel, useSidekickLink } from '../../utils/linkStatus'
import { useAppStore } from '../../store/useAppStore'

export function SidekickLinkBadge() {
  const status = useSidekickLink(s => s.status)
  const hosts = useAppStore(s => s.settings?.hosts)
  const sessions = useAppStore(s => s.sessionStatus)
  const targets = hosts?.filter(h => h.autoConnect !== false) ?? []
  const count = targets.filter(h => sessions[h.id] === 'connected').length
  const pending = targets.some(h => sessions[h.id] === 'connecting')
  const companion = status !== 'connected' ? 'Companion link unverified'
    : !hosts?.length ? 'No Companion host configured'
    : !targets.length ? 'Companion auto-connect off'
    : !count ? pending ? 'Companion connecting' : 'Companion offline or unverified'
    : count === targets.length ? 'Companion link connected' : 'Companion links: ' + count + ' of ' + targets.length + ' connected'
  return <span aria-live="polite" style={{ display:'flex', flexWrap:'wrap', gap:'2px 6px', padding:'3px 6px', fontSize:12, lineHeight:1.25 }}>
    <span style={{color:status==='connected'?'#9bd0b3':'#ffd88a'}}>{sidekickLinkLabel(status)}</span>
    <span style={{color:status==='connected'&&count===targets.length&&count>0?'#9bd0b3':'#ffd88a'}} title="Companion link status does not confirm equipment readiness.">{companion}</span>
  </span>
}
