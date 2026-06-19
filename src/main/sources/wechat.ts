import { Feed } from '../../shared/types'
import { fetchText } from '../net'
import { parseHTML } from 'linkedom'
import { sha1, snippet, absoluteUrl } from '../util'
import { ParsedFeed, RawItem } from './feedparser'

/**
 * 微信公众号抓取器
 * 支持多种方式：
 * 1. feeddd.org / wechat2rss 等第三方 RSS 服务（自动走 RSS 解析）
 * 2. 搜狗微信搜索（web scraping）
 * 3. 自定义微信聚合服务 API
 *
 * config: { accountId?, accountName?, serviceUrl? }
 */
export async function fetchWechat(feed: Feed): Promise<ParsedFeed> {
  const cfg = feed.config as {
    accountId?: string
    accountName?: string
    serviceUrl?: string
    mode?: 'feeddd' | 'sogou' | 'custom'
  }

  const mode = cfg.mode || 'feeddd'

  switch (mode) {
    case 'sogou':
      return fetchViaSogou(feed, cfg)
    case 'custom':
      return fetchViaCustom(feed, cfg)
    case 'feeddd':
    default:
      return fetchViaFeeddd(feed, cfg)
  }
}

/**
 * 通过 feeddd.org 聚合服务获取公众号 RSS
 */
async function fetchViaFeeddd(
  feed: Feed,
  cfg: { accountId?: string; accountName?: string }
): Promise<ParsedFeed> {
  const accountId = cfg.accountId || ''
  if (!accountId) {
    return { title: feed.title || '微信公众号', siteUrl: '', items: [] }
  }
  // feeddd.org provides RSS for WeChat accounts
  const url = `https://feeddd.org/feeds/${accountId}`
  try {
    const raw = await fetchText(url)
    // Parse as RSS
    const { parseFeed } = await import('./feedparser')
    return parseFeed(raw, url)
  } catch {
    // Fallback: return empty
    return { title: feed.title || cfg.accountName || '微信公众号', siteUrl: '', items: [] }
  }
}

/**
 * 通过搜狗微信搜索爬取
 */
async function fetchViaSogou(
  feed: Feed,
  cfg: { accountId?: string; accountName?: string }
): Promise<ParsedFeed> {
  const query = cfg.accountName || cfg.accountId || ''
  if (!query) {
    return { title: feed.title || '微信公众号', siteUrl: '', items: [] }
  }
  const searchUrl = `https://weixin.sogou.com/weixin?type=2&query=${encodeURIComponent(query)}`
  try {
    const html = await fetchText(searchUrl)
    const { document } = parseHTML(html)
    const items: RawItem[] = []
    const nodes = Array.from(document.querySelectorAll('.news-list li, .news-box .news-list li, .txt-box'))
    for (const node of nodes.slice(0, 20)) {
      const titleEl = node.querySelector('h3 a, .tit a, a')
      const title = (titleEl?.textContent || '').trim()
      const href = (titleEl as unknown as { getAttribute(name: string): string | null })?.getAttribute('href') || ''
      if (!title || !href) continue
      const link = absoluteUrl(searchUrl, href)
      const descEl = node.querySelector('.txt-info, p.txt-info, .s-p')
      const content = (descEl?.textContent || '').trim()
      items.push({
        guid: sha1(link + title),
        title,
        url: link,
        content: content || undefined,
        summary: snippet(content || title),
        published: null,
        image: null
      })
    }
    return { title: feed.title || `微信: ${query}`, siteUrl: searchUrl, items }
  } catch {
    return { title: feed.title || '微信公众号', siteUrl: '', items: [] }
  }
}

/**
 * 通过自定义服务 URL 获取
 */
async function fetchViaCustom(
  feed: Feed,
  cfg: { serviceUrl?: string; accountId?: string }
): Promise<ParsedFeed> {
  const serviceUrl = cfg.serviceUrl || feed.url
  if (!serviceUrl) {
    return { title: feed.title || '微信公众号', siteUrl: '', items: [] }
  }
  try {
    const raw = await fetchText(serviceUrl)
    const { parseFeed } = await import('./feedparser')
    return parseFeed(raw, serviceUrl)
  } catch {
    return { title: feed.title || '微信公众号', siteUrl: '', items: [] }
  }
}

/**
 * 解析微信公众号 URL
 */
export function resolveWechatUrl(cfg: Record<string, unknown>): string {
  const mode = String(cfg.mode || 'feeddd')
  const accountId = String(cfg.accountId || '')
  if (mode === 'feeddd' && accountId) {
    return `https://feeddd.org/feeds/${accountId}`
  }
  if (mode === 'sogou') {
    const name = String(cfg.accountName || accountId || '')
    return `https://weixin.sogou.com/weixin?type=2&query=${encodeURIComponent(name)}`
  }
  return String(cfg.serviceUrl || '')
}
