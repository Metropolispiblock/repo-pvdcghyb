#!/usr/bin/env node
// ConsultHub share server — a minimal, zero-dependency Node server that hosts
// shared reports as real online pages.
//
//   POST /api/share  { title, markdown }  -> { id, url }
//   GET  /s/:id                            -> rendered HTML share page
//   GET  /                                 -> health page
//
// Storage is a flat directory of JSON files (DATA_DIR, default ./data), so the
// server has no external dependencies and can be deployed with just `node`.
//
// Env:
//   PORT             listen port (default 8787)
//   DATA_DIR         storage directory (default <server>/data)
//   PUBLIC_BASE_URL  base URL used in returned links (default derived from request)

import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT || 8787)
const DATA_DIR = process.env.DATA_DIR || join(__dirname, 'data')
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || '').replace(/\/+$/, '')
const MAX_BODY = 2 * 1024 * 1024 // 2 MB

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function inline(s) {
  return escapeHtml(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>')
}

// Minimal Markdown -> HTML (headings, lists, bold, paragraphs).
function markdownToHtml(md) {
  const lines = String(md).replace(/\r\n/g, '\n').split('\n')
  const out = []
  let listType = null
  const closeList = () => {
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
      out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`)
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

function renderPage(title, markdown, id, createdAt) {
  const body = markdownToHtml(markdown)
  const date = new Date(createdAt || Date.now()).toLocaleString('zh-CN')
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
<div class="ch-share-banner">由 <b>知枢 ConsultHub</b> 分享的报告 · 分享编号 ${escapeHtml(String(id).slice(0, 8))}</div>
<div class="ch-card">
<h1>${escapeHtml(title)}</h1>
<div class="ch-meta">由 知枢 ConsultHub 生成 · ${escapeHtml(date)}</div>
${body}
<div class="ch-footer">本报告由 ConsultHub AI 基于个人阅读数据自动生成，可自由分享。</div>
</div>
</body>
</html>`
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    ...headers
  })
  res.end(body)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (c) => {
      size += c.length
      if (size > MAX_BODY) {
        reject(new Error('payload too large'))
        req.destroy()
        return
      }
      chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')))
    req.on('error', reject)
  })
}

function baseUrl(req) {
  if (PUBLIC_BASE_URL) return PUBLIC_BASE_URL
  const proto = req.headers['x-forwarded-proto'] || 'http'
  const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`
  return `${proto}://${host}`
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`)
    const path = url.pathname

    if (req.method === 'OPTIONS') return send(res, 204, '')

    if (req.method === 'GET' && path === '/') {
      return send(res, 200, '<h1>ConsultHub Share Server</h1><p>POST /api/share · GET /s/:id</p>', {
        'Content-Type': 'text/html; charset=utf-8'
      })
    }

    if (req.method === 'POST' && path === '/api/share') {
      const raw = await readBody(req)
      let data
      try {
        data = JSON.parse(raw)
      } catch {
        return send(res, 400, JSON.stringify({ error: 'invalid JSON' }), {
          'Content-Type': 'application/json'
        })
      }
      const title = typeof data.title === 'string' ? data.title : '未命名报告'
      const markdown = typeof data.markdown === 'string' ? data.markdown : ''
      if (!markdown.trim()) {
        return send(res, 400, JSON.stringify({ error: 'markdown required' }), {
          'Content-Type': 'application/json'
        })
      }
      const id = randomBytes(8).toString('hex')
      const record = { id, title, markdown, createdAt: Date.now() }
      await mkdir(DATA_DIR, { recursive: true })
      await writeFile(join(DATA_DIR, `${id}.json`), JSON.stringify(record), 'utf-8')
      const shareUrl = `${baseUrl(req)}/s/${id}`
      return send(res, 200, JSON.stringify({ id, url: shareUrl }), {
        'Content-Type': 'application/json'
      })
    }

    const m = path.match(/^\/s\/([a-f0-9]{4,64})$/)
    if (req.method === 'GET' && m) {
      const file = join(DATA_DIR, `${m[1]}.json`)
      if (!existsSync(file)) {
        return send(res, 404, '<h1>404 · 分享不存在或已过期</h1>', {
          'Content-Type': 'text/html; charset=utf-8'
        })
      }
      const rec = JSON.parse(await readFile(file, 'utf-8'))
      return send(res, 200, renderPage(rec.title, rec.markdown, rec.id, rec.createdAt), {
        'Content-Type': 'text/html; charset=utf-8'
      })
    }

    return send(res, 404, JSON.stringify({ error: 'not found' }), {
      'Content-Type': 'application/json'
    })
  } catch (e) {
    send(res, 500, JSON.stringify({ error: String(e?.message || e) }), {
      'Content-Type': 'application/json'
    })
  }
})

server.listen(PORT, () => {
  console.log(`ConsultHub share server listening on http://localhost:${PORT}`)
  console.log(`  data dir: ${DATA_DIR}`)
  if (PUBLIC_BASE_URL) console.log(`  public base: ${PUBLIC_BASE_URL}`)
})
