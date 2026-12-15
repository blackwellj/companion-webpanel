/**
 * settingsHelper.ts — Settings laden/speichern für Electron
 *
 * Verwaltet CompanionWebpanel-Settings.
 * userDataPath wird von außen injiziert (app.getPath('userData')) —
 * dadurch ohne Electron vollständig testbar.
 *
 * loadSettingsFile(filePath) — lädt aus explizitem Pfad; Datei muss existieren.
 * Nie auto-create: fehlt die Datei, muss der Aufrufer das behandeln.
 */
import * as path from 'path'
import type { Settings } from '@cwp/shared'
import { readSettingsFile, writeSettingsFile } from '@cwp/backend'

/** Default-Dateiname für neue Installationen. Bestehende settings.json werden nicht umbenannt. */
export function getSettingsPath(userDataPath: string): string {
  return path.join(userDataPath, 'companionwebpanel.json')
}

/** Gibt leere Default-Settings zurück (keine Hosts, kein Panel). */
export function getDefaultSettings(): Settings {
  return {
    version: '1.8.0',
    server: { port: 8080 },
    activeHostId: '',
    hosts: [],
    panels: [],
  }
}

export const loadSettingsFile = readSettingsFile
export const saveSettingsFile = writeSettingsFile

/** Schreibt Settings in <userDataPath>/companionwebpanel.json. */
export function saveSettings(userDataPath: string, settings: Settings): void {
  saveSettingsFile(getSettingsPath(userDataPath), settings)
}
