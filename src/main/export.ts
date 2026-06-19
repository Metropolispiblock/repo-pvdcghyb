import { app, dialog, BrowserWindow, shell } from 'electron'
import { writeFile, unlink, mkdir } from 'fs/promises'
import { join } from 'path'

export type ExportFormat = 'md' | 'html' | 'pdf'

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function inline(s: string): string {
  return escapeHtml(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
}

/** Minimal but solid Markdown → HTML conversion (headings, lists, bold, paragraphs). */
function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const out: string[] = []
  let listType: 'ul' | 'ol' | null = null

  const closeList = (): void => {
    if (listType) {
      out.push(`</${listType}>`)
      listType = null
    }
  }

  for (const raw of lines) {
    const line = raw.trimEnd()
    if (!line.trim()) {
      closeList()
      continue
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/)
    if (h) {
      closeList()
      const level = h[1].length
      out.push(`<h${level}>${inline(h[2])}</h${level}>`)
      continue
    }
    const ol = line.match(/^\d+\.\s+(.*)$/)
    if (ol) {
      if (listType !== 'ol') {
        closeList()
        out.push('<ol>')
        listType = 'ol'
      }
      out.push(`<li>${inline(ol[1])}</li>`)
      continue
    }
    const ul = line.match(/^[-*]\s+(.*)$/)
    if (ul) {
      if (listType !== 'ul') {
        closeList()
        out.push('<ul>')
        listType = 'ul'
      }
      out.push(`<li>${inline(ul[1])}</li>`)
      continue
    }
    closeList()
    out.push(`<p>${inline(line)}</p>`)
  }
  closeList()
  return out.join('\n')
}

export function renderReportHtml(title: string, markdown: string): string {
  const body = markdownToHtml(markdown)
  const date = new Date().toLocaleString('zh-CN')
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
    color: #1f2328; line-height: 1.75; max-width: 820px; margin: 0 auto; padding: 48px 40px; }
  h1 { font-size: 26px; font-weight: 700; margin: 0 0 4px; }
  h2 { font-size: 20px; font-weight: 700; margin: 28px 0 12px; padding-bottom: 6px; border-bottom: 1px solid #e5e7eb; }
  h3 { font-size: 16px; font-weight: 600; margin: 20px 0 8px; }
  h4 { font-size: 14px; font-weight: 600; margin: 16px 0 6px; }
  p { margin: 10px 0; }
  ul, ol { margin: 10px 0; padding-left: 24px; }
  li { margin: 4px 0; }
  code { background: #f3f4f6; padding: 1px 5px; border-radius: 4px; font-size: 0.9em; }
  a { color: #4f46e5; }
  .ch-meta { color: #6b7280; font-size: 13px; margin-bottom: 24px; }
  .ch-footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #e5e7eb;
    color: #9ca3af; font-size: 12px; }
</style>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
<div class="ch-meta">由 知枢 ConsultHub 生成 · ${escapeHtml(date)}</div>
${body}
<div class="ch-footer">本报告由 ConsultHub AI 基于个人阅读数据自动生成。</div>
</body>
</html>`
}

/**
 * Render a standalone, self-contained shareable page for a report. Unlike the
 * plain export it adds a share banner and works as a fully offline HTML file
 * that can be opened in any browser or sent to others.
 */
export function renderShareableReportHtml(title: string, markdown: string, token: string): string {
  const body = markdownToHtml(markdown)
  const date = new Date().toLocaleString('zh-CN')
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)} · 分享</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
    color: #1f2328; line-height: 1.75; margin: 0; background: #f6f7f9; }
  .ch-share-banner { background: linear-gradient(135deg, #4f46e5, #7c3aed); color: #fff;
    padding: 14px 0; text-align: center; font-size: 13px; letter-spacing: 0.02em; }
  .ch-share-banner b { font-weight: 700; }
  .ch-card { max-width: 820px; margin: 24px auto; background: #fff; border-radius: 14px;
    box-shadow: 0 1px 3px rgba(15,23,42,0.08), 0 8px 24px rgba(15,23,42,0.06); padding: 44px 40px; }
  h1 { font-size: 26px; font-weight: 700; margin: 0 0 4px; }
  h2 { font-size: 20px; font-weight: 700; margin: 28px 0 12px; padding-bottom: 6px; border-bottom: 1px solid #e5e7eb; }
  h3 { font-size: 16px; font-weight: 600; margin: 20px 0 8px; }
  h4 { font-size: 14px; font-weight: 600; margin: 16px 0 6px; }
  p { margin: 10px 0; }
  ul, ol { margin: 10px 0; padding-left: 24px; }
  li { margin: 4px 0; }
  code { background: #f3f4f6; padding: 1px 5px; border-radius: 4px; font-size: 0.9em; }
  a { color: #4f46e5; }
  .ch-meta { color: #6b7280; font-size: 13px; margin-bottom: 24px; }
  .ch-footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #e5e7eb;
    color: #9ca3af; font-size: 12px; }
</style>
</head>
<body>
<div class="ch-share-banner">由 <b>知枢 ConsultHub</b> 分享的报告 · 分享编号 ${escapeHtml(token.slice(0, 8))}</div>
<div class="ch-card">
<h1>${escapeHtml(title)}</h1>
<div class="ch-meta">由 知枢 ConsultHub 生成 · ${escapeHtml(date)}</div>
${body}
<div class="ch-footer">本报告由 ConsultHub AI 基于个人阅读数据自动生成，可自由分享。</div>
</div>
</body>
</html>`
}

/**
 * Upload a report to a ConsultHub share server and return the public URL. Opens
 * the URL in the default browser. Throws if the server is unreachable so the
 * caller can fall back to a local export.
 */
export async function shareReportOnline(
  baseUrl: string,
  title: string,
  markdown: string
): Promise<string> {
  const endpoint = `${baseUrl.replace(/\/+$/, '')}/api/share`
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, markdown })
  })
  if (!res.ok) throw new Error(`分享服务器返回 ${res.status}`)
  const data = (await res.json()) as { url?: string }
  if (!data.url) throw new Error('分享服务器未返回链接')
  shell.openExternal(data.url).catch(() => {})
  return data.url
}

/**
 * Generate a real, openable shareable page: write a self-contained HTML file to
 * the user's Downloads folder, open it in the default browser, and return the
 * absolute file path.
 */
export async function createShareableReport(
  title: string,
  markdown: string,
  token: string
): Promise<string> {
  const safeName = (title || 'report').replace(/[\\/:*?"<>|]/g, '_').slice(0, 60)
  const dir = join(app.getPath('downloads'), 'ConsultHub-分享')
  await mkdir(dir, { recursive: true })
  const filePath = join(dir, `${safeName}-${token.slice(0, 8)}.html`)
  await writeFile(filePath, renderShareableReportHtml(title, markdown, token), 'utf-8')
  shell.openPath(filePath).catch(() => {})
  return filePath
}

/**
 * Export a report to disk in the chosen format. Shows a native save dialog and
 * returns the saved file path, or null if the user cancelled.
 */
export async function exportReport(
  title: string,
  markdown: string,
  format: ExportFormat
): Promise<string | null> {
  const safeName = (title || 'report').replace(/[\\/:*?"<>|]/g, '_').slice(0, 80)
  const filterMap: Record<ExportFormat, Electron.FileFilter> = {
    md: { name: 'Markdown', extensions: ['md'] },
    html: { name: 'HTML', extensions: ['html'] },
    pdf: { name: 'PDF', extensions: ['pdf'] }
  }
  const result = await dialog.showSaveDialog({
    title: '导出报告',
    defaultPath: `${safeName}.${format}`,
    filters: [filterMap[format]]
  })
  if (result.canceled || !result.filePath) return null
  const filePath = result.filePath

  if (format === 'md') {
    await writeFile(filePath, markdown, 'utf-8')
    return filePath
  }

  const html = renderReportHtml(title, markdown)
  if (format === 'html') {
    await writeFile(filePath, html, 'utf-8')
    return filePath
  }

  // PDF: render the HTML in an offscreen window and print to PDF.
  const tmpHtml = join(app.getPath('temp'), `consulthub-report-${Date.now()}.html`)
  await writeFile(tmpHtml, html, 'utf-8')
  const win = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: false, offscreen: true }
  })
  try {
    await win.loadFile(tmpHtml)
    const pdf = await win.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4'
    })
    await writeFile(filePath, pdf)
  } finally {
    win.destroy()
    unlink(tmpHtml).catch(() => {})
  }
  return filePath
}
