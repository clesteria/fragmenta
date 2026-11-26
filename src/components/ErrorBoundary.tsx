import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { formatBoundaryError } from '../domain/errorRecovery'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  error: unknown | null
}

/**
 * 未捕捉のランタイムエラーや遅延チャンク取得失敗を捕捉して復旧 UI を表示する境界コンポーネント
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('Uncaught application error:', error, info.componentStack)
  }

  private handleReload = () => {
    window.location.reload()
  }

  private handleReset = () => {
    this.setState({ error: null })
  }

  render() {
    if (this.state.error === null) {
      return this.props.children
    }

    const summary = formatBoundaryError(this.state.error)

    return (
      <div
        className="flex min-h-screen items-center justify-center bg-[var(--th-bg)] px-4 py-10 text-[var(--th-text)]"
        role="alert"
      >
        <div className="w-full max-w-md rounded-2xl border border-[var(--th-border)] bg-[var(--th-surface)] p-6 shadow-lg">
          <div className="mb-4 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] text-[var(--th-danger-text)]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-semibold text-[var(--th-text-strong)]">
                {summary.title}
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-[var(--th-text-muted)]">
                {summary.description}
              </p>
            </div>
          </div>

          <details className="mb-5 rounded-lg border border-[var(--th-border)] bg-[var(--th-bg)] px-3 py-2 text-xs text-[var(--th-text-muted)]">
            <summary className="cursor-pointer select-none font-medium text-[var(--th-text)]">
              エラー詳細を表示
            </summary>
            <p className="mt-2 break-all font-mono text-[11px] leading-relaxed text-[var(--th-danger-text)]">
              {summary.detail}
            </p>
          </details>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {!summary.isChunkError && (
              <button
                type="button"
                onClick={this.handleReset}
                className="rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-3.5 py-2 text-sm font-medium text-[var(--th-text)] transition-colors hover:bg-[var(--th-surface-hover)]"
              >
                再試行
              </button>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--th-accent)] px-4 py-2 text-sm font-medium text-[var(--th-on-accent)] transition-colors hover:bg-[var(--th-accent-hover)]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              ページを再読み込み
            </button>
          </div>
        </div>
      </div>
    )
  }
}
