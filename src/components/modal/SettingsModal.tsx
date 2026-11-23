import { useRef, useState } from 'react'
import {
  Cloud,
  Download,
  ExternalLink,
  HardDrive,
  KeyRound,
  Monitor,
  Moon,
  Sun,
  Upload,
  X,
} from 'lucide-react'
import {
  getRedirectUri,
  getStorageProviderMeta,
  type ByosConfig,
  type StorageMode,
} from '../../byos'
import {
  buildCommitUrl,
  parseImportedRepositoryZip,
  parseImportedWorkspaceJson,
  type ImportedData,
} from '../../domain'
import type { ThemePreference } from '../../hooks'
import { ConfirmDialog } from './ConfirmDialog'

type SettingsTab = 'general' | 'storage'

interface SettingsModalProps {
  config: ByosConfig
  isAuthenticated: boolean
  themePreference: ThemePreference
  totalNotesCount: number
  onThemeChange: (preference: ThemePreference) => void
  onExportRepositoryZip: () => Promise<void>
  onExportWorkspaceJson: () => Promise<void>
  onImportData: (data: ImportedData) => Promise<void>
  onSaveByosConfig: (nextConfig: ByosConfig) => void
  onLogin: () => void
  onLogout: () => void
  onClose: () => void
}

const THEME_OPTIONS: {
  value: ThemePreference
  label: string
  icon: typeof Monitor
}[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
]

/**
 * テーマ・エクスポート・ビルド情報・データの保存先設定を集約した統合設定モーダル。
 */
export function SettingsModal({
  config,
  isAuthenticated,
  themePreference,
  totalNotesCount,
  onThemeChange,
  onExportRepositoryZip,
  onExportWorkspaceJson,
  onImportData,
  onSaveByosConfig,
  onLogin,
  onLogout,
  onClose,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general')
  const [mode, setMode] = useState<StorageMode>(config.mode)
  const [gitlabUrl, setGitlabUrl] = useState(config.gitlabUrl)
  const [projectId, setProjectId] = useState(config.projectId)
  const [branch, setBranch] = useState(config.branch)
  const [filePath, setFilePath] = useState(config.filePath)
  const [clientId, setClientId] = useState(config.clientId)
  const [isExporting, setIsExporting] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [pendingImport, setPendingImport] = useState<ImportedData | null>(null)
  const importInputRef = useRef<HTMLInputElement>(null)

  const handleSelectImportFile = async (file: File) => {
    setImportError(null)
    try {
      const lowerName = file.name.toLowerCase()
      if (lowerName.endsWith('.zip')) {
        const buffer = await file.arrayBuffer()
        const parsed = await parseImportedRepositoryZip(buffer)
        setPendingImport(parsed)
      } else {
        const text = await file.text()
        const parsed = parseImportedWorkspaceJson(text)
        setPendingImport(parsed)
      }
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'インポートファイルの読み込みに失敗しました',
      )
    }
  }

  const handleConfirmImport = async () => {
    if (!pendingImport || isImporting) return
    setIsImporting(true)
    setImportError(null)
    try {
      await onImportData(pendingImport)
      setPendingImport(null)
      onClose()
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'データのインポートに失敗しました',
      )
      setPendingImport(null)
    } finally {
      setIsImporting(false)
    }
  }

  const providerMeta = getStorageProviderMeta(config.provider)
  const redirectUri = getRedirectUri()
  const commitUrl = buildCommitUrl(__APP_REPO_URL__, __APP_COMMIT_HASH__)

  const handleStorageSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSaveByosConfig({
      ...config,
      mode,
      gitlabUrl,
      projectId,
      branch,
      filePath,
      clientId,
    })
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="設定"
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#dbdbdc] bg-white shadow-2xl dark:border-[#3e4451] dark:bg-[#282c34]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="flex items-center justify-between border-b border-[#dbdbdc] px-5 py-3.5 dark:border-[#3e4451]">
          <h2 className="text-sm font-bold text-[#383a42] dark:text-[#d7dae0]">
            設定
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="rounded-lg p-1.5 text-[#696c77] hover:bg-black/6 dark:text-[#9da5b4] dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* タブ */}
        <div className="flex gap-1 border-b border-[#dbdbdc] px-5 pt-2.5 dark:border-[#3e4451]">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`border-b-2 px-3 pb-2 text-xs font-semibold transition-colors ${
              activeTab === 'general'
                ? 'border-[#4078f2] text-[#4078f2] dark:border-[#61afef] dark:text-[#61afef]'
                : 'border-transparent text-[#696c77] hover:text-[#383a42] dark:text-[#9da5b4] dark:hover:text-[#d7dae0]'
            }`}
          >
            一般・データ
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('storage')}
            className={`border-b-2 px-3 pb-2 text-xs font-semibold transition-colors ${
              activeTab === 'storage'
                ? 'border-[#4078f2] text-[#4078f2] dark:border-[#61afef] dark:text-[#61afef]'
                : 'border-transparent text-[#696c77] hover:text-[#383a42] dark:text-[#9da5b4] dark:hover:text-[#d7dae0]'
            }`}
          >
            保存先・外部連携
          </button>
        </div>

        <div className="overflow-y-auto p-5 text-xs">
          {activeTab === 'general' ? (
            <div className="space-y-5">
              {/* カラーテーマ */}
              <div>
                <div className="mb-2 font-semibold text-[#383a42] dark:text-[#abb2bf]">
                  カラーテーマ
                </div>
                <div
                  role="group"
                  aria-label="カラーテーマ"
                  className="grid grid-cols-3 gap-1.5 rounded-xl bg-black/5 p-1 dark:bg-[#21252b]"
                >
                  {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
                    const active = themePreference === value
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => onThemeChange(value)}
                        aria-pressed={active}
                        className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 font-medium transition-colors ${
                          active
                            ? 'bg-white text-[#383a42] shadow-2xs dark:bg-[#2c313c] dark:text-[#e5c07b]'
                            : 'text-[#696c77] hover:text-[#383a42] dark:text-[#9da5b4] dark:hover:text-[#d7dae0]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* データエクスポート */}
              <div>
                <div className="mb-2 font-semibold text-[#383a42] dark:text-[#abb2bf]">
                  データエクスポート
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => {
                      setIsExporting(true)
                      void onExportRepositoryZip().finally(() =>
                        setIsExporting(false),
                      )
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-[#dbdbdc] bg-[#fafafa] px-3 py-2 font-medium text-[#383a42] transition-colors hover:bg-black/4 disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>完全バックアップ ZIP</span>
                  </button>
                  <button
                    type="button"
                    disabled={totalNotesCount === 0 || isExporting}
                    onClick={() => {
                      setIsExporting(true)
                      void onExportWorkspaceJson().finally(() =>
                        setIsExporting(false),
                      )
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-[#dbdbdc] bg-[#fafafa] px-3 py-2 font-medium text-[#383a42] transition-colors hover:bg-black/4 disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>ワークスペース JSON</span>
                  </button>
                </div>
              </div>

              {/* データインポート */}
              <div>
                <div className="mb-2 font-semibold text-[#383a42] dark:text-[#abb2bf]">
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
                      void handleSelectImportFile(file)
                    }
                    e.target.value = ''
                  }}
                />
                <button
                  type="button"
                  disabled={isImporting}
                  onClick={() => importInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#dbdbdc] bg-[#fafafa] px-3 py-2 font-medium text-[#383a42] transition-colors hover:bg-black/4 disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
                >
                  <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>JSON / ZIP ファイルからインポート</span>
                </button>
                {importError && (
                  <p className="mt-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-[11px] text-rose-800 dark:border-[#6e424a] dark:bg-[#3f292e] dark:text-[#e06c75]">
                    {importError}
                  </p>
                )}
              </div>

              {/* アプリ・ビルド情報 */}
              <div className="border-t border-[#dbdbdc] pt-4 dark:border-[#3e4451]">
                <div className="mb-1.5 font-semibold text-[#383a42] dark:text-[#abb2bf]">
                  ビルド情報
                </div>
                {commitUrl ? (
                  <a
                    href={commitUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={__APP_COMMIT_HASH__}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#dbdbdc] bg-[#fafafa] px-3 py-2 font-mono text-[11px] text-[#696c77] transition-colors hover:border-[#4078f2] hover:text-[#4078f2] dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#9da5b4] dark:hover:border-[#61afef] dark:hover:text-[#61afef]"
                  >
                    <span className="truncate">Build: {__APP_COMMIT_HASH__}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>
                ) : (
                  <div
                    title={__APP_COMMIT_HASH__}
                    className="truncate rounded-lg border border-[#dbdbdc] bg-[#fafafa] px-3 py-2 font-mono text-[11px] text-[#696c77] dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#9da5b4]"
                  >
                    Build: {__APP_COMMIT_HASH__}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleStorageSubmit} className="space-y-4">
              {/* 動作モード切替 */}
              <div>
                <label className="mb-1.5 block font-semibold text-[#383a42] dark:text-[#abb2bf]">
                  保存先
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('local')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 font-medium transition-colors ${
                      mode === 'local'
                        ? 'border-[#4078f2] bg-[#e2e8f8] text-[#2850a7] dark:border-[#61afef] dark:bg-[#2c313c] dark:text-[#61afef]'
                        : 'border-[#dbdbdc] text-[#696c77] hover:bg-black/4 dark:border-[#3e4451] dark:text-[#9da5b4]'
                    }`}
                  >
                    <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>このブラウザのみ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('byos')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 font-medium transition-colors ${
                      mode === 'byos'
                        ? 'border-[#4078f2] bg-[#e2e8f8] text-[#2850a7] dark:border-[#61afef] dark:bg-[#2c313c] dark:text-[#61afef]'
                        : 'border-[#dbdbdc] text-[#696c77] hover:bg-black/4 dark:border-[#3e4451] dark:text-[#9da5b4]'
                    }`}
                  >
                    <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{providerMeta.label} に保存（外部連携）</span>
                  </button>
                </div>
              </div>

              {mode === 'byos' && (
                <div className="space-y-3 rounded-xl border border-[#dbdbdc] bg-[#f7f7f8] p-3.5 dark:border-[#3e4451] dark:bg-[#21252b]">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-medium text-[#696c77] dark:text-[#9da5b4]">
                        {providerMeta.label} の URL
                      </label>
                      <input
                        type="url"
                        value={gitlabUrl}
                        onChange={(e) => setGitlabUrl(e.target.value)}
                        placeholder="https://gitlab.com"
                        className="w-full rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 text-base text-[#383a42] focus:border-[#4078f2] focus:outline-none md:text-xs dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:focus:border-[#61afef]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-medium text-[#696c77] dark:text-[#9da5b4]">
                        プロジェクト（ID または パス）
                      </label>
                      <input
                        type="text"
                        value={projectId}
                        onChange={(e) => setProjectId(e.target.value)}
                        placeholder="username/my-notes"
                        className="w-full rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 text-base text-[#383a42] focus:border-[#4078f2] focus:outline-none md:text-xs dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:focus:border-[#61afef]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-medium text-[#696c77] dark:text-[#9da5b4]">
                        ブランチ
                      </label>
                      <input
                        type="text"
                        value={branch}
                        onChange={(e) => setBranch(e.target.value)}
                        placeholder="main"
                        className="w-full rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 text-base text-[#383a42] focus:border-[#4078f2] focus:outline-none md:text-xs dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:focus:border-[#61afef]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-medium text-[#696c77] dark:text-[#9da5b4]">
                        保存ファイル名
                      </label>
                      <input
                        type="text"
                        value={filePath}
                        onChange={(e) => setFilePath(e.target.value)}
                        placeholder="notes.json"
                        className="w-full rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 text-base text-[#383a42] focus:border-[#4078f2] focus:outline-none md:text-xs dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:focus:border-[#61afef]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block font-medium text-[#696c77] dark:text-[#9da5b4]">
                      アプリ連携用 Client ID（編集する場合のみ）
                    </label>
                    <input
                      type="text"
                      value={clientId}
                      onChange={(e) => setClientId(e.target.value)}
                      placeholder={`${providerMeta.label} で発行した Client ID`}
                      className="w-full rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 text-base text-[#383a42] focus:border-[#4078f2] focus:outline-none md:text-xs dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:focus:border-[#61afef]"
                    />
                    <p className="mt-1 text-[11px] text-[#696c77] dark:text-[#7f848e]">
                      コールバック URL: <code className="select-all">{redirectUri}</code>
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#dbdbdc] pt-2.5 dark:border-[#3e4451]">
                    <span className="text-[11px] text-[#696c77] dark:text-[#9da5b4]">
                      ログイン状態: {isAuthenticated ? 'ログイン済み（編集可能）' : '未ログイン（閲覧のみ）'}
                    </span>
                    {isAuthenticated ? (
                      <button
                        type="button"
                        onClick={onLogout}
                        className="rounded-md border border-rose-300 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-50 dark:border-[#6e424a] dark:text-[#e06c75] dark:hover:bg-[#3f292e]"
                      >
                        ログアウト
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!clientId.trim()}
                        onClick={() => {
                          onSaveByosConfig({
                            ...config,
                            mode,
                            gitlabUrl,
                            projectId,
                            branch,
                            filePath,
                            clientId,
                          })
                          onLogin()
                        }}
                        className="inline-flex items-center gap-1 rounded-md bg-[#4078f2] px-2.5 py-1 font-semibold text-white hover:bg-[#3265d6] disabled:opacity-45 dark:bg-[#61afef] dark:text-[#21252b]"
                      >
                        <KeyRound className="h-3 w-3" aria-hidden="true" />
                        <span>{providerMeta.label} でログイン</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg px-3.5 py-1.5 font-medium text-[#696c77] hover:bg-black/6 dark:text-[#9da5b4] dark:hover:bg-white/10"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#4078f2] px-4 py-1.5 font-semibold text-white hover:bg-[#3265d6] dark:bg-[#61afef] dark:text-[#21252b]"
                >
                  保存して適用
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {pendingImport && (
        <ConfirmDialog
          title={
            config.mode === 'byos'
              ? `${providerMeta.label} 連携を解除してインポートしますか？`
              : 'データをインポートしますか？'
          }
          description={
            config.mode === 'byos'
              ? `インポートを実行すると ${providerMeta.label} 連携を解除してローカル保存モードへ切り替え、ブラウザ内のローカルデータをこのファイルの内容で上書きします。${providerMeta.label} 上のデータは変更されません。`
              : pendingImport.kind === 'repository'
                ? '現在のローカルワークスペースと付箋データをすべてこのバックアップの内容で上書きします。この操作は取り消せません。'
                : `ワークスペース「${pendingImport.workspace.meta.name}」の内容をローカル保存領域へ取り込みます（同 ID のワークスペースがある場合は上書きされます）。`
          }
          confirmLabel={
            config.mode === 'byos' ? '連携解除してインポート' : 'インポートを実行'
          }
          isSubmitting={isImporting}
          onConfirm={() => void handleConfirmImport()}
          onCancel={() => setPendingImport(null)}
        />
      )}
    </div>
  )
}
