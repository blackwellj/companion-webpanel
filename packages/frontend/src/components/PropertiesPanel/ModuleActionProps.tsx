import { useState } from 'react'
import { ModuleItemPicker } from '../AddElement/ModuleItemPicker'
import type { ModuleActionElement } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'
import { ColorPicker } from './ColorPicker'

export function ModuleActionProps({ element, panelId }: { element: ModuleActionElement; panelId: string }) {
  const [editing, setEditing] = useState(false)
  const [feedbackEditing, setFeedbackEditing] = useState(false)
  const settings = useAppStore(s => s.settings)
  const setSettings = useAppStore(s => s.setSettings)
  const update = (patch: Partial<ModuleActionElement>) => {
    if (!settings) return
    setSettings({ ...settings, panels: settings.panels.map(p => p.id !== panelId ? p : { ...p, elements: p.elements.map(e => e.id === element.id && e.type === 'moduleAction' ? { ...e, ...patch } : e) }) })
  }
  return <div style={{ display: 'grid', gap: 8, overflowWrap: 'anywhere' }}>
    <strong>Module action</strong>
    <label>Button text<input value={element.text} onChange={e => update({ text: e.target.value })} style={{ width: '100%' }} /></label>
    <ColorPicker label="Button colour" value={element.color ?? '#29384b'} onChange={color => update({ color })} />
    <small>{settings?.hosts.find(h => h.id === element.action.hostId)?.name ?? element.action.hostId}</small>
    <small>Connection: {element.action.connectionId}</small>
    <small>Action: {element.action.definitionId}</small>
    <pre style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(element.action.options, null, 2)}</pre>
    <button onClick={() => setEditing(true)}>Change action or parameters</button>
    {editing && <ModuleItemPicker actionOnly onClose={() => setEditing(false)} onConfirm={() => {}} onAction={(action) => { update({ action }); setEditing(false) }} />}
    <strong>Live feedback</strong>
    {element.feedback && <><small>{element.feedback.connectionId}: {element.feedback.definitionId}</small><ColorPicker label="Active colour" value={element.activeColor ?? '#b51c29'} onChange={activeColor => update({ activeColor })} /><button onClick={() => update({ feedback: undefined })}>Remove feedback</button></>}
    <button onClick={() => setFeedbackEditing(true)}>{element.feedback ? 'Change feedback' : 'Add feedback'}</button>
    {feedbackEditing && <ModuleItemPicker onClose={() => setFeedbackEditing(false)} onConfirm={() => {}} onAction={() => {}} onFeedback={feedback => { update({ feedback }); setFeedbackEditing(false) }} />}
    <small>Save the panel to enable the action. A disabled, event-free trigger is created on the first press.</small>
  </div>
}
