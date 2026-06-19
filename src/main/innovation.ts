/**
 * Innovation features: AI Daily Picks, Reading Stats, Article Insights,
 * Topic Tracking, Duplicate Detection, Diversity Report
 */
import { getDb } from './db'
import { queryArticles, getArticle } from './feeds'
import { stripHtml } from './util'
import type {
  ReadingStats,
  DailyPick,
  ArticleInsight,
  Topic,
  DuplicateGroup,
  DiversityReport,
  Article
} from '../shared/types'

// ── Reading Stats ──

export function recordReading(articleId: number, duration: number): void {
  const db = getDb()
  const art = db.prepare('SELECT feed_id FROM articles WHERE id = ?').get(articleId) as
    | { feed_id: number }
    | undefined
  if (!art) return
  const feed = db.prepare('SELECT title, type FROM feeds WHERE id = ?').get(art.feed_id) as
    | { title: string; type: string }
    | undefined
  db.prepare(
    'INSERT INTO reading_stats(article_id, read_at, read_duration, source_type, topic) VALUES (?, ?, ?, ?, ?)'
  ).run(articleId, Date.now(), duration, feed?.type ?? 'rss', feed?.title ?? '')
}

export function getReadingStats(): ReadingStats {
  const db = getDb()
  const now = Date.now()
  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)
  const weekStart = now - 7 * 24 * 3600 * 1000
  const monthStart = now - 30 * 24 * 3600 * 1000

  const today =
    (
      db
        .prepare('SELECT COUNT(*) as c FROM reading_stats WHERE read_at >= ?')
        .get(todayStart.getTime()) as { c: number }
    )?.c ?? 0
  const week =
    (
      db.prepare('SELECT COUNT(*) as c FROM reading_stats WHERE read_at >= ?').get(weekStart) as {
        c: number
      }
    )?.c ?? 0
  const month =
    (
      db.prepare('SELECT COUNT(*) as c FROM reading_stats WHERE read_at >= ?').get(monthStart) as {
        c: number
      }
    )?.c ?? 0

  const topicRows = db
    .prepare(
      'SELECT topic, COUNT(*) as count FROM reading_stats WHERE read_at >= ? GROUP BY topic ORDER BY count DESC LIMIT 10'
    )
    .all(monthStart) as { topic: string; count: number }[]

  const sourceRows = db
    .prepare(
      'SELECT source_type, COUNT(*) as count FROM reading_stats WHERE read_at >= ? GROUP BY source_type ORDER BY count DESC'
    )
    .all(monthStart) as { source_type: string; count: number }[]

  // Hour distribution
  const hourRows = db
    .prepare('SELECT read_at FROM reading_stats WHERE read_at >= ?')
    .all(weekStart) as { read_at: number }[]
  const hourDist = new Array(24).fill(0)
  for (const r of hourRows) {
    const h = new Date(r.read_at).getHours()
    hourDist[h]++
  }

  // Streak: consecutive days with reading
  const dayRows = db
    .prepare(
      "SELECT DISTINCT date(read_at / 1000, 'unixepoch', 'localtime') as d FROM reading_stats ORDER BY d DESC LIMIT 60"
    )
    .all() as { d: string }[]
  let streak = 0
  const todayStr = new Date().toISOString().slice(0, 10)
  let expected = todayStr
  for (const r of dayRows) {
    if (r.d === expected) {
      streak++
      const d = new Date(expected)
      d.setDate(d.getDate() - 1)
      expected = d.toISOString().slice(0, 10)
    } else {
      break
    }
  }

  return {
    today,
    week,
    month,
    topicDistribution: topicRows.map((r) => ({ topic: r.topic, count: r.count })),
    sourceDistribution: sourceRows.map((r) => ({ source: r.source_type, count: r.count })),
    hourDistribution: hourDist,
    streak
  }
}

// ── AI Daily Picks ──

export async function generateDailyPicks(
  aiCall: (prompt: string) => Promise<string>
): Promise<DailyPick[]> {
  const db = getDb()
  const today = new Date().toISOString().slice(0, 10)

  // Get recent unread articles
  const articles = queryArticles({ view: 'unread', limit: 80 })
  if (articles.length === 0) return []

  const articleSummaries = articles.slice(0, 60).map((a, i) => ({
    idx: i,
    id: a.id,
    title: a.title,
    source: a.feed_title || '',
    snippet: stripHtml(a.content || a.snippet || '').slice(0, 120)
  }))

  const prompt = `你是一个资深信息分析师。从以下未读文章中选出最值得阅读的 8-10 篇，基于：信息价值、时效性、话题重要性、独特视角。

文章列表：
${articleSummaries.map((a) => `[${a.idx}] "${a.title}" — ${a.source} | ${a.snippet}`).join('\n')}

请返回 JSON 数组，每个元素格式：{"idx": 数字, "score": 0-100分, "reason": "一句话推荐理由"}
只返回 JSON 数组，不要其他内容。`

  const result = await aiCall(prompt)
  const parsed = JSON.parse(result.replace(/```json?\n?/g, '').replace(/```/g, '')) as {
    idx: number
    score: number
    reason: string
  }[]

  // Clear today's old picks
  db.prepare('DELETE FROM daily_picks WHERE date = ?').run(today)

  const picks: DailyPick[] = []
  const insert = db.prepare(
    'INSERT OR IGNORE INTO daily_picks(date, article_id, score, reason, created_at) VALUES (?, ?, ?, ?, ?)'
  )
  for (const p of parsed) {
    const art = articleSummaries[p.idx]
    if (!art) continue
    insert.run(today, art.id, p.score, p.reason, Date.now())
    picks.push({
      id: 0,
      date: today,
      article_id: art.id,
      score: p.score,
      reason: p.reason
    })
  }

  return picks
}

export function getDailyPicks(date?: string): DailyPick[] {
  const db = getDb()
  const d = date ?? new Date().toISOString().slice(0, 10)
  const rows = db
    .prepare(
      `SELECT dp.*, a.title, a.url, a.snippet, a.feed_id, a.published_at, a.read, a.starred, a.saved, f.title as feed_title
       FROM daily_picks dp
       JOIN articles a ON a.id = dp.article_id
       JOIN feeds f ON f.id = a.feed_id
       WHERE dp.date = ?
       ORDER BY dp.score DESC`
    )
    .all(d) as (DailyPick & Article & { feed_title: string })[]

  return rows.map((r) => ({
    id: r.id,
    date: r.date,
    article_id: r.article_id,
    score: r.score,
    reason: r.reason,
    article: {
      id: r.article_id,
      title: r.title,
      url: r.url,
      snippet: r.snippet,
      feed_title: r.feed_title,
      published_at: r.published_at,
      read: r.read,
      starred: r.starred,
      saved: r.saved
    } as unknown as Article
  }))
}

export function dismissPick(articleId: number): void {
  const db = getDb()
  const today = new Date().toISOString().slice(0, 10)
  db.prepare('DELETE FROM daily_picks WHERE date = ? AND article_id = ?').run(today, articleId)
}

// ── AI Article Insights ──

export async function generateInsight(
  articleId: number,
  aiCall: (prompt: string) => Promise<string>
): Promise<ArticleInsight> {
  const art = getArticle(articleId)
  if (!art) throw new Error('Article not found')

  const text = stripHtml(art.content || art.snippet || art.title).slice(0, 3000)

  const prompt = `分析这篇文章的观点、立场和可能的偏见。

标题：${art.title}
来源：${art.feed_title || ''}
内容：${text}

请返回 JSON，格式：
{
  "viewpoints": [{"point": "核心观点", "evidence": "支撑依据"}],
  "stance": "positive|negative|neutral|mixed",
  "bias_indicators": ["可能的偏见指标"],
  "knowledge_connections": ["与其他话题的关联思考"]
}
只返回 JSON，不要其他内容。`

  const result = await aiCall(prompt)
  const parsed = JSON.parse(result.replace(/```json?\n?/g, '').replace(/```/g, ''))

  const insight: ArticleInsight = {
    article_id: articleId,
    viewpoints: parsed.viewpoints || [],
    stance: parsed.stance || 'neutral',
    bias_indicators: parsed.bias_indicators || [],
    related_article_ids: [],
    knowledge_connections: parsed.knowledge_connections || []
  }

  // Find related articles using title similarity
  const db = getDb()
  const related = db
    .prepare(
      'SELECT id FROM articles WHERE id != ? AND feed_id != ? ORDER BY ABS(published_at - ?) ASC LIMIT 50'
    )
    .all(articleId, art.feed_id, art.published_at || Date.now()) as { id: number }[]

  // Simple keyword matching for related articles
  const keywords = art.title
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 5)

  if (keywords.length > 0) {
    const ftsQuery = keywords.join(' OR ')
    try {
      const ftsResults = db
        .prepare('SELECT rowid FROM articles_fts WHERE articles_fts MATCH ? LIMIT 5')
        .all(ftsQuery) as { rowid: number }[]
      insight.related_article_ids = ftsResults
        .map((r) => r.rowid)
        .filter((id) => id !== articleId)
        .slice(0, 5)
    } catch {
      insight.related_article_ids = related.slice(0, 5).map((r) => r.id)
    }
  }

  // Save to DB
  db.prepare(
    `INSERT OR REPLACE INTO article_insights(article_id, viewpoints, stance, bias_indicators, related_article_ids, knowledge_connections, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    articleId,
    JSON.stringify(insight.viewpoints),
    insight.stance,
    JSON.stringify(insight.bias_indicators),
    JSON.stringify(insight.related_article_ids),
    JSON.stringify(insight.knowledge_connections),
    Date.now()
  )

  return insight
}

export function getInsight(articleId: number): ArticleInsight | null {
  const db = getDb()
  const row = db.prepare('SELECT * FROM article_insights WHERE article_id = ?').get(articleId) as
    | Record<string, unknown>
    | undefined
  if (!row) return null
  return {
    article_id: row.article_id as number,
    viewpoints: JSON.parse(row.viewpoints as string),
    stance: row.stance as ArticleInsight['stance'],
    bias_indicators: JSON.parse(row.bias_indicators as string),
    related_article_ids: JSON.parse(row.related_article_ids as string),
    knowledge_connections: JSON.parse(row.knowledge_connections as string)
  }
}

// ── Topics ──

export function listTopics(): Topic[] {
  const db = getDb()
  const rows = db
    .prepare(
      `SELECT t.*, (SELECT COUNT(*) FROM topic_articles WHERE topic_id = t.id) as article_count
       FROM topics t ORDER BY t.created_at DESC`
    )
    .all() as (Topic & { keywords: string })[]
  return rows.map((r) => ({
    ...r,
    keywords: JSON.parse(r.keywords as string)
  }))
}

export function createTopic(name: string, description?: string): Topic {
  const db = getDb()
  const now = Date.now()
  const r = db
    .prepare('INSERT INTO topics(name, description, keywords, created_at) VALUES (?, ?, ?, ?)')
    .run(name, description ?? null, '[]', now)
  return {
    id: r.lastInsertRowid as number,
    name,
    description: description ?? null,
    keywords: [],
    auto_match: 1,
    created_at: now,
    article_count: 0
  }
}

export function removeTopic(id: number): void {
  getDb().prepare('DELETE FROM topics WHERE id = ?').run(id)
}

export function getTopicArticles(topicId: number): Article[] {
  const db = getDb()
  return db
    .prepare(
      `SELECT a.*, f.title as feed_title
       FROM topic_articles ta
       JOIN articles a ON a.id = ta.article_id
       JOIN feeds f ON f.id = a.feed_id
       WHERE ta.topic_id = ?
       ORDER BY a.published_at DESC
       LIMIT 100`
    )
    .all(topicId) as Article[]
}

export async function generateTopicSummary(
  topicId: number,
  aiCall: (prompt: string) => Promise<string>
): Promise<string> {
  const articles = getTopicArticles(topicId)
  const db = getDb()
  const topic = db.prepare('SELECT * FROM topics WHERE id = ?').get(topicId) as Topic | undefined
  if (!topic || articles.length === 0) return '暂无相关文章'

  const items = articles.slice(0, 30).map((a) => ({
    title: a.title,
    source: a.feed_title || '',
    date: a.published_at ? new Date(a.published_at).toLocaleDateString() : '',
    snippet: stripHtml(a.content || a.snippet || '').slice(0, 100)
  }))

  const prompt = `你是资深分析师。为主题"${topic.name}"生成一份进展摘要，基于以下${articles.length}篇相关文章：

${items.map((a) => `- [${a.date}] "${a.title}" (${a.source}) — ${a.snippet}`).join('\n')}

生成格式：
1. 核心结论（2-3句话）
2. 关键事件时间线（按时间排序）
3. 各方观点对比
4. 趋势预判

用中文输出，保持客观。`

  return aiCall(prompt)
}

// ── Duplicate Detection ──

export async function detectDuplicates(
  aiCall: (prompt: string) => Promise<string>
): Promise<DuplicateGroup[]> {
  const db = getDb()
  // Get recent articles from past 48 hours
  const since = Date.now() - 48 * 3600 * 1000
  const articles = db
    .prepare(
      `SELECT a.id, a.title, a.feed_id, f.title as feed_title
       FROM articles a JOIN feeds f ON f.id = a.feed_id
       WHERE a.published_at >= ?
       ORDER BY a.published_at DESC
       LIMIT 100`
    )
    .all(since) as { id: number; title: string; feed_id: number; feed_title: string }[]

  if (articles.length < 3) return []

  const prompt = `找出以下文章中报道同一事件的分组。每组至少2篇文章。

${articles.map((a, i) => `[${i}] "${a.title}" (${a.feed_title})`).join('\n')}

返回 JSON 数组，格式：[{"title": "事件标题", "indices": [0, 3, 5]}]
如果没有重复则返回空数组 []。只返回 JSON。`

  const result = await aiCall(prompt)
  const parsed = JSON.parse(result.replace(/```json?\n?/g, '').replace(/```/g, '')) as {
    title: string
    indices: number[]
  }[]

  const groups: DuplicateGroup[] = []
  const insertGroup = db.prepare(
    'INSERT INTO duplicate_groups(title, summary, created_at) VALUES (?, NULL, ?)'
  )
  const insertArticle = db.prepare(
    'INSERT OR IGNORE INTO duplicate_group_articles(group_id, article_id, source_perspective) VALUES (?, ?, ?)'
  )

  for (const g of parsed) {
    if (!g.indices || g.indices.length < 2) continue
    const r = insertGroup.run(g.title, Date.now())
    const groupId = r.lastInsertRowid as number
    const groupArticles: { article: Article; source_perspective: string | null }[] = []
    for (const idx of g.indices) {
      const art = articles[idx]
      if (!art) continue
      insertArticle.run(groupId, art.id, art.feed_title)
      groupArticles.push({
        article: { id: art.id, title: art.title, feed_title: art.feed_title } as Article,
        source_perspective: art.feed_title
      })
    }
    groups.push({
      id: groupId,
      title: g.title,
      summary: null,
      created_at: Date.now(),
      articles: groupArticles
    })
  }

  return groups
}

export function listDuplicateGroups(): DuplicateGroup[] {
  const db = getDb()
  const groups = db
    .prepare('SELECT * FROM duplicate_groups ORDER BY created_at DESC LIMIT 20')
    .all() as DuplicateGroup[]

  return groups.map((g) => {
    const articles = db
      .prepare(
        `SELECT a.id, a.title, a.url, a.snippet, a.published_at, f.title as feed_title, dga.source_perspective
         FROM duplicate_group_articles dga
         JOIN articles a ON a.id = dga.article_id
         JOIN feeds f ON f.id = a.feed_id
         WHERE dga.group_id = ?`
      )
      .all(g.id) as (Article & { source_perspective: string | null })[]
    return {
      ...g,
      articles: articles.map((a) => ({
        article: a as Article,
        source_perspective: a.source_perspective
      }))
    }
  })
}

// ── Diversity Report ──

export async function generateDiversityReport(
  aiCall: (prompt: string) => Promise<string>
): Promise<DiversityReport> {
  const db = getDb()
  const since = Date.now() - 30 * 24 * 3600 * 1000

  const topicRows = db
    .prepare(
      'SELECT topic, COUNT(*) as count FROM reading_stats WHERE read_at >= ? GROUP BY topic ORDER BY count DESC LIMIT 20'
    )
    .all(since) as { topic: string; count: number }[]

  const sourceRows = db
    .prepare(
      'SELECT source_type, COUNT(*) as count FROM reading_stats WHERE read_at >= ? GROUP BY source_type ORDER BY count DESC'
    )
    .all(since) as { source_type: string; count: number }[]

  const total = topicRows.reduce((s, r) => s + r.count, 0) || 1

  const topicConcentration = topicRows.map((r) => ({
    topic: r.topic,
    percentage: Math.round((r.count / total) * 100)
  }))

  const sourceTotal = sourceRows.reduce((s, r) => s + r.count, 0) || 1
  const sourceConcentration = sourceRows.map((r) => ({
    source: r.source_type,
    percentage: Math.round((r.count / sourceTotal) * 100)
  }))

  // Ask AI for analysis
  const prompt = `分析这个用户的阅读习惯多样性：

阅读主题分布：${topicConcentration.map((t) => `${t.topic}(${t.percentage}%)`).join(', ')}
信息源类型分布：${sourceConcentration.map((s) => `${s.source}(${s.percentage}%)`).join(', ')}

返回 JSON：
{
  "score": 0-100的多样性评分(越高越多样化),
  "missing_perspectives": ["用户可能忽略的视角/领域"],
  "suggestions": ["改善建议"]
}
只返回 JSON。`

  let score = 50
  let missingPerspectives: string[] = []
  let suggestions: string[] = []

  try {
    const result = await aiCall(prompt)
    const parsed = JSON.parse(result.replace(/```json?\n?/g, '').replace(/```/g, ''))
    score = parsed.score ?? 50
    missingPerspectives = parsed.missing_perspectives ?? []
    suggestions = parsed.suggestions ?? []
  } catch {
    // Fallback: calculate basic score from concentration
    const topConcentration = topicConcentration[0]?.percentage ?? 0
    score = Math.max(0, 100 - topConcentration)
    suggestions = ['尝试订阅不同领域的信息源', '关注与你惯常观点对立的媒体']
  }

  return {
    score,
    topicConcentration,
    sourceConcentration,
    missingPerspectives,
    suggestions
  }
}
