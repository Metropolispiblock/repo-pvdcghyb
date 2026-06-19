/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from 'react'
import { useStore } from '../store'
import { runGated } from '../proGate'
import { Header } from './ui'
import type { WeeklyReport } from '../../../shared/types'

const api = window.api

const TEMPLATES = [
  { id: 'general', label: '综合简报', icon: 'ri-file-text-line', desc: '信息价值最大化的阅读简报' },
  {
    id: 'industry',
    label: '行业动态',
    icon: 'ri-building-line',
    desc: '行业趋势、重要事件、竞争格局'
  },
  {
    id: 'investment',
    label: '投资研报',
    icon: 'ri-line-chart-line',
    desc: '市场信号、投资机会、风险预警'
  },
  { id: 'competitor', label: '竞品快报', icon: 'ri-spy-line', desc: '竞品动向、策略变化、产品更新' }
]

export default function WeeklyReportPanel(): JSX.Element {
  const toast = useStore((s) => s.toast)
  const [reports, setReports] = useState<WeeklyReport[]>([])
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [selectedReport, setSelectedReport] = useState<WeeklyReport | null>(null)
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const [exporting, setExporting] = useState(false)

  const loadReports = async (): Promise<void> => {
    setLoading(true)
    try {
      const list = (await api.weeklyReport.list()) as WeeklyReport[]
      setReports(list)
    } catch {
      /* */
    }
    setLoading(false)
  }

  useEffect(() => {
    loadReports()
  }, [])

  const generate = async (type: 'daily' | 'weekly', template: string): Promise<void> => {
    setGenerating(true)
    try {
      const report = (await runGated('weeklyReport', () =>
        api.weeklyReport.generate(type, template)
      )) as WeeklyReport | undefined
      if (report) {
        setReports((prev) => [report, ...prev])
        setSelectedReport(report)
        toast('报告已生成', 'success')
      }
    } catch (e) {
      toast('生成失败: ' + (e as Error).message, 'error')
    }
    setGenerating(false)
  }

  const share = async (id: number): Promise<void> => {
    try {
      const shareUrl = (await api.weeklyReport.share(id)) as string
      navigator.clipboard.writeText(shareUrl)
      toast('可分享页面已生成并打开，链接已复制', 'success')
    } catch {
      toast('分享失败', 'error')
    }
  }

  const exportReport = async (id: number, format: 'md' | 'html' | 'pdf'): Promise<void> => {
    setExportMenuOpen(false)
    setExporting(true)
    try {
      const path = (await api.weeklyReport.export(id, format)) as string | null
      if (path) toast(`已导出 ${format.toUpperCase()}：${path}`, 'success')
    } catch (e) {
      toast('导出失败: ' + (e as Error).message, 'error')
    }
    setExporting(false)
  }

  const removeReport = async (id: number): Promise<void> => {
    await api.weeklyReport.remove(id)
    setReports((prev) => prev.filter((r) => r.id !== id))
    if (selectedReport?.id === id) setSelectedReport(null)
  }

  if (selectedReport) {
    return (
      <div className="panel-shell">
        <div className="panel-header">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setSelectedReport(null)}
              className="ch-icon-btn shrink-0"
              title="返回"
            >
              <i className="ri-arrow-left-line" />
            </button>
            <h2 className="text-sm font-semibold tracking-tight truncate">
              {selectedReport.title}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className="text-xs px-2 py-0.5 rounded"
              style={{ background: 'var(--color-accent-soft)', color: 'var(--color-accent)' }}
            >
              {selectedReport.type === 'daily' ? '日报' : '周报'}
            </span>
            <div className="relative">
              <button
                onClick={() => setExportMenuOpen((v) => !v)}
                disabled={exporting}
                className="ch-btn ch-btn-sm"
              >
                <i
                  className={`mr-1 ${exporting ? 'ri-loader-4-line animate-spin' : 'ri-download-line'}`}
                />
                导出
                <i className="ri-arrow-down-s-line ml-0.5" />
              </button>
              {exportMenuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setExportMenuOpen(false)} />
                  <div
                    className="absolute right-0 mt-1.5 w-44 rounded-xl border shadow-lg z-20 p-1.5"
                    style={{
                      borderColor: 'var(--color-border)',
                      background: 'var(--color-surface)'
                    }}
                  >
                    <div
                      className="px-2.5 pt-1 pb-1.5 text-[11px] font-medium"
                      style={{ color: 'var(--color-text-tertiary)' }}
                    >
                      导出为
                    </div>
                    {[
                      { fmt: 'md' as const, label: 'Markdown (.md)', icon: 'ri-markdown-line' },
                      { fmt: 'html' as const, label: '网页 (.html)', icon: 'ri-html5-line' },
                      { fmt: 'pdf' as const, label: 'PDF 文档', icon: 'ri-file-pdf-2-line' }
                    ].map((opt) => (
                      <button
                        key={opt.fmt}
                        onClick={() => exportReport(selectedReport.id, opt.fmt)}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs text-left rounded-lg transition-colors"
                        style={{ color: 'var(--color-text)' }}
                        onMouseEnter={(e) =>
                          (e.currentTarget.style.background = 'var(--color-bg-secondary)')
                        }
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                      >
                        <i className={opt.icon} style={{ color: 'var(--color-accent)' }} />
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            <button onClick={() => share(selectedReport.id)} className="ch-btn ch-btn-sm">
              <i className="ri-share-line mr-1" />
              分享
            </button>
          </div>
        </div>
        <div className="panel-body smooth-scroll">
          <div
            className="prose max-w-none"
            style={{ fontSize: 14, lineHeight: 1.8, color: 'var(--color-text)' }}
            dangerouslySetInnerHTML={{ __html: formatMarkdown(selectedReport.content) }}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="panel-shell">
      <Header
        title="AI 智能报告"
        subtitle="基于阅读数据自动生成专业报告，一键分享给团队"
        icon="ri-quill-pen-line"
        onClose={() => useStore.setState({ panel: 'reader' })}
      />

      <div className="panel-body">
        {/* Generate Section */}
        <div className="mb-6">
          <h3 className="text-sm font-medium mb-3">生成新报告</h3>
          <div className="ch-autogrid-wide gap-3">
            {TEMPLATES.map((t) => (
              <div
                key={t.id}
                className="p-3 rounded-lg border cursor-pointer transition-all hover:shadow-md"
                style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <i className={t.icon} style={{ color: 'var(--color-accent)' }} />
                  <span className="text-sm font-medium">{t.label}</span>
                </div>
                <p className="text-xs mb-2" style={{ color: 'var(--color-text-tertiary)' }}>
                  {t.desc}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => generate('daily', t.id)}
                    disabled={generating}
                    className="ch-btn ch-btn-sm flex-1"
                  >
                    日报
                  </button>
                  <button
                    onClick={() => generate('weekly', t.id)}
                    disabled={generating}
                    className="ch-btn ch-btn-primary ch-btn-sm flex-1"
                  >
                    周报
                  </button>
                </div>
              </div>
            ))}
          </div>
          {generating && (
            <div
              className="mt-3 p-3 rounded-lg text-center text-sm"
              style={{ background: 'var(--color-accent-soft)', color: 'var(--color-accent)' }}
            >
              <i className="ri-loader-4-line animate-spin mr-1" />
              AI 正在分析您的阅读数据并生成报告...
            </div>
          )}
        </div>

        {/* History */}
        <div>
          <h3 className="text-sm font-medium mb-3">历史报告</h3>
          {loading && (
            <div className="text-sm" style={{ color: 'var(--color-text-tertiary)' }}>
              加载中...
            </div>
          )}
          {!loading && reports.length === 0 && (
            <div className="empty-state">
              <div className="empty-state-icon">
                <i className="ri-file-list-3-line" />
              </div>
              <div className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                还没有生成过报告
              </div>
              <div className="text-xs mt-1" style={{ color: 'var(--color-text-tertiary)' }}>
                选择上方模板生成你的第一份 AI 报告
              </div>
            </div>
          )}
          <div className="flex flex-col gap-2">
            {reports.map((r) => (
              <div
                key={r.id}
                className="flex items-center gap-3 p-3 rounded-lg border cursor-pointer hover:shadow-sm transition-all"
                style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
                onClick={() => setSelectedReport(r)}
              >
                <i className="ri-file-text-line text-lg" style={{ color: 'var(--color-accent)' }} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{r.title}</div>
                  <div className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
                    {new Date(r.created_at).toLocaleDateString('zh-CN')} · {r.template}
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    removeReport(r.id)
                  }}
                  className="ch-icon-btn opacity-0 group-hover:opacity-100"
                  style={{ width: 24, height: 24 }}
                >
                  <i className="ri-delete-bin-line text-xs" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function formatMarkdown(md: string): string {
  return md
    .replace(/^### (.+)$/gm, '<h3 style="font-size:15px;font-weight:600;margin:16px 0 8px">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 style="font-size:17px;font-weight:700;margin:20px 0 10px">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 style="font-size:20px;font-weight:700;margin:24px 0 12px">$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/^- (.+)$/gm, '<li style="margin:4px 0;padding-left:4px">$1</li>')
    .replace(/^\d+\. (.+)$/gm, '<li style="margin:4px 0;padding-left:4px">$1</li>')
    .replace(/\n\n/g, '<br/><br/>')
    .replace(/\n/g, '<br/>')
}
