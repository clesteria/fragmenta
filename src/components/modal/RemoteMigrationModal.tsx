import { Show } from 'solid-js'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { useModalEscape } from '../../hooks'
import type { PendingRemoteMigration } from '../../hooks/useByosAuth'
import { ActionButton } from '../ui/ActionButton'
import { DialogShell } from '../ui/DialogShell'
import { ModalOverlay } from '../ui/ModalOverlay'

interface RemoteMigrationModalProps {
  locale?: Locale
  migration: PendingRemoteMigration
  isMigrating: boolean
  onConfirmOverwriteChange: (confirmingOverwrite: boolean) => void
  onUploadLocal: () => void
  onUseRemote: () => void
}

/**
 * 外部データストア連携開始時のローカルデータ移行確認ダイアログ。
 */
export function RemoteMigrationModal(props: RemoteMigrationModalProps) {
  useModalEscape({ onEscape: () => {} })
  const locale = () => props.locale ?? DEFAULT_LOCALE

  return (
    <ModalOverlay>
      <DialogShell
        ariaLabel="Confirm remote storage migration"
        size="md"
        surface="surface"
        padding
      >
        <Show
          when={!props.migration.remoteExists}
          fallback={
            <Show
              when={props.migration.confirmingOverwrite}
              fallback={
                <>
                  <h3 class="text-sm font-bold text-th-text">
                    {getLocalizedText(locale(), {
                      en: 'Existing data found in remote storage',
                      ja: '外部データストアに既存データがあります',
                    })}
                  </h3>
                  <p class="mt-2 text-xs leading-relaxed text-th-text-muted">
                    {getLocalizedText(locale(), {
                      en: 'The target remote storage already contains data. Normally you should load the remote data. Overwriting with local data will permanently erase the existing remote data.',
                      ja: '接続先の外部データストアにはすでにデータが存在します。通常はリモートのデータを読み込みます。ローカルの内容で上書きすると、リモートの既存データは失われます。',
                    })}
                  </p>
                  <div class="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
                    <ActionButton
                      variant="danger-soft"
                      disabled={props.isMigrating}
                      onClick={() => props.onConfirmOverwriteChange(true)}
                    >
                      Overwrite with local
                    </ActionButton>
                    <ActionButton
                      variant="primary"
                      disabled={props.isMigrating}
                      onClick={() => props.onUseRemote()}
                    >
                      Load remote data (recommended)
                    </ActionButton>
                  </div>
                </>
              }
            >
              <>
                <h3 class="text-sm font-bold text-th-danger-text">
                  {getLocalizedText(locale(), {
                    en: 'Overwrite remote data with local data?',
                    ja: '本当にローカルデータで上書きしますか？',
                  })}
                </h3>
                <p class="mt-2 text-xs leading-relaxed text-th-text-muted">
                  {getLocalizedText(locale(), {
                    en: 'All existing Workspaces and Cards stored in the remote storage will be replaced. If you are connecting from a second device, go back and choose "Load remote data (recommended)".',
                    ja: '外部データストアに保存されている既存の Workspace と Card はすべて置き換わります（2台目端末から接続する場合は Back で戻り「Load remote data (recommended)」を選んでください）。',
                  })}
                </p>
                <div class="mt-4 flex justify-end gap-2">
                  <ActionButton
                    variant="secondary"
                    disabled={props.isMigrating}
                    onClick={() => props.onConfirmOverwriteChange(false)}
                    class="text-th-text-muted"
                  >
                    Back
                  </ActionButton>
                  <ActionButton
                    variant="danger"
                    disabled={props.isMigrating}
                    onClick={() => props.onUploadLocal()}
                  >
                    {props.isMigrating ? 'Overwriting...' : 'Overwrite'}
                  </ActionButton>
                </div>
              </>
            </Show>
          }
        >
          <>
            <h3 class="text-sm font-bold text-th-text">
              {getLocalizedText(locale(), {
                en: 'Save local data to remote storage?',
                ja: 'ローカルデータを外部データストアへ保存しますか？',
              })}
            </h3>
            <p class="mt-2 text-xs leading-relaxed text-th-text-muted">
              {getLocalizedText(locale(), {
                en: 'The target remote storage is currently empty. You can start by uploading your local Workspaces, Cards, and images as-is.',
                ja: '接続先の外部データストアにはまだデータがありません。現在のローカルに保存されている Workspace・Card・画像をそのまま外部データストアへ保存して開始できます。',
              })}
            </p>
            <div class="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <ActionButton
                variant="secondary"
                disabled={props.isMigrating}
                onClick={() => props.onUseRemote()}
                class="text-th-text-muted"
              >
                Start empty
              </ActionButton>
              <ActionButton
                variant="primary"
                disabled={props.isMigrating}
                onClick={() => props.onUploadLocal()}
              >
                {props.isMigrating
                  ? 'Saving...'
                  : 'Save local data and start'}
              </ActionButton>
            </div>
          </>
        </Show>
      </DialogShell>
    </ModalOverlay>
  )
}
