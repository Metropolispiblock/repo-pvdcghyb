/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from 'react'
import { useStore } from '../store'
import { runGated } from '../proGate'
import { Header } from './ui'
import type { TeamSpace, TeamAnnotation } from '../../../shared/types'

const api = window.api

export default function TeamSpacePanel(): JSX.Element {
  const toast = useStore((s) => s.toast)
  const [spaces, setSpaces] = useState<TeamSpace[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedSpace, setSelectedSpace] = useState<TeamSpace | null>(null)
  const [annotations, setAnnotations] = useState<TeamAnnotation[]>([])
  const [showCreate, setShowCreate] = useState(false)
  const [newName, setNewName] = useState('')

  const loadSpaces = async (): Promise<void> => {
    setLoading(true)
    try {
      const list = (await api.teamSpace.list()) as TeamSpace[]
      setSpaces(list)
    } catch {
      /* */
    }
    setLoading(false)
  }

  useEffect(() => {
    loadSpaces()
  }, [])

  const createSpace = async (): Promise<void> => {
    if (!newName.trim()) return
    try {
      const space = (await runGated('teamSpace', () => api.teamSpace.create(newName.trim()))) as
        | TeamSpace
        | undefined
      if (space) {
        setSpaces((prev) => [space, ...prev])
        setNewName('')
        setShowCreate(false)
        toast('团队空间已创建', 'success')
      }
    } catch {
      toast('创建失败', 'error')
    }
  }

  const openSpace = async (space: TeamSpace): Promise<void> => {
    setSelectedSpace(space)
    try {
      const anns = (await api.teamSpace.getAnnotations(space.id)) as TeamAnnotation[]
      setAnnotations(anns)
    } catch {
      /* */
    }
  }

  const removeSpace = async (id: number): Promise<void> => {
    await api.teamSpace.remove(id)
    setSpaces((prev) => prev.filter((s) => s.id !== id))
    if (selectedSpace?.id === id) setSelectedSpace(null)
  }

  if (selectedSpace) {
    return (
      <div className="panel-shell">
        <div className="panel-header">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setSelectedSpace(null)}
              className="ch-icon-btn shrink-0"
              title="返回"
            >
              <i className="ri-arrow-left-line" />
            </button>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold tracking-tight truncate">
                {selectedSpace.name}
              </h2>
              <div className="text-xs truncate" style={{ color: 'var(--color-text-tertiary)' }}>
                {selectedSpace.members.length} 位成员 · {annotations.length} 条标注
              </div>
            </div>
          </div>
        </div>

        <div className="panel-body smooth-scroll">
          {/* Members */}
          <div className="mb-5">
            <h3 className="text-sm font-medium mb-2">成员</h3>
            <div className="flex gap-2">
              {selectedSpace.members.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border"
                  style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
                >
                  <div
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] text-white"
                    style={{ background: 'var(--color-accent)' }}
                  >
                    {m.name[0]}
                  </div>
                  <span className="text-xs">{m.name}</span>
                  <span
                    className="text-[10px] px-1 py-0.5 rounded"
                    style={{
                      background: 'var(--color-bg-secondary)',
                      color: 'var(--color-text-tertiary)'
                    }}
                  >
                    {m.role === 'admin' ? '管理员' : m.role === 'editor' ? '编辑' : '阅读'}
                  </span>
                </div>
              ))}
              <button
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-dashed"
                style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-tertiary)' }}
              >
                <i className="ri-add-line text-xs" />
                <span className="text-xs">邀请</span>
              </button>
            </div>
          </div>

          {/* Annotations */}
          <h3 className="text-sm font-medium mb-2">团队标注</h3>
          {annotations.length === 0 && (
            <div
              className="text-sm py-4 text-center"
              style={{ color: 'var(--color-text-tertiary)' }}
            >
              还没有标注，在阅读文章时可将高亮分享到此空间
            </div>
          )}
          <div className="flex flex-col gap-2">
            {annotations.map((ann) => (
              <div
                key={ann.id}
                className="p-3 rounded-lg border"
                style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <div
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] text-white"
                    style={{ background: 'var(--color-accent)' }}
                  >
                    {ann.member_name[0]}
                  </div>
                  <span className="text-xs font-medium">{ann.member_name}</span>
                  <span className="text-[10px]" style={{ color: 'var(--color-text-tertiary)' }}>
                    {new Date(ann.created_at).toLocaleDateString('zh-CN')}
                  </span>
                </div>
                <div
                  className="text-sm pl-3 border-l-2 mb-1"
                  style={{ borderColor: 'var(--color-accent)', fontStyle: 'italic' }}
                >
                  &ldquo;{ann.text}&rdquo;
                </div>
                {ann.note && (
                  <div className="text-xs mt-1" style={{ color: 'var(--color-text-secondary)' }}>
                    💬 {ann.note}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="panel-shell">
      <Header
        title="团队协作"
        subtitle="共享订阅源、标注和简报，让团队信息同频"
        icon="ri-team-line"
        onClose={() => useStore.setState({ panel: 'reader' })}
        actions={
          <button onClick={() => setShowCreate(true)} className="ch-btn ch-btn-primary ch-btn-sm">
            <i className="ri-add-line mr-1" />
            新建空间
          </button>
        }
      />

      <div className="panel-body">
        {showCreate && (
          <div
            className="p-4 rounded-lg border mb-4"
            style={{ borderColor: 'var(--color-accent)', background: 'var(--color-surface)' }}
          >
            <h3 className="text-sm font-medium mb-2">创建团队空间</h3>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="空间名称（如：产品团队、投研组）"
              className="ch-input mb-3"
              onKeyDown={(e) => e.key === 'Enter' && createSpace()}
            />
            <div className="flex gap-2">
              <button onClick={createSpace} className="ch-btn ch-btn-primary ch-btn-sm">
                创建
              </button>
              <button onClick={() => setShowCreate(false)} className="ch-btn ch-btn-sm">
                取消
              </button>
            </div>
          </div>
        )}

        {loading && (
          <div className="text-sm" style={{ color: 'var(--color-text-tertiary)' }}>
            加载中...
          </div>
        )}

        {!loading && spaces.length === 0 && !showCreate && (
          <div className="empty-state">
            <div className="empty-state-icon">
              <i className="ri-team-line" />
            </div>
            <div className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>
              创建你的第一个团队空间
            </div>
            <div className="text-xs mt-1.5" style={{ color: 'var(--color-text-tertiary)' }}>
              邀请团队成员共同阅读、标注、讨论，让信息不再孤岛
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3">
          {spaces.map((space) => (
            <div
              key={space.id}
              className="p-4 rounded-lg border cursor-pointer hover:shadow-md transition-all"
              style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
              onClick={() => openSpace(space)}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <i className="ri-team-line" style={{ color: 'var(--color-accent)' }} />
                  <span className="text-sm font-semibold">{space.name}</span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    removeSpace(space.id)
                  }}
                  className="ch-icon-btn"
                  style={{ width: 24, height: 24 }}
                >
                  <i className="ri-delete-bin-line text-xs" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex -space-x-1.5">
                  {space.members.slice(0, 4).map((m) => (
                    <div
                      key={m.id}
                      className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] text-white border border-white"
                      style={{ background: 'var(--color-accent)' }}
                    >
                      {m.name[0]}
                    </div>
                  ))}
                </div>
                <span className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
                  {space.members.length} 位成员
                </span>
                <span className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
                  · 创建于 {new Date(space.created_at).toLocaleDateString('zh-CN')}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
