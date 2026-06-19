import { getDb } from './db'
import { getSettings } from './settings'
import {
  Article,
  ArticleAI,
  ArticleQuery,
  Briefing,
  DiscoverResult,
  Feed,
  FeedInput,
  FetchResult,
  Folder,
  Highlight,
  Monitor,
  AITask,
  Rule,
  Stats,
  SourceType
} from '../shared/types'
import { runFeedPipeline } from './pipeline'
import { resolveFetchUrl, discoverFeeds, googleNewsUrl } from './sources'
import { fetchText } from './net'
import { sha1, snippet as mkSnippet, stripHtml } from './util'
import * as ai from './ai/deepseek'
import { semanticSearch, backfillEmbeddings } from './ai/embeddings'

// ── Folders ─────────────────────────
export function listFolders(): Folder[] {
  return getDb().prepare('SELECT * FROM folders ORDER BY position, id').all() as Folder[]
}
export function createFolder(name: string): Folder {
  const now = Date.now()
  const r = getDb()
    .prepare('INSERT INTO folders(name, position, created_at) VALUES (?, 0, ?)')
    .run(name, now)
  return { id: r.lastInsertRowid as number, name, position: 0, created_at: now }
}
export function renameFolder(id: number, name: string): void {
  getDb().prepare('UPDATE folders SET name = ? WHERE id = ?').run(name, id)
}
export function removeFolder(id: number): void {
  getDb().prepare('DELETE FROM folders WHERE id = ?').run(id)
}

// ── Feeds ─────────────────────────
export function listFeeds(): Feed[] {
  const db = getDb()
  const rows = db
    .prepare(
      `
    SELECT f.*, COALESCE(cnt.c, 0) as unread_count FROM feeds f
    LEFT JOIN (SELECT feed_id, COUNT(*) as c FROM articles WHERE read = 0 GROUP BY feed_id) cnt ON cnt.feed_id = f.id
    ORDER BY f.created_at
  `
    )
    .all() as (Feed & { config: string })[]
  return rows.map((r) => ({ ...r, config: JSON.parse(r.config as string) }))
}

export function addFeed(input: FeedInput): Feed {
  const db = getDb()
  const s = getSettings()
  const url = resolveFetchUrl(input.type, input.config ?? {}, input.url, s)
  const now = Date.now()
  const config = JSON.stringify(input.config ?? {})
  const r = db
    .prepare(
      `INSERT INTO feeds(title, url, type, config, folder_id, fetch_interval, auto_summarize, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.title || url,
      url,
      input.type,
      config,
      input.folder_id ?? null,
      input.fetch_interval ?? 0,
      input.auto_summarize ? 1 : 0,
      now
    )
  return {
    id: r.lastInsertRowid as number,
    title: input.title || url,
    url,
    type: input.type,
    config: input.config ?? {},
    folder_id: input.folder_id ?? null,
    site_url: null,
    icon: null,
    fetch_interval: input.fetch_interval ?? 0,
    last_fetch_at: null,
    last_status: 'never',
    error: null,
    muted: 0,
    auto_summarize: input.auto_summarize ? 1 : 0,
    created_at: now,
    unread_count: 0
  }
}

export function updateFeed(id: number, patch: Partial<FeedInput> & { muted?: boolean }): void {
  const db = getDb()
  const fields: string[] = []
  const vals: unknown[] = []
  if (patch.title !== undefined) {
    fields.push('title = ?')
    vals.push(patch.title)
  }
  if (patch.url !== undefined) {
    fields.push('url = ?')
    vals.push(patch.url)
  }
  if (patch.type !== undefined) {
    fields.push('type = ?')
    vals.push(patch.type)
  }
  if (patch.config !== undefined) {
    fields.push('config = ?')
    vals.push(JSON.stringify(patch.config))
  }
  if (patch.folder_id !== undefined) {
    fields.push('folder_id = ?')
    vals.push(patch.folder_id)
  }
  if (patch.fetch_interval !== undefined) {
    fields.push('fetch_interval = ?')
    vals.push(patch.fetch_interval)
  }
  if (patch.muted !== undefined) {
    fields.push('muted = ?')
    vals.push(patch.muted ? 1 : 0)
  }
  if (patch.auto_summarize !== undefined) {
    fields.push('auto_summarize = ?')
    vals.push(patch.auto_summarize ? 1 : 0)
  }
  if (fields.length === 0) return
  vals.push(id)
  db.prepare(`UPDATE feeds SET ${fields.join(', ')} WHERE id = ?`).run(...vals)
}

export function removeFeed(id: number): void {
  getDb().prepare('DELETE FROM feeds WHERE id = ?').run(id)
}

export async function discoverFeedUrls(url: string): Promise<DiscoverResult[]> {
  try {
    const html = await fetchText(url)
    const feeds = await discoverFeeds(url, html)
    return feeds.map((f) => ({ title: f.title, url: f.url, type: 'feed' as SourceType }))
  } catch {
    return []
  }
}

export async function refreshFeed(id: number): Promise<FetchResult> {
  const feed = getDb().prepare('SELECT * FROM feeds WHERE id = ?').get(id) as
    | (Feed & { config: string })
    | undefined
  if (!feed) return { feedId: id, added: 0, status: 'error', error: 'Feed not found' }
  return runFeedPipeline({ ...feed, config: JSON.parse(feed.config as string) })
}

export async function refreshAll(): Promise<FetchResult[]> {
  const feeds = listFeeds().filter((f) => !f.muted)
  const s = getSettings()
  const results: FetchResult[] = []
  const batchSize = s.fetchConcurrency || 4
  for (let i = 0; i < feeds.length; i += batchSize) {
    const batch = feeds.slice(i, i + batchSize)
    const r = await Promise.allSettled(batch.map((f) => runFeedPipeline(f)))
    for (const res of r) {
      if (res.status === 'fulfilled') results.push(res.value)
    }
  }
  return results
}

// ── OPML ─────────────────────────
export function importOpml(xml: string): number {
  const db = getDb()
  const re = /<outline[^>]*\bxmlUrl=["']([^"']+)["'][^>]*(?:text=["']([^"']+)["'])?[^>]*\/>/gi
  let count = 0
  let m: RegExpExecArray | null
  const now = Date.now()
  while ((m = re.exec(xml)) !== null) {
    const feedUrl = m[1].replace(/&amp;/g, '&')
    const title = m[2] || feedUrl
    const exists = db.prepare('SELECT id FROM feeds WHERE url = ?').get(feedUrl)
    if (!exists) {
      db.prepare(
        'INSERT INTO feeds(title, url, type, config, created_at) VALUES (?, ?, ?, ?, ?)'
      ).run(title, feedUrl, 'feed', JSON.stringify({ provider: 'generic' }), now)
      count++
    }
  }
  return count
}

export function exportOpml(): string {
  const feeds = listFeeds()
  const lines = feeds.map(
    (f) =>
      `    <outline text="${esc(f.title)}" title="${esc(f.title)}" xmlUrl="${esc(f.url)}" htmlUrl="${esc(f.site_url || '')}" type="rss" />`
  )
  return `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head><title>ConsultHub Feeds</title></head>
  <body>
${lines.join('\n')}
  </body>
</opml>`
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

// ── Articles ─────────────────────────
// FTS5 treats many characters (. : " * ( ) etc.) as operators, so passing raw
// user input to MATCH throws "fts5: syntax error". Split into tokens, strip the
// special characters, and wrap each token as a quoted prefix term so arbitrary
// search text (e.g. "1.124") is matched literally.
export function toFtsMatchQuery(input: string): string {
  const tokens = input
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/["*]/g, '').trim())
    .filter(Boolean)
  if (tokens.length === 0) return ''
  return tokens.map((t) => `"${t}"*`).join(' ')
}

export function queryArticles(q: ArticleQuery): Article[] {
  const db = getDb()
  const clauses: string[] = ['1=1']
  const params: unknown[] = []
  if (q.feedId) {
    clauses.push('a.feed_id = ?')
    params.push(q.feedId)
  }
  if (q.folderId) {
    clauses.push('a.feed_id IN (SELECT id FROM feeds WHERE folder_id = ?)')
    params.push(q.folderId)
  }
  if (q.view === 'unread') clauses.push('a.read = 0')
  else if (q.view === 'starred') clauses.push('a.starred = 1')
  else if (q.view === 'saved') clauses.push('a.saved = 1')
  else if (q.view === 'today') {
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    clauses.push('a.published_at >= ?')
    params.push(start.getTime())
  }
  if (q.tag) {
    clauses.push(
      'a.id IN (SELECT at2.article_id FROM article_tags at2 JOIN tags t ON t.id = at2.tag_id WHERE t.name = ?)'
    )
    params.push(q.tag)
  }
  if (q.clusterId) {
    clauses.push('a.cluster_id = ?')
    params.push(q.clusterId)
  }
  if (q.showRead === false) {
    clauses.push('a.read = 0')
  }

  let ftsJoin = ''
  if (q.search) {
    const match = toFtsMatchQuery(q.search)
    if (match) {
      ftsJoin = 'JOIN articles_fts fts ON fts.rowid = a.id'
      clauses.push('articles_fts MATCH ?')
      params.push(match)
    }
  }

  const order =
    q.sort === 'oldest'
      ? 'a.published_at ASC'
      : q.sort === 'importance'
        ? 'a.importance DESC NULLS LAST, a.published_at DESC'
        : 'a.published_at DESC'

  const limit = q.limit ?? 100
  const offset = q.offset ?? 0
  params.push(limit, offset)

  const rows = db
    .prepare(
      `SELECT a.*, f.title as feed_title FROM articles a ${ftsJoin} JOIN feeds f ON f.id = a.feed_id WHERE ${clauses.join(' AND ')} ORDER BY ${order} LIMIT ? OFFSET ?`
    )
    .all(...params) as Article[]

  return rows
}

export function getArticle(id: number): Article | null {
  const db = getDb()
  const row = db
    .prepare(
      'SELECT a.*, f.title as feed_title FROM articles a JOIN feeds f ON f.id = a.feed_id WHERE a.id = ?'
    )
    .get(id) as Article | undefined
  if (!row) return null
  const aiRow = db.prepare('SELECT * FROM article_ai WHERE article_id = ?').get(id) as
    | (ArticleAI & { bullets: string; entities: string; tags: string; translated: string })
    | undefined
  if (aiRow) {
    row.ai = {
      ...aiRow,
      bullets: JSON.parse(aiRow.bullets),
      entities: JSON.parse(aiRow.entities),
      tags: JSON.parse(aiRow.tags),
      translated: JSON.parse(aiRow.translated)
    }
  }
  const tagRows = db
    .prepare(
      'SELECT t.name FROM article_tags at2 JOIN tags t ON t.id = at2.tag_id WHERE at2.article_id = ?'
    )
    .all(id) as { name: string }[]
  row.tags = tagRows.map((t) => t.name)
  return row
}

// Semantic search: rank by embedding similarity, then load + filter the matches.
export async function queryArticlesSemantic(q: ArticleQuery): Promise<Article[]> {
  if (!q.search) return queryArticles(q)
  const ids = await semanticSearch(q.search, (q.limit ?? 100) * 2)
  if (ids.length === 0) return []
  const db = getDb()
  const clauses: string[] = [`a.id IN (${ids.map(() => '?').join(',')})`]
  const params: unknown[] = [...ids]
  if (q.feedId) {
    clauses.push('a.feed_id = ?')
    params.push(q.feedId)
  }
  if (q.folderId) {
    clauses.push('a.feed_id IN (SELECT id FROM feeds WHERE folder_id = ?)')
    params.push(q.folderId)
  }
  if (q.view === 'unread') clauses.push('a.read = 0')
  else if (q.view === 'starred') clauses.push('a.starred = 1')
  else if (q.view === 'saved') clauses.push('a.saved = 1')
  const rows = db
    .prepare(
      `SELECT a.*, f.title as feed_title FROM articles a JOIN feeds f ON f.id = a.feed_id WHERE ${clauses.join(' AND ')}`
    )
    .all(...params) as Article[]
  const order = new Map(ids.map((id, i) => [id, i]))
  rows.sort((x, y) => (order.get(x.id) ?? 1e9) - (order.get(y.id) ?? 1e9))
  return rows.slice(0, q.limit ?? 100)
}

// (Re)build the local embedding index for recent articles. Returns count indexed.
export async function reindexEmbeddings(max = 200): Promise<number> {
  const db = getDb()
  const rows = db
    .prepare(
      `SELECT a.id, a.title, a.snippet, a.content FROM articles a
       LEFT JOIN embeddings e ON e.article_id = a.id
       WHERE e.article_id IS NULL ORDER BY a.fetched_at DESC LIMIT ?`
    )
    .all(max) as { id: number; title: string; snippet: string | null; content: string | null }[]
  const before = (db.prepare('SELECT COUNT(*) as c FROM embeddings').get() as { c: number }).c
  await backfillEmbeddings(
    rows.map((r) => ({
      id: r.id,
      text: `${r.title}\n${stripHtml(r.content || r.snippet || '')}`.slice(0, 4000)
    })),
    max
  )
  const after = (db.prepare('SELECT COUNT(*) as c FROM embeddings').get() as { c: number }).c
  return after - before
}

export function markRead(ids: number[], read: boolean): void {
  const db = getDb()
  const stmt = db.prepare('UPDATE articles SET read = ? WHERE id = ?')
  const tx = db.transaction(() => {
    for (const id of ids) stmt.run(read ? 1 : 0, id)
  })
  tx()
}

export function markAllRead(feedId?: number | null): void {
  const db = getDb()
  if (feedId) db.prepare('UPDATE articles SET read = 1 WHERE feed_id = ? AND read = 0').run(feedId)
  else db.prepare('UPDATE articles SET read = 1 WHERE read = 0').run()
}

export function starArticle(id: number, starred: boolean): void {
  getDb()
    .prepare('UPDATE articles SET starred = ? WHERE id = ?')
    .run(starred ? 1 : 0, id)
}

export function saveArticle(id: number, saved: boolean): void {
  getDb()
    .prepare('UPDATE articles SET saved = ? WHERE id = ?')
    .run(saved ? 1 : 0, id)
}

export function archiveArticle(id: number, archived: boolean): void {
  getDb()
    .prepare('UPDATE articles SET archived = ? WHERE id = ?')
    .run(archived ? 1 : 0, id)
}

export async function fetchFullText(id: number): Promise<string> {
  const db = getDb()
  const row = db.prepare('SELECT url, content FROM articles WHERE id = ?').get(id) as
    | { url: string | null; content: string | null }
    | undefined
  if (!row || !row.url) return row?.content || ''
  try {
    const html = await fetchText(row.url)
    const { Readability } = await import('@mozilla/readability')
    const { parseHTML } = await import('linkedom')
    const { document } = parseHTML(html)
    const article = new Readability(document as unknown as Document).parse()
    if (article?.content) {
      db.prepare('UPDATE articles SET content = ? WHERE id = ?').run(article.content, id)
      return article.content
    }
  } catch {
    /* fall through */
  }
  return row.content || ''
}

export function setArticleTags(id: number, tags: string[]): void {
  const db = getDb()
  db.prepare('DELETE FROM article_tags WHERE article_id = ?').run(id)
  for (const name of tags) {
    const tag = db
      .prepare(
        'INSERT INTO tags(name) VALUES (?) ON CONFLICT(name) DO UPDATE SET name=name RETURNING id'
      )
      .get(name) as { id: number }
    db.prepare('INSERT OR IGNORE INTO article_tags(article_id, tag_id) VALUES (?, ?)').run(
      id,
      tag.id
    )
  }
}

export function listTags(): string[] {
  return (
    getDb().prepare('SELECT DISTINCT name FROM tags ORDER BY name').all() as { name: string }[]
  ).map((r) => r.name)
}

// ── Rules ─────────────────────────
export function listRules(): Rule[] {
  return getDb().prepare('SELECT * FROM rules ORDER BY position').all() as Rule[]
}
export function createRule(rule: Omit<Rule, 'id' | 'position'>): Rule {
  const db = getDb()
  const r = db
    .prepare(
      'INSERT INTO rules(name, enabled, field, op, value, action, action_value, position) VALUES (?, ?, ?, ?, ?, ?, ?, 0)'
    )
    .run(rule.name, rule.enabled, rule.field, rule.op, rule.value, rule.action, rule.action_value)
  return { ...rule, id: r.lastInsertRowid as number, position: 0 }
}
export function updateRule(id: number, patch: Partial<Rule>): void {
  const fields: string[] = []
  const vals: unknown[] = []
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'id') continue
    fields.push(`${k} = ?`)
    vals.push(v)
  }
  if (fields.length === 0) return
  vals.push(id)
  getDb()
    .prepare(`UPDATE rules SET ${fields.join(', ')} WHERE id = ?`)
    .run(...vals)
}
export function removeRule(id: number): void {
  getDb().prepare('DELETE FROM rules WHERE id = ?').run(id)
}
export function runAllRules(): number {
  const db = getDb()
  const rules = listRules().filter((r) => r.enabled)
  const articles = db
    .prepare('SELECT id, title, content, author FROM articles WHERE read = 0')
    .all() as {
    id: number
    title: string
    content: string | null
    author: string | null
  }[]
  let affected = 0
  for (const art of articles) {
    const text = (art.title || '') + ' ' + (art.content || '') + ' ' + (art.author || '')
    for (const rule of rules) {
      let match = false
      const field =
        rule.field === 'title'
          ? art.title
          : rule.field === 'content'
            ? art.content || ''
            : rule.field === 'author'
              ? art.author || ''
              : text
      if (rule.op === 'contains') match = field.toLowerCase().includes(rule.value.toLowerCase())
      else if (rule.op === 'not_contains')
        match = !field.toLowerCase().includes(rule.value.toLowerCase())
      else if (rule.op === 'regex') {
        try {
          match = new RegExp(rule.value, 'i').test(field)
        } catch {
          /* */
        }
      }
      if (match) {
        affected++
        if (rule.action === 'mark_read')
          db.prepare('UPDATE articles SET read = 1 WHERE id = ?').run(art.id)
        else if (rule.action === 'star')
          db.prepare('UPDATE articles SET starred = 1 WHERE id = ?').run(art.id)
        else if (rule.action === 'mark_saved')
          db.prepare('UPDATE articles SET saved = 1 WHERE id = ?').run(art.id)
        else if (rule.action === 'mute') db.prepare('DELETE FROM articles WHERE id = ?').run(art.id)
      }
    }
  }
  return affected
}

// ── Monitors ─────────────────────────
export function listMonitors(): Monitor[] {
  return (
    getDb().prepare('SELECT * FROM monitors ORDER BY created_at').all() as (Monitor & {
      config: string
    })[]
  ).map((r) => ({ ...r, config: JSON.parse(r.config as string) }))
}
export function createMonitor(
  m: Omit<Monitor, 'id' | 'last_run_at' | 'last_status' | 'created_at'>
): Monitor {
  const db = getDb()
  const now = Date.now()
  const r = db
    .prepare(
      'INSERT INTO monitors(name, type, config, interval, enabled, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(m.name, m.type, JSON.stringify(m.config), m.interval, m.enabled, now)
  return {
    ...m,
    id: r.lastInsertRowid as number,
    last_run_at: null,
    last_status: null,
    created_at: now
  }
}
export function updateMonitor(id: number, patch: Partial<Monitor>): void {
  const fields: string[] = []
  const vals: unknown[] = []
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'id') continue
    fields.push(`${k} = ?`)
    vals.push(k === 'config' ? JSON.stringify(v) : v)
  }
  if (fields.length === 0) return
  vals.push(id)
  getDb()
    .prepare(`UPDATE monitors SET ${fields.join(', ')} WHERE id = ?`)
    .run(...vals)
}
export function removeMonitor(id: number): void {
  const db = getDb()
  const row = db.prepare('SELECT config FROM monitors WHERE id = ?').get(id) as
    | { config: string }
    | undefined
  if (row) {
    try {
      const cfg = JSON.parse(row.config) as { feedId?: number }
      if (cfg.feedId) db.prepare('DELETE FROM feeds WHERE id = ?').run(cfg.feedId)
    } catch {
      /* ignore */
    }
  }
  db.prepare('DELETE FROM monitors WHERE id = ?').run(id)
}

// Each monitor owns a hidden backing feed (muted so the scheduler skips it) so its
// captured items show up in the normal reading list and dedupe correctly.
function ensureMonitorFeed(monitor: Monitor, label: string): number {
  const db = getDb()
  const cfg = monitor.config as { feedId?: number }
  if (cfg.feedId) {
    const exists = db.prepare('SELECT id FROM feeds WHERE id = ?').get(cfg.feedId)
    if (exists) return cfg.feedId
  }
  const now = Date.now()
  const r = db
    .prepare(
      `INSERT INTO feeds(title, url, type, config, fetch_interval, muted, last_status, created_at)
       VALUES (?, ?, ?, ?, 0, 1, 'ok', ?)`
    )
    .run(
      `监听 · ${monitor.name}`,
      label,
      monitor.type === 'page' ? 'web' : 'feed',
      monitor.type === 'page' ? '{}' : JSON.stringify({ provider: 'newssearch' }),
      now
    )
  const feedId = r.lastInsertRowid as number
  const nextCfg = { ...(monitor.config as Record<string, unknown>), feedId }
  db.prepare('UPDATE monitors SET config = ? WHERE id = ?').run(JSON.stringify(nextCfg), monitor.id)
  monitor.config = nextCfg
  return feedId
}

export async function runMonitor(id: number): Promise<FetchResult> {
  const db = getDb()
  const row = db.prepare('SELECT * FROM monitors WHERE id = ?').get(id) as
    | (Monitor & { config: string })
    | undefined
  if (!row) return { feedId: 0, added: 0, status: 'error', error: 'Monitor not found' }
  const monitor = { ...row, config: JSON.parse(row.config as string) }
  const now = Date.now()

  if (monitor.type === 'keyword') {
    const query = String(monitor.config.query || monitor.name)
    const url = googleNewsUrl(query)
    const feedId = ensureMonitorFeed(monitor, url)
    try {
      const raw = await fetchText(url)
      const { parseFeed } = await import('./sources/feedparser')
      const parsed = parseFeed(raw, url)
      let added = 0
      const insert = db.prepare(
        `INSERT OR IGNORE INTO articles (feed_id, guid, url, title, author, content, snippet, published_at, fetched_at, image, content_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      for (const it of parsed.items) {
        const hash = sha1((it.title || '') + (it.url || ''))
        const r = insert.run(
          feedId,
          it.guid,
          it.url ?? null,
          it.title,
          it.author ?? null,
          it.content ?? null,
          mkSnippet(it.content || it.summary || ''),
          it.published ?? null,
          now,
          it.image ?? null,
          hash
        )
        if (r.changes > 0) added++
      }
      db.prepare('UPDATE monitors SET last_run_at = ?, last_status = ? WHERE id = ?').run(
        now,
        'ok',
        id
      )
      return { feedId, added, status: 'ok' }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      db.prepare('UPDATE monitors SET last_run_at = ?, last_status = ? WHERE id = ?').run(
        now,
        msg,
        id
      )
      return { feedId, added: 0, status: 'error', error: msg }
    }
  }

  // ── Page change detection ──
  const pageUrl = String(monitor.config.url || '')
  if (!pageUrl) {
    db.prepare('UPDATE monitors SET last_run_at = ?, last_status = ? WHERE id = ?').run(
      now,
      '未配置页面地址',
      id
    )
    return { feedId: 0, added: 0, status: 'error', error: '未配置页面地址' }
  }
  const feedId = ensureMonitorFeed(monitor, pageUrl)
  try {
    const html = await fetchText(pageUrl)
    const selector = String(monitor.config.selector || '')
    let text = ''
    if (selector) {
      const { parseHTML } = await import('linkedom')
      const { document } = parseHTML(html)
      text = Array.from(document.querySelectorAll(selector))
        .map((n) => (n.textContent || '').trim())
        .join('\n')
    } else {
      text = stripHtml(html)
    }
    text = text.replace(/\s+/g, ' ').trim()
    const hash = sha1(text)
    const prevHash = String(monitor.config.lastHash || '')
    let added = 0
    if (prevHash && prevHash !== hash) {
      const r = db
        .prepare(
          `INSERT OR IGNORE INTO articles (feed_id, guid, url, title, author, content, snippet, published_at, fetched_at, content_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          feedId,
          sha1(pageUrl + now),
          pageUrl,
          `页面更新 · ${monitor.name}`,
          null,
          text.slice(0, 4000),
          mkSnippet(text),
          now,
          now,
          hash
        )
      if (r.changes > 0) added++
    }
    const nextCfg = { ...(monitor.config as Record<string, unknown>), lastHash: hash }
    db.prepare('UPDATE monitors SET config = ?, last_run_at = ?, last_status = ? WHERE id = ?').run(
      JSON.stringify(nextCfg),
      now,
      prevHash ? 'ok' : '已建立基线',
      id
    )
    return { feedId, added, status: 'ok' }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    db.prepare('UPDATE monitors SET last_run_at = ?, last_status = ? WHERE id = ?').run(
      now,
      msg,
      id
    )
    return { feedId, added: 0, status: 'error', error: msg }
  }
}

// ── AI Tasks ─────────────────────────
export function listAITasks(): AITask[] {
  return getDb().prepare('SELECT * FROM ai_tasks ORDER BY created_at').all() as AITask[]
}
export function createAITask(t: Omit<AITask, 'id' | 'last_run_at' | 'created_at'>): AITask {
  const db = getDb()
  const now = Date.now()
  const r = db
    .prepare(
      'INSERT INTO ai_tasks(name, type, query, interval_minutes, model, enabled, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(t.name, t.type, t.query, t.interval_minutes, t.model, t.enabled, now)
  return { ...t, id: r.lastInsertRowid as number, last_run_at: null, created_at: now }
}
export function updateAITask(id: number, patch: Partial<AITask>): void {
  const fields: string[] = []
  const vals: unknown[] = []
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'id') continue
    fields.push(`${k} = ?`)
    vals.push(v)
  }
  if (fields.length === 0) return
  vals.push(id)
  getDb()
    .prepare(`UPDATE ai_tasks SET ${fields.join(', ')} WHERE id = ?`)
    .run(...vals)
}
export function removeAITask(id: number): void {
  getDb().prepare('DELETE FROM ai_tasks WHERE id = ?').run(id)
}

export async function runAITask(id: number): Promise<Briefing> {
  const db = getDb()
  const task = db.prepare('SELECT * FROM ai_tasks WHERE id = ?').get(id) as AITask | undefined
  if (!task) throw new Error('Task not found')
  const url = googleNewsUrl(task.query)
  const raw = await fetchText(url)
  const { parseFeed } = await import('./sources/feedparser')
  const parsed = parseFeed(raw, url)
  const items = parsed.items.map((it) => ({
    title: it.title,
    source: 'Google News',
    url: it.url ?? null,
    snippet: it.summary || ''
  }))
  const brief = await ai.newsBrief(task.query, items)
  const now = Date.now()
  const r = db
    .prepare(
      'INSERT INTO briefings(task_id, title, content, range_label, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .run(task.id, `${task.name} - ${new Date(now).toLocaleDateString()}`, brief, 'latest', now)
  db.prepare('UPDATE ai_tasks SET last_run_at = ? WHERE id = ?').run(now, id)
  return {
    id: r.lastInsertRowid as number,
    task_id: task.id,
    title: `${task.name}`,
    content: brief,
    range_label: 'latest',
    created_at: now
  }
}

// ── Briefings ─────────────────────────
export function listBriefings(): Briefing[] {
  return getDb().prepare('SELECT * FROM briefings ORDER BY created_at DESC').all() as Briefing[]
}
export function getBriefing(id: number): Briefing | null {
  return (getDb().prepare('SELECT * FROM briefings WHERE id = ?').get(id) as Briefing) ?? null
}
export function removeBriefing(id: number): void {
  getDb().prepare('DELETE FROM briefings WHERE id = ?').run(id)
}

// ── Highlights ─────────────────────────
export function listHighlights(articleId: number): Highlight[] {
  return getDb()
    .prepare('SELECT * FROM highlights WHERE article_id = ? ORDER BY created_at')
    .all(articleId) as Highlight[]
}
export function createHighlight(articleId: number, text: string, note: string | null): Highlight {
  const now = Date.now()
  const r = getDb()
    .prepare('INSERT INTO highlights(article_id, text, note, created_at) VALUES (?, ?, ?, ?)')
    .run(articleId, text, note, now)
  return { id: r.lastInsertRowid as number, article_id: articleId, text, note, created_at: now }
}
export function removeHighlight(id: number): void {
  getDb().prepare('DELETE FROM highlights WHERE id = ?').run(id)
}

// ── Stats ─────────────────────────
export function getStats(): Stats {
  const db = getDb()
  const feeds = (db.prepare('SELECT COUNT(*) as c FROM feeds').get() as { c: number }).c
  const articles = (db.prepare('SELECT COUNT(*) as c FROM articles').get() as { c: number }).c
  const unread = (
    db.prepare('SELECT COUNT(*) as c FROM articles WHERE read = 0').get() as { c: number }
  ).c
  const starred = (
    db.prepare('SELECT COUNT(*) as c FROM articles WHERE starred = 1').get() as { c: number }
  ).c
  const saved = (
    db.prepare('SELECT COUNT(*) as c FROM articles WHERE saved = 1').get() as { c: number }
  ).c
  return { feeds, articles, unread, starred, saved }
}
