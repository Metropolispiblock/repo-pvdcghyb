/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from 'react'
import { useStore } from '../store'
import { Header, Empty } from './ui'
import type { DuplicateGroup } from '../../../shared/types'

const api = window.api

export default function DuplicatePanel(): JSX.Element {
  const { setPanel, selectArticle, toast } = useStore()
  const [groups, setGroups] = useState<DuplicateGroup[]>([])
  const [loading, setLoading] = useState(false)
  const [detecting, setDetecting] = useState(false)

  const loadGroups = async (): Promise<void> => {
    setLoading(true)
    const data = (await api.duplicates.list()) as DuplicateGroup[]
    setGroups(data)
    setLoading(false)
  }

  useEffect(() => {
    loadGroups()
  }, [])

  const detect = async (): Promise<void> => {
    setDetecting(true)
    toast('AI 正在检测重复报道…')
    try {
      const data = (await api.duplicates.detect()) as DuplicateGroup[]
      setGroups(data)
      toast(`检测完成，发现 ${data.length} 组重复报道`, 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : '检测失败', 'error')
    }
    setDetecting(false)
  }

  return (
    <div className="h-full overflow-y-auto" style={{ background: 'var(--color-bg)' }}>
      <Header
        title="智能去重 · 多源对比"
        subtitle="自动发现同一事件的多篇报道，一屏对比不同视角"
        icon="ri-git-merge-line"
        onClose={() => setPanel('reader')}
      />
      <div className="ch-panel-pad max-w-3xl">
        <div className="flex justify-end mb-4">
          <button onClick={detect} disabled={detecting} className="ch-btn ch-btn-primary">
            <i className={detecting ? 'ri-loader-4-line animate-spin' : 'ri-search-eye-line'} />
            {detecting ? '检测中…' : '检测重复报道'}
          </button>
        </div>

        {loading && <div className="text-center py-8 text-sm">加载中…</div>}

        {!loading && groups.length === 0 && (
          <Empty icon="ri-search-eye-line" text="点击检测，AI 会自动找出同一事件的多源报道" />
        )}

        <div className="space-y-4">
          {groups.map((g) => (
            <div key={g.id} className="ch-card p-5">
              <div className="flex items-center gap-2 mb-3">
                <i className="ri-file-copy-line" style={{ color: 'var(--color-accent)' }} />
                <span className="text-sm font-semibold">{g.title}</span>
                <span
                  className="text-xs px-2 py-0.5 rounded-full"
                  style={{
                    background: 'var(--color-bg-secondary)',
                    color: 'var(--color-text-tertiary)'
                  }}
                >
                  {g.articles.length} 篇
                </span>
              </div>
              <div className="space-y-2">
                {g.articles.map((item) => (
                  <div
                    key={item.article.id}
                    className="flex items-start gap-3 p-3 rounded cursor-pointer hover:bg-[var(--color-bg-secondary)]"
                    onClick={() => {
                      selectArticle(item.article.id)
                      setPanel('reader')
                    }}
                  >
                    <div
                      className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                      style={{ background: 'var(--color-accent)' }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm">{item.article.title}</div>
                      <div
                        className="text-xs mt-0.5"
                        style={{ color: 'var(--color-text-tertiary)' }}
                      >
                        来源：{item.source_perspective || item.article.feed_title || '未知'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
