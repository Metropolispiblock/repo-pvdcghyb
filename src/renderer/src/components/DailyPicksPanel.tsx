/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from 'react'
import { useStore } from '../store'
import { Header, Empty } from './ui'
import type { DailyPick } from '../../../shared/types'

const api = window.api

export default function DailyPicksPanel(): JSX.Element {
  const { setPanel, selectArticle, toast } = useStore()
  const [picks, setPicks] = useState<DailyPick[]>([])
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)

  const loadPicks = async (): Promise<void> => {
    setLoading(true)
    const data = (await api.dailyPicks.get()) as DailyPick[]
    setPicks(data)
    setLoading(false)
  }

  useEffect(() => {
    loadPicks()
  }, [])

  const generate = async (): Promise<void> => {
    setGenerating(true)
    toast('AI 正在分析未读文章，选出今日必读…')
    try {
      const data = (await api.dailyPicks.generate()) as DailyPick[]
      setPicks(data)
      toast('今日精选已生成', 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : '生成失败', 'error')
    }
    setGenerating(false)
  }

  const dismiss = async (articleId: number): Promise<void> => {
    await api.dailyPicks.dismiss(articleId)
    setPicks((p) => p.filter((x) => x.article_id !== articleId))
  }

  return (
    <div className="h-full overflow-y-auto" style={{ background: 'var(--color-bg)' }}>
      <Header
        title="AI 今日精选"
        subtitle="基于信息价值、时效性、你的兴趣，AI 挑选最值得阅读的文章"
        icon="ri-sparkling-2-line"
        onClose={() => setPanel('reader')}
      />
      <div className="ch-panel-pad max-w-2xl">
        <div className="flex justify-between items-center mb-5">
          <div className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
            {new Date().toLocaleDateString('zh-CN', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              weekday: 'long'
            })}
          </div>
          <button onClick={generate} disabled={generating} className="ch-btn ch-btn-primary">
            <i className={generating ? 'ri-loader-4-line animate-spin' : 'ri-sparkling-line'} />
            {generating ? '生成中…' : '生成今日精选'}
          </button>
        </div>

        {loading && <div className="text-center py-8 text-sm">加载中…</div>}

        {!loading && picks.length === 0 && (
          <Empty icon="ri-sparkling-line" text="点击生成今日精选，让 AI 帮你挑选最值得读的文章" />
        )}

        <div className="space-y-3">
          {picks.map((pick, i) => (
            <div
              key={pick.article_id}
              className="ch-card p-4 cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => {
                selectArticle(pick.article_id)
                setPanel('reader')
              }}
            >
              <div className="flex items-start gap-3">
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold"
                  style={{
                    background: 'var(--color-accent-soft)',
                    color: 'var(--color-accent)'
                  }}
                >
                  {i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium leading-snug mb-1">
                    {pick.article?.title ?? `文章 #${pick.article_id}`}
                  </div>
                  <div className="text-xs mb-1.5" style={{ color: 'var(--color-text-tertiary)' }}>
                    {pick.article?.feed_title}
                  </div>
                  <div
                    className="text-xs flex items-center gap-1"
                    style={{ color: 'var(--color-accent)' }}
                  >
                    <i className="ri-lightbulb-line" />
                    {pick.reason}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className="text-xs px-2 py-0.5 rounded-full font-medium"
                    style={{
                      background:
                        pick.score >= 80
                          ? 'var(--color-success-soft, #dcfce7)'
                          : 'var(--color-bg-secondary)',
                      color:
                        pick.score >= 80
                          ? 'var(--color-success, #16a34a)'
                          : 'var(--color-text-secondary)'
                    }}
                  >
                    {pick.score}分
                  </span>
                  <button
                    className="ch-icon-btn opacity-50 hover:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation()
                      dismiss(pick.article_id)
                    }}
                    title="不感兴趣"
                  >
                    <i className="ri-close-line" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
