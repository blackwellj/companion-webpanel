import { sidekickLinkLabel, useSidekickLink } from '../../utils/linkStatus'

export function SidekickLinkBadge() {
  const status = useSidekickLink(s => s.status)
  return <span style={{ padding: '3px 6px', color: status === 'connected' ? '#9bd0b3' : '#ffd88a', fontSize: 11 }} title="Connection from this view to the Sidekick server. Does not indicate equipment readiness.">{sidekickLinkLabel(status)}</span>
}
