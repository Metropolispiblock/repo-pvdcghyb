import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import type { Article } from '../../../shared/types'

function timeAgo(ts: number | null): string {
  if (!ts) return ''
  const diff = Date.now() - ts
  const m = Math.floor(diff / 60000)
  if (m < 1) return '刚刚'
  if (m < 60) return `${m}分钟前`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}小时前`
  const d = Math.floor(h / 24)
  if (d < 30) return `${d}天前`
  return new Date(ts).toLocaleDateString()
}

const DENSITY = [
  { id: 'titles', icon: 'ri-list-check', label: '标题流' },
  { id: 'list', icon: 'ri-list-unordered', label: '列表' },
  { id: 'cards', icon: 'ri-layout-grid-line', label: '卡片' },
  { id: 'magazine', icon: 'ri-article-line', label: '杂志' }
] as const

export default function ArticleList(): JSX.Element {
  const {
    articles,
    selectedArticle,
    selectArticle,
    settings,
    loading,
    toggleStar,
    markRead,
    feeds,
    activeFeedId
  } = useStore()
  const [override, setOverride] = useState<'list' | 'cards' | 'magazine' | 'titles' | null>(null)
  const density = override ?? settings?.defaultView ?? 'list'
  const setDensity = setOverride
  const listRef = useRef<HTMLDivElement>(null)

  // Keyboard navigation (vim-style)
  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      const idx = articles.findIndex((a) => a.id === selectedArticle?.id)
      if (e.key === 'j') {
        e.preventDefault()
        const next = articles[Math.min(idx + 1, articles.length - 1)]
        if (next) selectArticle(next.id)
      } else if (e.key === 'k') {
        e.preventDefault()
        const prev = articles[Math.max(idx - 1, 0)]
        if (prev) selectArticle(prev.id)
      } else if (e.key === 'm' && selectedArticle) {
        const wasUnread = !selectedArticle.read
        markRead([selectedArticle.id], wasUnread)
        if (wasUnread && settings?.autoAdvance) {
          const next = articles[Math.min(idx + 1, articles.length - 1)]
          if (next && next.id !== selectedArticle.id) selectArticle(next.id)
        }
      } else if (e.key === 's' && selectedArticle) {
        toggleStar(selectedArticle.id)
      } else if (e.key === 'o' && selectedArticle?.url) {
        window.api.openExternal(selectedArticle.url)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [articles, selectedArticle, settings?.autoAdvance])

  // Mark articles read as they scroll above the top edge of the list.
  useEffect(() => {
    if (!settings?.markReadOnScroll) return
    const el = listRef.current
    if (!el) return
    let raf = 0
    const onScroll = (): void => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const top = el.getBoundingClientRect().top
        const toMark: number[] = []
        el.querySelectorAll<HTMLElement>('[data-article-id]').forEach((node) => {
          if (node.dataset.read === '1') return
          if (node.getBoundingClientRect().bottom < top + 4) {
            toMark.push(Number(node.dataset.articleId))
          }
        })
        if (toMark.length) markRead(toMark, true)
      })
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [settings?.markReadOnScroll, articles])

  const feedTitle = activeFeedId ? feeds.find((f) => f.id === activeFeedId)?.title : null

  return (
    <div
      className="article-list-col shrink-0 border-r flex flex-col"
      style={{ borderColor: 'var(--color-border)', background: 'var(--color-bg)' }}
    >
      <div
        className="flex items-center justify-between col-header border-b shrink-0 gap-2"
        style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
      >
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate tracking-tight">
            {feedTitle || '全部资讯'}
          </div>
          <div className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
            {articles.length} 条
          </div>
        </div>
        <div className="ch-seg shrink-0">
          {DENSITY.map((d) => (
            <button
              key={d.id}
              onClick={() => setDensity(d.id)}
              className="ch-seg-item"
              data-active={density === d.id}
              style={{ padding: '5px 7px' }}
              title={d.label}
            >
              <i className={d.icon} style={{ fontSize: 14 }} />
            </button>
          ))}
        </div>
      </div>

      <div ref={listRef} className="flex-1 overflow-y-auto">
        {loading && (
          <div className="flex flex-col gap-3 px-4 py-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} />
            ))}
          </div>
        )}
        {!loading && articles.length === 0 && (
          <div className="empty-state">
            <div className="empty-state-icon">
              <i className="ri-inbox-line" />
            </div>
            <div className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>
              暂无资讯
            </div>
            <div className="text-xs mt-1.5" style={{ color: 'var(--color-text-tertiary)' }}>
              添加订阅源或点击刷新获取最新内容
            </div>
          </div>
        )}
        {!loading &&
          articles.map((a) => (
            <div key={a.id} data-article-id={a.id} data-read={a.read}>
              <ArticleItem
                article={a}
                density={density}
                selected={selectedArticle?.id === a.id}
                onClick={() => selectArticle(a.id)}
                onStar={() => toggleStar(a.id)}
              />
            </div>
          ))}
      </div>
    </div>
  )
}

function Skeleton(): JSX.Element {
  return (
    <div
      className="flex flex-col gap-2.5 px-4 py-3 border-b"
      style={{ borderColor: 'var(--color-border)' }}
    >
      <div className="skeleton h-3.5" style={{ width: '85%' }} />
      <div className="skeleton h-3" style={{ width: '60%' }} />
      <div className="flex gap-2 mt-0.5">
        <div className="skeleton h-2.5" style={{ width: 60 }} />
        <div className="skeleton h-2.5" style={{ width: 80 }} />
      </div>
    </div>
  )
}

interface ItemProps {
  article: Article
  density: 'list' | 'cards' | 'magazine' | 'titles'
  selected: boolean
  onClick: () => void
  onStar: () => void
}

function ArticleItem({ article, density, selected, onClick, onStar }: ItemProps): JSX.Element {
  const a = article
  const base: React.CSSProperties = { borderColor: 'var(--color-border)' }
  const sel = selected ? ' is-selected' : ''
  const titleColor = a.read ? 'var(--color-text-secondary)' : 'var(--color-text)'

  if (density === 'titles') {
    return (
      <div
        className={`flex items-center px-4 py-2 cursor-pointer border-b gap-2 article-row${sel}`}
        style={base}
        onClick={onClick}
      >
        {!a.read ? (
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ background: 'var(--color-accent)' }}
          />
        ) : (
          <span className="w-1.5 shrink-0" />
        )}
        <span
          className="flex-1 truncate text-[13px]"
          style={{ fontWeight: a.read ? 400 : 600, color: titleColor }}
        >
          {a.title}
        </span>
        {a.starred ? (
          <i className="ri-star-fill text-xs" style={{ color: 'var(--color-warning)' }} />
        ) : null}
        <span className="shrink-0" style={{ color: 'var(--color-text-tertiary)', fontSize: 11 }}>
          {timeAgo(a.published_at)}
        </span>
      </div>
    )
  }

  if (density === 'cards' || density === 'magazine') {
    return (
      <div
        className={`px-4 py-3 cursor-pointer border-b article-row${sel}`}
        style={base}
        onClick={onClick}
      >
        {a.image && density === 'magazine' && (
          <img
            src={a.image}
            className="w-full h-36 object-cover rounded-lg mb-2.5"
            onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')}
          />
        )}
        <div className="flex items-start gap-3">
          {a.image && density === 'cards' && (
            <img
              src={a.image}
              className="w-16 h-16 object-cover rounded-lg shrink-0"
              onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')}
            />
          )}
          <div className="flex-1 min-w-0">
            <div
              className="text-sm leading-snug mb-1"
              style={{ fontWeight: a.read ? 400 : 600, color: titleColor }}
            >
              {a.title}
            </div>
            <div
              className="text-xs line-clamp-2 mb-1.5 leading-relaxed"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {a.snippet}
            </div>
            <div
              className="flex items-center gap-1.5"
              style={{ color: 'var(--color-text-tertiary)' }}
            >
              <span className="truncate text-[11px]">{a.feed_title}</span>
              <span className="text-[11px]">·</span>
              <span className="text-[11px]">{timeAgo(a.published_at)}</span>
              {a.ai?.tldr && (
                <span className="ch-chip-accent ch-chip" style={{ padding: '1px 6px' }}>
                  <i className="ri-sparkling-fill" style={{ fontSize: 10 }} /> AI
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // list (default)
  return (
    <div
      className={`px-4 py-2.5 cursor-pointer border-b group article-row${sel}`}
      style={base}
      onClick={onClick}
    >
      <div className="flex items-start gap-2.5">
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0 mt-1.5"
          style={{ background: a.read ? 'transparent' : 'var(--color-accent)' }}
        />
        <div className="flex-1 min-w-0">
          <div
            className="text-[13px] leading-snug mb-1"
            style={{ fontWeight: a.read ? 400 : 600, color: titleColor }}
          >
            {a.title}
          </div>
          <div
            className="flex items-center gap-1.5"
            style={{ color: 'var(--color-text-tertiary)' }}
          >
            <span className="truncate max-w-32 text-[11px]">{a.feed_title}</span>
            <span className="text-[11px]">·</span>
            <span className="text-[11px]">{timeAgo(a.published_at)}</span>
            {a.importance != null && (
              <span className="ch-badge" style={{ height: 16, minWidth: 16 }}>
                {Math.round(a.importance)}
              </span>
            )}
            {a.ai?.tldr && (
              <span className="ch-chip ch-chip-accent" style={{ padding: '1px 6px' }}>
                <i className="ri-sparkling-fill" style={{ fontSize: 10 }} /> AI
              </span>
            )}
          </div>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation()
            onStar()
          }}
          className={`shrink-0 ${a.starred ? '' : 'opacity-0 group-hover:opacity-100'}`}
          title="收藏"
        >
          <i
            className={a.starred ? 'ri-star-fill' : 'ri-star-line'}
            style={{ color: a.starred ? 'var(--color-warning)' : 'var(--color-text-tertiary)' }}
          />
        </button>
      </div>
    </div>
  )
}
