import { getStorageProviderMeta, type ByosConfig } from '../../byos'
import type { ImportedData } from '../../domain'
import { useModalEscape } from '../../hooks'
import { ModalOverlay } from '../ui/ModalOverlay'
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
        <div
          role="dialog"
          aria-modal="true"
          aria-label="インポートデータの反映先を選択"
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-2xl border border-[var(--th-border)] bg-[var(--th-surface)] p-5 shadow-2xl"
        >
          <h3 className="text-sm font-bold text-[var(--th-text)]">
            インポートデータの反映先を選択
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-[var(--th-text-muted)]">
            {pendingImport.kind === 'repository'
              ? `完全バックアップの内容を、連携中の ${providerMeta.label} へ反映（全ワークスペース置換）するか、連携を解除してローカル保存へ復元するかを選択してください。`
              : `ワークスペース「${pendingImport.workspace.meta.name}」の内容を、連携中の ${providerMeta.label} へ反映するか、連携を解除してローカル保存へ復元するかを選択してください。`}
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={isImporting}
              onClick={onCancelPendingImport}
              className="rounded-lg border border-[var(--th-border)] px-3 py-1.5 text-xs font-medium text-[var(--th-text-muted)] transition-colors hover:bg-[var(--th-surface-hover)] disabled:opacity-50"
            >
              キャンセル
            </button>
            <button
              type="button"
              disabled={isImporting}
              onClick={() => onConfirmImport('local')}
              className="rounded-lg border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-3 py-1.5 text-xs font-medium text-[var(--th-danger-text)] transition-colors hover:opacity-90 disabled:opacity-50"
            >
              連携解除してローカルへ復元
            </button>
            <button
              type="button"
              disabled={isImporting}
              onClick={() => onConfirmImport('remote')}
              className="rounded-lg bg-[var(--th-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--th-on-accent)] transition-colors hover:bg-[var(--th-accent-hover)] disabled:opacity-50"
            >
              {isImporting ? '反映中...' : `${providerMeta.label} へ反映`}
            </button>
          </div>
        </div>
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
        <div
          role="dialog"
          aria-modal="true"
          aria-label="インポートエラー"
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-2xl border border-[var(--th-border)] bg-[var(--th-surface)] p-5 shadow-2xl"
        >
          <h3 className="text-sm font-bold text-[var(--th-text)]">
            データのインポートに失敗しました
          </h3>
          <p className="mt-2 rounded-lg border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-3 py-2 text-xs leading-relaxed text-[var(--th-danger-text)]">
            {importError}
          </p>
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={onClearImportError}
              className="rounded-lg bg-[var(--th-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--th-on-accent)] transition-colors hover:bg-[var(--th-accent-hover)]"
            >
              閉じる
            </button>
          </div>
        </div>
      </ModalOverlay>
    )
  }

  return null
}
