import { useState } from 'react'
import { useStore } from '../store'
import { Header, Empty } from './ui'
import { inp } from '../styles'

export default function AITaskPanel(): JSX.Element {
  const { aiTasks, createAITask, removeAITask, runAITask, setPanel, settings } = useStore()
  const [name, setName] = useState('')
  const [query, setQuery] = useState('')
  const [interval, setInterval] = useState(360)
  const [running, setRunning] = useState<number | null>(null)

  const add = (): void => {
    if (!name.trim() || !query.trim()) return
    createAITask({
      name: name.trim(),
      type: 'news_brief',
      query: query.trim(),
      interval_minutes: interval,
      model: settings?.aiModel || 'deepseek-chat',
      enabled: 1
    })
    setName('')
    setQuery('')
  }

  const run = async (id: number): Promise<void> => {
    setRunning(id)
    try {
      await runAITask(id)
    } finally {
      setRunning(null)
    }
  }

  return (
    <div className="h-full overflow-y-auto" style={{ background: 'var(--color-bg)' }}>
      <Header
        title="AI 定时任务"
        subtitle="定时让 AI 上网检索某主题并生成简报"
        icon="ri-time-line"
        onClose={() => setPanel('reader')}
      />
      <div className="ch-panel-pad max-w-2xl">
        <div className="ch-card p-5 mb-6 space-y-3">
          <div className="text-sm font-semibold">新建 AI 检索任务</div>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="任务名称，如：每日 AI 行业简报"
            style={inp}
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="检索主题，如：大模型 最新进展"
            style={inp}
          />
          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
              每
            </span>
            <input
              type="number"
              value={interval}
              onChange={(e) => setInterval(Number(e.target.value))}
              style={{ ...inp, width: 90 }}
            />
            <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
              分钟生成一次
            </span>
            <div className="flex-1" />
            <button onClick={add} className="ch-btn ch-btn-primary">
              <i className="ri-add-line" /> 添加任务
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {aiTasks.length === 0 && (
            <Empty icon="ri-robot-line" text="暂无 AI 任务，添加主题让 AI 定时为你检索总结" />
          )}
          {aiTasks.map((t) => (
            <div key={t.id} className="ch-card flex items-center gap-3 p-3.5">
              <span
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0"
                style={{ background: 'var(--color-accent-soft)', color: 'var(--color-accent)' }}
              >
                <i className="ri-robot-2-line" />
              </span>
              <div className="flex-1">
                <div className="text-sm font-medium">{t.name}</div>
                <div className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
                  {t.query} · 每 {t.interval_minutes} 分钟{' '}
                  {t.last_run_at
                    ? `· 上次 ${new Date(t.last_run_at).toLocaleString()}`
                    : '· 未运行'}
                </div>
              </div>
              <button onClick={() => run(t.id)} className="ch-btn">
                <i
                  className={running === t.id ? 'ri-loader-4-line animate-spin' : 'ri-play-line'}
                />{' '}
                生成简报
              </button>
              <button
                onClick={() => removeAITask(t.id)}
                className="ch-icon-btn"
                title="删除"
                style={{ color: 'var(--color-danger)' }}
              >
                <i className="ri-delete-bin-7-line" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
