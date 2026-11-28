import { useModalEscape } from '../../hooks'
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
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-sm rounded-2xl border border-[var(--th-border)] bg-[var(--th-surface)] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-sm font-bold text-[var(--th-text)]">{title}</h3>
        <p className="mt-2 text-xs leading-relaxed text-[var(--th-text-muted)]">
          {description}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="rounded-lg border border-[var(--th-border)] px-3 py-1.5 text-xs font-medium text-[var(--th-text)] hover:bg-black/5 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </ModalOverlay>
  )
}
