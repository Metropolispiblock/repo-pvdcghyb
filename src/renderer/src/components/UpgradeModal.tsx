import { useState } from 'react'
import { useStore } from '../store'

const FEATURE_LABELS: Record<string, string> = {
  weeklyReport: 'AI 智能报告',
  smartNote: 'AI 笔记',
  knowledgeGraph: '知识图谱',
  trendPrediction: '趋势预测',
  roiReport: '阅读 ROI',
  radar: '竞品雷达',
  teamSpace: '团队协作'
}

const PRO_BENEFITS = [
  '解锁全部 7 项高级功能，不限次数',
  'AI 智能报告 / 笔记 / 知识图谱无限生成',
  '不限竞品雷达与团队协作空间数量',
  '优先体验后续新功能'
]

export default function UpgradeModal(): JSX.Element | null {
  const upgradeFeature = useStore((s) => s.upgradeFeature)
  const proStatus = useStore((s) => s.proStatus)
  const closeUpgrade = useStore((s) => s.closeUpgrade)
  const activatePro = useStore((s) => s.activatePro)
  const [licenseKey, setLicenseKey] = useState('')
  const [activating, setActivating] = useState(false)

  if (!upgradeFeature) return null

  const featureLabel = FEATURE_LABELS[upgradeFeature] ?? '高级功能'
  const usage = proStatus?.usage.find((u) => u.feature === upgradeFeature)
  const periodText =
    usage?.period === 'day' ? '今日' : usage?.period === 'month' ? '本月' : '免费版'

  const activate = async (): Promise<void> => {
    if (!licenseKey.trim()) return
    setActivating(true)
    await activatePro(licenseKey.trim())
    setActivating(false)
  }

  return (
    <div className="modal-overlay flex items-center justify-center" onClick={closeUpgrade}>
      <div
        className="modal-panel w-[460px] p-0 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hero */}
        <div
          className="relative px-6 pt-6 pb-5"
          style={{
            background: 'var(--brand-gradient)',
            color: '#fff'
          }}
        >
          <button
            onClick={closeUpgrade}
            className="absolute top-3 right-3 inline-flex items-center justify-center w-7 h-7 rounded-md transition-colors"
            style={{ color: 'rgba(255,255,255,0.85)', background: 'rgba(255,255,255,0.14)' }}
          >
            <i className="ri-close-line" />
          </button>
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide"
            style={{ background: 'rgba(255,255,255,0.22)' }}
          >
            <i className="ri-vip-crown-2-fill" />
            PRO
          </span>
          <h2 className="mt-3 text-xl font-semibold tracking-tight">升级解锁全部高级功能</h2>
          <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'rgba(255,255,255,0.88)' }}>
            「{featureLabel}」{periodText}免费额度已用完
            {usage && (
              <span style={{ color: 'rgba(255,255,255,0.95)', fontWeight: 600 }}>
                （{usage.used}/{usage.limit}）
              </span>
            )}
            ，激活 Pro 即可无限使用。
          </p>
        </div>

        {/* Body */}
        <div className="p-6">
          <ul className="space-y-2.5 mb-5">
            {PRO_BENEFITS.map((b) => (
              <li key={b} className="flex items-start gap-2.5 text-sm">
                <i
                  className="ri-checkbox-circle-fill mt-0.5 shrink-0"
                  style={{ color: 'var(--color-accent)' }}
                />
                <span style={{ color: 'var(--color-text-secondary)' }}>{b}</span>
              </li>
            ))}
          </ul>

          <label className="block text-xs mb-1.5" style={{ color: 'var(--color-text-tertiary)' }}>
            输入授权码激活（本地授权，演示码：CHPRO-DEMO）
          </label>
          <div className="flex items-center gap-2">
            <input
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && activate()}
              placeholder="CHPRO-XXXX"
              className="ch-input flex-1"
              autoFocus
            />
            <button
              onClick={activate}
              disabled={activating || !licenseKey.trim()}
              className="ch-btn ch-btn-primary whitespace-nowrap"
            >
              {activating ? '激活中…' : '激活 Pro'}
            </button>
          </div>
          <p className="mt-3 text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
            稍后再说？关闭此窗口即可继续使用免费功能。
          </p>
        </div>
      </div>
    </div>
  )
}
