/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from 'react'
import { useStore } from '../store'
import { Header, Empty } from './ui'
import type { Topic, Article } from '../../../shared/types'

const api = window.api

export default function TopicTrackerPanel(): JSX.Element {
  const { setPanel, selectArticle, toast } = useStore()
  const [topics, setTopics] = useState<Topic[]>([])
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null)
  const [articles, setArticles] = useState<Article[]>([])
  const [summary, setSummary] = useState('')
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [loadingSummary, setLoadingSummary] = useState(false)

  const loadTopics = async (): Promise<void> => {
    const data = (await api.topics.list()) as Topic[]
    setTopics(data)
  }

  useEffect(() => {
    loadTopics()
  }, [])

  const selectTopic = async (t: Topic): Promise<void> => {
    setSelectedTopic(t)
    setSummary('')
    const arts = (await api.topics.getArticles(t.id)) as Article[]
    setArticles(arts)
  }

  const createTopic = async (): Promise<void> => {
    if (!newName.trim()) return
    await api.topics.create(newName.trim(), newDesc.trim() || undefined)
    setNewName('')
    setNewDesc('')
    setCreating(false)
    toast('主题已创建', 'success')
    loadTopics()
  }

  const removeTopic = async (id: number): Promise<void> => {
    await api.topics.remove(id)
    if (selectedTopic?.id === id) {
      setSelectedTopic(null)
      setArticles([])
    }
    loadTopics()
  }

  const genSummary = async (): Promise<void> => {
    if (!selectedTopic) return
    setLoadingSummary(true)
    try {
      const s = (await api.topics.generateSummary(selectedTopic.id)) as string
      setSummary(s)
    } catch (e) {
      toast(e instanceof Error ? e.message : '生成失败', 'error')
    }
    setLoadingSummary(false)
  }

  return (
    <div className="h-full overflow-y-auto" style={{ background: 'var(--color-bg)' }}>
      <Header
        title="AI 主题追踪"
        subtitle="像追剧一样追踪一个话题的发展脉络"
        icon="ri-focus-3-line"
        onClose={() => setPanel('reader')}
      />
      <div className="ch-panel-pad max-w-3xl">
        {/* Topic list */}
        <div className="flex items-center justify-between mb-4">
          <div className="text-sm font-semibold">我的追踪主题</div>
          <button onClick={() => setCreating(true)} className="ch-btn">
            <i className="ri-add-line" /> 新建主题
          </button>
        </div>

        {creating && (
          <div className="ch-card p-4 mb-4 space-y-3">
            <input
              className="ch-input w-full"
              placeholder="主题名称（如：AI 大模型竞争）"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              autoFocus
            />
            <input
              className="ch-input w-full"
              placeholder="描述（可选）"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
            />
            <div className="flex gap-2">
              <button onClick={createTopic} className="ch-btn ch-btn-primary">
                创建
              </button>
              <button onClick={() => setCreating(false)} className="ch-btn">
                取消
              </button>
            </div>
          </div>
        )}

        {topics.length === 0 && !creating && (
          <Empty
            icon="ri-compass-discover-line"
            text="创建一个主题开始追踪，AI 会自动匹配相关文章"
          />
        )}

        <div className="ch-autogrid-wide gap-3 mb-6">
          {topics.map((t) => (
            <div
              key={t.id}
              className={`ch-card p-4 cursor-pointer transition-shadow hover:shadow-md ${selectedTopic?.id === t.id ? 'ring-2 ring-[var(--color-accent)]' : ''}`}
              onClick={() => selectTopic(t)}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm font-medium">{t.name}</div>
                  {t.description && (
                    <div className="text-xs mt-0.5" style={{ color: 'var(--color-text-tertiary)' }}>
                      {t.description}
                    </div>
                  )}
                </div>
                <button
                  className="ch-icon-btn opacity-50 hover:opacity-100"
                  onClick={(e) => {
                    e.stopPropagation()
                    removeTopic(t.id)
                  }}
                >
                  <i className="ri-delete-bin-6-line" />
                </button>
              </div>
              <div className="text-xs mt-2" style={{ color: 'var(--color-text-tertiary)' }}>
                {t.article_count ?? 0} 篇相关文章
              </div>
            </div>
          ))}
        </div>

        {/* Selected topic detail */}
        {selectedTopic && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-semibold">「{selectedTopic.name}」相关文章</div>
              <button
                onClick={genSummary}
                disabled={loadingSummary}
                className="ch-btn ch-btn-primary"
              >
                <i
                  className={loadingSummary ? 'ri-loader-4-line animate-spin' : 'ri-file-text-line'}
                />
                {loadingSummary ? '生成中…' : '生成进展摘要'}
              </button>
            </div>

            {summary && (
              <div
                className="ch-card p-4 mb-4 text-sm whitespace-pre-wrap leading-relaxed"
                style={{ background: 'var(--color-accent-soft)' }}
              >
                {summary}
              </div>
            )}

            <div className="space-y-2">
              {articles.map((a) => (
                <div
                  key={a.id}
                  className="ch-card p-3 cursor-pointer hover:shadow-sm"
                  onClick={() => {
                    selectArticle(a.id)
                    setPanel('reader')
                  }}
                >
                  <div className="text-sm font-medium">{a.title}</div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
                      {a.feed_title}
                    </span>
                    {a.published_at && (
                      <span className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
                        {new Date(a.published_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
              ))}
              {articles.length === 0 && (
                <div
                  className="text-xs py-4 text-center"
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  暂无匹配文章
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
