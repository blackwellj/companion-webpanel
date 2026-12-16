import { useEffect, useCallback } from 'react'
import { normalizeSettings, type Settings } from '@cwp/shared'
import { useAppStore, selectDirty } from '../store/useAppStore'
import i18n, { getStoredLanguage } from '../i18n'

const SETTINGS_URL = '/api/settings'
export const CLIENT_ID = Math.random().toString(36).slice(2, 12)
let revision: string | null = null
export const getSettingsRevision = (): string | null => revision
let savePending = false
let loadCounter = 0

export async function reloadSettings(): Promise<boolean> {
  const counter = ++loadCounter
  const before = useAppStore.getState().settings
  try {
    const res = await fetch(SETTINGS_URL, { cache: 'no-store' })
    if (!res.ok) throw new Error('Unable to load Sidekick settings.')
    const data = normalizeSettings(await res.json())
    const store = useAppStore.getState()
    if (counter !== loadCounter || store.settings !== before || savePending) return false
    const operator = res.headers.get('X-Sidekick-Role') === 'operator'
    revision = res.headers.get('ETag')
    useAppStore.setState(operator ? { accessRole: 'operator', mode: 'view' } : { accessRole: 'editor' })
    store.setSettings(data)
    store.markSaved(data)
    store.clearSelection()
    return true
  } catch (err) {
    console.error('[Settings] Load failed:', err)
    if (counter === loadCounter) useAppStore.getState().showToast({
      kind: 'error', text: 'Sidekick could not load its settings.', sticky: true,
      action: { label: 'Retry', run: () => void reloadSettings() },
    })
    return false
  }
}

function downloadLocalDraft(): void {
  const settings = useAppStore.getState().settings
  if (!settings) return
  const payload = new Blob([JSON.stringify(settings, null, 2) + '\n'], { type: 'application/json' })
  const url = URL.createObjectURL(payload)
  const a = document.createElement('a')
  a.href = url
  a.download = 'sidekick-unsaved-draft.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function showSaveConflictNotice(saveBlocked: boolean): void {
  useAppStore.getState().showToast({
    kind: 'warn', sticky: true,
    text: saveBlocked
      ? 'Save blocked: another editor saved first. Your local edits are still here.'
      : 'Another editor saved changes. Your local edits are still here, but cannot overwrite their version.',
    action: { label: 'Reload and discard local edits', run: () => void reloadSettings() },
    secondaryAction: { label: 'Download my unsaved draft', run: downloadLocalDraft },
  })
}

export function useSettings(): { saveSettings: (s: Settings) => Promise<boolean> } {
  const setSettings = useAppStore((s) => s.setSettings)
  const dirty = useAppStore(selectDirty)

  useEffect(() => {
    void reloadSettings().then(ok => {
      if (!ok) return
      const data = useAppStore.getState().settings
      if (data?.language && !getStoredLanguage()) void i18n.changeLanguage(data.language)
    })
  }, [])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const saveSettings = useCallback(async (updated: Settings): Promise<boolean> => {
    if (savePending) return false
    if (!revision) {
      useAppStore.getState().showToast({
        kind: 'error', text: 'No settings revision is available. Reload Sidekick before saving.', sticky: true,
      })
      return false
    }
    savePending = true
    setSettings(updated)
    try {
      const res = await fetch(`${SETTINGS_URL}?client=${CLIENT_ID}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'If-Match': revision },
        body: JSON.stringify(updated),
      })
      if (res.status === 412) {
        showSaveConflictNotice(true)
        return false
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: res.statusText }))
        throw new Error(err.error ?? res.statusText)
      }
      revision = res.headers.get('ETag')
      const store = useAppStore.getState()
      // A newer edit made during the request must remain dirty.
      store.markSaved(updated)
      if (store.toast?.sticky) store.clearToast()
      return true
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err)
      useAppStore.getState().showToast({ kind: 'error', text: `${i18n.t('toast.saveFailed')}: ${detail}`, sticky: true })
      return false
    } finally {
      savePending = false
    }
  }, [setSettings])
  return { saveSettings }
}
