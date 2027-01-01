import { Show } from 'solid-js'
import { getNoteSummary } from '../../domain'
import type { Note } from '../../types'

interface CardWriteBannersProps {
  isCreateMode: boolean
  parentNote?: Note | null
}

/**
 * 付箋作成・編集モーダルの案内バナー（リンク作成案内）。
 */
export function CardWriteBanners(props: CardWriteBannersProps) {
  return (
    <Show when={props.isCreateMode && props.parentNote}>
      {(parent) => (
        <div class="border-b border-th-warning-border bg-th-warning-soft/70 px-4 py-2 text-xs text-th-warning-text sm:px-6">
          <span class="font-medium">Creating linked card from: </span>
          <span>"{getNoteSummary(parent().content, 30) || parent().id}"</span>
        </div>
      )}
    </Show>
  )
}
