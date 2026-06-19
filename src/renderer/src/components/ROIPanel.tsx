import { useState } from 'react'
import { useStore } from '../store'
import { runGated } from '../proGate'
import { Header } from './ui'
import type { ROIReport } from '../../../shared/types'

const api = window.api

const REC_CONFIG = {
  keep: { label: '保持', color: '#6b7280', icon: 'ri-checkbox-circle-line' },
  increase: { label: '加强', color: '#16a34a', icon: 'ri-arrow-up-circle-line' },
  reduce: { label: '减少', color: '#f59e0b', icon: 'ri-arrow-down-circle-line' },
  remove: { label: '退订', color: '#dc2626', icon: 'ri-close-circle-line' }
}

export default function ROIPanel(): JSX.Element {
  const toast = useStore((s) => s.toast)
  const [report, setReport] = useState<ROIReport | null>(null)
  const [loading, setLoading] = useState(false)

  const generateReport = async (): Promise<void> => {
    setLoading(true)
    try {
      const r = (await runGated('roiReport', () => api.readingROI.report())) as
        | ROIReport
        | undefined
      if (r) {
        setReport(r)
        toast('ROI 报告已生成', 'success')
      }
    } catch (e) {
      toast('生成失败: ' + (e as Error).message, 'error')
    }
    setLoading(false)
  }

  return (
    <div className="panel-shell">
      <Header
        title="阅读 ROI 分析"
        subtitle="量化每个订阅源的信息价值，优化你的信息摄取效率"
        icon="ri-funds-line"
        onClose={() => useStore.setState({ panel: 'reader' })}
        actions={
          <button
            onClick={generateReport}
            disabled={loading}
            className="ch-btn ch-btn-primary ch-btn-sm"
          >
            {loading ? (
              <i className="ri-loader-4-line animate-spin mr-1" />
            ) : (
              <i className="ri-refresh-line mr-1" />
            )}
            {report ? '刷新分析' : '生成报告'}
          </button>
        }
      />

      <div className="panel-body smooth-scroll">
        {!report && !loading && (
          <div className="empty-state">
            <div className="empty-state-icon">
              <i className="ri-funds-line" />
            </div>
            <div className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>
              衡量你的阅读投资回报
            </div>
            <div className="text-xs mt-1.5" style={{ color: 'var(--color-text-tertiary)' }}>
              分析每个订阅源带来的信息价值 vs 花费时间，给出优化建议
            </div>
            <button onClick={generateReport} className="ch-btn ch-btn-primary ch-btn-sm mt-4">
              <i className="ri-sparkling-line mr-1" />
              开始分析
            </button>
          </div>
        )}

        {loading && (
          <div className="flex flex-col items-center justify-center h-full gap-3">
            <i
              className="ri-loader-4-line animate-spin text-3xl"
              style={{ color: 'var(--color-accent)' }}
            />
            <span className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
              正在分析阅读数据和信息价值...
            </span>
          </div>
        )}

        {report && !loading && (
          <>
            {/* Overview Cards */}
            <div className="ch-autogrid gap-3 mb-6">
              <div
                className="p-4 rounded-lg border text-center"
                style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
              >
                <div className="text-2xl font-bold" style={{ color: 'var(--color-accent)' }}>
                  {report.overallEfficiency}
                  <span
                    className="text-xs font-normal"
                    style={{ color: 'var(--color-text-tertiary)' }}
                  >
                    /100
                  </span>
                </div>
                <div className="text-xs mt-1" style={{ color: 'var(--color-text-tertiary)' }}>
                  信息效率指数
                </div>
              </div>
              <div
                className="p-4 rounded-lg border text-center"
                style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
              >
                <div className="text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
                  {report.totalTimeHours}
                  <span
                    className="text-xs font-normal"
                    style={{ color: 'var(--color-text-tertiary)' }}
                  >
                    h
                  </span>
                </div>
                <div className="text-xs mt-1" style={{ color: 'var(--color-text-tertiary)' }}>
                  月投入时间
                </div>
              </div>
              <div
                className="p-4 rounded-lg border text-center"
                style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
              >
                <div className="text-2xl font-bold" style={{ color: 'var(--color-success)' }}>
                  {report.highValuePercentage}%
                </div>
                <div className="text-xs mt-1" style={{ color: 'var(--color-text-tertiary)' }}>
                  高价值信源占比
                </div>
              </div>
            </div>

            {/* AI Suggestions */}
            {report.suggestions.length > 0 && (
              <div
                className="p-4 rounded-lg border mb-6"
                style={{
                  borderColor: 'var(--color-accent)',
                  background: 'var(--color-accent-soft)'
                }}
              >
                <h3
                  className="text-sm font-medium mb-2 flex items-center gap-1"
                  style={{ color: 'var(--color-accent)' }}
                >
                  <i className="ri-sparkling-line" />
                  AI 优化建议
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {report.suggestions.map((s, i) => (
                    <li key={i} className="text-sm flex items-start gap-2">
                      <span style={{ color: 'var(--color-accent)' }}>•</span>
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Feed ROI Table */}
            <h3 className="text-sm font-medium mb-3">订阅源价值排行</h3>
            <div className="flex flex-col gap-2">
              {report.feedROIs.map((roi) => {
                const rec = REC_CONFIG[roi.recommendation]
                return (
                  <div
                    key={roi.feedId}
                    className="flex items-center gap-3 p-3 rounded-lg border"
                    style={{
                      borderColor: 'var(--color-border)',
                      background: 'var(--color-surface)'
                    }}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{roi.feedTitle}</div>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
                          阅读 {roi.articlesRead} 篇
                        </span>
                        <span className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
                          {roi.totalTimeMinutes}min
                        </span>
                      </div>
                    </div>

                    {/* Value Bar */}
                    <div className="w-24">
                      <div
                        className="h-2 rounded-full overflow-hidden"
                        style={{ background: 'var(--color-bg-secondary)' }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${roi.valueScore}%`,
                            background:
                              roi.valueScore >= 70
                                ? '#16a34a'
                                : roi.valueScore >= 40
                                  ? '#f59e0b'
                                  : '#dc2626'
                          }}
                        />
                      </div>
                      <div
                        className="text-[10px] text-right mt-0.5"
                        style={{ color: 'var(--color-text-tertiary)' }}
                      >
                        {roi.valueScore}分
                      </div>
                    </div>

                    {/* Recommendation */}
                    <span
                      className="text-xs px-2 py-0.5 rounded-full flex items-center gap-0.5 shrink-0"
                      style={{ background: rec.color + '15', color: rec.color }}
                    >
                      <i className={rec.icon} style={{ fontSize: 12 }} />
                      {rec.label}
                    </span>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
