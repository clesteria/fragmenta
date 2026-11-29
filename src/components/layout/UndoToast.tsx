import { RotateCcw, X } from 'lucide-react'

interface UndoToastProps {
  label: string
  liftAboveBulkBar?: boolean
  onUndo: () => void
  onDismiss: () => void
}

/**
 * 削除操作直後に画面下部へ表示する「元に戻す」トースト通知。
 */
export function UndoToast({
  label,
  liftAboveBulkBar = false,
  onUndo,
  onDismiss,
}: UndoToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed left-1/2 z-40 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-3.5 rounded-xl border border-[var(--th-border)] bg-[var(--th-dock-bg)] px-4.5 py-2.5 text-sm text-[var(--th-dock-text)] shadow-2xl backdrop-blur-md ${
        liftAboveBulkBar ? 'bottom-20' : 'bottom-5'
      }`}
    >
      <span className="truncate font-medium">{label}</span>
      <button
        type="button"
        onClick={onUndo}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--th-accent)] px-3 py-1.5 text-[13px] font-semibold text-[var(--th-on-accent)] transition-colors hover:bg-[var(--th-accent-hover)]"
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>元に戻す</span>
      </button>
      <button
        type="button"
        onClick={onDismiss}
        title="閉じる"
        aria-label="通知を閉じる"
        className="shrink-0 rounded p-1 text-[#9da5b4] hover:bg-[var(--th-surface)]/10 hover:text-white"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  )
}
