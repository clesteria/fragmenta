import { AlertCircle, AlertTriangle, Check, X } from 'lucide-react'
import type { ToastItem, ToastVariant } from '../../hooks/notificationUtils'

interface StatusToastProps {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
}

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
  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-4 left-1/2 z-[70] flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 flex-col items-center gap-2"
    >
      {toasts.map((toast) => {
        const isDismissible = toast.variant !== 'success'
        return (
          <div
            key={toast.id}
            role={toast.variant === 'error' ? 'alert' : 'status'}
            className={`flex max-w-full items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium shadow-lg backdrop-blur ${VARIANT_STYLES[toast.variant].container}`}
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
