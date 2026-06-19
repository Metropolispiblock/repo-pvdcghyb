import { Feed } from '../../shared/types'
import { sha1, snippet, stripHtml } from '../util'
import { ParsedFeed, RawItem } from './feedparser'
import * as net from 'net'
import * as tls from 'tls'

/**
 * Newsletter 邮件订阅器
 * 通过 IMAP 协议连接邮箱，读取指定文件夹的新邮件
 * 适用于：Newsletter 订阅、邮件通知等
 *
 * config: {
 *   host: string        // IMAP 服务器地址
 *   port?: number       // 端口，默认 993 (SSL)
 *   user: string        // 用户名/邮箱
 *   password: string    // 密码/应用密码
 *   folder?: string     // 文件夹，默认 INBOX
 *   filter?: string     // 搜索过滤 (FROM/SUBJECT 关键词)
 *   ssl?: boolean       // 是否 SSL，默认 true
 *   maxMessages?: number // 最多拉取条数，默认 20
 * }
 */
export async function fetchEmail(feed: Feed): Promise<ParsedFeed> {
  const cfg = feed.config as {
    host?: string
    port?: number
    user?: string
    password?: string
    folder?: string
    filter?: string
    ssl?: boolean
    maxMessages?: number
  }

  const host = cfg.host || ''
  const user = cfg.user || ''
  const password = cfg.password || ''

  if (!host || !user || !password) {
    return {
      title: feed.title || 'Newsletter',
      siteUrl: '',
      items: []
    }
  }

  const port = cfg.port || 993
  const folder = cfg.folder || 'INBOX'
  const useSsl = cfg.ssl !== false
  const maxMessages = cfg.maxMessages || 20
  const filter = cfg.filter || ''

  try {
    const messages = await fetchImapMessages({
      host,
      port,
      user,
      password,
      folder,
      filter,
      ssl: useSsl,
      maxMessages
    })

    const items: RawItem[] = messages.map((msg) => ({
      guid: msg.messageId || sha1(msg.subject + msg.date),
      title: msg.subject || '(无主题)',
      url: undefined,
      author: msg.from,
      content: msg.html || msg.text || '',
      summary: snippet(stripHtml(msg.html || msg.text || msg.subject)),
      published: msg.date ? new Date(msg.date).getTime() : null,
      image: null
    }))

    return {
      title: feed.title || `Newsletter: ${user}`,
      siteUrl: `imap://${host}`,
      items
    }
  } catch {
    return {
      title: feed.title || 'Newsletter',
      siteUrl: '',
      items: []
    }
  }
}

interface ImapConfig {
  host: string
  port: number
  user: string
  password: string
  folder: string
  filter: string
  ssl: boolean
  maxMessages: number
}

interface EmailMessage {
  messageId: string
  subject: string
  from: string
  date: string
  text: string
  html: string
}

/**
 * 简易 IMAP 客户端 - 获取邮件
 * 使用纯 TCP/TLS 连接实现基本 IMAP 协议
 */
async function fetchImapMessages(config: ImapConfig): Promise<EmailMessage[]> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.destroy()
      reject(new Error('IMAP connection timeout'))
    }, 30000)

    let socket: net.Socket | tls.TLSSocket
    let buffer = ''
    let commandId = 0
    let state: 'greeting' | 'login' | 'select' | 'search' | 'fetch' | 'done' = 'greeting'
    const messages: EmailMessage[] = []
    let uidList: string[] = []
    let currentMsg: Partial<EmailMessage> = {}
    let fetchingBody = false
    let bodyBuffer = ''
    let bodyBytesLeft = 0

    function send(cmd: string): string {
      commandId++
      const tag = `A${commandId}`
      socket.write(`${tag} ${cmd}\r\n`)
      return tag
    }

    function handleData(data: string): void {
      buffer += data

      // Process complete lines
      while (buffer.includes('\r\n')) {
        const lineEnd = buffer.indexOf('\r\n')
        const line = buffer.slice(0, lineEnd)
        buffer = buffer.slice(lineEnd + 2)
        processLine(line)
      }
    }

    function processLine(line: string): void {
      if (state === 'greeting' && line.startsWith('* OK')) {
        state = 'login'
        send(`LOGIN "${config.user}" "${config.password}"`)
        return
      }

      if (state === 'login' && line.match(/^A\d+ OK/)) {
        state = 'select'
        send(`SELECT "${config.folder}"`)
        return
      }

      if (state === 'select' && line.match(/^A\d+ OK/)) {
        state = 'search'
        const searchCmd = config.filter
          ? `SEARCH ${config.filter}`
          : 'SEARCH ALL'
        send(searchCmd)
        return
      }

      if (state === 'search') {
        if (line.startsWith('* SEARCH')) {
          const uids = line.replace('* SEARCH', '').trim().split(/\s+/).filter(Boolean)
          // Take the latest N messages
          uidList = uids.slice(-config.maxMessages)
        }
        if (line.match(/^A\d+ OK/)) {
          if (uidList.length === 0) {
            state = 'done'
            send('LOGOUT')
            return
          }
          state = 'fetch'
          const range = uidList.join(',')
          send(`FETCH ${range} (BODY[HEADER.FIELDS (FROM SUBJECT DATE MESSAGE-ID)] BODY[TEXT])`)
          return
        }
      }

      if (state === 'fetch') {
        // Parse FETCH responses
        if (line.startsWith('* ') && line.includes('FETCH')) {
          if (currentMsg.subject) {
            messages.push(currentMsg as EmailMessage)
          }
          currentMsg = { messageId: '', subject: '', from: '', date: '', text: '', html: '' }
        }

        // Parse headers
        const fromMatch = line.match(/^From:\s*(.+)/i)
        if (fromMatch) currentMsg.from = fromMatch[1].trim()

        const subjectMatch = line.match(/^Subject:\s*(.+)/i)
        if (subjectMatch) currentMsg.subject = decodeEmailSubject(subjectMatch[1].trim())

        const dateMatch = line.match(/^Date:\s*(.+)/i)
        if (dateMatch) currentMsg.date = dateMatch[1].trim()

        const msgIdMatch = line.match(/^Message-ID:\s*(.+)/i)
        if (msgIdMatch) currentMsg.messageId = msgIdMatch[1].trim()

        // Detect body content
        if (line.includes('BODY[TEXT]') && line.includes('{')) {
          const sizeMatch = line.match(/\{(\d+)\}/)
          if (sizeMatch) {
            bodyBytesLeft = parseInt(sizeMatch[1])
            fetchingBody = true
            bodyBuffer = ''
          }
        }

        if (fetchingBody && !line.includes('BODY[TEXT]')) {
          bodyBuffer += line + '\n'
          bodyBytesLeft -= Buffer.byteLength(line + '\r\n')
          if (bodyBytesLeft <= 0) {
            fetchingBody = false
            if (bodyBuffer.includes('<html') || bodyBuffer.includes('<div')) {
              currentMsg.html = bodyBuffer
            } else {
              currentMsg.text = bodyBuffer
            }
          }
        }

        if (line.match(/^A\d+ OK/)) {
          if (currentMsg.subject) {
            messages.push(currentMsg as EmailMessage)
          }
          state = 'done'
          send('LOGOUT')
        }
      }

      if (state === 'done' && line.match(/^A\d+ OK|^\* BYE/)) {
        clearTimeout(timeout)
        socket.destroy()
        resolve(messages)
      }
    }

    // Handle auth/connection errors
    function handleError(err: Error): void {
      clearTimeout(timeout)
      reject(err)
    }

    if (config.ssl) {
      socket = tls.connect({ host: config.host, port: config.port, rejectUnauthorized: false }, () => {
        // connected
      })
    } else {
      socket = net.connect({ host: config.host, port: config.port }, () => {
        // connected
      })
    }

    socket.setEncoding('utf8')
    socket.on('data', handleData)
    socket.on('error', handleError)
    socket.on('close', () => {
      clearTimeout(timeout)
      resolve(messages)
    })
  })
}

/**
 * 解码邮件主题（处理 =?UTF-8?B?...?= 编码）
 */
function decodeEmailSubject(subject: string): string {
  return subject.replace(/=\?([^?]+)\?([BQ])\?([^?]+)\?=/gi, (_, _charset, encoding, encoded) => {
    try {
      if (encoding.toUpperCase() === 'B') {
        return Buffer.from(encoded, 'base64').toString('utf8')
      } else {
        // Quoted-printable
        return encoded.replace(/=([0-9A-F]{2})/g, (_m: string, hex: string) =>
          String.fromCharCode(parseInt(hex, 16))
        )
      }
    } catch {
      return encoded
    }
  })
}


