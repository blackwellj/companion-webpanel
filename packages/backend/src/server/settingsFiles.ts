import * as fs from 'node:fs'
import * as path from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { normalizeSettings, type Settings } from '@cwp/shared'

export function settingsRevision(settings: Settings): string {
  return '"' + createHash('sha256').update(JSON.stringify(settings)).digest('hex') + '"'
}

/** Replace only after the complete new file is on disk. */
export function writeSettingsFile(file: string, settings: Settings): void {
  const prepared = normalizeSettings(settings)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = file + '.' + randomUUID() + '.tmp'
  try {
    fs.writeFileSync(tmp, JSON.stringify(prepared, null, 2) + '\n', { encoding: 'utf8', flag: 'wx', mode: 0o600 })
    fs.renameSync(tmp, file)
  } finally {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp)
  }
}

export function readSettingsFile(file: string, migrate = true): Settings {
  const raw = fs.readFileSync(file, 'utf8')
  let input: unknown
  try { input = JSON.parse(raw.replace(/^\uFEFF/, '')) }
  catch { throw new Error('The settings file is not valid JSON.') }
  const settings = normalizeSettings(input, true)
  if (migrate && input !== settings && (input as { version: string }).version !== settings.version) {
    fs.copyFileSync(file, file + '.before-migration-' + randomUUID() + '.bak', fs.constants.COPYFILE_EXCL)
    writeSettingsFile(file, settings)
  }
  return settings
}
