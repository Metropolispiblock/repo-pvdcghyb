import { useState } from 'react'
import { useStore } from '../store'
import { Header, Empty } from './ui'
import { renderMarkdown } from '../markdown'

export default function BriefingPanel(): JSX.Element {
  const { briefings, removeBriefing, setPanel, toast } = useStore()
  const [selected, setSelected] = useState<number | null>(briefings[0]?.id ?? null)
  const current = briefings.find((b) => b.id === selected) ?? briefings[0]

  const exportMarkdown = (): void => {
    if (!current) return
    const md = `# ${current.title}\n\n> ${new Date(current.created_at).toLocaleString()}\n\n${current.content}`
    const blob = new Blob([md], { type: 'text/markdown' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${current.title.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60) || 'briefing'}.md`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const copyMarkdown = async (): Promise<void> => {
    if (!current) return
    await navigator.clipboard.writeText(`# ${current.title}\n\n${current.content}`)
    toast('已复制到剪贴板', 'success')
  }

  return (
    <div className="h-full flex flex-col" style={{ background: 'var(--color-bg)' }}>
      <Header
        title="简报库"
        subtitle="AI 生成的聚合简报与定时检索报告"
        icon="ri-newspaper-line"
        onClose={() => setPanel('reader')}
      />
      <div className="flex flex-1 overflow-hidden">
        <div
          className="w-64 border-r overflow-y-auto shrink-0"
          style={{ borderColor: 'var(--color-border)' }}
        >
          {briefings.length === 0 && (
            <div className="p-4">
              <Empty icon="ri-newspaper-line" text="暂无简报" />
            </div>
          )}
          {briefings.map((b) => (
            <div
              key={b.id}
              onClick={() => setSelected(b.id)}
              className="px-4 py-3 cursor-pointer border-b article-row"
              style={{
                borderColor: 'var(--color-border)',
                background: current?.id === b.id ? 'var(--color-accent-soft)' : 'transparent',
                boxShadow: current?.id === b.id ? 'inset 3px 0 0 var(--color-accent)' : 'none'
              }}
            >
              <div className="text-sm font-medium line-clamp-2">{b.title}</div>
              <div className="text-xs mt-1" style={{ color: 'var(--color-text-tertiary)' }}>
                {new Date(b.created_at).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto ch-panel-pad">
          {current ? (
            <div className="max-w-2xl">
              <div className="flex items-center justify-between mb-4 gap-2">
                <h1 className="text-lg font-semibold tracking-tight">{current.title}</h1>
                <div className="flex items-center gap-2 shrink-0">
                  <button onClick={copyMarkdown} className="ch-btn ch-btn-ghost">
                    <i className="ri-clipboard-line" /> 复制
                  </button>
                  <button onClick={exportMarkdown} className="ch-btn ch-btn-secondary">
                    <i className="ri-download-2-line" /> 导出 MD
                  </button>
                  {current.id > 0 && (
                    <button
                      onClick={() => removeBriefing(current.id)}
                      className="ch-btn ch-btn-danger"
                    >
                      <i className="ri-delete-bin-7-line" /> 删除
                    </button>
                  )}
                </div>
              </div>
              <div
                className="article-content text-sm"
                dangerouslySetInnerHTML={{ __html: renderMarkdown(current.content) }}
              />
            </div>
          ) : (
            <Empty icon="ri-newspaper-line" text="选择左侧简报查看" />
          )}
        </div>
      </div>
    </div>
  )
}
