/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useRef, useCallback, useEffect } from 'react'
import { useStore } from '../store'
import { sanitizeHtml } from '../sanitize'
import InsightPanel from './InsightPanel'

export default function Reader(): JSX.Element {
  const {
    selectedArticle,
    settings,
    summarizeArticle,
    translateArticle,
    fetchFullText,
    toggleStar,
    toggleSave,
    highlights,
    addHighlight,
    removeHighlight
  } = useStore()
  const [summarizing, setSummarizing] = useState(false)
  const [translating, setTranslating] = useState(false)
  const [translated, setTranslated] = useState<string | null>(null)
  const [loadingFull, setLoadingFull] = useState(false)
  const [selection, setSelection] = useState<{ text: string; x: number; y: number } | null>(null)
  const [readProgress, setReadProgress] = useState(0)
  const scrollRef = useRef<HTMLDivElement>(null)

  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const { scrollTop, scrollHeight, clientHeight } = el
    const max = scrollHeight - clientHeight
    setReadProgress(max > 0 ? Math.min((scrollTop / max) * 100, 100) : 0)
  }, [])

  useEffect(() => {
    setReadProgress(0)
  }, [selectedArticle?.id])

  const a = selectedArticle

  const onMouseUp = (): void => {
    const sel = window.getSelection()
    const text = sel?.toString().trim() ?? ''
    if (!text || !sel || sel.rangeCount === 0) {
      setSelection(null)
      return
    }
    const rect = sel.getRangeAt(0).getBoundingClientRect()
    setSelection({ text, x: rect.left + rect.width / 2, y: rect.top })
  }

  const saveHighlight = async (): Promise<void> => {
    if (!a || !selection) return
    await addHighlight(a.id, selection.text)
    setSelection(null)
    window.getSelection()?.removeAllRanges()
  }

  if (!a) {
    return (
      <div
        className="h-full flex items-center justify-center"
        style={{ color: 'var(--color-text-tertiary)', background: 'var(--color-bg)' }}
      >
        <div className="text-center">
          <div
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
            style={{ background: 'var(--color-bg-tertiary)' }}
          >
            <i className="ri-book-open-line text-3xl" />
          </div>
          <div className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>
            选择一篇资讯开始阅读
          </div>
          <div className="flex items-center justify-center gap-3 mt-4 text-xs">
            <span className="flex items-center gap-1">
              <span className="kbd">j</span>
              <span className="kbd">k</span> 切换
            </span>
            <span className="flex items-center gap-1">
              <span className="kbd">o</span> 原文
            </span>
            <span className="flex items-center gap-1">
              <span className="kbd">s</span> 收藏
            </span>
            <span className="flex items-center gap-1">
              <span className="kbd">m</span> 已读
            </span>
          </div>
        </div>
      </div>
    )
  }

  const doSummarize = async (): Promise<void> => {
    setSummarizing(true)
    try {
      await summarizeArticle(a.id)
    } finally {
      setSummarizing(false)
    }
  }
  const doTranslate = async (): Promise<void> => {
    setTranslating(true)
    try {
      const t = await translateArticle(a.id, settings?.translateTargetLang || '中文')
      setTranslated(t)
    } finally {
      setTranslating(false)
    }
  }
  const doFullText = async (): Promise<void> => {
    setLoadingFull(true)
    try {
      await fetchFullText(a.id)
    } finally {
      setLoadingFull(false)
    }
  }

  return (
    <div
      ref={scrollRef}
      className="h-full overflow-y-auto smooth-scroll"
      style={{ background: 'var(--color-bg)' }}
      onMouseUp={onMouseUp}
      onScroll={handleScroll}
    >
      {/* Reading progress */}
      {readProgress > 0 && (
        <div className="reading-progress" style={{ width: `${readProgress}%` }} />
      )}
      {/* Floating highlight button */}
      {selection && (
        <button
          onMouseDown={(e) => {
            e.preventDefault()
            saveHighlight()
          }}
          className="ch-btn ch-btn-primary"
          style={{
            position: 'fixed',
            left: selection.x,
            top: selection.y - 44,
            transform: 'translateX(-50%)',
            zIndex: 50,
            boxShadow: 'var(--shadow-lg)'
          }}
        >
          <i className="ri-mark-pen-line" /> 高亮
        </button>
      )}
      {/* Toolbar */}
      <div
        className="reader-toolbar sticky top-0 z-10 flex items-center gap-1 col-header border-b"
        style={{
          borderColor: 'var(--color-border)',
          background: 'color-mix(in srgb, var(--color-surface) 85%, transparent)',
          backdropFilter: 'saturate(180%) blur(12px)'
        }}
      >
        <ToolBtn
          icon="ri-external-link-line"
          label="原文"
          onClick={() => a.url && window.api.openExternal(a.url)}
        />
        <ToolBtn
          icon={loadingFull ? 'ri-loader-4-line animate-spin' : 'ri-file-text-line'}
          label="全文"
          onClick={doFullText}
        />
        <ToolBtn
          icon={summarizing ? 'ri-loader-4-line animate-spin' : 'ri-sparkling-line'}
          label="AI 总结"
          onClick={doSummarize}
          primary
        />
        <ToolBtn
          icon={translating ? 'ri-loader-4-line animate-spin' : 'ri-translate-2'}
          label="翻译"
          onClick={doTranslate}
        />
        <div className="flex-1" />
        <button
          className="ch-icon-btn"
          onClick={() => toggleStar(a.id)}
          title="收藏"
          style={a.starred ? { color: 'var(--color-warning)' } : undefined}
        >
          <i className={a.starred ? 'ri-star-fill' : 'ri-star-line'} />
        </button>
        <button
          className="ch-icon-btn"
          onClick={() => toggleSave(a.id)}
          title="稍后读"
          style={a.saved ? { color: 'var(--color-accent)' } : undefined}
        >
          <i className={a.saved ? 'ri-bookmark-fill' : 'ri-bookmark-line'} />
        </button>
        <button
          className="ch-icon-btn"
          onClick={() => {
            if (a.url) {
              navigator.clipboard.writeText(a.url)
              useStore.getState().toast('链接已复制', 'success')
            }
          }}
          title="复制链接"
        >
          <i className="ri-share-line" />
        </button>
      </div>

      <article
        className="mx-auto reader-article"
        style={{ maxWidth: settings?.lineWidth || 720, fontSize: settings?.fontSize || 16 }}
      >
        <h1
          className="font-bold leading-tight mb-3"
          style={{ fontSize: '1.7em', letterSpacing: '-0.02em' }}
        >
          {a.title}
        </h1>
        <div
          className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs mb-5 pb-5 border-b"
          style={{ color: 'var(--color-text-tertiary)', borderColor: 'var(--color-border)' }}
        >
          <span className="ch-chip">
            <i className="ri-rss-line" style={{ fontSize: 11 }} /> {a.feed_title}
          </span>
          {a.author && (
            <span className="flex items-center gap-1">
              <i className="ri-user-3-line" /> {a.author}
            </span>
          )}
          {a.published_at && (
            <span className="flex items-center gap-1">
              <i className="ri-time-line" /> {new Date(a.published_at).toLocaleString()}
            </span>
          )}
        </div>

        {/* AI Summary card */}
        {a.ai?.tldr && (
          <div
            className="mb-6 p-5 rounded-2xl fade-in"
            style={{
              background:
                'linear-gradient(180deg, var(--color-accent-soft), color-mix(in srgb, var(--color-accent-soft) 30%, transparent))',
              border: '1px solid color-mix(in srgb, var(--color-accent) 22%, transparent)'
            }}
          >
            <div className="flex items-center gap-2 mb-3">
              <span
                className="inline-flex items-center justify-center w-6 h-6 rounded-lg"
                style={{ background: 'var(--color-accent)', color: 'var(--color-accent-contrast)' }}
              >
                <i className="ri-sparkling-fill" style={{ fontSize: 13 }} />
              </span>
              <span
                className="text-xs font-semibold tracking-wide"
                style={{ color: 'var(--color-accent)' }}
              >
                AI 摘要
              </span>
              {a.ai.sentiment && <span className="ch-chip ml-auto">{a.ai.sentiment}</span>}
            </div>
            <div className="text-sm font-medium mb-3 leading-relaxed">{a.ai.tldr}</div>
            {a.ai.bullets?.length > 0 && (
              <ul
                className="text-sm space-y-1.5 mb-3"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {a.ai.bullets.map((b, i) => (
                  <li key={i} className="flex gap-2.5">
                    <i
                      className="ri-checkbox-circle-fill mt-0.5 shrink-0"
                      style={{ fontSize: 14, color: 'var(--color-accent)' }}
                    />
                    <span className="leading-relaxed">{b}</span>
                  </li>
                ))}
              </ul>
            )}
            {a.ai.entities?.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mt-3">
                <i
                  className="ri-price-tag-3-line"
                  style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}
                />
                {a.ai.entities.map((en) => (
                  <span key={en} className="ch-chip-accent ch-chip">
                    {en}
                  </span>
                ))}
              </div>
            )}
            {a.ai.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {a.ai.tags.map((t) => (
                  <span key={t} className="ch-chip">
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Translation */}
        {translated && (
          <div className="mb-6 p-5 rounded-2xl ch-card fade-in">
            <div
              className="flex items-center gap-2 text-xs font-semibold mb-3"
              style={{ color: 'var(--color-accent)' }}
            >
              <i className="ri-translate-2" /> 译文
            </div>
            <div
              className="text-sm whitespace-pre-wrap leading-relaxed"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {translated}
            </div>
          </div>
        )}

        {/* Highlights */}
        {highlights.length > 0 && (
          <div className="mb-6 p-5 rounded-2xl ch-card fade-in">
            <div
              className="flex items-center gap-2 text-xs font-semibold mb-3"
              style={{ color: 'var(--color-warning)' }}
            >
              <i className="ri-mark-pen-line" /> 高亮批注 ({highlights.length})
            </div>
            <ul className="space-y-2">
              {highlights.map((h) => (
                <li key={h.id} className="flex gap-2.5 group">
                  <span
                    className="mt-1 shrink-0 w-1 rounded-full"
                    style={{ background: 'var(--color-warning)' }}
                  />
                  <span
                    className="text-sm leading-relaxed flex-1"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    {h.text}
                  </span>
                  <button
                    onClick={() => removeHighlight(h.id)}
                    className="ch-icon-btn opacity-0 group-hover:opacity-100 shrink-0"
                    title="删除高亮"
                    style={{ color: 'var(--color-danger)' }}
                  >
                    <i className="ri-delete-bin-7-line" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Content */}
        <div
          className="article-content"
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(a.content || a.snippet || '') }}
        />

        {/* AI Insights */}
        <InsightPanel articleId={a.id} />
      </article>

      {/* Back to top */}
      {readProgress > 20 && (
        <button
          onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
          className="ch-icon-btn animate-scale-in"
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            width: 36,
            height: 36,
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            boxShadow: 'var(--shadow-md)',
            borderRadius: 'var(--radius)',
            zIndex: 40
          }}
          title="返回顶部"
        >
          <i className="ri-arrow-up-line" />
        </button>
      )}
    </div>
  )
}

function ToolBtn({
  icon,
  label,
  onClick,
  primary
}: {
  icon: string
  label?: string
  onClick: () => void
  primary?: boolean
}): JSX.Element {
  return (
    <button
      onClick={onClick}
      title={label}
      className={primary ? 'ch-btn ch-btn-primary' : 'ch-btn ch-btn-ghost'}
      style={{ padding: '6px 11px' }}
    >
      <i className={icon} />
      {label && <span>{label}</span>}
    </button>
  )
}
