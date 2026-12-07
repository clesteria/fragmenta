import { useModalEscape } from '../../hooks'
import { ActionButton } from '../ui/ActionButton'
import { DialogShell } from '../ui/DialogShell'
import { ModalOverlay } from '../ui/ModalOverlay'

interface ConfirmDialogProps {
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  isSubmitting?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/**
 * 削除などの破壊的操作前に確認を求める汎用モーダルダイアログ。
 */
export function ConfirmDialog(props: ConfirmDialogProps) {
  useModalEscape({
    onEscape: () => {
      if (!props.isSubmitting) {
        props.onCancel()
      }
    },
  })

  return (
    <ModalOverlay
      onClose={() => (!props.isSubmitting ? props.onCancel() : undefined)}
    >
      <DialogShell ariaLabel={props.title} size="sm" surface="surface" padding>
        <h3 class="text-sm font-bold text-th-text">{props.title}</h3>
        <p class="mt-2 text-xs leading-relaxed text-th-text-muted">
          {props.description}
        </p>
        <div class="mt-4 flex justify-end gap-2">
          <ActionButton
            variant="secondary"
            disabled={props.isSubmitting ?? false}
            onClick={() => props.onCancel()}
          >
            {props.cancelLabel ?? 'キャンセル'}
          </ActionButton>
          <ActionButton
            variant="danger"
            disabled={props.isSubmitting ?? false}
            onClick={() => props.onConfirm()}
          >
            {props.confirmLabel ?? '削除する'}
          </ActionButton>
        </div>
      </DialogShell>
    </ModalOverlay>
  )
}
