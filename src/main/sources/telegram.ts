import { Feed } from '../../shared/types'
import { fetchText } from '../net'
import { parseHTML } from 'linkedom'
import { sha1, snippet } from '../util'
import { ParsedFeed, RawItem } from './feedparser'

/**
 * Telegram 公开频道抓取器
 * 支持通过 t.me/s/<channel> 页面抓取公开频道的最新消息
 * 也支持通过 RSSHub 等第三方服务获取
 *
 * config: { channel, mode?: 'web' | 'rsshub' }
 */
export async function fetchTelegram(feed: Feed): Promise<ParsedFeed> {
  const cfg = feed.config as {
    channel?: string
    mode?: 'web' | 'rsshub'
  }

  const channel = cfg.channel || ''
  if (!channel) {
    return { title: feed.title || 'Telegram', siteUrl: '', items: [] }
  }

  const mode = cfg.mode || 'web'

  if (mode === 'rsshub') {
    // Via RSSHub instance
    const { parseFeed } = await import('./feedparser')
    const url = feed.url || `https://rsshub.app/telegram/channel/${channel}`
    try {
      const raw = await fetchText(url)
      return parseFeed(raw, url)
    } catch {
      return { title: `Telegram: ${channel}`, siteUrl: `https://t.me/${channel}`, items: [] }
    }
  }

  // Direct web scraping via t.me/s/<channel>
  const url = `https://t.me/s/${channel}`
  try {
    const html = await fetchText(url)
    const { document } = parseHTML(html)
    const items: RawItem[] = []

    const messages = Array.from(
      document.querySelectorAll('.tgme_widget_message_wrap')
    )

    for (const msg of messages.slice(-40)) {
      const textEl = msg.querySelector('.tgme_widget_message_text')
      const dateEl = msg.querySelector('time')
      const linkEl = msg.querySelector('.tgme_widget_message_date')

      const text = (textEl?.textContent || '').trim()
      if (!text) continue

      const href = (linkEl as unknown as { getAttribute(name: string): string | null })?.getAttribute('href') || ''
      const dateStr = (dateEl as unknown as { getAttribute(name: string): string | null })?.getAttribute('datetime') || ''
      const published = dateStr ? new Date(dateStr).getTime() : null
      const msgId = href.split('/').pop() || sha1(text)

      // Check for images
      const imgEl = msg.querySelector('.tgme_widget_message_photo_wrap')
      const imgStyle = (imgEl as unknown as { getAttribute(name: string): string | null })?.getAttribute('style') || ''
      const imgMatch = imgStyle.match(/url\('([^']+)'\)/)
      const image = imgMatch ? imgMatch[1] : null

      items.push({
        guid: `tg_${channel}_${msgId}`,
        title: text.length > 80 ? text.slice(0, 80) + '…' : text,
        url: href || `https://t.me/${channel}/${msgId}`,
        content: text,
        summary: snippet(text),
        published,
        image
      })
    }

    return {
      title: feed.title || `Telegram: @${channel}`,
      siteUrl: url,
      items: items.reverse() // newest first
    }
  } catch {
    return { title: `Telegram: @${channel}`, siteUrl: url, items: [] }
  }
}

/**
 * 解析 Telegram 频道 URL
 */
export function resolveTelegramUrl(cfg: Record<string, unknown>): string {
  const channel = String(cfg.channel || '')
  const mode = String(cfg.mode || 'web')
  if (mode === 'rsshub') {
    return `https://rsshub.app/telegram/channel/${channel}`
  }
  return `https://t.me/s/${channel}`
}
