import { Show } from 'solid-js'
import { getStorageProviderMeta, type ByosConfig } from '../../byos'
import type { ImportedData } from '../../domain'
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
import { ConfirmDialog } from './ConfirmDialog'

interface ImportConfirmModalProps {
  locale?: Locale
  pendingImport: ImportedData | null
  importError: string | null
  config: ByosConfig
  isAuthenticated: boolean
  isImporting: boolean
  onConfirmImport: (target: 'local' | 'remote') => void
  onCancelPendingImport: () => void
  onClearImportError: () => void
}

/**
 * インポート時の反映先確認（ローカル／リモート）およびエラー表示を行う独立ダイアログ。
 */
export function ImportConfirmModal(props: ImportConfirmModalProps) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const providerMeta = () => getStorageProviderMeta(props.config.provider)
  const isThreeChoiceOpen = () =>
    Boolean(
      props.pendingImport &&
      props.config.mode === 'remote' &&
      props.isAuthenticated,
    )

  useModalEscape({
    enabled: isThreeChoiceOpen,
    onEscape: () => {
      if (!props.isImporting) props.onCancelPendingImport()
    },
  })

  useModalEscape({
    enabled: () => !props.pendingImport && props.importError !== null,
    onEscape: () => props.onClearImportError(),
  })

  return (
    <Show
      when={isThreeChoiceOpen() && props.pendingImport}
      fallback={
        <Show
          when={props.pendingImport}
          fallback={
            <Show when={props.importError}>
              {(err) => (
                <ModalOverlay
                  zIndexClassName="z-[60]"
                  onClose={() => props.onClearImportError()}
                >
                  <DialogShell
                    ariaLabel="Import error"
                    size="md"
                    surface="surface"
                    padding
                  >
                    <h3 class="text-sm font-bold text-th-text">
                      Failed to import data
                    </h3>
                    <StatusBanner variant="danger" class="mt-2 leading-relaxed">
                      {err()}
                    </StatusBanner>
                    <div class="mt-4 flex justify-end">
                      <ActionButton
                        variant="primary"
                        onClick={() => props.onClearImportError()}
                        class="px-3.5"
                      >
                        Close
                      </ActionButton>
                    </div>
                  </DialogShell>
                </ModalOverlay>
              )}
            </Show>
          }
        >
          {(imp) => (
            <ConfirmDialog
              title={
                props.config.mode === 'remote'
                  ? getLocalizedText(locale(), {
                      en: `Unlink ${providerMeta().label} and import data?`,
                      ja: `${providerMeta().label} 連携を解除してインポートしますか？`,
                    })
                  : getLocalizedText(locale(), {
                      en: 'Import data?',
                      ja: 'データをインポートしますか？',
                    })
              }
              description={
                props.config.mode === 'remote'
                  ? getLocalizedText(locale(), {
                      en: `Importing will unlink ${providerMeta().label}, switch to local storage mode, and overwrite your local browser data with this file. Data on ${providerMeta().label} will not be modified.`,
                      ja: `インポートを実行すると ${providerMeta().label} 連携を解除してローカル保存モードへ切り替え、ブラウザ内のローカルデータをこのファイルの内容で上書きします。${providerMeta().label} 上のデータは変更されません。`,
                    })
                  : imp().kind === 'repository'
                    ? getLocalizedText(locale(), {
                        en: 'This will overwrite all current local Workspaces and Cards with this backup. This action cannot be undone.',
                        ja: '現在のローカル Workspace と Card データをすべてこのバックアップの内容で上書きします。この操作は取り消せません。',
                      })
                    : getLocalizedText(locale(), {
                        en: `Workspace "${
                          (
                            imp() as Extract<
                              ImportedData,
                              { kind: 'workspace' }
                            >
                          ).workspace.meta.name
                        }" will be imported into local storage (any existing Workspace with the same ID will be overwritten).`,
                        ja: `Workspace「${
                          (
                            imp() as Extract<
                              ImportedData,
                              { kind: 'workspace' }
                            >
                          ).workspace.meta.name
                        }」の内容をローカル保存領域へ取り込みます（同 ID の Workspace がある場合は上書きされます）。`,
                      })
              }
              confirmLabel={
                props.config.mode === 'remote' ? 'Unlink and import' : 'Import'
              }
              isSubmitting={props.isImporting}
              onConfirm={() => props.onConfirmImport('local')}
              onCancel={() => props.onCancelPendingImport()}
            />
          )}
        </Show>
      }
    >
      {(imp) => (
        <ModalOverlay
          zIndexClassName="z-[60]"
          onClose={() => {
            if (!props.isImporting) props.onCancelPendingImport()
          }}
        >
          <DialogShell
            ariaLabel="Select import destination"
            size="md"
            surface="surface"
            padding
          >
            <h3 class="text-sm font-bold text-th-text">
              {getLocalizedText(locale(), {
                en: 'Select import destination',
                ja: 'インポートデータの反映先を選択',
              })}
            </h3>
            <p class="mt-2 text-xs leading-relaxed text-th-text-muted">
              {imp().kind === 'repository'
                ? getLocalizedText(locale(), {
                    en: `Choose whether to apply this full backup to the connected ${providerMeta().label} (replacing all Workspaces), or unlink and restore to local storage.`,
                    ja: `完全バックアップの内容を、連携中の ${providerMeta().label} へ反映（全 Workspace 置換）するか、連携を解除してローカル保存へ復元するかを選択してください。`,
                  })
                : getLocalizedText(locale(), {
                    en: `Choose whether to apply Workspace "${
                      (imp() as Extract<ImportedData, { kind: 'workspace' }>)
                        .workspace.meta.name
                    }" to the connected ${providerMeta().label}, or unlink and restore to local storage.`,
                    ja: `Workspace「${
                      (imp() as Extract<ImportedData, { kind: 'workspace' }>)
                        .workspace.meta.name
                    }」の内容を、連携中の ${providerMeta().label} へ反映するか、連携を解除してローカル保存へ復元するかを選択してください。`,
                  })}
            </p>
            <div class="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <ActionButton
                variant="secondary"
                disabled={props.isImporting}
                onClick={() => props.onCancelPendingImport()}
                class="text-th-text-muted"
              >
                Cancel
              </ActionButton>
              <ActionButton
                variant="danger-soft"
                disabled={props.isImporting}
                onClick={() => props.onConfirmImport('local')}
              >
                Unlink and restore locally
              </ActionButton>
              <ActionButton
                variant="primary"
                disabled={props.isImporting}
                onClick={() => props.onConfirmImport('remote')}
              >
                {props.isImporting
                  ? 'Syncing...'
                  : `Sync to ${providerMeta().label}`}
              </ActionButton>
            </div>
          </DialogShell>
        </ModalOverlay>
      )}
    </Show>
  )
}
