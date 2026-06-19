import { useState } from 'react'
import { useStore } from '../store'
import { inp } from '../styles'
import type { Feed } from '../../../shared/types'

interface Props {
  feed: Feed
  onClose: () => void
}

export default function EditFeedModal({ feed, onClose }: Props): JSX.Element {
  const { folders, updateFeed, toast } = useStore()
  const [title, setTitle] = useState(feed.title)
  const [folderId, setFolderId] = useState<number | null>(feed.folder_id)
  const [fetchInterval, setFetchInterval] = useState(feed.fetch_interval ?? 0)
  const [autoSummarize, setAutoSummarize] = useState(!!feed.auto_summarize)
  const [muted, setMuted] = useState(!!feed.muted)

  const save = async (): Promise<void> => {
    await updateFeed(feed.id, {
      title,
      folder_id: folderId,
      fetch_interval: fetchInterval || 0,
      auto_summarize: autoSummarize,
      muted: muted
    })
    toast('订阅源已更新', 'success')
    onClose()
  }

  return (
    <div className="modal-overlay flex items-center justify-center" onClick={onClose}>
      <div className="modal-panel w-[440px] p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold tracking-tight">编辑订阅源</h2>
          <button onClick={onClose} className="ch-icon-btn">
            <i className="ri-close-line" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-xs block mb-1" style={{ color: 'var(--color-text-secondary)' }}>
              标题
            </label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} style={inp} />
          </div>

          <div>
            <label className="text-xs block mb-1" style={{ color: 'var(--color-text-secondary)' }}>
              地址
            </label>
            <input value={feed.url} disabled style={{ ...inp, opacity: 0.6 }} />
          </div>

          <div>
            <label className="text-xs block mb-1" style={{ color: 'var(--color-text-secondary)' }}>
              文件夹
            </label>
            <select
              value={folderId ?? ''}
              onChange={(e) => setFolderId(e.target.value ? Number(e.target.value) : null)}
              style={inp}
            >
              <option value="">无文件夹</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs block mb-1" style={{ color: 'var(--color-text-secondary)' }}>
              单独抓取间隔（分钟，0 表示使用全局设置）
            </label>
            <input
              type="number"
              value={fetchInterval}
              onChange={(e) => setFetchInterval(Number(e.target.value))}
              style={inp}
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm">自动总结</span>
            <button
              onClick={() => setAutoSummarize(!autoSummarize)}
              className="w-10 h-5 rounded-full relative transition-colors shrink-0"
              style={{
                background: autoSummarize ? 'var(--color-accent)' : 'var(--color-bg-tertiary)'
              }}
            >
              <span
                className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all"
                style={{ left: autoSummarize ? 22 : 2 }}
              />
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm">静音（暂停抓取）</span>
            <button
              onClick={() => setMuted(!muted)}
              className="w-10 h-5 rounded-full relative transition-colors shrink-0"
              style={{ background: muted ? 'var(--color-danger)' : 'var(--color-bg-tertiary)' }}
            >
              <span
                className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all"
                style={{ left: muted ? 22 : 2 }}
              />
            </button>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <button onClick={onClose} className="ch-btn">
            取消
          </button>
          <button onClick={save} className="ch-btn ch-btn-primary">
            保存
          </button>
        </div>
      </div>
    </div>
  )
}
