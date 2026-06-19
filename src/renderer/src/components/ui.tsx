export function Header({
  title,
  subtitle,
  onClose,
  actions,
  icon
}: {
  title: string
  subtitle?: string
  onClose?: () => void
  actions?: React.ReactNode
  icon?: string
}): JSX.Element {
  return (
    <div className="panel-header sticky top-0 z-10">
      <div className="flex items-center gap-2.5 min-w-0">
        {icon && (
          <span
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg shrink-0"
            style={{ background: 'var(--color-accent-soft)', color: 'var(--color-accent)' }}
          >
            <i className={icon} style={{ fontSize: 15 }} />
          </span>
        )}
        <div className="min-w-0">
          <div className="text-sm font-semibold tracking-tight truncate">{title}</div>
          {subtitle && (
            <div
              className="text-xs mt-0.5 truncate"
              style={{ color: 'var(--color-text-tertiary)' }}
            >
              {subtitle}
            </div>
          )}
        </div>
      </div>
      {(actions || onClose) && (
        <div className="flex items-center gap-2 shrink-0">
          {actions}
          {onClose && (
            <button onClick={onClose} className="ch-icon-btn" title="关闭">
              <i className="ri-close-line" />
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function Empty({ icon, text }: { icon: string; text: string }): JSX.Element {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">
        <i className={`${icon} text-2xl`} />
      </div>
      <div className="text-sm">{text}</div>
    </div>
  )
}

export function LoadingDots(): JSX.Element {
  return (
    <span className="loading-dots inline-flex items-center gap-0.5">
      <span />
      <span />
      <span />
    </span>
  )
}

export function Skeleton({
  width = '100%',
  height = 14
}: {
  width?: string | number
  height?: number
}): JSX.Element {
  return <div className="skeleton" style={{ width, height }} />
}
