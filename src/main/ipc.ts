import { app, ipcMain, shell } from 'electron'
import * as feeds from './feeds'
import * as settings from './settings'
import * as aiService from './ai/deepseek'
import * as innovation from './innovation'
import * as premium from './premium'
import { exportReport, createShareableReport, shareReportOnline, type ExportFormat } from './export'
import { consumeQuota, getProStatus, activatePro, deactivatePro } from './pro'
import { stripHtml } from './util'
import { getDb } from './db'
import { semanticSearch } from './ai/embeddings'
import { ArticleQuery, ChatMessage } from '../shared/types'
import { SOURCE_TEMPLATES } from './sources'

export function applyLoginItem(): void {
  try {
    app.setLoginItemSettings({ openAtLogin: settings.getSettings().launchOnStartup })
  } catch {
    /* unsupported on this platform */
  }
}

type Handler = (...args: unknown[]) => unknown

function handle(channel: string, fn: Handler): void {
  ipcMain.handle(channel, (_event, ...args: unknown[]) => fn(...args))
}

export function registerIpc(): void {
  // Settings
  handle('settings:get', () => settings.getSettings())
  handle('settings:set', (patch) => {
    const next = settings.setSettings(patch as Partial<ReturnType<typeof settings.getSettings>>)
    if (patch && typeof patch === 'object' && 'launchOnStartup' in patch) applyLoginItem()
    return next
  })

  // Folders
  handle('folders:list', () => feeds.listFolders())
  handle('folders:create', (name) => feeds.createFolder(name as string))
  handle('folders:rename', (id, name) => feeds.renameFolder(id as number, name as string))
  handle('folders:remove', (id) => feeds.removeFolder(id as number))

  // Feeds
  handle('feeds:list', () => feeds.listFeeds())
  handle('feeds:add', (input) => feeds.addFeed(input as Parameters<typeof feeds.addFeed>[0]))
  handle('feeds:update', (id, patch) =>
    feeds.updateFeed(id as number, patch as Parameters<typeof feeds.updateFeed>[1])
  )
  handle('feeds:remove', (id) => feeds.removeFeed(id as number))
  handle('feeds:discover', (url) => feeds.discoverFeedUrls(url as string))
  handle('feeds:refresh', (id) => feeds.refreshFeed(id as number))
  handle('feeds:refreshAll', () => feeds.refreshAll())
  handle('feeds:importOpml', (xml) => feeds.importOpml(xml as string))
  handle('feeds:exportOpml', () => feeds.exportOpml())
  handle('feeds:templates', () => SOURCE_TEMPLATES)

  // Articles
  handle('articles:query', async (q) => {
    const query = q as ArticleQuery
    if (query.semantic && query.search && settings.getSettings().embeddingsEnabled) {
      try {
        return await feeds.queryArticlesSemantic(query)
      } catch {
        return feeds.queryArticles(query)
      }
    }
    return feeds.queryArticles(query)
  })
  handle('articles:get', (id) => feeds.getArticle(id as number))
  handle('articles:markRead', (ids, read) => feeds.markRead(ids as number[], read as boolean))
  handle('articles:markAllRead', (feedId) => feeds.markAllRead(feedId as number | null))
  handle('articles:star', (id, starred) => feeds.starArticle(id as number, starred as boolean))
  handle('articles:save', (id, saved) => feeds.saveArticle(id as number, saved as boolean))
  handle('articles:archive', (id, archived) =>
    feeds.archiveArticle(id as number, archived as boolean)
  )
  handle('articles:fetchFullText', (id) => feeds.fetchFullText(id as number))
  handle('articles:setTags', (id, tags) => feeds.setArticleTags(id as number, tags as string[]))

  // Tags
  handle('tags:list', () => feeds.listTags())

  // AI
  handle('ai:summarize', async (articleId) => {
    const art = feeds.getArticle(articleId as number)
    if (!art) throw new Error('Article not found')
    const text = stripHtml(art.content || art.title)
    const res = await aiService.summarize(art.title, text)
    const db = getDb()
    db.prepare(
      `INSERT INTO article_ai(article_id, tldr, bullets, entities, tags, sentiment, model, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(article_id) DO UPDATE SET tldr=excluded.tldr, bullets=excluded.bullets, entities=excluded.entities, tags=excluded.tags, sentiment=excluded.sentiment, model=excluded.model`
    ).run(
      art.id,
      res.tldr,
      JSON.stringify(res.bullets),
      JSON.stringify(res.entities),
      JSON.stringify(res.tags),
      res.sentiment,
      settings.getSettings().aiModel,
      Date.now()
    )
    return {
      ...res,
      article_id: art.id,
      translated: {},
      created_at: Date.now(),
      model: settings.getSettings().aiModel
    }
  })
  handle('ai:translate', async (articleId, lang) => {
    const art = feeds.getArticle(articleId as number)
    if (!art) throw new Error('Article not found')
    const text = stripHtml(art.content || art.title)
    return aiService.translate(text, lang as string)
  })
  handle('ai:digest', async (q) => {
    const articles = feeds.queryArticles(q as ArticleQuery)
    const items = articles.map((a) => ({
      title: a.title,
      source: a.feed_title || '',
      url: a.url,
      snippet: stripHtml(a.snippet || a.content || '').slice(0, 200)
    }))
    const content = await aiService.digest(items, '选中文章')
    const db = getDb()
    db.prepare(
      'INSERT INTO briefings(task_id, title, content, range_label, created_at) VALUES (NULL, ?, ?, ?, ?)'
    ).run('即时简报', content, 'digest', Date.now())
    return content
  })
  handle('ai:cluster', async (q) => {
    const articles = feeds.queryArticles(q as ArticleQuery)
    const titles = articles.map((a) => a.title)
    const groups = await aiService.clusterTitles(titles)
    const db = getDb()
    let clustered = 0
    for (const group of groups) {
      const now = Date.now()
      const r = db
        .prepare('INSERT INTO clusters(title, created_at) VALUES (?, ?)')
        .run(articles[group[0]]?.title ?? '', now)
      const cid = r.lastInsertRowid as number
      for (const idx of group) {
        if (articles[idx]) {
          db.prepare('UPDATE articles SET cluster_id = ? WHERE id = ?').run(cid, articles[idx].id)
          clustered++
        }
      }
    }
    return clustered
  })
  handle('ai:timeline', async (q) => {
    const articles = feeds.queryArticles(q as ArticleQuery)
    const items = articles.map((a) => ({
      title: a.title,
      source: a.feed_title || '',
      url: a.url,
      snippet: stripHtml(a.snippet || a.content || '').slice(0, 200)
    }))
    const content = await aiService.timeline(items, '选中文章')
    const db = getDb()
    db.prepare(
      'INSERT INTO briefings(task_id, title, content, range_label, created_at) VALUES (NULL, ?, ?, ?, ?)'
    ).run('事件时间线', content, 'timeline', Date.now())
    return content
  })
  handle('ai:reindexEmbeddings', () => feeds.reindexEmbeddings())
  handle('ai:chat', async (messages, useContext) => {
    if (useContext) {
      const msgs = messages as ChatMessage[]
      const lastUser = [...msgs].reverse().find((m) => m.role === 'user')?.content || ''
      let contextArticles = feeds.queryArticles({ limit: 20 })
      if (settings.getSettings().embeddingsEnabled && lastUser) {
        try {
          const ids = await semanticSearch(lastUser, 12)
          const hits = ids.map((id) => feeds.getArticle(id)).filter((a) => a)
          if (hits.length > 0) contextArticles = hits as typeof contextArticles
        } catch {
          /* fall back to recent */
        }
      }
      const ctx = contextArticles
        .map((a) => `[${a.feed_title}] ${a.title}\n${stripHtml(a.snippet || '').slice(0, 300)}`)
        .join('\n---\n')
      return aiService.ragChat(msgs, ctx)
    }
    return aiService.chat(messages as ChatMessage[])
  })
  handle('ai:rankImportance', async (q) => {
    const articles = feeds.queryArticles(q as ArticleQuery)
    const items = articles.map((a, i) => ({
      index: i,
      title: a.title,
      snippet: stripHtml(a.snippet || '').slice(0, 200)
    }))
    const scores = await aiService.rankImportance(items)
    const db = getDb()
    for (const [idx, score] of Object.entries(scores)) {
      const art = articles[Number(idx)]
      if (art) db.prepare('UPDATE articles SET importance = ? WHERE id = ?').run(score, art.id)
    }
    return Object.keys(scores).length
  })
  handle('ai:testKey', () => aiService.testKey())

  // Rules
  handle('rules:list', () => feeds.listRules())
  handle('rules:create', (rule) => feeds.createRule(rule as Parameters<typeof feeds.createRule>[0]))
  handle('rules:update', (id, patch) =>
    feeds.updateRule(id as number, patch as Parameters<typeof feeds.updateRule>[1])
  )
  handle('rules:remove', (id) => feeds.removeRule(id as number))
  handle('rules:runAll', () => feeds.runAllRules())

  // Monitors
  handle('monitors:list', () => feeds.listMonitors())
  handle('monitors:create', (m) =>
    feeds.createMonitor(m as Parameters<typeof feeds.createMonitor>[0])
  )
  handle('monitors:update', (id, patch) =>
    feeds.updateMonitor(id as number, patch as Parameters<typeof feeds.updateMonitor>[1])
  )
  handle('monitors:remove', (id) => feeds.removeMonitor(id as number))
  handle('monitors:run', (id) => feeds.runMonitor(id as number))

  // AI Tasks
  handle('aiTasks:list', () => feeds.listAITasks())
  handle('aiTasks:create', (t) => feeds.createAITask(t as Parameters<typeof feeds.createAITask>[0]))
  handle('aiTasks:update', (id, patch) =>
    feeds.updateAITask(id as number, patch as Parameters<typeof feeds.updateAITask>[1])
  )
  handle('aiTasks:remove', (id) => feeds.removeAITask(id as number))
  handle('aiTasks:run', (id) => feeds.runAITask(id as number))

  // Briefings
  handle('briefings:list', () => feeds.listBriefings())
  handle('briefings:get', (id) => feeds.getBriefing(id as number))
  handle('briefings:remove', (id) => feeds.removeBriefing(id as number))

  // Highlights
  handle('highlights:list', (articleId) => feeds.listHighlights(articleId as number))
  handle('highlights:create', (articleId, text, note) =>
    feeds.createHighlight(articleId as number, text as string, (note ?? null) as string | null)
  )
  handle('highlights:remove', (id) => feeds.removeHighlight(id as number))

  // Stats
  handle('stats', () => feeds.getStats())

  // ── Innovation Features ──
  handle('readingStats:record', (articleId, duration) =>
    innovation.recordReading(articleId as number, duration as number)
  )
  handle('readingStats:get', () => innovation.getReadingStats())

  handle('dailyPicks:generate', () => innovation.generateDailyPicks((p) => aiService.rawChat(p)))
  handle('dailyPicks:get', (date) => innovation.getDailyPicks(date as string | undefined))
  handle('dailyPicks:dismiss', (articleId) => innovation.dismissPick(articleId as number))

  handle('insights:generate', (articleId) =>
    innovation.generateInsight(articleId as number, (p) => aiService.rawChat(p))
  )
  handle('insights:get', (articleId) => innovation.getInsight(articleId as number))

  handle('topics:list', () => innovation.listTopics())
  handle('topics:create', (name, description) =>
    innovation.createTopic(name as string, description as string | undefined)
  )
  handle('topics:remove', (id) => innovation.removeTopic(id as number))
  handle('topics:getArticles', (id) => innovation.getTopicArticles(id as number))
  handle('topics:generateSummary', (id) =>
    innovation.generateTopicSummary(id as number, (p) => aiService.rawChat(p))
  )

  handle('duplicates:detect', () => innovation.detectDuplicates((p) => aiService.rawChat(p)))
  handle('duplicates:list', () => innovation.listDuplicateGroups())

  handle('diversity:report', () => innovation.generateDiversityReport((p) => aiService.rawChat(p)))

  // ── Premium Features ──
  handle('weeklyReport:generate', (type, template) => {
    consumeQuota('weeklyReport')
    return premium.generateWeeklyReport(type as 'daily' | 'weekly', template as string, (p) =>
      aiService.rawChat(p)
    )
  })
  handle('weeklyReport:list', () => premium.listWeeklyReports())
  handle('weeklyReport:get', (id) => premium.getWeeklyReport(id as number))
  handle('weeklyReport:remove', (id) => premium.removeWeeklyReport(id as number))
  handle('weeklyReport:share', async (id) => {
    const report = premium.getWeeklyReport(id as number)
    if (!report) throw new Error('报告不存在')
    const token = premium.shareWeeklyReport(id as number)
    const serverUrl = settings.getSettings().shareServerUrl?.trim()
    if (serverUrl) {
      try {
        return await shareReportOnline(serverUrl, report.title, report.content)
      } catch {
        // Server unreachable — fall back to a local self-contained share page.
      }
    }
    return createShareableReport(report.title, report.content, token)
  })
  handle('weeklyReport:export', (id, format) => {
    const report = premium.getWeeklyReport(id as number)
    if (!report) throw new Error('报告不存在')
    return exportReport(report.title, report.content, format as ExportFormat)
  })

  handle('smartNotes:create', (highlightId, articleId) => {
    consumeQuota('smartNote')
    return premium.createSmartNote(highlightId as number, articleId as number, (p) =>
      aiService.rawChat(p)
    )
  })
  handle('smartNotes:list', (articleId) => premium.listSmartNotes(articleId as number | undefined))
  handle('smartNotes:listAll', () => premium.listAllSmartNotes())
  handle('smartNotes:remove', (id) => premium.removeSmartNote(id as number))
  handle('smartNotes:findConnections', (noteId) =>
    premium.findNoteConnections(noteId as number, (p) => aiService.rawChat(p))
  )

  handle('radar:create', (name, keywords) => {
    consumeQuota('radar')
    return premium.createRadar(name as string, keywords as string[])
  })
  handle('radar:list', () => premium.listRadars())
  handle('radar:remove', (id) => premium.removeRadar(id as number))
  handle('radar:scan', (id) => premium.scanRadar(id as number, (p) => aiService.rawChat(p)))
  handle('radar:dashboard', (id) => premium.getRadarDashboard(id as number))

  handle('knowledgeGraph:generate', () => {
    consumeQuota('knowledgeGraph')
    return premium.generateKnowledgeGraph((p) => aiService.rawChat(p))
  })

  handle('trendPrediction:predict', () => {
    consumeQuota('trendPrediction')
    return premium.predictTrends((p) => aiService.rawChat(p))
  })

  handle('readingROI:report', () => {
    consumeQuota('roiReport')
    return premium.generateROIReport((p) => aiService.rawChat(p))
  })

  handle('teamSpace:create', (name) => {
    consumeQuota('teamSpace')
    return premium.createTeamSpace(name as string)
  })
  handle('teamSpace:list', () => premium.listTeamSpaces())
  handle('teamSpace:remove', (id) => premium.removeTeamSpace(id as number))
  handle('teamSpace:addAnnotation', (spaceId, articleId, text, note) =>
    premium.addTeamAnnotation(
      spaceId as number,
      articleId as number,
      text as string,
      (note ?? null) as string | null
    )
  )
  handle('teamSpace:getAnnotations', (spaceId) => premium.getTeamAnnotations(spaceId as number))

  // ── Pro / Quota ──
  handle('pro:status', () => getProStatus())
  handle('pro:activate', (licenseKey) => activatePro(licenseKey as string))
  handle('pro:deactivate', () => deactivatePro())

  // Util
  handle('openExternal', (url) => shell.openExternal(url as string))
}
