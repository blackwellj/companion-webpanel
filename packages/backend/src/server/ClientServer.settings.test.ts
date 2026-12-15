import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ClientServer } from './ClientServer'
import { readSettingsFile, writeSettingsFile } from './settingsFiles'
import type { Settings } from '@cwp/shared'

const initial: Settings = {
  version: '1.8.0', activeHostId: '', hosts: [],
  panels: [{ id: 'preflight', name: 'Original', elements: [], zoom: 1, defaultMode: 'view', grid: { enabled: true, snap: true, size: 40 } }],
}

describe('Sidekick persisted settings safety', () => {
  it('rejects stale or unversioned saves without touching the saved layout', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sidekick-version-'))
    const file = path.join(dir, 'settings.json')
    writeSettingsFile(file, initial)
    const server = new ClientServer(0, initial, file, () => {})
    try {
      const uri = 'http://127.0.0.1:' + await server.ready() + '/api/settings'
      const baseline = await fetch(uri)
      expect(baseline.headers.get('cache-control')).toBe('no-store')
      const etag = baseline.headers.get('etag')!
      expect(etag).toBeTruthy()
      const a = { ...initial, panels: [{ ...initial.panels[0], name: 'First editor kept' }] }
      const b = { ...initial, panels: [{ ...initial.panels[0], name: 'Stale editor' }] }
      const save = (s: Settings, revision?: string) => fetch(uri, {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...(revision ? { 'If-Match': revision } : {}) },
        body: JSON.stringify(s),
      })
      const first = await save(a, etag)
      expect(first.status).toBe(200)
      expect(first.headers.get('etag')).not.toBe(etag)
      expect((await save(b, etag)).status).toBe(412)
      expect((await save(b)).status).toBe(428)
      expect(readSettingsFile(file).panels[0].name).toBe(a.panels[0].name)
    } finally {
      await server.close()
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  it('leaves invalid settings intact and keeps an exact pre-migration backup', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sidekick-migration-'))
    try {
      const file = path.join(dir, 'settings.json')
      fs.writeFileSync(file, '{"version":')
      expect(() => readSettingsFile(file)).toThrow('not valid JSON')
      expect(fs.readFileSync(file, 'utf8')).toBe('{"version":')
      const original = '\uFEFF'+JSON.stringify({ ...initial, version: '1.2.0' })
      fs.writeFileSync(file, original)
      expect(readSettingsFile(file).version).toBe('1.8.0')
      const backups = fs.readdirSync(dir).filter(name => name.endsWith('.bak'))
      expect(backups).toHaveLength(1)
      expect(fs.readFileSync(path.join(dir, backups[0]), 'utf8')).toBe(original)
      expect(readSettingsFile(file).server?.port).toBe(8080)
    } finally { fs.rmSync(dir, { recursive: true, force: true }) }
  })
})
