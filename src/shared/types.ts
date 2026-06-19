// Shared domain & IPC types used by both main and renderer processes.

// Source types are organized by transport protocol. Site-specific sources
// (Reddit, GitHub, YouTube, podcast, Twitter, Telegram, WeChat, …) are no longer
// top-level types; they are "providers" under the `feed` / `api` protocols and
// selected via `config.provider`.
export type SourceType =
  | 'feed' // RSS / Atom / RDF / JSON Feed (+ feed-based site providers)
  | 'api' // HTTP JSON (generic JSON poller + presets like Hacker News)
  | 'web' // HTML scraping via CSS selectors
  | 'pagewatch' // web page change monitoring
  | 'email' // newsletters via IMAP

// Provider discriminator stored in `config.provider`.
export type FeedProvider =
  | 'generic'
  | 'podcast'
  | 'reddit'
  | 'github'
  | 'youtube'
  | 'mastodon'
  | 'rsshub'
  | 'newssearch'
  | 'twitter'
  | 'telegram'
  | 'wechat'

export type ApiProvider = 'generic' | 'hackernews'

export interface NormalizedSource {
  type: SourceType
  provider?: string
}

// Maps every legacy (pre-merge) source type string to the new protocol type and
// provider, so old DB rows and OPML files keep working.
const LEGACY_SOURCE_MAP: Record<string, NormalizedSource> = {
  rss: { type: 'feed', provider: 'generic' },
  jsonfeed: { type: 'feed', provider: 'generic' },
  podcast: { type: 'feed', provider: 'podcast' },
  reddit: { type: 'feed', provider: 'reddit' },
  github: { type: 'feed', provider: 'github' },
  youtube: { type: 'feed', provider: 'youtube' },
  mastodon: { type: 'feed', provider: 'mastodon' },
  rsshub: { type: 'feed', provider: 'rsshub' },
  newssearch: { type: 'feed', provider: 'newssearch' },
  twitter: { type: 'feed', provider: 'twitter' },
  telegram: { type: 'feed', provider: 'telegram' },
  wechat: { type: 'feed', provider: 'wechat' },
  hackernews: { type: 'api', provider: 'hackernews' },
  jsonpoller: { type: 'api', provider: 'generic' },
  scraper: { type: 'web' },
  pagewatch: { type: 'pagewatch' },
  email: { type: 'email' },
  // already-new pass-through
  feed: { type: 'feed', provider: 'generic' },
  api: { type: 'api', provider: 'generic' },
  web: { type: 'web' }
}

export const LEGACY_SOURCE_TYPES: string[] = [
  'rss',
  'jsonfeed',
  'podcast',
  'reddit',
  'github',
  'youtube',
  'mastodon',
  'rsshub',
  'newssearch',
  'twitter',
  'telegram',
  'wechat',
  'hackernews',
  'jsonpoller',
  'scraper'
]

// Translate any (legacy or new) source-type string into the new protocol type.
export function normalizeSourceType(legacy: string): NormalizedSource {
  return LEGACY_SOURCE_MAP[legacy] ?? { type: 'feed', provider: 'generic' }
}

export interface Folder {
  id: number
  name: string
  position: number
  created_at: number
}

export interface Feed {
  id: number
  title: string
  url: string
  type: SourceType
  config: Record<string, unknown>
  folder_id: number | null
  site_url: string | null
  icon: string | null
  fetch_interval: number // minutes; 0 = use global default
  last_fetch_at: number | null
  last_status: 'ok' | 'error' | 'never'
  error: string | null
  muted: number
  auto_summarize: number
  created_at: number
  unread_count?: number
}

export interface Article {
  id: number
  feed_id: number
  guid: string
  url: string | null
  title: string
  author: string | null
  content: string | null
  snippet: string | null
  published_at: number | null
  fetched_at: number
  image: string | null
  lang: string | null
  read: number
  starred: number
  saved: number
  archived: number
  cluster_id: number | null
  importance: number | null
  feed_title?: string
  ai?: ArticleAI | null
  tags?: string[]
}

export interface ArticleAI {
  article_id: number
  tldr: string | null
  bullets: string[]
  entities: string[]
  tags: string[]
  sentiment: string | null
  translated: Record<string, string>
  model: string | null
  created_at: number
}

export interface Rule {
  id: number
  name: string
  enabled: number
  field: 'title' | 'content' | 'author' | 'any'
  op: 'contains' | 'not_contains' | 'regex'
  value: string
  action: 'mark_read' | 'star' | 'tag' | 'mute' | 'mark_saved'
  action_value: string | null
  position: number
}

export interface Monitor {
  id: number
  name: string
  type: 'keyword' | 'page'
  config: Record<string, unknown>
  interval: number // minutes
  last_run_at: number | null
  last_status: string | null
  enabled: number
  created_at: number
}

export interface AITask {
  id: number
  name: string
  type: 'news_brief' | 'topic_digest'
  query: string
  interval_minutes: number
  model: string | null
  last_run_at: number | null
  enabled: number
  created_at: number
}

export interface Briefing {
  id: number
  task_id: number | null
  title: string
  content: string
  range_label: string | null
  created_at: number
}

export interface Highlight {
  id: number
  article_id: number
  text: string
  note: string | null
  created_at: number
}

export interface AppSettings {
  // AI
  deepseekApiKey: string
  deepseekBaseUrl: string
  aiModel: string
  summaryLanguage: string
  summaryStyle: 'concise' | 'detailed' | 'bullets'
  autoSummarize: boolean
  translateTargetLang: string
  embeddingsEnabled: boolean
  // Fetch / system
  globalFetchInterval: number // minutes
  fetchConcurrency: number
  requestTimeout: number // seconds
  userAgent: string
  proxyUrl: string
  rsshubInstance: string
  retentionDays: number // 0 = keep forever
  shareServerUrl: string // base URL of the ConsultHub share server; empty = export local HTML only
  // Appearance / reading
  theme: 'light' | 'dark' | 'sepia' | 'system'
  fontSize: number
  lineWidth: number
  density: 'comfortable' | 'compact' | 'cozy'
  defaultView: 'list' | 'cards' | 'magazine' | 'titles'
  markReadOnScroll: boolean
  markReadOnOpen: boolean
  autoAdvance: boolean
  showRead: boolean
  uiLanguage: 'zh' | 'en'
  // Notifications / startup
  notifications: boolean
  launchOnStartup: boolean
  minimizeToTray: boolean
  // Pro / monetization
  proActivated: boolean
  proLicenseKey: string
  proActivatedAt: number | null
}

export type ProFeature =
  | 'weeklyReport'
  | 'smartNote'
  | 'knowledgeGraph'
  | 'trendPrediction'
  | 'roiReport'
  | 'radar'
  | 'teamSpace'

export interface ProUsageInfo {
  feature: ProFeature
  label: string
  used: number
  limit: number
  period: 'day' | 'month' | 'total'
}

export interface ProStatus {
  activated: boolean
  activatedAt: number | null
  usage: ProUsageInfo[]
}

export interface FeedInput {
  title?: string
  url: string
  type: SourceType
  config?: Record<string, unknown>
  folder_id?: number | null
  fetch_interval?: number
  auto_summarize?: boolean
}

export interface ArticleQuery {
  view?: 'all' | 'unread' | 'starred' | 'saved' | 'today'
  feedId?: number | null
  folderId?: number | null
  tag?: string | null
  clusterId?: number | null
  search?: string
  semantic?: boolean
  showRead?: boolean
  limit?: number
  offset?: number
  sort?: 'newest' | 'oldest' | 'importance'
}

export interface FetchResult {
  feedId: number
  added: number
  status: 'ok' | 'error'
  error?: string
}

export interface DiscoverResult {
  title: string
  url: string
  type: SourceType
}

export interface SourceTemplateField {
  key: string
  label: string
  placeholder?: string
  required?: boolean
}

// A provider is a concrete source under a protocol (e.g. `reddit` under `feed`).
export interface SourceProvider {
  id: string
  label: string
  description?: string
  urlField?: boolean
  fields: SourceTemplateField[]
}

export interface SourceTemplate {
  type: SourceType
  label: string
  description: string
  fields: SourceTemplateField[]
  urlField?: boolean
  // When set, the protocol exposes multiple providers; the UI renders a provider
  // selector and uses the chosen provider's `fields` / `urlField`.
  providers?: SourceProvider[]
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

// ── Innovation Features ──

export interface ReadingStats {
  today: number
  week: number
  month: number
  topicDistribution: { topic: string; count: number }[]
  sourceDistribution: { source: string; count: number }[]
  hourDistribution: number[] // 24 hours
  streak: number
}

export interface DailyPick {
  id: number
  date: string
  article_id: number
  score: number
  reason: string
  article?: Article
}

export interface ArticleInsight {
  article_id: number
  viewpoints: { point: string; evidence: string }[]
  stance: 'positive' | 'negative' | 'neutral' | 'mixed'
  bias_indicators: string[]
  related_article_ids: number[]
  knowledge_connections: string[]
}

export interface Topic {
  id: number
  name: string
  description: string | null
  keywords: string[]
  auto_match: number
  created_at: number
  article_count?: number
}

export interface DuplicateGroup {
  id: number
  title: string
  summary: string | null
  created_at: number
  articles: { article: Article; source_perspective: string | null }[]
}

export interface DiversityReport {
  score: number // 0-100
  topicConcentration: { topic: string; percentage: number }[]
  sourceConcentration: { source: string; percentage: number }[]
  missingPerspectives: string[]
  suggestions: string[]
}

export interface Stats {
  feeds: number
  articles: number
  unread: number
  starred: number
  saved: number
}

// ── Premium Features ──

export interface WeeklyReport {
  id: number
  title: string
  content: string
  period: string // e.g. "2026-W24"
  type: 'daily' | 'weekly'
  template: 'industry' | 'investment' | 'competitor' | 'general'
  share_token: string | null
  created_at: number
}

export interface SmartNote {
  id: number
  highlight_id: number
  article_id: number
  ai_context: string // AI generated context
  ai_insight: string // AI generated insight/analysis
  connections: number[] // related note IDs
  created_at: number
}

export interface CompetitorRadar {
  id: number
  name: string
  keywords: string[]
  sources: string[] // feed IDs to monitor
  enabled: number
  created_at: number
}

export interface RadarEvent {
  id: number
  radar_id: number
  article_id: number
  sentiment: 'positive' | 'negative' | 'neutral'
  intensity: number // 0-100 how significant
  summary: string
  detected_at: number
}

export interface RadarDashboard {
  radar: CompetitorRadar
  events: (RadarEvent & { article?: Article })[]
  sentimentTrend: { date: string; positive: number; negative: number; neutral: number }[]
  hotness: number // 0-100 current hotness score
  trendDirection: 'rising' | 'falling' | 'stable'
}

export interface KnowledgeNodeArticle {
  id: number
  title: string
  publishedAt: number | null
}

export interface KnowledgeNode {
  id: string
  label: string
  type: 'entity' | 'topic' | 'source' | 'concept'
  weight: number
  /** Read articles that mention this entity/topic/source (most recent first). */
  articles?: KnowledgeNodeArticle[]
  /** Article counts bucketed by week, oldest → newest, for a trend sparkline. */
  trend?: number[]
}

export interface KnowledgeEdge {
  source: string
  target: string
  relation: string
  weight: number
}

export interface KnowledgeGraph {
  nodes: KnowledgeNode[]
  edges: KnowledgeEdge[]
}

export interface TrendPrediction {
  topic: string
  currentHeat: number // 0-100
  predictedHeat: number // 0-100
  direction: 'rising' | 'falling' | 'stable' | 'emerging'
  confidence: number // 0-1
  signals: string[]
  relatedArticleCount: number
}

export interface ReadingROI {
  feedId: number
  feedTitle: string
  articlesRead: number
  totalTimeMinutes: number
  avgImportance: number // 0-100
  valueScore: number // 0-100 composite
  recommendation: 'keep' | 'reduce' | 'remove' | 'increase'
  reason: string
}

export interface ROIReport {
  overallEfficiency: number // 0-100
  totalTimeHours: number
  highValuePercentage: number
  feedROIs: ReadingROI[]
  suggestions: string[]
}

export interface TeamSpace {
  id: number
  name: string
  members: TeamMember[]
  created_at: number
}

export interface TeamMember {
  id: number
  name: string
  role: 'admin' | 'editor' | 'viewer'
  avatar?: string
}

export interface TeamAnnotation {
  id: number
  space_id: number
  article_id: number
  member_id: number
  member_name: string
  text: string
  note: string | null
  created_at: number
}

// The API surface exposed to the renderer via the preload bridge.
export interface ConsultHubAPI {
  settings: {
    get: () => Promise<AppSettings>
    set: (patch: Partial<AppSettings>) => Promise<AppSettings>
  }
  folders: {
    list: () => Promise<Folder[]>
    create: (name: string) => Promise<Folder>
    rename: (id: number, name: string) => Promise<void>
    remove: (id: number) => Promise<void>
  }
  feeds: {
    list: () => Promise<Feed[]>
    add: (input: FeedInput) => Promise<Feed>
    update: (id: number, patch: Partial<FeedInput> & { muted?: boolean }) => Promise<void>
    remove: (id: number) => Promise<void>
    discover: (url: string) => Promise<DiscoverResult[]>
    refresh: (id: number) => Promise<FetchResult>
    refreshAll: () => Promise<FetchResult[]>
    importOpml: (xml: string) => Promise<number>
    exportOpml: () => Promise<string>
    templates: () => Promise<SourceTemplate[]>
  }
  articles: {
    query: (q: ArticleQuery) => Promise<Article[]>
    get: (id: number) => Promise<Article | null>
    markRead: (ids: number[], read: boolean) => Promise<void>
    markAllRead: (feedId?: number | null) => Promise<void>
    star: (id: number, starred: boolean) => Promise<void>
    save: (id: number, saved: boolean) => Promise<void>
    archive: (id: number, archived: boolean) => Promise<void>
    fetchFullText: (id: number) => Promise<string>
    setTags: (id: number, tags: string[]) => Promise<void>
  }
  tags: {
    list: () => Promise<string[]>
  }
  ai: {
    summarize: (articleId: number) => Promise<ArticleAID>
    translate: (articleId: number, lang: string) => Promise<string>
    digest: (q: ArticleQuery) => Promise<string>
    cluster: (q: ArticleQuery) => Promise<number>
    timeline: (q: ArticleQuery) => Promise<string>
    chat: (messages: ChatMessage[], useContext: boolean) => Promise<string>
    rankImportance: (q: ArticleQuery) => Promise<number>
    reindexEmbeddings: () => Promise<number>
    testKey: () => Promise<{ ok: boolean; message: string }>
  }
  rules: {
    list: () => Promise<Rule[]>
    create: (rule: Omit<Rule, 'id' | 'position'>) => Promise<Rule>
    update: (id: number, patch: Partial<Rule>) => Promise<void>
    remove: (id: number) => Promise<void>
    runAll: () => Promise<number>
  }
  monitors: {
    list: () => Promise<Monitor[]>
    create: (
      m: Omit<Monitor, 'id' | 'last_run_at' | 'last_status' | 'created_at'>
    ) => Promise<Monitor>
    update: (id: number, patch: Partial<Monitor>) => Promise<void>
    remove: (id: number) => Promise<void>
    run: (id: number) => Promise<FetchResult>
  }
  aiTasks: {
    list: () => Promise<AITask[]>
    create: (t: Omit<AITask, 'id' | 'last_run_at' | 'created_at'>) => Promise<AITask>
    update: (id: number, patch: Partial<AITask>) => Promise<void>
    remove: (id: number) => Promise<void>
    run: (id: number) => Promise<Briefing>
  }
  briefings: {
    list: () => Promise<Briefing[]>
    get: (id: number) => Promise<Briefing | null>
    remove: (id: number) => Promise<void>
  }
  highlights: {
    list: (articleId: number) => Promise<Highlight[]>
    create: (articleId: number, text: string, note: string | null) => Promise<Highlight>
    remove: (id: number) => Promise<void>
  }
  // ── Innovation Features ──
  readingStats: {
    record: (articleId: number, duration: number) => Promise<void>
    get: () => Promise<ReadingStats>
  }
  dailyPicks: {
    generate: () => Promise<DailyPick[]>
    get: (date?: string) => Promise<DailyPick[]>
    dismiss: (articleId: number) => Promise<void>
  }
  insights: {
    generate: (articleId: number) => Promise<ArticleInsight>
    get: (articleId: number) => Promise<ArticleInsight | null>
  }
  topics: {
    list: () => Promise<Topic[]>
    create: (name: string, description?: string) => Promise<Topic>
    remove: (id: number) => Promise<void>
    getArticles: (id: number) => Promise<Article[]>
    generateSummary: (id: number) => Promise<string>
  }
  duplicates: {
    detect: () => Promise<DuplicateGroup[]>
    list: () => Promise<DuplicateGroup[]>
  }
  diversity: {
    report: () => Promise<DiversityReport>
  }

  // ── Premium Features ──
  weeklyReport: {
    generate: (type: 'daily' | 'weekly', template: string) => Promise<WeeklyReport>
    list: () => Promise<WeeklyReport[]>
    get: (id: number) => Promise<WeeklyReport | null>
    remove: (id: number) => Promise<void>
    share: (id: number) => Promise<string>
    export: (id: number, format: 'md' | 'html' | 'pdf') => Promise<string | null>
  }
  smartNotes: {
    create: (highlightId: number, articleId: number) => Promise<SmartNote>
    list: (articleId?: number) => Promise<SmartNote[]>
    listAll: () => Promise<(SmartNote & { article_title?: string; highlight_text?: string })[]>
    remove: (id: number) => Promise<void>
    findConnections: (noteId: number) => Promise<number[]>
  }
  radar: {
    create: (name: string, keywords: string[]) => Promise<CompetitorRadar>
    list: () => Promise<CompetitorRadar[]>
    remove: (id: number) => Promise<void>
    scan: (id: number) => Promise<RadarEvent[]>
    dashboard: (id: number) => Promise<RadarDashboard>
  }
  knowledgeGraph: {
    generate: () => Promise<KnowledgeGraph>
  }
  trendPrediction: {
    predict: () => Promise<TrendPrediction[]>
  }
  readingROI: {
    report: () => Promise<ROIReport>
  }
  teamSpace: {
    create: (name: string) => Promise<TeamSpace>
    list: () => Promise<TeamSpace[]>
    addAnnotation: (
      spaceId: number,
      articleId: number,
      text: string,
      note: string | null
    ) => Promise<TeamAnnotation>
    getAnnotations: (spaceId: number) => Promise<TeamAnnotation[]>
    remove: (id: number) => Promise<void>
  }

  pro: {
    status: () => Promise<ProStatus>
    activate: (licenseKey: string) => Promise<ProStatus>
    deactivate: () => Promise<ProStatus>
  }

  stats: () => Promise<Stats>
  openExternal: (url: string) => Promise<void>
  onEvent: (cb: (evt: AppEvent) => void) => () => void
}

export type ArticleAID = ArticleAI

export interface AppEvent {
  type: 'feeds-updated' | 'articles-updated' | 'fetch-progress' | 'briefing-created' | 'toast'
  payload?: unknown
}

export const DEFAULT_SETTINGS: AppSettings = {
  deepseekApiKey: '',
  deepseekBaseUrl: 'https://api.deepseek.com',
  aiModel: 'deepseek-chat',
  summaryLanguage: '中文',
  summaryStyle: 'bullets',
  autoSummarize: false,
  translateTargetLang: '中文',
  embeddingsEnabled: false,
  globalFetchInterval: 30,
  fetchConcurrency: 4,
  requestTimeout: 20,
  userAgent:
    'Mozilla/5.0 (compatible; ConsultHub/0.1; +https://github.com/gaosichun888/ConsultHub)',
  proxyUrl: '',
  rsshubInstance: 'https://rsshub.app',
  retentionDays: 0,
  shareServerUrl: '',
  theme: 'system',
  fontSize: 16,
  lineWidth: 720,
  density: 'cozy',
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
  proActivatedAt: null
}
