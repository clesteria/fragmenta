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
      className={`fixed left-1/2 z-40 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-3 rounded-xl border border-[#3e4451] bg-[#282c34]/95 px-3.5 py-2 text-xs text-[#d7dae0] shadow-2xl backdrop-blur-md dark:border-[#4b5263] dark:bg-[#181a1f]/95 ${
        liftAboveBulkBar ? 'bottom-20' : 'bottom-5'
      }`}
    >
      <span className="truncate font-medium">{label}</span>
      <button
        type="button"
        onClick={onUndo}
        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#4078f2] px-2.5 py-1 font-semibold text-white transition-colors hover:bg-[#3265d6] dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
      >
        <RotateCcw className="h-3 w-3" aria-hidden="true" />
        <span>元に戻す</span>
      </button>
      <button
        type="button"
        onClick={onDismiss}
        title="閉じる"
        aria-label="通知を閉じる"
        className="shrink-0 rounded p-0.5 text-[#9da5b4] hover:bg-white/10 hover:text-white"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  )
}
