import { Feed } from '../../shared/types'
import { fetchText } from '../net'
import { ParsedFeed, parseFeed } from './feedparser'

/**
 * Twitter/X 抓取器
 * 支持多种方式获取推文：
 * 1. Nitter 实例 RSS（推荐，不需要 API key）
 * 2. RSSHub 路由
 * 3. 自定义 RSS 桥接服务
 *
 * config: { username, mode?: 'nitter' | 'rsshub' | 'custom', nitterInstance? }
 */
export async function fetchTwitter(feed: Feed): Promise<ParsedFeed> {
  const cfg = feed.config as {
    username?: string
    mode?: 'nitter' | 'rsshub' | 'custom'
    nitterInstance?: string
    listId?: string
    searchQuery?: string
  }

  const mode = cfg.mode || 'nitter'

  switch (mode) {
    case 'rsshub':
      return fetchViaRSSHub(feed, cfg)
    case 'custom':
      return fetchViaCustom(feed)
    case 'nitter':
    default:
      return fetchViaNitter(feed, cfg)
  }
}

/**
 * 通过 Nitter 实例获取推文 RSS
 * Nitter 是 Twitter 的开源前端替代，提供 RSS 订阅
 */
const NITTER_INSTANCES = [
  'https://nitter.privacydev.net',
  'https://nitter.poast.org',
  'https://nitter.woodland.cafe'
]

async function fetchViaNitter(
  feed: Feed,
  cfg: { username?: string; nitterInstance?: string; searchQuery?: string; listId?: string }
): Promise<ParsedFeed> {
  const instance = cfg.nitterInstance || NITTER_INSTANCES[0]
  let rssUrl: string

  if (cfg.searchQuery) {
    rssUrl = `${instance}/search/rss?f=tweets&q=${encodeURIComponent(cfg.searchQuery)}`
  } else if (cfg.listId) {
    rssUrl = `${instance}/${cfg.username || 'i'}/lists/${cfg.listId}/rss`
  } else if (cfg.username) {
    rssUrl = `${instance}/${cfg.username}/rss`
  } else {
    return { title: 'Twitter/X', siteUrl: 'https://x.com', items: [] }
  }

  // Try each Nitter instance until one works
  const instances = cfg.nitterInstance
    ? [cfg.nitterInstance]
    : NITTER_INSTANCES

  for (const inst of instances) {
    const url = rssUrl.replace(instance, inst)
    try {
      const raw = await fetchText(url)
      const parsed = parseFeed(raw, url)
      // Rewrite links to x.com
      parsed.items = parsed.items.map((item) => ({
        ...item,
        url: item.url?.replace(/nitter\.[^/]+/, 'x.com') || item.url
      }))
      return {
        ...parsed,
        title: feed.title || `@${cfg.username || 'Twitter'}`,
        siteUrl: `https://x.com/${cfg.username || ''}`
      }
    } catch {
      continue
    }
  }

  return {
    title: feed.title || `@${cfg.username || 'Twitter'}`,
    siteUrl: `https://x.com/${cfg.username || ''}`,
    items: []
  }
}

/**
 * 通过 RSSHub 获取推文
 */
async function fetchViaRSSHub(
  feed: Feed,
  cfg: { username?: string; listId?: string; searchQuery?: string }
): Promise<ParsedFeed> {
  let route: string
  if (cfg.searchQuery) {
    route = `/twitter/search/${encodeURIComponent(cfg.searchQuery)}`
  } else if (cfg.listId) {
    route = `/twitter/list/${cfg.listId}`
  } else {
    route = `/twitter/user/${cfg.username || ''}`
  }

  const url = feed.url || `https://rsshub.app${route}`
  try {
    const raw = await fetchText(url)
    return parseFeed(raw, url)
  } catch {
    return {
      title: feed.title || `@${cfg.username || 'Twitter'}`,
      siteUrl: `https://x.com/${cfg.username || ''}`,
      items: []
    }
  }
}

/**
 * 通过自定义桥接服务
 */
async function fetchViaCustom(feed: Feed): Promise<ParsedFeed> {
  if (!feed.url) {
    return { title: feed.title || 'Twitter/X', siteUrl: '', items: [] }
  }
  try {
    const raw = await fetchText(feed.url)
    return parseFeed(raw, feed.url)
  } catch {
    return { title: feed.title || 'Twitter/X', siteUrl: '', items: [] }
  }
}

/**
 * 解析 Twitter URL
 */
export function resolveTwitterUrl(cfg: Record<string, unknown>): string {
  const mode = String(cfg.mode || 'nitter')
  const username = String(cfg.username || '')
  const instance = String(cfg.nitterInstance || NITTER_INSTANCES[0])

  if (mode === 'rsshub') {
    return `https://rsshub.app/twitter/user/${username}`
  }
  if (username) {
    return `${instance}/${username}/rss`
  }
  return ''
}
