import { useState } from 'react'
import { useStore } from '../store'
import { Header } from './ui'
import type { DiversityReport } from '../../../shared/types'

const api = window.api

export default function DiversityPanel(): JSX.Element {
  const { setPanel, toast } = useStore()
  const [report, setReport] = useState<DiversityReport | null>(null)
  const [loading, setLoading] = useState(false)

  const generate = async (): Promise<void> => {
    setLoading(true)
    try {
      const r = (await api.diversity.report()) as DiversityReport
      setReport(r)
    } catch (e) {
      toast(e instanceof Error ? e.message : '分析失败', 'error')
    }
    setLoading(false)
  }

  const scoreColor = (s: number): string => {
    if (s >= 70) return 'var(--color-success, #16a34a)'
    if (s >= 40) return 'var(--color-warning, #f59e0b)'
    return 'var(--color-danger)'
  }

  return (
    <div className="h-full overflow-y-auto" style={{ background: 'var(--color-bg)' }}>
      <Header
        title="信息茧房检测"
        subtitle="分析你的阅读偏向，发现被忽略的视角"
        icon="ri-bubble-chart-line"
        onClose={() => setPanel('reader')}
      />
      <div className="ch-panel-pad max-w-2xl">
        {!report && (
          <div className="text-center py-12">
            <i className="ri-shield-check-line text-4xl" style={{ color: 'var(--color-accent)' }} />
            <div className="text-sm mt-4 mb-4" style={{ color: 'var(--color-text-secondary)' }}>
              AI 将分析你最近 30 天的阅读记录，
              <br />
              检测信息多样性并给出改善建议
            </div>
            <button onClick={generate} disabled={loading} className="ch-btn ch-btn-primary">
              <i className={loading ? 'ri-loader-4-line animate-spin' : 'ri-shield-check-line'} />
              {loading ? '分析中…' : '开始检测'}
            </button>
          </div>
        )}

        {report && (
          <div className="space-y-6">
            {/* Score */}
            <div className="text-center py-6">
              <div className="text-5xl font-bold" style={{ color: scoreColor(report.score) }}>
                {report.score}
              </div>
              <div className="text-sm mt-2" style={{ color: 'var(--color-text-secondary)' }}>
                信息多样性评分
              </div>
              <div className="text-xs mt-1" style={{ color: 'var(--color-text-tertiary)' }}>
                {report.score >= 70
                  ? '你的信息摄入比较均衡'
                  : report.score >= 40
                    ? '存在一定的信息集中倾向'
                    : '信息茧房倾向明显，建议拓展阅读范围'}
              </div>
            </div>

            {/* Topic concentration */}
            <div className="ch-card p-5">
              <div className="text-sm font-semibold mb-3">主题集中度</div>
              <div className="space-y-2">
                {report.topicConcentration.slice(0, 8).map((t) => (
                  <div key={t.topic} className="flex items-center gap-2">
                    <div className="flex-1 text-xs truncate">{t.topic || '未分类'}</div>
                    <div
                      className="w-32 h-2 rounded-full overflow-hidden"
                      style={{ background: 'var(--color-bg-tertiary)' }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${t.percentage}%`,
                          background:
                            t.percentage > 40 ? 'var(--color-danger)' : 'var(--color-accent)'
                        }}
                      />
                    </div>
                    <span
                      className="text-xs w-10 text-right"
                      style={{ color: 'var(--color-text-tertiary)' }}
                    >
                      {t.percentage}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Missing perspectives */}
            {report.missingPerspectives.length > 0 && (
              <div className="ch-card p-5">
                <div className="text-sm font-semibold mb-3">你可能忽略的视角</div>
                <div className="space-y-2">
                  {report.missingPerspectives.map((p, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs">
                      <i
                        className="ri-eye-off-line shrink-0 mt-0.5"
                        style={{ color: 'var(--color-warning, #f59e0b)' }}
                      />
                      {p}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Suggestions */}
            {report.suggestions.length > 0 && (
              <div className="ch-card p-5">
                <div className="text-sm font-semibold mb-3">改善建议</div>
                <div className="space-y-2">
                  {report.suggestions.map((s, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs">
                      <i
                        className="ri-lightbulb-line shrink-0 mt-0.5"
                        style={{ color: 'var(--color-accent)' }}
                      />
                      {s}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-center">
              <button onClick={generate} className="ch-btn" disabled={loading}>
                <i className={loading ? 'ri-loader-4-line animate-spin' : 'ri-refresh-line'} />
                重新检测
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
