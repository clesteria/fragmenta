import { createSignal } from 'solid-js'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { useModalEscape } from '../../hooks'
import { ActionButton } from '../ui/ActionButton'
import { DialogShell } from '../ui/DialogShell'
import { ModalOverlay } from '../ui/ModalOverlay'
import { StatusBanner } from '../ui/StatusBanner'

export interface WorkspaceSwitchConfirmModalProps {
  locale?: Locale
  targetWorkspaceName?: string
  canSync: boolean
  onDiscardAndSwitch: () => Promise<void>
  onSyncAndSwitch: () => Promise<void>
  onCancel: () => void
}

/**
 * 未同期変更がある状態でワークスペースを切り替える際に表示する確認ダイアログ。
 */
export function WorkspaceSwitchConfirmModal(
  props: WorkspaceSwitchConfirmModalProps,
) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const [isProcessing, setIsProcessing] = createSignal(false)
  const [errorMessage, setErrorMessage] = createSignal<string | null>(null)

  useModalEscape({
    onEscape: () => {
      if (!isProcessing()) props.onCancel()
    },
  })

  const handleDiscard = async () => {
    if (isProcessing()) return
    setIsProcessing(true)
    setErrorMessage(null)
    try {
      await props.onDiscardAndSwitch()
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : getLocalizedText(locale(), {
              en: 'Failed to discard unsynced changes',
              ja: '未同期変更の破棄に失敗しました',
            }),
      )
    } finally {
      setIsProcessing(false)
    }
  }

  const handleSync = async () => {
    if (isProcessing() || !props.canSync) return
    setIsProcessing(true)
    setErrorMessage(null)
    try {
      await props.onSyncAndSwitch()
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : getLocalizedText(locale(), {
              en: 'Failed to sync changes before switching',
              ja: '切替前の同期に失敗しました',
            }),
      )
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <ModalOverlay
      onClose={() => {
        if (!isProcessing()) props.onCancel()
      }}
    >
      <DialogShell
        ariaLabel="Unsaved changes before switching workspace"
        size="md"
        surface="surface"
        padding
      >
        <h3 class="text-sm font-bold text-th-text">
          {getLocalizedText(locale(), {
            en: 'Unsynced changes in current Workspace',
            ja: '現在の Workspace に未同期の変更があります',
          })}
        </h3>
        <p class="mt-2 text-xs leading-relaxed text-th-text-muted">
          {props.targetWorkspaceName
            ? getLocalizedText(locale(), {
                en: `You have unsynced changes before switching to "${props.targetWorkspaceName}". Choose whether to sync them now or discard them.`,
                ja: `「${props.targetWorkspaceName}」へ切り替える前に、未同期の変更を同期するか破棄するかを選択してください。`,
              })
            : getLocalizedText(locale(), {
                en: 'You have unsynced changes in the current Workspace. Choose whether to sync them now or discard them before opening the Workspace menu.',
                ja: '現在の Workspace に未同期の変更があります。Workspace メニューを開く前に、変更を同期するか破棄するかを選択してください。',
              })}
        </p>

        {errorMessage() && (
          <StatusBanner variant="danger" class="mt-3 text-2xs">
            {errorMessage()}
          </StatusBanner>
        )}

        <div class="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <ActionButton
            variant="secondary"
            disabled={isProcessing()}
            onClick={() => props.onCancel()}
          >
            Cancel
          </ActionButton>
          <ActionButton
            variant="danger"
            disabled={isProcessing()}
            onClick={() => void handleDiscard()}
          >
            Discard & switch
          </ActionButton>
          <ActionButton
            variant="primary"
            disabled={isProcessing() || !props.canSync}
            onClick={() => void handleSync()}
          >
            {isProcessing() ? 'Syncing...' : 'Sync & switch'}
          </ActionButton>
        </div>
      </DialogShell>
    </ModalOverlay>
  )
}
