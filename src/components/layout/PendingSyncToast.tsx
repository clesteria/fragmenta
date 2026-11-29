import { RefreshCw, RotateCcw } from 'lucide-react'

interface PendingSyncToastProps {
  storageProviderLabel?: string
  isSyncing: boolean
  onSave: () => void
  onDiscard: () => void
}

/**
 * 外部ストレージ連携時に未同期の変更がある間、画面下部へ表示する保存・破棄トースト。
 */
export function PendingSyncToast({
  storageProviderLabel = '外部ストレージ',
  isSyncing,
  onSave,
  onDiscard,
}: PendingSyncToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 z-40 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-3 rounded-xl border border-[var(--th-warning)]/60 bg-[var(--th-dock-bg)] px-4.5 py-2.5 text-sm text-[var(--th-dock-text)] shadow-2xl backdrop-blur-md"
    >
      <span className="flex items-center gap-2 truncate font-medium">
        <span
          aria-hidden="true"
          className="h-2 w-2 shrink-0 rounded-full bg-[var(--th-warning)]"
        />
        <span>未同期の変更あり</span>
      </span>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          disabled={isSyncing}
          onClick={onSave}
          title={`未同期の変更を ${storageProviderLabel} へ保存`}
          aria-label={`未同期の変更を ${storageProviderLabel} へ保存`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--th-warning)] px-3 py-1.5 text-[13px] font-semibold text-[var(--th-on-warning)] transition-opacity hover:opacity-90 disabled:opacity-45"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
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
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-[var(--th-dock-text)] transition-colors hover:bg-[var(--th-danger)]/20 hover:text-[var(--th-danger)] disabled:opacity-45"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>破棄</span>
        </button>
      </div>
    </div>
  )
}
