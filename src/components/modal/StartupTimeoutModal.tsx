import { Show } from 'solid-js'
import { AlertTriangle } from 'lucide-solid'
import { ActionButton } from '../ui/ActionButton'
import { DialogShell } from '../ui/DialogShell'
import { ModalOverlay } from '../ui/ModalOverlay'

interface StartupTimeoutModalProps {
  isRemoteMode: boolean
  onOpenSettings: () => void
  onRetry: () => void
  onContinueLocal: () => void
}

/**
 * 起動時のデータ取得がタイムアウトした際に表示する復旧導線ダイアログ。
 */
export function StartupTimeoutModal(props: StartupTimeoutModalProps) {
  return (
    <ModalOverlay zIndexClassName="z-50">
      <DialogShell ariaLabel="Loading timeout" size="sm" padding>
        <div class="flex items-start gap-2.5">
          <AlertTriangle
            class="mt-0.5 h-5 w-5 shrink-0 text-th-warning"
            aria-hidden="true"
          />
          <div class="min-w-0">
            <h2 class="text-sm font-bold text-th-text">
              Loading is taking longer than expected
            </h2>
            <p class="mt-1.5 text-xs leading-relaxed text-th-text-muted">
              Data loading has not completed. Please retry or check your storage settings.
            </p>
          </div>
        </div>

        <div class="mt-4 flex flex-wrap justify-end gap-2">
          <ActionButton variant="secondary" onClick={props.onOpenSettings}>
            Storage settings
          </ActionButton>
          <Show when={props.isRemoteMode}>
            <ActionButton variant="secondary" onClick={props.onContinueLocal}>
              Continue locally
            </ActionButton>
          </Show>
          <ActionButton variant="primary" onClick={props.onRetry}>
            Retry
          </ActionButton>
        </div>
      </DialogShell>
    </ModalOverlay>
  )
}
