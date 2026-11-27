import { useRef, useState } from 'react'
import {
  Download,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Sun,
  Upload,
} from 'lucide-react'
import { BASE16_KEYS, type Base16Palette } from '../../domain'
import type { ThemePreference } from '../../hooks'

const THEME_OPTIONS: {
  value: ThemePreference
  label: string
  icon: typeof Monitor
}[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'custom', label: 'Custom', icon: Palette },
]

interface SettingsGeneralTabProps {
  themePreference: ThemePreference
  customTheme: Base16Palette | null
  customThemeRaw: string
  totalNotesCount: number
  isImporting: boolean
  importError: string | null
  onThemeChange: (preference: ThemePreference) => void
  onApplyCustomTheme: (rawInput: string) => Base16Palette
  onResetCustomTheme: () => void
  onExportRepositoryZip: () => Promise<void>
  onExportWorkspaceJson: () => Promise<void>
  onSelectImportFile: (file: File) => Promise<void>
}

/**
 * 設定モーダルの一般タブ（カラーテーマ・エクスポート・インポート）。
 */
export function SettingsGeneralTab({
  themePreference,
  customTheme,
  customThemeRaw,
  totalNotesCount,
  isImporting,
  importError,
  onThemeChange,
  onApplyCustomTheme,
  onResetCustomTheme,
  onExportRepositoryZip,
  onExportWorkspaceJson,
  onSelectImportFile,
}: SettingsGeneralTabProps) {
  const [customThemeInput, setCustomThemeInput] = useState(customThemeRaw)
  const [customThemeError, setCustomThemeError] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const importInputRef = useRef<HTMLInputElement>(null)
  const themeFileInputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="space-y-5">
      {/* カラーテーマ */}
      <div>
        <div className="mb-2 font-semibold text-[var(--th-text)]">
          カラーテーマ
        </div>
        <div
          role="group"
          aria-label="カラーテーマ"
          className="grid grid-cols-4 gap-1.5 rounded-xl border border-[var(--th-border)] bg-[var(--th-sidebar)] p-1"
        >
          {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
            const active = themePreference === value
            return (
              <button
                key={value}
                type="button"
                onClick={() => onThemeChange(value)}
                aria-pressed={active}
                className={`flex items-center justify-center gap-1 rounded-lg px-2 py-2 font-medium transition-colors ${
                  active
                    ? 'bg-[var(--th-surface)] text-[var(--th-accent-text)] ring-1 ring-[var(--th-accent)]/45 shadow-2xs'
                    : 'text-[var(--th-text-muted)] hover:text-[var(--th-text-strong)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            )
          })}
        </div>

        {themePreference === 'custom' && (
          <div className="mt-3 space-y-2.5 rounded-xl border border-[var(--th-border)] bg-[var(--th-bg)] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--th-text-strong)]">
                Base16 カスタムテーマ
                {customTheme?.scheme ? `: ${customTheme.scheme}` : ''}
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  ref={themeFileInputRef}
                  type="file"
                  accept=".json,.yaml,.yml,.txt,application/json,text/yaml"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (!file) return
                    void file.text().then((text) => {
                      setCustomThemeInput(text)
                      setCustomThemeError(null)
                      try {
                        onApplyCustomTheme(text)
                      } catch (err) {
                        setCustomThemeError(
                          err instanceof Error
                            ? err.message
                            : 'テーマの読み込みに失敗しました',
                        )
                      }
                    })
                  }}
                />
                <button
                  type="button"
                  onClick={() => themeFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--th-border)] bg-[var(--th-surface)] px-2 py-1 text-[11px] font-medium text-[var(--th-text)] hover:bg-[var(--th-surface-hover)]"
                >
                  <Upload className="h-3 w-3" aria-hidden="true" />
                  <span>ファイル読込</span>
                </button>
                {customTheme && (
                  <button
                    type="button"
                    onClick={() => {
                      onResetCustomTheme()
                      setCustomThemeInput('')
                      setCustomThemeError(null)
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--th-border)] bg-[var(--th-surface)] px-2 py-1 text-[11px] font-medium text-[var(--th-text-muted)] hover:text-[var(--th-text)]"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>リセット</span>
                  </button>
                )}
              </div>
            </div>

            {customTheme && (
              <div
                aria-label="Base16 パレットプレビュー"
                className="grid grid-cols-8 gap-1 sm:grid-cols-16"
              >
                {BASE16_KEYS.map((key) => (
                  <span
                    key={key}
                    title={`${key}: ${customTheme[key]}`}
                    style={{ backgroundColor: customTheme[key] }}
                    className="h-4 w-full rounded border border-black/15 dark:border-white/15"
                  />
                ))}
              </div>
            )}

            <textarea
              value={customThemeInput}
              onChange={(e) => {
                setCustomThemeInput(e.target.value)
                setCustomThemeError(null)
              }}
              rows={4}
              placeholder={
                'Base16 JSON または YAML（base00〜base0F）を貼り付け...\n例: {"scheme":"Nord","base00":"#2e3440",...}'
              }
              className="w-full resize-y rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] p-2 font-mono text-[11px] text-[var(--th-text)] placeholder:text-[var(--th-text-subtle)] focus:border-[var(--th-accent)] focus:outline-none"
            />

            {customThemeError && (
              <div className="rounded-lg border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-2.5 py-1.5 text-[11px] text-[var(--th-danger-text)]">
                {customThemeError}
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--th-text-muted)]">
                Custom 選択時は入力テーマ固定（OS 明暗連動なし）
              </span>
              <button
                type="button"
                disabled={!customThemeInput.trim()}
                onClick={() => {
                  setCustomThemeError(null)
                  try {
                    onApplyCustomTheme(customThemeInput)
                  } catch (err) {
                    setCustomThemeError(
                      err instanceof Error
                        ? err.message
                        : 'テーマの適用に失敗しました',
                    )
                  }
                }}
                className="shrink-0 rounded-lg bg-[var(--th-accent)] px-3 py-1.5 text-[11px] font-semibold text-[var(--th-on-accent)] hover:bg-[var(--th-accent-hover)] disabled:opacity-45"
              >
                テーマを適用
              </button>
            </div>
          </div>
        )}
      </div>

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
