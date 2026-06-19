import { useEffect, useMemo, useState } from 'react'
import { useStore } from '../store'
import type { SourceType, DiscoverResult } from '../../../shared/types'

interface Field {
  key: string
  label: string
  placeholder?: string
  required?: boolean
}

interface Provider {
  id: string
  label: string
  description?: string
  urlField?: boolean
  fields: Field[]
}

interface Template {
  type: SourceType
  label: string
  description: string
  urlField?: boolean
  fields: Field[]
  providers?: Provider[]
}

function setDeep(obj: Record<string, unknown>, path: string, value: unknown): void {
  const keys = path.split('.')
  let cur = obj
  for (let i = 0; i < keys.length - 1; i++) {
    if (typeof cur[keys[i]] !== 'object' || cur[keys[i]] === null) cur[keys[i]] = {}
    cur = cur[keys[i]] as Record<string, unknown>
  }
  cur[keys[keys.length - 1]] = value
}

export default function AddFeedModal(): JSX.Element {
  const { addFeed, folders, importOpml, toast } = useStore()
  const [templates, setTemplates] = useState<Template[]>([])
  const [type, setType] = useState<SourceType>('feed')
  const [provider, setProvider] = useState<string>('generic')
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [folderId, setFolderId] = useState<number | null>(null)
  const [autoSummarize, setAutoSummarize] = useState(false)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [discovered, setDiscovered] = useState<DiscoverResult[]>([])
  const [discovering, setDiscovering] = useState(false)

  useEffect(() => {
    window.api.feeds.templates().then((t) => setTemplates(t as Template[]))
  }, [])

  const tpl = templates.find((t) => t.type === type)
  const activeProvider = useMemo<Provider | undefined>(
    () => tpl?.providers?.find((p) => p.id === provider),
    [tpl, provider]
  )
  // The active form fields / URL field come from the chosen provider when the
  // protocol exposes providers, otherwise from the protocol template itself.
  const activeFields = activeProvider ? activeProvider.fields : (tpl?.fields ?? [])
  const activeUrlField = activeProvider ? activeProvider.urlField : tpl?.urlField

  const close = (): void => useStore.setState({ showAddFeed: false })

  const submit = async (): Promise<void> => {
    const config: Record<string, unknown> = {}
    if (tpl?.providers) config.provider = provider
    for (const f of activeFields) if (fields[f.key]) setDeep(config, f.key, fields[f.key])
    if (provider === 'hackernews' && fields.minPoints) config.minPoints = Number(fields.minPoints)
    await addFeed({
      url: url || (config.query as string) || (config.route as string) || type,
      type,
      title: title || undefined,
      config,
      folder_id: folderId,
      auto_summarize: autoSummarize
    })
    close()
  }

  const discover = async (): Promise<void> => {
    if (!url) return
    setDiscovering(true)
    try {
      const res = (await window.api.feeds.discover(url)) as DiscoverResult[]
      setDiscovered(res)
      if (res.length === 0) toast('未发现 feed，可尝试网页抓取', 'info')
    } finally {
      setDiscovering(false)
    }
  }

  const importOpmlFile = async (): Promise<void> => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.opml,.xml'
    input.onchange = async (): Promise<void> => {
      const file = input.files?.[0]
      if (!file) return
      const text = await file.text()
      const n = await importOpml(text)
      toast(`已导入 ${n} 个订阅源`, 'success')
      close()
    }
    input.click()
  }

  return (
    <div className="modal-overlay flex items-center justify-center" onClick={close}>
      <div
        className="modal-panel w-[580px] max-h-[82vh] overflow-y-auto p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold tracking-tight">添加订阅源</h2>
          <div className="flex items-center gap-2">
            <button onClick={importOpmlFile} className="ch-btn ch-btn-ghost">
              <i className="ri-upload-2-line" /> 导入 OPML
            </button>
            <button onClick={close} className="ch-icon-btn">
              <i className="ri-close-line" />
            </button>
          </div>
        </div>

        {/* Type selector */}
        <div className="grid grid-cols-4 gap-2 mb-5">
          {templates.map((t) => (
            <button
              key={t.type}
              onClick={() => {
                setType(t.type)
                setProvider(t.providers?.[0]?.id ?? 'generic')
                setFields({})
                setDiscovered([])
              }}
              className="px-2 py-2.5 rounded-lg text-xs text-center font-medium transition-colors"
              style={{
                background: type === t.type ? 'var(--color-accent)' : 'var(--color-bg-secondary)',
                color:
                  type === t.type ? 'var(--color-accent-contrast)' : 'var(--color-text-secondary)',
                border:
                  '1px solid ' + (type === t.type ? 'var(--color-accent)' : 'var(--color-border)')
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Provider selector (for protocols that expose multiple sources) */}
        {tpl?.providers && (
          <div className="mb-3">
            <label className="text-xs block mb-1" style={{ color: 'var(--color-text-secondary)' }}>
              来源
            </label>
            <select
              value={provider}
              onChange={(e) => {
                setProvider(e.target.value)
                setFields({})
                setDiscovered([])
              }}
              className="ch-input"
            >
              {tpl.providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {(activeProvider?.description || tpl?.description) && (
          <div className="text-xs mb-3" style={{ color: 'var(--color-text-tertiary)' }}>
            {activeProvider?.description || tpl?.description}
          </div>
        )}

        {/* URL field */}
        {activeUrlField && (
          <div className="mb-3">
            <label className="text-xs block mb-1" style={{ color: 'var(--color-text-secondary)' }}>
              地址 URL
            </label>
            <div className="flex gap-2">
              <Input value={url} onChange={setUrl} placeholder="https://example.com/feed.xml" />
              {type === 'feed' && provider === 'generic' && (
                <button onClick={discover} className="ch-btn whitespace-nowrap">
                  {discovering ? '检测中…' : '自动发现'}
                </button>
              )}
            </div>
            {discovered.length > 0 && (
              <div className="mt-1 flex flex-col gap-1">
                {discovered.map((d) => (
                  <button
                    key={d.url}
                    onClick={() => setUrl(d.url)}
                    className="text-xs text-left px-2 py-1 rounded"
                    style={{
                      background: 'var(--color-bg-secondary)',
                      color: 'var(--color-accent)'
                    }}
                  >
                    {d.title} — {d.url}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Provider-specific fields */}
        {activeFields.map((f) => (
          <div className="mb-3" key={f.key}>
            <label className="text-xs block mb-1" style={{ color: 'var(--color-text-secondary)' }}>
              {f.label}
              {f.required && ' *'}
            </label>
            <Input
              value={fields[f.key] || ''}
              onChange={(v) => setFields((s) => ({ ...s, [f.key]: v }))}
              placeholder={f.placeholder}
            />
          </div>
        ))}

        <div className="mb-3">
          <label className="text-xs block mb-1" style={{ color: 'var(--color-text-secondary)' }}>
            自定义名称（可选）
          </label>
          <Input value={title} onChange={setTitle} placeholder="留空则自动获取" />
        </div>

        <div className="flex items-center gap-4 mb-4">
          <div className="flex-1">
            <label className="text-xs block mb-1" style={{ color: 'var(--color-text-secondary)' }}>
              文件夹
            </label>
            <select
              value={folderId ?? ''}
              onChange={(e) => setFolderId(e.target.value ? Number(e.target.value) : null)}
              className="ch-input"
            >
              <option value="">无</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <label
            className="flex items-center gap-2 text-xs mt-4"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            <input
              type="checkbox"
              checked={autoSummarize}
              onChange={(e) => setAutoSummarize(e.target.checked)}
            />{' '}
            自动 AI 总结
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button onClick={close} className="ch-btn">
            取消
          </button>
          <button onClick={submit} className="ch-btn ch-btn-primary">
            <i className="ri-add-line" /> 添加订阅源
          </button>
        </div>
      </div>
    </div>
  )
}

function Input({
  value,
  onChange,
  placeholder
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
}): JSX.Element {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="ch-input"
    />
  )
}
