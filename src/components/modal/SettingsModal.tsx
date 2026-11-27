import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Check,
  Cloud,
  Download,
  ExternalLink,
  HardDrive,
  KeyRound,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Sun,
  Upload,
  X,
} from 'lucide-react'
import {
  getRedirectUri,
  getStorageProviderMeta,
  validateByosUrl,
  type ByosConfig,
  type RemoteProviderType,
  type StorageMode,
  type WebDavAuthType,
} from '../../byos'
import {
  BASE16_KEYS,
  buildCommitUrl,
  parseImportedRepositoryZip,
  parseImportedWorkspaceJson,
  type Base16Palette,
  type ImportedData,
} from '../../domain'
import { DISCLAIMER_SECTIONS } from '../../domain/disclaimer'
import type { ThemePreference } from '../../hooks'
import { ConfirmDialog } from './ConfirmDialog'

type SettingsTab = 'general' | 'storage' | 'about' | 'disclaimer'

const DEFAULT_REPO_URL = 'https://github.com/clesteria/fragmenta'

interface SettingsModalProps {
  config: ByosConfig
  isAuthenticated: boolean
  themePreference: ThemePreference
  customTheme: Base16Palette | null
  customThemeRaw: string
  totalNotesCount: number
  onThemeChange: (preference: ThemePreference) => void
  onApplyCustomTheme: (rawInput: string) => Base16Palette
  onResetCustomTheme: () => void
  onExportRepositoryZip: () => Promise<void>
  onExportWorkspaceJson: () => Promise<void>
  onImportData: (
    data: ImportedData,
    target: 'local' | 'remote',
  ) => Promise<void>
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
  { value: 'custom', label: 'Custom', icon: Palette },
]

/**
 * テーマ・エクスポート・ビルド情報・データの保存先設定を集約した統合設定モーダル。
 */
export function SettingsModal({
  config,
  isAuthenticated,
  themePreference,
  customTheme,
  customThemeRaw,
  totalNotesCount,
  onThemeChange,
  onApplyCustomTheme,
  onResetCustomTheme,
  onExportRepositoryZip,
  onExportWorkspaceJson,
  onImportData,
  onSaveByosConfig,
  onLogin,
  onLogout,
  onClose,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general')
  const [thirdPartyLicenses, setThirdPartyLicenses] = useState<string | null>(
    null,
  )
  const [isLoadingLicenses, setIsLoadingLicenses] = useState(false)
  const [licensesError, setLicensesError] = useState<string | null>(null)
  const [mode, setMode] = useState<StorageMode>(config.mode)
  const [provider, setProvider] = useState<RemoteProviderType>(config.provider)
  const [gitlabUrl, setGitlabUrl] = useState(config.gitlabUrl)
  const [projectId, setProjectId] = useState(config.projectId)
  const [branch, setBranch] = useState(config.branch)
  const [filePath, setFilePath] = useState(config.filePath)
  const [clientId, setClientId] = useState(config.clientId)
  const [s3Endpoint, setS3Endpoint] = useState(config.s3Endpoint)
  const [s3Region, setS3Region] = useState(config.s3Region)
  const [s3Bucket, setS3Bucket] = useState(config.s3Bucket)
  const [s3Prefix, setS3Prefix] = useState(config.s3Prefix)
  const [s3AccessKeyId, setS3AccessKeyId] = useState(config.s3AccessKeyId)
  const [s3SecretAccessKey, setS3SecretAccessKey] = useState(
    config.s3SecretAccessKey,
  )
  const [s3ForcePathStyle, setS3ForcePathStyle] = useState(
    config.s3ForcePathStyle,
  )
  const [s3PublicUrl, setS3PublicUrl] = useState(config.s3PublicUrl)
  const [webdavUrl, setWebdavUrl] = useState(config.webdavUrl)
  const [webdavRootPath, setWebdavRootPath] = useState(config.webdavRootPath)
  const [webdavAuthType, setWebdavAuthType] = useState<WebDavAuthType>(
    config.webdavAuthType,
  )
  const [webdavUsername, setWebdavUsername] = useState(config.webdavUsername)
  const [webdavPassword, setWebdavPassword] = useState(config.webdavPassword)
  const [webdavToken, setWebdavToken] = useState(config.webdavToken)
  const [customThemeInput, setCustomThemeInput] = useState(customThemeRaw)
  const [customThemeError, setCustomThemeError] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [pendingImport, setPendingImport] = useState<ImportedData | null>(null)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false)
  const [storageError, setStorageError] = useState<string | null>(null)
  const importInputRef = useRef<HTMLInputElement>(null)
  const themeFileInputRef = useRef<HTMLInputElement>(null)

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

  const handleConfirmImport = async (target: 'local' | 'remote') => {
    if (!pendingImport || isImporting) return
    setIsImporting(true)
    setImportError(null)
    try {
      await onImportData(pendingImport, target)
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

  const providerMeta = getStorageProviderMeta(provider)
  const isSelectedProviderAuthenticated =
    provider === config.provider && isAuthenticated
  const hasPendingS3Keys =
    s3AccessKeyId.trim().length > 0 && s3SecretAccessKey.trim().length > 0
  const hasPendingWebDavCredentials =
    (webdavAuthType === 'basic' &&
      webdavUsername.trim().length > 0 &&
      webdavPassword.length > 0) ||
    (webdavAuthType === 'bearer' && webdavToken.trim().length > 0)
  const isWebDavValid =
    webdavUrl.trim().length > 0 && hasPendingWebDavCredentials
  const repoUrl = __APP_REPO_URL__ || DEFAULT_REPO_URL
  const commitUrl = buildCommitUrl(__APP_REPO_URL__, __APP_COMMIT_HASH__)

  useEffect(() => {
    if (activeTab !== 'about' || thirdPartyLicenses !== null) {
      return
    }
    let cancelled = false
    setIsLoadingLicenses(true)
    setLicensesError(null)
    fetch('./THIRD-PARTY-LICENSES.txt')
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`)
        }
        return res.text()
      })
      .then((text) => {
        if (!cancelled) {
          setThirdPartyLicenses(text)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLicensesError('ライセンス情報の読み込みに失敗しました')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingLicenses(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [activeTab, thirdPartyLicenses])

  const redirectUri = getRedirectUri()

  const isStorageDirty =
    mode !== config.mode ||
    provider !== config.provider ||
    gitlabUrl !== config.gitlabUrl ||
    projectId !== config.projectId ||
    branch !== config.branch ||
    filePath !== config.filePath ||
    clientId !== config.clientId ||
    s3Endpoint !== config.s3Endpoint ||
    s3Region !== config.s3Region ||
    s3Bucket !== config.s3Bucket ||
    s3Prefix !== config.s3Prefix ||
    s3AccessKeyId !== config.s3AccessKeyId ||
    s3SecretAccessKey !== config.s3SecretAccessKey ||
    s3ForcePathStyle !== config.s3ForcePathStyle ||
    s3PublicUrl !== config.s3PublicUrl ||
    webdavUrl !== config.webdavUrl ||
    webdavRootPath !== config.webdavRootPath ||
    webdavAuthType !== config.webdavAuthType ||
    webdavUsername !== config.webdavUsername ||
    webdavPassword !== config.webdavPassword ||
    webdavToken !== config.webdavToken

  const canSubmitStorage =
    isStorageDirty &&
    !(mode === 'remote' && provider === 'webdav' && !isWebDavValid)

  const attemptClose = useCallback(() => {
    if (isImporting) return
    if (!isStorageDirty) {
      onClose()
      return
    }
    setIsConfirmingDiscard(true)
  }, [isImporting, isStorageDirty, onClose])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (pendingImport) {
        if (!isImporting) {
          e.stopPropagation()
          setPendingImport(null)
        }
        return
      }
      if (isConfirmingDiscard) return
      attemptClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [attemptClose, isConfirmingDiscard, isImporting, pendingImport])

  const commitStorageConfig = () => {
    if (!canSubmitStorage) return
    setStorageError(null)
    try {
      const gitlabRaw = gitlabUrl.trim().replace(/\/+$/, '')
      if (gitlabRaw) {
        validateByosUrl(gitlabRaw, { label: 'GitLab URL' })
      }
      validateByosUrl(s3Endpoint, {
        allowEmpty: true,
        label: 'S3 Endpoint URL',
      })
      validateByosUrl(s3PublicUrl, {
        allowEmpty: true,
        label: '公開閲覧用 URL',
      })
      validateByosUrl(webdavUrl, {
        allowEmpty: true,
        label: 'WebDAV URL',
      })
      onSaveByosConfig({
        ...config,
        mode,
        provider,
        gitlabUrl,
        projectId,
        branch,
        filePath,
        clientId,
        s3Endpoint,
        s3Region,
        s3Bucket,
        s3Prefix,
        s3AccessKeyId,
        s3SecretAccessKey,
        s3ForcePathStyle,
        s3PublicUrl,
        webdavUrl,
        webdavRootPath,
        webdavAuthType,
        webdavUsername,
        webdavPassword,
        webdavToken,
      })
      onClose()
    } catch (err) {
      setStorageError(
        err instanceof Error ? err.message : '保存先設定の検証に失敗しました',
      )
      setActiveTab('storage')
    }
  }

  const handleLogoutClick = () => {
    setS3AccessKeyId('')
    setS3SecretAccessKey('')
    setWebdavPassword('')
    setWebdavToken('')
    onLogout()
  }

  const handleStorageSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    commitStorageConfig()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      onClick={attemptClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="設定"
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--th-border)] bg-[var(--th-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="flex items-center justify-between border-b border-[var(--th-border)] px-5 py-3.5">
          <h2 className="text-sm font-bold text-[var(--th-text)]">設定</h2>
          <div className="flex items-center gap-1.5">
            {(activeTab === 'general' || activeTab === 'storage') && (
              <button
                type="button"
                disabled={!canSubmitStorage}
                onClick={commitStorageConfig}
                title="保存先設定を保存"
                aria-label="保存先設定を保存"
                className={`rounded-lg p-1.5 transition-colors ${
                  canSubmitStorage
                    ? 'bg-[var(--th-accent)] text-[var(--th-on-accent)] shadow-xs hover:bg-[var(--th-accent-hover)]'
                    : 'cursor-not-allowed bg-black/6 text-[var(--th-text-subtle)] dark:bg-white/6'
                }`}
              >
                <Check className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={attemptClose}
              title="閉じる"
              aria-label="閉じる"
              className="rounded-lg p-1.5 text-[var(--th-text-muted)] hover:bg-black/6 dark:hover:bg-[var(--th-surface)]/10"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* タブ */}
        <div className="flex gap-1 overflow-x-auto border-b border-[var(--th-border)] px-5 pt-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`shrink-0 whitespace-nowrap border-b-2 px-3 pb-2 text-xs font-semibold transition-colors ${
              activeTab === 'general'
                ? 'border-[var(--th-accent)] text-[var(--th-accent)]'
                : 'border-transparent text-[var(--th-text-muted)] hover:text-[var(--th-text)]'
            }`}
          >
            一般・データ
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('storage')}
            className={`shrink-0 whitespace-nowrap border-b-2 px-3 pb-2 text-xs font-semibold transition-colors ${
              activeTab === 'storage'
                ? 'border-[var(--th-accent)] text-[var(--th-accent)]'
                : 'border-transparent text-[var(--th-text-muted)] hover:text-[var(--th-text)]'
            }`}
          >
            保存先・外部連携
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('about')}
            className={`shrink-0 whitespace-nowrap border-b-2 px-3 pb-2 text-xs font-semibold transition-colors ${
              activeTab === 'about'
                ? 'border-[var(--th-accent)] text-[var(--th-accent)]'
                : 'border-transparent text-[var(--th-text-muted)] hover:text-[var(--th-text)]'
            }`}
          >
            アプリ情報
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('disclaimer')}
            className={`shrink-0 whitespace-nowrap border-b-2 px-3 pb-2 text-xs font-semibold transition-colors ${
              activeTab === 'disclaimer'
                ? 'border-[var(--th-accent)] text-[var(--th-accent)]'
                : 'border-transparent text-[var(--th-text-muted)] hover:text-[var(--th-text)]'
            }`}
          >
            免責
          </button>
        </div>

        <div className="overflow-y-auto p-5 text-xs">
          {activeTab === 'general' ? (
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
                        <Icon
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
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
                      void onExportRepositoryZip().finally(() =>
                        setIsExporting(false),
                      )
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--th-border)] bg-[var(--th-bg)] px-3 py-2 font-medium text-[var(--th-text)] transition-colors hover:bg-black/4 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Download
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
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
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--th-border)] bg-[var(--th-bg)] px-3 py-2 font-medium text-[var(--th-text)] transition-colors hover:bg-black/4 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Download
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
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
                      void handleSelectImportFile(file)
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
          ) : activeTab === 'storage' ? (
            <form onSubmit={handleStorageSubmit} className="space-y-4">
              {/* 動作モード切替 */}
              <div>
                <label className="mb-1.5 block font-semibold text-[var(--th-text)]">
                  保存先
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('local')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 font-medium transition-colors ${
                      mode === 'local'
                        ? 'border-[var(--th-accent)] bg-[var(--th-accent-soft)] text-[var(--th-accent-text)] '
                        : 'border-[var(--th-border)] text-[var(--th-text-muted)] hover:bg-black/4'
                    }`}
                  >
                    <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>このブラウザのみ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('remote')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 font-medium transition-colors ${
                      mode === 'remote'
                        ? 'border-[var(--th-accent)] bg-[var(--th-accent-soft)] text-[var(--th-accent-text)] '
                        : 'border-[var(--th-border)] text-[var(--th-text-muted)] hover:bg-black/4'
                    }`}
                  >
                    <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>外部ストレージ</span>
                  </button>
                </div>
              </div>

              {storageError && (
                <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-[11px] text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {storageError}
                </div>
              )}

              {mode === 'remote' && (
                <div className="space-y-3 rounded-xl border border-[var(--th-border)] bg-[var(--th-subbar)] p-3.5">
                  <div>
                    <label className="mb-1.5 block font-medium text-[var(--th-text-muted)]">
                      プロバイダ
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'gitlab', label: 'GitLab' },
                          { id: 's3', label: 'S3 互換' },
                          { id: 'webdav', label: 'WebDAV' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setProvider(opt.id)}
                          className={`rounded-lg border px-2.5 py-1.5 text-center font-medium transition-colors ${
                            provider === opt.id
                              ? 'border-[var(--th-accent)] bg-[var(--th-accent-soft)] text-[var(--th-accent-text)]'
                              : 'border-[var(--th-border)] bg-[var(--th-surface)] text-[var(--th-text-muted)] hover:bg-black/4'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {provider === 'gitlab' ? (
                    <>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                            {providerMeta.label} の URL
                          </label>
                          <input
                            type="url"
                            value={gitlabUrl}
                            onChange={(e) => setGitlabUrl(e.target.value)}
                            placeholder="https://gitlab.com"
                            className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                            プロジェクト（ID または パス）
                          </label>
                          <input
                            type="text"
                            value={projectId}
                            onChange={(e) => setProjectId(e.target.value)}
                            placeholder="username/my-notes"
                            className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                            ブランチ
                          </label>
                          <input
                            type="text"
                            value={branch}
                            onChange={(e) => setBranch(e.target.value)}
                            placeholder="main"
                            className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                            保存ファイル名
                          </label>
                          <input
                            type="text"
                            value={filePath}
                            onChange={(e) => setFilePath(e.target.value)}
                            placeholder="notes.json"
                            className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                          アプリ連携用 Client ID（編集する場合のみ）
                        </label>
                        <input
                          type="text"
                          value={clientId}
                          onChange={(e) => setClientId(e.target.value)}
                          placeholder={`${providerMeta.label} で発行した Client ID`}
                          className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                        />
                        <p className="mt-1 text-[11px] text-[var(--th-text-muted)]">
                          コールバック URL:{' '}
                          <code className="select-all">{redirectUri}</code>
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-[var(--th-border)] pt-2.5">
                        <span className="text-[11px] text-[var(--th-text-muted)]">
                          ログイン状態:{' '}
                          {isSelectedProviderAuthenticated
                            ? 'ログイン済み（編集可能）'
                            : '未ログイン（閲覧のみ）'}
                        </span>
                        {isSelectedProviderAuthenticated ? (
                          <button
                            type="button"
                            onClick={handleLogoutClick}
                            className="rounded-md border border-[var(--th-danger-border)] px-2.5 py-1 font-medium text-[var(--th-danger-text)] hover:bg-[var(--th-danger-soft)]"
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
                                provider,
                                gitlabUrl,
                                projectId,
                                branch,
                                filePath,
                                clientId,
                              })
                              onLogin()
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-[var(--th-accent)] px-2.5 py-1 font-semibold text-[var(--th-on-accent)] hover:bg-[var(--th-accent-hover)] disabled:opacity-45"
                          >
                            <KeyRound className="h-3 w-3" aria-hidden="true" />
                            <span>{providerMeta.label} でログイン</span>
                          </button>
                        )}
                      </div>
                    </>
                  ) : provider === 's3' ? (
                    <>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                            Endpoint URL
                          </label>
                          <input
                            type="url"
                            value={s3Endpoint}
                            onChange={(e) => setS3Endpoint(e.target.value)}
                            placeholder="https://<account>.r2.cloudflarestorage.com"
                            className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                            Region
                          </label>
                          <input
                            type="text"
                            value={s3Region}
                            onChange={(e) => setS3Region(e.target.value)}
                            placeholder="auto / ap-northeast-1"
                            className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                            Bucket 名
                          </label>
                          <input
                            type="text"
                            value={s3Bucket}
                            onChange={(e) => setS3Bucket(e.target.value)}
                            placeholder="my-fragmenta-bucket"
                            className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                            キープレフィックス（任意）
                          </label>
                          <input
                            type="text"
                            value={s3Prefix}
                            onChange={(e) => setS3Prefix(e.target.value)}
                            placeholder="fragmenta"
                            className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                          />
                        </div>
                      </div>

                      <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[var(--th-text-muted)]">
                        <input
                          type="checkbox"
                          checked={s3ForcePathStyle}
                          onChange={(e) =>
                            setS3ForcePathStyle(e.target.checked)
                          }
                          className="rounded border-[var(--th-border)]"
                        />
                        <span>
                          Path-Style URL を使用（R2 / MinIO 等で推奨）
                        </span>
                      </label>

                      <div>
                        <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                          公開閲覧用 URL（任意・R2.dev / CDN 用）
                        </label>
                        <input
                          type="url"
                          value={s3PublicUrl}
                          onChange={(e) => setS3PublicUrl(e.target.value)}
                          placeholder="https://pub-xxxx.r2.dev"
                          className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                        />
                        <p className="mt-1 text-[11px] text-[var(--th-text-muted)]">
                          設定時はキー未入力（閲覧専用）の読み込みにこの
                          URL（バケット名なし）を使用します。
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                            Access Key ID（編集時のみ）
                          </label>
                          <input
                            type="text"
                            value={s3AccessKeyId}
                            onChange={(e) => setS3AccessKeyId(e.target.value)}
                            placeholder="未入力時は公開閲覧モード"
                            className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                            Secret Access Key（編集時のみ）
                          </label>
                          <input
                            type="password"
                            value={s3SecretAccessKey}
                            onChange={(e) =>
                              setS3SecretAccessKey(e.target.value)
                            }
                            placeholder="••••••••"
                            className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                          />
                        </div>
                      </div>

                      <div className="rounded-lg border border-[var(--th-warning-border)] bg-[var(--th-warning-soft)] p-2.5 text-[11px] leading-relaxed text-[var(--th-warning-text)]">
                        <p>
                          ※ バケット側で CORS（
                          <code>GET, PUT, DELETE, HEAD</code>、ヘッダ{' '}
                          <code>
                            Authorization, Content-Type, If-Match,
                            If-None-Match, x-amz-*
                          </code>
                          、公開ヘッダ <code>ETag</code>）の設定が必要。
                        </p>
                        <p className="mt-1">
                          ※
                          キーはブラウザ内に保持されるため、対象バケット／プレフィックスのみに絞った最小権限ポリシーの発行を推奨する。
                        </p>
                        <p className="mt-1">
                          ※ 公開閲覧（Public
                          Read）を使う場合は専用バケット／プレフィックス限定とし、
                          <code>s3:ListBucket</code>{' '}
                          は許可しないこと（転送料課金にも留意）。
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-[var(--th-border)] pt-2.5">
                        <span className="text-[11px] text-[var(--th-text-muted)]">
                          認証状態:{' '}
                          {isSelectedProviderAuthenticated
                            ? 'キー設定済み（編集可能）'
                            : hasPendingS3Keys
                              ? '未保存（確定すると編集可能）'
                              : '未設定（公開閲覧のみ）'}
                        </span>
                        {isSelectedProviderAuthenticated && (
                          <button
                            type="button"
                            onClick={handleLogoutClick}
                            className="rounded-md border border-[var(--th-danger-border)] px-2.5 py-1 font-medium text-[var(--th-danger-text)] hover:bg-[var(--th-danger-soft)]"
                          >
                            キーを削除
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                            WebDAV URL
                          </label>
                          <input
                            type="url"
                            value={webdavUrl}
                            onChange={(e) => setWebdavUrl(e.target.value)}
                            placeholder="https://cloud.example.com/remote.php/dav/files/user"
                            className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                            格納ルートパス（任意）
                          </label>
                          <input
                            type="text"
                            value={webdavRootPath}
                            onChange={(e) => setWebdavRootPath(e.target.value)}
                            placeholder="fragmenta"
                            className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1.5 block font-medium text-[var(--th-text-muted)]">
                          認証方式（必須）
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(
                            [
                              { id: 'basic', label: 'Basic 認証' },
                              { id: 'bearer', label: 'Bearer トークン' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setWebdavAuthType(opt.id)}
                              className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-medium transition-colors ${
                                webdavAuthType === opt.id
                                  ? 'border-[var(--th-accent)] bg-[var(--th-accent-soft)] text-[var(--th-accent-text)]'
                                  : 'border-[var(--th-border)] bg-[var(--th-surface)] text-[var(--th-text-muted)] hover:bg-black/4'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {webdavAuthType === 'basic' && (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                              ユーザー名
                            </label>
                            <input
                              type="text"
                              value={webdavUsername}
                              onChange={(e) =>
                                setWebdavUsername(e.target.value)
                              }
                              placeholder="username"
                              className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                              アプリパスワード / パスワード
                            </label>
                            <input
                              type="password"
                              value={webdavPassword}
                              onChange={(e) =>
                                setWebdavPassword(e.target.value)
                              }
                              placeholder="••••••••"
                              className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                            />
                          </div>
                        </div>
                      )}

                      {webdavAuthType === 'bearer' && (
                        <div>
                          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
                            Bearer トークン
                          </label>
                          <input
                            type="password"
                            value={webdavToken}
                            onChange={(e) => setWebdavToken(e.target.value)}
                            placeholder="••••••••"
                            className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                          />
                        </div>
                      )}

                      <div className="rounded-lg border border-[var(--th-warning-border)] bg-[var(--th-warning-soft)] p-2.5 text-[11px] leading-relaxed text-[var(--th-warning-text)]">
                        <p>
                          ※ セルフホスト環境側で CORS（
                          <code>
                            GET, PUT, DELETE, MKCOL, HEAD
                          </code>、ヘッダ{' '}
                          <code>
                            Authorization, Content-Type, If-Match, If-None-Match
                          </code>
                          、公開ヘッダ <code>ETag</code>）の許可が必要。
                        </p>
                        <p className="mt-1">
                          ※
                          認証情報はブラウザ内に保持されるため、主パスワードではなくアプリ専用パスワード等の発行を推奨する。
                        </p>
                      </div>

                      {!isWebDavValid && (
                        <p className="text-[11px] font-medium text-[var(--th-danger-text)]">
                          WebDAV URL
                          と選択した認証方式の認証情報の入力が必須です（認証なしの公開閲覧には非対応）。
                        </p>
                      )}

                      <div className="flex items-center justify-between border-t border-[var(--th-border)] pt-2.5">
                        <span className="text-[11px] text-[var(--th-text-muted)]">
                          認証状態:{' '}
                          {isSelectedProviderAuthenticated
                            ? '認証設定済み（利用可能）'
                            : hasPendingWebDavCredentials
                              ? '未保存（確定すると利用可能）'
                              : '未設定（認証情報が必須）'}
                        </span>
                        {isSelectedProviderAuthenticated && (
                          <button
                            type="button"
                            onClick={handleLogoutClick}
                            className="rounded-md border border-[var(--th-danger-border)] px-2.5 py-1 font-medium text-[var(--th-danger-text)] hover:bg-[var(--th-danger-soft)]"
                          >
                            認証情報を削除
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </form>
          ) : activeTab === 'about' ? (
            <div className="space-y-5">
              {/* アプリ基本情報・ライセンス・連絡先 */}
              <div className="space-y-2.5">
                <div className="text-sm font-bold text-[var(--th-text)]">
                  fragmenta
                </div>
                <dl className="space-y-2 text-[11px]">
                  <div className="flex flex-col gap-0.5">
                    <dt className="font-semibold text-[var(--th-text)]">
                      権利者
                    </dt>
                    <dd className="text-[var(--th-text-muted)]">
                      Copyright (c) 2026 clesteria
                    </dd>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="font-semibold text-[var(--th-text)]">
                      ライセンス
                    </dt>
                    <dd className="text-[var(--th-text-muted)]">
                      GNU Affero General Public License v3.0 (AGPL-3.0)
                    </dd>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="font-semibold text-[var(--th-text)]">
                      配布元リポジトリ
                    </dt>
                    <dd>
                      <a
                        href={repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 break-all text-[var(--th-accent-text)] hover:underline"
                      >
                        <span>{repoUrl}</span>
                        <ExternalLink
                          className="h-3 w-3 shrink-0"
                          aria-hidden="true"
                        />
                      </a>
                    </dd>
                  </div>
                </dl>
              </div>

              {/* ビルド情報 */}
              <div className="border-t border-[var(--th-border)] pt-4">
                <div className="mb-1.5 font-semibold text-[var(--th-text)]">
                  ビルド情報
                </div>
                {commitUrl ? (
                  <a
                    href={commitUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={__APP_COMMIT_HASH__}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--th-border)] bg-[var(--th-bg)] px-3 py-2 font-mono text-[11px] text-[var(--th-text-muted)] transition-colors hover:border-[var(--th-accent)] hover:text-[var(--th-accent)]"
                  >
                    <span className="truncate">
                      Build: {__APP_COMMIT_HASH__}
                    </span>
                    <ExternalLink
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                  </a>
                ) : (
                  <div
                    title={__APP_COMMIT_HASH__}
                    className="truncate rounded-lg border border-[var(--th-border)] bg-[var(--th-bg)] px-3 py-2 font-mono text-[11px] text-[var(--th-text-muted)]"
                  >
                    Build: {__APP_COMMIT_HASH__}
                  </div>
                )}
              </div>

              {/* サードパーティライセンス */}
              <div className="border-t border-[var(--th-border)] pt-4">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--th-text)]">
                    サードパーティライセンス
                  </span>
                  <a
                    href="./THIRD-PARTY-LICENSES.txt"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--th-accent-text)] hover:underline"
                  >
                    <span>別タブで開く</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
                {isLoadingLicenses ? (
                  <div className="rounded-lg border border-[var(--th-border)] bg-[var(--th-bg)] px-3 py-4 text-center text-[11px] text-[var(--th-text-muted)]">
                    読み込み中...
                  </div>
                ) : licensesError ? (
                  <div className="rounded-lg border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-3 py-2 text-[11px] text-[var(--th-danger-text)]">
                    {licensesError}
                  </div>
                ) : (
                  <pre className="max-h-60 overflow-auto rounded-lg border border-[var(--th-border)] bg-[var(--th-bg)] p-3 font-mono text-[10px] leading-relaxed whitespace-pre-wrap break-words text-[var(--th-text-muted)]">
                    {thirdPartyLicenses ?? ''}
                  </pre>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {DISCLAIMER_SECTIONS.map((section) => (
                <section
                  key={section.id}
                  className="rounded-xl border border-[var(--th-border)] bg-[var(--th-bg)] p-3.5"
                >
                  <h3 className="mb-1.5 font-semibold text-[var(--th-text)]">
                    {section.title}
                  </h3>
                  <div className="space-y-1.5 leading-relaxed text-[var(--th-text-muted)]">
                    {section.paragraphs.map((paragraph, index) => (
                      <p key={index}>{paragraph}</p>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>

      {isConfirmingDiscard && (
        <ConfirmDialog
          title="変更を破棄しますか？"
          description="保存されていない設定の変更があります。このまま閉じると変更内容は失われます。"
          confirmLabel="破棄して閉じる"
          cancelLabel="編集に戻る"
          onConfirm={() => {
            setIsConfirmingDiscard(false)
            onClose()
          }}
          onCancel={() => setIsConfirmingDiscard(false)}
        />
      )}

      {pendingImport && config.mode === 'remote' && isAuthenticated && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          onClick={() => {
            if (!isImporting) setPendingImport(null)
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
                onClick={() => setPendingImport(null)}
                className="rounded-lg border border-[var(--th-border)] px-3 py-1.5 text-xs font-medium text-[var(--th-text-muted)] transition-colors hover:bg-[var(--th-surface-hover)] disabled:opacity-50"
              >
                キャンセル
              </button>
              <button
                type="button"
                disabled={isImporting}
                onClick={() => void handleConfirmImport('local')}
                className="rounded-lg border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-3 py-1.5 text-xs font-medium text-[var(--th-danger-text)] transition-colors hover:opacity-90 disabled:opacity-50"
              >
                連携解除してローカルへ復元
              </button>
              <button
                type="button"
                disabled={isImporting}
                onClick={() => void handleConfirmImport('remote')}
                className="rounded-lg bg-[var(--th-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--th-on-accent)] transition-colors hover:bg-[var(--th-accent-hover)] disabled:opacity-50"
              >
                {isImporting ? '反映中...' : `${providerMeta.label} へ反映`}
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingImport && !(config.mode === 'remote' && isAuthenticated) && (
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
          onConfirm={() => void handleConfirmImport('local')}
          onCancel={() => setPendingImport(null)}
        />
      )}
    </div>
  )
}
