import { copyElementIdentity, newId } from '../utils/editorIds'
import { create } from 'zustand'
import {
  KeyState,
  Settings,
  HostProfile,
  Panel,
  AnyElement,
  DeltaMessage,
  SnapshotMessage,
  SessionStatusMessage,
  HostInfoMessage,
  DiscoveredHost,
  DiscoveryMessage,
  VDeltaMessage,
  VSnapshotMessage,
  VSessionStatusMessage,
  pageKey,
  defaultLayerFor,
  MAX_DELETED_PANELS,
} from '@cwp/shared'
import {
  ViewPref,
  loadViewPrefs,
  saveViewPrefs,
  effectiveAutoZoom,
  pickInitialPanelId,
  rememberActivePanel,
  loadKiosk,
  persistKiosk,
  loadLocked,
  persistLocked,
  MANUAL_ZOOM_MIN,
  MANUAL_ZOOM_MAX,
  FIT_ZOOM_MIN,
  FIT_ZOOM_MAX,
} from '../utils/deviceView'

type PanelSnapshot = { panelId: string; panel: Panel }
const HISTORY_LIMIT = 100
const pushHistory = (items: PanelSnapshot[], entry: PanelSnapshot) => [...items.slice(1 - HISTORY_LIMIT), entry]

type SessionStatus = SessionStatusMessage['status']

/** Kurze Rückmeldung am unteren Bildschirmrand (Speicherfehler, Remote-Änderung, …) */
export interface Toast {
  /** Fortlaufende ID — neuer Toast ersetzt den alten und startet den Auto-Dismiss neu */
  id: number
  kind: 'info' | 'warn' | 'error'
  text: string
  /** Optionaler Aktions-Button (z.B. "Neu laden") */
  secondaryAction?: { label: string; run: () => void }
  action?: { label: string; run: () => void }
  /** true = bleibt stehen bis der User ihn schließt */
  sticky?: boolean
}

export interface AppStore {
  // ─── Settings ────────────────────────────────────────────────────────────
  settings: Settings | null
  activePanelId: string | null
  setSettings: (s: Settings) => void
  setActivePanelId: (id: string) => void
  getActivePanel: () => Panel | null
  /**
   * Zuletzt gespeicherter/geladener Settings-Stand (Referenz).
   * settings !== savedSettings ⇒ es gibt ungespeicherte Änderungen (siehe selectDirty).
   */
  savedSettings: Settings | null
  accessRole: 'editor' | 'operator'
  /** Markiert einen Settings-Stand als gespeichert (nach Laden bzw. erfolgreichem POST). */
  markSaved: (s: Settings) => void

  // ─── Geräte-lokale Ansicht (localStorage + URL, NICHT in settings.json) ────
  /** key: panelId → Zoom/Fit dieses Geräts */
  viewPrefs: Record<string, ViewPref>
  /** Effektiver Zoom des aktiven Panels (für nicht-reaktive Zugriffe in Event-Handlern) */
  getZoom: () => number
  /** Kiosk: Toolbar im View-Mode ausgeblendet */
  kiosk: boolean
  setKiosk: (v: boolean) => void
  /** Show-Lock: Edit-Mode und Tastatur-Shortcuts gesperrt (Schutz im Live-Betrieb) */
  locked: boolean
  setLocked: (v: boolean) => void

  // ─── Toast ────────────────────────────────────────────────────────────────
  toast: Toast | null
  showToast: (t: Omit<Toast, 'id'>) => void
  clearToast: () => void

  // ─── Canvas Mode ─────────────────────────────────────────────────────────
  mode: 'view' | 'edit'
  setMode: (mode: 'view' | 'edit') => void
  toggleMode: () => void

  // ─── Button State ─────────────────────────────────────────────────────────
  /** key: "hostId:page:row:col" → KeyState */
  buttons: Record<string, KeyState>
  applyDelta: (msg: DeltaMessage) => void
  applySnapshot: (msg: SnapshotMessage) => void

  // ─── Session Status ───────────────────────────────────────────────────────
  /** key: hostId → status (pro Host, nicht pro Page) */
  sessionStatus: Record<string, SessionStatus>
  applySessionStatus: (msg: SessionStatusMessage) => void
  /** Alle bekannten Sessions auf 'stale' setzen — bei WS-Disconnect zum Backend */
  markAllSessionsStale: () => void

  // ─── Host Info (Companion-Version nach Handshake) ─────────────────────────
  /** key: hostId → { companionVersion, apiVersion } */
  hostInfo: Record<string, { companionVersion: string; apiVersion: string }>
  applyHostInfo: (msg: HostInfoMessage) => void

  // ─── mDNS-Discovery (transient, nur solange HostManagerModal offen) ────────
  discoveredHosts: DiscoveredHost[]
  applyDiscovery: (msg: DiscoveryMessage) => void

  // ─── Virtual Deck State ───────────────────────────────────────────────────
  /** key: deviceId → Record<keyIndex as string, KeyState> */
  virtualKeys: Record<string, Record<string, KeyState>>
  applyVDelta: (msg: VDeltaMessage) => void
  applyVSnapshot: (msg: VSnapshotMessage) => void
  getVirtualKeyState: (deviceId: string, keyIndex: number) => KeyState | undefined

  /** key: deviceId → status */
  virtualSessionStatus: Record<string, 'connecting' | 'connected' | 'stale' | 'error' | 'version-error'>
  applyVSessionStatus: (msg: VSessionStatusMessage) => void
  getVirtualSessionStatus: (deviceId: string) => string | undefined

  // ─── Host CRUD ────────────────────────────────────────────────────────────
  addHost: (host: HostProfile) => void
  updateHost: (host: HostProfile) => void
  /** Löscht einen Host. deleteRefs=true entfernt auch alle Panel-Elemente die diesen Host referenzieren. */
  removeHost: (hostId: string, deleteRefs: boolean) => void

  // ─── Panel CRUD ───────────────────────────────────────────────────────────
  /** Neues leeres Panel anlegen, wird sofort aktiv */
  createPanel: (name: string) => Panel
  renamePanel: (panelId: string, name: string) => void
  /** Panel löschen. Falls aktiv, wird das nächste Panel aktiviert. Gibt false zurück wenn es das letzte Panel ist. */
  deletePanel: (panelId: string) => boolean
  restorePanel: (panelId: string) => boolean
  removeDeletedPanel: (panelId: string) => boolean
  /**
   * Setzt den Zoom-Faktor eines Panels — geräte-lokal (viewPrefs), nicht in settings.
   * Manuell: klemmt auf [0.2, 2.0]. fit=true (vom Fit-Observer): weiter Bereich [0.05, 10].
   */
  setZoom: (panelId: string, zoom: number, fit?: boolean) => void
  /** Aktiviert/Deaktiviert Auto-Zoom (Fit-to-Window) für ein Panel — geräte-lokal. */
  setAutoZoom: (panelId: string, value: boolean) => void
  /** Dupliziert ein Panel mit allen Elementen (neue IDs), wechselt dazu. */
  duplicatePanel: (panelId: string) => Panel
  /** Kopiert Elemente aus sourcePanelId nach targetPanelId mit +75px Offset und neuen IDs. */
  copyElementsToPanel: (sourcePanelId: string, targetPanelId: string, elementIds: string[]) => void

  // ─── Edit Mode ────────────────────────────────────────────────────────────
  selectedIds: Set<string>
  selectElement: (id: string, addToSelection: boolean) => void
  selectElements: (ids: string[]) => void
  clearSelection: () => void

  updateElementGeometry: (
    panelId: string,
    elementId: string,
    patch: Partial<{ x: number; y: number; w: number; h: number }>,
  ) => void

  updateElement: (panelId: string, elementId: string, patch: Partial<AnyElement>) => void

  _undoStack: PanelSnapshot[]
  _redoStack: PanelSnapshot[]
  saveUndoSnapshot: (elementIds: string[], panelId?: string) => void
  undo: () => void
  redo: () => void

  duplicateElements: (panelId: string, ids: string[]) => void
  deleteElements: (panelId: string, ids: string[]) => void
  addElement: (panelId: string, element: AnyElement) => void
  addElements: (panelId: string, elements: AnyElement[]) => void
  setElementsLocked: (panelId: string, elementIds: string[], locked: boolean) => void

  // ─── Edit UI State ────────────────────────────────────────────────────────
  showHostLabels: boolean
  setShowHostLabels: (v: boolean) => void

  // ─── Layer System ─────────────────────────────────────────────────────────
  /** Move one or more elements to a named layer (0=Background … 3=Overlay). Works for multi-select. */
  moveToLayer: (panelId: string, elementIds: string[], layer: number) => void
  /** Move one element one step forward within its layer */
  bringForward: (panelId: string, elementId: string) => void
  /** Move one element one step backward within its layer */
  sendBackward: (panelId: string, elementId: string) => void

  // ─── Style Copy/Paste ─────────────────────────────────────────────────────
  copiedStyle: {
    type: AnyElement['type']
    w: number
    h: number
    /** style (shape/label/channelStrip) oder render (companionButton/virtualCompanionDeck) */
    payload: Record<string, unknown>
  } | null
  copyElementStyle: (panelId: string, elementId: string) => void
  pasteElementStyle: (panelId: string, targetIds: string[]) => void

  // ─── Helpers ──────────────────────────────────────────────────────────────
  getButtonState: (hostId: string, page: number, row: number, col: number) => KeyState | undefined
  /** Verbindungsstatus eines Hosts (kein page-Parameter mehr nötig) */
  getSessionStatus: (hostId: string) => SessionStatus | undefined
  /** Gibt true zurück wenn hostId in settings.hosts existiert */
  hostExists: (hostId: string) => boolean
}

/** true wenn es ungespeicherte Änderungen an den Settings gibt */
export const selectDirty = (s: AppStore): boolean =>
  s.settings !== null && s.settings !== s.savedSettings

/** Effektiver Zoom des aktiven Panels auf diesem Gerät */
export const selectZoom = (s: AppStore): number =>
  (s.activePanelId ? s.viewPrefs[s.activePanelId]?.zoom : undefined) ?? 1

/** Effektiver Fit-Zustand des aktiven Panels (Default: Fit bei fixem Canvas) */
export const selectAutoZoom = (s: AppStore): boolean => {
  const panel = s.settings?.panels.find((p) => p.id === s.activePanelId)
  return effectiveAutoZoom(panel, s.activePanelId ? s.viewPrefs[s.activePanelId] : undefined)
}

export const selectCanUndo = (s: AppStore): boolean => s._undoStack.some(entry => entry.panelId === s.activePanelId)
export const selectCanRedo = (s: AppStore): boolean => s._redoStack.some(entry => entry.panelId === s.activePanelId)

function stepPanelHistory(state: AppStore, from: "_undoStack" | "_redoStack", to: "_undoStack" | "_redoStack"): Partial<AppStore> {
  const { settings, activePanelId } = state
  const index = state[from].map(entry => entry.panelId).lastIndexOf(activePanelId ?? "")
  const current = settings?.panels.find(panel => panel.id === activePanelId)
  if (!settings || !current || index === -1) return state
  const snapshot = state[from][index]
  const next = { ...settings, panels: settings.panels.map(panel => panel.id === current.id ? snapshot.panel : panel) }
  const saved = state.savedSettings
  return {
    [from]: state[from].filter((_, idx) => idx !== index),
    [to]: pushHistory(state[to], { panelId: current.id, panel: current }),
    settings: saved && JSON.stringify(next) === JSON.stringify(saved) ? saved : next,
    selectedIds: new Set([...state.selectedIds].filter(id => snapshot.panel.elements.some(el => el.id === id))),
  }
}

let toastCounter = 0

export const useAppStore = create<AppStore>((rawSet, get) => {
  let typingGroup: { key: string; at: number } | undefined
  let geometryGroup: { panelId: string; recorded: boolean } | undefined
  const set = (update: Partial<AppStore> | ((s: AppStore) => Partial<AppStore>), typingKey?: string): void =>
    rawSet(state => {
      const changes = typeof update === 'function' ? update(state) : update
      if (!changes.settings || !state.settings || changes.settings === state.settings || changes._undoStack) return changes
      const nextPanels = new Map(changes.settings.panels.map(panel => [panel.id, panel]))
      const edited = state.settings.panels.filter(panel => {
        const next = nextPanels.get(panel.id)
        return next && next !== panel && JSON.stringify(next) !== JSON.stringify(panel)
      })
      if (!edited.length) {
        return JSON.stringify(changes.settings) === JSON.stringify(state.settings) ? { ...changes, settings: state.settings } : changes
      }
      const now = Date.now()
      const coalescing = typingKey && typingGroup?.key === typingKey && now - typingGroup.at < 750
      typingGroup = typingKey ? {key:typingKey, at:now} : undefined
      let history = state._undoStack
      for (const panel of edited) {
        if (geometryGroup?.panelId === panel.id) {
          if (geometryGroup.recorded) continue
          geometryGroup.recorded = true
        }
        if (!coalescing) history = pushHistory(history, { panelId: panel.id, panel })
      }
      return { ...changes, _undoStack: history, _redoStack: state._redoStack.filter(entry => !edited.some(panel => panel.id === entry.panelId)) }
    })
  return ({
  // ─── Settings ─────────────────────────────────────────────────────────────
  settings: null,
  activePanelId: null,
  savedSettings: null,
  accessRole: 'editor',

  setSettings: (settings) => {
    const prevActive = get().activePanelId
    // activePanelId nur ändern wenn das aktuelle Panel nicht mehr in den neuen Settings existiert.
    // Beim ersten Laden entscheidet das Gerät: URL-Parameter → zuletzt aktives Panel → erstes Panel.
    const stillExists = settings.panels.some((p) => p.id === prevActive)
    const activePanelId = stillExists ? prevActive : pickInitialPanelId(settings.panels)
    const previous = get().settings
    const samePanels = previous?.panels.length === settings.panels.length && settings.panels.every((panel, i) => panel === previous.panels[i])
    if (samePanels) set({ settings, activePanelId })
    else {
      geometryGroup = undefined
      typingGroup = undefined
      rawSet({ settings, activePanelId, _undoStack: [], _redoStack: [] })
    }
    if (!stillExists) rememberActivePanel(settings.panels.find((p) => p.id === activePanelId))
  },

  markSaved: (settings) => { typingGroup = undefined; set({ savedSettings: settings }) },

  setActivePanelId: (id) => {
    set({ activePanelId: id })
    rememberActivePanel(get().settings?.panels.find((p) => p.id === id))
  },

  // ─── Geräte-lokale Ansicht ────────────────────────────────────────────────
  viewPrefs: loadViewPrefs(),
  getZoom: () => selectZoom(get()),

  kiosk: loadKiosk(),
  setKiosk: (v) => {
    persistKiosk(v)
    set({ kiosk: v })
  },

  locked: loadLocked(),
  setLocked: (v) => {
    persistLocked(v)
    // Sperren erzwingt den View-Mode — sonst bliebe ein offener Edit-Mode bedienbar
    set((s) => (v ? { locked: true, mode: 'view', selectedIds: new Set<string>() } : { ...s, locked: false }))
  },

  // ─── Toast ────────────────────────────────────────────────────────────────
  toast: null,
  showToast: (t) => set({ toast: { ...t, id: ++toastCounter } }),
  clearToast: () => set({ toast: null }),

  getActivePanel: () => {
    const { settings, activePanelId } = get()
    if (!settings || !activePanelId) return null
    return settings.panels.find((p) => p.id === activePanelId) ?? null
  },

  // ─── Mode ─────────────────────────────────────────────────────────────────
  mode: 'view',
  // Show-Lock: Wechsel in den Edit-Mode wird ignoriert solange gesperrt
  setMode: (mode) => set((s) => ((s.locked || s.accessRole === 'operator') && mode === 'edit' ? s : { mode })),
  toggleMode: () => set((s) => (s.locked || s.accessRole === 'operator' ? s : { mode: s.mode === 'view' ? 'edit' : 'view' })),

  // ─── Buttons ──────────────────────────────────────────────────────────────
  buttons: {},

  applyDelta: (msg) => {
    // Key-Format: "hostId:page:row:col"
    const k = `${pageKey(msg.hostId, msg.page)}:${msg.row}:${msg.col}`
    set((s) => ({
      buttons: {
        ...s.buttons,
        [k]: {
          ...s.buttons[k],
          ...(msg.bgColor !== undefined && { bgColor: msg.bgColor }),
          ...(msg.textColor !== undefined && { textColor: msg.textColor }),
          ...(msg.text !== undefined && { text: msg.text }),
          ...(msg.bitmap !== undefined && { bitmap: msg.bitmap }),
        },
      },
    }))
  },

  applySnapshot: (msg) => {
    // msg.keys: Record<"row:col", KeyState>
    const prefix = pageKey(msg.hostId, msg.page)
    const updates: Record<string, KeyState> = {}
    for (const [rowCol, state] of Object.entries(msg.keys)) {
      updates[`${prefix}:${rowCol}`] = state
    }
    set((s) => {
      const filtered = Object.fromEntries(
        Object.entries(s.buttons).filter(([k]) => !k.startsWith(prefix + ':')),
      )
      return { buttons: { ...filtered, ...updates } }
    })
  },

  // ─── Session Status ────────────────────────────────────────────────────────
  sessionStatus: {},

  applySessionStatus: (msg) => {
    // Key ist jetzt hostId (nicht mehr hostId:page)
    set((s) => ({ sessionStatus: { ...s.sessionStatus, [msg.hostId]: msg.status } }))
  },

  markAllSessionsStale: () =>
    set((s) => ({
      sessionStatus: Object.fromEntries(
        Object.keys(s.sessionStatus).map((k) => [k, 'stale' as SessionStatus]),
      ),
      virtualSessionStatus: Object.fromEntries(
        Object.keys(s.virtualSessionStatus).map((k) => [k, 'stale' as const]),
      ),
    })),

  // ─── Host Info ────────────────────────────────────────────────────────────
  hostInfo: {},

  applyHostInfo: (msg) =>
    set((s) => ({
      hostInfo: {
        ...s.hostInfo,
        [msg.hostId]: { companionVersion: msg.companionVersion, apiVersion: msg.apiVersion },
      },
    })),

  // ─── mDNS-Discovery ───────────────────────────────────────────────────────
  discoveredHosts: [],

  // Backend sendet immer die komplette Liste (kein Delta) — direkt ersetzen
  applyDiscovery: (msg) => set({ discoveredHosts: msg.hosts }),

  // ─── Virtual Deck ─────────────────────────────────────────────────────────
  virtualKeys: {},

  applyVDelta: (msg) => {
    set((s) => {
      const deviceKeys = s.virtualKeys[msg.deviceId] ?? {}
      const keyStr = String(msg.keyIndex)
      return {
        virtualKeys: {
          ...s.virtualKeys,
          [msg.deviceId]: {
            ...deviceKeys,
            [keyStr]: {
              ...deviceKeys[keyStr],
              ...(msg.bgColor !== undefined && { bgColor: msg.bgColor }),
              ...(msg.textColor !== undefined && { textColor: msg.textColor }),
              ...(msg.text !== undefined && { text: msg.text }),
              ...(msg.bitmap !== undefined && { bitmap: msg.bitmap }),
            },
          },
        },
      }
    })
  },

  applyVSnapshot: (msg) => {
    set((s) => ({
      virtualKeys: {
        ...s.virtualKeys,
        [msg.deviceId]: msg.keys as Record<string, KeyState>,
      },
    }))
  },

  getVirtualKeyState: (deviceId, keyIndex) => {
    return get().virtualKeys[deviceId]?.[String(keyIndex)]
  },

  virtualSessionStatus: {},

  applyVSessionStatus: (msg) => {
    set((s) => ({
      virtualSessionStatus: { ...s.virtualSessionStatus, [msg.deviceId]: msg.status },
    }))
  },

  getVirtualSessionStatus: (deviceId) => {
    return get().virtualSessionStatus[deviceId]
  },

  // ─── Host CRUD ────────────────────────────────────────────────────────────
  addHost: (host) =>
    set((s) => {
      if (!s.settings) return s
      return { settings: { ...s.settings, hosts: [...s.settings.hosts, host] } }
    }),

  updateHost: (host) =>
    set((s) => {
      if (!s.settings) return s
      return {
        settings: {
          ...s.settings,
          hosts: s.settings.hosts.map((h) => (h.id === host.id ? host : h)),
        },
      }
    }),

  removeHost: (hostId, deleteRefs) =>
    set((s) => {
      if (!s.settings) return s
      const hosts = s.settings.hosts.filter((h) => h.id !== hostId)
      const panels = deleteRefs
        ? s.settings.panels.map((p) => ({
            ...p,
            elements: p.elements.filter(
              (el) => !(el.type === 'companionButton' && (el as any).ref?.hostId === hostId),
            ),
          }))
        : s.settings.panels
      return { settings: { ...s.settings, hosts, panels } }
    }),

  // ─── Panel CRUD ───────────────────────────────────────────────────────────
  createPanel: (name) => {
    const panel: Panel = {
      id: newId(),
      name,
      zoom: 1,
      defaultMode: 'view',
      grid: { enabled: true, size: 40, snap: true },
      canvas: { width: 1920, height: 1080, background: '#0f141a' },
      elements: [],
    }
    set((s) => {
      if (!s.settings) return s
      return {
        settings: { ...s.settings, panels: [...s.settings.panels, panel] },
        activePanelId: panel.id,
      }
    })
    rememberActivePanel(panel)
    return panel
  },

  renamePanel: (panelId, name) =>
    set((s) => {
      if (!s.settings) return s
      return {
        settings: {
          ...s.settings,
          panels: s.settings.panels.map((p) => p.id === panelId ? { ...p, name } : p),
        },
      }
    }),

  deletePanel: (panelId) => {
    const { settings, activePanelId, mode, locked, accessRole } = get()
    if (!settings || locked || accessRole === 'operator' || settings.panels.length <= 1) return false
    const index = settings.panels.findIndex(panel => panel.id === panelId)
    if (index === -1) return false
    const deletedPanels = settings.deletedPanels ?? []
    if (deletedPanels.length >= MAX_DELETED_PANELS) {
      if (mode === 'edit') get().showToast({ kind: 'warn', text: 'Recently deleted is full. Restore or permanently remove a copy before deleting another panel.' })
      return false
    }
    const panel = settings.panels[index]
    const remaining = settings.panels.filter(p => p.id !== panelId)
    const nextActive = activePanelId === panelId ? remaining[0].id : activePanelId
    set(s => ({
      settings: { ...settings, panels: remaining, deletedPanels: [{ panel, deletedAt: Date.now(), index }, ...deletedPanels] },
      activePanelId: nextActive,
      ...(activePanelId === panelId ? { selectedIds: new Set<string>() } : {}),
      _undoStack: s._undoStack.filter(entry => entry.panelId !== panelId),
      _redoStack: s._redoStack.filter(entry => entry.panelId !== panelId),
    }))
    rememberActivePanel(remaining.find(p => p.id === nextActive))
    return true
  },

  restorePanel: (panelId) => {
    const { settings, locked, accessRole } = get()
    if (!settings || locked || accessRole === 'operator' || settings.panels.some(p => p.id === panelId)) return false
    const entry = settings.deletedPanels?.find(record => record.panel.id === panelId)
    if (!entry) return false
    const panels = [...settings.panels]
    // Preserve the ID for device links, but don't make legacy name-based links ambiguous.
    const names = new Set(panels.map(p => p.name.trim().toLowerCase()))
    let name = entry.panel.name
    for (let i = 1; names.has(name.trim().toLowerCase()); i++) {
      name = entry.panel.name + (i === 1 ? ' (restored)' : ' (restored ' + i + ')')
    }
    const panel = name === entry.panel.name ? entry.panel : { ...entry.panel, name }
    panels.splice(Math.min(entry.index, panels.length), 0, panel)
    set({ settings: { ...settings, panels, deletedPanels: settings.deletedPanels?.filter(record => record.panel.id !== panelId) } })
    return true
  },

  removeDeletedPanel: (panelId) => {
    const { settings, locked, accessRole } = get()
    if (!settings || locked || accessRole === 'operator' || !settings.deletedPanels?.some(record => record.panel.id === panelId)) return false
    set({ settings: { ...settings, deletedPanels: settings.deletedPanels.filter(record => record.panel.id !== panelId) } })
    return true
  },

  // Zoom/Fit sind geräte-lokal: sie landen in viewPrefs (localStorage), NICHT in settings.
  // Dadurch überschreibt ein Gerät nie den Zoom eines anderen, und Zoomen macht
  // die Settings nicht "dirty". Panel.zoom/autoZoom im Schema sind deprecated.
  setZoom: (panelId, zoom, fit = false) =>
    set((s) => {
      if (!s.settings?.panels.some((p) => p.id === panelId)) return s
      const [min, max] = fit ? [FIT_ZOOM_MIN, FIT_ZOOM_MAX] : [MANUAL_ZOOM_MIN, MANUAL_ZOOM_MAX]
      const clamped = Math.max(min, Math.min(max, zoom))
      const prev = s.viewPrefs[panelId]
      if (prev?.zoom === clamped) return s
      const viewPrefs = { ...s.viewPrefs, [panelId]: { ...prev, zoom: clamped } }
      saveViewPrefs(viewPrefs)
      return { viewPrefs }
    }),

  setAutoZoom: (panelId, value) =>
    set((s) => {
      if (!s.settings?.panels.some((p) => p.id === panelId)) return s
      const prev = s.viewPrefs[panelId]
      const viewPrefs = { ...s.viewPrefs, [panelId]: { zoom: prev?.zoom ?? 1, autoZoom: value } }
      saveViewPrefs(viewPrefs)
      return { viewPrefs }
    }),

  duplicatePanel: (panelId) => {
    const { settings } = get()
    if (!settings) return null as unknown as Panel
    const source = settings.panels.find((p) => p.id === panelId)
    if (!source) return null as unknown as Panel
    const newPanel: Panel = {
      ...source,
      id: newId(),
      name: `${source.name} Copy`,
      elements: source.elements.map(copyElementIdentity),
    }
    set((s) => ({
      settings: { ...s.settings!, panels: [...s.settings!.panels, newPanel] },
      activePanelId: newPanel.id,
    }))
    rememberActivePanel(newPanel)
    return newPanel
  },

  copyElementsToPanel: (sourcePanelId, targetPanelId, elementIds) => {
    const { settings } = get()
    if (!settings) return
    const sourcePanel = settings.panels.find((p) => p.id === sourcePanelId)
    if (!sourcePanel) return
    const copies = sourcePanel.elements
      .filter((el) => elementIds.includes(el.id))
      .map((el) => ({ ...copyElementIdentity(el), x: el.x + 75, y: el.y + 75 }))
    set((s) => ({
      settings: {
        ...s.settings!,
        panels: s.settings!.panels.map((p) =>
          p.id !== targetPanelId ? p : { ...p, elements: [...p.elements, ...copies] },
        ),
      },
    }))
  },

  // ─── Edit Mode ────────────────────────────────────────────────────────────
  selectedIds: new Set<string>(),

  selectElement: (id, addToSelection) =>
    set((s) => {
      const next = new Set(addToSelection ? s.selectedIds : [])
      if (addToSelection && s.selectedIds.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return { selectedIds: next }
    }),

  selectElements: (ids) => set({ selectedIds: new Set(ids) }),

  clearSelection: () => set({ selectedIds: new Set() }),

  updateElementGeometry: (panelId, elementId, patch) =>
    set((s) => {
      if (!s.settings) return s
      return {
        settings: {
          ...s.settings,
          panels: s.settings.panels.map((p) =>
            p.id !== panelId
              ? p
              : {
                  ...p,
                  elements: p.elements.map((el) =>
                    el.id !== elementId || el.locked ? el : { ...el, ...patch },
                  ),
                },
          ),
        },
      }
    }),

  updateElement: (panelId, elementId, patch) => {
    const keys = Object.keys(patch)
    // Consecutive keystrokes in one text property are one panel edit.
    const typingKey = keys.length === 1 && typeof Object.values(patch)[0] === 'string'
      ? JSON.stringify([panelId, elementId, keys[0]]) : undefined
    set((s) => {
      if (!s.settings) return s
      return {
        settings: {
          ...s.settings,
          panels: s.settings.panels.map((p) =>
            p.id !== panelId
              ? p
              : {
                  ...p,
                  elements: p.elements.map((el) =>
                    el.id !== elementId ? el : el.locked
                      ? (patch.locked === false ? { ...el, locked: false } : el)
                      : { ...el, ...patch } as AnyElement,
                  ),
                },
          ),
        },
      }
    }, typingKey)
  },

  _undoStack: [],
  _redoStack: [],

  saveUndoSnapshot: (elementIds, panelId) => {
    const state = get()
    const panel = state.settings?.panels.find(p => p.id === (panelId ?? state.activePanelId))
    if (!panel?.elements.some(el => !el.locked && elementIds.includes(el.id))) return
    const group = { panelId: panel.id, recorded: false }
    geometryGroup = group
    queueMicrotask(() => { if (geometryGroup === group) geometryGroup = undefined })
  },
  undo: () => { geometryGroup = undefined; typingGroup = undefined; rawSet(s => stepPanelHistory(s, "_undoStack", "_redoStack")) },
  redo: () => { geometryGroup = undefined; typingGroup = undefined; rawSet(s => stepPanelHistory(s, "_redoStack", "_undoStack")) },

  duplicateElements: (panelId, ids) =>
    set((s) => {
      if (!s.settings) return s
      const newIds: string[] = []
      const panels = s.settings.panels.map((p) => {
        if (p.id !== panelId) return p
        const copies: typeof p.elements = []
        for (const el of p.elements) {
          if (ids.includes(el.id) && !el.locked) {
            const copy = { ...copyElementIdentity(el), x: el.x + 75, y: el.y + 75 }
            copies.push(copy)
            newIds.push(copy.id)
          }
        }
        return { ...p, elements: [...p.elements, ...copies] }
      })
      return newIds.length ? { settings: { ...s.settings, panels }, selectedIds: new Set(newIds) } : s
    }),

  deleteElements: (panelId, ids) =>
    set((s) => {
      if (!s.settings) return s
      if (!s.settings.panels.find(p => p.id === panelId)?.elements.some(el => !el.locked && ids.includes(el.id))) return s
      return {
        selectedIds: new Set(),
        settings: {
          ...s.settings,
          panels: s.settings.panels.map((p) =>
            p.id !== panelId
              ? p
              : { ...p, elements: p.elements.filter((el) => el.locked || !ids.includes(el.id)) },
          ),
        },
      }
    }),

  addElement: (panelId, element) => get().addElements(panelId, [element]),
  addElements: (panelId, elements) => set(s => {
    if (!s.settings || !elements.length) return s
    const panel = s.settings.panels.find(p => p.id === panelId)
    if (!panel) return s
    let top = panel.elements.reduce((max, el) => Math.max(max, el.z ?? 0), 0)
    const bottom = Math.max(0, panel.elements.reduce((min, el) => Math.min(min, el.z ?? 0), 0) - 1)
    const additions = elements.map(el => ({...el, z: el.z < 0 ? bottom : ++top}))
    return { settings: { ...s.settings, panels: s.settings.panels.map(p => p.id !== panelId ? p : { ...p, elements: [...p.elements, ...additions] }) }, selectedIds: new Set(additions.map(el => el.id)) }
  }),
  setElementsLocked: (panelId, elementIds, locked) => set(s => {
    if (!s.settings) return s
    const ids = new Set(elementIds)
    return {settings:{...s.settings, panels:s.settings.panels.map(panel => panel.id !== panelId ? panel : { ...panel, elements:panel.elements.map(el => ids.has(el.id) && !!el.locked !== locked ? { ...el, locked } : el) })}}
  }),

  // ─── Edit UI State ────────────────────────────────────────────────────────
  showHostLabels: false,
  setShowHostLabels: (v) => set({ showHostLabels: v }),

  // ─── Layer System ─────────────────────────────────────────────────────────
  moveToLayer: (panelId, elementIds, layer) =>
    set((s) => {
      if (!s.settings) return s
      const idSet = new Set(elementIds)
      return {
        settings: {
          ...s.settings,
          panels: s.settings.panels.map((p) =>
            p.id !== panelId ? p : {
              ...p,
              elements: p.elements.map((el) =>
                idSet.has(el.id) && !el.locked ? { ...el, layer } : el,
              ),
            },
          ),
        },
      }
    }),

  bringForward: (panelId, elementId) =>
    set((s) => {
      if (!s.settings) return s
      const panel = s.settings.panels.find((p) => p.id === panelId)
      if (!panel) return s
      const el = panel.elements.find((e) => e.id === elementId)
      if (!el || el.locked) return s
      const elLayer = el.layer ?? defaultLayerFor(el.type)
      const currentZ = el.z ?? 0
      // Only swap with elements in the same layer
      const above = panel.elements
        .filter((e) => e.id !== elementId && !e.locked && (e.layer ?? defaultLayerFor(e.type)) === elLayer && (e.z ?? 0) > currentZ)
        .sort((a, b) => (a.z ?? 0) - (b.z ?? 0))[0]
      if (!above) return s
      const aboveZ = above.z ?? 0
      return {
        settings: {
          ...s.settings,
          panels: s.settings.panels.map((p) =>
            p.id !== panelId ? p : {
              ...p,
              elements: p.elements.map((e) => {
                if (e.id === elementId) return { ...e, z: aboveZ }
                if (e.id === above.id) return { ...e, z: currentZ }
                return e
              }),
            },
          ),
        },
      }
    }),

  sendBackward: (panelId, elementId) =>
    set((s) => {
      if (!s.settings) return s
      const panel = s.settings.panels.find((p) => p.id === panelId)
      if (!panel) return s
      const el = panel.elements.find((e) => e.id === elementId)
      if (!el || el.locked) return s
      const elLayer = el.layer ?? defaultLayerFor(el.type)
      const currentZ = el.z ?? 0
      // Only swap with elements in the same layer
      const below = panel.elements
        .filter((e) => e.id !== elementId && !e.locked && (e.layer ?? defaultLayerFor(e.type)) === elLayer && (e.z ?? 0) < currentZ)
        .sort((a, b) => (b.z ?? 0) - (a.z ?? 0))[0]
      if (!below) return s
      const belowZ = below.z ?? 0
      return {
        settings: {
          ...s.settings,
          panels: s.settings.panels.map((p) =>
            p.id !== panelId ? p : {
              ...p,
              elements: p.elements.map((e) => {
                if (e.id === elementId) return { ...e, z: belowZ }
                if (e.id === below.id) return { ...e, z: currentZ }
                return e
              }),
            },
          ),
        },
      }
    }),

  // ─── Style Copy/Paste ─────────────────────────────────────────────────────
  copiedStyle: null,

  copyElementStyle: (panelId, elementId) => {
    const panel = get().settings?.panels.find((p) => p.id === panelId)
    const el = panel?.elements.find((e) => e.id === elementId)
    if (!el) return
    let payload: Record<string, unknown> = {}
    if (el.type === 'companionButton' || el.type === 'virtualCompanionDeck') {
      payload = { ...(el as any).render }
    } else {
      payload = { ...(el as any).style }
    }
    set({ copiedStyle: { type: el.type, w: el.w, h: el.h, payload } })
  },

  pasteElementStyle: (panelId, targetIds) => {
    const { copiedStyle, settings } = get()
    if (!copiedStyle || !settings) return
    const panel = settings.panels.find((p) => p.id === panelId)
    if (!panel) return
    const updates: Record<string, Partial<AnyElement>> = {}
    for (const id of targetIds) {
      const el = panel.elements.find((e) => e.id === id)
      if (!el || el.locked || el.type !== copiedStyle.type) continue
      const patch: Record<string, unknown> = { w: copiedStyle.w, h: copiedStyle.h }
      if (el.type === 'companionButton' || el.type === 'virtualCompanionDeck') {
        patch.render = { ...(el as any).render, ...copiedStyle.payload }
      } else {
        patch.style = { ...(el as any).style, ...copiedStyle.payload }
      }
      updates[id] = patch as Partial<AnyElement>
    }
    set((s) => {
      if (!s.settings) return s
      return {
        settings: {
          ...s.settings,
          panels: s.settings.panels.map((p) =>
            p.id !== panelId ? p : {
              ...p,
              elements: p.elements.map((el) =>
                updates[el.id] ? { ...el, ...updates[el.id] } as AnyElement : el,
              ),
            },
          ),
        },
      }
    })
  },

  // ─── Helpers ──────────────────────────────────────────────────────────────
  getButtonState: (hostId, page, row, col) =>
    get().buttons[`${pageKey(hostId, page)}:${row}:${col}`],

  getSessionStatus: (hostId) =>
    get().sessionStatus[hostId],

  hostExists: (hostId) =>
    (get().settings?.hosts ?? []).some((h) => h.id === hostId),
  })
})
