import { create } from 'zustand'
import type {
  Article,
  ArticleAI,
  ArticleQuery,
  AppSettings,
  Briefing,
  Feed,
  FeedInput,
  Folder,
  Monitor,
  AITask,
  Rule,
  Stats,
  Highlight,
  AppEvent,
  ChatMessage,
  ProStatus,
  ProFeature
} from '../../shared/types'

const api = window.api

export type View = 'all' | 'unread' | 'starred' | 'saved' | 'today'
export type Panel =
  | 'reader'
  | 'settings'
  | 'monitors'
  | 'aitasks'
  | 'briefings'
  | 'rules'
  | 'chat'
  | 'dailyPicks'
  | 'readingStats'
  | 'topicTracker'
  | 'duplicates'
  | 'diversity'
  | 'weeklyReport'
  | 'smartNotes'
  | 'radar'
  | 'knowledgeGraph'
  | 'trend'
  | 'roi'
  | 'teamSpace'

interface StoreState {
  // ── Data ──
  settings: AppSettings | null
  folders: Folder[]
  feeds: Feed[]
  articles: Article[]
  selectedArticle: Article | null
  tags: string[]
  rules: Rule[]
  monitors: Monitor[]
  aiTasks: AITask[]
  briefings: Briefing[]
  highlights: Highlight[]
  stats: Stats | null

  // ── UI State ──
  view: View
  activeFeedId: number | null
  activeFolderId: number | null
  activeTag: string | null
  panel: Panel
  search: string
  showAddFeed: boolean
  showCommandPalette: boolean
  loading: boolean
  refreshing: boolean
  semantic: boolean
  toasts: { id: number; text: string; type: 'info' | 'error' | 'success' }[]
  sidebarCollapsed: boolean

  // ── Pro / monetization ──
  proStatus: ProStatus | null
  upgradeFeature: ProFeature | null

  // ── AI Chat ──
  chatMessages: ChatMessage[]
  chatLoading: boolean

  // ── Actions ──
  init: () => Promise<void>
  loadFeeds: () => Promise<void>
  loadArticles: (q?: Partial<ArticleQuery>) => Promise<void>
  selectArticle: (id: number | null) => Promise<void>
  setView: (v: View) => void
  setActiveFeed: (feedId: number | null) => void
  setActiveFolder: (folderId: number | null) => void
  setActiveTag: (tag: string | null) => void
  setPanel: (p: Panel) => void
  setSearch: (s: string) => void
  toggleSemantic: () => void
  toggleSidebar: () => void

  // Feed ops
  addFeed: (input: FeedInput) => Promise<void>
  updateFeed: (id: number, patch: Record<string, unknown>) => Promise<void>
  removeFeed: (id: number) => Promise<void>
  refreshFeed: (id: number) => Promise<void>
  refreshAll: () => Promise<void>
  importOpml: (xml: string) => Promise<number>
  exportOpml: () => Promise<string>

  // Article ops
  markRead: (ids: number[], read: boolean) => Promise<void>
  markAllRead: () => Promise<void>
  toggleStar: (id: number) => Promise<void>
  toggleSave: (id: number) => Promise<void>
  fetchFullText: (id: number) => Promise<void>

  // AI ops
  summarizeArticle: (id: number) => Promise<void>
  translateArticle: (id: number, lang: string) => Promise<string>
  generateDigest: () => Promise<string>
  clusterArticles: () => Promise<number>
  generateTimeline: () => Promise<string>
  rankImportance: () => Promise<void>
  reindexEmbeddings: () => Promise<void>
  sendChatMessage: (content: string) => Promise<void>
  testApiKey: () => Promise<{ ok: boolean; message: string }>

  // Settings
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>

  // Folders
  createFolder: (name: string) => Promise<void>
  renameFolder: (id: number, name: string) => Promise<void>
  removeFolder: (id: number) => Promise<void>

  // Rules
  loadRules: () => Promise<void>
  createRule: (rule: Omit<Rule, 'id' | 'position'>) => Promise<void>
  updateRule: (id: number, patch: Partial<Rule>) => Promise<void>
  removeRule: (id: number) => Promise<void>

  // Monitors
  loadMonitors: () => Promise<void>
  createMonitor: (
    m: Omit<Monitor, 'id' | 'last_run_at' | 'last_status' | 'created_at'>
  ) => Promise<void>
  removeMonitor: (id: number) => Promise<void>
  runMonitor: (id: number) => Promise<void>

  // AI Tasks
  loadAITasks: () => Promise<void>
  createAITask: (t: Omit<AITask, 'id' | 'last_run_at' | 'created_at'>) => Promise<void>
  removeAITask: (id: number) => Promise<void>
  runAITask: (id: number) => Promise<void>

  // Briefings
  loadBriefings: () => Promise<void>
  removeBriefing: (id: number) => Promise<void>

  // Highlights
  loadHighlights: (articleId: number) => Promise<void>
  addHighlight: (articleId: number, text: string, note?: string | null) => Promise<void>
  removeHighlight: (id: number) => Promise<void>

  // Pro / monetization
  loadProStatus: () => Promise<void>
  activatePro: (licenseKey: string) => Promise<boolean>
  deactivatePro: () => Promise<void>
  showUpgrade: (feature: ProFeature | null) => void
  closeUpgrade: () => void

  // Util
  toast: (text: string, type?: 'info' | 'error' | 'success') => void
}

let toastIdCounter = 0

export const useStore = create<StoreState>((set, get) => ({
  settings: null,
  folders: [],
  feeds: [],
  articles: [],
  selectedArticle: null,
  tags: [],
  rules: [],
  monitors: [],
  aiTasks: [],
  briefings: [],
  highlights: [],
  stats: null,
  view: 'unread',
  activeFeedId: null,
  activeFolderId: null,
  activeTag: null,
  panel: 'reader',
  search: '',
  showAddFeed: false,
  showCommandPalette: false,
  loading: false,
  refreshing: false,
  semantic: false,
  toasts: [],
  sidebarCollapsed: false,
  proStatus: null,
  upgradeFeature: null,
  chatMessages: [],
  chatLoading: false,

  // ── Init ──
  init: async () => {
    const [settings, folders, feeds, stats, tags, proStatus] = await Promise.all([
      api.settings.get(),
      api.folders.list(),
      api.feeds.list(),
      api.stats(),
      api.tags.list(),
      api.pro.status()
    ])
    set({ settings, folders, feeds, stats, tags, proStatus: proStatus as ProStatus })
    get().loadArticles()
    // Listen for main-process events
    api.onEvent((evt: AppEvent) => {
      if (evt.type === 'feeds-updated' || evt.type === 'articles-updated') {
        get().loadFeeds()
        get().loadArticles()
      }
      if (evt.type === 'briefing-created') get().loadBriefings()
    })
  },

  loadFeeds: async () => {
    const [feeds, folders, stats, tags] = await Promise.all([
      api.feeds.list(),
      api.folders.list(),
      api.stats(),
      api.tags.list()
    ])
    set({ feeds, folders, stats, tags })
  },

  loadArticles: async (extra) => {
    const s = get()
    const q: ArticleQuery = {
      view: s.view === 'all' ? undefined : s.view,
      feedId: s.activeFeedId,
      folderId: s.activeFolderId,
      tag: s.activeTag,
      search: s.search || undefined,
      semantic: s.semantic && !!s.search,
      showRead: s.settings?.showRead ?? true,
      limit: 200,
      ...extra
    }
    set({ loading: true })
    const articles = (await api.articles.query(q)) as Article[]
    set({ articles, loading: false })
  },

  selectArticle: async (id) => {
    if (!id) {
      set({ selectedArticle: null })
      return
    }
    const art = (await api.articles.get(id)) as Article | null
    if (art && !art.read && get().settings?.markReadOnOpen !== false) {
      await api.articles.markRead([id], true)
      art.read = 1
      set((s) => ({
        articles: s.articles.map((a) => (a.id === id ? { ...a, read: 1 } : a))
      }))
      get().loadFeeds()
    }
    set({ selectedArticle: art, panel: 'reader', highlights: [] })
    if (art) {
      get().loadHighlights(art.id)
      // Record reading stat
      api.readingStats.record(art.id, 0)
    }
  },

  setView: (v) => {
    set({ view: v, activeFeedId: null, activeFolderId: null, activeTag: null, panel: 'reader' })
    get().loadArticles()
  },
  setActiveFeed: (feedId) => {
    set({ activeFeedId: feedId, activeFolderId: null, activeTag: null, panel: 'reader' })
    get().loadArticles()
  },
  setActiveFolder: (folderId) => {
    set({ activeFolderId: folderId, activeFeedId: null, activeTag: null, panel: 'reader' })
    get().loadArticles()
  },
  setActiveTag: (tag) => {
    set({ activeTag: tag, activeFeedId: null, activeFolderId: null, panel: 'reader' })
    get().loadArticles()
  },
  setPanel: (p) => set({ panel: p }),
  setSearch: (s) => {
    set(s ? { search: s, panel: 'reader' } : { search: s })
    get().loadArticles()
  },
  toggleSemantic: () => {
    set({ semantic: !get().semantic })
    if (get().search) get().loadArticles()
  },
  toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),

  // ── Feed ops ──
  addFeed: async (input) => {
    await api.feeds.add(input)
    get().loadFeeds()
    get().toast('订阅源已添加', 'success')
  },
  updateFeed: async (id, patch) => {
    await api.feeds.update(id, patch)
    get().loadFeeds()
  },
  removeFeed: async (id) => {
    await api.feeds.remove(id)
    get().loadFeeds()
    get().loadArticles()
  },
  refreshFeed: async (id) => {
    const r = (await api.feeds.refresh(id)) as { added: number; status: string }
    get().loadFeeds()
    get().loadArticles()
    get().toast(
      r.status === 'ok' ? `已更新，新增 ${r.added} 篇` : '抓取失败',
      r.status === 'ok' ? 'success' : 'error'
    )
  },
  refreshAll: async () => {
    set({ refreshing: true })
    await api.feeds.refreshAll()
    set({ refreshing: false })
    get().loadFeeds()
    get().loadArticles()
    get().toast('全部更新完成', 'success')
  },
  importOpml: async (xml) => {
    const n = (await api.feeds.importOpml(xml)) as number
    get().loadFeeds()
    if (n > 0) {
      get().toast(`已导入 ${n} 个订阅源，正在首次刷新…`)
      get().refreshAll()
    }
    return n
  },
  exportOpml: () => api.feeds.exportOpml() as Promise<string>,

  // ── Article ops ──
  markRead: async (ids, read) => {
    await api.articles.markRead(ids, read)
    set((s) => ({
      articles: s.articles.map((a) => (ids.includes(a.id) ? { ...a, read: read ? 1 : 0 } : a))
    }))
    get().loadFeeds()
  },
  markAllRead: async () => {
    const s = get()
    await api.articles.markAllRead(s.activeFeedId)
    get().loadFeeds()
    get().loadArticles()
  },
  toggleStar: async (id) => {
    const art = get().articles.find((a) => a.id === id)
    if (!art) return
    const next = !art.starred
    await api.articles.star(id, next)
    set((s) => ({
      articles: s.articles.map((a) => (a.id === id ? { ...a, starred: next ? 1 : 0 } : a)),
      selectedArticle:
        s.selectedArticle?.id === id
          ? { ...s.selectedArticle, starred: next ? 1 : 0 }
          : s.selectedArticle
    }))
  },
  toggleSave: async (id) => {
    const art = get().articles.find((a) => a.id === id)
    if (!art) return
    const next = !art.saved
    await api.articles.save(id, next)
    set((s) => ({
      articles: s.articles.map((a) => (a.id === id ? { ...a, saved: next ? 1 : 0 } : a)),
      selectedArticle:
        s.selectedArticle?.id === id
          ? { ...s.selectedArticle, saved: next ? 1 : 0 }
          : s.selectedArticle
    }))
  },
  fetchFullText: async (id) => {
    const html = (await api.articles.fetchFullText(id)) as string
    set((s) => ({
      selectedArticle:
        s.selectedArticle?.id === id ? { ...s.selectedArticle, content: html } : s.selectedArticle
    }))
  },

  // ── AI ops ──
  summarizeArticle: async (id) => {
    const res = (await api.ai.summarize(id)) as ArticleAI
    set((s) => ({
      selectedArticle:
        s.selectedArticle?.id === id ? { ...s.selectedArticle, ai: res } : s.selectedArticle
    }))
    get().toast('总结已生成', 'success')
  },
  translateArticle: async (id, lang) => {
    return (await api.ai.translate(id, lang)) as string
  },
  generateDigest: async () => {
    const q: ArticleQuery = {
      view: get().view === 'all' ? undefined : get().view,
      feedId: get().activeFeedId,
      limit: 50
    }
    const content = (await api.ai.digest(q)) as string
    await get().loadBriefings()
    return content
  },
  clusterArticles: async () => {
    const q: ArticleQuery = { feedId: get().activeFeedId, limit: 100 }
    const n = (await api.ai.cluster(q)) as number
    get().loadArticles()
    return n
  },
  generateTimeline: async () => {
    const q: ArticleQuery = {
      view: get().view === 'all' ? undefined : get().view,
      feedId: get().activeFeedId,
      search: get().search || undefined,
      limit: 60
    }
    return (await api.ai.timeline(q)) as string
  },
  rankImportance: async () => {
    const q: ArticleQuery = { feedId: get().activeFeedId, limit: 50 }
    await api.ai.rankImportance(q)
    get().loadArticles()
  },
  reindexEmbeddings: async () => {
    const n = (await api.ai.reindexEmbeddings()) as number
    get().toast(`已建立 ${n} 篇语义索引`, 'success')
  },
  sendChatMessage: async (content) => {
    const msgs: ChatMessage[] = [...get().chatMessages, { role: 'user', content }]
    set({ chatMessages: msgs, chatLoading: true })
    try {
      const reply = (await api.ai.chat(msgs, true)) as string
      set({ chatMessages: [...msgs, { role: 'assistant', content: reply }], chatLoading: false })
    } catch (e) {
      set({ chatLoading: false })
      get().toast(e instanceof Error ? e.message : '聊天失败', 'error')
    }
  },
  testApiKey: () => api.ai.testKey() as Promise<{ ok: boolean; message: string }>,

  // ── Settings ──
  updateSettings: async (patch) => {
    const s = (await api.settings.set(patch)) as AppSettings
    set({ settings: s })
    if ('showRead' in patch) get().loadArticles()
  },

  // ── Pro / monetization ──
  loadProStatus: async () => {
    const proStatus = (await api.pro.status()) as ProStatus
    set({ proStatus })
  },
  activatePro: async (licenseKey) => {
    try {
      const proStatus = (await api.pro.activate(licenseKey)) as ProStatus
      const settings = (await api.settings.get()) as AppSettings
      set({ proStatus, settings, upgradeFeature: null })
      get().toast('已激活 Pro，全部高级功能已解锁', 'success')
      return true
    } catch {
      get().toast('授权码无效，请检查后重试（示例：CHPRO-DEMO）', 'error')
      return false
    }
  },
  deactivatePro: async () => {
    const proStatus = (await api.pro.deactivate()) as ProStatus
    const settings = (await api.settings.get()) as AppSettings
    set({ proStatus, settings })
    get().toast('已退出 Pro', 'info')
  },
  showUpgrade: (feature) => {
    set({ upgradeFeature: feature })
    get().loadProStatus()
  },
  closeUpgrade: () => set({ upgradeFeature: null }),

  // ── Folders ──
  createFolder: async (name) => {
    await api.folders.create(name)
    get().loadFeeds()
  },
  renameFolder: async (id, name) => {
    await api.folders.rename(id, name)
    get().loadFeeds()
  },
  removeFolder: async (id) => {
    await api.folders.remove(id)
    get().loadFeeds()
  },

  // ── Rules ──
  loadRules: async () => {
    set({ rules: (await api.rules.list()) as Rule[] })
  },
  createRule: async (rule) => {
    await api.rules.create(rule)
    get().loadRules()
  },
  updateRule: async (id, patch) => {
    await api.rules.update(id, patch)
    get().loadRules()
  },
  removeRule: async (id) => {
    await api.rules.remove(id)
    get().loadRules()
  },

  // ── Monitors ──
  loadMonitors: async () => {
    set({ monitors: (await api.monitors.list()) as Monitor[] })
  },
  createMonitor: async (m) => {
    await api.monitors.create(m)
    get().loadMonitors()
  },
  removeMonitor: async (id) => {
    await api.monitors.remove(id)
    get().loadMonitors()
  },
  runMonitor: async (id) => {
    const r = (await api.monitors.run(id)) as { added: number; status: string; error?: string }
    get().loadMonitors()
    get().loadFeeds()
    get().loadArticles()
    get().toast(
      r.status === 'ok' ? `监听已执行，新增 ${r.added} 篇` : `执行失败：${r.error ?? ''}`,
      r.status === 'ok' ? 'success' : 'error'
    )
  },

  // ── AI Tasks ──
  loadAITasks: async () => {
    set({ aiTasks: (await api.aiTasks.list()) as AITask[] })
  },
  createAITask: async (t) => {
    await api.aiTasks.create(t)
    get().loadAITasks()
  },
  removeAITask: async (id) => {
    await api.aiTasks.remove(id)
    get().loadAITasks()
  },
  runAITask: async (id) => {
    await api.aiTasks.run(id)
    get().loadAITasks()
    get().loadBriefings()
    get().toast('简报已生成', 'success')
  },

  // ── Briefings ──
  loadBriefings: async () => {
    set({ briefings: (await api.briefings.list()) as Briefing[] })
  },
  removeBriefing: async (id) => {
    await api.briefings.remove(id)
    get().loadBriefings()
  },

  // ── Highlights ──
  loadHighlights: async (articleId) => {
    set({ highlights: (await api.highlights.list(articleId)) as Highlight[] })
  },
  addHighlight: async (articleId, text, note = null) => {
    await api.highlights.create(articleId, text, note)
    get().loadHighlights(articleId)
    get().toast('已添加高亮', 'success')
  },
  removeHighlight: async (id) => {
    const articleId = get().selectedArticle?.id
    await api.highlights.remove(id)
    if (articleId) get().loadHighlights(articleId)
  },

  // ── Toasts ──
  toast: (text, type = 'info') => {
    const id = ++toastIdCounter
    set((s) => ({ toasts: [...s.toasts, { id, text, type }] }))
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
    }, 4000)
  }
}))
