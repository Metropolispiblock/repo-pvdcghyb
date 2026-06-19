import { Feed } from '../../shared/types'
import { fetchText } from '../net'
import { parseHTML } from 'linkedom'
import { sha1, snippet, stripHtml } from '../util'
import { ParsedFeed, RawItem } from './feedparser'
import { getDb } from '../db'

/**
 * 网页变更监控
 * 定期抓取指定页面的特定区域，检测内容变化并生成"更新"文章
 * 适用于：政府公告、公司动态、价格监控等无 RSS 的网站
 *
 * config: {
 *   selector?: string       // CSS 选择器，监控页面的某个区域
 *   diffMode?: 'full' | 'text'  // 全文对比 or 纯文本对比
 *   threshold?: number      // 变化阈值百分比 (0-100), 默认 5
 * }
 */
export async function fetchPageWatch(feed: Feed): Promise<ParsedFeed> {
  const cfg = feed.config as {
    selector?: string
    diffMode?: 'full' | 'text'
    threshold?: number
  }

  const url = feed.url
  if (!url) {
    return { title: feed.title || '网页监控', siteUrl: '', items: [] }
  }

  try {
    const html = await fetchText(url)
    const { document } = parseHTML(html)

    // Extract target content
    let content: string
    if (cfg.selector) {
      const el = document.querySelector(cfg.selector)
      content = cfg.diffMode === 'full'
        ? (el?.innerHTML || '')
        : (el?.textContent || '').trim()
    } else {
      const body = document.querySelector('body')
      content = cfg.diffMode === 'full'
        ? (body?.innerHTML || '')
        : (body?.textContent || '').trim()
    }

    // Compare with stored snapshot
    const db = getDb()
    const snap = db
      .prepare('SELECT content, fetched_at FROM page_snapshots WHERE feed_id = ? ORDER BY fetched_at DESC LIMIT 1')
      .get(feed.id) as { content: string; fetched_at: number } | undefined

    const contentHash = sha1(content)
    const now = Date.now()

    // Store new snapshot
    db.prepare('INSERT INTO page_snapshots(feed_id, content, content_hash, fetched_at) VALUES (?, ?, ?, ?)')
      .run(feed.id, content, contentHash, now)

    // Cleanup old snapshots (keep last 50)
    db.prepare(
      'DELETE FROM page_snapshots WHERE feed_id = ? AND id NOT IN (SELECT id FROM page_snapshots WHERE feed_id = ? ORDER BY fetched_at DESC LIMIT 50)'
    ).run(feed.id, feed.id)

    const items: RawItem[] = []

    if (snap) {
      const oldContent = snap.content
      const threshold = cfg.threshold ?? 5

      // Calculate change percentage
      const changePercent = calcChangePercent(oldContent, content)

      if (changePercent >= threshold) {
        // Generate diff summary
        const changes = generateDiffSummary(oldContent, content)
        const title = `[变更 ${changePercent.toFixed(0)}%] ${feed.title || '页面更新'}`

        items.push({
          guid: `pagewatch_${feed.id}_${contentHash}`,
          title,
          url,
          content: formatDiffHtml(changes, url),
          summary: snippet(changes.join(' ')),
          published: now,
          image: null
        })
      }
    } else {
      // First snapshot — generate initial entry
      const textContent = stripHtml(content).slice(0, 500)
      items.push({
        guid: `pagewatch_${feed.id}_initial`,
        title: `[首次快照] ${feed.title || url}`,
        url,
        content: `<p>已建立首次快照，后续变更将被检测并通知。</p><p>当前内容摘要：${snippet(textContent)}</p>`,
        summary: '已建立首次快照，后续变更将被检测',
        published: now,
        image: null
      })
    }

    return {
      title: feed.title || `监控: ${url}`,
      siteUrl: url,
      items
    }
  } catch {
    return {
      title: feed.title || '网页监控',
      siteUrl: url,
      items: []
    }
  }
}

/**
 * 计算文本变化百分比
 */
function calcChangePercent(oldText: string, newText: string): number {
  if (!oldText && !newText) return 0
  if (!oldText || !newText) return 100

  const oldLines = oldText.split('\n').filter(Boolean)
  const newLines = newText.split('\n').filter(Boolean)
  const oldSet = new Set(oldLines)
  const newSet = new Set(newLines)

  let added = 0
  let removed = 0
  for (const line of newLines) {
    if (!oldSet.has(line)) added++
  }
  for (const line of oldLines) {
    if (!newSet.has(line)) removed++
  }

  const total = Math.max(oldLines.length, newLines.length, 1)
  return ((added + removed) / total) * 50 // normalize to percentage
}

/**
 * 生成变更摘要
 */
function generateDiffSummary(oldText: string, newText: string): string[] {
  const oldLines = oldText.split('\n').filter(Boolean)
  const newLines = newText.split('\n').filter(Boolean)
  const oldSet = new Set(oldLines)
  const newSet = new Set(newLines)

  const changes: string[] = []

  // Find added content
  const added = newLines.filter((l) => !oldSet.has(l))
  if (added.length > 0) {
    changes.push(`新增 ${added.length} 处内容`)
    for (const line of added.slice(0, 5)) {
      changes.push(`+ ${line.slice(0, 100)}`)
    }
    if (added.length > 5) {
      changes.push(`...及其他 ${added.length - 5} 处`)
    }
  }

  // Find removed content
  const removed = oldLines.filter((l) => !newSet.has(l))
  if (removed.length > 0) {
    changes.push(`删除 ${removed.length} 处内容`)
    for (const line of removed.slice(0, 3)) {
      changes.push(`- ${line.slice(0, 100)}`)
    }
  }

  return changes.length ? changes : ['页面有细微变化']
}

/**
 * 格式化 diff HTML
 */
function formatDiffHtml(changes: string[], url: string): string {
  const lines = changes.map((c) => {
    if (c.startsWith('+ ')) {
      return `<li style="color: green;">➕ ${c.slice(2)}</li>`
    } else if (c.startsWith('- ')) {
      return `<li style="color: red;">➖ ${c.slice(2)}</li>`
    }
    return `<li>${c}</li>`
  })
  return `<h4>页面变更检测</h4><ul>${lines.join('')}</ul><p><a href="${url}">查看原始页面</a></p>`
}


