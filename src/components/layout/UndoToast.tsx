import { RotateCcw, X } from 'lucide-react'

interface UndoToastProps {
  label: string
  isExiting?: boolean
  onUndo: () => void
  onDismiss: () => void
}

/**
 * 削除操作直後に画面下部へ表示する「元に戻す」トースト通知。
 */
export function UndoToast({
  label,
  isExiting = false,
  onUndo,
  onDismiss,
}: UndoToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 left-1/2 z-40 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-3 rounded-xl border border-[var(--th-border)] bg-[var(--th-dock-bg)] px-3.5 py-2 text-xs text-[var(--th-dock-text)] shadow-2xl backdrop-blur-md md:gap-3.5 md:px-4.5 md:py-2.5 md:text-sm ${
        isExiting
          ? 'animate-floating-exit pointer-events-none'
          : 'animate-floating-enter'
      }`}
    >
      <span className="truncate font-medium">{label}</span>
      <button
        type="button"
        onClick={onUndo}
        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--th-accent)] px-2.5 py-1 font-semibold text-[var(--th-on-accent)] transition-[background-color,transform] duration-150 hover:bg-[var(--th-accent-hover)] active:scale-95 motion-reduce:transition-none md:gap-1.5 md:px-3 md:py-1.5 md:text-[13px]"
      >
        <RotateCcw
          className="h-3 w-3 md:h-3.5 md:w-3.5"
          aria-hidden="true"
        />
        <span>元に戻す</span>
      </button>
      <button
        type="button"
        onClick={onDismiss}
        title="閉じる"
        aria-label="通知を閉じる"
        className="shrink-0 rounded p-0.5 text-[#9da5b4] transition-[background-color,color,transform] duration-150 hover:bg-[var(--th-surface)]/10 hover:text-white active:scale-95 motion-reduce:transition-none md:p-1"
      >
        <X className="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
      </button>
    </div>
  )
}
