/**
 * Premium features: Weekly Reports, Smart Notes, Competitor Radar,
 * Knowledge Graph, Trend Prediction, Reading ROI, Team Space
 */
import { getDb } from './db'
import { queryArticles, getArticle, listFeeds } from './feeds'
import { stripHtml } from './util'
import { getReadingStats } from './innovation'
import type {
  WeeklyReport,
  SmartNote,
  CompetitorRadar,
  RadarEvent,
  RadarDashboard,
  KnowledgeGraph,
  KnowledgeNode,
  KnowledgeNodeArticle,
  KnowledgeEdge,
  TrendPrediction,
  ROIReport,
  ReadingROI,
  TeamSpace,
  TeamAnnotation,
  Article
} from '../shared/types'
import crypto from 'crypto'

// ── DB Migration for Premium Tables ──

export function migratePremium(): void {
  const db = getDb()
  db.exec(`
    CREATE TABLE IF NOT EXISTS weekly_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      period TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'weekly',
      template TEXT NOT NULL DEFAULT 'general',
      share_token TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS smart_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      highlight_id INTEGER NOT NULL,
      article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
      ai_context TEXT NOT NULL DEFAULT '',
      ai_insight TEXT NOT NULL DEFAULT '',
      connections TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_smart_notes_article ON smart_notes(article_id);

    CREATE TABLE IF NOT EXISTS competitor_radars (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      keywords TEXT NOT NULL DEFAULT '[]',
      sources TEXT NOT NULL DEFAULT '[]',
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS radar_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      radar_id INTEGER NOT NULL REFERENCES competitor_radars(id) ON DELETE CASCADE,
      article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
      sentiment TEXT NOT NULL DEFAULT 'neutral',
      intensity INTEGER NOT NULL DEFAULT 50,
      summary TEXT NOT NULL DEFAULT '',
      detected_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_radar_events_radar ON radar_events(radar_id);

    CREATE TABLE IF NOT EXISTS team_spaces (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      members TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS team_annotations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id INTEGER NOT NULL REFERENCES team_spaces(id) ON DELETE CASCADE,
      article_id INTEGER NOT NULL,
      member_id INTEGER NOT NULL DEFAULT 1,
      member_name TEXT NOT NULL DEFAULT '我',
      text TEXT NOT NULL,
      note TEXT,
      created_at INTEGER NOT NULL
    );
  `)
}

// ── Weekly Reports ──

export async function generateWeeklyReport(
  type: 'daily' | 'weekly',
  template: string,
  aiCall: (prompt: string) => Promise<string>
): Promise<WeeklyReport> {
  const db = getDb()
  const now = Date.now()
  const rangeMs = type === 'daily' ? 24 * 3600 * 1000 : 7 * 24 * 3600 * 1000
  const since = now - rangeMs

  // Get articles read in this period
  const readRows = db
    .prepare(
      `SELECT DISTINCT rs.article_id FROM reading_stats rs WHERE rs.read_at >= ? ORDER BY rs.read_at DESC LIMIT 100`
    )
    .all(since) as { article_id: number }[]

  const articles: Article[] = []
  for (const row of readRows.slice(0, 60)) {
    const art = getArticle(row.article_id)
    if (art) articles.push(art)
  }

  // If no read articles, use recent starred/saved
  if (articles.length === 0) {
    const recent = queryArticles({ view: 'starred', limit: 20 })
    articles.push(...recent)
  }

  const stats = getReadingStats()

  const templatePrompts: Record<string, string> = {
    industry:
      '以行业分析师的视角，生成一份专业的行业动态简报。包括：行业趋势、重要事件、竞争格局变化、未来展望。',
    investment:
      '以投资研究员的视角，生成一份投资研报风格的简报。包括：市场信号、投资机会、风险预警、关键数据。',
    competitor:
      '以竞品分析师的视角，生成一份竞品动态快报。包括：竞品动向、策略变化、产品更新、市场反应。',
    general:
      '生成一份信息价值最大化的阅读简报。包括：核心要点、趋势洞察、值得关注的信号、行动建议。'
  }

  const periodLabel = type === 'daily' ? '今日' : '本周'
  const articleDigest = articles
    .slice(0, 40)
    .map(
      (a, i) =>
        `${i + 1}. [${a.feed_title || ''}] ${a.title}\n   ${stripHtml(a.snippet || a.content || '').slice(0, 150)}`
    )
    .join('\n')

  const prompt = `你是一位资深信息分析专家。请基于以下${periodLabel}阅读的文章，${templatePrompts[template] || templatePrompts.general}

阅读统计：${periodLabel}阅读 ${type === 'daily' ? stats.today : stats.week} 篇，涵盖 ${stats.topicDistribution
    .slice(0, 5)
    .map((t) => t.topic)
    .join('、')} 等主题。

文章列表：
${articleDigest}

要求：
1. 使用 Markdown 格式
2. 结构清晰，有小标题分隔
3. 提取核心洞察，不要简单罗列
4. 在最后给出 2-3 条可执行的行动建议
5. 语言专业但不生硬，适合转发分享`

  const content = await aiCall(prompt)

  const dateStr = new Date().toISOString().slice(0, 10)
  const weekNum = getWeekNumber(new Date())
  const period = type === 'daily' ? dateStr : `${new Date().getFullYear()}-W${weekNum}`
  const title = type === 'daily' ? `${dateStr} 每日简报` : `第${weekNum}周 周报`

  const r = db
    .prepare(
      'INSERT INTO weekly_reports(title, content, period, type, template, share_token, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(title, content, period, type, template, null, now)

  return {
    id: r.lastInsertRowid as number,
    title,
    content,
    period,
    type,
    template: template as WeeklyReport['template'],
    share_token: null,
    created_at: now
  }
}

export function listWeeklyReports(): WeeklyReport[] {
  const db = getDb()
  return db
    .prepare('SELECT * FROM weekly_reports ORDER BY created_at DESC LIMIT 50')
    .all() as WeeklyReport[]
}

export function getWeeklyReport(id: number): WeeklyReport | null {
  const db = getDb()
  return (db.prepare('SELECT * FROM weekly_reports WHERE id = ?').get(id) as WeeklyReport) || null
}

export function removeWeeklyReport(id: number): void {
  const db = getDb()
  db.prepare('DELETE FROM weekly_reports WHERE id = ?').run(id)
}

export function shareWeeklyReport(id: number): string {
  const db = getDb()
  const token = crypto.randomBytes(16).toString('hex')
  db.prepare('UPDATE weekly_reports SET share_token = ? WHERE id = ?').run(token, id)
  return token
}

// ── Smart Notes ──

export async function createSmartNote(
  highlightId: number,
  articleId: number,
  aiCall: (prompt: string) => Promise<string>
): Promise<SmartNote> {
  const db = getDb()
  const art = getArticle(articleId)
  const highlight = db.prepare('SELECT * FROM highlights WHERE id = ?').get(highlightId) as
    | { text: string; note: string | null }
    | undefined

  if (!highlight || !art) throw new Error('Highlight or article not found')

  const context = stripHtml(art.content || art.snippet || '').slice(0, 2000)

  const prompt = `你是一位信息分析师。用户在阅读文章时标注了以下内容，请提供深度分析。

文章标题：${art.title}
来源：${art.feed_title || ''}
标注内容："${highlight.text}"
${highlight.note ? `用户笔记：${highlight.note}` : ''}

文章上下文：${context.slice(0, 800)}

请返回 JSON：
{
  "context": "这段标注的背景和上下文说明（50字内）",
  "insight": "深度洞察：这个信息的意义、隐含信号、可能的影响（100字内）"
}
只返回 JSON。`

  const result = await aiCall(prompt)
  const parsed = JSON.parse(result.replace(/```json?\n?/g, '').replace(/```/g, ''))

  const now = Date.now()
  const r = db
    .prepare(
      'INSERT INTO smart_notes(highlight_id, article_id, ai_context, ai_insight, connections, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(highlightId, articleId, parsed.context || '', parsed.insight || '', '[]', now)

  return {
    id: r.lastInsertRowid as number,
    highlight_id: highlightId,
    article_id: articleId,
    ai_context: parsed.context || '',
    ai_insight: parsed.insight || '',
    connections: [],
    created_at: now
  }
}

export function listSmartNotes(articleId?: number): SmartNote[] {
  const db = getDb()
  if (articleId) {
    return db
      .prepare('SELECT * FROM smart_notes WHERE article_id = ? ORDER BY created_at DESC')
      .all(articleId) as SmartNote[]
  }
  return db
    .prepare('SELECT * FROM smart_notes ORDER BY created_at DESC LIMIT 100')
    .all() as SmartNote[]
}

export function listAllSmartNotes(): (SmartNote & {
  article_title?: string
  highlight_text?: string
})[] {
  const db = getDb()
  const rows = db
    .prepare(
      `SELECT sn.*, a.title as article_title, h.text as highlight_text
       FROM smart_notes sn
       LEFT JOIN articles a ON a.id = sn.article_id
       LEFT JOIN highlights h ON h.id = sn.highlight_id
       ORDER BY sn.created_at DESC LIMIT 200`
    )
    .all() as (SmartNote & { article_title?: string; highlight_text?: string })[]
  return rows.map((r) => ({ ...r, connections: JSON.parse(r.connections as unknown as string) }))
}

export function removeSmartNote(id: number): void {
  const db = getDb()
  db.prepare('DELETE FROM smart_notes WHERE id = ?').run(id)
}

export async function findNoteConnections(
  noteId: number,
  aiCall: (prompt: string) => Promise<string>
): Promise<number[]> {
  const db = getDb()
  const note = db.prepare('SELECT * FROM smart_notes WHERE id = ?').get(noteId) as
    | SmartNote
    | undefined
  if (!note) return []

  const allNotes = db
    .prepare('SELECT id, ai_context, ai_insight FROM smart_notes WHERE id != ? LIMIT 50')
    .all(noteId) as { id: number; ai_context: string; ai_insight: string }[]

  if (allNotes.length === 0) return []

  const prompt = `从以下笔记列表中，找出与目标笔记有知识关联的笔记ID。

目标笔记：${note.ai_context} | ${note.ai_insight}

候选列表：
${allNotes.map((n) => `[${n.id}] ${n.ai_context} | ${n.ai_insight}`).join('\n')}

返回 JSON 数组（最多5个ID）：[1, 2, 3]
只返回 JSON 数组。`

  const result = await aiCall(prompt)
  const ids = JSON.parse(result.replace(/```json?\n?/g, '').replace(/```/g, '')) as number[]
  const validIds = ids.filter((id) => allNotes.some((n) => n.id === id)).slice(0, 5)

  db.prepare('UPDATE smart_notes SET connections = ? WHERE id = ?').run(
    JSON.stringify(validIds),
    noteId
  )

  return validIds
}

// ── Competitor Radar ──

export function createRadar(name: string, keywords: string[]): CompetitorRadar {
  const db = getDb()
  const now = Date.now()
  const r = db
    .prepare(
      'INSERT INTO competitor_radars(name, keywords, sources, enabled, created_at) VALUES (?, ?, ?, 1, ?)'
    )
    .run(name, JSON.stringify(keywords), '[]', now)
  return {
    id: r.lastInsertRowid as number,
    name,
    keywords,
    sources: [],
    enabled: 1,
    created_at: now
  }
}

export function listRadars(): CompetitorRadar[] {
  const db = getDb()
  const rows = db
    .prepare('SELECT * FROM competitor_radars ORDER BY created_at DESC')
    .all() as (CompetitorRadar & { keywords: string; sources: string })[]
  return rows.map((r) => ({
    ...r,
    keywords: JSON.parse(r.keywords as string),
    sources: JSON.parse(r.sources as string)
  }))
}

export function removeRadar(id: number): void {
  const db = getDb()
  db.prepare('DELETE FROM competitor_radars WHERE id = ?').run(id)
}

export async function scanRadar(
  radarId: number,
  aiCall: (prompt: string) => Promise<string>
): Promise<RadarEvent[]> {
  const db = getDb()
  const radar = db.prepare('SELECT * FROM competitor_radars WHERE id = ?').get(radarId) as
    | (CompetitorRadar & { keywords: string })
    | undefined
  if (!radar) throw new Error('Radar not found')

  const keywords: string[] = JSON.parse(radar.keywords as string)
  if (keywords.length === 0) return []

  // Find matching articles
  const since = Date.now() - 7 * 24 * 3600 * 1000
  const likeConditions = keywords.map(() => 'title LIKE ?').join(' OR ')
  const params = keywords.map((k) => `%${k}%`)

  const matchingArticles = db
    .prepare(
      `SELECT * FROM articles WHERE (${likeConditions}) AND fetched_at >= ? ORDER BY published_at DESC LIMIT 30`
    )
    .all(...params, since) as Article[]

  if (matchingArticles.length === 0) return []

  // Ask AI to analyze sentiment/intensity
  const articleDigest = matchingArticles
    .slice(0, 20)
    .map((a, i) => `[${i}] ${a.title} | ${stripHtml(a.snippet || '').slice(0, 100)}`)
    .join('\n')

  const prompt = `分析以下关于"${radar.name}"（关键词：${keywords.join('、')}）的文章，评估每篇的情感倾向和重要程度。

${articleDigest}

返回 JSON 数组：[{"idx": 0, "sentiment": "positive|negative|neutral", "intensity": 0-100, "summary": "一句话概要"}]
只返回 JSON 数组。`

  const result = await aiCall(prompt)
  const parsed = JSON.parse(result.replace(/```json?\n?/g, '').replace(/```/g, '')) as {
    idx: number
    sentiment: string
    intensity: number
    summary: string
  }[]

  const events: RadarEvent[] = []
  const insert = db.prepare(
    'INSERT OR IGNORE INTO radar_events(radar_id, article_id, sentiment, intensity, summary, detected_at) VALUES (?, ?, ?, ?, ?, ?)'
  )

  for (const p of parsed) {
    const art = matchingArticles[p.idx]
    if (!art) continue
    const now = Date.now()
    try {
      insert.run(radarId, art.id, p.sentiment || 'neutral', p.intensity || 50, p.summary || '', now)
      events.push({
        id: 0,
        radar_id: radarId,
        article_id: art.id,
        sentiment: (p.sentiment as RadarEvent['sentiment']) || 'neutral',
        intensity: p.intensity || 50,
        summary: p.summary || '',
        detected_at: now
      })
    } catch {
      /* duplicate, skip */
    }
  }

  return events
}

export function getRadarDashboard(radarId: number): RadarDashboard {
  const db = getDb()
  const radar = db.prepare('SELECT * FROM competitor_radars WHERE id = ?').get(radarId) as
    | (CompetitorRadar & { keywords: string; sources: string })
    | undefined
  if (!radar) throw new Error('Radar not found')

  const events = db
    .prepare(
      `SELECT re.*, a.title, a.url, a.snippet, a.published_at
       FROM radar_events re
       LEFT JOIN articles a ON a.id = re.article_id
       WHERE re.radar_id = ?
       ORDER BY re.detected_at DESC LIMIT 50`
    )
    .all(radarId) as (RadarEvent & Article)[]

  // Calculate sentiment trend (last 7 days)
  const trend: RadarDashboard['sentimentTrend'] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const dateStr = d.toISOString().slice(0, 10)
    const dayStart = new Date(dateStr).getTime()
    const dayEnd = dayStart + 24 * 3600 * 1000
    const dayEvents = events.filter((e) => e.detected_at >= dayStart && e.detected_at < dayEnd)
    trend.push({
      date: dateStr,
      positive: dayEvents.filter((e) => e.sentiment === 'positive').length,
      negative: dayEvents.filter((e) => e.sentiment === 'negative').length,
      neutral: dayEvents.filter((e) => e.sentiment === 'neutral').length
    })
  }

  // Calculate hotness and direction
  const recentEvents = events.filter((e) => e.detected_at >= Date.now() - 3 * 24 * 3600 * 1000)
  const olderEvents = events.filter(
    (e) =>
      e.detected_at >= Date.now() - 7 * 24 * 3600 * 1000 &&
      e.detected_at < Date.now() - 3 * 24 * 3600 * 1000
  )
  const hotness = Math.min(100, recentEvents.length * 15)
  const trendDirection: RadarDashboard['trendDirection'] =
    recentEvents.length > olderEvents.length * 1.5
      ? 'rising'
      : recentEvents.length < olderEvents.length * 0.5
        ? 'falling'
        : 'stable'

  return {
    radar: {
      ...radar,
      keywords: JSON.parse(radar.keywords as string),
      sources: JSON.parse(radar.sources as string)
    },
    events: events.map((e) => ({
      ...e,
      article: { id: e.article_id, title: e.title, url: e.url, snippet: e.snippet } as Article
    })),
    sentimentTrend: trend,
    hotness,
    trendDirection
  }
}

// ── Knowledge Graph ──

/**
 * Bucket article publish timestamps into the last `buckets` weeks (oldest →
 * newest) so the UI can render a per-node trend sparkline.
 */
function computeWeeklyTrend(publishedAts: (number | null)[], buckets = 6): number[] {
  const weekMs = 7 * 24 * 60 * 60 * 1000
  const now = Date.now()
  const counts = new Array(buckets).fill(0)
  for (const ts of publishedAts) {
    if (!ts) continue
    const idx = Math.floor((now - ts) / weekMs)
    if (idx < 0 || idx >= buckets) continue
    counts[buckets - 1 - idx]++
  }
  return counts
}

export async function generateKnowledgeGraph(
  aiCall: (prompt: string) => Promise<string>
): Promise<KnowledgeGraph> {
  const db = getDb()

  // Get recent articles with AI data
  const articles = db
    .prepare(
      `SELECT a.id, a.title, f.title as feed_title, a.published_at, a.snippet, aa.entities, aa.tags
       FROM articles a
       JOIN feeds f ON f.id = a.feed_id
       LEFT JOIN article_ai aa ON aa.article_id = a.id
       WHERE a.read = 1
       ORDER BY a.published_at DESC LIMIT 80`
    )
    .all() as {
    id: number
    title: string
    feed_title: string
    published_at: number | null
    snippet: string | null
    entities: string | null
    tags: string | null
  }[]

  // Extract entities and topics
  const nodes: Map<string, KnowledgeNode> = new Map()
  const edges: KnowledgeEdge[] = []
  // Track which read articles contributed to each node (deduped by article id).
  const nodeArticles: Map<string, Map<number, KnowledgeNodeArticle>> = new Map()
  const recordArticle = (nodeId: string, art: (typeof articles)[number]): void => {
    let m = nodeArticles.get(nodeId)
    if (!m) {
      m = new Map()
      nodeArticles.set(nodeId, m)
    }
    if (!m.has(art.id))
      m.set(art.id, { id: art.id, title: art.title, publishedAt: art.published_at })
  }

  const PREFIX: Record<KnowledgeNode['type'], string> = {
    source: 'src_',
    entity: 'ent_',
    topic: 'topic_',
    concept: 'concept_'
  }
  const addNode = (
    label: string,
    type: KnowledgeNode['type'],
    art: (typeof articles)[number]
  ): string => {
    const id = `${PREFIX[type]}${label}`
    const existing = nodes.get(id)
    if (existing) existing.weight++
    else nodes.set(id, { id, label, type, weight: 1 })
    recordArticle(id, art)
    return id
  }
  const safeArr = (s: string | null): string[] => {
    if (!s) return []
    try {
      const v = JSON.parse(s)
      return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
    } catch {
      return []
    }
  }

  // 1) Build from entity/tag data produced by earlier AI summaries (real data).
  const articlesNeedingExtraction: (typeof articles)[number][] = []
  for (const art of articles) {
    const entities = safeArr(art.entities)
    const tags = safeArr(art.tags)
    if (entities.length === 0 && tags.length === 0) articlesNeedingExtraction.push(art)

    const srcId = art.feed_title ? addNode(art.feed_title, 'source', art) : null
    const entIds = entities.slice(0, 5).map((e) => addNode(e, 'entity', art))
    if (srcId)
      for (const e of entIds) edges.push({ source: srcId, target: e, relation: '报道', weight: 1 })
    for (const tag of tags.slice(0, 3)) {
      const tagId = addNode(tag, 'topic', art)
      for (const e of entIds.slice(0, 3))
        edges.push({ source: e, target: tagId, relation: '属于', weight: 1 })
    }
  }

  // 2) Use DeepSeek to extract real entities + relations from the actual content
  //    (title + snippet) of articles that have no stored AI data yet. Crucially we
  //    map each extracted entity back to its source article, so related-article
  //    navigation and per-node trend stay populated for AI-extracted nodes too.
  if (articlesNeedingExtraction.length > 0) {
    const batch = articlesNeedingExtraction.slice(0, 40)
    const list = batch
      .map((a, i) => {
        const snip = a.snippet ? ` —— ${stripHtml(a.snippet).slice(0, 160)}` : ''
        return `${i}. ${a.title}${snip}`
      })
      .join('\n')
    const prompt = `你是知识图谱实体抽取专家。从下面已读文章（格式：序号. 标题 —— 摘要）中抽取关键实体及其关系。
要求：
- 实体 type 仅取：entity（公司/产品/人物/组织）、topic（主题领域）、concept（抽象概念/技术）
- 每篇文章给出 1-5 个最关键实体（用文中出现的规范名称）
- 给出实体之间有意义的关系（relation 用简短中文动词/名词，如"发布""收购""属于""竞争"），不超过 40 条
只返回 JSON，结构：
{
  "articles": [{"i": 0, "entities": [{"name": "OpenAI", "type": "entity"}]}],
  "relations": [{"source": "OpenAI", "target": "GPT", "relation": "发布"}]
}

文章列表：
${list}`
    try {
      const raw = await aiCall(prompt)
      const parsed = JSON.parse(raw.replace(/```json?\n?/g, '').replace(/```/g, '')) as {
        articles?: { i: number; entities?: { name: string; type: string }[] }[]
        relations?: { source: string; target: string; relation?: string }[]
      }
      const validType = (t: string): t is KnowledgeNode['type'] =>
        t === 'entity' || t === 'topic' || t === 'concept'
      for (const item of parsed.articles ?? []) {
        const art = batch[item.i]
        if (!art) continue
        const srcId = art.feed_title ? addNode(art.feed_title, 'source', art) : null
        for (const ent of (item.entities ?? []).slice(0, 5)) {
          if (!ent?.name) continue
          const type = validType(ent.type) ? ent.type : 'entity'
          const id = addNode(ent.name, type, art)
          if (srcId) edges.push({ source: srcId, target: id, relation: '报道', weight: 1 })
        }
      }
      const findId = (label: string): string | null => {
        for (const t of ['entity', 'topic', 'concept', 'source'] as KnowledgeNode['type'][]) {
          const id = `${PREFIX[t]}${label}`
          if (nodes.has(id)) return id
        }
        return null
      }
      for (const rel of (parsed.relations ?? []).slice(0, 40)) {
        const s = findId(rel.source)
        const t = findId(rel.target)
        if (s && t && s !== t)
          edges.push({ source: s, target: t, relation: rel.relation || '关联', weight: 1 })
      }
    } catch {
      /* extraction failed — keep the graph computed from stored data */
    }
  }

  // Attach related articles (most recent first) + weekly trend to each node.
  for (const [nodeId, node] of nodes) {
    const arts = Array.from(nodeArticles.get(nodeId)?.values() ?? []).sort(
      (a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0)
    )
    node.articles = arts.slice(0, 8)
    node.trend = computeWeeklyTrend(arts.map((a) => a.publishedAt))
  }

  // Deduplicate edges
  const edgeMap = new Map<string, KnowledgeEdge>()
  for (const e of edges) {
    const key = `${e.source}-${e.target}`
    const existing = edgeMap.get(key)
    if (existing) existing.weight++
    else edgeMap.set(key, { ...e })
  }

  return {
    nodes: Array.from(nodes.values())
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 30),
    edges: Array.from(edgeMap.values())
      .filter((e) => nodes.has(e.source) && nodes.has(e.target))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 50)
  }
}

// ── Trend Prediction ──

export async function predictTrends(
  aiCall: (prompt: string) => Promise<string>
): Promise<TrendPrediction[]> {
  const db = getDb()

  // Get topic frequency data over last 14 days
  const twoWeeksAgo = Date.now() - 14 * 24 * 3600 * 1000
  const oneWeekAgo = Date.now() - 7 * 24 * 3600 * 1000

  // Count articles by extracted tags in both periods
  const recentArticles = db
    .prepare(
      'SELECT title, published_at FROM articles WHERE published_at >= ? ORDER BY published_at DESC LIMIT 200'
    )
    .all(twoWeeksAgo) as { title: string; published_at: number }[]

  const recentTitles = recentArticles
    .filter((a) => a.published_at >= oneWeekAgo)
    .map((a) => a.title)
  const olderTitles = recentArticles.filter((a) => a.published_at < oneWeekAgo).map((a) => a.title)

  const prompt = `你是趋势分析师。基于以下两个时间段的文章标题，分析话题趋势。

最近7天标题（${recentTitles.length}篇）：
${recentTitles.slice(0, 60).join('\n')}

上周标题（${olderTitles.length}篇）：
${olderTitles.slice(0, 40).join('\n')}

请识别 5-8 个话题趋势，返回 JSON 数组：
[{
  "topic": "话题名称",
  "currentHeat": 0-100,
  "predictedHeat": 0-100（预测未来7天）,
  "direction": "rising|falling|stable|emerging",
  "confidence": 0.0-1.0,
  "signals": ["信号1", "信号2"]
}]
只返回 JSON 数组。`

  const result = await aiCall(prompt)
  const parsed = JSON.parse(
    result.replace(/```json?\n?/g, '').replace(/```/g, '')
  ) as TrendPrediction[]

  return parsed.map((p) => ({
    ...p,
    relatedArticleCount: recentTitles.filter(
      (t) => t.includes(p.topic) || p.topic.split('').some((c) => t.includes(c))
    ).length
  }))
}

// ── Reading ROI ──

export async function generateROIReport(
  aiCall: (prompt: string) => Promise<string>
): Promise<ROIReport> {
  const db = getDb()
  const feeds = listFeeds()
  const monthAgo = Date.now() - 30 * 24 * 3600 * 1000

  const feedROIs: ReadingROI[] = []

  for (const feed of feeds) {
    const stats = db
      .prepare(
        `SELECT COUNT(*) as count, SUM(read_duration) as totalTime
         FROM reading_stats rs
         JOIN articles a ON a.id = rs.article_id
         WHERE a.feed_id = ? AND rs.read_at >= ?`
      )
      .get(feed.id, monthAgo) as { count: number; totalTime: number | null }

    if (!stats || stats.count === 0) {
      feedROIs.push({
        feedId: feed.id,
        feedTitle: feed.title,
        articlesRead: 0,
        totalTimeMinutes: 0,
        avgImportance: 0,
        valueScore: 0,
        recommendation: 'remove',
        reason: '过去30天无阅读记录'
      })
      continue
    }

    const avgImportance =
      (
        db
          .prepare(
            `SELECT AVG(COALESCE(importance, 50)) as avg FROM articles WHERE feed_id = ? AND read = 1 AND published_at >= ?`
          )
          .get(feed.id, monthAgo) as { avg: number | null }
      )?.avg ?? 50

    const totalMinutes = Math.round((stats.totalTime || 0) / 60000)
    const valueScore = Math.min(
      100,
      Math.round(avgImportance * 0.6 + Math.min(stats.count, 30) * 1.3)
    )

    let recommendation: ReadingROI['recommendation'] = 'keep'
    let reason = '信息价值稳定'
    if (valueScore >= 75) {
      recommendation = 'increase'
      reason = '高价值信息源，建议增加关注'
    } else if (valueScore < 30) {
      recommendation = 'remove'
      reason = '信息价值偏低，建议退订'
    } else if (valueScore < 50) {
      recommendation = 'reduce'
      reason = '价值一般，可降低优先级'
    }

    feedROIs.push({
      feedId: feed.id,
      feedTitle: feed.title,
      articlesRead: stats.count,
      totalTimeMinutes: totalMinutes,
      avgImportance: Math.round(avgImportance),
      valueScore,
      recommendation,
      reason
    })
  }

  const totalTime = feedROIs.reduce((s, r) => s + r.totalTimeMinutes, 0)
  const highValue = feedROIs.filter((r) => r.valueScore >= 60).length
  const overallEfficiency = feeds.length > 0 ? Math.round((highValue / feeds.length) * 100) : 0

  // Generate AI suggestions
  const feedSummary = feedROIs
    .filter((r) => r.articlesRead > 0)
    .sort((a, b) => b.valueScore - a.valueScore)
    .slice(0, 10)
    .map((r) => `${r.feedTitle}: 阅读${r.articlesRead}篇, 价值${r.valueScore}分, ${r.reason}`)
    .join('\n')

  let suggestions: string[] = []
  if (feedSummary) {
    try {
      const prompt = `基于以下阅读数据，给出3条优化建议：\n${feedSummary}\n\n返回 JSON 字符串数组：["建议1", "建议2", "建议3"]`
      const result = await aiCall(prompt)
      suggestions = JSON.parse(result.replace(/```json?\n?/g, '').replace(/```/g, ''))
    } catch {
      suggestions = ['定期清理低价值订阅源', '增加高质量行业信息源', '设定每日阅读时间上限']
    }
  }

  return {
    overallEfficiency,
    totalTimeHours: Math.round((totalTime / 60) * 10) / 10,
    highValuePercentage: feeds.length > 0 ? Math.round((highValue / feeds.length) * 100) : 0,
    feedROIs: feedROIs.sort((a, b) => b.valueScore - a.valueScore),
    suggestions
  }
}

// ── Team Space ──

export function createTeamSpace(name: string): TeamSpace {
  const db = getDb()
  const now = Date.now()
  const defaultMembers = [{ id: 1, name: '我', role: 'admin' }]
  const r = db
    .prepare('INSERT INTO team_spaces(name, members, created_at) VALUES (?, ?, ?)')
    .run(name, JSON.stringify(defaultMembers), now)
  return {
    id: r.lastInsertRowid as number,
    name,
    members: defaultMembers as TeamSpace['members'],
    created_at: now
  }
}

export function listTeamSpaces(): TeamSpace[] {
  const db = getDb()
  const rows = db
    .prepare('SELECT * FROM team_spaces ORDER BY created_at DESC')
    .all() as (TeamSpace & { members: string })[]
  return rows.map((r) => ({ ...r, members: JSON.parse(r.members as string) }))
}

export function removeTeamSpace(id: number): void {
  const db = getDb()
  db.prepare('DELETE FROM team_spaces WHERE id = ?').run(id)
}

export function addTeamAnnotation(
  spaceId: number,
  articleId: number,
  text: string,
  note: string | null
): TeamAnnotation {
  const db = getDb()
  const now = Date.now()
  const r = db
    .prepare(
      'INSERT INTO team_annotations(space_id, article_id, member_id, member_name, text, note, created_at) VALUES (?, ?, 1, ?, ?, ?, ?)'
    )
    .run(spaceId, articleId, '我', text, note, now)
  return {
    id: r.lastInsertRowid as number,
    space_id: spaceId,
    article_id: articleId,
    member_id: 1,
    member_name: '我',
    text,
    note,
    created_at: now
  }
}

export function getTeamAnnotations(spaceId: number): TeamAnnotation[] {
  const db = getDb()
  return db
    .prepare('SELECT * FROM team_annotations WHERE space_id = ? ORDER BY created_at DESC')
    .all(spaceId) as TeamAnnotation[]
}

// ── Helpers ──

function getWeekNumber(d: Date): number {
  const onejan = new Date(d.getFullYear(), 0, 1)
  return Math.ceil(((d.getTime() - onejan.getTime()) / 86400000 + onejan.getDay() + 1) / 7)
}
