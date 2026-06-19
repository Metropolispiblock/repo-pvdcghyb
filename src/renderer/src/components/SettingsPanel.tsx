import { useState } from 'react'
import { useStore } from '../store'
import type { AppSettings } from '../../../shared/types'

type Section = 'ai' | 'appearance' | 'reading' | 'fetch' | 'system' | 'pro' | 'about'

const PERIOD_LABEL: Record<string, string> = { day: '每日', month: '每月', total: '累计' }

export default function SettingsPanel(): JSX.Element {
  const { settings, updateSettings, setPanel, testApiKey, exportOpml, toast, reindexEmbeddings } =
    useStore()
  const proStatus = useStore((s) => s.proStatus)
  const activatePro = useStore((s) => s.activatePro)
  const deactivatePro = useStore((s) => s.deactivatePro)
  const loadProStatus = useStore((s) => s.loadProStatus)
  const [section, setSection] = useState<Section>('ai')
  const [testing, setTesting] = useState(false)
  const [licenseInput, setLicenseInput] = useState('')
  const [activating, setActivating] = useState(false)

  if (!settings)
    return (
      <div className="p-8" style={{ background: 'var(--color-bg)' }}>
        加载中…
      </div>
    )

  const upd = (patch: Partial<AppSettings>): void => {
    updateSettings(patch)
  }

  const doTest = async (): Promise<void> => {
    setTesting(true)
    try {
      const r = await testApiKey()
      toast(r.message, r.ok ? 'success' : 'error')
    } finally {
      setTesting(false)
    }
  }

  const doExport = async (): Promise<void> => {
    const xml = await exportOpml()
    const blob = new Blob([xml], { type: 'text/xml' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'consulthub-feeds.opml'
    a.click()
  }

  const sections: { id: Section; label: string; icon: string }[] = [
    { id: 'ai', label: 'AI 与模型', icon: 'ri-sparkling-line' },
    { id: 'appearance', label: '外观', icon: 'ri-palette-line' },
    { id: 'reading', label: '阅读行为', icon: 'ri-book-read-line' },
    { id: 'fetch', label: '抓取与网络', icon: 'ri-download-cloud-line' },
    { id: 'system', label: '系统', icon: 'ri-computer-line' },
    { id: 'pro', label: 'Pro 会员', icon: 'ri-vip-crown-line' },
    { id: 'about', label: '关于', icon: 'ri-information-line' }
  ]

  const doActivate = async (): Promise<void> => {
    if (!licenseInput.trim()) return
    setActivating(true)
    const ok = await activatePro(licenseInput.trim())
    if (ok) setLicenseInput('')
    setActivating(false)
  }

  return (
    <div className="h-full flex" style={{ background: 'var(--color-bg)' }}>
      <div
        className="w-44 border-r shrink-0 py-3"
        style={{ borderColor: 'var(--color-border)', background: 'var(--color-sidebar)' }}
      >
        <div className="px-4 mb-3 flex items-center justify-between">
          <span className="text-sm font-semibold tracking-tight">设置</span>
          <button onClick={() => setPanel('reader')} className="ch-icon-btn">
            <i className="ri-close-line" />
          </button>
        </div>
        <div className="px-2 flex flex-col gap-0.5">
          {sections.map((s) => (
            <div
              key={s.id}
              onClick={() => setSection(s.id)}
              className="nav-item"
              data-active={section === s.id}
            >
              <i className={s.icon} style={{ fontSize: 16 }} /> {s.label}
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto ch-panel-pad max-w-2xl">
        {section === 'ai' && (
          <Group title="AI 与模型">
            <Field label="DeepSeek API Key" hint="仅保存在本地数据库，不会上传或提交到代码">
              <div className="flex gap-2">
                <input
                  type="password"
                  value={settings.deepseekApiKey}
                  onChange={(e) => upd({ deepseekApiKey: e.target.value })}
                  placeholder="sk-..."
                  className="flex-1 input"
                  style={inputStyle}
                />
                <button onClick={doTest} className="ch-btn whitespace-nowrap">
                  {testing ? '测试中…' : '测试连接'}
                </button>
              </div>
            </Field>
            <Field label="API Base URL">
              <input
                value={settings.deepseekBaseUrl}
                onChange={(e) => upd({ deepseekBaseUrl: e.target.value })}
                style={inputStyle}
              />
            </Field>
            <Field label="模型">
              <select
                value={settings.aiModel}
                onChange={(e) => upd({ aiModel: e.target.value })}
                style={inputStyle}
              >
                <option value="deepseek-chat">deepseek-chat（通用）</option>
                <option value="deepseek-reasoner">deepseek-reasoner（深度推理）</option>
              </select>
            </Field>
            <Field label="总结语言">
              <input
                value={settings.summaryLanguage}
                onChange={(e) => upd({ summaryLanguage: e.target.value })}
                style={inputStyle}
              />
            </Field>
            <Field label="总结风格">
              <select
                value={settings.summaryStyle}
                onChange={(e) =>
                  upd({ summaryStyle: e.target.value as AppSettings['summaryStyle'] })
                }
                style={inputStyle}
              >
                <option value="concise">极简</option>
                <option value="detailed">详细</option>
                <option value="bullets">要点列表</option>
              </select>
            </Field>
            <Field label="翻译目标语言">
              <input
                value={settings.translateTargetLang}
                onChange={(e) => upd({ translateTargetLang: e.target.value })}
                style={inputStyle}
              />
            </Field>
            <Toggle
              label="新文章自动总结"
              checked={settings.autoSummarize}
              onChange={(v) => upd({ autoSummarize: v })}
              hint="抓取后自动调用 AI（消耗较多额度）"
            />
            <Toggle
              label="本地语义索引"
              checked={settings.embeddingsEnabled}
              onChange={(v) => upd({ embeddingsEnabled: v })}
              hint="离线向量模型，支持语义搜索与 AI 对话精准检索（首次会下载模型）"
            />
            {settings.embeddingsEnabled && (
              <Field label="语义索引维护" hint="为历史文章补建向量索引">
                <button
                  onClick={async () => {
                    toast('正在建立语义索引…')
                    await reindexEmbeddings()
                  }}
                  className="ch-btn"
                >
                  <i className="ri-database-2-line" /> 重建语义索引
                </button>
              </Field>
            )}
          </Group>
        )}

        {section === 'appearance' && (
          <Group title="外观">
            <Field label="主题">
              <select
                value={settings.theme}
                onChange={(e) => upd({ theme: e.target.value as AppSettings['theme'] })}
                style={inputStyle}
              >
                <option value="light">浅色</option>
                <option value="dark">深色</option>
                <option value="sepia">护眼（米色）</option>
                <option value="system">跟随系统</option>
              </select>
            </Field>
            <Field label="默认列表视图">
              <select
                value={settings.defaultView}
                onChange={(e) => upd({ defaultView: e.target.value as AppSettings['defaultView'] })}
                style={inputStyle}
              >
                <option value="titles">标题流</option>
                <option value="list">列表</option>
                <option value="cards">卡片</option>
                <option value="magazine">杂志</option>
              </select>
            </Field>
            <Slider
              label={`正文字号 ${settings.fontSize}px`}
              min={12}
              max={24}
              value={settings.fontSize}
              onChange={(v) => upd({ fontSize: v })}
            />
            <Slider
              label={`正文宽度 ${settings.lineWidth}px`}
              min={560}
              max={960}
              step={20}
              value={settings.lineWidth}
              onChange={(v) => upd({ lineWidth: v })}
            />
          </Group>
        )}

        {section === 'reading' && (
          <Group title="阅读行为">
            <Toggle
              label="滚动即标记已读"
              checked={settings.markReadOnScroll}
              onChange={(v) => upd({ markReadOnScroll: v })}
            />
            <Toggle
              label="打开后自动标记已读"
              checked={settings.markReadOnOpen}
              onChange={(v) => upd({ markReadOnOpen: v })}
            />
            <Toggle
              label="读完自动跳到下一篇"
              checked={settings.autoAdvance}
              onChange={(v) => upd({ autoAdvance: v })}
            />
            <Toggle
              label="显示已读文章"
              checked={settings.showRead}
              onChange={(v) => upd({ showRead: v })}
            />
          </Group>
        )}

        {section === 'fetch' && (
          <Group title="抓取与网络">
            <Field label="全局抓取间隔（分钟）">
              <input
                type="number"
                value={settings.globalFetchInterval}
                onChange={(e) => upd({ globalFetchInterval: Number(e.target.value) })}
                style={inputStyle}
              />
            </Field>
            <Field label="并发抓取数">
              <input
                type="number"
                value={settings.fetchConcurrency}
                onChange={(e) => upd({ fetchConcurrency: Number(e.target.value) })}
                style={inputStyle}
              />
            </Field>
            <Field label="请求超时（秒）">
              <input
                type="number"
                value={settings.requestTimeout}
                onChange={(e) => upd({ requestTimeout: Number(e.target.value) })}
                style={inputStyle}
              />
            </Field>
            <Field label="代理地址（可选）">
              <input
                value={settings.proxyUrl}
                onChange={(e) => upd({ proxyUrl: e.target.value })}
                placeholder="http://127.0.0.1:7890"
                style={inputStyle}
              />
            </Field>
            <Field label="RSSHub 实例">
              <input
                value={settings.rsshubInstance}
                onChange={(e) => upd({ rsshubInstance: e.target.value })}
                style={inputStyle}
              />
            </Field>
            <Field label="User-Agent">
              <input
                value={settings.userAgent}
                onChange={(e) => upd({ userAgent: e.target.value })}
                style={inputStyle}
              />
            </Field>
            <Field label="分享服务器地址（可选）">
              <input
                value={settings.shareServerUrl}
                onChange={(e) => upd({ shareServerUrl: e.target.value })}
                placeholder="http://localhost:8787"
                style={inputStyle}
              />
              <div className="text-xs mt-1" style={{ color: 'var(--color-text-tertiary)' }}>
                填写后，报告「分享」会上传到该服务器并生成可在线打开的链接；留空则导出本地 HTML
                文件。
              </div>
            </Field>
          </Group>
        )}

        {section === 'system' && (
          <Group title="系统">
            <Field label="文章保留天数（0 = 永久）">
              <input
                type="number"
                value={settings.retentionDays}
                onChange={(e) => upd({ retentionDays: Number(e.target.value) })}
                style={inputStyle}
              />
            </Field>
            <Toggle
              label="开机自启动"
              checked={settings.launchOnStartup}
              onChange={(v) => upd({ launchOnStartup: v })}
            />
            <Toggle
              label="关闭时最小化到托盘"
              checked={settings.minimizeToTray}
              onChange={(v) => upd({ minimizeToTray: v })}
            />
            <Toggle
              label="重要资讯桌面通知"
              checked={settings.notifications}
              onChange={(v) => upd({ notifications: v })}
            />
            <div className="mt-4 flex gap-2">
              <button
                onClick={doExport}
                className="px-3 py-1.5 rounded text-xs"
                style={{ background: 'var(--color-bg-secondary)', color: 'var(--color-accent)' }}
              >
                <i className="ri-download-2-line" /> 导出 OPML
              </button>
            </div>
          </Group>
        )}

        {section === 'pro' && (
          <Group title="Pro 会员">
            <div
              className="rounded-lg p-4 flex items-center justify-between"
              style={{
                background: proStatus?.activated
                  ? 'var(--color-accent-soft)'
                  : 'var(--color-bg-secondary)',
                border: '1px solid var(--color-border)'
              }}
            >
              <div className="flex items-center gap-3">
                <span
                  className="px-2 py-0.5 rounded text-xs font-bold"
                  style={{
                    background: proStatus?.activated
                      ? 'var(--color-accent)'
                      : 'var(--color-text-tertiary)',
                    color: '#fff'
                  }}
                >
                  PRO
                </span>
                <div>
                  <div className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                    {proStatus?.activated ? '已激活 Pro 会员' : '免费版'}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
                    {proStatus?.activated
                      ? '全部高级功能已解锁，不限使用次数'
                      : '高级功能有免费额度限制，激活 Pro 即可无限使用'}
                  </div>
                </div>
              </div>
              {proStatus?.activated ? (
                <button className="ch-btn" onClick={() => deactivatePro()}>
                  退出 Pro
                </button>
              ) : null}
            </div>

            {!proStatus?.activated && (
              <Field label="激活授权码" hint="本地授权，无需联网付费。演示授权码：CHPRO-DEMO">
                <div className="flex items-center gap-2">
                  <input
                    style={inputStyle}
                    value={licenseInput}
                    onChange={(e) => setLicenseInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && doActivate()}
                    placeholder="CHPRO-XXXX"
                  />
                  <button
                    className="ch-btn ch-btn-primary whitespace-nowrap"
                    onClick={doActivate}
                    disabled={activating || !licenseInput.trim()}
                  >
                    {activating ? '激活中…' : '激活'}
                  </button>
                </div>
              </Field>
            )}

            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                  功能用量
                </h3>
                <button className="ch-btn ch-btn-sm" onClick={() => loadProStatus()}>
                  <i className="ri-refresh-line mr-1" />
                  刷新
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(proStatus?.usage ?? []).map((u) => {
                  const unlimited = proStatus?.activated
                  const pct = unlimited ? 0 : Math.min(100, (u.used / u.limit) * 100)
                  const over = !unlimited && u.used >= u.limit
                  return (
                    <div
                      key={u.feature}
                      className="rounded-lg p-3"
                      style={{
                        border: '1px solid var(--color-border)',
                        background: 'var(--color-surface)'
                      }}
                    >
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span style={{ color: 'var(--color-text)' }}>
                          {u.label}
                          <span className="ml-1" style={{ color: 'var(--color-text-tertiary)' }}>
                            （{PERIOD_LABEL[u.period]}）
                          </span>
                        </span>
                        <span
                          className="font-medium tabular-nums"
                          style={{
                            color: unlimited
                              ? 'var(--color-accent)'
                              : over
                                ? '#dc2626'
                                : 'var(--color-text-secondary)'
                          }}
                        >
                          {unlimited ? '无限制' : `${u.used} / ${u.limit}`}
                        </span>
                      </div>
                      <div
                        className="h-1.5 rounded-full overflow-hidden"
                        style={{ background: 'var(--color-bg-secondary)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: unlimited ? '100%' : `${pct}%`,
                            background: over
                              ? 'linear-gradient(90deg, #ef4444, #dc2626)'
                              : 'linear-gradient(90deg, var(--color-accent-hover), var(--color-accent))'
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </Group>
        )}

        {section === 'about' && (
          <Group title="关于">
            <div className="text-sm space-y-2" style={{ color: 'var(--color-text-secondary)' }}>
              <p className="text-base font-semibold" style={{ color: 'var(--color-text)' }}>
                知枢 ConsultHub
              </p>
              <p className="text-xs font-mono" style={{ color: 'var(--color-text-tertiary)' }}>
                版本 0.1.0
              </p>
              <p>面向高密度信息阅读者的跨端资讯聚合平台。</p>
              <p>三流合一：被动订阅 · 主动监听 · AI 定时检索简报。</p>
              <p>
                本地优先存储（SQLite），隐私不上报。AI 由 DeepSeek
                提供生成能力，语义检索使用本地嵌入模型离线运行。
              </p>
              <div className="pt-3">
                <button className="ch-btn" onClick={() => toast('已是最新版本', 'success')}>
                  <i className="ri-refresh-line" /> 检查更新
                </button>
              </div>
            </div>
          </Group>
        )}
      </div>
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  fontSize: 13,
  padding: '8px 11px',
  borderRadius: 6,
  background: 'var(--color-surface)',
  border: '1px solid var(--color-border-strong)',
  color: 'var(--color-text)',
  outline: 'none',
  transition: 'border-color 0.16s ease, box-shadow 0.16s ease'
}

function Group({ title, children }: { title: string; children: React.ReactNode }): JSX.Element {
  return (
    <div>
      <h2 className="text-lg font-semibold mb-5 tracking-tight">{title}</h2>
      <div className="space-y-5">{children}</div>
    </div>
  )
}

function Field({
  label,
  hint,
  children
}: {
  label: string
  hint?: string
  children: React.ReactNode
}): JSX.Element {
  return (
    <div>
      <label className="text-xs block mb-1" style={{ color: 'var(--color-text-secondary)' }}>
        {label}
      </label>
      {children}
      {hint && (
        <div className="text-xs mt-1" style={{ color: 'var(--color-text-tertiary)' }}>
          {hint}
        </div>
      )}
    </div>
  )
}

function Toggle({
  label,
  checked,
  onChange,
  hint
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
  hint?: string
}): JSX.Element {
  return (
    <div className="flex items-center justify-between">
      <div>
        <div className="text-sm">{label}</div>
        {hint && (
          <div className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
            {hint}
          </div>
        )}
      </div>
      <button
        onClick={() => onChange(!checked)}
        className="w-10 h-5 rounded-full relative transition-colors shrink-0"
        style={{ background: checked ? 'var(--color-accent)' : 'var(--color-bg-tertiary)' }}
      >
        <span
          className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all"
          style={{ left: checked ? 22 : 2 }}
        />
      </button>
    </div>
  )
}

function Slider({
  label,
  min,
  max,
  step,
  value,
  onChange
}: {
  label: string
  min: number
  max: number
  step?: number
  value: number
  onChange: (v: number) => void
}): JSX.Element {
  return (
    <div>
      <label className="text-xs block mb-1" style={{ color: 'var(--color-text-secondary)' }}>
        {label}
      </label>
      <input
        type="range"
        min={min}
        max={max}
        step={step || 1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full"
        style={{ accentColor: 'var(--color-accent)' }}
      />
    </div>
  )
}
