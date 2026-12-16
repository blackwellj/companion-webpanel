import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { useAppStore } from '../../store/useAppStore'

export function WidgetContextMenu({ panelId, position, onClose }: {
  panelId: string
  position: { x: number; y: number }
  onClose: () => void
}) {
  const panel = useAppStore(s => s.settings?.panels.find(p => p.id === panelId))
  const selectedIds = useAppStore(s => s.selectedIds)
  const selected = panel?.elements.filter(e => selectedIds.has(e.id)) ?? []
  const hasLocked = selected.some(e => e.locked)
  const hasUnlocked = selected.some(e => !e.locked)
  const ids = selected.map(e => e.id)
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const previous = document.activeElement as HTMLElement | null
    const rect = el.getBoundingClientRect()
    el.style.left = Math.max(0, Math.min(position.x, innerWidth - rect.width)) + 'px'
    el.style.top = Math.max(0, Math.min(position.y, innerHeight - rect.height)) + 'px'
    el.querySelector<HTMLElement>('button:not(:disabled)')?.focus()
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }) }
  }, [position])

  function run(action: (state: ReturnType<typeof useAppStore.getState>) => void) {
    const state = useAppStore.getState()
    if (state.mode === 'edit' && !state.locked && state.accessRole !== 'operator') action(state)
    onClose()
  }

  function key(e: KeyboardEvent<HTMLDivElement>) {
    e.stopPropagation()
    if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); onClose(); return }
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const list = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])]
    if (!list.length) return
    const index = list.indexOf(document.activeElement as HTMLButtonElement)
    list[e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : (index + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus()
  }

  const item = (label: string, act: Parameters<typeof run>[0], disabled = false) =>
    <button key={label} role="menuitem" type="button" disabled={disabled} onClick={() => run(act)}
      style={{ textAlign: 'left', padding: '5px 10px' }}>{label}</button>

  return createPortal(<div onPointerDown={e => { if (e.target === e.currentTarget) onClose() }}
    onContextMenu={e => { if (e.target === e.currentTarget) { e.preventDefault(); onClose() } }}
    style={{ position: 'fixed', inset: 0, zIndex: 3000 }}>
    <div ref={ref} role="menu" aria-label="Widget actions" onKeyDown={key}
      onContextMenu={e => e.preventDefault()}
      style={{ position: 'fixed', display: 'grid', gap: 2, width: 205, padding: 6, background: '#202a39', color: 'white',
        border: '1px solid #576e8e', borderRadius: 5, maxHeight: '100vh', overflow: 'auto' }}>
      {item('Delete', s => s.deleteElements(panelId, ids), !ids.length || hasLocked)}
      {item('Duplicate', s => s.duplicateElements(panelId, ids), !ids.length || hasLocked)}
      {hasUnlocked && item('Lock', s => s.setElementsLocked(panelId, ids, true))}
      {hasLocked && item('Unlock', s => s.setElementsLocked(panelId, ids, false))}
      <span aria-hidden="true">Move to layer</span>
      {['Background', 'Lower', 'Main', 'Overlay'].map((name, index) =>
        item(name, s => s.moveToLayer(panelId, ids, index), !ids.length || hasLocked))}
    </div>
  </div>, document.body)
}
