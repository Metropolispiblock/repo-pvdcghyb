import { parseHTML } from 'linkedom'
import { Feed } from '../../shared/types'
import { fetchText } from '../net'
import { absoluteUrl, sha1, snippet } from '../util'
import { ParsedFeed, RawItem } from './feedparser'

// Generic HTML scraper. config:
// { itemSelector, titleSelector?, linkSelector?, dateSelector?, contentSelector? }
export async function fetchScraper(feed: Feed): Promise<ParsedFeed> {
  const cfg = feed.config as {
    itemSelector?: string
    titleSelector?: string
    linkSelector?: string
    dateSelector?: string
    contentSelector?: string
  }
  const html = await fetchText(feed.url)
  const { document } = parseHTML(html)
  const itemSel = cfg.itemSelector || 'article'
  const nodes = Array.from(document.querySelectorAll(itemSel)) as unknown as Element[]
  const items: RawItem[] = []
  for (const node of nodes.slice(0, 60)) {
    const titleEl = cfg.titleSelector
      ? node.querySelector(cfg.titleSelector)
      : node.querySelector('h1, h2, h3, a')
    const linkEl = (
      cfg.linkSelector ? node.querySelector(cfg.linkSelector) : node.querySelector('a')
    ) as (Element & { getAttribute(name: string): string | null }) | null
    const title = (titleEl?.textContent || '').trim()
    const href = linkEl?.getAttribute('href') || ''
    if (!title || !href) continue
    const url = absoluteUrl(feed.url, href)
    const contentEl = cfg.contentSelector ? node.querySelector(cfg.contentSelector) : null
    const content = (contentEl?.textContent || node.textContent || '').trim()
    items.push({
      guid: sha1(url + title),
      title,
      url,
      content: content || undefined,
      summary: snippet(content || title),
      published: null,
      image: null
    })
  }
  return { title: feed.title, siteUrl: feed.url, items }
}

// Detect feed links inside an HTML page (feed auto-discovery).
export async function discoverFeeds(
  pageUrl: string,
  html: string
): Promise<{ title: string; url: string }[]> {
  const { document } = parseHTML(html)
  const links = Array.from(
    document.querySelectorAll(
      'link[rel="alternate"][type*="rss"], link[rel="alternate"][type*="atom"], link[rel="alternate"][type*="json"]'
    )
  ) as unknown as (Element & { getAttribute(name: string): string | null })[]
  return links
    .map((l) => ({
      title: l.getAttribute('title') || pageUrl,
      url: absoluteUrl(pageUrl, l.getAttribute('href') || '')
    }))
    .filter((f) => f.url)
}
