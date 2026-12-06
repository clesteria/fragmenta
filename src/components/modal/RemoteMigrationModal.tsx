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
export function RemoteMigrationModal({
  migration,
  isMigrating,
  onConfirmOverwriteChange,
  onUploadLocal,
  onUseRemote,
}: RemoteMigrationModalProps) {
  useModalEscape({ onEscape: () => {} })

  return (
    <ModalOverlay>
      <DialogShell
        ariaLabel="外部データストアへの移行確認"
        size="md"
        surface="surface"
        padding
      >
        {!migration.remoteExists ? (
          <>
            <h3 className="text-sm font-bold text-th-text">
              ローカルデータを外部データストアへ保存しますか？
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-th-text-muted">
              接続先の外部データストアにはまだデータがありません。現在のローカルに保存されているワークスペース・付箋・画像をそのまま外部データストアへ保存して開始できます。
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <ActionButton
                variant="secondary"
                disabled={isMigrating}
                onClick={onUseRemote}
                className="text-th-text-muted"
              >
                空の状態で開始
              </ActionButton>
              <ActionButton
                variant="primary"
                disabled={isMigrating}
                onClick={onUploadLocal}
              >
                {isMigrating ? '保存中...' : 'ローカルデータを保存して開始'}
              </ActionButton>
            </div>
          </>
        ) : migration.confirmingOverwrite ? (
          <>
            <h3 className="text-sm font-bold text-th-danger-text">
              本当にローカルデータで上書きしますか？
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-th-text-muted">
              外部データストアに保存されている既存のワークスペースと付箋はすべて置き換わります（2台目端末から接続する場合はキャンセルして「リモートのデータを読み込む」を選んでください）。
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <ActionButton
                variant="secondary"
                disabled={isMigrating}
                onClick={() => onConfirmOverwriteChange(false)}
                className="text-th-text-muted"
              >
                戻る
              </ActionButton>
              <ActionButton
                variant="danger"
                disabled={isMigrating}
                onClick={onUploadLocal}
              >
                {isMigrating ? '上書き中...' : '上書きを実行'}
              </ActionButton>
            </div>
          </>
        ) : (
          <>
            <h3 className="text-sm font-bold text-th-text">
              外部データストアに既存データがあります
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-th-text-muted">
              接続先の外部データストアにはすでにデータが存在します。通常はリモートのデータを読み込みます。ローカルの内容で上書きすると、リモートの既存データは失われます。
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <ActionButton
                variant="danger-soft"
                disabled={isMigrating}
                onClick={() => onConfirmOverwriteChange(true)}
              >
                ローカルデータで上書きする
              </ActionButton>
              <ActionButton
                variant="primary"
                disabled={isMigrating}
                onClick={onUseRemote}
              >
                リモートのデータを読み込む（推奨）
              </ActionButton>
            </div>
          </>
        )}
      </DialogShell>
    </ModalOverlay>
  )
}
