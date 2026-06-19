import { useStore } from '../store'

const VIEWS = [
  { id: 'unread', label: '未读' },
  { id: 'all', label: '全部' },
  { id: 'today', label: '今日' },
  { id: 'starred', label: '收藏' },
  { id: 'saved', label: '稍后读' }
] as const

export default function TopBar(): JSX.Element {
  const {
    search,
    setSearch,
    refreshAll,
    refreshing,
    toggleSidebar,
    sidebarCollapsed,
    stats,
    view,
    setView,
    setPanel,
    markAllRead,
    semantic,
    toggleSemantic,
    settings
  } = useStore()

  return (
    <div
      className="flex items-center h-12 px-3 gap-3 border-b select-none shrink-0 drag-region"
      style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
    >
      <button
        onClick={toggleSidebar}
        className="no-drag ch-icon-btn"
        title={sidebarCollapsed ? '展开侧栏' : '收起侧栏'}
      >
        <i className={sidebarCollapsed ? 'ri-menu-unfold-line' : 'ri-menu-fold-line'} />
      </button>

      {/* Brand */}
      <div
        className="ch-brand no-drag"
        style={{
          paddingRight: 14,
          marginRight: 2,
          borderRight: '1px solid var(--color-border)'
        }}
      >
        <span className="ch-brand-mark">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M12 12 6 6.5M12 12l6.2-5M12 12l-4.6 6"
              stroke="#fff"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.85"
            />
            <circle cx="12" cy="12" r="3.1" fill="#fff" />
            <circle cx="6" cy="6.5" r="2" fill="#fff" opacity="0.92" />
            <circle cx="18.2" cy="7" r="2" fill="#fff" opacity="0.92" />
            <circle cx="7.4" cy="18" r="2" fill="#fff" opacity="0.92" />
          </svg>
        </span>
        <span className="ch-brand-text">
          <span className="ch-brand-name">知枢</span>
          <span className="ch-brand-sub">CONSULTHUB</span>
        </span>
      </div>

      <div className="ch-seg no-drag">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            onClick={() => setView(v.id)}
            className="ch-seg-item"
            data-active={view === v.id}
          >
            {v.label}
            {v.id === 'unread' && stats?.unread ? (
              <span
                className="ch-badge"
                style={
                  view === v.id
                    ? { background: 'var(--color-accent)', color: 'var(--color-accent-contrast)' }
                    : undefined
                }
              >
                {stats.unread}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      <div className="flex-1" />

      <div className="relative no-drag min-w-0">
        <i
          className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2"
          style={{ color: 'var(--color-text-tertiary)', fontSize: 14 }}
        />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={semantic ? '语义搜索资讯…' : '搜索资讯…'}
          className="ch-input no-drag"
          style={{ paddingLeft: 30, paddingRight: 68, width: 'clamp(160px, 24vw, 260px)' }}
        />
        <button
          onClick={toggleSemantic}
          className="ch-icon-btn no-drag absolute right-1.5 top-1/2 -translate-y-1/2"
          title={
            settings?.embeddingsEnabled
              ? semantic
                ? '语义搜索：开（点击切回关键词）'
                : '语义搜索：关（点击启用）'
              : '语义搜索需先在设置中开启本地向量索引'
          }
          disabled={!settings?.embeddingsEnabled}
          style={{
            width: 26,
            height: 26,
            color: semantic ? 'var(--color-accent)' : 'var(--color-text-tertiary)',
            background: semantic ? 'var(--color-accent-soft)' : 'transparent'
          }}
        >
          <i className="ri-sparkling-2-line" style={{ fontSize: 14 }} />
        </button>
        {!search && (
          <span className="absolute right-10 top-1/2 -translate-y-1/2 flex items-center gap-0.5 pointer-events-none">
            <span className="kbd">Ctrl</span>
            <span className="kbd">K</span>
          </span>
        )}
      </div>

      <div
        className="flex items-center no-drag pl-1 gap-0.5"
        style={{ borderLeft: '1px solid var(--color-border)' }}
      >
        <button onClick={markAllRead} className="ch-icon-btn ml-1" title="全部标记已读">
          <i className="ri-check-double-line" />
        </button>
        <button onClick={refreshAll} disabled={refreshing} className="ch-icon-btn" title="刷新全部">
          <i className={`ri-refresh-line ${refreshing ? 'animate-spin' : ''}`} />
        </button>
        <button onClick={() => setPanel('chat')} className="ch-icon-btn" title="AI 对话">
          <i className="ri-chat-3-line" />
        </button>
        <button onClick={() => setPanel('settings')} className="ch-icon-btn" title="设置">
          <i className="ri-settings-3-line" />
        </button>
      </div>
    </div>
  )
}
