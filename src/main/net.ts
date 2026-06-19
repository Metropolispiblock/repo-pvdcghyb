import { getSettings } from './settings'

export interface FetchOptions {
  timeoutMs?: number
  headers?: Record<string, string>
  method?: string
  body?: string
}

let proxyDispatcher: unknown = null
let proxyUrlCache = ''

async function getDispatcher(proxyUrl: string): Promise<unknown> {
  if (!proxyUrl) return undefined
  if (proxyUrl === proxyUrlCache && proxyDispatcher) return proxyDispatcher
  try {
    const spec = 'undici'
    const undici = (await import(spec)) as { ProxyAgent: new (url: string) => unknown }
    proxyDispatcher = new undici.ProxyAgent(proxyUrl)
    proxyUrlCache = proxyUrl
    return proxyDispatcher
  } catch {
    return undefined
  }
}

export async function fetchText(url: string, opts: FetchOptions = {}): Promise<string> {
  const res = await rawFetch(url, opts)
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  return await res.text()
}

export async function fetchJson<T = unknown>(url: string, opts: FetchOptions = {}): Promise<T> {
  const res = await rawFetch(url, {
    ...opts,
    headers: { Accept: 'application/json', ...opts.headers }
  })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  return (await res.json()) as T
}

export async function rawFetch(url: string, opts: FetchOptions = {}): Promise<Response> {
  const settings = getSettings()
  const timeoutMs = opts.timeoutMs ?? settings.requestTimeout * 1000
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const dispatcher = await getDispatcher(settings.proxyUrl)
    const init: RequestInit & { dispatcher?: unknown } = {
      method: opts.method ?? 'GET',
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': settings.userAgent,
        ...opts.headers
      },
      body: opts.body
    }
    if (dispatcher) init.dispatcher = dispatcher
    return await fetch(url, init as RequestInit)
  } finally {
    clearTimeout(timer)
  }
}
