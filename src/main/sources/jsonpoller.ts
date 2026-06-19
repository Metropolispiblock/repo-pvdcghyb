import { Feed } from '../../shared/types'
import { fetchJson } from '../net'
import { sha1, snippet, toTimestamp } from '../util'
import { ParsedFeed, RawItem } from './feedparser'

function getPath(obj: unknown, path: string): unknown {
  if (!path) return obj
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc == null) return undefined
    if (Array.isArray(acc)) {
      const idx = Number(key)
      return Number.isNaN(idx) ? undefined : acc[idx]
    }
    return (acc as Record<string, unknown>)[key]
  }, obj)
}

// Generic JSON API poller. config:
// { itemsPath, map: { id, title, url, content, date, author } }
export async function fetchJsonPoller(feed: Feed): Promise<ParsedFeed> {
  const cfg = feed.config as {
    itemsPath?: string
    map?: Record<string, string>
  }
  const data = await fetchJson(feed.url)
  const itemsRaw = getPath(data, cfg.itemsPath || 'items')
  const arr = Array.isArray(itemsRaw) ? itemsRaw : []
  const map = cfg.map || {}
  const items: RawItem[] = arr.map((row) => {
    const title = String(getPath(row, map.title || 'title') ?? '(无标题)')
    const url = map.url ? String(getPath(row, map.url) ?? '') : undefined
    const content = map.content ? String(getPath(row, map.content) ?? '') : undefined
    const id = map.id ? String(getPath(row, map.id) ?? '') : url || sha1(title)
    const dateVal = map.date ? getPath(row, map.date) : null
    return {
      guid: id,
      title,
      url: url || undefined,
      author: map.author ? String(getPath(row, map.author) ?? '') : undefined,
      content,
      summary: snippet(content || title),
      published: toTimestamp(dateVal as string | number | null),
      image: null
    }
  })
  return { title: feed.title, siteUrl: feed.site_url || feed.url, items }
}
