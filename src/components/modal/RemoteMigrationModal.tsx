import { Show } from 'solid-js'
import { useModalEscape } from '../../hooks'
import type { PendingRemoteMigration } from '../../hooks/useByosAuth'
import { ActionButton } from '../ui/ActionButton'
import { DialogShell } from '../ui/DialogShell'
import { ModalOverlay } from '../ui/ModalOverlay'

interface RemoteMigrationModalProps {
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
                    外部データストアに既存データがあります
                  </h3>
                  <p class="mt-2 text-xs leading-relaxed text-th-text-muted">
                    接続先の外部データストアにはすでにデータが存在します。通常はリモートのデータを読み込みます。ローカルの内容で上書きすると、リモートの既存データは失われます。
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
                  本当にローカルデータで上書きしますか？
                </h3>
                <p class="mt-2 text-xs leading-relaxed text-th-text-muted">
                  外部データストアに保存されている既存のワークスペースと付箋はすべて置き換わります（2台目端末から接続する場合はキャンセルして「リモートのデータを読み込む」を選んでください）。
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
              ローカルデータを外部データストアへ保存しますか？
            </h3>
            <p class="mt-2 text-xs leading-relaxed text-th-text-muted">
              接続先の外部データストアにはまだデータがありません。現在のローカルに保存されているワークスペース・付箋・画像をそのまま外部データストアへ保存して開始できます。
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
