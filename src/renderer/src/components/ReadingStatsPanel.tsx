import { useState, useEffect } from 'react'
import { useStore } from '../store'
import { Header } from './ui'
import type { ReadingStats } from '../../../shared/types'

const api = window.api

export default function ReadingStatsPanel(): JSX.Element {
  const { setPanel } = useStore()
  const [stats, setStats] = useState<ReadingStats | null>(null)

  useEffect(() => {
    api.readingStats.get().then((s) => setStats(s as ReadingStats))
  }, [])

  const maxHour = stats ? Math.max(...stats.hourDistribution, 1) : 1

  return (
    <div className="h-full overflow-y-auto" style={{ background: 'var(--color-bg)' }}>
      <Header
        title="阅读统计"
        subtitle="了解你的阅读习惯与信息摄入分布"
        icon="ri-bar-chart-box-line"
        onClose={() => setPanel('reader')}
      />
      <div className="ch-panel-pad max-w-3xl">
        {!stats && <div className="text-center py-8 text-sm">加载中…</div>}
        {stats && (
          <>
            {/* Quick stats cards */}
            <div className="ch-autogrid gap-3 mb-6">
              <StatCard label="今日" value={stats.today} icon="ri-calendar-check-line" />
              <StatCard label="本周" value={stats.week} icon="ri-calendar-line" />
              <StatCard label="本月" value={stats.month} icon="ri-calendar-2-line" />
              <StatCard label="连续天数" value={stats.streak} icon="ri-fire-line" accent />
            </div>

            {/* Hour distribution */}
            <div className="ch-card p-5 mb-5">
              <div className="text-sm font-semibold mb-3">阅读时间分布（最近 7 天）</div>
              <div className="flex items-end gap-[3px] h-24">
                {stats.hourDistribution.map((v, h) => (
                  <div
                    key={h}
                    className="flex-1 rounded-sm transition-all"
                    style={{
                      height: v > 0 ? `${Math.max((v / maxHour) * 100, 8)}%` : '4%',
                      background: v > 0 ? 'var(--color-accent)' : 'var(--color-bg-tertiary)',
                      opacity: v > 0 ? 0.7 + (v / maxHour) * 0.3 : 0.4
                    }}
                  />
                ))}
              </div>
              <div
                className="flex justify-between mt-1 text-[10px]"
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                <span>0时</span>
                <span>6时</span>
                <span>12时</span>
                <span>18时</span>
                <span>24时</span>
              </div>
            </div>

            {/* Topic distribution */}
            <div className="ch-autogrid-wide gap-4">
              <div className="ch-card p-5">
                <div className="text-sm font-semibold mb-3">信息源分布</div>
                <div className="space-y-2">
                  {stats.topicDistribution.slice(0, 8).map((t) => (
                    <div key={t.topic} className="flex items-center gap-2">
                      <div className="flex-1 text-xs truncate">{t.topic || '未分类'}</div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div
                          className="h-2 rounded-full"
                          style={{
                            width: `${Math.max(20, (t.count / (stats.topicDistribution[0]?.count || 1)) * 80)}px`,
                            background: 'var(--color-accent)',
                            opacity: 0.7
                          }}
                        />
                        <span
                          className="text-xs w-6 text-right"
                          style={{ color: 'var(--color-text-tertiary)' }}
                        >
                          {t.count}
                        </span>
                      </div>
                    </div>
                  ))}
                  {stats.topicDistribution.length === 0 && (
                    <div className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
                      暂无数据，开始阅读后会自动统计
                    </div>
                  )}
                </div>
              </div>
              <div className="ch-card p-5">
                <div className="text-sm font-semibold mb-3">源类型分布</div>
                <div className="space-y-2">
                  {stats.sourceDistribution.map((s) => (
                    <div key={s.source} className="flex items-center gap-2">
                      <div className="flex-1 text-xs truncate">{s.source}</div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div
                          className="h-2 rounded-full"
                          style={{
                            width: `${Math.max(20, (s.count / (stats.sourceDistribution[0]?.count || 1)) * 80)}px`,
                            background: 'var(--color-warning, #f59e0b)',
                            opacity: 0.7
                          }}
                        />
                        <span
                          className="text-xs w-6 text-right"
                          style={{ color: 'var(--color-text-tertiary)' }}
                        >
                          {s.count}
                        </span>
                      </div>
                    </div>
                  ))}
                  {stats.sourceDistribution.length === 0 && (
                    <div className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
                      暂无数据
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function StatCard({
  label,
  value,
  icon,
  accent
}: {
  label: string
  value: number
  icon: string
  accent?: boolean
}): JSX.Element {
  return (
    <div className="ch-card p-4 text-center">
      <i
        className={icon}
        style={{
          fontSize: 20,
          color: accent ? 'var(--color-danger)' : 'var(--color-accent)'
        }}
      />
      <div className="text-2xl font-bold mt-1">{value}</div>
      <div className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
        {label}
      </div>
    </div>
  )
}
