import type { AnyElement } from '@cwp/shared'

export function referencesHost(element: AnyElement, hostId: string): boolean {
  switch (element.type) {
    case 'companionButton': return element.ref.hostId === hostId
    case 'virtualCompanionDeck': return element.hostId === hostId
    case 'meter': return element.source.ref.hostId === hostId
    case 'channelStrip': return [element.refs.button.ref, element.refs.solo, element.refs.pan].some(ref => ref?.hostId === hostId)
    case 'moduleAction': return [element.action, element.feedback].some(ref => ref?.hostId === hostId)
    case 'moduleInput': return [element.action, element.readback].some(ref => ref?.hostId === hostId)
    case 'nativeChannelStrip': return [element.nameVariable, element.meterLeft, element.meterRight].some(ref => ref?.hostId === hostId)
      || Object.values(element.controls).some(control => !!control && referencesHost(control, hostId))
    case 'label': return element.variable?.hostId === hostId
    case 'media': return [element.urlVariable, element.externalEventVariable].some(ref => ref?.hostId === hostId)
    case 'productionTool': return !!(element.hostIds?.includes(hostId) || element.feeds?.some(feed => feed.tally?.hostId === hostId))
    case 'shape': return false
  }
}
