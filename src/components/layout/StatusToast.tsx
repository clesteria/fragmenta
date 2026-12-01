import { useEffect, useRef, useState } from 'react'
import { AlertCircle, AlertTriangle, Check, X } from 'lucide-react'
import type { ToastItem, ToastVariant } from '../../hooks/notificationUtils'

interface StatusToastProps {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
}

interface RenderedToast {
  toast: ToastItem
  exiting: boolean
}

const TOAST_EXIT_DURATION_MS = 180

const VARIANT_STYLES: Record<
  ToastVariant,
  { container: string; iconColor: string }
> = {
  success: {
    container:
      'bg-[var(--th-dock-bg)] text-[var(--th-dock-text)] border border-transparent',
    iconColor: 'text-[var(--th-success)]',
  },
  warning: {
    container:
      'pointer-events-auto border border-[var(--th-warning-border)] bg-[var(--th-warning-soft)] text-[var(--th-warning-text)]',
    iconColor: 'text-[var(--th-warning)]',
  },
  error: {
    container:
      'pointer-events-auto border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] text-[var(--th-danger-text)]',
    iconColor: 'text-[var(--th-danger)]',
  },
}

function ToastIcon({ variant }: { variant: ToastVariant }) {
  const iconClass = `h-4 w-4 shrink-0 ${VARIANT_STYLES[variant].iconColor}`
  if (variant === 'warning') {
    return <AlertTriangle className={iconClass} aria-hidden="true" />
  }
  if (variant === 'error') {
    return <AlertCircle className={iconClass} aria-hidden="true" />
  }
  return <Check className={iconClass} aria-hidden="true" />
}

/**
 * 画面上部中央に操作フィードバック・警告・エラーのトーストを最大 3 件まで表示する。
 */
export function StatusToast({ toasts, onDismiss }: StatusToastProps) {
  const [renderedToasts, setRenderedToasts] = useState<RenderedToast[]>(() =>
    toasts.map((toast) => ({ toast, exiting: false })),
  )
  const exitTimersRef = useRef<Map<string, number>>(new Map())

  useEffect(() => {
    const activeIds = new Set(toasts.map((t) => t.id))
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    setRenderedToasts((prev) => {
      const next: RenderedToast[] = []
      const seenIds = new Set<string>()

      // 既存の項目を更新（アクティブなら維持、消えていたら退場中へ）
      for (const item of prev) {
        const active = toasts.find((t) => t.id === item.toast.id)
        if (active) {
          seenIds.add(active.id)
          const pendingTimer = exitTimersRef.current.get(active.id)
          if (pendingTimer !== undefined) {
            window.clearTimeout(pendingTimer)
            exitTimersRef.current.delete(active.id)
          }
          next.push({ toast: active, exiting: false })
        } else if (!prefersReducedMotion) {
          next.push({ toast: item.toast, exiting: true })
          if (!exitTimersRef.current.has(item.toast.id)) {
            const timerId = window.setTimeout(() => {
              exitTimersRef.current.delete(item.toast.id)
              setRenderedToasts((current) =>
                current.filter((entry) => entry.toast.id !== item.toast.id),
              )
            }, TOAST_EXIT_DURATION_MS)
            exitTimersRef.current.set(item.toast.id, timerId)
          }
        }
      }

      // 新規追加された項目を末尾へ追加
      for (const toast of toasts) {
        if (!seenIds.has(toast.id) && activeIds.has(toast.id)) {
          next.push({ toast, exiting: false })
        }
      }

      return next
    })
  }, [toasts])

  useEffect(() => {
    const timers = exitTimersRef.current
    return () => {
      for (const timerId of timers.values()) {
        window.clearTimeout(timerId)
      }
      timers.clear()
    }
  }, [])

  if (renderedToasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-4 left-1/2 z-[70] flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 flex-col items-center gap-2"
    >
      {renderedToasts.map(({ toast, exiting }) => {
        const isDismissible = toast.variant !== 'success'
        return (
          <div
            key={toast.id}
            role={toast.variant === 'error' ? 'alert' : 'status'}
            className={`flex max-w-full items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium shadow-lg backdrop-blur ${VARIANT_STYLES[toast.variant].container} ${
              exiting
                ? 'animate-toast-exit pointer-events-none!'
                : 'animate-toast-enter'
            }`}
          >
            <ToastIcon variant={toast.variant} />
            <span className="min-w-0 break-words">{toast.message}</span>
            {isDismissible && (
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="通知を閉じる"
                className="ml-1 shrink-0 rounded p-0.5 transition-colors hover:bg-black/10 dark:hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
