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
export function ConfirmDialog({
  title,
  description,
  confirmLabel = '削除する',
  cancelLabel = 'キャンセル',
  isSubmitting = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useModalEscape({
    onEscape: () => {
      if (!isSubmitting) {
        onCancel()
      }
    },
  })

  return (
    <ModalOverlay onClose={() => (!isSubmitting ? onCancel() : undefined)}>
      <DialogShell ariaLabel={title} size="sm" surface="surface" padding>
        <h3 className="text-sm font-bold text-th-text">{title}</h3>
        <p className="mt-2 text-xs leading-relaxed text-th-text-muted">
          {description}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <ActionButton
            variant="secondary"
            disabled={isSubmitting}
            onClick={onCancel}
          >
            {cancelLabel}
          </ActionButton>
          <ActionButton
            variant="danger"
            disabled={isSubmitting}
            onClick={onConfirm}
          >
            {confirmLabel}
          </ActionButton>
        </div>
      </DialogShell>
    </ModalOverlay>
  )
}
