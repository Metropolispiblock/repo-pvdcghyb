/**
 * Browser-mode mock for window.api
 * Provides simulated IPC responses so the app can be tested without Electron.
 * Only loaded when window.api is undefined (i.e. not running in Electron).
 */

const SOURCE_TEMPLATES = [
  {
    type: 'feed',
    label: 'Feed 订阅源',
    description: 'RSS / Atom / JSON Feed，以及各类基于 Feed 的站点（在下方“来源”中选择）',
    urlField: true,
    fields: [],
    providers: [
      {
        id: 'generic',
        label: 'RSS / Atom / JSON Feed',
        description: '标准 RSS 2.0 / Atom / RDF / JSON Feed 1.1，可贴站点首页自动发现',
        urlField: true,
        fields: []
      },
      {
        id: 'podcast',
        label: '播客 Podcast',
        description: '播客 RSS，支持音频播放、节目笔记、时长显示',
        urlField: true,
        fields: [
          { key: 'showNotes', label: '显示节目笔记', placeholder: 'true' },
          { key: 'maxEpisodes', label: '最大集数', placeholder: '30' }
        ]
      },
      {
        id: 'reddit',
        label: 'Reddit',
        description: '订阅某个 subreddit',
        fields: [
          { key: 'subreddit', label: 'Subreddit', placeholder: 'programming', required: true }
        ]
      },
      {
        id: 'github',
        label: 'GitHub',
        description: '仓库 releases / commits / tags',
        fields: [
          {
            key: 'repo',
            label: '仓库 (owner/name)',
            placeholder: 'microsoft/vscode',
            required: true
          },
          { key: 'kind', label: '类型 (releases/commits/tags)', placeholder: 'releases' }
        ]
      },
      {
        id: 'youtube',
        label: 'YouTube',
        description: '订阅频道更新',
        fields: [{ key: 'channelId', label: '频道 ID', placeholder: 'UC...', required: true }]
      },
      {
        id: 'mastodon',
        label: 'Mastodon',
        description: '账号或标签 RSS（填写完整 RSS 地址）',
        urlField: true,
        fields: []
      },
      {
        id: 'rsshub',
        label: 'RSSHub',
        description: '通过 RSSHub 路由接入数百类站点（知乎、B站、微博等）',
        fields: [{ key: 'route', label: '路由', placeholder: '/zhihu/hot', required: true }]
      },
      {
        id: 'newssearch',
        label: '新闻搜索',
        description: '按关键词的 Google News 搜索源',
        fields: [
          { key: 'query', label: '关键词', placeholder: '人工智能', required: true },
          { key: 'lang', label: '语言', placeholder: 'zh-CN' },
          { key: 'region', label: '地区', placeholder: 'CN' }
        ]
      },
      {
        id: 'twitter',
        label: 'Twitter / X',
        description: '通过 Nitter/RSSHub 订阅 Twitter 账号动态',
        fields: [
          { key: 'username', label: '用户名', placeholder: 'elonmusk（不含@）', required: true },
          { key: 'mode', label: '获取方式 (nitter/rsshub/custom)', placeholder: 'nitter' }
        ]
      },
      {
        id: 'telegram',
        label: 'Telegram 频道',
        description: '订阅 Telegram 公开频道消息',
        fields: [
          { key: 'channel', label: '频道用户名', placeholder: 'durov（不含@）', required: true },
          { key: 'mode', label: '获取方式 (web/rsshub)', placeholder: 'web' }
        ]
      },
      {
        id: 'wechat',
        label: '微信公众号',
        description: '订阅微信公众号文章（支持 feeddd/搜狗/自定义服务）',
        fields: [
          { key: 'accountId', label: '公众号 ID', placeholder: '公众号唯一标识', required: true },
          { key: 'accountName', label: '公众号名称', placeholder: '人民日报' },
          { key: 'mode', label: '获取方式 (feeddd/sogou/custom)', placeholder: 'feeddd' }
        ]
      }
    ]
  },
  {
    type: 'api',
    label: 'JSON API',
    description: '任意 REST JSON 接口，或预设的 JSON API 源',
    urlField: true,
    fields: [],
    providers: [
      {
        id: 'generic',
        label: '通用 JSON API',
        description: '任意 REST JSON 接口 + 字段映射',
        urlField: true,
        fields: [{ key: 'itemsPath', label: '列表路径', placeholder: 'data.items' }]
      },
      {
        id: 'hackernews',
        label: 'Hacker News',
        description: 'HN 首页或关键词检索（Algolia API）',
        fields: [
          { key: 'mode', label: '模式 (front_page / search)', placeholder: 'front_page' },
          { key: 'query', label: '关键词 (search 模式)', placeholder: 'AI' },
          { key: 'minPoints', label: '最低分数', placeholder: '0' }
        ]
      }
    ]
  },
  {
    type: 'web',
    label: '网页抓取',
    description: '无 feed 站点的 CSS 选择器抓取',
    urlField: true,
    fields: [
      { key: 'itemSelector', label: '列表项选择器', placeholder: 'article', required: true },
      { key: 'titleSelector', label: '标题选择器', placeholder: 'h2 a' },
      { key: 'linkSelector', label: '链接选择器', placeholder: 'a' },
      { key: 'contentSelector', label: '正文选择器', placeholder: '.summary' }
    ]
  },
  {
    type: 'pagewatch',
    label: '网页变更监控',
    description: '定期检测网页内容变化，发现更新时推送通知',
    urlField: true,
    fields: [
      { key: 'selector', label: 'CSS 选择器（监控区域）', placeholder: '.news-list, #content' },
      { key: 'diffMode', label: '对比模式 (full/text)', placeholder: 'text' },
      { key: 'threshold', label: '变化阈值 %', placeholder: '5' }
    ]
  },
  {
    type: 'email',
    label: 'Newsletter 邮件',
    description: '通过 IMAP 订阅 Newsletter 邮件内容',
    fields: [
      { key: 'host', label: 'IMAP 服务器', placeholder: 'imap.gmail.com', required: true },
      { key: 'port', label: '端口', placeholder: '993' },
      { key: 'user', label: '邮箱账号', placeholder: 'you@gmail.com', required: true },
      { key: 'password', label: '密码/应用密码', placeholder: '应用专用密码', required: true },
      { key: 'folder', label: '文件夹', placeholder: 'INBOX' },
      { key: 'filter', label: '搜索条件', placeholder: 'FROM newsletter@example.com' },
      { key: 'ssl', label: 'SSL (true/false)', placeholder: 'true' },
      { key: 'maxMessages', label: '最大拉取数', placeholder: '20' }
    ]
  }
]
// Demo data
interface MockArticle {
  id: number
  feed_id: number
  title: string
  content?: string
  snippet?: string
  published_at: number
  read: number
  starred: number
  saved: number
  archived: number
  cluster_id: number | null
  importance?: number
  tags?: string[]
}
let feedIdCounter = 1
const demoFeeds: unknown[] = []
let articleIdCounter = 1
const demoArticles: unknown[] = []

// Minimal event bus so the preview mirrors the desktop app's push events
// (e.g. list auto-refreshes after a feed is added).
const eventListeners: ((evt: { type: string }) => void)[] = []
function emitEvent(type: string): void {
  for (const cb of eventListeners) cb({ type })
}
const demoMonitors: unknown[] = []
const demoAiTasks: unknown[] = []
const demoBriefings: unknown[] = []
const demoRules: unknown[] = []
const demoTopics: unknown[] = []
const demoRadars: unknown[] = []
const demoTeamSpaces: unknown[] = []
const demoWeeklyReports: unknown[] = []

// ── Knowledge graph demo enrichment ──
// Attach related articles + a weekly trend sparkline to each node, and register
// the generated articles so clicking one opens it in the reader.
let graphArticleId = 900000
const GRAPH_TITLE_TEMPLATES = [
  (l: string) => `${l}最新进展引发行业关注`,
  (l: string) => `深度解析：${l}的机会与挑战`,
  (l: string) => `${l}赛道再现重磅动态`,
  (l: string) => `一文读懂${l}的发展趋势`,
  (l: string) => `${l}相关公司密集发布新品`,
  (l: string) => `${l}：本周值得关注的信号`,
  (l: string) => `${l}背后的技术逻辑拆解`,
  (l: string) => `${l}如何重塑产业格局`
]
const GRAPH_TREND_SHAPES = [
  [0, 1, 1, 2, 3, 4], // rising
  [4, 3, 2, 2, 1, 0], // falling
  [1, 2, 1, 2, 1, 2] // stable
]

function hashStr(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
}

function enrichGraphNodes(
  nodes: { id: string; label: string; type: string; weight: number }[]
): void {
  const weekMs = 7 * 24 * 60 * 60 * 1000
  const now = Date.now()
  for (const node of nodes) {
    const shape = GRAPH_TREND_SHAPES[hashStr(node.id) % GRAPH_TREND_SHAPES.length]
    const scale = Math.max(1, Math.round(node.weight / 4))
    const trend = shape.map((v) => v * scale)
    const articles: { id: number; title: string; publishedAt: number }[] = []
    // newest bucket first so the list reads recent → older
    for (let b = trend.length - 1; b >= 0 && articles.length < 8; b--) {
      const weeksAgo = trend.length - 1 - b
      for (let j = 0; j < trend[b] && articles.length < 8; j++) {
        const id = graphArticleId++
        const tpl =
          GRAPH_TITLE_TEMPLATES[(hashStr(node.id) + articles.length) % GRAPH_TITLE_TEMPLATES.length]
        const title = tpl(node.label)
        const publishedAt = now - weeksAgo * weekMs - (j + 1) * 86400000
        articles.push({ id, title, publishedAt })
        demoArticles.push({
          id,
          feed_id: 0,
          guid: `kg-${id}`,
          url: `https://example.com/kg/${id}`,
          title,
          author: '演示作者',
          content: `<p>这是与「<b>${node.label}</b>」相关的示例文章，用于演示知识图谱「点击节点 → 关联文章」的跳转。</p><p>在真实环境中，这里会展示你已读过、且提及该实体/主题的原文内容。</p>`,
          snippet: `与「${node.label}」相关的示例文章…`,
          published_at: publishedAt,
          fetched_at: publishedAt,
          image: null,
          lang: 'zh',
          read: 1,
          starred: 0,
          saved: 0,
          archived: 0,
          cluster_id: null,
          importance: 50 + (node.weight || 1) * 3,
          feed_title: node.type === 'source' ? node.label : '演示来源',
          tags: []
        })
      }
    }
    ;(node as { articles?: unknown }).articles = articles
    ;(node as { trend?: unknown }).trend = trend
  }
}

const defaultSettings = {
  deepseekApiKey: '',
  deepseekBaseUrl: 'https://api.deepseek.com',
  aiModel: 'deepseek-chat',
  summaryLanguage: 'zh',
  summaryStyle: 'concise',
  autoSummarize: false,
  translateTargetLang: 'en',
  embeddingsEnabled: false,
  globalFetchInterval: 30,
  fetchConcurrency: 3,
  requestTimeout: 30,
  userAgent: 'ConsultHub/0.1.0',
  proxyUrl: '',
  rsshubInstance: 'https://rsshub.app',
  retentionDays: 0,
  shareServerUrl: '',
  theme: 'light',
  fontSize: 16,
  lineWidth: 720,
  density: 'comfortable',
  defaultView: 'list',
  markReadOnScroll: false,
  markReadOnOpen: true,
  autoAdvance: false,
  showRead: true,
  uiLanguage: 'zh',
  notifications: true,
  launchOnStartup: false,
  minimizeToTray: false,
  proActivated: false,
  proLicenseKey: '',
  proActivatedAt: null as number | null
}

function delay(ms = 100): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

// ── Pro / quota mock (mirrors src/main/pro.ts) ──
type MockFeature =
  | 'weeklyReport'
  | 'smartNote'
  | 'knowledgeGraph'
  | 'trendPrediction'
  | 'roiReport'
  | 'radar'
  | 'teamSpace'

const MOCK_QUOTAS: {
  feature: MockFeature
  label: string
  limit: number
  period: 'day' | 'month' | 'total'
}[] = [
  { feature: 'weeklyReport', label: 'AI 智能报告', limit: 3, period: 'month' },
  { feature: 'smartNote', label: 'AI 笔记', limit: 5, period: 'day' },
  { feature: 'knowledgeGraph', label: '知识图谱', limit: 2, period: 'month' },
  { feature: 'trendPrediction', label: '趋势预测', limit: 1, period: 'day' },
  { feature: 'roiReport', label: '阅读 ROI', limit: 3, period: 'month' },
  { feature: 'radar', label: '竞品雷达', limit: 1, period: 'total' },
  { feature: 'teamSpace', label: '团队协作空间', limit: 1, period: 'total' }
]

const mockUsage: Record<string, number> = {}

function mockTotalCount(feature: MockFeature): number {
  if (feature === 'radar') return demoRadars.length
  if (feature === 'teamSpace') return demoTeamSpaces.length
  return 0
}

function mockUsed(feature: MockFeature, period: 'day' | 'month' | 'total'): number {
  if (period === 'total') return mockTotalCount(feature)
  return mockUsage[feature] ?? 0
}

function mockConsume(feature: MockFeature): void {
  if (defaultSettings.proActivated) return
  const def = MOCK_QUOTAS.find((q) => q.feature === feature)
  if (!def) return
  if (mockUsed(feature, def.period) >= def.limit) {
    throw new Error(`QUOTA_EXCEEDED:${feature}`)
  }
  if (def.period !== 'total') mockUsage[feature] = (mockUsage[feature] ?? 0) + 1
}

function mockProStatus(): unknown {
  return {
    activated: defaultSettings.proActivated,
    activatedAt: defaultSettings.proActivatedAt,
    usage: MOCK_QUOTAS.map((q) => ({
      feature: q.feature,
      label: q.label,
      used: mockUsed(q.feature, q.period),
      limit: q.limit,
      period: q.period
    }))
  }
}

function downloadBlob(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function mockReportHtml(title: string, md: string): string {
  const esc = (s: string): string =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const body = esc(md)
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/^[-*] (.+)$/gm, '<li>$1</li>')
    .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
    .replace(/\n{2,}/g, '<br/><br/>')
    .replace(/\n/g, '<br/>')
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"/><title>${esc(title)}</title>
<style>body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#1f2328;line-height:1.75;max-width:820px;margin:0 auto;padding:48px 40px}h1{font-size:26px}h2{font-size:20px;border-bottom:1px solid #e5e7eb;padding-bottom:6px;margin-top:28px}h3{font-size:16px}li{margin:4px 0}.m{color:#6b7280;font-size:13px;margin-bottom:24px}</style>
</head><body><h1>${esc(title)}</h1><div class="m">由 知枢 ConsultHub 生成</div>${body}</body></html>`
}

const mockApi = {
  settings: {
    get: async () => ({ ...defaultSettings }),
    set: async (patch: unknown) => {
      Object.assign(defaultSettings, patch as object)
      return { ...defaultSettings }
    }
  },
  folders: {
    list: async () => [],
    create: async (name: string) => ({ id: Date.now(), name, position: 0, created_at: Date.now() }),
    rename: async () => {},
    remove: async () => {}
  },
  feeds: {
    list: async () => demoFeeds,
    add: async (input: { title?: string; url: string; type: string }) => {
      await delay(300)
      const feed = {
        id: feedIdCounter++,
        title: input.title || input.url,
        url: input.url,
        type: input.type || 'rss',
        config: {},
        folder_id: null,
        site_url: null,
        icon: null,
        fetch_interval: 0,
        last_fetch_at: null,
        last_status: 'never',
        error: null,
        muted: 0,
        auto_summarize: 0,
        created_at: Date.now(),
        unread_count: 0
      }
      demoFeeds.push(feed)
      // Generate demo articles for the new feed
      for (let i = 0; i < 5; i++) {
        demoArticles.push({
          id: articleIdCounter++,
          feed_id: feed.id,
          guid: `article-${Date.now()}-${i}`,
          url: `https://example.com/article-${i}`,
          title: `[示例] ${feed.title} 文章 ${i + 1}`,
          author: '演示作者',
          content: `<p>这是来自 <b>${feed.title}</b> 的示例文章内容。</p><p>ConsultHub 支持 17 种不同的资讯来源渠道，包括 RSS、微信公众号、Telegram、Twitter/X、播客、邮件订阅等。</p>`,
          snippet: `这是来自 ${feed.title} 的示例文章内容...`,
          published_at: Date.now() - i * 3600000,
          fetched_at: Date.now(),
          image: null,
          lang: 'zh',
          read: 0,
          starred: 0,
          saved: 0,
          archived: 0,
          cluster_id: null,
          importance: Math.random() * 100,
          feed_title: feed.title,
          tags: []
        })
      }
      emitEvent('articles-updated')
      return feed
    },
    update: async () => {},
    remove: async (id: number) => {
      const idx = demoFeeds.findIndex((f: unknown) => (f as { id: number }).id === id)
      if (idx >= 0) demoFeeds.splice(idx, 1)
    },
    discover: async () => [],
    refresh: async () => ({ feedId: 1, added: 0, status: 'ok' }),
    refreshAll: async () => [],
    importOpml: async () => ({ imported: 0, errors: [] }),
    exportOpml: async () => '<opml version="1.0"></opml>',
    templates: async () => SOURCE_TEMPLATES
  },
  articles: {
    // Mirror the real SQLite-backed query (src/main/feeds.ts) so the browser
    // preview filters/sorts/searches just like the desktop app.
    query: async (q?: {
      view?: 'all' | 'unread' | 'starred' | 'saved' | 'today'
      feedId?: number | null
      folderId?: number | null
      tag?: string | null
      clusterId?: number | null
      search?: string
      showRead?: boolean
      sort?: 'newest' | 'oldest' | 'importance'
      limit?: number
      offset?: number
    }) => {
      let rows = demoArticles as MockArticle[]
      if (q) {
        if (q.feedId) rows = rows.filter((a) => a.feed_id === q.feedId)
        if (q.folderId) {
          const ids = demoFeeds
            .filter((f) => (f as { folder_id?: number | null }).folder_id === q.folderId)
            .map((f) => (f as { id: number }).id)
          rows = rows.filter((a) => ids.includes(a.feed_id))
        }
        if (q.view === 'unread') rows = rows.filter((a) => !a.read)
        else if (q.view === 'starred') rows = rows.filter((a) => !!a.starred)
        else if (q.view === 'saved') rows = rows.filter((a) => !!a.saved)
        else if (q.view === 'today') {
          const start = new Date()
          start.setHours(0, 0, 0, 0)
          rows = rows.filter((a) => a.published_at >= start.getTime())
        }
        if (q.tag)
          rows = rows.filter((a) => Array.isArray(a.tags) && a.tags.includes(q.tag as string))
        if (q.clusterId) rows = rows.filter((a) => a.cluster_id === q.clusterId)
        if (q.showRead === false) rows = rows.filter((a) => !a.read)
        if (q.search) {
          const kw = q.search.toLowerCase()
          rows = rows.filter(
            (a) =>
              (a.title || '').toLowerCase().includes(kw) ||
              (a.snippet || '').toLowerCase().includes(kw) ||
              (a.content || '').toLowerCase().includes(kw)
          )
        }
        rows = [...rows]
        if (q.sort === 'oldest') rows.sort((a, b) => a.published_at - b.published_at)
        else if (q.sort === 'importance')
          rows.sort((a, b) => (b.importance ?? 0) - (a.importance ?? 0))
        else rows.sort((a, b) => b.published_at - a.published_at)
        const offset = q.offset ?? 0
        rows = rows.slice(offset, offset + (q.limit ?? 200))
      }
      return rows
    },
    get: async (id: number) =>
      demoArticles.find((a: unknown) => (a as { id: number }).id === id) || null,
    markRead: async (ids: number[], read: boolean) => {
      for (const a of demoArticles as MockArticle[]) {
        if (ids.includes(a.id)) a.read = read ? 1 : 0
      }
    },
    markAllRead: async (feedId?: number | null) => {
      for (const a of demoArticles as MockArticle[]) {
        if (!feedId || a.feed_id === feedId) a.read = 1
      }
    },
    star: async (id: number, starred: boolean) => {
      const a = (demoArticles as MockArticle[]).find((x) => x.id === id)
      if (a) a.starred = starred ? 1 : 0
    },
    save: async (id: number, saved: boolean) => {
      const a = (demoArticles as MockArticle[]).find((x) => x.id === id)
      if (a) a.saved = saved ? 1 : 0
    },
    archive: async (id: number, archived: boolean) => {
      const a = (demoArticles as MockArticle[]).find((x) => x.id === id)
      if (a) a.archived = archived ? 1 : 0
    },
    fetchFullText: async () => null,
    setTags: async (id: number, tags: string[]) => {
      const a = (demoArticles as MockArticle[]).find((x) => x.id === id)
      if (a) a.tags = tags
    }
  },
  tags: {
    list: async () => []
  },
  ai: {
    summarize: async () => ({
      tldr: 'AI 摘要功能需要配置 DeepSeek API Key',
      bullets: [],
      entities: [],
      tags: []
    }),
    translate: async () => '翻译功能需要配置 DeepSeek API Key',
    digest: async () => ({ title: '即时简报', content: '需要配置 AI API Key 才能生成简报' }),
    cluster: async () => [],
    timeline: async () => ({ title: '时间线', content: '需要 AI API 支持' }),
    chat: async () => '你好！我是 ConsultHub AI 助手。请先在设置中配置 DeepSeek API Key。',
    rankImportance: async () => {},
    reindexEmbeddings: async () => {},
    testKey: async () => ({ success: false, message: '请先配置 API Key' })
  },
  rules: {
    list: async () => demoRules,
    create: async (rule: unknown) => {
      const r = { id: Date.now(), ...(rule as object), enabled: 1, position: 0 }
      demoRules.push(r)
      return r
    },
    update: async () => {},
    remove: async (id: number) => {
      const idx = demoRules.findIndex((r: unknown) => (r as { id: number }).id === id)
      if (idx >= 0) demoRules.splice(idx, 1)
    },
    runAll: async () => {}
  },
  monitors: {
    list: async () => demoMonitors,
    create: async (m: unknown) => {
      const monitor = {
        id: Date.now(),
        ...(m as object),
        last_run_at: null,
        last_status: null,
        enabled: 1,
        created_at: Date.now()
      }
      demoMonitors.push(monitor)
      return monitor
    },
    update: async () => {},
    remove: async (id: number) => {
      const idx = demoMonitors.findIndex((m: unknown) => (m as { id: number }).id === id)
      if (idx >= 0) demoMonitors.splice(idx, 1)
    },
    run: async () => ({ matched: 0 })
  },
  aiTasks: {
    list: async () => demoAiTasks,
    create: async (t: unknown) => {
      const task = {
        id: Date.now(),
        ...(t as object),
        last_run_at: null,
        enabled: 1,
        created_at: Date.now()
      }
      demoAiTasks.push(task)
      return task
    },
    update: async () => {},
    remove: async (id: number) => {
      const idx = demoAiTasks.findIndex((t: unknown) => (t as { id: number }).id === id)
      if (idx >= 0) demoAiTasks.splice(idx, 1)
    },
    run: async () => ({ title: 'AI 任务', content: '需要 AI API' })
  },
  briefings: {
    list: async () => demoBriefings,
    get: async (id: number) =>
      demoBriefings.find((b: unknown) => (b as { id: number }).id === id) || null,
    remove: async () => {}
  },
  highlights: {
    list: async () => [],
    create: async (_articleId: number, text: string, note: string | null) => ({
      id: Date.now(),
      article_id: _articleId,
      text,
      note,
      created_at: Date.now()
    }),
    remove: async () => {}
  },
  readingStats: {
    record: async () => {},
    get: async () => ({
      today: 12,
      week: 67,
      month: 234,
      topicDistribution: [
        { topic: 'AI/人工智能', count: 45 },
        { topic: '科技新闻', count: 38 },
        { topic: '产品设计', count: 22 },
        { topic: '投资理财', count: 15 },
        { topic: '行业分析', count: 12 }
      ],
      sourceDistribution: [
        { source: '36氪', count: 28 },
        { source: 'Hacker News', count: 22 },
        { source: '少数派', count: 18 },
        { source: '知乎', count: 14 }
      ],
      hourDistribution: [
        0, 0, 0, 0, 0, 1, 3, 8, 12, 10, 8, 6, 5, 7, 9, 11, 10, 8, 6, 4, 3, 2, 1, 0
      ],
      streak: 7
    })
  },
  dailyPicks: {
    generate: async () => [],
    get: async () => [],
    dismiss: async () => {}
  },
  insights: {
    generate: async () => ({
      viewpoints: ['这是一篇关于技术发展的深度分析'],
      stance: 'neutral',
      bias_indicators: [],
      related_article_ids: [],
      knowledge_connections: []
    }),
    get: async () => null
  },
  topics: {
    list: async () => demoTopics,
    create: async (name: string, description?: string) => {
      const topic = {
        id: Date.now(),
        name,
        description,
        keywords: '[]',
        auto_match: 1,
        created_at: Date.now()
      }
      demoTopics.push(topic)
      return topic
    },
    remove: async (id: number) => {
      const idx = demoTopics.findIndex((t: unknown) => (t as { id: number }).id === id)
      if (idx >= 0) demoTopics.splice(idx, 1)
    },
    getArticles: async () => [],
    generateSummary: async () => '主题摘要需要 AI API 支持'
  },
  duplicates: {
    detect: async () => [],
    list: async () => []
  },
  diversity: {
    report: async () => ({
      score: 72,
      topicConcentration: [
        { topic: 'AI/人工智能', percentage: 45 },
        { topic: '科技新闻', percentage: 25 },
        { topic: '产品设计', percentage: 15 },
        { topic: '投资理财', percentage: 10 },
        { topic: '行业分析', percentage: 5 }
      ],
      sourceConcentration: [
        { source: '36氪', percentage: 35 },
        { source: 'Hacker News', percentage: 28 },
        { source: '少数派', percentage: 22 },
        { source: '知乎', percentage: 15 }
      ],
      missingPerspectives: [
        '社会科学与人文领域的深度分析',
        '国际政治与地缘经济视角',
        '传统行业数字化转型案例'
      ],
      suggestions: ['尝试订阅一些社科类内容', '关注国际视角的英文媒体', '添加传统行业的专业媒体源']
    })
  },
  weeklyReport: {
    generate: async (type: string, template: string) => {
      mockConsume('weeklyReport')
      await delay(500)
      const report = {
        id: Date.now(),
        title: `${type === 'daily' ? '日报' : '周报'} - ${template}`,
        content: `# ${type === 'daily' ? '今日' : '本周'}资讯摘要\n\n## 核心要点\n\n1. AI 技术持续突破，多模态模型成为新趋势\n2. 科技公司季度财报表现超预期\n3. 新能源行业迎来政策利好\n\n## 详细分析\n\n### AI 领域\n- GPT-5 即将发布的传闻持续升温\n- 开源大模型生态日益繁荣\n\n### 产品创新\n- 新一代智能硬件产品涌现\n- SaaS 工具持续整合 AI 能力`,
        period: new Date().toISOString().slice(0, 10),
        type,
        template,
        share_token: null,
        created_at: Date.now()
      }
      demoWeeklyReports.push(report)
      return report
    },
    list: async () => demoWeeklyReports,
    get: async (id: number) =>
      demoWeeklyReports.find((r: unknown) => (r as { id: number }).id === id) || null,
    remove: async (id: number) => {
      const idx = demoWeeklyReports.findIndex((r: unknown) => (r as { id: number }).id === id)
      if (idx >= 0) demoWeeklyReports.splice(idx, 1)
    },
    share: async (id: number) => {
      const report = demoWeeklyReports.find((r: unknown) => (r as { id: number }).id === id) as
        | { title: string; content: string }
        | undefined
      if (!report) throw new Error('报告不存在')
      // If a share server is configured, upload the report and open the real
      // online link (mirrors the desktop flow).
      const serverUrl = defaultSettings.shareServerUrl?.trim()
      if (serverUrl) {
        try {
          const res = await fetch(`${serverUrl.replace(/\/+$/, '')}/api/share`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: report.title, markdown: report.content })
          })
          if (res.ok) {
            const data = (await res.json()) as { url?: string }
            if (data.url) {
              window.open(data.url, '_blank')
              return data.url
            }
          }
        } catch {
          // Server unreachable — fall back to a local blob page below.
        }
      }
      // Browser preview fallback: build a self-contained shareable page and open
      // it via a blob URL — a genuinely openable page, mirroring desktop output.
      const html = mockReportHtml(report.title, report.content)
      const blob = new Blob([html], { type: 'text/html' })
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank')
      return url
    },
    export: async (id: number, format: string) => {
      const report = demoWeeklyReports.find((r: unknown) => (r as { id: number }).id === id) as
        | { title: string; content: string }
        | undefined
      if (!report) throw new Error('报告不存在')
      const safe = (report.title || 'report').replace(/[\\/:*?"<>|]/g, '_')
      if (format === 'md') {
        downloadBlob(report.content, `${safe}.md`, 'text/markdown')
      } else if (format === 'html') {
        downloadBlob(mockReportHtml(report.title, report.content), `${safe}.html`, 'text/html')
      } else {
        // Browser preview cannot produce a real PDF; open the styled report and
        // trigger the print dialog (which offers "Save as PDF").
        const w = window.open('', '_blank')
        if (w) {
          w.document.write(mockReportHtml(report.title, report.content))
          w.document.close()
          setTimeout(() => w.print(), 400)
        }
      }
      return `（浏览器预览）已导出 ${safe}.${format}`
    }
  },
  smartNotes: {
    create: async () => {
      mockConsume('smartNote')
      return {
        id: Date.now(),
        highlight_id: 1,
        article_id: 1,
        ai_context: 'AI 上下文分析',
        ai_insight: 'AI 洞察补充',
        connections: '[]',
        created_at: Date.now()
      }
    },
    list: async () => [],
    listAll: async () => [],
    remove: async () => {},
    findConnections: async () => []
  },
  radar: {
    create: async (name: string, keywords: string[]) => {
      mockConsume('radar')
      const radar = {
        id: Date.now(),
        name,
        keywords: JSON.stringify(keywords),
        sources: '[]',
        enabled: 1,
        created_at: Date.now()
      }
      demoRadars.push(radar)
      return radar
    },
    list: async () => demoRadars,
    remove: async (id: number) => {
      const idx = demoRadars.findIndex((r: unknown) => (r as { id: number }).id === id)
      if (idx >= 0) demoRadars.splice(idx, 1)
    },
    scan: async () => ({ events: [], summary: '扫描完成，未发现新动态' }),
    dashboard: async () => ({ events: [], trends: [] })
  },
  knowledgeGraph: {
    generate: async () => {
      mockConsume('knowledgeGraph')
      await delay(500)
      const nodes = [
        { id: 'ai', label: '人工智能', type: 'topic', weight: 9 },
        { id: 'llm', label: '大语言模型', type: 'topic', weight: 7 },
        { id: 'gpt', label: 'GPT', type: 'entity', weight: 5 },
        { id: 'deepseek', label: 'DeepSeek', type: 'entity', weight: 4 },
        { id: 'multimodal', label: '多模态', type: 'concept', weight: 3 },
        { id: 'openai', label: 'OpenAI', type: 'entity', weight: 6 },
        { id: 'agent', label: 'AI Agent', type: 'concept', weight: 5 },
        { id: 'nvidia', label: '英伟达', type: 'entity', weight: 4 },
        { id: 'chip', label: 'AI 芯片', type: 'topic', weight: 3 },
        { id: 'hn', label: 'Hacker News', type: 'source', weight: 5 },
        { id: '36kr', label: '36氪', type: 'source', weight: 4 },
        { id: 'opensource', label: '开源生态', type: 'concept', weight: 3 }
      ]
      enrichGraphNodes(nodes)
      return {
        nodes,
        edges: [
          { source: 'ai', target: 'llm', relation: '包含', weight: 3 },
          { source: 'llm', target: 'gpt', relation: '实例', weight: 2 },
          { source: 'llm', target: 'deepseek', relation: '实例', weight: 2 },
          { source: 'ai', target: 'multimodal', relation: '方向', weight: 2 },
          { source: 'gpt', target: 'openai', relation: '开发者', weight: 2 },
          { source: 'ai', target: 'agent', relation: '方向', weight: 2 },
          { source: 'agent', target: 'llm', relation: '依赖', weight: 1 },
          { source: 'nvidia', target: 'chip', relation: '生产', weight: 2 },
          { source: 'chip', target: 'llm', relation: '支撑', weight: 1 },
          { source: 'hn', target: 'gpt', relation: '报道', weight: 2 },
          { source: 'hn', target: 'opensource', relation: '报道', weight: 2 },
          { source: '36kr', target: 'nvidia', relation: '报道', weight: 1 },
          { source: '36kr', target: 'ai', relation: '报道', weight: 2 },
          { source: 'deepseek', target: 'opensource', relation: '属于', weight: 2 }
        ]
      }
    }
  },
  trendPrediction: {
    predict: async () => {
      mockConsume('trendPrediction')
      await delay(500)
      return [
        {
          topic: 'AI Agent',
          currentHeat: 62,
          predictedHeat: 88,
          direction: 'rising',
          confidence: 0.85,
          signals: ['近 7 天提及频率增长 120%', '多个头部团队发布 Agent 框架'],
          relatedArticleCount: 24
        },
        {
          topic: '大模型降价',
          currentHeat: 55,
          predictedHeat: 79,
          direction: 'rising',
          confidence: 0.78,
          signals: ['多家厂商宣布降价策略', 'API 调用量环比上升'],
          relatedArticleCount: 18
        },
        {
          topic: '具身智能',
          currentHeat: 40,
          predictedHeat: 64,
          direction: 'emerging',
          confidence: 0.68,
          signals: ['新论文和产品发布增多', '资本关注度提升'],
          relatedArticleCount: 11
        },
        {
          topic: 'SaaS',
          currentHeat: 58,
          predictedHeat: 56,
          direction: 'stable',
          confidence: 0.65,
          signals: ['保持稳定关注', '增长趋于平缓'],
          relatedArticleCount: 9
        },
        {
          topic: 'Web3',
          currentHeat: 48,
          predictedHeat: 30,
          direction: 'falling',
          confidence: 0.72,
          signals: ['关注度持续下降', '相关讨论减少'],
          relatedArticleCount: 6
        }
      ]
    }
  },
  readingROI: {
    report: async () => {
      mockConsume('roiReport')
      await delay(500)
      return {
        overallEfficiency: 78,
        totalTimeHours: 24.5,
        highValuePercentage: 62,
        feedROIs: [
          {
            feedId: 1,
            feedTitle: '36氪',
            articlesRead: 86,
            totalTimeMinutes: 312,
            avgImportance: 88,
            valueScore: 92,
            recommendation: 'increase',
            reason: '高阅读率、高信息密度，建议加强关注'
          },
          {
            feedId: 2,
            feedTitle: 'Hacker News',
            articlesRead: 64,
            totalTimeMinutes: 268,
            avgImportance: 82,
            valueScore: 88,
            recommendation: 'keep',
            reason: '技术深度高，保持现有订阅'
          },
          {
            feedId: 3,
            feedTitle: '少数派',
            articlesRead: 41,
            totalTimeMinutes: 190,
            avgImportance: 70,
            valueScore: 75,
            recommendation: 'keep',
            reason: '产品设计灵感丰富'
          },
          {
            feedId: 4,
            feedTitle: '虎嗅',
            articlesRead: 12,
            totalTimeMinutes: 96,
            avgImportance: 40,
            valueScore: 45,
            recommendation: 'reduce',
            reason: '阅读率偏低，可考虑减少'
          },
          {
            feedId: 5,
            feedTitle: '某营销号',
            articlesRead: 3,
            totalTimeMinutes: 58,
            avgImportance: 18,
            valueScore: 20,
            recommendation: 'remove',
            reason: '几乎不阅读，建议退订'
          }
        ],
        suggestions: [
          '「某营销号」近 30 天几乎未阅读，建议退订以减少信息噪音',
          '「虎嗅」阅读率偏低，可降低推送频率',
          '高价值源「36氪」「Hacker News」可设为优先精选来源'
        ]
      }
    }
  },
  teamSpace: {
    create: async (name: string) => {
      mockConsume('teamSpace')
      const space = { id: Date.now(), name, members: '[]', created_at: Date.now() }
      demoTeamSpaces.push(space)
      return space
    },
    list: async () => demoTeamSpaces,
    addAnnotation: async () => ({
      id: Date.now(),
      space_id: 1,
      article_id: 1,
      member_id: 1,
      member_name: '我',
      text: '',
      note: null,
      created_at: Date.now()
    }),
    getAnnotations: async () => [],
    remove: async (id: number) => {
      const idx = demoTeamSpaces.findIndex((s: unknown) => (s as { id: number }).id === id)
      if (idx >= 0) demoTeamSpaces.splice(idx, 1)
    }
  },

  pro: {
    status: async () => mockProStatus(),
    activate: async (licenseKey: string) => {
      if (!/^CHPRO-[A-Z0-9]{3,}$/i.test(licenseKey.trim())) throw new Error('INVALID_LICENSE')
      defaultSettings.proActivated = true
      defaultSettings.proLicenseKey = licenseKey.trim()
      defaultSettings.proActivatedAt = Date.now()
      return mockProStatus()
    },
    deactivate: async () => {
      defaultSettings.proActivated = false
      defaultSettings.proLicenseKey = ''
      defaultSettings.proActivatedAt = null
      return mockProStatus()
    }
  },

  stats: async () => ({
    totalFeeds: demoFeeds.length,
    totalArticles: demoArticles.length,
    unreadCount: demoArticles.filter((a: unknown) => !(a as { read: number }).read).length,
    starredCount: 0
  }),
  openExternal: async (url: string) => {
    window.open(url, '_blank')
  },
  onEvent: (cb: (evt: { type: string }) => void) => {
    eventListeners.push(cb)
    return () => {
      const i = eventListeners.indexOf(cb)
      if (i >= 0) eventListeners.splice(i, 1)
    }
  }
}

// Self-executing: install mock immediately on import (before other modules evaluate)
if (!(window as unknown as { api: unknown }).api) {
  ;(window as unknown as { api: typeof mockApi }).api = mockApi
  console.log('[DevMock] Browser mode — mock API installed (17 source types)')
}

export {}
