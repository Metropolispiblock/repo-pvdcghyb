import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'

interface Command {
  id: string
  label: string
  icon: string
  hint?: string
  run: () => void
}

export default function CommandPalette(): JSX.Element {
  const store = useStore()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const close = (): void => useStore.setState({ showCommandPalette: false })

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const commands = useMemo<Command[]>(() => {
    const cmds: Command[] = [
      {
        id: 'add',
        label: '添加订阅源',
        icon: 'ri-add-circle-line',
        run: () => {
          useStore.setState({ showAddFeed: true })
        }
      },
      {
        id: 'refresh',
        label: '刷新全部订阅',
        icon: 'ri-refresh-line',
        run: () => store.refreshAll()
      },
      { id: 'unread', label: '查看未读', icon: 'ri-eye-line', run: () => store.setView('unread') },
      { id: 'all', label: '查看全部', icon: 'ri-stack-line', run: () => store.setView('all') },
      {
        id: 'today',
        label: '查看今日',
        icon: 'ri-calendar-line',
        run: () => store.setView('today')
      },
      {
        id: 'starred',
        label: '查看收藏',
        icon: 'ri-star-line',
        run: () => store.setView('starred')
      },
      {
        id: 'saved',
        label: '查看稍后读',
        icon: 'ri-bookmark-line',
        run: () => store.setView('saved')
      },
      {
        id: 'markall',
        label: '全部标记已读',
        icon: 'ri-check-double-line',
        run: () => store.markAllRead()
      },
      {
        id: 'digest',
        label: '生成简报（当前列表）',
        icon: 'ri-file-text-line',
        run: async () => {
          store.toast('正在生成简报…')
          await store.generateDigest()
          await store.loadBriefings()
          useStore.setState({ panel: 'briefings' })
          store.toast('简报已生成', 'success')
        }
      },
      {
        id: 'cluster',
        label: '聚类去重（当前列表）',
        icon: 'ri-group-line',
        run: async () => {
          store.toast('正在聚类…')
          const n = await store.clusterArticles()
          store.toast(`已聚为 ${n} 组`, 'success')
        }
      },
      {
        id: 'rank',
        label: 'AI 重要性排序',
        icon: 'ri-sort-desc',
        run: async () => {
          store.toast('正在排序…')
          await store.rankImportance()
          store.toast('已按重要性排序', 'success')
        }
      },
      {
        id: 'timeline',
        label: '生成事件时间线（当前列表）',
        icon: 'ri-time-line',
        run: async () => {
          store.toast('正在梳理时间线…')
          await store.generateTimeline()
          await store.loadBriefings()
          useStore.setState({ panel: 'briefings' })
          store.toast('时间线已生成', 'success')
        }
      },
      {
        id: 'reindex',
        label: '重建语义索引',
        icon: 'ri-database-2-line',
        run: () => store.reindexEmbeddings()
      },
      {
        id: 'chat',
        label: 'AI 对话（问你的库）',
        icon: 'ri-chat-3-line',
        run: () => store.setPanel('chat')
      },
      {
        id: 'monitors',
        label: '关键词监听',
        icon: 'ri-eye-2-line',
        run: () => {
          store.loadMonitors()
          store.setPanel('monitors')
        }
      },
      {
        id: 'aitasks',
        label: 'AI 定时任务',
        icon: 'ri-robot-line',
        run: () => {
          store.loadAITasks()
          store.setPanel('aitasks')
        }
      },
      {
        id: 'briefings',
        label: '简报库',
        icon: 'ri-newspaper-line',
        run: () => {
          store.loadBriefings()
          store.setPanel('briefings')
        }
      },
      {
        id: 'rules',
        label: '规则引擎',
        icon: 'ri-filter-line',
        run: () => {
          store.loadRules()
          store.setPanel('rules')
        }
      },
      {
        id: 'settings',
        label: '设置',
        icon: 'ri-settings-3-line',
        run: () => store.setPanel('settings')
      }
    ]
    // Feeds as jump targets
    for (const f of store.feeds) {
      cmds.push({
        id: `feed-${f.id}`,
        label: f.title,
        icon: 'ri-rss-line',
        hint: '订阅源',
        run: () => store.setActiveFeed(f.id)
      })
    }
    return cmds
  }, [store.feeds, store.briefings])

  const filtered = useMemo(() => {
    if (!query) return commands.slice(0, 20)
    const q = query.toLowerCase()
    return commands.filter((c) => c.label.toLowerCase().includes(q)).slice(0, 20)
  }, [query, commands])

  const onKey = (e: React.KeyboardEvent): void => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, filtered.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      filtered[active]?.run()
      close()
    } else if (e.key === 'Escape') close()
  }

  return (
    <div className="modal-overlay flex items-start justify-center pt-32" onClick={close}>
      <div className="modal-panel w-[580px] overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div
          className="flex items-center px-4 border-b"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <i
            className="ri-search-line"
            style={{ color: 'var(--color-text-tertiary)', fontSize: 17 }}
          />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
            onKeyDown={onKey}
            placeholder="输入命令或搜索订阅源…"
            className="flex-1 px-3 py-3.5 text-sm outline-none bg-transparent"
            style={{ color: 'var(--color-text)' }}
          />
          <span className="kbd">Esc</span>
        </div>
        <div className="max-h-80 overflow-y-auto p-1.5">
          {filtered.map((c, i) => {
            const on = i === active
            return (
              <div
                key={c.id}
                onClick={() => {
                  c.run()
                  close()
                }}
                onMouseEnter={() => setActive(i)}
                className="flex items-center gap-3 px-3 py-2 cursor-pointer text-sm rounded-lg"
                style={{
                  background: on ? 'var(--color-accent-soft)' : 'transparent',
                  color: on ? 'var(--color-accent)' : 'var(--color-text)'
                }}
              >
                <i
                  className={c.icon}
                  style={{
                    fontSize: 16,
                    color: on ? 'var(--color-accent)' : 'var(--color-text-tertiary)'
                  }}
                />
                <span className="flex-1">{c.label}</span>
                {c.hint && <span className="ch-chip">{c.hint}</span>}
                {on && <i className="ri-corner-down-left-line" style={{ fontSize: 13 }} />}
              </div>
            )
          })}
          {filtered.length === 0 && (
            <div
              className="px-4 py-8 text-center text-xs"
              style={{ color: 'var(--color-text-tertiary)' }}
            >
              无匹配命令
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
