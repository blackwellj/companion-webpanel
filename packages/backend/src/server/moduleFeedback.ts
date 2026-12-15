import { createHash } from 'node:crypto'
import type { ModuleActionBinding } from '@cwp/shared'
import { validateBinding, type CompanionRpc } from './moduleActions'
import { ModuleValueError, readModuleValue } from './moduleCatalog'

export function feedbackName(binding: ModuleActionBinding): string {
  return 'webpanel_fb_' + createHash('sha256').update(JSON.stringify([binding.connectionId, binding.definitionId, Object.entries(binding.options).sort(([a], [b]) => a.localeCompare(b))])).digest('hex').slice(0, 32)
}
interface Entity {
  id: string
  type: string
  connectionId: string
  definitionId: string
  disabled?: boolean
  isInverted?: { isExpression?: boolean; value?: boolean }
  options: Record<string, { isExpression: boolean; value: unknown }>
}
interface Config {
  type: string
  options: { variableName: string; description?: string }
  entity: Entity | null
  localVariables: unknown[]
}
const description = 'WebPanel managed feedback; do not edit'
export function matchesFeedback(config: Config | undefined, binding: ModuleActionBinding): boolean {
  const e = config?.entity
  return !!(config?.type === 'expression-variable' && config.options.variableName === feedbackName(binding) &&
    config.options.description === description && config.localVariables?.length === 0 &&
    e?.type === 'feedback' && !e.disabled && e.connectionId === binding.connectionId && e.definitionId === binding.definitionId &&
    (!e.isInverted || (e.isInverted.isExpression === false && e.isInverted.value === false)) &&
    Object.keys(e.options ?? {}).length === Object.keys(binding.options).length &&
    Object.entries(binding.options).every(([key, value]) => e.options[key]?.isExpression === false && JSON.stringify(e.options[key].value) === JSON.stringify(value)))
}
export async function ensureFeedback(rpc: CompanionRpc, binding: ModuleActionBinding): Promise<string> {
  if (!validateBinding(binding)) throw new Error('Invalid feedback binding')
  const name = feedbackName(binding)
  const snapshot = await rpc('subscription', 'controls.expressionVariables.watch') as { type: string; variables: Record<string, { variableName: string }> }
  if (snapshot?.type !== 'init' || !snapshot.variables) throw new Error('Invalid expression variable catalogue')
  const matches = Object.entries(snapshot.variables).filter(([, v]) => v.variableName === name)
  if (matches.length > 1) throw new Error('Duplicate managed feedback variables')
  let controlId = matches[0]?.[0]
  let created = false
  try {
    if (!controlId) {
      const id = await rpc('mutation', 'controls.expressionVariables.create')
      if (typeof id !== 'string' || !id.startsWith('expression-variable:')) throw new Error('Unable to create feedback variable')
      controlId = id; created = true
      const initial = await rpc('subscription', 'controls.watchControl', { controlId }) as { config?: Config }
      const rootId = initial.config?.entity?.id
      if (!rootId) throw new Error('Missing initial feedback entity')
      if (await rpc('mutation', 'controls.entities.remove', { controlId, entityLocation: 'feedbacks', entityId: rootId }) !== true) throw new Error('Unable to replace initial feedback')
      const entityId = await rpc('mutation', 'controls.entities.add', { controlId, entityLocation: 'feedbacks', ownerId: null, connectionId: binding.connectionId, entityType: 'feedback', entityDefinition: binding.definitionId })
      if (typeof entityId !== 'string') throw new Error('Companion rejected feedback')
      for (const [key, value] of Object.entries(binding.options)) {
        if (await rpc('mutation', 'controls.entities.setOption', { controlId, entityLocation: 'feedbacks', entityId, key, value: { isExpression: false, value } }) !== true) throw new Error('Unable to set feedback option ' + key)
      }
      for (const [key, value] of [['description', description], ['variableName', name]]) {
        if (await rpc('mutation', 'controls.setOptionsField', { controlId, key, value }) !== true) throw new Error('Unable to name feedback variable')
      }
    }
    const control = await rpc('subscription', 'controls.watchControl', { controlId }) as { type: string; config?: Config }
    if (control.type !== 'init' || !matchesFeedback(control.config, binding)) throw new Error('Managed feedback configuration differs')
    return name
  } catch (error) {
    if (created && controlId) await rpc('mutation', 'controls.expressionVariables.delete', { controlId }).catch(() => {})
    throw error
  }
}
export function parseBooleanFeedback(value: string): boolean | null {
  if (value === 'true') return true
  if (value === 'false') return false
  return null
}
export class FeedbackReader {
  private cache = new Map<string, { name: string; expires: number }>()
  private pending = new Map<string, Promise<string>>()
  async read(host: string, port: number, rpc: CompanionRpc, binding: ModuleActionBinding): Promise<boolean | null> {
    const key = host + ':' + port + ':' + feedbackName(binding)
    let entry = this.cache.get(key)
    if (!entry || entry.expires < Date.now()) {
      let task = this.pending.get(key)
      if (!task) { task = ensureFeedback(rpc, binding); this.pending.set(key, task) }
      try {
        const name = await task
        entry = { name, expires: Date.now() + 10000 }
        if (this.cache.size >= 512) this.cache.delete(this.cache.keys().next().value!)
        this.cache.set(key, entry)
      } finally { if (this.pending.get(key) === task) this.pending.delete(key) }
    }
    try {
      // Companion publishes a new expression variable after registration.
      for (const delay of [0, 40, 100, 200]) {
        if (delay) await new Promise<void>(resolve => setTimeout(resolve, delay))
        try { return parseBooleanFeedback(await readModuleValue(host, port, 'expression', entry.name)) }
        catch (error) { if (!(error instanceof ModuleValueError) || error.status !== 404 || delay === 200) throw error }
      }
      return null
    }
    catch (error) { this.cache.delete(key); throw error }
  }
}
