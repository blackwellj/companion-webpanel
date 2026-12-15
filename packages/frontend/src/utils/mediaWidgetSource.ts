import { venuePublicEventUrl, type MediaElement } from '@cwp/shared'
import { resolveMediaUrl } from './mediaUrl'

export const PROV_EVENTS = 'https://prov.venue.fan/'

export function mediaWidgetSource(element: MediaElement, shared: string | null, event: string | null, origin: string) {
  // A temporarily blank shared value must not hide a configured source.
  const configured = shared?.trim() || element.url.trim()
  const venueEvent = venuePublicEventUrl(event ?? '') ??
    (element.venuePublicEventOnly ? venuePublicEventUrl(configured) : null)
  const venueChat = element.mediaKind === 'chat' && Boolean(element.externalEventVariable)
  const url = element.venuePublicEventOnly
    ? venuePublicEventUrl(configured) ?? ''
    : configured || (venueChat ? venueEvent ?? '' : '')
  const src = resolveMediaUrl(url, element.mediaKind, element.source, origin, element.autoplay, element.muted !== false)
  const openUrl = venueEvent ?? (src ? resolveMediaUrl(url, 'web', 'embed', origin) : null) ??
    (element.externalEventVariable || element.venuePublicEventOnly ? PROV_EVENTS : null)
  return { src, openUrl, configured, venueEvent, isVenuePage: venueChat && !!venueEvent && !configured }
}
