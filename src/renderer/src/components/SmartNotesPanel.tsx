/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from 'react'
import { useStore } from '../store'
import { Header } from './ui'
import type { SmartNote } from '../../../shared/types'

const api = window.api

export default function SmartNotesPanel(): JSX.Element {
  const toast = useStore((s) => s.toast)
  const [notes, setNotes] = useState<
    (SmartNote & { article_title?: string; highlight_text?: string })[]
  >([])
  const [loading, setLoading] = useState(false)
  const [findingConnections, setFindingConnections] = useState<number | null>(null)

  const loadNotes = async (): Promise<void> => {
    setLoading(true)
    try {
      const list = (await api.smartNotes.listAll()) as (SmartNote & {
        article_title?: string
        highlight_text?: string
      })[]
      setNotes(list)
    } catch {
      /* */
    }
    setLoading(false)
  }

  useEffect(() => {
    loadNotes()
  }, [])

  const findConnections = async (noteId: number): Promise<void> => {
    setFindingConnections(noteId)
    try {
      const connections = (await api.smartNotes.findConnections(noteId)) as number[]
      setNotes((prev) => prev.map((n) => (n.id === noteId ? { ...n, connections } : n)))
      toast(`发现 ${connections.length} 条关联`, 'success')
    } catch {
      toast('查找关联失败', 'error')
    }
    setFindingConnections(null)
  }

  const removeNote = async (id: number): Promise<void> => {
    await api.smartNotes.remove(id)
    setNotes((prev) => prev.filter((n) => n.id !== id))
  }

  return (
    <div className="panel-shell">
      <Header
        title="AI 智能笔记"
        subtitle="标注文字后 AI 自动分析，发现知识之间的隐藏关联"
        icon="ri-brain-line"
        onClose={() => useStore.setState({ panel: 'reader' })}
      />

      <div className="panel-body smooth-scroll">
        {loading && (
          <div className="flex flex-col gap-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-24 rounded-lg" />
            ))}
          </div>
        )}

        {!loading && notes.length === 0 && (
          <div className="empty-state">
            <div className="empty-state-icon">
              <i className="ri-lightbulb-line" />
            </div>
            <div className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>
              还没有智能笔记
            </div>
            <div className="text-xs mt-1.5" style={{ color: 'var(--color-text-tertiary)' }}>
              在阅读文章时选中文字并添加标注，AI 会自动生成智能笔记
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3">
          {notes.map((note) => (
            <div
              key={note.id}
              className="p-4 rounded-lg border stagger-item"
              style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
            >
              {/* Header */}
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1 min-w-0">
                  <div
                    className="text-xs font-medium truncate"
                    style={{ color: 'var(--color-accent)' }}
                  >
                    {note.article_title || '未知文章'}
                  </div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--color-text-tertiary)' }}>
                    {new Date(note.created_at).toLocaleDateString('zh-CN')}
                  </div>
                </div>
                <button
                  onClick={() => removeNote(note.id)}
                  className="ch-icon-btn"
                  style={{ width: 22, height: 22 }}
                >
                  <i className="ri-close-line text-xs" />
                </button>
              </div>

              {/* Highlighted text */}
              {note.highlight_text && (
                <div
                  className="text-sm mb-2 pl-3 border-l-2"
                  style={{
                    borderColor: 'var(--color-accent)',
                    color: 'var(--color-text-secondary)',
                    fontStyle: 'italic'
                  }}
                >
                  &ldquo;{note.highlight_text}&rdquo;
                </div>
              )}

              {/* AI Context */}
              <div className="mb-2">
                <div
                  className="text-xs font-medium mb-0.5"
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  <i className="ri-bookmark-line mr-1" />
                  上下文
                </div>
                <div className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                  {note.ai_context}
                </div>
              </div>

              {/* AI Insight */}
              <div
                className="p-2.5 rounded-md mb-2"
                style={{ background: 'var(--color-accent-soft)' }}
              >
                <div
                  className="text-xs font-medium mb-0.5"
                  style={{ color: 'var(--color-accent)' }}
                >
                  <i className="ri-sparkling-line mr-1" />
                  AI 洞察
                </div>
                <div className="text-sm" style={{ color: 'var(--color-text)' }}>
                  {note.ai_insight}
                </div>
              </div>

              {/* Connections */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => findConnections(note.id)}
                  disabled={findingConnections === note.id}
                  className="ch-btn ch-btn-sm"
                >
                  {findingConnections === note.id ? (
                    <i className="ri-loader-4-line animate-spin mr-1" />
                  ) : (
                    <i className="ri-link mr-1" />
                  )}
                  发现关联
                </button>
                {note.connections && note.connections.length > 0 && (
                  <span className="text-xs" style={{ color: 'var(--color-success)' }}>
                    <i className="ri-links-line mr-0.5" />
                    {note.connections.length} 条知识关联
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
