import { RefreshCw, RotateCcw } from '@lucide/solid'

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
export function PendingSyncToast(props: PendingSyncToastProps) {
  const providerLabel = () => props.storageProviderLabel ?? 'remote storage'

  return (
    <div
      role="status"
      aria-live="polite"
      class={[
        'pointer-events-auto flex w-max max-w-[calc(100vw-1.5rem)] items-center gap-2.5 rounded-xl border border-th-warning/60 bg-th-dock-bg px-3.5 py-2 text-xs text-th-dock-text shadow-2xl backdrop-blur-md md:gap-3 md:px-4.5 md:py-2.5 md:text-sm',
        props.isExiting
          ? 'animate-floating-exit pointer-events-none'
          : 'animate-floating-enter',
      ]}
    >
      <span class="flex items-center gap-2 truncate font-medium">
        <span
          aria-hidden="true"
          class="h-2 w-2 shrink-0 rounded-full bg-th-warning"
        />
        <span>Unsynced changes</span>
      </span>

      <div class="flex shrink-0 items-center gap-1 md:gap-1.5">
        <button
          type="button"
          disabled={props.isSyncing}
          onClick={() => props.onSave()}
          title={`Save unsynced changes to ${providerLabel()}`}
          aria-label={`Save unsynced changes to ${providerLabel()}`}
          class="inline-flex items-center gap-1 rounded-lg bg-th-warning px-2.5 py-1 text-xs font-semibold text-th-on-warning transition-[opacity,transform] duration-150 hover:opacity-90 enabled:active:scale-95 disabled:opacity-45 md:gap-1.5 md:px-3 md:py-1.5 md:text-13"
        >
          <RefreshCw
            class={
              props.isSyncing
                ? 'h-3 w-3 md:h-3.5 md:w-3.5 animate-spin'
                : 'h-3 w-3 md:h-3.5 md:w-3.5'
            }
            aria-hidden="true"
          />
          <span>{props.isSyncing ? 'Saving...' : 'Save'}</span>
        </button>

        <button
          type="button"
          disabled={props.isSyncing}
          onClick={() => props.onDiscard()}
          title="Discard unsynced changes"
          aria-label="Discard unsynced changes"
          class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-th-dock-text transition-[background-color,color,transform] duration-150 hover:bg-th-danger/20 hover:text-th-danger enabled:active:scale-95 disabled:opacity-45 md:gap-1.5 md:px-2.5 md:py-1.5 md:text-13"
        >
          <RotateCcw class="h-3 w-3 md:h-3.5 md:w-3.5" aria-hidden="true" />
          <span>Discard</span>
        </button>
      </div>
    </div>
  )
}
