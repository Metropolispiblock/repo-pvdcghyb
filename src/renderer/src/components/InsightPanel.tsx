/* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
import { useState, useEffect } from 'react'
import { useStore } from '../store'
import type { ArticleInsight } from '../../../shared/types'

const api = window.api

export default function InsightPanel({ articleId }: { articleId: number }): JSX.Element {
  const { toast, selectArticle, setPanel } = useStore()
  const [insight, setInsight] = useState<ArticleInsight | null>(null)
  const [loading, setLoading] = useState(false)
  const [relatedArticles, setRelatedArticles] = useState<{ id: number; title: string }[]>([])

  const loadRelated = async (ids: number[]): Promise<void> => {
    const articles: { id: number; title: string }[] = []
    for (const id of ids.slice(0, 5)) {
      const a = await api.articles.get(id)
      if (a) articles.push({ id: (a as { id: number }).id, title: (a as { title: string }).title })
    }
    setRelatedArticles(articles)
  }

  const loadInsight = async (): Promise<void> => {
    const cached = (await api.insights.get(articleId)) as ArticleInsight | null
    if (cached) {
      setInsight(cached)
      loadRelated(cached.related_article_ids)
    }
  }

  useEffect(() => {
    loadInsight()
  }, [articleId])

  const generate = async (): Promise<void> => {
    setLoading(true)
    try {
      const result = (await api.insights.generate(articleId)) as ArticleInsight
      setInsight(result)
      loadRelated(result.related_article_ids)
      toast('洞察分析完成', 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : '分析失败', 'error')
    }
    setLoading(false)
  }

  const stanceLabel: Record<string, { text: string; color: string }> = {
    positive: { text: '正面', color: 'var(--color-success, #16a34a)' },
    negative: { text: '负面', color: 'var(--color-danger)' },
    neutral: { text: '中性', color: 'var(--color-text-secondary)' },
    mixed: { text: '混合', color: 'var(--color-warning, #f59e0b)' }
  }

  if (!insight && !loading) {
    return (
      <div className="p-4 border-t" style={{ borderColor: 'var(--color-border)' }}>
        <button onClick={generate} className="ch-btn ch-btn-primary w-full">
          <i className="ri-sparkling-line" /> AI 深度洞察
        </button>
        <div className="text-xs text-center mt-2" style={{ color: 'var(--color-text-tertiary)' }}>
          分析观点立场 · 检测偏见 · 发现关联
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="p-4 border-t text-center" style={{ borderColor: 'var(--color-border)' }}>
        <i className="ri-loader-4-line animate-spin" /> AI 正在分析…
      </div>
    )
  }

  if (!insight) return <></>

  return (
    <div
      className="border-t p-4 space-y-4"
      style={{ borderColor: 'var(--color-border)', background: 'var(--color-bg-secondary)' }}
    >
      <div
        className="flex items-center gap-2 text-xs font-semibold"
        style={{ color: 'var(--color-accent)' }}
      >
        <i className="ri-sparkling-line" /> AI 洞察分析
      </div>

      {/* Stance */}
      <div className="flex items-center gap-2">
        <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
          立场倾向：
        </span>
        <span
          className="text-xs font-medium px-2 py-0.5 rounded-full"
          style={{
            background: 'var(--color-bg)',
            color: stanceLabel[insight.stance]?.color ?? 'inherit'
          }}
        >
          {stanceLabel[insight.stance]?.text ?? insight.stance}
        </span>
      </div>

      {/* Viewpoints */}
      {insight.viewpoints.length > 0 && (
        <div>
          <div className="text-xs font-medium mb-2">核心观点</div>
          <div className="space-y-2">
            {insight.viewpoints.map((v, i) => (
              <div key={i} className="ch-card p-3">
                <div className="text-xs font-medium mb-1">{v.point}</div>
                <div className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
                  依据：{v.evidence}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bias */}
      {insight.bias_indicators.length > 0 && (
        <div>
          <div className="text-xs font-medium mb-2">偏见指标</div>
          <div className="flex flex-wrap gap-1.5">
            {insight.bias_indicators.map((b, i) => (
              <span
                key={i}
                className="text-xs px-2 py-0.5 rounded-full"
                style={{
                  background: 'var(--color-warning-soft, #fef3c7)',
                  color: 'var(--color-warning, #b45309)'
                }}
              >
                {b}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Knowledge connections */}
      {insight.knowledge_connections.length > 0 && (
        <div>
          <div className="text-xs font-medium mb-2">知识关联</div>
          <div className="space-y-1">
            {insight.knowledge_connections.map((c, i) => (
              <div key={i} className="text-xs flex items-start gap-1.5">
                <i className="ri-link shrink-0 mt-0.5" style={{ color: 'var(--color-accent)' }} />
                {c}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Related articles */}
      {relatedArticles.length > 0 && (
        <div>
          <div className="text-xs font-medium mb-2">相关文章</div>
          <div className="space-y-1">
            {relatedArticles.map((a) => (
              <div
                key={a.id}
                className="text-xs cursor-pointer hover:underline truncate"
                style={{ color: 'var(--color-accent)' }}
                onClick={() => {
                  selectArticle(a.id)
                  setPanel('reader')
                }}
              >
                <i className="ri-article-line" /> {a.title}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
