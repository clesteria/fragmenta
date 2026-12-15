import { onCleanup, onMount } from 'solid-js'
import { useModalEscape } from '../../hooks'
import { ActionButton } from '../ui/ActionButton'
import { DialogShell } from '../ui/DialogShell'
import { ModalOverlay } from '../ui/ModalOverlay'
import { resolveConfirmDialogTabTarget } from './confirmDialogFocusUtils'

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
  let cancelButtonEl: HTMLButtonElement | undefined
  let confirmButtonEl: HTMLButtonElement | undefined

  useModalEscape({
    onEscape: () => {
      if (!props.isSubmitting) {
        props.onCancel()
      }
    },
  })

  onMount(() => {
    const previousFocusedEl =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    cancelButtonEl?.focus()

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return
      const target = resolveConfirmDialogTabTarget(
        [cancelButtonEl, confirmButtonEl],
        document.activeElement,
        e.shiftKey,
      )
      e.preventDefault()
      target?.focus()
    }

    window.addEventListener('keydown', handleKeyDown, true)
    onCleanup(() => {
      window.removeEventListener('keydown', handleKeyDown, true)
      if (previousFocusedEl?.isConnected) {
        previousFocusedEl.focus()
      }
    })
  })

  return (
    <ModalOverlay
      onClose={() => (!props.isSubmitting ? props.onCancel() : undefined)}
    >
      <DialogShell ariaLabel="Confirm" size="sm" surface="surface" padding>
        <h3 class="text-sm font-bold text-th-text">{props.title}</h3>
        <p class="mt-2 text-xs leading-relaxed text-th-text-muted">
          {props.description}
        </p>
        <div class="mt-4 flex justify-end gap-2">
          <ActionButton
            ref={(el) => {
              cancelButtonEl = el
            }}
            variant="secondary"
            disabled={props.isSubmitting ?? false}
            onClick={() => props.onCancel()}
          >
            {props.cancelLabel ?? 'Cancel'}
          </ActionButton>
          <ActionButton
            ref={(el) => {
              confirmButtonEl = el
            }}
            variant="danger"
            disabled={props.isSubmitting ?? false}
            onClick={() => props.onConfirm()}
          >
            {props.confirmLabel ?? 'Delete'}
          </ActionButton>
        </div>
      </DialogShell>
    </ModalOverlay>
  )
}
