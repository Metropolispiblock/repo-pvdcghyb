import { useState } from 'react'
import { useStore } from '../store'
import { Header, Empty } from './ui'
import { inp } from '../styles'

export default function MonitorPanel(): JSX.Element {
  const { monitors, createMonitor, removeMonitor, runMonitor, setPanel } = useStore()
  const [name, setName] = useState('')
  const [type, setType] = useState<'keyword' | 'page'>('keyword')
  const [query, setQuery] = useState('')
  const [url, setUrl] = useState('')
  const [selector, setSelector] = useState('')
  const [interval, setInterval] = useState(30)

  const add = (): void => {
    if (!name.trim()) return
    if (type === 'keyword') {
      if (!query.trim()) return
      createMonitor({
        name: name.trim(),
        type: 'keyword',
        config: { query: query.trim() },
        interval,
        enabled: 1
      })
    } else {
      if (!url.trim()) return
      createMonitor({
        name: name.trim(),
        type: 'page',
        config: { url: url.trim(), selector: selector.trim() || undefined },
        interval,
        enabled: 1
      })
    }
    setName('')
    setQuery('')
    setUrl('')
    setSelector('')
  }

  return (
    <div className="h-full overflow-y-auto" style={{ background: 'var(--color-bg)' }}>
      <Header
        title="主动监听"
        subtitle="关键词新闻监听 + 网页变更检测，命中即入库"
        icon="ri-notification-3-line"
        onClose={() => setPanel('reader')}
      />
      <div className="ch-panel-pad max-w-2xl">
        <div className="ch-card p-5 mb-6 space-y-3">
          <div className="text-sm font-semibold">新建监听</div>
          <div className="ch-seg" style={{ width: 'fit-content' }}>
            <button
              className="ch-seg-item"
              data-active={type === 'keyword'}
              onClick={() => setType('keyword')}
            >
              <i className="ri-search-eye-line" /> 关键词
            </button>
            <button
              className="ch-seg-item"
              data-active={type === 'page'}
              onClick={() => setType('page')}
            >
              <i className="ri-window-line" /> 网页变更
            </button>
          </div>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={type === 'keyword' ? '监听名称，如：英伟达动态' : '监听名称，如：官网公告'}
            style={inp}
          />
          {type === 'keyword' ? (
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="关键词，如：NVIDIA OR 英伟达"
              style={inp}
            />
          ) : (
            <>
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="页面地址，如：https://example.com/news"
                style={inp}
              />
              <input
                value={selector}
                onChange={(e) => setSelector(e.target.value)}
                placeholder="可选 CSS 选择器，如：.news-list（留空则比对整页）"
                style={inp}
              />
            </>
          )}
          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
              每
            </span>
            <input
              type="number"
              value={interval}
              onChange={(e) => setInterval(Number(e.target.value))}
              style={{ ...inp, width: 80 }}
            />
            <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
              分钟
            </span>
            <div className="flex-1" />
            <button onClick={add} className="ch-btn ch-btn-primary">
              <i className="ri-add-line" /> 添加监听
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {monitors.length === 0 && (
            <Empty icon="ri-eye-line" text="暂无监听，添加关键词开始主动追踪" />
          )}
          {monitors.map((m) => (
            <div key={m.id} className="ch-card flex items-center gap-3 p-3.5">
              <span
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0"
                style={{ background: 'var(--color-accent-soft)', color: 'var(--color-accent)' }}
              >
                <i className={m.type === 'page' ? 'ri-window-line' : 'ri-eye-2-line'} />
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">
                  {m.name}
                  <span
                    className="ch-badge ml-2"
                    style={{ background: 'var(--color-bg)', fontWeight: 400 }}
                  >
                    {m.type === 'page' ? '网页' : '关键词'}
                  </span>
                </div>
                <div className="text-xs truncate" style={{ color: 'var(--color-text-tertiary)' }}>
                  {String(m.config.query ?? m.config.url ?? '')} · 每 {m.interval} 分钟{' '}
                  {m.last_run_at ? `· 上次 ${new Date(m.last_run_at).toLocaleTimeString()}` : ''}
                  {m.last_status && m.last_status !== 'ok' ? ` · ${m.last_status}` : ''}
                </div>
              </div>
              <button onClick={() => runMonitor(m.id)} className="ch-btn">
                <i className="ri-play-line" /> 立即执行
              </button>
              <button
                onClick={() => removeMonitor(m.id)}
                className="ch-icon-btn"
                title="删除"
                style={{ color: 'var(--color-danger)' }}
              >
                <i className="ri-delete-bin-7-line" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
