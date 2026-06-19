import { useState } from 'react'
import { useStore } from '../store'
import type { Feed } from '../../../shared/types'
import EditFeedModal from './EditFeedModal'

export default function Sidebar(): JSX.Element {
  const {
    feeds,
    folders,
    tags,
    activeFeedId,
    activeFolderId,
    activeTag,
    panel,
    setActiveFeed,
    setActiveFolder,
    setActiveTag,
    setPanel,
    removeFeed,
    createFolder,
    removeFolder,
    loadMonitors,
    loadAITasks,
    loadBriefings,
    loadRules
  } = useStore()
  const proActivated = useStore((s) => s.proStatus?.activated ?? false)
  const [folderInput, setFolderInput] = useState('')
  const [showFolderInput, setShowFolderInput] = useState(false)
  const [expandedFolders, setExpandedFolders] = useState<Set<number>>(new Set())
  const [editingFeed, setEditingFeed] = useState<Feed | null>(null)
  const [ctxMenu, setCtxMenu] = useState<{ feed: Feed; x: number; y: number } | null>(null)

  const toggleFolder = (id: number): void => {
    const next = new Set(expandedFolders)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setExpandedFolders(next)
  }

  const unfoldered = feeds.filter((f) => !f.folder_id)

  return (
    <div
      className="app-sidebar shrink-0 overflow-y-auto border-r flex flex-col select-none sidebar-scroll-fade"
      style={{ borderColor: 'var(--color-border)', background: 'var(--color-sidebar)' }}
    >
      {/* Workspaces / nav links */}
      <div className="px-2 pt-2.5 pb-1">
        <div className="ch-section-label mb-1">工作台</div>
        <div className="flex flex-col gap-0.5">
          <NavItem
            icon="ri-eye-line"
            label="关键词监听"
            active={panel === 'monitors'}
            onClick={() => {
              loadMonitors()
              setPanel('monitors')
            }}
          />
          <NavItem
            icon="ri-robot-2-line"
            label="AI 定时任务"
            active={panel === 'aitasks'}
            onClick={() => {
              loadAITasks()
              setPanel('aitasks')
            }}
          />
          <NavItem
            icon="ri-newspaper-line"
            label="简报库"
            active={panel === 'briefings'}
            onClick={() => {
              loadBriefings()
              setPanel('briefings')
            }}
          />
          <NavItem
            icon="ri-filter-3-line"
            label="规则引擎"
            active={panel === 'rules'}
            onClick={() => {
              loadRules()
              setPanel('rules')
            }}
          />
        </div>
        <div className="ch-section-label mt-2.5 mb-1">AI 智能</div>
        <div className="flex flex-col gap-0.5">
          <NavItem
            icon="ri-sparkling-line"
            label="今日精选"
            active={panel === 'dailyPicks'}
            onClick={() => setPanel('dailyPicks')}
          />
          <NavItem
            icon="ri-bar-chart-2-line"
            label="阅读统计"
            active={panel === 'readingStats'}
            onClick={() => setPanel('readingStats')}
          />
          <NavItem
            icon="ri-compass-discover-line"
            label="主题追踪"
            active={panel === 'topicTracker'}
            onClick={() => setPanel('topicTracker')}
          />
          <NavItem
            icon="ri-file-copy-line"
            label="多源对比"
            active={panel === 'duplicates'}
            onClick={() => setPanel('duplicates')}
          />
          <NavItem
            icon="ri-shield-check-line"
            label="茧房检测"
            active={panel === 'diversity'}
            onClick={() => setPanel('diversity')}
          />
        </div>
        <div className="ch-section-label mt-2.5 mb-1">
          <span>Pro 高级</span>
          <button
            className="ch-pro-pill"
            data-active={proActivated}
            onClick={() => setPanel('settings')}
            title={proActivated ? 'Pro 已激活' : '查看 Pro 会员'}
          >
            {proActivated && <i className="ri-check-line" style={{ fontSize: 10 }} />}
            PRO
          </button>
        </div>
        <div className="flex flex-col gap-0.5">
          <NavItem
            icon="ri-quill-pen-line"
            label="智能报告"
            active={panel === 'weeklyReport'}
            onClick={() => setPanel('weeklyReport')}
          />
          <NavItem
            icon="ri-brain-line"
            label="AI 笔记"
            active={panel === 'smartNotes'}
            onClick={() => setPanel('smartNotes')}
          />
          <NavItem
            icon="ri-radar-line"
            label="竞品雷达"
            active={panel === 'radar'}
            onClick={() => setPanel('radar')}
          />
          <NavItem
            icon="ri-mind-map"
            label="知识图谱"
            active={panel === 'knowledgeGraph'}
            onClick={() => setPanel('knowledgeGraph')}
          />
          <NavItem
            icon="ri-line-chart-line"
            label="趋势预测"
            active={panel === 'trend'}
            onClick={() => setPanel('trend')}
          />
          <NavItem
            icon="ri-funds-line"
            label="阅读 ROI"
            active={panel === 'roi'}
            onClick={() => setPanel('roi')}
          />
          <NavItem
            icon="ri-team-line"
            label="团队协作"
            active={panel === 'teamSpace'}
            onClick={() => setPanel('teamSpace')}
          />
        </div>
      </div>

      {/* Feeds */}
      <div className="px-2 mt-2 flex-1">
        <div className="flex items-center justify-between px-2 mb-1.5">
          <span className="ch-section-label">订阅源</span>
          <button
            onClick={() => useStore.setState({ showAddFeed: true })}
            className="ch-icon-btn"
            style={{ width: 22, height: 22 }}
            title="添加订阅源"
          >
            <i className="ri-add-line" />
          </button>
        </div>

        {/* Folders */}
        {folders.map((f) => {
          const folderFeeds = feeds.filter((fd) => fd.folder_id === f.id)
          const expanded = expandedFolders.has(f.id)
          const active = activeFolderId === f.id
          return (
            <div key={f.id} className="mb-0.5">
              <div className="nav-item group" data-active={active}>
                <i
                  className={expanded ? 'ri-arrow-down-s-line' : 'ri-arrow-right-s-line'}
                  style={{ fontSize: 16, marginLeft: -2 }}
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleFolder(f.id)
                  }}
                />
                <i className="ri-folder-3-line" style={{ fontSize: 15 }} />
                <span className="flex-1 truncate" onClick={() => setActiveFolder(f.id)}>
                  {f.name}
                </span>
                <span className="ch-badge">{folderFeeds.length}</span>
                <span
                  className="opacity-0 group-hover:opacity-60 cursor-pointer hover:opacity-100"
                  onClick={(e) => {
                    e.stopPropagation()
                    removeFolder(f.id)
                  }}
                >
                  <i className="ri-delete-bin-7-line" style={{ fontSize: 13 }} />
                </span>
              </div>
              {expanded &&
                folderFeeds.map((fd) => (
                  <FeedRow
                    key={fd.id}
                    feed={fd}
                    active={activeFeedId === fd.id}
                    onClick={() => setActiveFeed(fd.id)}
                    onRemove={() => removeFeed(fd.id)}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      setCtxMenu({ feed: fd, x: e.clientX, y: e.clientY })
                    }}
                    indent
                  />
                ))}
            </div>
          )
        })}

        {/* Unfoldered feeds */}
        <div className="flex flex-col gap-0.5">
          {unfoldered.map((fd) => (
            <FeedRow
              key={fd.id}
              feed={fd}
              active={activeFeedId === fd.id}
              onClick={() => setActiveFeed(fd.id)}
              onRemove={() => removeFeed(fd.id)}
              onContextMenu={(e) => {
                e.preventDefault()
                setCtxMenu({ feed: fd, x: e.clientX, y: e.clientY })
              }}
            />
          ))}
        </div>

        {feeds.length === 0 && (
          <div
            className="text-xs text-center py-6 px-2 leading-relaxed"
            style={{ color: 'var(--color-text-tertiary)' }}
          >
            还没有订阅源
            <br />
            点击右上角 + 添加
          </div>
        )}

        {/* Tags */}
        {tags.length > 0 && (
          <>
            <div className="ch-section-label mt-4 mb-1.5">标签</div>
            <div className="flex flex-wrap gap-1.5" style={{ paddingInline: 'var(--nav-pad-x)' }}>
              {tags.map((t) => (
                <button
                  key={t}
                  className="ch-chip"
                  style={
                    activeTag === t
                      ? { background: 'var(--color-accent-soft)', color: 'var(--color-accent)' }
                      : undefined
                  }
                  onClick={() => setActiveTag(t)}
                >
                  <i className="ri-hashtag" style={{ fontSize: 11 }} />
                  {t}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Context menu */}
      {ctxMenu && (
        <>
          <div className="fixed inset-0 z-50" onClick={() => setCtxMenu(null)} />
          <div
            className="fixed z-50 py-1 min-w-[140px] rounded-lg shadow-lg"
            style={{
              left: ctxMenu.x,
              top: ctxMenu.y,
              background: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              boxShadow: 'var(--shadow-lg)'
            }}
          >
            <CtxItem
              icon="ri-edit-line"
              label="编辑"
              onClick={() => {
                setEditingFeed(ctxMenu.feed)
                setCtxMenu(null)
              }}
            />
            <CtxItem
              icon="ri-refresh-line"
              label="立即刷新"
              onClick={() => {
                useStore.getState().refreshFeed(ctxMenu.feed.id)
                setCtxMenu(null)
              }}
            />
            <CtxItem
              icon="ri-clipboard-line"
              label="复制 URL"
              onClick={() => {
                navigator.clipboard.writeText(ctxMenu.feed.url)
                useStore.getState().toast('已复制', 'success')
                setCtxMenu(null)
              }}
            />
            <div style={{ height: 1, background: 'var(--color-border)', margin: '4px 0' }} />
            <CtxItem
              icon="ri-delete-bin-7-line"
              label="删除"
              danger
              onClick={() => {
                removeFeed(ctxMenu.feed.id)
                setCtxMenu(null)
              }}
            />
          </div>
        </>
      )}

      {/* Edit feed modal */}
      {editingFeed && <EditFeedModal feed={editingFeed} onClose={() => setEditingFeed(null)} />}

      {/* Footer actions */}
      <div
        className="p-2 flex flex-col gap-1 sticky bottom-0"
        style={{
          background: 'var(--color-sidebar)',
          borderTop: '1px solid var(--color-border)'
        }}
      >
        {showFolderInput ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (folderInput.trim()) {
                createFolder(folderInput.trim())
                setFolderInput('')
                setShowFolderInput(false)
              }
            }}
            className="flex gap-1"
          >
            <input
              value={folderInput}
              onChange={(e) => setFolderInput(e.target.value)}
              autoFocus
              className="ch-input"
              style={{ fontSize: 12, padding: '5px 8px' }}
              placeholder="文件夹名称"
            />
            <button type="submit" className="ch-btn ch-btn-primary" style={{ padding: '0 10px' }}>
              <i className="ri-check-line" />
            </button>
          </form>
        ) : (
          <button
            onClick={() => setShowFolderInput(true)}
            className="nav-item"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            <i className="ri-folder-add-line" style={{ fontSize: 15 }} /> 新建文件夹
          </button>
        )}
        <button
          onClick={() => useStore.setState({ showAddFeed: true })}
          className="ch-btn ch-btn-primary"
        >
          <i className="ri-add-circle-line" /> 添加订阅源
        </button>
      </div>
    </div>
  )
}

function NavItem({
  icon,
  label,
  active,
  onClick
}: {
  icon: string
  label: string
  active?: boolean
  onClick: () => void
}): JSX.Element {
  return (
    <div className="nav-item" data-active={!!active} onClick={onClick}>
      <i className={icon} style={{ fontSize: 16 }} />
      {label}
    </div>
  )
}

function CtxItem({
  icon,
  label,
  onClick,
  danger
}: {
  icon: string
  label: string
  onClick: () => void
  danger?: boolean
}): JSX.Element {
  return (
    <div
      onClick={onClick}
      className="flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer hover:bg-[var(--color-bg-secondary)]"
      style={danger ? { color: 'var(--color-danger)' } : undefined}
    >
      <i className={icon} style={{ fontSize: 14 }} />
      {label}
    </div>
  )
}

interface FeedRowProps {
  feed: Feed
  active: boolean
  onClick: () => void
  onRemove: () => void
  onContextMenu?: (e: React.MouseEvent) => void
  indent?: boolean
}

// Icons by protocol type (fallback) and by provider (more specific). Legacy type
// strings are kept so feeds render correctly even before the DB migration runs.
const typeIcon: Record<string, string> = {
  feed: 'ri-rss-line',
  api: 'ri-braces-line',
  web: 'ri-code-s-slash-line',
  pagewatch: 'ri-window-line',
  email: 'ri-mail-line',
  // legacy
  rss: 'ri-rss-line',
  jsonfeed: 'ri-rss-line',
  hackernews: 'ri-fire-line',
  reddit: 'ri-reddit-line',
  github: 'ri-github-line',
  youtube: 'ri-youtube-line',
  mastodon: 'ri-mastodon-line',
  rsshub: 'ri-rss-line',
  scraper: 'ri-code-s-slash-line',
  jsonpoller: 'ri-braces-line',
  newssearch: 'ri-search-line'
}

const providerIcon: Record<string, string> = {
  podcast: 'ri-mic-line',
  reddit: 'ri-reddit-line',
  github: 'ri-github-line',
  youtube: 'ri-youtube-line',
  mastodon: 'ri-mastodon-line',
  rsshub: 'ri-rss-line',
  newssearch: 'ri-search-line',
  twitter: 'ri-twitter-x-line',
  telegram: 'ri-telegram-line',
  wechat: 'ri-wechat-line',
  hackernews: 'ri-fire-line'
}

function feedIcon(feed: Feed): string {
  const provider = String((feed.config as Record<string, unknown>)?.provider || '')
  return providerIcon[provider] || typeIcon[feed.type] || 'ri-rss-line'
}

function FeedRow({
  feed,
  active,
  onClick,
  onRemove,
  onContextMenu,
  indent
}: FeedRowProps): JSX.Element {
  const unread = feed.unread_count ?? 0
  return (
    <div
      className="nav-item group"
      data-active={active}
      style={indent ? { paddingLeft: 26 } : undefined}
      onClick={onClick}
      onContextMenu={onContextMenu}
    >
      <i
        className={feedIcon(feed)}
        style={{
          fontSize: 15,
          color: active ? 'var(--color-accent)' : 'var(--color-text-tertiary)'
        }}
      />
      <span className="flex-1 truncate" style={{ fontWeight: unread > 0 ? 500 : 400 }}>
        {feed.title}
      </span>
      {feed.last_status === 'error' && (
        <i
          className="ri-error-warning-line"
          style={{ color: 'var(--color-danger)', fontSize: 13 }}
          title="抓取失败"
        />
      )}
      {unread > 0 && <span className="ch-badge group-hover:hidden">{unread}</span>}
      <span
        className="hidden group-hover:flex items-center cursor-pointer hover:opacity-100 opacity-60"
        onClick={(e) => {
          e.stopPropagation()
          onRemove()
        }}
      >
        <i className="ri-close-line" style={{ fontSize: 14 }} />
      </span>
    </div>
  )
}
