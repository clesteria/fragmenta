import { Show } from 'solid-js'
import { getNoteSummary } from '../../domain'
import type { Note } from '../../types'
import { StatusBanner } from '../ui/StatusBanner'

interface CardWriteBannersProps {
  isCreateMode: boolean
  parentNote?: Note | null
  txError: string | null
  onDismissTxError: () => void
}

/**
 * 付箋作成・編集モーダルの案内・トランザクションエラーバナー群。
 */
export function CardWriteBanners(props: CardWriteBannersProps) {
  return (
    <>
      <Show when={props.isCreateMode && props.parentNote}>
        {(parent) => (
          <div class="border-b border-th-warning-border bg-th-warning-soft/70 px-4 py-2 text-xs text-th-warning-text sm:px-6">
            <span class="font-medium">Creating linked card from: </span>
            <span>"{getNoteSummary(parent().content, 30) || parent().id}"</span>
          </div>
        )}
      </Show>

      <Show when={props.txError}>
        {(err) => (
          <StatusBanner
            variant="danger"
            class="rounded-none border-0 border-b px-4 py-2.5 sm:px-6"
          >
            <div class="flex items-center justify-between gap-2">
              <span>{err()}</span>
              <button
                type="button"
                onClick={() => props.onDismissTxError()}
                class="rounded px-1.5 py-0.5 font-medium hover:bg-th-hover-tint"
              >
                Close
              </button>
            </div>
          </StatusBanner>
        )}
      </Show>
    </>
  )
}
