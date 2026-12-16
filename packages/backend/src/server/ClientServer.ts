/**
 * ClientServer.ts
 *
 * HTTP- und WebSocket-Server für alle verbundenen Browser-Clients (Frontend-PWA).
 *
 * Aufgaben:
 *  - GET  /api/settings  → liefert die geladenen Settings als JSON
 *  - POST /api/settings  → speichert neue Settings (atomisch, tmp→rename)
 *  - GET  /api/server-info → { port, addresses } — LAN-Adressen für Geräte-Links
 *  - POST /api/preview-page  → startet temporäre Subscriptions für den Button-Picker-Dialog
 *  - DELETE /api/preview-page → beendet temporäre Subscriptions (Picker geschlossen)
 *  - WebSocket-Verbindungen verwalten (connect, disconnect, broadcast)
 *  - Eingehende KEY-PRESS-Nachrichten vom Browser ans HostManager weiterleiten
 *  - Snapshots bei neuem Client-Connect senden (via onNewClient-Callback)
 *  - Press-Tracker: verfolgt pro Client welche Buttons gerade gedrückt gehalten werden,
 *    damit bei unerwartetem Disconnect automatisch PRESSED=false gesendet wird
 *  - Graceful Shutdown: alle Clients sofort terminieren, Port sauber freigeben
 */
import * as http from 'http'
import * as fs from 'fs'
import * as path from 'path'
import { WebSocketServer, WebSocket } from 'ws'
import {
  BackendToFrontend,
  FrontendToBackend,
  Settings,
  SnapshotMessage,
  VSnapshotMessage,
} from '@cwp/shared'
import { PageNameResolver } from './pageNames'
import { readModuleCatalog, readModuleValue } from './moduleCatalog'
import { companionRpc, runModuleAction, triggerName, validateBinding } from './moduleActions'
import { dispatchInput, inputValue } from './moduleInputs'
import { FeedbackReader } from './moduleFeedback'
import { normalizeSettings, stripControl } from '@cwp/shared'
import { settingsRevision, writeSettingsFile } from './settingsFiles'
import { getNetworkAccess } from './networkAccess'
import { operatorMayUseControl, operatorMayUseRoute, operatorSettings, operatorVariableKey, operatorVariableKeys } from './operatorPolicy'

export type PressHandler = (hostId: string, page: number, row: number, col: number, pressed: boolean) => boolean | void
export type RotateHandler = (hostId: string, page: number, row: number, col: number, direction: 1 | -1) => void
export type PreviewPageHandler = (hostId: string, page: number, keysPerRow: number, rows: number) => void
export type PreviewPageRemoveHandler = (hostId: string, page: number) => void
export type VPressHandler = (deviceId: string, keyIndex: number, pressed: boolean) => boolean | void
export type DiscoveryToggleHandler = () => void

// Eindeutiger Key für einen gehaltenen Button
type PressKey = `${string}:${number}:${number}:${number}`

function pressKey(hostId: string, page: number, row: number, col: number): PressKey {
  return `${hostId}:${page}:${row}:${col}`
}

// Max. POST-Body-Größe (1 MB) — schützt vor Heap-Exhaustion durch bösartige Clients
const MAX_BODY_BYTES = 1024 * 1024

// Modul-Level, einmal alloziert — vorher pro serveStatic-Call neu erzeugt
const STATIC_MIME_TYPES: Record<string, string> = {
  '.html':  'text/html',
  '.js':    'application/javascript',
  '.css':   'text/css',
  '.png':   'image/png',
  '.svg':   'image/svg+xml',
  '.ico':   'image/x-icon',
  '.json':  'application/json',
  '.txt':   'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff':  'font/woff',
}

/**
 * HTTP + WebSocket Server für Frontend-Browser-Clients.
 */
export class ClientServer {
  private httpServer: http.Server
  private wss: WebSocketServer
  private listening: Promise<void>
  private revision: string
  private clients = new Set<WebSocket>()
  private clientPresses = new Map<WebSocket, Set<PressKey>>()
  private onPress: PressHandler
  private onRotate?: RotateHandler
  private onSettingsUpdate?: (settings: Settings) => void
  private onPreviewPageAdd?: PreviewPageHandler
  private onPreviewPageRemove?: PreviewPageRemoveHandler
  private onVPress?: VPressHandler
  private onDiscoveryStart?: DiscoveryToggleHandler
  private onDiscoveryStop?: DiscoveryToggleHandler
  private settings: Settings
  private settingsPath: string
  private staticDir?: string
  // Seitennamen aus der Companion-HTTP-API (TTL-Cache, graceful bei Fehlern)
  private pageNames = new PageNameResolver()
  private activeDispatches = new Set<string>()
  private virtualKeyHolders = new Map<string, number>()
  private feedbackReader = new FeedbackReader()

  constructor(
    port: number,
    settings: Settings,
    settingsPath: string,
    onPress: PressHandler,
    onSettingsUpdate?: (s: Settings) => void,
    onPreviewPageAdd?: PreviewPageHandler,
    onPreviewPageRemove?: PreviewPageRemoveHandler,
    onRotate?: RotateHandler,
    onVPress?: VPressHandler,
    staticDir?: string,
    onDiscoveryStart?: DiscoveryToggleHandler,
    onDiscoveryStop?: DiscoveryToggleHandler,
  ) {
    this.settings = settings
    this.revision = settingsRevision(settings)
    this.settingsPath = settingsPath
    this.onPress = onPress
    this.onRotate = onRotate
    this.onSettingsUpdate = onSettingsUpdate
    this.onPreviewPageAdd = onPreviewPageAdd
    this.onPreviewPageRemove = onPreviewPageRemove
    this.onVPress = onVPress
    this.staticDir = staticDir
    this.onDiscoveryStart = onDiscoveryStart
    this.onDiscoveryStop = onDiscoveryStop

    // ─── HTTP Server ────────────────────────────────────────────────────────
    const network = getNetworkAccess()
    this.httpServer = http.createServer((req, res) => {
      const role = network.role(req)
      if (!role) { res.writeHead(403); res.end('Network access denied'); return }
      const route = req.url?.split('?')[0] ?? ''
      if (role === 'operator' && !operatorMayUseRoute(req.method, route)) {
        res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'This Sidekick action requires an editor.' })); return
      }

      if (req.method === 'OPTIONS') {
        res.writeHead(204)
        res.end()
        return
      }

      if (req.method === 'GET' && req.url === '/api/settings') {
        // Kein pretty-print — die API-Response wird nicht menschlich gelesen,
        // Frontend parst JSON sowieso. Spart 5-10 ms pro Request bei großem Settings-Objekt.
        const json = JSON.stringify(role === 'operator' ? operatorSettings(this.settings) : this.settings)
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Sidekick-Role': role, ...(role === 'editor' ? { ETag: this.revision } : {}) })
        res.end(json)

      } else if (req.method === 'GET' && req.url?.split('?')[0] === '/api/server-info') {
        // Netzwerk-Adressen dieses Rechners — der Geräte-Links-Dialog baut daraus
        // Adressen, die auch von anderen Geräten im LAN erreichbar sind (statt localhost).
        res.writeHead(200, { 'Content-Type': 'application/json' })
        const address = this.httpServer.address()
        res.end(JSON.stringify({ port: address && typeof address !== 'string' ? address.port : port, addresses: network.addresses }))

      } else if (req.method === 'POST' && req.url?.split('?')[0] === '/api/settings') {
        // Optionaler Query-Parameter ?client=<id>: identifiziert den speichernden Browser,
        // damit dieser den anschließenden settingsChanged-Broadcast ignorieren kann.
        const savingClientId =
          new URLSearchParams(req.url.split('?')[1] ?? '').get('client')?.slice(0, 64) || undefined
        let body = ''
        let aborted = false
        req.on('data', (chunk) => {
          if (aborted) return
          body += chunk
          if (body.length > MAX_BODY_BYTES) {
            aborted = true
            res.writeHead(413, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Body too large' }))
            req.destroy()
          }
        })
        req.on('end', () => {
          if (aborted) return
          try {
            const expected = req.headers['if-match']
            if (!expected || expected !== this.revision) {
              res.writeHead(expected ? 412 : 428, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
              res.end(JSON.stringify({ error: expected ? 'Settings changed elsewhere. Reload before saving.' : 'Reload Sidekick to get the current settings revision before saving.' })); return
            }
            let incoming: Settings
            try { incoming = normalizeSettings(JSON.parse(body)) }
            catch (error) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: error instanceof SyntaxError ? 'Settings contain invalid JSON.' : (error as Error).message })); return }
            writeSettingsFile(this.settingsPath, incoming)
            this.settings = incoming
            this.revision = settingsRevision(incoming)
            this.onSettingsUpdate?.(incoming)

            // Alle verbundenen Browser informieren — andere Geräte laden die Settings neu,
            // statt mit veraltetem Stand weiterzuarbeiten (Last-Write-Wins-Schutz).
            this.broadcast({ t: 'settingsChanged', clientId: savingClientId })

            console.log('[ClientServer] Settings gespeichert')
            res.writeHead(200, { 'Content-Type': 'application/json', ETag: this.revision })
            res.end(JSON.stringify({ ok: true }))

          } catch (err) {
            console.error('[ClientServer] Fehler beim Speichern der Settings:', err)
            res.writeHead(500, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Interner Fehler beim Speichern' }))
          }
        })

      } else if (req.method === 'POST' && req.url === '/api/preview-page') {
        // Temporäre Subscriptions für den Button-Picker-Dialog starten
        // Body: { hostId, page, keysPerRow, rows }
        let body = ''
        let aborted = false
        req.on('data', (chunk) => {
          if (aborted) return
          body += chunk
          if (body.length > MAX_BODY_BYTES) {
            aborted = true
            res.writeHead(413, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Body too large' }))
            req.destroy()
          }
        })
        req.on('end', () => {
          if (aborted) return
          try {
            const { hostId, page, keysPerRow, rows } = JSON.parse(body)
            if (!hostId || page === undefined || !keysPerRow || !rows) {
              res.writeHead(400, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ error: 'hostId, page, keysPerRow, rows erforderlich' }))
              return
            }
            this.onPreviewPageAdd?.(hostId, page, keysPerRow, rows)
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ ok: true }))
          } catch {
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Ungültiger Request-Body' }))
          }
        })

      } else if (req.method === 'GET' && req.url?.split('?')[0] === '/api/module-feedback') {
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', 'no-store')
        const origin = req.headers.origin
        if (origin && origin !== 'http://' + req.headers.host && origin !== 'https://' + req.headers.host) {
          res.writeHead(403); res.end(JSON.stringify({ error: 'Cross-origin feedback rejected' })); return
        }
        if (req.headers['sec-fetch-site'] === 'cross-site') { res.writeHead(403); res.end(); return }
        const url = new URL(req.url!, 'http://localhost')
        const parent = this.settings.panels.find(p => p.id === url.searchParams.get('panelId'))?.elements.find(e => e.id === url.searchParams.get('elementId'))
        const element = parent?.type === 'nativeChannelStrip' ? stripControl(parent,url.searchParams.get('slot')) : parent
        if (element?.type !== 'moduleAction' || !element.feedback) { res.writeHead(404); res.end(JSON.stringify({ error: 'Save the feedback binding first' })); return }
        const host = this.settings.hosts.find(h => h.id === element.feedback!.hostId)
        if (!host) { res.writeHead(404); res.end(JSON.stringify({ error: 'Feedback host missing' })); return }
        const fb=element.feedback
        const check=fb.requireOnline?moduleConnectionOnline(host.host,host.httpPort??8000,fb.connectionId):Promise.resolve(true)
        void check.then(online=>{if(!online)throw new Error('XR18 connection is offline');return this.feedbackReader.read(host.host, host.httpPort ?? 8000, companionRpc(host.host, host.httpPort ?? 8000), fb)})
          .then(value => { res.writeHead(200); res.end(JSON.stringify({ value })) })
          .catch(error => { res.writeHead(502); res.end(JSON.stringify({ error: error instanceof Error ? error.message : 'Feedback unavailable' })) })

      } else if (req.method === 'POST' && (req.url === '/api/module-action' || req.url === '/api/module-input' || req.url === '/api/control-test')) {
        res.setHeader('Content-Type', 'application/json')
        // This endpoint is same-origin only; clients reference saved widgets, not arbitrary RPC calls.
        const origin = req.headers.origin
        if (origin && origin !== 'http://' + req.headers.host && origin !== 'https://' + req.headers.host) {
          res.writeHead(403); res.end(JSON.stringify({ error: 'Cross-origin action rejected' })); return
        }
        if (!req.headers['content-type']?.startsWith('application/json')) {
          res.writeHead(415); res.end(JSON.stringify({ error: 'JSON required' })); return
        }
        let body = '', aborted = false
        req.on('data', chunk => {
          if (aborted) return
          body += chunk
          if (body.length > 4096) { aborted = true; res.writeHead(413); res.end(); req.destroy() }
        })
        req.on('end', () => {
          if (aborted) return
          let panelId: unknown, elementId: unknown, value: unknown, slot: unknown, keyIndex: unknown
          try { ({ panelId, elementId, value, slot, keyIndex } = JSON.parse(body)) } catch { res.writeHead(400); res.end(JSON.stringify({ error: 'Invalid request' })); return }
          const parent = this.settings.panels.find(p => p.id === panelId)?.elements.find(e => e.id === elementId)
          const test = req.url === '/api/control-test'
          const held = (key: PressKey) => [...this.clientPresses.values()].some(presses => presses.has(key))
          const failTest = (status: number, error: string) => { res.writeHead(status); res.end(JSON.stringify({ error })) }
          if (test) {
            if (role !== 'editor') { failTest(403, 'Control tests require editor access'); return }
            if (req.headers['if-match'] !== this.revision) { failTest(412, 'Saved settings changed. Reload before testing.'); return }
            if (parent?.type === 'virtualCompanionDeck') {
              if (typeof keyIndex !== 'number' || !Number.isSafeInteger(keyIndex) || keyIndex < 0 || keyIndex >= parent.grid.cols * parent.grid.rows) { failTest(400, 'Select a key on this deck'); return }
              if (this.virtualKeyHolders.has(JSON.stringify([parent.deviceId, keyIndex]))) { failTest(409, 'This key is already held'); return }
              try {
                if (this.onVPress?.(parent.deviceId, keyIndex, true) !== true) { failTest(503, 'Virtual Companion deck is unavailable'); return }
                if (this.onVPress?.(parent.deviceId, keyIndex, false) !== true) { failTest(502, 'Key press was sent, but release could not be confirmed as sent'); return }
              } catch { failTest(502, 'Virtual deck dispatch failed; check its connection'); return }
              res.writeHead(202); res.end(JSON.stringify({ status: 'sent' })); return
            }
            const ref = parent?.type === 'companionButton' ? parent.ref :
              parent?.type === 'channelStrip' ? slot === 'solo' ? parent.refs.solo : slot === 'main' ? parent.refs.button.ref : undefined : undefined
            if (ref) {
              if (!this.settings.hosts.some(host => host.id === ref.hostId) || ![ref.page,ref.row,ref.col].every(Number.isSafeInteger) || ref.page < 1 || ref.row < 0 || ref.col < 0) { failTest(400, 'The saved cue binding is invalid'); return }
              if (held(pressKey(ref.hostId, ref.page, ref.row, ref.col))) { failTest(409, 'This cue is already held'); return }
              try {
                if (this.onPress(ref.hostId, ref.page, ref.row, ref.col, true) !== true) { failTest(503, 'Companion cue is unavailable'); return }
                if (this.onPress(ref.hostId, ref.page, ref.row, ref.col, false) !== true) { failTest(502, 'Cue press was sent, but release could not be confirmed as sent'); return }
              } catch { failTest(502, 'Cue dispatch failed; check its connection'); return }
              res.writeHead(202); res.end(JSON.stringify({ status: 'sent' })); return
            }
          }
          const element = parent?.type === 'nativeChannelStrip' ? stripControl(parent,typeof slot==='string'?slot:null) : parent
          if (!element || (!test && (req.url === '/api/module-input' ? element.type !== 'moduleInput' : element.type !== 'moduleAction'))) { res.writeHead(404); res.end(JSON.stringify({ error: 'Save the panel before running actions' })); return }
          if (element.type !== 'moduleAction' && element.type !== 'moduleInput') { res.writeHead(400); res.end(); return }
          if (element.type === 'moduleInput') { try { inputValue(element,value) } catch (error) { res.writeHead(400); res.end(JSON.stringify({error:error instanceof Error ? error.message : 'Invalid input value'})); return } }
          const host = this.settings.hosts.find(h => h.id === element.action.hostId)
          if (!host) { res.writeHead(404); res.end(JSON.stringify({ error: 'Companion host missing' })); return }
          if (element.type === 'moduleAction' && !validateBinding(element.action)) { res.writeHead(400); res.end(JSON.stringify({ error: 'Invalid module action binding' })); return }
          const inputIdentity = JSON.stringify([panelId, elementId, slot ?? null])
          // Only competing uses of the same managed control need serialization.
          const key = JSON.stringify([host.host.toLowerCase(), host.httpPort ?? 8000, element.type,
            element.type === 'moduleInput' ? inputIdentity : triggerName(element.action)])
          if (this.activeDispatches.has(key)) { res.writeHead(409); res.end(JSON.stringify({ error: 'This control is already being dispatched' })); return }
          this.activeDispatches.add(key)
          const rpc = companionRpc(host.host, host.httpPort ?? 8000)
          const confirm=element.action.requireOnline?moduleConnectionOnline(host.host,host.httpPort??8000,element.action.connectionId):Promise.resolve(true)
          void confirm.then(async online => {
            if (!online) throw new Error('Companion module connection is offline')
            if (test && element.type === 'moduleInput' && element.requireReadback) {
              const reading = element.readback
              const source = this.settings.hosts.find(h => h.id === reading?.hostId)
              if (!reading || !source) throw Error('Required readback is not configured')
              if (reading.onlineConnectionId && !await moduleConnectionOnline(source.host, source.httpPort ?? 8000, reading.onlineConnectionId)) throw Error('Required readback is offline')
              const observed = await readModuleValue(source.host, source.httpPort ?? 8000, reading.label, reading.name)
              if (element.inputKind === 'fader' && (!observed.trim() || !Number.isFinite(Number(observed)) || Number(observed) < element.min || Number(observed) > element.max)) throw Error('Required readback is unavailable or out of range')
            }
            if (test && req.headers['if-match'] !== this.revision) throw Error('Saved settings changed. Reload before testing.')
            return element.type === 'moduleInput' ? dispatchInput(rpc, element, inputIdentity, value) : runModuleAction(rpc, element.action)
          }).then(() => { res.writeHead(202); res.end(JSON.stringify({ accepted: true, ...(test ? {status: 'accepted'} : {}) })) })
            .catch(error => { console.error('[ModuleAction]', error); res.writeHead(502); res.end(JSON.stringify({ error: error instanceof Error ? error.message : 'Action unavailable' })) })
            .finally(() => this.activeDispatches.delete(key))
        })

      } else if (req.method === 'GET' && req.url?.split('?')[0] === '/api/module-values') {
        const url=new URL(req.url!, 'http://localhost')
        res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store')
        let bindings: {hostId:string;label:string;name:string;onlineConnectionId?:string}[]
        try { bindings=JSON.parse(url.searchParams.get('bindings')??'[]'); if(!Array.isArray(bindings)||bindings.length>32||bindings.some(b=>!b||typeof b.hostId!=='string'||typeof b.label!=='string'||typeof b.name!=='string'||b.label.length>256||b.name.length>512))throw Error() } catch {res.writeHead(400);res.end(JSON.stringify({error:'Invalid bindings'}));return}
        const allowedVariables = role === 'operator' ? operatorVariableKeys(this.settings) : null
        void Promise.all(bindings.map(async b=>{if(allowedVariables && !allowedVariables.has(operatorVariableKey(b)))return null;const h=this.settings.hosts.find(x=>x.id===b.hostId);if(!h)return null;try{if(b.onlineConnectionId&&!(await moduleConnectionOnline(h.host,h.httpPort??8000,b.onlineConnectionId)))return null;return await readModuleValue(h.host,h.httpPort??8000,b.label,b.name)}catch{return null}})).then(values=>{res.writeHead(200);res.end(JSON.stringify({values}))})
      } else if (req.method === 'GET' && ['/api/module-catalog', '/api/module-value'].includes(req.url?.split('?')[0] ?? '')) {
        const url = new URL(req.url!, 'http://localhost')
        const host = this.settings.hosts.find(h => h.id === url.searchParams.get('hostId'))
        const label = url.searchParams.get('label')
        const name = url.searchParams.get('name')
        const catalog = url.pathname === '/api/module-catalog'
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', 'no-store')
        if (!host || (!catalog && (!label || !name || label.length > 256 || name.length > 512))) {
          res.writeHead(400)
          res.end(JSON.stringify({ error: 'Invalid module request' }))
          return
        }
        const request = catalog
          ? readModuleCatalog(host.host, host.httpPort ?? 8000)
          : readModuleValue(host.host, host.httpPort ?? 8000, label!, name!).then(value => ({ value }))
        void request.then(result => {
          res.writeHead(200)
          res.end(JSON.stringify(result))
        }).catch(() => {
          res.writeHead(502)
          res.end(JSON.stringify({ error: 'Companion module data unavailable' }))
        })

      } else if (req.method === 'GET' && req.url?.startsWith('/api/page-names')) {
        // Alle Seitennamen eines Hosts als Batch (1…maxPages, parallel mit
        // Concurrency-Limit, TTL-Cache in pageNames.ts). Antwort: { names: {page: name} }
        const url = new URL(req.url, 'http://localhost')
        const hostId = url.searchParams.get('hostId')
        const host = this.settings.hosts.find((h) => h.id === hostId)
        if (!host) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'hostId erforderlich' }))
          return
        }
        const pages = Array.from({ length: host.maxPages ?? 99 }, (_, i) => i + 1)
        this.pageNames.resolveMany(host.host, host.httpPort ?? 8000, pages)
          .then((names) => {
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ names }))
          })
          .catch(() => {
            // resolveMany fängt Einzelfehler intern — doppelter Boden
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ names: {} }))
          })

      } else if (req.method === 'GET' && req.url?.startsWith('/api/page-name')) {
        // Seitenname via Companion-HTTP-API (Proxy, siehe pageNames.ts)
        // Query: hostId + page → { name } ('' wenn nicht ermittelbar)
        const url = new URL(req.url, 'http://localhost')
        const hostId = url.searchParams.get('hostId')
        const page = parseInt(url.searchParams.get('page') ?? '', 10)
        const host = this.settings.hosts.find((h) => h.id === hostId)
        if (!host || isNaN(page) || page < 1) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'hostId und page erforderlich' }))
          return
        }
        this.pageNames.resolve(host.host, host.httpPort ?? 8000, page)
          .then((name) => {
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ name }))
          })
          .catch(() => {
            // resolve() fängt intern schon alles — doppelter Boden
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ name: '' }))
          })

      } else if (req.method === 'POST' && (req.url === '/api/discovery/start' || req.url === '/api/discovery/stop')) {
        // mDNS-Discovery an/aus — Browse-on-demand solange das HostManagerModal offen ist.
        // Kein Body nötig; die Ergebnisse kommen als 'discovery'-Broadcast über den WS.
        if (req.url.endsWith('/start')) this.onDiscoveryStart?.()
        else this.onDiscoveryStop?.()
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: true }))

      } else if (req.method === 'DELETE' && req.url?.startsWith('/api/preview-page')) {
        // Picker-Subscriptions beenden
        // Query-Parameter: hostId + page
        const url = new URL(req.url, `http://localhost`)
        const hostId = url.searchParams.get('hostId')
        const page = parseInt(url.searchParams.get('page') ?? '', 10)
        if (!hostId || isNaN(page)) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'hostId und page erforderlich' }))
          return
        }
        this.onPreviewPageRemove?.(hostId, page)
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: true }))

      } else {
        // Static file serving (für pakettierten Electron-Build)
        if (this.staticDir && req.method === 'GET') {
          this.serveStatic(req.url ?? '/', res)
        } else {
          res.writeHead(404)
          res.end()
        }
      }
    })

    // ─── WebSocket Server ─────────────────────────────────────────────────
    this.wss = new WebSocketServer({ server: this.httpServer, verifyClient: (info: { req: http.IncomingMessage }) => network.allowsRequest(info.req) })

    this.wss.on('connection', (ws: WebSocket, req: http.IncomingMessage) => {
      const role = network.role(req)
      if (!role) { ws.close(1008); return }
      const ip = req.socket.remoteAddress ?? 'unknown'
      console.log(`[ClientServer] Client verbunden von ${ip}`)
      this.clients.add(ws)
      this.clientPresses.set(ws, new Set())
      const virtualPresses = new Map<string, { deviceId: string; keyIndex: number }>()
      const releaseVirtualKey = (key: string) => {
        const target = virtualPresses.get(key)
        if (!target) return
        virtualPresses.delete(key)
        const holders = this.virtualKeyHolders.get(key) ?? 1
        if (holders > 1) this.virtualKeyHolders.set(key, holders - 1)
        else {
          this.virtualKeyHolders.delete(key)
          this.onVPress?.(target.deviceId, target.keyIndex, false)
        }
      }

      this.emit('newClient', ws)

      ws.on('message', (raw) => {
        if (!this.clients.has(ws)) return
        try {
          const msg = JSON.parse(raw.toString()) as FrontendToBackend
          if (role === 'operator' && !operatorMayUseControl(this.settings, msg)) {
            // A held key may have been removed by an editor before this release arrived.
            const savedRelease = (msg.t === 'press' && msg.pressed === false && this.clientPresses.get(ws)?.has(pressKey(msg.hostId, msg.page, msg.row, msg.col))) ||
              (msg.t === 'vPress' && msg.pressed === false && virtualPresses.has(JSON.stringify([msg.deviceId, msg.keyIndex])))
            if (!savedRelease) return
          }
          if (msg.t === 'press') {
            const key = pressKey(msg.hostId, msg.page, msg.row, msg.col)
            const presses = this.clientPresses.get(ws)
            if (presses) {
              if (msg.pressed) presses.add(key)
              else presses.delete(key)
            }
            this.onPress(msg.hostId, msg.page, msg.row, msg.col, msg.pressed)
          } else if (msg.t === 'rotate') {
            this.onRotate?.(msg.hostId, msg.page, msg.row, msg.col, msg.direction)
          } else if (msg.t === 'vPress' && typeof msg.deviceId === 'string' && msg.deviceId &&
                     Number.isSafeInteger(msg.keyIndex) && msg.keyIndex >= 0 && typeof msg.pressed === 'boolean') {
            const { deviceId, keyIndex, pressed } = msg
            const key = JSON.stringify([deviceId, keyIndex])
            if (!pressed) releaseVirtualKey(key)
            else if (!virtualPresses.has(key)) {
              virtualPresses.set(key, { deviceId, keyIndex })
              const holders = this.virtualKeyHolders.get(key) ?? 0
              this.virtualKeyHolders.set(key, holders + 1)
              if (holders === 0) this.onVPress?.(deviceId, keyIndex, true)
            }
          }
        } catch {
          console.warn('[ClientServer] Ungültige Nachricht vom Client')
        }
      })

      let cleanedUp = false
      const cleanup = () => {
        if (cleanedUp) return
        cleanedUp = true
        this.clients.delete(ws)
        for (const key of virtualPresses.keys()) {
          try { releaseVirtualKey(key) } catch (error) { console.error('[ClientServer] Virtual key release failed:', error) }
        }
        const presses = this.clientPresses.get(ws)
        if (presses && presses.size > 0) {
          console.warn(`[ClientServer] Client ${ip} getrennt mit ${presses.size} offenem/n Press(es) — sende PRESSED=false`)
          for (const key of presses) {
            const parts = key.split(':')
            const hostId = parts[0]
            const page = parseInt(parts[1])
            const row = parseInt(parts[2])
            const col = parseInt(parts[3])
            this.onPress(hostId, page, row, col, false)
          }
        }
        this.clientPresses.delete(ws)
      }

      ws.on('close', () => {
        console.log(`[ClientServer] Client getrennt (${ip})`)
        cleanup()
      })

      ws.on('error', (err) => {
        console.error(`[ClientServer] Client-Fehler: ${err.message}`)
        cleanup()
      })
    })

    this.wss.on('error', err => console.error('[ClientServer] WebSocket:', err.message))
    this.httpServer.on('error', err => console.error('[ClientServer] HTTP:', err.message))
    this.listening = new Promise((resolve, reject) => {
      const onError = (err: Error) => { this.httpServer.removeListener('listening', onListening); reject(err) }
      const onListening = () => { this.httpServer.removeListener('error', onError); resolve() }
      this.httpServer.once('error', onError)
      this.httpServer.once('listening', onListening)
      this.httpServer.listen(port, network.bindAddress)
    })
    // Direct callers can still construct synchronously; factory users await ready().
    void this.listening.catch(() => {})
  }

  async ready(): Promise<number> {
    await this.listening
    const address = this.httpServer.address()
    if (!address || typeof address === 'string') throw new Error('Sidekick did not bind a TCP port.')
    return address.port
  }

  broadcast(msg: BackendToFrontend): void {
    let json: string
    try {
      json = JSON.stringify(msg)
    } catch (err) {
      console.error('[ClientServer] Serialisierung fehlgeschlagen:', err)
      return
    }
    for (const ws of this.clients) {
      if (ws.readyState === WebSocket.OPEN) ws.send(json)
    }
  }

  sendSnapshotToClient(ws: WebSocket, snapshot: SnapshotMessage): void {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(snapshot))
  }

  sendVSnapshotToClient(ws: WebSocket, snapshot: VSnapshotMessage): void {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(snapshot))
  }

  sendToClient(ws: WebSocket, msg: object): void {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
  }

  onNewClient(handler: (ws: WebSocket) => void): void {
    this.newClientListeners.push(handler)
  }

  close(): Promise<void> {
    for (const ws of this.clients) ws.terminate()
    const socketsClosed = new Promise<void>((resolve, reject) => {
      this.wss.close(err => err ? reject(err) : resolve())
    })
    const httpClosed = new Promise<void>((resolve, reject) => {
      this.httpServer.close(err => err ? reject(err) : resolve())
      this.httpServer.closeAllConnections?.()
    })
    return Promise.all([socketsClosed, httpClosed]).then(() => undefined)
  }

  private newClientListeners: Array<(ws: WebSocket) => void> = []

  private emit(event: 'newClient', ws: WebSocket): void {
    if (event === 'newClient') {
      for (const l of this.newClientListeners) l(ws)
    }
  }

  /**
   * Serviert statische Dateien aus this.staticDir.
   * Fallback: index.html für SPA-Routing (alle nicht-gefundenen Pfade → index.html).
   * Nutzt fs.promises.stat — blockiert den Event-Loop nicht.
   */
  private async serveStatic(urlPath: string, res: http.ServerResponse): Promise<void> {
    const staticDir = this.staticDir!
    // URL-Pfad normalisieren (query-string entfernen, path-traversal verhindern)
    const safePath = urlPath.split('?')[0].replace(/\.\./g, '')
    const filePath = safePath === '/' || safePath === ''
      ? path.join(staticDir, 'index.html')
      : path.join(staticDir, safePath)

    const ext = path.extname(filePath)
    const mime = STATIC_MIME_TYPES[ext] ?? 'application/octet-stream'

    try {
      const stat = await fs.promises.stat(filePath)
      if (stat.isFile()) {
        res.writeHead(200, { 'Content-Type': mime })
        fs.createReadStream(filePath).pipe(res)
        return
      }
    } catch {
      // Datei nicht gefunden → SPA-Fallback unten
    }

    // SPA-Fallback: index.html für alle unbekannten Pfade
    const indexPath = path.join(staticDir, 'index.html')
    try {
      await fs.promises.stat(indexPath)
      res.writeHead(200, { 'Content-Type': 'text/html' })
      fs.createReadStream(indexPath).pipe(res)
    } catch {
      res.writeHead(404)
      res.end()
    }
  }
}

const linkCache=new Map<string,{expires:number;data:Promise<unknown>}>()
function moduleConnectionOnline(host:string,port:number,id:string):Promise<boolean>{
 const k=host+':'+port; const now=Date.now(); let c=linkCache.get(k);
 if(!c||c.expires<now){c={expires:now+550,data:fetch('http://'+k+'/api/connections',{signal:AbortSignal.timeout(1000),redirect:'error'}).then(r=>r.ok?r.json():null).catch(()=>null)};if(linkCache.size>=128&&!linkCache.has(k))linkCache.clear();linkCache.set(k,c)}
 return c.data.then(data=>Array.isArray(data)&&data.some(x=>x.id===id&&x.enabled===true&&x.status?.category==='good'))
}
