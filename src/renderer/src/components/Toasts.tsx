import { useStore } from '../store'

const ICON: Record<string, string> = {
  error: 'ri-error-warning-line',
  success: 'ri-checkbox-circle-line',
  info: 'ri-information-line'
}

export default function Toasts(): JSX.Element {
  const toasts = useStore((s) => s.toasts)
  if (!toasts.length) return <></>
  return (
    <div className="fixed bottom-4 right-4 flex flex-col gap-2 z-50">
      {toasts.map((t) => {
        const color =
          t.type === 'error'
            ? 'var(--color-danger)'
            : t.type === 'success'
              ? 'var(--color-success)'
              : 'var(--color-accent)'
        return (
          <div
            key={t.id}
            className="flex items-center gap-2.5 pl-3 pr-4 py-2.5 rounded-xl text-sm max-w-80"
            style={{
              background: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              boxShadow: 'var(--shadow-lg)',
              animation: 'toast-in 0.2s var(--ease)'
            }}
          >
            <i className={ICON[t.type] || ICON.info} style={{ color, fontSize: 18 }} />
            <span style={{ color: 'var(--color-text)' }}>{t.text}</span>
          </div>
        )
      })}
    </div>
  )
}
