import { Component, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100vh',
            gap: 16,
            padding: 32,
            fontFamily: 'system-ui, sans-serif',
            background: 'var(--color-bg, #fff)',
            color: 'var(--color-text, #333)'
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: 'var(--color-danger, #dc2626)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 24
            }}
          >
            <i className="ri-error-warning-line" />
          </div>
          <h2 style={{ fontSize: 18, fontWeight: 600 }}>应用出现异常</h2>
          <p
            style={{
              fontSize: 13,
              color: 'var(--color-text-secondary, #666)',
              maxWidth: 400,
              textAlign: 'center'
            }}
          >
            {this.state.error?.message || '未知错误'}
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null })
              window.location.reload()
            }}
            style={{
              padding: '8px 20px',
              borderRadius: 6,
              background: 'var(--color-accent, #4f46e5)',
              color: '#fff',
              border: 'none',
              fontSize: 13,
              fontWeight: 500,
              cursor: 'pointer'
            }}
          >
            重新加载
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
