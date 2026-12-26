import { Show } from 'solid-js'
import { Check, RefreshCw, Trash2 } from '@lucide/solid'
import { IconButton } from '../ui/IconButton'
import { ModalHeader } from '../ui/ModalHeader'

interface CardWriteHeaderProps {
  isCreateMode: boolean
  isSaving: boolean
  canSubmit: boolean
  onDelete: () => void
  onSubmit: () => void
  onClose: () => void
}

/**
 * 付箋作成・編集モーダルの上部ヘッダー（機能名・削除・保存・閉じる操作）。
 */
export function CardWriteHeader(props: CardWriteHeaderProps) {
  return (
    <ModalHeader
      title={props.isCreateMode ? 'New' : 'Edit'}
      actions={
        <>
          <Show when={props.isSaving}>
            <span class="inline-flex items-center gap-1 text-xs text-th-text-muted">
              <RefreshCw class="h-3 w-3 animate-spin" aria-hidden="true" />
              Syncing...
            </span>
          </Show>
          <Show when={!props.isCreateMode}>
            <IconButton
              variant="danger"
              disabled={props.isSaving}
              onClick={() => props.onDelete()}
              label="Delete card"
              icon={<Trash2 class="h-4.5 w-4.5" aria-hidden="true" />}
            />
          </Show>
          <IconButton
            variant="primary"
            disabled={!props.canSubmit}
            active={props.canSubmit}
            onClick={() => props.onSubmit()}
            label={props.isCreateMode ? 'Create card' : 'Save changes'}
            icon={<Check class="h-4.5 w-4.5" aria-hidden="true" />}
          />
        </>
      }
      onClose={props.onClose}
      closeDisabled={props.isSaving}
      closeTitle="Discard and close"
    />
  )
}
