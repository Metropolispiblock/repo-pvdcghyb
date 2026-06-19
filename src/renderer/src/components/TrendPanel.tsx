import { useState } from 'react'
import { useStore } from '../store'
import { runGated } from '../proGate'
import { Header } from './ui'
import type { TrendPrediction } from '../../../shared/types'

const api = window.api

const DIRECTION_CONFIG = {
  rising: { label: '上升', icon: 'ri-arrow-up-line', color: '#dc2626' },
  falling: { label: '下降', icon: 'ri-arrow-down-line', color: '#16a34a' },
  stable: { label: '稳定', icon: 'ri-subtract-line', color: '#6b7280' },
  emerging: { label: '新兴', icon: 'ri-flashlight-line', color: '#9333ea' }
}

export default function TrendPanel(): JSX.Element {
  const toast = useStore((s) => s.toast)
  const [predictions, setPredictions] = useState<TrendPrediction[]>([])
  const [loading, setLoading] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<string | null>(null)

  const predict = async (): Promise<void> => {
    setLoading(true)
    try {
      const results = (await runGated('trendPrediction', () => api.trendPrediction.predict())) as
        | TrendPrediction[]
        | undefined
      if (results) {
        setPredictions(results)
        setLastUpdated(new Date().toLocaleTimeString('zh-CN'))
        toast(`预测完成：${results.length} 个趋势`, 'success')
      }
    } catch (e) {
      toast('预测失败: ' + (e as Error).message, 'error')
    }
    setLoading(false)
  }

  return (
    <div className="panel-shell">
      <Header
        title="AI 趋势预测"
        subtitle="基于历史数据预测未来7天话题走向，抢先洞察热点"
        icon="ri-line-chart-line"
        onClose={() => useStore.setState({ panel: 'reader' })}
        actions={
          <>
            {lastUpdated && (
              <span className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
                更新于 {lastUpdated}
              </span>
            )}
            <button
              onClick={predict}
              disabled={loading}
              className="ch-btn ch-btn-primary ch-btn-sm"
            >
              {loading ? (
                <i className="ri-loader-4-line animate-spin mr-1" />
              ) : (
                <i className="ri-sparkling-line mr-1" />
              )}
              {predictions.length > 0 ? '刷新预测' : '开始预测'}
            </button>
          </>
        }
      />

      <div className="panel-body smooth-scroll">
        {!predictions.length && !loading && (
          <div className="empty-state">
            <div className="empty-state-icon">
              <i className="ri-line-chart-line" />
            </div>
            <div className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>
              预测未来热点趋势
            </div>
            <div className="text-xs mt-1.5" style={{ color: 'var(--color-text-tertiary)' }}>
              AI 分析最近文章频率和情感趋势，预测哪些话题正在升温或降温
            </div>
            <button onClick={predict} className="ch-btn ch-btn-primary ch-btn-sm mt-4">
              <i className="ri-sparkling-line mr-1" />
              生成趋势预测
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
              AI 正在分析文章趋势，预测热点走向...
            </span>
          </div>
        )}

        {predictions.length > 0 && !loading && (
          <div className="flex flex-col gap-4">
            {predictions.map((pred, i) => {
              const dir = DIRECTION_CONFIG[pred.direction]
              const heatChange = pred.predictedHeat - pred.currentHeat
              return (
                <div
                  key={i}
                  className="p-4 rounded-lg border stagger-item"
                  style={{
                    borderColor: 'var(--color-border)',
                    background: 'var(--color-surface)'
                  }}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-semibold">{pred.topic}</span>
                      <span
                        className="text-xs px-1.5 py-0.5 rounded-full flex items-center gap-0.5"
                        style={{ background: dir.color + '15', color: dir.color }}
                      >
                        <i className={dir.icon} style={{ fontSize: 10 }} />
                        {dir.label}
                      </span>
                    </div>
                    <span
                      className="text-xs px-2 py-0.5 rounded"
                      style={{ background: 'var(--color-bg-secondary)' }}
                    >
                      置信度 {Math.round(pred.confidence * 100)}%
                    </span>
                  </div>

                  {/* Heat Bars */}
                  <div className="mb-3">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="text-xs w-12"
                        style={{ color: 'var(--color-text-tertiary)' }}
                      >
                        当前
                      </span>
                      <div
                        className="flex-1 h-3 rounded-full overflow-hidden"
                        style={{ background: 'var(--color-bg-secondary)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pred.currentHeat}%`,
                            background: 'var(--color-accent)'
                          }}
                        />
                      </div>
                      <span className="text-xs w-8 text-right">{pred.currentHeat}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className="text-xs w-12"
                        style={{ color: 'var(--color-text-tertiary)' }}
                      >
                        预测
                      </span>
                      <div
                        className="flex-1 h-3 rounded-full overflow-hidden"
                        style={{ background: 'var(--color-bg-secondary)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pred.predictedHeat}%`,
                            background: dir.color
                          }}
                        />
                      </div>
                      <span className="text-xs w-8 text-right" style={{ color: dir.color }}>
                        {pred.predictedHeat}
                        {heatChange !== 0 && (
                          <span className="text-[10px]">
                            {heatChange > 0 ? '+' : ''}
                            {heatChange}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Signals */}
                  <div>
                    <div
                      className="text-xs font-medium mb-1"
                      style={{ color: 'var(--color-text-tertiary)' }}
                    >
                      信号依据
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {pred.signals.map((signal, j) => (
                        <span
                          key={j}
                          className="text-xs px-2 py-0.5 rounded"
                          style={{
                            background: 'var(--color-bg-secondary)',
                            color: 'var(--color-text-secondary)'
                          }}
                        >
                          {signal}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
