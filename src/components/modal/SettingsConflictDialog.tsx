import { getLocalizedText, type Locale } from '../../domain'
import { useModalEscape } from '../../hooks'
import type {
  SettingsConflictChoice,
  SettingsWorkspaceConflict,
} from '../../storage/settingsMerge'
import { ActionButton } from '../ui/ActionButton'
import { DialogShell } from '../ui/DialogShell'
import { ModalOverlay } from '../ui/ModalOverlay'

interface SettingsConflictDialogProps {
  locale: Locale
  conflict: SettingsWorkspaceConflict
  onChoose: (choice: SettingsConflictChoice) => void
}

/**
 * settings.json の外部変更競合をワークスペース単位で確認するダイアログ。
 */
export function SettingsConflictDialog(props: SettingsConflictDialogProps) {
  useModalEscape({
    onEscape: () => props.onChoose('cancel'),
  })

  return (
    <ModalOverlay onClose={() => props.onChoose('cancel')}>
      <DialogShell
        ariaLabel="Settings conflict"
        size="sm"
        surface="surface"
        padding
      >
        <h3 class="text-sm font-bold text-th-text">
          {getLocalizedText(props.locale, {
            en: 'External change detected in settings.json',
            ja: 'settings.json の外部変更を検知しました',
          })}
        </h3>
        <p class="mt-2 text-xs leading-relaxed text-th-text-muted">
          {getLocalizedText(props.locale, {
            en: `Workspace "${props.conflict.workspaceName}" (${props.conflict.workspaceId}) was modified outside the app (${props.conflict.changedFields.join(', ')}). Choose which version to keep.`,
            ja: `Workspace「${props.conflict.workspaceName}」(${props.conflict.workspaceId}) が外部で変更されています（${props.conflict.changedFields.join(', ')}）。どちらを優先するか選択してください。`,
          })}
        </p>
        <div class="mt-4 flex flex-wrap justify-end gap-2">
          <ActionButton
            variant="secondary"
            onClick={() => props.onChoose('cancel')}
          >
            Cancel
          </ActionButton>
          <ActionButton
            variant="secondary"
            onClick={() => props.onChoose('use-file')}
          >
            Use file
          </ActionButton>
          <ActionButton
            variant="primary"
            onClick={() => props.onChoose('keep-app')}
          >
            Keep app
          </ActionButton>
        </div>
      </DialogShell>
    </ModalOverlay>
  )
}
