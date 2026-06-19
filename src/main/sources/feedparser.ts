import { XMLParser } from 'fast-xml-parser'
import { absoluteUrl, firstImage, snippet, toTimestamp } from '../util'

export interface RawItem {
  guid: string
  title: string
  url?: string
  author?: string
  content?: string
  summary?: string
  published?: number | null
  image?: string | null
}

export interface ParsedFeed {
  title?: string
  siteUrl?: string
  items: RawItem[]
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  trimValues: true,
  cdataPropName: '__cdata',
  isArray: (name) => ['item', 'entry'].includes(name)
})

function text(node: unknown): string {
  if (node == null) return ''
  if (typeof node === 'string') return node
  if (typeof node === 'number') return String(node)
  if (typeof node === 'object') {
    const o = node as Record<string, unknown>
    if ('__cdata' in o) return text(o.__cdata)
    if ('#text' in o) return text(o['#text'])
  }
  return ''
}

function pick<T>(v: T | T[] | undefined): T | undefined {
  if (Array.isArray(v)) return v[0]
  return v
}

export function parseFeed(raw: string, baseUrl: string): ParsedFeed {
  const trimmed = raw.trim()
  if (trimmed.startsWith('{')) {
    return parseJsonFeed(trimmed, baseUrl)
  }
  const obj = parser.parse(raw) as Record<string, unknown>
  if (obj.rss) return parseRss(obj.rss as Record<string, unknown>, baseUrl)
  if (obj.feed) return parseAtom(obj.feed as Record<string, unknown>, baseUrl)
  if (obj['rdf:RDF']) return parseRdf(obj['rdf:RDF'] as Record<string, unknown>, baseUrl)
  return { items: [] }
}

function parseRss(rss: Record<string, unknown>, baseUrl: string): ParsedFeed {
  const channel = (rss.channel ?? {}) as Record<string, unknown>
  const items = (channel.item ?? []) as Record<string, unknown>[]
  return {
    title: text(channel.title),
    siteUrl: text(channel.link) || baseUrl,
    items: items.map((it) => {
      const content = text(it['content:encoded']) || text(it.description) || text(it.summary)
      const link =
        text(it.link) || text((pick(it.link as unknown) as Record<string, unknown>)?.['@_href'])
      const guid = text(it.guid) || link || text(it.title)
      return {
        guid,
        title: text(it.title) || '(无标题)',
        url: link || undefined,
        author: text(it['dc:creator']) || text(it.author) || undefined,
        content: content || undefined,
        summary: snippet(text(it.description) || content),
        published: toTimestamp(text(it.pubDate) || text(it['dc:date'])),
        image: extractImage(it, content)
      }
    })
  }
}

function parseRdf(rdf: Record<string, unknown>, baseUrl: string): ParsedFeed {
  const channel = (rdf.channel ?? {}) as Record<string, unknown>
  const itemsRaw = rdf.item
  const items = (Array.isArray(itemsRaw) ? itemsRaw : itemsRaw ? [itemsRaw] : []) as Record<
    string,
    unknown
  >[]
  return {
    title: text(channel.title),
    siteUrl: text(channel.link) || baseUrl,
    items: items.map((it) => {
      const content = text(it['content:encoded']) || text(it.description)
      const link = text(it.link)
      return {
        guid: text(it['@_rdf:about']) || link || text(it.title),
        title: text(it.title) || '(无标题)',
        url: link || undefined,
        author: text(it['dc:creator']) || undefined,
        content: content || undefined,
        summary: snippet(text(it.description) || content),
        published: toTimestamp(text(it['dc:date'])),
        image: extractImage(it, content)
      }
    })
  }
}

function parseAtom(feed: Record<string, unknown>, baseUrl: string): ParsedFeed {
  const entries = (feed.entry ?? []) as Record<string, unknown>[]
  const feedLink = atomLink(feed.link)
  return {
    title: text(feed.title),
    siteUrl: feedLink || baseUrl,
    items: entries.map((e) => {
      const content = text(e.content) || text(e.summary)
      const link = atomLink(e.link) || ''
      const author = e.author
        ? text((pick(e.author as unknown) as Record<string, unknown>)?.name)
        : undefined
      return {
        guid: text(e.id) || link || text(e.title),
        title: text(e.title) || '(无标题)',
        url: link || undefined,
        author: author || undefined,
        content: content || undefined,
        summary: snippet(text(e.summary) || content),
        published: toTimestamp(text(e.published) || text(e.updated)),
        image: extractImage(e, content)
      }
    })
  }
}

function atomLink(link: unknown): string {
  if (!link) return ''
  const arr = Array.isArray(link) ? link : [link]
  const rels = arr as Record<string, unknown>[]
  const alt = rels.find((l) => l['@_rel'] === 'alternate') ?? rels.find((l) => !l['@_rel'])
  if (alt) return text(alt['@_href']) || text(alt)
  return text(rels[0]?.['@_href']) || text(rels[0])
}

function extractImage(it: Record<string, unknown>, content: string): string | null {
  const mediaContent = it['media:content'] as Record<string, unknown> | undefined
  if (mediaContent && mediaContent['@_url']) return String(mediaContent['@_url'])
  const mediaThumb = it['media:thumbnail'] as Record<string, unknown> | undefined
  if (mediaThumb && mediaThumb['@_url']) return String(mediaThumb['@_url'])
  const enclosure = it.enclosure as Record<string, unknown> | undefined
  if (enclosure && enclosure['@_url'] && String(enclosure['@_type'] ?? '').startsWith('image'))
    return String(enclosure['@_url'])
  if (content) return firstImage(content)
  return null
}

interface JsonFeedItem {
  id?: string
  url?: string
  title?: string
  content_html?: string
  content_text?: string
  summary?: string
  date_published?: string
  authors?: { name?: string }[]
  author?: { name?: string }
  image?: string
}

function parseJsonFeed(raw: string, baseUrl: string): ParsedFeed {
  const data = JSON.parse(raw) as {
    title?: string
    home_page_url?: string
    items?: JsonFeedItem[]
  }
  const items = data.items ?? []
  return {
    title: data.title,
    siteUrl: data.home_page_url || baseUrl,
    items: items.map((it) => {
      const content = it.content_html || it.content_text || ''
      return {
        guid: it.id || it.url || it.title || '',
        title: it.title || '(无标题)',
        url: it.url ? absoluteUrl(baseUrl, it.url) : undefined,
        author: it.authors?.[0]?.name || it.author?.name || undefined,
        content: content || undefined,
        summary: snippet(it.summary || content),
        published: toTimestamp(it.date_published),
        image: it.image || (content ? firstImage(content) : null)
      }
    })
  }
}
