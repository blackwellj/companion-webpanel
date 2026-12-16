/**
 * VirtualSurfaceManager.ts
 *
 * Verwaltet alle VirtualSurfaceSession-Instanzen (eine pro virtualCompanionDeck-Element).
 *
 * Aufgaben:
 *  - sync(settings): Diff gegen aktive Sessions — neue starten, entfernte stoppen
 *  - KEY-STATE-Events weiterleiten → StateStore → vDelta an Frontend broadcasen
 *  - Status-Events → vSessionStatus an Frontend broadcasen
 *  - getSnapshot(deviceId): vSnapshot-Daten aus StateStore lesen (für neue WS-Clients)
 */
import { Settings, VirtualCompanionDeckElement, VDeltaMessage, VDeltaBatchMessage, VSessionStatusMessage, VSnapshotMessage } from '@cwp/shared'
import { VirtualSurfaceSession } from './satellite/VirtualSurfaceSession'
import type { VirtualSurfaceStatus } from './satellite/VirtualSurfaceSession'
import { StateStore } from './state/StateStore'

type BroadcastFn = (msg: VDeltaBatchMessage | VSessionStatusMessage | VSnapshotMessage) => void

/**
 * Orchestriert VirtualSurfaceSession-Instanzen.
 * Eine Session pro virtualCompanionDeck-Element (identifiziert über deviceId).
 */
/** Batch-Fenster in ms: alle vDelta-Events in diesem Zeitraum werden gebündelt gesendet */
const BATCH_WINDOW_MS = 30

export class VirtualSurfaceManager {
  private sessions = new Map<string, VirtualSurfaceSession>()
  private sessionConfig = new Map<string, string>()
  private stopping = new Map<string, Promise<void>>()
  private latest: Settings | null = null
  private store: StateStore
  private broadcast: BroadcastFn

  /** Puffer für noch nicht gesendete vDelta-Nachrichten */
  private deltaBuffer: VDeltaMessage[] = []
  /** Timer-Handle für den laufenden Batch-Flush */
  private batchTimer: NodeJS.Timeout | null = null

  constructor(store: StateStore, broadcast: BroadcastFn) {
    this.store = store
    this.broadcast = broadcast
  }

  /**
   * Synchronisiert Sessions mit dem aktuellen Settings-Stand.
   * Neue virtualCompanionDeck-Elemente bekommen eine Session, entfernte werden gestoppt.
   * Wird nach jedem Settings-Save und beim Start aufgerufen.
   */
  sync(settings: Settings): void {
    this.latest = settings
    const desired = new Map<string, { element: VirtualCompanionDeckElement; config: string }>()
    for (const panel of settings.panels) {
      for (const element of panel.elements) {
        if (element.type !== 'virtualCompanionDeck') continue
        const host = settings.hosts.find(h => h.id === element.hostId)
        if (!host || host.autoConnect === false) continue
        const config = JSON.stringify([host.id, host.host, host.satellite.wsPort,
          element.surfaceName, element.grid.cols, element.grid.rows])
        desired.set(element.deviceId, { element, config })
      }
    }

    for (const [deviceId, session] of this.sessions) {
      if (desired.get(deviceId)?.config === this.sessionConfig.get(deviceId)) continue
      this.sessions.delete(deviceId)
      this.sessionConfig.delete(deviceId)
      this.clearKeys(deviceId)
      this.broadcast({ t: 'vSessionStatus', deviceId, status: 'stale' })
      // Remove the old registration before reusing the same device ID.
      const stopped = session.stop().catch(() => {}).then(() => {
        this.stopping.delete(deviceId)
        if (this.latest) this.sync(this.latest)
      })
      this.stopping.set(deviceId, stopped)
    }

    for (const [deviceId, { element, config }] of desired) {
      if (!this.sessions.has(deviceId) && !this.stopping.has(deviceId)) {
        this.sessionConfig.set(deviceId, config)
        this.createSession(element, settings)
      }
    }
  }

  /**
   * Liefert Snapshot-Daten für einen neuen Frontend-Client.
   * Gibt alle aktiven deviceIds + deren Key-States zurück.
   */
  getAllSnapshots(): Array<{ deviceId: string; keys: Record<string, import('@cwp/shared').KeyState> }> {
    const result = []
    for (const deviceId of this.sessions.keys()) {
      result.push({ deviceId, keys: this.store.getVirtualSnapshot(deviceId) })
    }
    return result
  }

  /**
   * Leitet KEY-PRESS vom Frontend an die richtige Session weiter.
   */
  handleVPress(deviceId: string, keyIndex: number, pressed: boolean): boolean {
    const session = this.sessions.get(deviceId)
    if (!session) {
      console.warn(`[VirtualSurfaceManager] Kein Session für deviceId "${deviceId}"`)
      return false
    }
    return session.sendKeyPress(keyIndex, pressed)
  }

  /**
   * Liefert aktuellen Status aller Sessions (für neue Frontend-Clients).
   */
  getAllStatuses(): Array<{ deviceId: string; status: VirtualSurfaceStatus }> {
    return [...this.sessions.entries()].map(([deviceId, session]) => ({
      deviceId,
      status: session.getStatus(),
    }))
  }

  /**
   * Stoppt alle Sessions (Graceful Shutdown).
   */
  async stop(): Promise<void> {
    // Laufenden Batch-Timer abbrechen — kein Flush nötig, Frontend trennt sich sowieso
    if (this.batchTimer) {
      clearTimeout(this.batchTimer)
      this.batchTimer = null
    }
    this.deltaBuffer = []
    this.latest = null
    const sessions = [...this.sessions.values()]
    this.sessions.clear()
    this.sessionConfig.clear()
    await Promise.all([...this.stopping.values(), ...sessions.map(session => session.stop())])
  }

  // ─── Private ───────────────────────────────────────────────────────────────

  /**
   * Sendet alle gepufferten Deltas als ein vDeltaBatch an das Frontend.
   * Wird nach BATCH_WINDOW_MS ausgelöst.
   */
  private flushBatch(): void {
    this.batchTimer = null
    if (this.deltaBuffer.length === 0) return
    const deltas = this.deltaBuffer
    this.deltaBuffer = []
    this.broadcast({ t: 'vDeltaBatch', deltas })
  }

  private clearKeys(deviceId: string): void {
    this.store.clearVirtualKeys(deviceId)
    // A queued delta from before KEYS-CLEAR must not resurrect an old key.
    this.deltaBuffer = this.deltaBuffer.filter(delta => delta.deviceId !== deviceId)
    this.broadcast({ t: 'vSnapshot', deviceId, keys: {} })
  }

  private createSession(el: VirtualCompanionDeckElement, settings: Settings): void {
    const host = settings.hosts.find(h => h.id === el.hostId)
    if (!host) {
      console.warn(`[VirtualSurfaceManager] Host "${el.hostId}" nicht in Settings — Session nicht gestartet`)
      return
    }

    const session = new VirtualSurfaceSession(
      el.deviceId,
      el.surfaceName,
      el.grid.cols,
      el.grid.rows,
      host.host,
      host.satellite.wsPort,
    )

    session.on('keyState', (keyIndex: number, state: Partial<import('@cwp/shared').KeyState>) => {
      if (this.sessions.get(el.deviceId) !== session) return
      const delta = this.store.setVirtualKey(el.deviceId, keyIndex, state)
      if (delta) {
        // Delta in Puffer legen — nach BATCH_WINDOW_MS gebündelt senden
        this.deltaBuffer.push({ t: 'vDelta', deviceId: el.deviceId, keyIndex, ...delta })
        if (!this.batchTimer) {
          this.batchTimer = setTimeout(() => this.flushBatch(), BATCH_WINDOW_MS)
        }
      }
    })

    session.on('keysClear', () => {
      if (this.sessions.get(el.deviceId) === session) this.clearKeys(el.deviceId)
    })

    session.on('status', (status: VirtualSurfaceStatus) => {
      if (this.sessions.get(el.deviceId) !== session) return
      if (status !== 'connected') this.clearKeys(el.deviceId)
      this.broadcast({ t: 'vSessionStatus', deviceId: el.deviceId, status })
    })

    this.sessions.set(el.deviceId, session)
    session.start()
  }
}
