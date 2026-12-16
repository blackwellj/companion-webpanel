import type { CompanionRef, FrontendToBackend, ModuleVariableBinding, Settings } from '@cwp/shared'

const operatorReads = new Set(['/api/settings', '/api/server-info', '/api/module-feedback', '/api/module-values'])
const operatorWrites = new Set(['/api/module-action', '/api/module-input'])

export function operatorMayUseRoute(method: string | undefined, route: string): boolean {
  if (method === 'GET') return route.startsWith('/api/') ? operatorReads.has(route) : true
  return method === 'POST' && operatorWrites.has(route)
}

function sameRef(a: CompanionRef | undefined, b: CompanionRef): boolean {
  return !!a && a.hostId === b.hostId && a.page === b.page && a.row === b.row && a.col === b.col
}

/** Running controls in a saved panel is different from operating arbitrary Companion keys. */
export function operatorMayUseControl(settings: Settings, message: FrontendToBackend): boolean {
  if (message.t === 'press' && typeof message.pressed !== 'boolean') return false
  if (message.t === 'rotate' && message.direction !== -1 && message.direction !== 1) return false
  return settings.panels.some(panel => panel.elements.some(element => {
    if (message.t === 'vPress') return typeof message.pressed === 'boolean' &&
      element.type === 'virtualCompanionDeck' && element.deviceId === message.deviceId &&
      Number.isInteger(message.keyIndex) && message.keyIndex >= 0 && message.keyIndex < element.grid.cols * element.grid.rows
    if (message.t !== 'press' && message.t !== 'rotate') return false
    if (element.type === 'companionButton') return sameRef(element.ref, message)
    return element.type === 'channelStrip' && (sameRef(element.refs.button.ref, message) ||
       sameRef(element.refs.solo, message) || sameRef(element.refs.pan, message))
  }))
}

function bindingKey(binding: ModuleVariableBinding): string {
  return JSON.stringify([binding.hostId, binding.label, binding.name, binding.onlineConnectionId ?? ''])
}

/** Restrict operator readback to variables actually bound to visible elements. */
export function operatorVariableKeys(settings: Settings): Set<string> {
  const result = new Set<string>()
  const add = (binding: ModuleVariableBinding | undefined) => {
    if (binding) result.add(bindingKey(binding))
  }
  for (const panel of settings.panels) for (const el of panel.elements) {
    if (el.type === 'moduleInput') add(el.readback)
    else if (el.type === 'label') add(el.variable)
    else if (el.type === 'media') { add(el.urlVariable); add(el.externalEventVariable) }
    else if (el.type === 'productionTool') for (const feed of el.feeds ?? []) add(feed.tally)
    else if (el.type === 'nativeChannelStrip') {
      add(el.meterLeft); add(el.meterRight); add(el.nameVariable)
      for (const control of Object.values(el.controls)) if (control.type === 'moduleInput') add(control.readback)
    }
  }
  return result
}
export { bindingKey as operatorVariableKey }

/** Drop connection notes, local paths, and Companion action arguments from the operator representation. */
export function operatorSettings(settings: Settings): Settings {
  const copy = structuredClone(settings)
  delete copy.settingsPath
  delete copy.deletedPanels
  for (const host of copy.hosts) delete host.notes
  for (const panel of copy.panels) for (const el of panel.elements) {
    if (el.type === 'moduleAction' || el.type === 'moduleInput') {
      el.action.options = {}
      if (el.type === 'moduleAction' && el.feedback) el.feedback.options = {}
    } else if (el.type === 'nativeChannelStrip') {
      for (const control of Object.values(el.controls)) {
        control.action.options = {}
        if (control.type === 'moduleAction' && control.feedback) control.feedback.options = {}
      }
    }
  }
  return copy
}
