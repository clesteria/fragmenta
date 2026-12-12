import { Show } from 'solid-js'
import { getNoteSummary } from '../../domain'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import type { Note } from '../../types'
import { ConflictBanner } from '../ui/ConflictBanner'
import { StatusBanner } from '../ui/StatusBanner'

interface CardWriteBannersProps {
  locale?: Locale
  isCreateMode: boolean
  parentNote?: Note | null
  hasConflict: boolean
  isSaving: boolean
  txError: string | null
  onAcceptRemoteConflict: () => void
  onForceOverwriteConflict: () => void
  onDismissTxError: () => void
}

/**
 * 付箋作成・編集モーダルの案内・競合通知・トランザクションエラーバナー群。
 */
export function CardWriteBanners(props: CardWriteBannersProps) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  return (
    <>
      <Show when={props.isCreateMode && props.parentNote}>
        {(parent) => (
          <div class="border-b border-th-warning-border bg-th-warning-soft/70 px-4 py-2 text-xs text-th-warning-text sm:px-6">
            <span class="font-medium">Creating linked card from: </span>
            <span>
              "{getNoteSummary(parent().content, 30) || parent().id}"
            </span>
          </div>
        )}
      </Show>

      <Show when={props.hasConflict}>
        <ConflictBanner
          title={getLocalizedText(locale(), {
            en: 'Data has been updated on another device or browser',
            ja: '他の端末やブラウザでデータが更新されています',
          })}
          description={getLocalizedText(locale(), {
            en: 'Load the latest data (discarding your edits) or overwrite it with your edits.',
            ja: '最新のデータを読み込んで編集内容を破棄するか、この編集内容で上書きするかを選択してください。',
          })}
          acceptLabel="Load latest (discard edits)"
          overwriteLabel="Overwrite with these edits"
          disabled={props.isSaving}
          onAcceptRemote={props.onAcceptRemoteConflict}
          onForceOverwrite={props.onForceOverwriteConflict}
          class="border-0 border-b px-4 py-3 sm:px-6"
        />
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
