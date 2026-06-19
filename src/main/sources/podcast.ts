import { Feed } from '../../shared/types'
import { fetchText } from '../net'
import { parseHTML } from 'linkedom'
import { snippet } from '../util'
import { ParsedFeed, RawItem } from './feedparser'

/**
 * Podcast 播客订阅器
 * 解析播客 RSS Feed，提取音频信息和节目笔记
 * 相比普通 RSS 额外提取：duration, enclosure (音频URL), episode number, season
 *
 * config: {
 *   showNotes?: boolean  // 是否在正文中包含完整 show notes
 *   maxEpisodes?: number // 最多显示几集，默认 30
 * }
 */
export async function fetchPodcast(feed: Feed): Promise<ParsedFeed> {
  const cfg = feed.config as {
    showNotes?: boolean
    maxEpisodes?: number
  }

  const url = feed.url
  if (!url) {
    return { title: feed.title || 'Podcast', siteUrl: '', items: [] }
  }

  try {
    const xml = await fetchText(url)
    return parsePodcastFeed(xml, url, cfg)
  } catch {
    return { title: feed.title || 'Podcast', siteUrl: url, items: [] }
  }
}

/**
 * 解析播客 RSS XML
 */
function parsePodcastFeed(
  xml: string,
  feedUrl: string,
  cfg: { showNotes?: boolean; maxEpisodes?: number }
): ParsedFeed {
  const { document } = parseHTML(`<xml>${xml}</xml>`)
  const maxEpisodes = cfg.maxEpisodes || 30
  const showNotes = cfg.showNotes !== false

  // Channel info
  const channel = document.querySelector('channel')
  const feedTitle = channel?.querySelector('title')?.textContent || 'Podcast'
  const siteUrl = channel?.querySelector('link')?.textContent || feedUrl
  const feedImage =
    channel?.querySelector('image url')?.textContent ||
    channel?.querySelector('itunes\\:image, image')?.getAttribute('href') ||
    null

  // Parse episodes
  const itemNodes = Array.from(document.querySelectorAll('item'))
  const items: RawItem[] = []

  for (const node of itemNodes.slice(0, maxEpisodes)) {
    const title = node.querySelector('title')?.textContent || '(无标题)'
    const guid =
      node.querySelector('guid')?.textContent || title
    const link = node.querySelector('link')?.textContent || feedUrl
    const pubDate = node.querySelector('pubDate')?.textContent || ''
    const description =
      node.querySelector('description')?.textContent ||
      node.querySelector('content\\:encoded')?.textContent ||
      ''

    // Podcast-specific fields
    const enclosure = node.querySelector('enclosure')
    const audioUrl = enclosure?.getAttribute('url') || ''
    const audioType = enclosure?.getAttribute('type') || 'audio/mpeg'
    const audioSize = enclosure?.getAttribute('length') || '0'

    const duration =
      node.querySelector('itunes\\:duration')?.textContent || ''
    const episode =
      node.querySelector('itunes\\:episode')?.textContent || ''
    const season =
      node.querySelector('itunes\\:season')?.textContent || ''
    const episodeImage =
      node.querySelector('itunes\\:image')?.getAttribute('href') || feedImage

    // Build rich content with audio player
    let content = ''
    if (audioUrl) {
      content += `<div class="podcast-player" data-audio="${audioUrl}" data-type="${audioType}">
        <audio controls preload="none" style="width:100%">
          <source src="${audioUrl}" type="${audioType}">
        </audio>
      </div>`
    }

    // Episode metadata
    const meta: string[] = []
    if (season && episode) meta.push(`S${season}E${episode}`)
    else if (episode) meta.push(`第 ${episode} 期`)
    if (duration) meta.push(`时长: ${formatDuration(duration)}`)
    if (audioSize && audioSize !== '0') meta.push(`${(parseInt(audioSize) / 1024 / 1024).toFixed(1)} MB`)

    if (meta.length) {
      content += `<p class="podcast-meta" style="color: #666; font-size: 0.9em;">🎙️ ${meta.join(' · ')}</p>`
    }

    if (showNotes && description) {
      content += `<div class="podcast-notes">${description}</div>`
    }

    items.push({
      guid,
      title: episode ? `[E${episode}] ${title}` : title,
      url: link || audioUrl,
      author: node.querySelector('itunes\\:author, author')?.textContent || undefined,
      content,
      summary: snippet(description.replace(/<[^>]+>/g, '') || title),
      published: pubDate ? new Date(pubDate).getTime() || null : null,
      image: episodeImage
    })
  }

  return { title: feedTitle, siteUrl, items }
}

/**
 * 格式化时长 (支持 HH:MM:SS 和纯秒数)
 */
function formatDuration(raw: string): string {
  // Already formatted as HH:MM:SS or MM:SS
  if (raw.includes(':')) return raw

  // Pure seconds
  const secs = parseInt(raw)
  if (isNaN(secs)) return raw

  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  const s = secs % 60

  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  return `${m}:${s.toString().padStart(2, '0')}`
}

/**
 * 解析 Podcast URL（不需要特殊转换，直接用原 URL）
 */
export function resolvePodcastUrl(_cfg: Record<string, unknown>, rawUrl: string): string {
  return rawUrl
}
