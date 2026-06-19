/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from 'react'
import { useStore } from '../store'
import { runGated } from '../proGate'
import { Header } from './ui'
import type { CompetitorRadar, RadarDashboard } from '../../../shared/types'

const api = window.api

export default function RadarPanel(): JSX.Element {
  const toast = useStore((s) => s.toast)
  const [radars, setRadars] = useState<CompetitorRadar[]>([])
  const [loading, setLoading] = useState(false)
  const [dashboard, setDashboard] = useState<RadarDashboard | null>(null)
  const [scanning, setScanning] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [newName, setNewName] = useState('')
  const [newKeywords, setNewKeywords] = useState('')

  const loadRadars = async (): Promise<void> => {
    setLoading(true)
    try {
      const list = (await api.radar.list()) as CompetitorRadar[]
      setRadars(list)
    } catch {
      /* */
    }
    setLoading(false)
  }

  useEffect(() => {
    loadRadars()
  }, [])

  const createRadar = async (): Promise<void> => {
    if (!newName.trim()) return
    const keywords = newKeywords
      .split(/[,，\n]/)
      .map((k) => k.trim())
      .filter(Boolean)
    try {
      const radar = (await runGated('radar', () => api.radar.create(newName.trim(), keywords))) as
        | CompetitorRadar
        | undefined
      if (radar) {
        setRadars((prev) => [radar, ...prev])
        setNewName('')
        setNewKeywords('')
        setShowCreate(false)
        toast('雷达已创建', 'success')
      }
    } catch {
      toast('创建失败', 'error')
    }
  }

  const scanRadar = async (id: number): Promise<void> => {
    setScanning(true)
    try {
      await api.radar.scan(id)
      const dash = (await api.radar.dashboard(id)) as RadarDashboard
      setDashboard(dash)
      toast(`发现 ${dash.events.length} 条动态`, 'success')
    } catch (e) {
      toast('扫描失败: ' + (e as Error).message, 'error')
    }
    setScanning(false)
  }

  const openDashboard = async (id: number): Promise<void> => {
    setLoading(true)
    try {
      const dash = (await api.radar.dashboard(id)) as RadarDashboard
      setDashboard(dash)
    } catch {
      toast('加载仪表盘失败', 'error')
    }
    setLoading(false)
  }

  const removeRadar = async (id: number): Promise<void> => {
    await api.radar.remove(id)
    setRadars((prev) => prev.filter((r) => r.id !== id))
    if (dashboard?.radar.id === id) setDashboard(null)
  }

  // Dashboard view
  if (dashboard) {
    const sentimentColors = { positive: '#16a34a', negative: '#dc2626', neutral: '#6b7280' }
    return (
      <div className="panel-shell">
        <div className="panel-header">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setDashboard(null)}
              className="ch-icon-btn shrink-0"
              title="返回"
            >
              <i className="ri-arrow-left-line" />
            </button>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold tracking-tight truncate">
                {dashboard.radar.name}
              </h2>
              <div className="text-xs truncate" style={{ color: 'var(--color-text-tertiary)' }}>
                关键词：{dashboard.radar.keywords.join('、')}
              </div>
            </div>
          </div>
          <button
            onClick={() => scanRadar(dashboard.radar.id)}
            disabled={scanning}
            className="ch-btn ch-btn-primary ch-btn-sm shrink-0"
          >
            {scanning ? (
              <i className="ri-loader-4-line animate-spin mr-1" />
            ) : (
              <i className="ri-radar-line mr-1" />
            )}
            扫描
          </button>
        </div>

        <div className="panel-body smooth-scroll">
          {/* Stats Cards */}
          <div className="ch-autogrid gap-3 mb-5">
            <StatCard
              label="热度指数"
              value={dashboard.hotness}
              suffix="/100"
              color={dashboard.hotness > 60 ? 'var(--color-danger)' : 'var(--color-accent)'}
            />
            <StatCard
              label="趋势方向"
              value={
                dashboard.trendDirection === 'rising'
                  ? '上升'
                  : dashboard.trendDirection === 'falling'
                    ? '下降'
                    : '稳定'
              }
              icon={
                dashboard.trendDirection === 'rising'
                  ? 'ri-arrow-up-line'
                  : dashboard.trendDirection === 'falling'
                    ? 'ri-arrow-down-line'
                    : 'ri-subtract-line'
              }
              color={
                dashboard.trendDirection === 'rising'
                  ? 'var(--color-danger)'
                  : dashboard.trendDirection === 'falling'
                    ? 'var(--color-success)'
                    : 'var(--color-text-secondary)'
              }
            />
            <StatCard
              label="相关动态"
              value={dashboard.events.length}
              suffix="条"
              color="var(--color-accent)"
            />
          </div>

          {/* Sentiment Trend Chart (simple bar chart) */}
          <div
            className="p-4 rounded-lg border mb-5"
            style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
          >
            <h3 className="text-sm font-medium mb-3">情感趋势（近7天）</h3>
            <div className="flex items-end gap-1 h-24">
              {dashboard.sentimentTrend.map((d, i) => {
                const total = d.positive + d.negative + d.neutral || 1
                return (
                  <div key={i} className="flex-1 flex flex-col gap-0.5 items-center">
                    <div
                      className="w-full flex flex-col gap-px"
                      style={{ height: Math.max(total * 8, 4) }}
                    >
                      {d.positive > 0 && (
                        <div
                          style={{
                            height: `${(d.positive / total) * 100}%`,
                            background: sentimentColors.positive,
                            borderRadius: 2
                          }}
                        />
                      )}
                      {d.neutral > 0 && (
                        <div
                          style={{
                            height: `${(d.neutral / total) * 100}%`,
                            background: sentimentColors.neutral,
                            borderRadius: 2
                          }}
                        />
                      )}
                      {d.negative > 0 && (
                        <div
                          style={{
                            height: `${(d.negative / total) * 100}%`,
                            background: sentimentColors.negative,
                            borderRadius: 2
                          }}
                        />
                      )}
                    </div>
                    <span className="text-[10px]" style={{ color: 'var(--color-text-tertiary)' }}>
                      {d.date.slice(5)}
                    </span>
                  </div>
                )
              })}
            </div>
            <div className="flex gap-4 mt-2 justify-center">
              <span className="text-[10px] flex items-center gap-1">
                <span
                  className="w-2 h-2 rounded-sm"
                  style={{ background: sentimentColors.positive }}
                />
                正面
              </span>
              <span className="text-[10px] flex items-center gap-1">
                <span
                  className="w-2 h-2 rounded-sm"
                  style={{ background: sentimentColors.neutral }}
                />
                中性
              </span>
              <span className="text-[10px] flex items-center gap-1">
                <span
                  className="w-2 h-2 rounded-sm"
                  style={{ background: sentimentColors.negative }}
                />
                负面
              </span>
            </div>
          </div>

          {/* Events List */}
          <h3 className="text-sm font-medium mb-2">动态时间线</h3>
          <div className="flex flex-col gap-2">
            {dashboard.events.map((ev, i) => (
              <div
                key={i}
                className="flex gap-3 p-3 rounded-lg border"
                style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
              >
                <div
                  className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                  style={{ background: sentimentColors[ev.sentiment] }}
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">
                    {ev.article?.title || ev.summary}
                  </div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--color-text-tertiary)' }}>
                    {ev.summary}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px]" style={{ color: 'var(--color-text-tertiary)' }}>
                      强度 {ev.intensity}/100
                    </span>
                    <span className="text-[10px]" style={{ color: 'var(--color-text-tertiary)' }}>
                      {new Date(ev.detected_at).toLocaleDateString('zh-CN')}
                    </span>
                  </div>
                </div>
              </div>
            ))}
            {dashboard.events.length === 0 && (
              <div
                className="text-sm text-center py-4"
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                暂无动态，点击&ldquo;扫描&rdquo;获取最新信息
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  // List view
  return (
    <div className="panel-shell">
      <Header
        title="AI 竞品雷达"
        subtitle="实时监控竞品动态，情感分析，热度趋势一目了然"
        icon="ri-radar-line"
        onClose={() => useStore.setState({ panel: 'reader' })}
        actions={
          <button onClick={() => setShowCreate(true)} className="ch-btn ch-btn-primary ch-btn-sm">
            <i className="ri-add-line mr-1" />
            新建雷达
          </button>
        }
      />

      <div className="panel-body">
        {/* Create Form */}
        {showCreate && (
          <div
            className="p-4 rounded-lg border mb-4"
            style={{ borderColor: 'var(--color-accent)', background: 'var(--color-surface)' }}
          >
            <h3 className="text-sm font-medium mb-2">创建竞品雷达</h3>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="雷达名称（如：竞品A 动态）"
              className="ch-input mb-2"
            />
            <textarea
              value={newKeywords}
              onChange={(e) => setNewKeywords(e.target.value)}
              placeholder="监控关键词（用逗号分隔，如：ChatGPT, OpenAI, GPT-5）"
              className="ch-input"
              rows={2}
              style={{ resize: 'none' }}
            />
            <div className="flex gap-2 mt-3">
              <button onClick={createRadar} className="ch-btn ch-btn-primary ch-btn-sm">
                创建
              </button>
              <button onClick={() => setShowCreate(false)} className="ch-btn ch-btn-sm">
                取消
              </button>
            </div>
          </div>
        )}

        {/* Radar List */}
        {loading && (
          <div className="text-sm" style={{ color: 'var(--color-text-tertiary)' }}>
            加载中...
          </div>
        )}
        {!loading && radars.length === 0 && !showCreate && (
          <div className="empty-state">
            <div className="empty-state-icon">
              <i className="ri-radar-line" />
            </div>
            <div className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>
              设置你的第一个竞品雷达
            </div>
            <div className="text-xs mt-1.5" style={{ color: 'var(--color-text-tertiary)' }}>
              监控竞品关键词，AI 自动分析情感趋势和重要动态
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3">
          {radars.map((radar) => (
            <div
              key={radar.id}
              className="p-4 rounded-lg border cursor-pointer hover:shadow-md transition-all"
              style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
              onClick={() => openDashboard(radar.id)}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <i className="ri-radar-line" style={{ color: 'var(--color-accent)' }} />
                  <span className="text-sm font-semibold">{radar.name}</span>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      scanRadar(radar.id)
                    }}
                    className="ch-btn ch-btn-sm"
                    disabled={scanning}
                  >
                    {scanning ? <i className="ri-loader-4-line animate-spin" /> : '扫描'}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      removeRadar(radar.id)
                    }}
                    className="ch-icon-btn"
                    style={{ width: 24, height: 24 }}
                  >
                    <i className="ri-delete-bin-line text-xs" />
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {radar.keywords.map((kw, i) => (
                  <span
                    key={i}
                    className="text-xs px-2 py-0.5 rounded-full"
                    style={{ background: 'var(--color-accent-soft)', color: 'var(--color-accent)' }}
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function StatCard({
  label,
  value,
  suffix,
  icon,
  color
}: {
  label: string
  value: string | number
  suffix?: string
  icon?: string
  color: string
}): JSX.Element {
  return (
    <div
      className="p-3 rounded-lg border text-center"
      style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
    >
      <div className="text-xs mb-1" style={{ color: 'var(--color-text-tertiary)' }}>
        {label}
      </div>
      <div className="text-xl font-bold" style={{ color }}>
        {icon && <i className={`${icon} mr-1`} />}
        {value}
        {suffix && (
          <span className="text-xs font-normal" style={{ color: 'var(--color-text-tertiary)' }}>
            {suffix}
          </span>
        )}
      </div>
    </div>
  )
}
