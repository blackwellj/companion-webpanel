/**
 * AddElementMenu.tsx
 *
 * Kleines Popup-Menü mit 3 Einträgen (CompanionButton, Label, Shape).
 * Wird von Toolbar-+ und Canvas-Rechtsklick geöffnet.
 * canvasPos = Zielposition auf dem Canvas — linke obere Ecke des neuen Elements.
 */
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppStore } from '../../store/useAppStore'
import type { AnyElement, CompanionRef } from '@cwp/shared'
import { compactLayout } from '../../utils/pickerUtils'
import { CompanionButtonPickerDialog } from './CompanionButtonPickerDialog'
import { ChannelStripWizard } from './ChannelStripWizard'
import { ModuleItemPicker } from './ModuleItemPicker'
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
  const id = crypto.randomUUID()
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
  const settings = useAppStore((s) => s.settings)
  const sessionStatus = useAppStore((s) => s.sessionStatus)
  const menuRef = useRef<HTMLDivElement>(null)
  const [pickerOpen, setPickerOpen] = useState<"companionButton" | "meter" | null>(null)
  const [moduleOpen, setModuleOpen] = useState(false)
  const [inputKind,setInputKind] = useState<'fader'|'text'|null>(null)
  const [wizardOpen, setWizardOpen] = useState(false)
  const [deckWizardOpen, setDeckWizardOpen] = useState(false)

  const MENU_ITEMS = [
    {type:'navigation' as const,label:'Page navigation / banks',icon:'▦'},
    {type:'health' as const,label:'Connection status',icon:'●'},
    {type:'multiview' as const,label:'Video multiview',icon:'▥'},
    { type: 'streamVideo' as const, label: 'Stream video', icon: '▶' },
    { type: 'streamChat' as const, label: 'Stream chat', icon: '▤' },
    { type: 'webWidget' as const, label: 'Web widget', icon: '▣' },
    { type: 'moduleItem' as const, label: 'Module item', icon: '◇' },
    { type: 'nativeChannelStrip' as const,label:'Native channel strip',icon:'▥' },
    { type: 'moduleFader' as const, label: 'Native fader', icon: '🎚' },
    { type: 'moduleText' as const, label: 'Text input', icon: '▤' },
    { type: 'companionButton' as const,       label: t('addElement.companionButton'), icon: '⊞' },
    { type: 'virtualCompanionDeck' as const,  label: t('addElement.virtualDeck'),     icon: '\u25a6' },
    { type: 'meter' as const,                 label: 'Companion level meter',     icon: '▂▅▇' },
    { type: 'channelStrip' as const,          label: t('addElement.channelStrip'),    icon: '🎚' },
    { type: 'label' as const,                 label: t('addElement.label'),           icon: 'T' },
    { type: 'shape' as const,                 label: t('addElement.shape'),           icon: '▭' },
  ]

  // Schließen bei Klick außerhalb (nur wenn Picker/Wizard nicht offen)
  useEffect(() => {
    if (inputKind || moduleOpen || pickerOpen || wizardOpen || deckWizardOpen) return
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [inputKind, moduleOpen, pickerOpen, wizardOpen, deckWizardOpen, onClose])

  const handleSelect = (type: 'navigation' | 'health' | 'multiview' | 'streamVideo' | 'streamChat' | 'webWidget' | 'nativeChannelStrip' | 'moduleFader' | 'moduleText' | 'moduleItem' | 'companionButton' | 'virtualCompanionDeck' | 'channelStrip' | 'meter' | 'label' | 'shape') => {
    if(type==='navigation'||type==='health'||type==='multiview'){addElement(panelId,{id:globalThis.crypto?.randomUUID?.()??'tool-'+Date.now()+'-'+Math.random(),type:'productionTool',tool:type,text:type==='navigation'?'Pages / banks':type==='health'?'Connections':'Multiview',x:Math.round(canvasPos.x),y:Math.round(canvasPos.y),w:type==='multiview'?640:320,h:type==='multiview'?360:type==='health'?160:70,z:0,feeds:[],columns:2});onClose();return}
    if(type==='streamVideo'||type==='streamChat'||type==='webWidget') {
      const mediaKind=type==='streamVideo'?'video':type==='streamChat'?'chat':'web'
      addElement(panelId,{id:globalThis.crypto?.randomUUID?.()??'media-'+Date.now()+'-'+Math.random(),type:'media',mediaKind,x:Math.round(canvasPos.x),y:Math.round(canvasPos.y),w:mediaKind==='video'?640:340,h:mediaKind==='video'?380:480,z:0,text:mediaKind==='video'?'Stream monitor':mediaKind==='chat'?'Live chat':'Web widget',url:'',source:'embed',autoplay:false,muted:true,fit:'contain',showHeader:true});onClose();return
    }
    if(type==='nativeChannelStrip'){addElement(panelId,{id:globalThis.crypto?.randomUUID?.()??'strip-'+Date.now()+'-'+Math.random(),type:'nativeChannelStrip',x:Math.round(canvasPos.x),y:Math.round(canvasPos.y),w:180,h:720,z:0,text:'Channel',meterMin:-60,meterMax:0,controls:{}});onClose();return}
    if (type === 'moduleFader' || type === 'moduleText') { setInputKind(type === 'moduleFader' ? 'fader' : 'text'); return }
    if (type === 'moduleItem') { setModuleOpen(true); return }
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
        id: crypto.randomUUID(), type: "meter", x: Math.round(canvasPos.x), y: Math.round(canvasPos.y), w: 28, h: 160, z: 0,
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
    refs.forEach((ref, i) => {
      const pos = positions[i] ?? canvasPos
      addElement(panelId, makeDefault('companionButton', pos, ref))
    })
    onClose()
  }

  const handleWizardConfirm = (draft: Omit<import('@cwp/shared').ChannelStripElement, 'id'>) => {
    const id = crypto.randomUUID()
    addElement(panelId, { id, ...draft } as import('@cwp/shared').AnyElement)
    onClose()
  }

  const handleDeckWizardConfirm = (draft: Omit<import('@cwp/shared').VirtualCompanionDeckElement, 'id'>) => {
    const id = crypto.randomUUID()
    addElement(panelId, { id, ...draft } as import('@cwp/shared').AnyElement)
    onClose()
  }

  const menuHeight = Math.max(0, Math.min(560, window.innerHeight - 16))
  return (
    <>
      <div
        ref={menuRef}
        style={{
          position: 'fixed',
          left: Math.max(0, Math.min(screenPos.x, window.innerWidth - 246)),
          top: Math.max(0, Math.min(screenPos.y, window.innerHeight - menuHeight - 8)),
          background: '#1a2030',
          border: '1px solid #2a3344',
          borderRadius: 8,
          boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
          zIndex: 1000,
          minWidth: 180,
          maxHeight: menuHeight,
          overflowY: 'auto',
          userSelect: 'none',
        }}
      >
        <div style={{ padding: '6px 0' }}>
          {MENU_ITEMS.map(({ type, label, icon }) => (
            <button
              type="button"
              key={type}
              onClick={() => handleSelect(type)}
              style={{
                display: 'flex', alignItems: 'center', gap: 10, width: '100%', background: 'transparent', border: 0, textAlign: 'left',
                padding: '9px 14px',
                fontSize: 13, color: '#e9edf2', cursor: 'pointer',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = '#243040')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <span style={{ fontSize: 14, color: '#4a9eff', width: 16, textAlign: 'center' }}>{icon}</span>
              {label}
            </button>
          ))}
        </div>
      </div>

      {inputKind && <ModuleItemPicker actionOnly onClose={onClose} onConfirm={()=>{}} onAction={(action,text)=>{
        const keys=Object.keys(action.options).filter(k=>typeof action.options[k]===(inputKind==='fader'?'number':'string'))
        const id=globalThis.crypto?.randomUUID?.() ?? 'input-'+Date.now()+'-'+Math.random().toString(36).slice(2)
        addElement(panelId,{id,type:'moduleInput',inputKind,x:Math.round(canvasPos.x),y:Math.round(canvasPos.y),w:inputKind==='fader'?100:260,h:inputKind==='fader'?240:90,z:0,text,action,parameter:keys[0]??'',min:0,max:100,step:1,orientation:'vertical'})
        onClose()
      }} />}
      {moduleOpen && <ModuleItemPicker onClose={onClose} onConfirm={(variable, text) => {
        const id = globalThis.crypto?.randomUUID?.() ?? 'module-' + Date.now() + '-' + Math.random().toString(36).slice(2)
        addElement(panelId, { id, type: 'label', x: Math.round(canvasPos.x), y: Math.round(canvasPos.y), w: 200, h: 40, z: 0, text, variable, style: {} })
        onClose()
      }} onAction={(action, text) => {
        const id = globalThis.crypto?.randomUUID?.() ?? 'action-' + Date.now() + '-' + Math.random().toString(36).slice(2)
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
    </>
  )
}
