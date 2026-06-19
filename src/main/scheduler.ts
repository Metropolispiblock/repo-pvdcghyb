import { getSettings } from './settings'
import { listFeeds, listMonitors, listAITasks, refreshFeed, runMonitor, runAITask } from './feeds'
import { getDb } from './db'
import { BrowserWindow, Notification } from 'electron'

let timerId: ReturnType<typeof setInterval> | null = null
let lastCleanupAt = 0

function notify(title: string, body: string): void {
  if (!getSettings().notifications) return
  try {
    if (Notification.isSupported()) new Notification({ title, body }).show()
  } catch {
    /* notifications unavailable on this platform */
  }
}

// Purge old read/unsaved articles beyond the retention window (at most once/day).
function runRetention(now: number): void {
  const s = getSettings()
  if (!s.retentionDays || s.retentionDays <= 0) return
  if (now - lastCleanupAt < 24 * 60 * 60_000) return
  lastCleanupAt = now
  const cutoff = now - s.retentionDays * 24 * 60 * 60_000
  try {
    getDb()
      .prepare(
        'DELETE FROM articles WHERE read = 1 AND starred = 0 AND saved = 0 AND archived = 0 AND fetched_at < ?'
      )
      .run(cutoff)
  } catch {
    /* ignore cleanup errors */
  }
}

export function startScheduler(): void {
  if (timerId) return
  // Tick every 60 seconds. Each tick checks which jobs are due.
  timerId = setInterval(() => tick(), 60_000)
  // Initial fetch on launch (delayed 5s).
  setTimeout(() => tick(), 5_000)
}

export function stopScheduler(): void {
  if (timerId) {
    clearInterval(timerId)
    timerId = null
  }
}

async function tick(): Promise<void> {
  const now = Date.now()
  const s = getSettings()
  const globalMin = (s.globalFetchInterval || 30) * 60_000

  let totalAdded = 0

  // ── Feed fetch ──
  const feeds = listFeeds().filter((f) => !f.muted)
  for (const feed of feeds) {
    const interval = feed.fetch_interval ? feed.fetch_interval * 60_000 : globalMin
    if (feed.last_fetch_at && now - feed.last_fetch_at < interval) continue
    try {
      const result = await refreshFeed(feed.id)
      if (result.added > 0) {
        totalAdded += result.added
        broadcast('articles-updated', { feedId: feed.id, added: result.added })
      }
    } catch {
      /* ignore individual feed errors */
    }
  }
  broadcast('feeds-updated', null)

  // ── Monitors ──
  const monitors = listMonitors().filter((m) => m.enabled)
  for (const mon of monitors) {
    const interval = mon.interval * 60_000
    if (mon.last_run_at && now - mon.last_run_at < interval) continue
    try {
      const result = await runMonitor(mon.id)
      if (result.added > 0) {
        totalAdded += result.added
        broadcast('articles-updated', { feedId: result.feedId, added: result.added })
      }
    } catch {
      /* ignore */
    }
  }

  if (totalAdded > 0) notify('知枢 ConsultHub', `新增 ${totalAdded} 篇资讯`)

  // ── AI Tasks ──
  const tasks = listAITasks().filter((t) => t.enabled)
  for (const task of tasks) {
    const interval = task.interval_minutes * 60_000
    if (task.last_run_at && now - task.last_run_at < interval) continue
    try {
      const brief = await runAITask(task.id)
      broadcast('briefing-created', { id: brief.id })
      notify('新简报已生成', brief.title)
    } catch {
      /* ignore */
    }
  }

  runRetention(now)
}

function broadcast(type: string, payload: unknown): void {
  const wins = BrowserWindow.getAllWindows()
  for (const w of wins) {
    w.webContents.send('app-event', { type, payload })
  }
}
