/**
 * AddElementMenu.tsx
 *
 * Kleines Popup-Menü mit 3 Einträgen (CompanionButton, Label, Shape).
 * Wird von Toolbar-+ und Canvas-Rechtsklick geöffnet.
 * canvasPos = Zielposition auf dem Canvas — linke obere Ecke des neuen Elements.
 */
import { newId } from '../../utils/editorIds'
import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useAppStore } from '../../store/useAppStore'
import type { AnyElement, CompanionRef } from '@cwp/shared'
import { compactLayout } from '../../utils/pickerUtils'
import { CompanionButtonPickerDialog } from './CompanionButtonPickerDialog'
import { ChannelStripWizard } from './ChannelStripWizard'
import { ModuleItemPicker } from './ModuleItemPicker'
import { CustomVariablePicker } from './CustomVariablePicker'
import { VirtualCompanionDeckWizard } from './VirtualCompanionDeckWizard'

export interface AddElementMenuProps {
  /** Bildschirm-Position des Popups (clientX/clientY oder Button-Anker) */
  screenPos: { x: number; y: number }
  /** Zielposition auf dem Canvas — Element wird hier zentriert platziert */
  canvasPos: { x: number; y: number }
  panelId: string
  onClose: () => void
}

function makeDefault(
  type: 'companionButton' | 'label' | 'shape',
  canvasPos: { x: number; y: number },
  ref?: { hostId: string; page: number; row: number; col: number },
): AnyElement {
  const id = newId()
  const x = Math.round(canvasPos.x), y = Math.round(canvasPos.y)
  if (type === 'label') {
    return { id, type, x, y, w: 200, h: 40, z: 0, text: 'Label', style: {} }
  }
  if (type === 'shape') {
    return { id, type, x, y, w: 160, h: 100, z: -1,
      style: { fill: '#1a2030', stroke: '#2a3344', strokeWidth: 1, borderRadius: 6 } }
  }
  // companionButton — ref wird vom Picker geliefert
  return { id, type: 'companionButton', x, y, w: 72, h: 72, z: 0,
    ref: ref!,
    render: { textAlign: 'center', showText: true, showBgColor: true },
  }
}

export function AddElementMenu({ screenPos, canvasPos, panelId, onClose }: AddElementMenuProps) {
  const { t } = useTranslation()
  const addElement = useAppStore((s) => s.addElement)
  const addElements = useAppStore((s) => s.addElements)
  const selectElement = useAppStore((s) => s.selectElement)
  const titleId = useId()
  const settings = useAppStore((s) => s.settings)
  const sessionStatus = useAppStore((s) => s.sessionStatus)
  const menuRef = useRef<HTMLDivElement>(null)
  const [section, setSection] = useState<'display' | 'control'>('display')
  const [pickerOpen, setPickerOpen] = useState<"companionButton" | "meter" | null>(null)
  const [moduleOpen, setModuleOpen] = useState<'any' | 'variable' | 'action' | null>(null)
  const [customVariableOpen, setCustomVariableOpen] = useState(false)
  const [inputKind,setInputKind] = useState<'fader'|'text'|null>(null)
  const [wizardOpen, setWizardOpen] = useState(false)
  const [deckWizardOpen, setDeckWizardOpen] = useState(false)

  type AddItem = 'navigation' | 'health' | 'multiview' | 'streamVideo' | 'streamChat' | 'webWidget' | 'liveValue' | 'deviceAction' | 'customVariable' | 'nativeChannelStrip' | 'moduleFader' | 'moduleText' | 'moduleItem' | 'companionButton' | 'virtualCompanionDeck' | 'channelStrip' | 'meter' | 'label' | 'shape'
  type Item = { type: AddItem; label: string; icon: string }
  const display: Item[] = [
    { type: 'label', label: t('addElement.label'), icon: 'T' },
    { type: 'shape', label: t('addElement.shape'), icon: '▭' },
    { type: 'webWidget', label: 'Web widget', icon: '▣' },
    { type: 'streamVideo', label: 'Stream video', icon: '▶' },
    { type: 'streamChat', label: 'Stream chat', icon: '▤' },
    { type: 'liveValue', label: 'Live value', icon: '↻' },
    { type: 'meter', label: 'Companion level meter', icon: '▥' },
    { type: 'multiview', label: 'Video multiview', icon: '▦' },
    { type: 'navigation', label: 'Page navigation', icon: '▦' },
    { type: 'health', label: 'Connection status', icon: '●' },
  ]
  const control: Item[] = [
    { type: 'companionButton', label: t('addElement.companionButton'), icon: '⊞' },
    { type: 'deviceAction', label: 'Device action', icon: '▶' },
  ]
  const advanced: Item[] = [
    { type: 'moduleItem', label: 'Module item', icon: '◇' },
    { type: 'moduleText', label: 'Text input', icon: '▤' },
    { type: 'moduleFader', label: 'Native fader', icon: '↕' },
    { type: 'nativeChannelStrip', label: 'Native channel strip', icon: '▥' },
    { type: 'virtualCompanionDeck', label: t('addElement.virtualDeck'), icon: '▦' },
    { type: 'channelStrip', label: t('addElement.channelStrip'), icon: '▥' },
  ]
  // Schließen bei Klick außerhalb (nur wenn Picker/Wizard nicht offen)
  useEffect(() => {
    if (inputKind || moduleOpen || customVariableOpen || pickerOpen || wizardOpen || deckWizardOpen) return
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [inputKind, moduleOpen, customVariableOpen, pickerOpen, wizardOpen, deckWizardOpen, onClose])

  const handleSelect = (type: AddItem) => {
    if(type==='navigation'||type==='health'||type==='multiview'){addElement(panelId,{id:newId(),type:'productionTool',tool:type,text:type==='navigation'?'Pages / banks':type==='health'?'Connections':'Multiview',x:Math.round(canvasPos.x),y:Math.round(canvasPos.y),w:type==='multiview'?640:320,h:type==='multiview'?360:type==='health'?160:70,z:0,feeds:[],columns:2});onClose();return}
    if(type==='streamVideo'||type==='streamChat'||type==='webWidget') {
      const mediaKind=type==='streamVideo'?'video':type==='streamChat'?'chat':'web'
      addElement(panelId,{id:newId(),type:'media',mediaKind,x:Math.round(canvasPos.x),y:Math.round(canvasPos.y),w:mediaKind==='video'?640:340,h:mediaKind==='video'?380:480,z:0,text:mediaKind==='video'?'Stream monitor':mediaKind==='chat'?'Live chat':'Web widget',url:'',source:'embed',autoplay:false,muted:true,fit:'contain',showHeader:true});onClose();return
    }
    if(type==='nativeChannelStrip'){addElement(panelId,{id:newId(),type:'nativeChannelStrip',x:Math.round(canvasPos.x),y:Math.round(canvasPos.y),w:180,h:720,z:0,text:'Channel',meterMin:-60,meterMax:0,controls:{}});onClose();return}
    if (type === 'moduleFader' || type === 'moduleText') { setInputKind(type === 'moduleFader' ? 'fader' : 'text'); return }
    if (type === 'customVariable') { setCustomVariableOpen(true); return }
    if (type === 'liveValue') { setModuleOpen('variable'); return }
    if (type === 'deviceAction') { setModuleOpen('action'); return }
    if (type === 'moduleItem') { setModuleOpen('any'); return }
    if (type === 'companionButton' || type === 'meter') {
      setPickerOpen(type)
      return
    }
    if (type === 'virtualCompanionDeck') {
      setDeckWizardOpen(true)
      return
    }
    if (type === 'channelStrip') {
      setWizardOpen(true)
      return
    }
    addElement(panelId, makeDefault(type, canvasPos))
    onClose()
  }

  const handlePickerConfirm = (refs: CompanionRef[]) => {
    if (pickerOpen === "meter") {
      if (refs.length !== 1) return
      const [ref] = refs
      addElement(panelId, {
        id: newId(), type: "meter", x: Math.round(canvasPos.x), y: Math.round(canvasPos.y), w: 28, h: 160, z: 0,
        source: { ref, field: "text", parser: "db" }, style: { min: -60, max: 0, peakHoldMs: 800 },
      })
      onClose()
      return
    }
    const positions = compactLayout(
      refs.map((r) => ({ row: r.row, col: r.col })),
      canvasPos,
      72,
    )
    addElements(panelId, refs.map((ref, i) => makeDefault('companionButton', positions[i] ?? canvasPos, ref)))
    onClose()
  }

  const handleWizardConfirm = (draft: Omit<import('@cwp/shared').ChannelStripElement, 'id'>) => {
    const id = newId()
    addElement(panelId, { id, ...draft } as import('@cwp/shared').AnyElement)
    onClose()
  }

  const handleDeckWizardConfirm = (draft: Omit<import('@cwp/shared').VirtualCompanionDeckElement, 'id'>) => {
    const id = newId()
    addElement(panelId, { id, ...draft } as import('@cwp/shared').AnyElement)
    onClose()
  }

  const menuHeight = Math.max(0, Math.min(560, window.innerHeight - 16))
  const menuWidth = Math.max(0, Math.min(270, window.innerWidth - 16))
  const popupActive = !inputKind && !moduleOpen && !customVariableOpen && !pickerOpen && !wizardOpen && !deckWizardOpen
  const itemButton = ({ type, label, icon }: Item) => <button type="button" key={type} className="sidekick-add-widget"
    onClick={() => handleSelect(type)} style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'transparent', border: 0, textAlign: 'left', padding: '7px 12px', fontSize: 13, color: '#e9edf2', cursor: 'pointer' }}
    onMouseEnter={e => (e.currentTarget.style.background = '#243040')} onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
    <span aria-hidden="true" style={{ fontSize: 14, color: '#80baff', width: 16, textAlign: 'center' }}>{icon}</span>{label}
  </button>
  const sectionHeading = { margin: 0, padding: '8px 12px 4px', color: '#c8ddf4', fontSize: 12, fontWeight: 700 }
  return createPortal(
    <>
      {popupActive && <div ref={menuRef} role="dialog" aria-labelledby={titleId} onKeyDown={event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose() }
      }}
        style={{
          position: 'fixed',
          left: Math.max(0, Math.min(screenPos.x, window.innerWidth - menuWidth - 8)),
          top: Math.max(0, Math.min(screenPos.y, window.innerHeight - menuHeight - 8)),
          width: menuWidth, background: '#1a2030', color: '#e9edf2', border: '1px solid #39465a', borderRadius: 8,
          boxShadow: '0 8px 24px rgba(0,0,0,0.5)', zIndex: 1000, maxHeight: menuHeight, overflowY: 'auto', userSelect: 'none', boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 12px', borderBottom: '1px solid #39465a' }}>
          <strong id={titleId}>Add widget</strong><button type="button" onClick={onClose} aria-label="Close Add widget">×</button>
        </div>
        <nav aria-label="What do you want to add?" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, padding: '8px 10px', borderBottom: '1px solid #39465a' }}>
          <button type="button" autoFocus aria-pressed={section === 'display'} onClick={() => setSection('display')}>Display something</button>
          <button type="button" aria-pressed={section === 'control'} onClick={() => setSection('control')}>Control something</button>
          <button type="button" style={{ gridColumn: '1 / -1' }} onClick={() => handleSelect('customVariable')}>Edit a value</button>
        </nav>
        {section === 'display'
          ? <section aria-label="Display widgets">{display.map(itemButton)}</section>
          : <section aria-label="Control widgets">{control.map(itemButton)}</section>}
        <details style={{ borderTop: '1px solid #39465a', marginTop: 6 }}>
          <summary style={{ ...sectionHeading, cursor: 'pointer', paddingBottom: 8 }}>Advanced widgets</summary>
          {advanced.map(itemButton)}
        </details>
      </div>}

      {customVariableOpen && <CustomVariablePicker onClose={onClose} onConfirm={(binding, title) => {
        const id = newId(), x = Math.round(canvasPos.x), y = Math.round(canvasPos.y)
        const input: AnyElement = { id, type: 'moduleInput', inputKind: 'text', x, y, w: 280, h: 90, z: 0, text: title,
          action: { hostId: binding.hostId, connectionId: 'internal', definitionId: 'custom_variable_set_value', options: { name: binding.name, create: false, value: '' } },
          parameter: 'value', readback: binding, requireReadback: true, min: 0, max: 100, step: 1 }
        addElements(panelId, [input,
          { id: newId(), type: 'label', x, y: y + 96, w: 92, h: 32, z: 0, text: 'Observed:', style: { fontSize: 14 } },
          { id: newId(), type: 'label', x: x + 92, y: y + 96, w: 188, h: 32, z: 0, text: title + ' readback', variable: binding, style: { fontSize: 16 } },
        ])
        selectElement(id, false)
        onClose()
      }} />}
      {inputKind && <ModuleItemPicker actionOnly onClose={onClose} onConfirm={()=>{}} onAction={(action,text)=>{
        const keys=Object.keys(action.options).filter(k=>typeof action.options[k]===(inputKind==='fader'?'number':'string'))
        const id=newId()
        addElement(panelId,{id,type:'moduleInput',inputKind,x:Math.round(canvasPos.x),y:Math.round(canvasPos.y),w:inputKind==='fader'?100:260,h:inputKind==='fader'?240:90,z:0,text,action,parameter:keys[0]??'',min:0,max:100,step:1,orientation:'vertical'})
        onClose()
      }} />}
      {moduleOpen && <ModuleItemPicker variableOnly={moduleOpen === 'variable'} actionOnly={moduleOpen === 'action'} onClose={onClose} onConfirm={(variable, text) => {
        const id = newId()
        addElement(panelId, { id, type: 'label', x: Math.round(canvasPos.x), y: Math.round(canvasPos.y), w: 200, h: 40, z: 0, text, variable, style: {} })
        onClose()
      }} onAction={(action, text) => {
        const id = newId()
        addElement(panelId, { id, type: 'moduleAction', x: Math.round(canvasPos.x), y: Math.round(canvasPos.y), w: 120, h: 64, z: 0, text, action })
        onClose()
      }} />}

      {pickerOpen && (
        <CompanionButtonPickerDialog
          singleButton={pickerOpen === "meter"}
          confirmLabel={pickerOpen === "meter" ? "Add meter" : undefined}
          onConfirm={handlePickerConfirm}
          onClose={() => { setPickerOpen(null); onClose() }}
          initialGridCols={settings?.hosts.find((h) => sessionStatus[h.id] === 'connected')?.gridCols}
          initialGridRows={settings?.hosts.find((h) => sessionStatus[h.id] === 'connected')?.gridRows}
        />
      )}

      {wizardOpen && (
        <ChannelStripWizard
          canvasPos={canvasPos}
          onConfirm={handleWizardConfirm}
          onClose={() => { setWizardOpen(false); onClose() }}
        />
      )}

      {deckWizardOpen && (
        <VirtualCompanionDeckWizard
          canvasPos={canvasPos}
          onConfirm={handleDeckWizardConfirm}
          onClose={() => { setDeckWizardOpen(false); onClose() }}
        />
      )}
    </>, document.body
  )
}
