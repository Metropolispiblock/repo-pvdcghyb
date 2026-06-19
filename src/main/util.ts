import { createHash } from 'crypto'

export function sha1(input: string): string {
  return createHash('sha1').update(input).digest('hex')
}

export function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

export function snippet(text: string, max = 280): string {
  const clean = stripHtml(text)
  return clean.length > max ? clean.slice(0, max).trimEnd() + '…' : clean
}

export function firstImage(html: string): string | null {
  const m = html.match(/<img[^>]+src=["']([^"']+)["']/i)
  return m ? m[1] : null
}

export function toTimestamp(value: string | number | undefined | null): number | null {
  if (value == null || value === '') return null
  if (typeof value === 'number') return value
  const t = Date.parse(value)
  return Number.isNaN(t) ? null : t
}

export function absoluteUrl(base: string, href: string): string {
  try {
    return new URL(href, base).toString()
  } catch {
    return href
  }
}

export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}
