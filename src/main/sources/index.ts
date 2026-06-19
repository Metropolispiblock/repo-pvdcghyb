import {
  AppSettings,
  Feed,
  SourceType,
  SourceTemplate,
  normalizeSourceType
} from '../../shared/types'
import { fetchText } from '../net'
import { ParsedFeed, parseFeed } from './feedparser'
import { fetchHackerNews } from './hackernews'
import { fetchScraper } from './scraper'
import { fetchJsonPoller } from './jsonpoller'
import { fetchWechat, resolveWechatUrl } from './wechat'
import { fetchTelegram, resolveTelegramUrl } from './telegram'
import { fetchTwitter, resolveTwitterUrl } from './twitter'
import { fetchPageWatch } from './pagewatch'
import { fetchEmail } from './email'
import { fetchPodcast } from './podcast'

export type { ParsedFeed, RawItem } from './feedparser'
export { discoverFeeds } from './scraper'

export function googleNewsUrl(query: string, lang = 'zh-CN', region = 'CN'): string {
  const hl = lang
  const gl = region
  const ceid = `${region}:${lang.split('-')[0]}`
  return `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${hl}&gl=${gl}&ceid=${ceid}`
}

// Resolve a (legacy or new) type + config into the new protocol type + provider.
// Accepts a plain string so it tolerates legacy DB rows that predate the merge.
export function resolveProvider(
  type: string,
  config: Record<string, unknown>
): { type: SourceType; provider: string } {
  if (type === 'feed' || type === 'api') {
    return { type, provider: String(config.provider || 'generic') }
  }
  if (type === 'web' || type === 'pagewatch' || type === 'email') {
    return { type, provider: 'generic' }
  }
  const n = normalizeSourceType(type)
  return { type: n.type, provider: n.provider || 'generic' }
}

// Compute the concrete URL to fetch for feed-protocol providers.
export function resolveFetchUrl(
  type: SourceType,
  config: Record<string, unknown>,
  rawUrl: string,
  settings: AppSettings
): string {
  const { type: t, provider } = resolveProvider(type, config)
  if (t !== 'feed') return rawUrl
  switch (provider) {
    case 'rsshub': {
      const route = String(config.route || '')
      if (route)
        return `${settings.rsshubInstance.replace(/\/$/, '')}${route.startsWith('/') ? route : '/' + route}`
      return rawUrl
    }
    case 'newssearch': {
      const query = String(config.query || rawUrl)
      return googleNewsUrl(query, String(config.lang || 'zh-CN'), String(config.region || 'CN'))
    }
    case 'reddit': {
      const sub = String(config.subreddit || '')
      if (sub) return `https://www.reddit.com/r/${encodeURIComponent(sub)}/.rss`
      return rawUrl
    }
    case 'youtube': {
      const channelId = String(config.channelId || '')
      if (channelId) return `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`
      return rawUrl
    }
    case 'github': {
      const repo = String(config.repo || '')
      const kind = String(config.kind || 'releases')
      if (repo) return `https://github.com/${repo}/${kind}.atom`
      return rawUrl
    }
    case 'wechat':
      return resolveWechatUrl(config)
    case 'telegram':
      return resolveTelegramUrl(config)
    case 'twitter':
      return resolveTwitterUrl(config)
    case 'mastodon':
    case 'podcast':
    case 'generic':
    default:
      return rawUrl
  }
}

export async function fetchFeed(feed: Feed, settings: AppSettings): Promise<ParsedFeed> {
  const { type, provider } = resolveProvider(feed.type as string, feed.config)
  switch (type) {
    case 'api':
      return provider === 'hackernews' ? fetchHackerNews(feed) : fetchJsonPoller(feed)
    case 'web':
      return fetchScraper(feed)
    case 'pagewatch':
      return fetchPageWatch(feed)
    case 'email':
      return fetchEmail(feed)
    case 'feed':
    default:
      switch (provider) {
        case 'podcast':
          return fetchPodcast(feed)
        case 'wechat':
          return fetchWechat(feed)
        case 'telegram':
          return fetchTelegram(feed)
        case 'twitter':
          return fetchTwitter(feed)
        default: {
          const url = resolveFetchUrl(feed.type, feed.config, feed.url, settings)
          const raw = await fetchText(url)
          return parseFeed(raw, url)
        }
      }
  }
}

// UI metadata so the renderer can render an "add source" form per protocol.
// Site-specific sources are exposed as providers under the `feed` / `api` types.
export const SOURCE_TEMPLATES: SourceTemplate[] = [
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
        fields: [
          {
            key: 'route',
            label: '路由',
            placeholder: '/zhihu/hot 或 /bilibili/user/video/uid',
            required: true
          }
        ]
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
          { key: 'mode', label: '获取方式 (nitter/rsshub/custom)', placeholder: 'nitter' },
          {
            key: 'nitterInstance',
            label: 'Nitter 实例',
            placeholder: 'https://nitter.privacydev.net'
          },
          { key: 'searchQuery', label: '搜索关键词（可选，替代用户时间线）', placeholder: '' },
          { key: 'listId', label: '列表 ID（可选）', placeholder: '' }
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
          { key: 'mode', label: '获取方式 (feeddd/sogou/custom)', placeholder: 'feeddd' },
          { key: 'serviceUrl', label: '自定义服务 URL（custom 模式）', placeholder: 'https://...' }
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
        fields: [
          { key: 'itemsPath', label: '列表路径', placeholder: 'data.items' },
          { key: 'map.id', label: 'id 字段', placeholder: 'id' },
          { key: 'map.title', label: '标题字段', placeholder: 'title' },
          { key: 'map.url', label: '链接字段', placeholder: 'url' },
          { key: 'map.content', label: '正文字段', placeholder: 'body' },
          { key: 'map.date', label: '时间字段', placeholder: 'created_at' }
        ]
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
