import { Check } from 'lucide-react'

interface StatusToastProps {
  message: string
  liftAboveBulkBar?: boolean
}

/**
 * 操作完了時の短いフィードバックを表示する自動消去トースト通知。
 * モーダル表示中でも視認できるよう高めの z-index で描画する。
 */
export function StatusToast({
  message,
  liftAboveBulkBar = false,
}: StatusToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed left-1/2 z-[70] flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-2 rounded-xl border border-[var(--th-border)] bg-[var(--th-dock-bg)] px-3.5 py-2 text-xs font-medium text-[var(--th-dock-text)] shadow-2xl backdrop-blur-md ${
        liftAboveBulkBar ? 'bottom-20' : 'bottom-5'
      }`}
    >
      <Check
        className="h-3.5 w-3.5 shrink-0 text-[var(--th-accent)]"
        aria-hidden="true"
      />
      <span className="truncate">{message}</span>
    </div>
  )
}
