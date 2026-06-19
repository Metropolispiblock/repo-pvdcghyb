import { useState } from 'react'
import { useStore } from '../store'
import { Header, Empty } from './ui'
import { inp } from '../styles'
import type { Rule } from '../../../shared/types'

export default function RulePanel(): JSX.Element {
  const { rules, createRule, removeRule, updateRule, setPanel, toast } = useStore()
  const [name, setName] = useState('')
  const [field, setField] = useState<Rule['field']>('title')
  const [op, setOp] = useState<Rule['op']>('contains')
  const [value, setValue] = useState('')
  const [action, setAction] = useState<Rule['action']>('mark_read')
  const [actionValue, setActionValue] = useState('')

  const add = (): void => {
    if (!name.trim() || !value.trim()) return
    if (action === 'tag' && !actionValue.trim()) return
    createRule({
      name: name.trim(),
      enabled: 1,
      field,
      op,
      value: value.trim(),
      action,
      action_value: action === 'tag' ? actionValue.trim() : null
    })
    setName('')
    setValue('')
    setActionValue('')
  }

  const runAll = async (): Promise<void> => {
    const n = (await window.api.rules.runAll()) as number
    toast(`规则已应用，影响 ${n} 篇`, 'success')
    useStore.getState().loadArticles()
  }

  return (
    <div className="h-full overflow-y-auto" style={{ background: 'var(--color-bg)' }}>
      <Header
        title="规则引擎"
        subtitle="按条件自动标记已读 / 收藏 / 静音 / 稍后读"
        icon="ri-filter-3-line"
        onClose={() => setPanel('reader')}
      />
      <div className="ch-panel-pad max-w-2xl">
        <div className="ch-card p-5 mb-6 space-y-3">
          <div className="text-sm font-semibold">新建规则</div>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="规则名称"
            style={inp}
          />
          <div className="flex gap-2">
            <select
              value={field}
              onChange={(e) => setField(e.target.value as Rule['field'])}
              style={inp}
            >
              <option value="title">标题</option>
              <option value="content">正文</option>
              <option value="author">作者</option>
              <option value="any">任意</option>
            </select>
            <select value={op} onChange={(e) => setOp(e.target.value as Rule['op'])} style={inp}>
              <option value="contains">包含</option>
              <option value="not_contains">不包含</option>
              <option value="regex">正则</option>
            </select>
          </div>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="匹配值 / 关键词 / 正则"
            style={inp}
          />
          <div className="flex gap-2 items-center">
            <select
              value={action}
              onChange={(e) => setAction(e.target.value as Rule['action'])}
              style={inp}
            >
              <option value="mark_read">标记已读</option>
              <option value="star">收藏</option>
              <option value="mark_saved">稍后读</option>
              <option value="tag">打标签</option>
              <option value="mute">静音删除</option>
            </select>
            {action === 'tag' && (
              <input
                value={actionValue}
                onChange={(e) => setActionValue(e.target.value)}
                placeholder="标签名称"
                style={{ ...inp, width: 120 }}
              />
            )}
            <button onClick={add} className="ch-btn ch-btn-primary whitespace-nowrap">
              <i className="ri-add-line" /> 添加
            </button>
          </div>
        </div>

        <div className="flex justify-end mb-3">
          <button onClick={runAll} className="ch-btn">
            <i className="ri-play-circle-line" /> 对现有文章执行全部规则
          </button>
        </div>

        <div className="space-y-2">
          {rules.length === 0 && <Empty icon="ri-filter-line" text="暂无规则" />}
          {rules.map((r) => (
            <div key={r.id} className="ch-card flex items-center gap-3 p-3.5">
              <button onClick={() => updateRule(r.id, { enabled: r.enabled ? 0 : 1 })}>
                <i
                  className={
                    r.enabled ? 'ri-checkbox-circle-fill' : 'ri-checkbox-blank-circle-line'
                  }
                  style={{
                    color: r.enabled ? 'var(--color-success)' : 'var(--color-text-tertiary)'
                  }}
                />
              </button>
              <div className="flex-1">
                <div className="text-sm font-medium">{r.name}</div>
                <div className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
                  {fieldLabel(r.field)} {opLabel(r.op)} {'「'}
                  {r.value}
                  {'」'} → {actionLabel(r.action)}
                </div>
              </div>
              <button
                onClick={() => removeRule(r.id)}
                className="ch-icon-btn"
                title="删除"
                style={{ color: 'var(--color-danger)' }}
              >
                <i className="ri-delete-bin-7-line" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

const fieldLabel = (f: string): string =>
  ({ title: '标题', content: '正文', author: '作者', any: '任意' })[f] || f
const opLabel = (o: string): string =>
  ({ contains: '包含', not_contains: '不包含', regex: '匹配正则' })[o] || o
const actionLabel = (a: string): string =>
  ({ mark_read: '标记已读', star: '收藏', mark_saved: '稍后读', tag: '打标签', mute: '静音删除' })[
    a
  ] || a
