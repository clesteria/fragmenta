import { useState } from 'react'
import { Download } from 'lucide-react'
import { useModalEscape } from '../../hooks'
import { ActionButton } from '../ui/ActionButton'
import { DialogShell } from '../ui/DialogShell'
import { ModalOverlay } from '../ui/ModalOverlay'

interface PublicConfigConflictModalProps {
  onExportBackupZip: () => Promise<void>
  onSwitchToPublicConfig: () => void
}

/**
 * ビルド時公開設定とブラウザ保存設定の競合検知時に表示する退避・切替ダイアログ。
 */
export function PublicConfigConflictModal({
  onExportBackupZip,
  onSwitchToPublicConfig,
}: PublicConfigConflictModalProps) {
  const [isExporting, setIsExporting] = useState(false)
  const [exportDone, setExportDone] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)

  useModalEscape({ onEscape: () => {} })

  const handleExport = async () => {
    if (isExporting) return
    setIsExporting(true)
    setExportError(null)
    try {
      await onExportBackupZip()
      setExportDone(true)
    } catch (e) {
      setExportError(
        e instanceof Error
          ? e.message
          : 'バックアップ ZIP のエクスポートに失敗しました',
      )
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <ModalOverlay>
      <DialogShell
        ariaLabel="公開設定と保存済み設定の競合"
        size="md"
        surface="surface"
        padding
      >
        <h3 className="text-sm font-bold text-th-text">
          公開サイトの配信設定と保存済み設定が異なります
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-th-text-muted">
          このブラウザには以前利用していた別の接続先またはローカル設定が残っています。既存のローカルデータを手元に退避する場合は
          ZIP をエクスポートしてから、公開サイトの設定へ切り替えて表示してください。
        </p>

        {exportDone && (
          <p className="mt-2 rounded-lg bg-th-surface-subtle px-3 py-2 text-xs text-th-text">
            バックアップ ZIP をエクスポートしました。
          </p>
        )}
        {exportError && (
          <p className="mt-2 rounded-lg bg-th-danger-soft px-3 py-2 text-xs text-th-danger-text">
            {exportError}
          </p>
        )}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <ActionButton
            variant="secondary"
            disabled={isExporting}
            onClick={() => void handleExport()}
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isExporting
                ? 'エクスポート中...'
                : 'バックアップ ZIP をエクスポート'}
            </span>
          </ActionButton>
          <ActionButton
            variant="primary"
            disabled={isExporting}
            onClick={onSwitchToPublicConfig}
          >
            公開設定で表示する
          </ActionButton>
        </div>
      </DialogShell>
    </ModalOverlay>
  )
}
