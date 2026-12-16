import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { MAX_DELETED_PANELS } from '@cwp/shared'
import { useAppStore } from '../../store/useAppStore'

export function RecentlyDeletedPanels({ onClose, onSave }: { onClose: () => void; onSave?: () => void | Promise<boolean> }) {
  const { t } = useTranslation()
  const archived = useAppStore(s => s.settings?.deletedPanels)
  const restore = useAppStore(s => s.restorePanel)
  const permanentlyRemove = useAppStore(s => s.removeDeletedPanel)
  const role = useAppStore(s => s.accessRole)
  const [confirm, setConfirm] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current
    if (!node || typeof node.showModal !== 'function') return
    node.showModal()
    return () => { if (node.open) node.close() }
  }, [])
  async function act(run: () => boolean, success: string) {
    if (pending) return
    if (!run()) { setNotice(t('toolbar.recoveryUnavailable')); return }
    setPending(true)
    setConfirm(null)
    try {
      const saved = (await onSave?.()) === true
      setNotice(saved ? success : t('toolbar.recoveryUnsaved'))
    } catch { setNotice(t('toolbar.recoveryUnsaved')) }
    finally { setPending(false) }
  }
  if (role !== 'editor') return null
  const rows = archived ?? []
  return createPortal(<dialog ref={dialog} aria-labelledby="recent-panel-title" onCancel={event => { event.preventDefault(); onClose() }}
    style={{ width: 'min(540px, calc(100vw - 24px))', maxHeight: '80vh', color: '#e9edf2', background: '#1a2030',
      border: '1px solid #53647c', borderRadius: 10, padding: 18 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
      <strong id="recent-panel-title">{t('toolbar.recentlyDeleted')}</strong>
      <button autoFocus type="button" onClick={onClose}>{t('toolbar.closeRecovery')}</button>
    </div>
    <p>{t('toolbar.panelRetention', { max: MAX_DELETED_PANELS })}</p>
    {!rows.length && <p>{t('toolbar.noDeletedPanels')}</p>}
    <ul style={{ display: 'grid', gap: 8, listStyle: 'none', padding: 0 }}>
      {rows.map(({ panel, deletedAt }) => <li key={panel.id} style={{ display: 'grid', gap: 6, padding: '8px 0', borderTop: '1px solid #39465a' }}>
        <div style={{ overflowWrap: 'anywhere' }}><b>{panel.name}</b> · <time dateTime={new Date(deletedAt).toISOString()}>{new Date(deletedAt).toLocaleString()}</time></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {confirm !== panel.id ? <>
            <button type="button" disabled={pending} aria-label={t('toolbar.restoreNamedPanel', { name: panel.name })}
              onClick={() => void act(() => restore(panel.id), t('toolbar.panelRestored', { name: panel.name }))}>{t('toolbar.restorePanel')}</button>
            <button type="button" disabled={pending} aria-label={t('toolbar.permanentNamedPanel', { name: panel.name })}
              onClick={() => setConfirm(panel.id)}>{t('toolbar.permanentPanel')}</button>
          </> : <>
            <span role="status">{t('toolbar.confirmPermanentPanel', { name: panel.name })}</span>
            <button type="button" disabled={pending} onClick={() => setConfirm(null)}>{t('toolbar.cancelShortcut')}</button>
            <button type="button" disabled={pending} onClick={() => void act(() => permanentlyRemove(panel.id), t('toolbar.panelPermanentlyRemoved'))}>{t('toolbar.confirmPermanentAction')}</button>
          </>}
        </div>
      </li>)}
    </ul>
    {notice && <p role="status">{notice}</p>}
  </dialog>, document.body)
}
