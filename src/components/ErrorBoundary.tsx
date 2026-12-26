import { Errored } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { AlertTriangle, RefreshCw } from '@lucide/solid'
import { formatBoundaryError } from '../domain/errorRecovery'
import { resolveRuntimeLocale } from '../domain/i18n'

interface ErrorBoundaryProps {
  children: JSX.Element
}

/**
 * 未捕捉のランタイムエラーや遅延チャンク取得失敗を捕捉して復旧 UI を表示する境界コンポーネント
 */
export function ErrorBoundary(props: ErrorBoundaryProps) {
  return (
    <Errored
      fallback={(error, reset) => {
        const currentError = error()
        console.error('Uncaught application error:', currentError)
        const summary = formatBoundaryError(
          currentError,
          resolveRuntimeLocale(),
        )

        return (
          <div
            class="flex min-h-screen items-center justify-center bg-th-bg px-4 py-10 text-th-text"
            role="alert"
          >
            <div class="w-full max-w-md rounded-2xl border border-th-border bg-th-surface p-6 shadow-lg">
              <div class="mb-4 flex items-start gap-3">
                <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-th-danger-border bg-th-danger-soft text-th-danger-text">
                  <AlertTriangle class="h-5 w-5" aria-hidden="true" />
                </div>
                <div class="min-w-0">
                  <h1 class="text-base font-semibold text-th-text-strong">
                    {summary.title}
                  </h1>
                  <p class="mt-1 text-sm leading-relaxed text-th-text-muted">
                    {summary.description}
                  </p>
                </div>
              </div>

              <details class="mb-5 rounded-lg border border-th-border bg-th-bg px-3 py-2 text-xs text-th-text-muted">
                <summary class="cursor-pointer select-none font-medium text-th-text">
                  Show error details
                </summary>
                <p class="mt-2 break-all font-mono text-2xs leading-relaxed text-th-danger-text">
                  {summary.detail}
                </p>
              </details>

              <div class="flex flex-wrap items-center justify-end gap-2">
                {!summary.isChunkError && (
                  <button
                    type="button"
                    onClick={reset}
                    class="rounded-lg border border-th-border bg-th-surface px-3.5 py-2 text-sm font-medium text-th-text transition-colors hover:bg-th-surface-hover"
                  >
                    Retry
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  class="inline-flex items-center gap-1.5 rounded-lg bg-th-accent px-4 py-2 text-sm font-medium text-th-on-accent transition-colors hover:bg-th-accent-hover"
                >
                  <RefreshCw class="h-4 w-4" aria-hidden="true" />
                  Reload page
                </button>
              </div>
            </div>
          </div>
        )
      }}
    >
      {props.children}
    </Errored>
  )
}
