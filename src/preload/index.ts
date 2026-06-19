import { contextBridge, ipcRenderer } from 'electron'

function invoke(channel: string, ...args: unknown[]): Promise<unknown> {
  return ipcRenderer.invoke(channel, ...args)
}

const api = {
  settings: {
    get: () => invoke('settings:get'),
    set: (patch: unknown) => invoke('settings:set', patch)
  },
  folders: {
    list: () => invoke('folders:list'),
    create: (name: string) => invoke('folders:create', name),
    rename: (id: number, name: string) => invoke('folders:rename', id, name),
    remove: (id: number) => invoke('folders:remove', id)
  },
  feeds: {
    list: () => invoke('feeds:list'),
    add: (input: unknown) => invoke('feeds:add', input),
    update: (id: number, patch: unknown) => invoke('feeds:update', id, patch),
    remove: (id: number) => invoke('feeds:remove', id),
    discover: (url: string) => invoke('feeds:discover', url),
    refresh: (id: number) => invoke('feeds:refresh', id),
    refreshAll: () => invoke('feeds:refreshAll'),
    importOpml: (xml: string) => invoke('feeds:importOpml', xml),
    exportOpml: () => invoke('feeds:exportOpml'),
    templates: () => invoke('feeds:templates')
  },
  articles: {
    query: (q: unknown) => invoke('articles:query', q),
    get: (id: number) => invoke('articles:get', id),
    markRead: (ids: number[], read: boolean) => invoke('articles:markRead', ids, read),
    markAllRead: (feedId?: number | null) => invoke('articles:markAllRead', feedId ?? null),
    star: (id: number, starred: boolean) => invoke('articles:star', id, starred),
    save: (id: number, saved: boolean) => invoke('articles:save', id, saved),
    archive: (id: number, archived: boolean) => invoke('articles:archive', id, archived),
    fetchFullText: (id: number) => invoke('articles:fetchFullText', id),
    setTags: (id: number, tags: string[]) => invoke('articles:setTags', id, tags)
  },
  tags: {
    list: () => invoke('tags:list')
  },
  ai: {
    summarize: (articleId: number) => invoke('ai:summarize', articleId),
    translate: (articleId: number, lang: string) => invoke('ai:translate', articleId, lang),
    digest: (q: unknown) => invoke('ai:digest', q),
    cluster: (q: unknown) => invoke('ai:cluster', q),
    timeline: (q: unknown) => invoke('ai:timeline', q),
    chat: (messages: unknown[], useContext: boolean) => invoke('ai:chat', messages, useContext),
    rankImportance: (q: unknown) => invoke('ai:rankImportance', q),
    reindexEmbeddings: () => invoke('ai:reindexEmbeddings'),
    testKey: () => invoke('ai:testKey')
  },
  rules: {
    list: () => invoke('rules:list'),
    create: (rule: unknown) => invoke('rules:create', rule),
    update: (id: number, patch: unknown) => invoke('rules:update', id, patch),
    remove: (id: number) => invoke('rules:remove', id),
    runAll: () => invoke('rules:runAll')
  },
  monitors: {
    list: () => invoke('monitors:list'),
    create: (m: unknown) => invoke('monitors:create', m),
    update: (id: number, patch: unknown) => invoke('monitors:update', id, patch),
    remove: (id: number) => invoke('monitors:remove', id),
    run: (id: number) => invoke('monitors:run', id)
  },
  aiTasks: {
    list: () => invoke('aiTasks:list'),
    create: (t: unknown) => invoke('aiTasks:create', t),
    update: (id: number, patch: unknown) => invoke('aiTasks:update', id, patch),
    remove: (id: number) => invoke('aiTasks:remove', id),
    run: (id: number) => invoke('aiTasks:run', id)
  },
  briefings: {
    list: () => invoke('briefings:list'),
    get: (id: number) => invoke('briefings:get', id),
    remove: (id: number) => invoke('briefings:remove', id)
  },
  highlights: {
    list: (articleId: number) => invoke('highlights:list', articleId),
    create: (articleId: number, text: string, note: string | null) =>
      invoke('highlights:create', articleId, text, note),
    remove: (id: number) => invoke('highlights:remove', id)
  },
  // ── Innovation Features ──
  readingStats: {
    record: (articleId: number, duration: number) =>
      invoke('readingStats:record', articleId, duration),
    get: () => invoke('readingStats:get')
  },
  dailyPicks: {
    generate: () => invoke('dailyPicks:generate'),
    get: (date?: string) => invoke('dailyPicks:get', date),
    dismiss: (articleId: number) => invoke('dailyPicks:dismiss', articleId)
  },
  insights: {
    generate: (articleId: number) => invoke('insights:generate', articleId),
    get: (articleId: number) => invoke('insights:get', articleId)
  },
  topics: {
    list: () => invoke('topics:list'),
    create: (name: string, description?: string) => invoke('topics:create', name, description),
    remove: (id: number) => invoke('topics:remove', id),
    getArticles: (id: number) => invoke('topics:getArticles', id),
    generateSummary: (id: number) => invoke('topics:generateSummary', id)
  },
  duplicates: {
    detect: () => invoke('duplicates:detect'),
    list: () => invoke('duplicates:list')
  },
  diversity: {
    report: () => invoke('diversity:report')
  },
  // ── Premium Features ──
  weeklyReport: {
    generate: (type: 'daily' | 'weekly', template: string) =>
      invoke('weeklyReport:generate', type, template),
    list: () => invoke('weeklyReport:list'),
    get: (id: number) => invoke('weeklyReport:get', id),
    remove: (id: number) => invoke('weeklyReport:remove', id),
    share: (id: number) => invoke('weeklyReport:share', id),
    export: (id: number, format: 'md' | 'html' | 'pdf') => invoke('weeklyReport:export', id, format)
  },
  smartNotes: {
    create: (highlightId: number, articleId: number) =>
      invoke('smartNotes:create', highlightId, articleId),
    list: (articleId?: number) => invoke('smartNotes:list', articleId),
    listAll: () => invoke('smartNotes:listAll'),
    remove: (id: number) => invoke('smartNotes:remove', id),
    findConnections: (noteId: number) => invoke('smartNotes:findConnections', noteId)
  },
  radar: {
    create: (name: string, keywords: string[]) => invoke('radar:create', name, keywords),
    list: () => invoke('radar:list'),
    remove: (id: number) => invoke('radar:remove', id),
    scan: (id: number) => invoke('radar:scan', id),
    dashboard: (id: number) => invoke('radar:dashboard', id)
  },
  knowledgeGraph: {
    generate: () => invoke('knowledgeGraph:generate')
  },
  trendPrediction: {
    predict: () => invoke('trendPrediction:predict')
  },
  readingROI: {
    report: () => invoke('readingROI:report')
  },
  teamSpace: {
    create: (name: string) => invoke('teamSpace:create', name),
    list: () => invoke('teamSpace:list'),
    addAnnotation: (spaceId: number, articleId: number, text: string, note: string | null) =>
      invoke('teamSpace:addAnnotation', spaceId, articleId, text, note),
    getAnnotations: (spaceId: number) => invoke('teamSpace:getAnnotations', spaceId),
    remove: (id: number) => invoke('teamSpace:remove', id)
  },
  pro: {
    status: () => invoke('pro:status'),
    activate: (licenseKey: string) => invoke('pro:activate', licenseKey),
    deactivate: () => invoke('pro:deactivate')
  },

  stats: () => invoke('stats'),
  openExternal: (url: string) => invoke('openExternal', url),
  onEvent: (cb: (evt: unknown) => void) => {
    const handler = (_: unknown, evt: unknown): void => cb(evt)
    ipcRenderer.on('app-event', handler)
    return (): void => {
      ipcRenderer.removeListener('app-event', handler)
    }
  }
}

contextBridge.exposeInMainWorld('api', api)
