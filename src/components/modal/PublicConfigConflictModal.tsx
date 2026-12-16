import { createSignal, Show } from 'solid-js'
import { Download } from 'lucide-solid'
import { resolveLocalizedErrorMessage } from '../../domain'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { useModalEscape } from '../../hooks'
import { ActionButton } from '../ui/ActionButton'
import { DialogShell } from '../ui/DialogShell'
import { ModalOverlay } from '../ui/ModalOverlay'

interface PublicConfigConflictModalProps {
  locale?: Locale
  onExportAllWorkspaces: () => Promise<void>
  onSwitchToPublicConfig: () => void
}

/**
 * ビルド時公開設定とブラウザ保存設定の競合検知時に表示する退避・切替ダイアログ。
 */
export function PublicConfigConflictModal(
  props: PublicConfigConflictModalProps,
) {
  const [isExporting, setIsExporting] = createSignal(false)
  const [exportDone, setExportDone] = createSignal(false)
  const [exportError, setExportError] = createSignal<string | null>(null)
  const locale = () => props.locale ?? DEFAULT_LOCALE

  useModalEscape({ onEscape: () => {} })

  const handleExport = async () => {
    if (isExporting()) return
    setIsExporting(true)
    setExportError(null)
    try {
      await props.onExportAllWorkspaces()
      setExportDone(true)
    } catch (e) {
      setExportError(
        resolveLocalizedErrorMessage(e, locale(), {
          en: 'Failed to export backup (.json.gz)',
          ja: 'バックアップ（.json.gz）のエクスポートに失敗しました',
        }),
      )
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <ModalOverlay>
      <DialogShell
        ariaLabel="Public config conflict"
        size="md"
        surface="surface"
        padding
      >
        <h3 class="text-sm font-bold text-th-text">
          {getLocalizedText(locale(), {
            en: 'Public site config differs from saved settings',
            ja: '公開サイトの配信設定と保存済み設定が異なります',
          })}
        </h3>
        <p class="mt-2 text-xs leading-relaxed text-th-text-muted">
          {getLocalizedText(locale(), {
            en: 'This browser still has another remote target or local settings saved from an earlier session. Export all Workspace backups (.json.gz) first if you want to keep your existing local data before switching to the public site settings.',
            ja: 'このブラウザには以前利用していた別の接続先またはローカル設定が残っています。既存のローカルデータを手元に退避する場合は全 Workspace の .json.gz をエクスポートしてから、公開サイトの設定へ切り替えて表示してください。',
          })}
        </p>

        <Show when={exportDone()}>
          <p class="mt-2 rounded-lg bg-th-surface-subtle px-3 py-2 text-xs text-th-text">
            Backup files (.json.gz) exported.
          </p>
        </Show>
        <Show when={exportError()}>
          <p class="mt-2 rounded-lg bg-th-danger-soft px-3 py-2 text-xs text-th-danger-text">
            {exportError()}
          </p>
        </Show>

        <div class="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <ActionButton
            variant="secondary"
            disabled={isExporting()}
            onClick={() => void handleExport()}
          >
            <Download class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isExporting() ? 'Exporting...' : 'Export all (.json.gz)'}
            </span>
          </ActionButton>
          <ActionButton
            variant="primary"
            disabled={isExporting()}
            onClick={() => props.onSwitchToPublicConfig()}
          >
            Use public config
          </ActionButton>
        </div>
      </DialogShell>
    </ModalOverlay>
  )
}
