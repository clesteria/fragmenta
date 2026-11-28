import { useModalEscape } from '../../hooks'
import type { PendingRemoteMigration } from '../../hooks/useByosAuth'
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
      <div
        role="dialog"
        aria-modal="true"
        aria-label="外部データストアへの移行確認"
        className="w-full max-w-md rounded-2xl border border-[var(--th-border)] bg-[var(--th-surface)] p-5 shadow-2xl"
      >
        {!migration.remoteExists ? (
          <>
            <h3 className="text-sm font-bold text-[var(--th-text)]">
              ローカルデータを外部データストアへ保存しますか？
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--th-text-muted)]">
              接続先の外部データストアにはまだデータがありません。現在のローカルに保存されているワークスペース・付箋・画像をそのまま外部データストアへ保存して開始できます。
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={isMigrating}
                onClick={onUseRemote}
                className="rounded-lg border border-[var(--th-border)] px-3 py-1.5 text-xs font-medium text-[var(--th-text-muted)] transition-colors hover:bg-[var(--th-surface-hover)] disabled:opacity-50"
              >
                空の状態で開始
              </button>
              <button
                type="button"
                disabled={isMigrating}
                onClick={onUploadLocal}
                className="rounded-lg bg-[var(--th-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--th-on-accent)] transition-colors hover:bg-[var(--th-accent-hover)] disabled:opacity-50"
              >
                {isMigrating ? '保存中...' : 'ローカルデータを保存して開始'}
              </button>
            </div>
          </>
        ) : migration.confirmingOverwrite ? (
          <>
            <h3 className="text-sm font-bold text-[var(--th-danger-text)]">
              本当にローカルデータで上書きしますか？
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--th-text-muted)]">
              外部データストアに保存されている既存のワークスペースと付箋はすべて置き換わります（2台目端末から接続する場合はキャンセルして「リモートのデータを読み込む」を選んでください）。
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={isMigrating}
                onClick={() => onConfirmOverwriteChange(false)}
                className="rounded-lg border border-[var(--th-border)] px-3 py-1.5 text-xs font-medium text-[var(--th-text-muted)] transition-colors hover:bg-[var(--th-surface-hover)] disabled:opacity-50"
              >
                戻る
              </button>
              <button
                type="button"
                disabled={isMigrating}
                onClick={onUploadLocal}
                className="rounded-lg bg-[var(--th-danger)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-50"
              >
                {isMigrating ? '上書き中...' : '上書きを実行'}
              </button>
            </div>
          </>
        ) : (
          <>
            <h3 className="text-sm font-bold text-[var(--th-text)]">
              外部データストアに既存データがあります
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--th-text-muted)]">
              接続先の外部データストアにはすでにデータが存在します。通常はリモートのデータを読み込みます。ローカルの内容で上書きすると、リモートの既存データは失われます。
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={isMigrating}
                onClick={() => onConfirmOverwriteChange(true)}
                className="rounded-lg border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-3 py-1.5 text-xs font-medium text-[var(--th-danger-text)] transition-colors hover:opacity-90 disabled:opacity-50"
              >
                ローカルデータで上書きする
              </button>
              <button
                type="button"
                disabled={isMigrating}
                onClick={onUseRemote}
                className="rounded-lg bg-[var(--th-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--th-on-accent)] transition-colors hover:bg-[var(--th-accent-hover)] disabled:opacity-50"
              >
                リモートのデータを読み込む（推奨）
              </button>
            </div>
          </>
        )}
      </div>
    </ModalOverlay>
  )
}
