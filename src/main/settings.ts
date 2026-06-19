import { getDb } from './db'
import { AppSettings, DEFAULT_SETTINGS } from '../shared/types'

export function getSettings(): AppSettings {
  const db = getDb()
  const rows = db.prepare('SELECT key, value FROM settings').all() as {
    key: string
    value: string
  }[]
  const stored: Record<string, unknown> = {}
  for (const r of rows) {
    try {
      stored[r.key] = JSON.parse(r.value)
    } catch {
      stored[r.key] = r.value
    }
  }
  return { ...DEFAULT_SETTINGS, ...(stored as Partial<AppSettings>) }
}

export function setSettings(patch: Partial<AppSettings>): AppSettings {
  const db = getDb()
  const stmt = db.prepare(
    'INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value'
  )
  const tx = db.transaction((entries: [string, unknown][]) => {
    for (const [k, v] of entries) {
      stmt.run(k, JSON.stringify(v))
    }
  })
  tx(Object.entries(patch))
  return getSettings()
}
