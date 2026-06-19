/**
 * Pro gating + free-tier quota tracking.
 *
 * Free users get a limited number of uses for each premium capability; once a
 * quota is exhausted the corresponding IPC handler throws `QUOTA_EXCEEDED:<feature>`
 * which the renderer turns into an upgrade prompt. Activating Pro (a local license
 * key, no real payment) lifts every limit.
 */
import { getDb } from './db'
import { getSettings, setSettings } from './settings'
import type { ProFeature, ProStatus, ProUsageInfo } from '../shared/types'

interface QuotaDef {
  feature: ProFeature
  label: string
  limit: number
  period: 'day' | 'month' | 'total'
  /** For `total` quotas, the current count comes from a real table, not the usage log. */
  totalCount?: () => number
}

const QUOTAS: QuotaDef[] = [
  { feature: 'weeklyReport', label: 'AI 智能报告', limit: 3, period: 'month' },
  { feature: 'smartNote', label: 'AI 笔记', limit: 5, period: 'day' },
  { feature: 'knowledgeGraph', label: '知识图谱', limit: 2, period: 'month' },
  { feature: 'trendPrediction', label: '趋势预测', limit: 1, period: 'day' },
  { feature: 'roiReport', label: '阅读 ROI', limit: 3, period: 'month' },
  {
    feature: 'radar',
    label: '竞品雷达',
    limit: 1,
    period: 'total',
    totalCount: () =>
      (getDb().prepare('SELECT COUNT(*) AS c FROM competitor_radars').get() as { c: number }).c
  },
  {
    feature: 'teamSpace',
    label: '团队协作空间',
    limit: 1,
    period: 'total',
    totalCount: () =>
      (getDb().prepare('SELECT COUNT(*) AS c FROM team_spaces').get() as { c: number }).c
  }
]

export function migratePro(): void {
  getDb().exec(`
    CREATE TABLE IF NOT EXISTS pro_usage (
      feature TEXT NOT NULL,
      period_key TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (feature, period_key)
    );
  `)
}

export function isProActivated(): boolean {
  return getSettings().proActivated === true
}

function periodKey(period: 'day' | 'month' | 'total'): string {
  if (period === 'total') return 'all'
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  if (period === 'month') return `${y}-${m}`
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function usedCount(def: QuotaDef): number {
  if (def.period === 'total' && def.totalCount) return def.totalCount()
  const row = getDb()
    .prepare('SELECT count FROM pro_usage WHERE feature = ? AND period_key = ?')
    .get(def.feature, periodKey(def.period)) as { count: number } | undefined
  return row?.count ?? 0
}

/**
 * Check (and for log-based quotas, increment) the quota for a feature.
 * Throws `QUOTA_EXCEEDED:<feature>` when a free user is over the limit.
 * No-op when Pro is active.
 */
export function consumeQuota(feature: ProFeature): void {
  if (isProActivated()) return
  const def = QUOTAS.find((q) => q.feature === feature)
  if (!def) return
  const used = usedCount(def)
  if (used >= def.limit) {
    throw new Error(`QUOTA_EXCEEDED:${feature}`)
  }
  // `total` quotas are derived from real table counts, so the creation itself
  // advances the count — nothing to record here.
  if (def.period === 'total') return
  const key = periodKey(def.period)
  getDb()
    .prepare(
      `INSERT INTO pro_usage(feature, period_key, count) VALUES (?, ?, 1)
       ON CONFLICT(feature, period_key) DO UPDATE SET count = count + 1`
    )
    .run(feature, key)
}

export function getProStatus(): ProStatus {
  const s = getSettings()
  const activated = s.proActivated === true
  const usage: ProUsageInfo[] = QUOTAS.map((def) => ({
    feature: def.feature,
    label: def.label,
    used: usedCount(def),
    limit: def.limit,
    period: def.period
  }))
  return {
    activated,
    activatedAt: s.proActivatedAt ?? null,
    usage
  }
}

/** Validate a (demo) license key. Format: `CHPRO-XXXX` (case-insensitive). */
export function isValidLicenseKey(key: string): boolean {
  return /^CHPRO-[A-Z0-9]{3,}$/i.test(key.trim())
}

export function activatePro(licenseKey: string): ProStatus {
  const key = licenseKey.trim()
  if (!isValidLicenseKey(key)) {
    throw new Error('INVALID_LICENSE')
  }
  setSettings({ proActivated: true, proLicenseKey: key, proActivatedAt: Date.now() })
  return getProStatus()
}

export function deactivatePro(): ProStatus {
  setSettings({ proActivated: false, proLicenseKey: '', proActivatedAt: null })
  return getProStatus()
}
