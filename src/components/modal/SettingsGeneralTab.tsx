import { useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'

interface SettingsGeneralTabProps {
  totalNotesCount: number
  isImporting: boolean
  importError: string | null
  onExportRepositoryZip: () => Promise<void>
  onExportWorkspaceJson: () => Promise<void>
  onSelectImportFile: (file: File) => Promise<void>
}

/**
 * 設定モーダルのデータタブ（エクスポート・インポート）。
 */
export function SettingsGeneralTab({
  totalNotesCount,
  isImporting,
  importError,
  onExportRepositoryZip,
  onExportWorkspaceJson,
  onSelectImportFile,
}: SettingsGeneralTabProps) {
  const [isExporting, setIsExporting] = useState(false)
  const importInputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="space-y-5">
      {/* データエクスポート */}
      <div>
        <div className="mb-2 font-semibold text-[var(--th-text)]">
          データエクスポート
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isExporting}
            onClick={() => {
              setIsExporting(true)
              void onExportRepositoryZip().finally(() => setIsExporting(false))
            }}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--th-border)] bg-[var(--th-bg)] px-3 py-2 font-medium text-[var(--th-text)] transition-colors hover:bg-black/4 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>完全バックアップ ZIP</span>
          </button>
          <button
            type="button"
            disabled={totalNotesCount === 0 || isExporting}
            onClick={() => {
              setIsExporting(true)
              void onExportWorkspaceJson().finally(() => setIsExporting(false))
            }}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--th-border)] bg-[var(--th-bg)] px-3 py-2 font-medium text-[var(--th-text)] transition-colors hover:bg-black/4 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>ワークスペース JSON</span>
          </button>
        </div>
      </div>

      {/* データインポート */}
      <div>
        <div className="mb-2 font-semibold text-[var(--th-text)]">
          データインポート
        </div>
        <input
          ref={importInputRef}
          type="file"
          accept=".json,.zip,application/json,application/zip"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) {
              void onSelectImportFile(file)
            }
            e.target.value = ''
          }}
        />
        <button
          type="button"
          disabled={isImporting}
          onClick={() => importInputRef.current?.click()}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--th-border)] bg-[var(--th-bg)] px-3 py-2 font-medium text-[var(--th-text)] transition-colors hover:bg-black/4 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>JSON / ZIP ファイルからインポート</span>
        </button>
        {importError && (
          <p className="mt-2 rounded-lg border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-3 py-2 text-[11px] text-[var(--th-danger-text)]">
            {importError}
          </p>
        )}
      </div>
    </div>
  )
}
