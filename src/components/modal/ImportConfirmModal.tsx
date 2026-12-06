import { getStorageProviderMeta, type ByosConfig } from '../../byos'
import type { ImportedData } from '../../domain'
import { useModalEscape } from '../../hooks'
import { ActionButton } from '../ui/ActionButton'
import { DialogShell } from '../ui/DialogShell'
import { ModalOverlay } from '../ui/ModalOverlay'
import { StatusBanner } from '../ui/StatusBanner'
import { ConfirmDialog } from './ConfirmDialog'

interface ImportConfirmModalProps {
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
export function ImportConfirmModal({
  pendingImport,
  importError,
  config,
  isAuthenticated,
  isImporting,
  onConfirmImport,
  onCancelPendingImport,
  onClearImportError,
}: ImportConfirmModalProps) {
  const providerMeta = getStorageProviderMeta(config.provider)
  const isThreeChoiceOpen = Boolean(
    pendingImport && config.mode === 'remote' && isAuthenticated,
  )

  useModalEscape({
    enabled: isThreeChoiceOpen,
    onEscape: () => {
      if (!isImporting) onCancelPendingImport()
    },
  })

  useModalEscape({
    enabled: !pendingImport && importError !== null,
    onEscape: onClearImportError,
  })

  if (isThreeChoiceOpen && pendingImport) {
    return (
      <ModalOverlay
        zIndexClassName="z-[60]"
        onClose={() => {
          if (!isImporting) onCancelPendingImport()
        }}
      >
        <DialogShell
          ariaLabel="インポートデータの反映先を選択"
          size="md"
          surface="surface"
          padding
        >
          <h3 className="text-sm font-bold text-th-text">
            インポートデータの反映先を選択
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-th-text-muted">
            {pendingImport.kind === 'repository'
              ? `完全バックアップの内容を、連携中の ${providerMeta.label} へ反映（全ワークスペース置換）するか、連携を解除してローカル保存へ復元するかを選択してください。`
              : `ワークスペース「${pendingImport.workspace.meta.name}」の内容を、連携中の ${providerMeta.label} へ反映するか、連携を解除してローカル保存へ復元するかを選択してください。`}
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <ActionButton
              variant="secondary"
              disabled={isImporting}
              onClick={onCancelPendingImport}
              className="text-th-text-muted"
            >
              キャンセル
            </ActionButton>
            <ActionButton
              variant="danger-soft"
              disabled={isImporting}
              onClick={() => onConfirmImport('local')}
            >
              連携解除してローカルへ復元
            </ActionButton>
            <ActionButton
              variant="primary"
              disabled={isImporting}
              onClick={() => onConfirmImport('remote')}
            >
              {isImporting ? '反映中...' : `${providerMeta.label} へ反映`}
            </ActionButton>
          </div>
        </DialogShell>
      </ModalOverlay>
    )
  }

  if (pendingImport) {
    return (
      <ConfirmDialog
        title={
          config.mode === 'remote'
            ? `${providerMeta.label} 連携を解除してインポートしますか？`
            : 'データをインポートしますか？'
        }
        description={
          config.mode === 'remote'
            ? `インポートを実行すると ${providerMeta.label} 連携を解除してローカル保存モードへ切り替え、ブラウザ内のローカルデータをこのファイルの内容で上書きします。${providerMeta.label} 上のデータは変更されません。`
            : pendingImport.kind === 'repository'
              ? '現在のローカルワークスペースと付箋データをすべてこのバックアップの内容で上書きします。この操作は取り消せません。'
              : `ワークスペース「${pendingImport.workspace.meta.name}」の内容をローカル保存領域へ取り込みます（同 ID のワークスペースがある場合は上書きされます）。`
        }
        confirmLabel={
          config.mode === 'remote'
            ? '連携解除してインポート'
            : 'インポートを実行'
        }
        isSubmitting={isImporting}
        onConfirm={() => onConfirmImport('local')}
        onCancel={onCancelPendingImport}
      />
    )
  }

  if (importError) {
    return (
      <ModalOverlay zIndexClassName="z-[60]" onClose={onClearImportError}>
        <DialogShell
          ariaLabel="インポートエラー"
          size="md"
          surface="surface"
          padding
        >
          <h3 className="text-sm font-bold text-th-text">
            データのインポートに失敗しました
          </h3>
          <StatusBanner variant="danger" className="mt-2 leading-relaxed">
            {importError}
          </StatusBanner>
          <div className="mt-4 flex justify-end">
            <ActionButton
              variant="primary"
              onClick={onClearImportError}
              className="px-3.5"
            >
              閉じる
            </ActionButton>
          </div>
        </DialogShell>
      </ModalOverlay>
    )
  }

  return null
}
