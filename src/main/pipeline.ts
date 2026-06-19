import { getDb } from './db'
import { getSettings } from './settings'
import { fetchFeed, RawItem } from './sources'
import { sha1, snippet as mkSnippet, stripHtml } from './util'
import { Feed, FetchResult, Rule } from '../shared/types'
import * as ai from './ai/deepseek'
import { backfillEmbeddings } from './ai/embeddings'

// Insert articles from a feed fetch run, returning how many added.
export async function runFeedPipeline(feed: Feed): Promise<FetchResult> {
  const settings = getSettings()
  const db = getDb()
  try {
    const parsed = await fetchFeed(feed, settings)
    let added = 0
    const insert = db.prepare(`
      INSERT OR IGNORE INTO articles (feed_id, guid, url, title, author, content, snippet, published_at, fetched_at, image, lang, content_hash)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    const now = Date.now()
    const rules = db
      .prepare('SELECT * FROM rules WHERE enabled = 1 ORDER BY position')
      .all() as Rule[]

    const tx = db.transaction((items: RawItem[]) => {
      for (const it of items) {
        const hash = sha1((it.title || '') + (it.url || ''))
        const existing = db
          .prepare('SELECT id FROM articles WHERE content_hash = ? AND feed_id != ?')
          .get(hash, feed.id) as { id: number } | undefined
        if (existing) continue // cross-feed dedupe
        const r = insert.run(
          feed.id,
          it.guid,
          it.url ?? null,
          it.title,
          it.author ?? null,
          it.content ?? null,
          mkSnippet(it.content || it.summary || it.title || ''),
          it.published ?? null,
          now,
          it.image ?? null,
          null,
          hash
        )
        if (r.changes > 0) {
          added++
          applyRules(db, r.lastInsertRowid as number, it, rules)
        }
      }
    })
    tx(parsed.items)

    // Update feed metadata
    const updateFeed = db.prepare(
      'UPDATE feeds SET last_fetch_at = ?, last_status = ?, error = ?, site_url = COALESCE(site_url, ?), title = CASE WHEN title = url THEN COALESCE(?, title) ELSE title END WHERE id = ?'
    )
    updateFeed.run(now, 'ok', null, parsed.siteUrl ?? null, parsed.title ?? null, feed.id)

    // Auto-summarize if enabled
    if (feed.auto_summarize && settings.deepseekApiKey && added > 0) {
      autoSummarize(feed.id, 5).catch(() => {
        /* best effort */
      })
    }

    // Opportunistically index new articles for semantic search.
    if (settings.embeddingsEnabled && added > 0) {
      indexNewEmbeddings(feed.id, 15).catch(() => {
        /* best effort; model may be unavailable */
      })
    }

    return { feedId: feed.id, added, status: 'ok' }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    db.prepare('UPDATE feeds SET last_fetch_at = ?, last_status = ?, error = ? WHERE id = ?').run(
      Date.now(),
      'error',
      msg,
      feed.id
    )
    return { feedId: feed.id, added: 0, status: 'error', error: msg }
  }
}

function applyRules(
  db: ReturnType<typeof getDb>,
  articleId: number | bigint,
  item: RawItem,
  rules: Rule[]
): void {
  const text = (item.title || '') + ' ' + (item.content || '') + ' ' + (item.author || '')
  for (const rule of rules) {
    let match = false
    const field =
      rule.field === 'title'
        ? item.title || ''
        : rule.field === 'content'
          ? item.content || ''
          : rule.field === 'author'
            ? item.author || ''
            : text
    if (rule.op === 'contains') match = field.toLowerCase().includes(rule.value.toLowerCase())
    else if (rule.op === 'not_contains')
      match = !field.toLowerCase().includes(rule.value.toLowerCase())
    else if (rule.op === 'regex') {
      try {
        match = new RegExp(rule.value, 'i').test(field)
      } catch {
        /* ignore bad regex */
      }
    }
    if (!match) continue
    switch (rule.action) {
      case 'mark_read':
        db.prepare('UPDATE articles SET read = 1 WHERE id = ?').run(articleId)
        break
      case 'star':
        db.prepare('UPDATE articles SET starred = 1 WHERE id = ?').run(articleId)
        break
      case 'mark_saved':
        db.prepare('UPDATE articles SET saved = 1 WHERE id = ?').run(articleId)
        break
      case 'mute':
        db.prepare('DELETE FROM articles WHERE id = ?').run(articleId)
        break
      case 'tag':
        if (rule.action_value) {
          const tagRow = db
            .prepare(
              'INSERT INTO tags(name) VALUES (?) ON CONFLICT(name) DO UPDATE SET name=name RETURNING id'
            )
            .get(rule.action_value) as { id: number }
          db.prepare('INSERT OR IGNORE INTO article_tags(article_id, tag_id) VALUES (?, ?)').run(
            articleId,
            tagRow.id
          )
        }
        break
    }
  }
}

async function indexNewEmbeddings(feedId: number, max: number): Promise<void> {
  const db = getDb()
  const rows = db
    .prepare(
      `SELECT a.id, a.title, a.snippet, a.content FROM articles a
       LEFT JOIN embeddings e ON e.article_id = a.id
       WHERE a.feed_id = ? AND e.article_id IS NULL
       ORDER BY a.fetched_at DESC LIMIT ?`
    )
    .all(feedId, max) as {
    id: number
    title: string
    snippet: string | null
    content: string | null
  }[]
  await backfillEmbeddings(
    rows.map((r) => ({
      id: r.id,
      text: `${r.title}\n${stripHtml(r.content || r.snippet || '')}`.slice(0, 4000)
    })),
    max
  )
}

async function autoSummarize(feedId: number, max: number): Promise<void> {
  const db = getDb()
  const rows = db
    .prepare(
      `SELECT a.id, a.title, a.content FROM articles a
       LEFT JOIN article_ai ai ON ai.article_id = a.id
       WHERE a.feed_id = ? AND ai.article_id IS NULL
       ORDER BY a.fetched_at DESC LIMIT ?`
    )
    .all(feedId, max) as { id: number; title: string; content: string | null }[]
  for (const row of rows) {
    try {
      const text = stripHtml(row.content || row.title)
      const res = await ai.summarize(row.title, text)
      db.prepare(
        `INSERT INTO article_ai(article_id, tldr, bullets, entities, tags, sentiment, model, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(article_id) DO UPDATE SET tldr=excluded.tldr, bullets=excluded.bullets, entities=excluded.entities, tags=excluded.tags, sentiment=excluded.sentiment, model=excluded.model`
      ).run(
        row.id,
        res.tldr,
        JSON.stringify(res.bullets),
        JSON.stringify(res.entities),
        JSON.stringify(res.tags),
        res.sentiment,
        getSettings().aiModel,
        Date.now()
      )
    } catch {
      break // rate limit or key issue; stop
    }
  }
}
