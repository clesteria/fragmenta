import { RefreshCw, RotateCcw } from 'lucide-react'

interface PendingSyncToastProps {
  storageProviderLabel?: string
  isSyncing: boolean
  isExiting?: boolean
  onSave: () => void
  onDiscard: () => void
}

/**
 * 外部ストレージ連携時に未同期の変更がある間、画面下部へ表示する保存・破棄トースト。
 */
export function PendingSyncToast({
  storageProviderLabel = '外部ストレージ',
  isSyncing,
  isExiting = false,
  onSave,
  onDiscard,
}: PendingSyncToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 left-1/2 z-40 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-2.5 rounded-xl border border-[var(--th-warning)]/60 bg-[var(--th-dock-bg)] px-3.5 py-2 text-xs text-[var(--th-dock-text)] shadow-2xl backdrop-blur-md md:gap-3 md:px-4.5 md:py-2.5 md:text-sm ${
        isExiting
          ? 'animate-floating-exit pointer-events-none'
          : 'animate-floating-enter'
      }`}
    >
      <span className="flex items-center gap-2 truncate font-medium">
        <span
          aria-hidden="true"
          className="h-2 w-2 shrink-0 rounded-full bg-[var(--th-warning)]"
        />
        <span>未同期の変更あり</span>
      </span>

      <div className="flex shrink-0 items-center gap-1 md:gap-1.5">
        <button
          type="button"
          disabled={isSyncing}
          onClick={onSave}
          title={`未同期の変更を ${storageProviderLabel} へ保存`}
          aria-label={`未同期の変更を ${storageProviderLabel} へ保存`}
          className="inline-flex items-center gap-1 rounded-lg bg-[var(--th-warning)] px-2.5 py-1 text-xs font-semibold text-[var(--th-on-warning)] transition-[opacity,transform] duration-150 hover:opacity-90 enabled:active:scale-95 disabled:opacity-45 motion-reduce:transition-none md:gap-1.5 md:px-3 md:py-1.5 md:text-[13px]"
        >
          <RefreshCw
            className={`h-3 w-3 md:h-3.5 md:w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isSyncing ? '保存中...' : '保存'}</span>
        </button>

        <button
          type="button"
          disabled={isSyncing}
          onClick={onDiscard}
          title="未同期の変更を破棄"
          aria-label="未同期の変更を破棄"
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--th-dock-text)] transition-[background-color,color,transform] duration-150 hover:bg-[var(--th-danger)]/20 hover:text-[var(--th-danger)] enabled:active:scale-95 disabled:opacity-45 motion-reduce:transition-none md:gap-1.5 md:px-2.5 md:py-1.5 md:text-[13px]"
        >
          <RotateCcw
            className="h-3 w-3 md:h-3.5 md:w-3.5"
            aria-hidden="true"
          />
          <span>破棄</span>
        </button>
      </div>
    </div>
  )
}
