import { Feed } from '../../shared/types'
import { fetchJson } from '../net'
import { ParsedFeed } from './feedparser'

interface HnHit {
  objectID: string
  title?: string
  story_title?: string
  url?: string
  story_url?: string
  author?: string
  created_at_i?: number
  points?: number
  num_comments?: number
}

// Hacker News via the Algolia API. config: { mode: 'front_page' | 'search', query?, minPoints? }
export async function fetchHackerNews(feed: Feed): Promise<ParsedFeed> {
  const cfg = feed.config as { mode?: string; query?: string; minPoints?: number }
  const mode = cfg.mode || 'front_page'
  let url: string
  if (mode === 'search' && cfg.query) {
    url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(cfg.query)}&tags=story`
  } else {
    url = 'https://hn.algolia.com/api/v1/search?tags=front_page'
  }
  const data = await fetchJson<{ hits: HnHit[] }>(url)
  const minPoints = cfg.minPoints ?? 0
  const items = data.hits
    .filter((h) => (h.points ?? 0) >= minPoints)
    .map((h) => {
      const title = h.title || h.story_title || '(无标题)'
      const link = h.url || h.story_url || `https://news.ycombinator.com/item?id=${h.objectID}`
      const discussion = `https://news.ycombinator.com/item?id=${h.objectID}`
      return {
        guid: h.objectID,
        title,
        url: link,
        author: h.author,
        content: `<p><a href="${link}">${title}</a></p><p>${h.points ?? 0} points · <a href="${discussion}">${h.num_comments ?? 0} comments</a></p>`,
        summary: `${h.points ?? 0} points · ${h.num_comments ?? 0} comments`,
        published: h.created_at_i ? h.created_at_i * 1000 : null,
        image: null
      }
    })
  return { title: 'Hacker News', siteUrl: 'https://news.ycombinator.com', items }
}
