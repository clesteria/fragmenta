import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Check, X } from 'lucide-react'
import {
  getStorageProviderMeta,
  validateByosUrl,
  type ByosConfig,
} from '../../byos'
import {
  parseImportedRepositoryZip,
  parseImportedWorkspaceJson,
  type Base16Palette,
  type ImportedData,
} from '../../domain'
import type { ThemePreference } from '../../hooks'
import { ConfirmDialog } from './ConfirmDialog'
import { SettingsAboutTab } from './SettingsAboutTab'
import { SettingsDisclaimerTab } from './SettingsDisclaimerTab'
import { SettingsGeneralTab } from './SettingsGeneralTab'
import { SettingsStorageTab } from './SettingsStorageTab'

type SettingsTab = 'general' | 'storage' | 'about' | 'disclaimer'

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

function isByosConfigEqual(a: ByosConfig, b: ByosConfig): boolean {
  return (
    a.mode === b.mode &&
    a.provider === b.provider &&
    a.gitlabUrl === b.gitlabUrl &&
    a.projectId === b.projectId &&
    a.branch === b.branch &&
    a.filePath === b.filePath &&
    a.clientId === b.clientId &&
    a.s3Endpoint === b.s3Endpoint &&
    a.s3Region === b.s3Region &&
    a.s3Bucket === b.s3Bucket &&
    a.s3Prefix === b.s3Prefix &&
    a.s3AccessKeyId === b.s3AccessKeyId &&
    a.s3SecretAccessKey === b.s3SecretAccessKey &&
    a.s3ForcePathStyle === b.s3ForcePathStyle &&
    a.s3PublicUrl === b.s3PublicUrl &&
    a.webdavUrl === b.webdavUrl &&
    a.webdavRootPath === b.webdavRootPath &&
    a.webdavAuthType === b.webdavAuthType &&
    a.webdavUsername === b.webdavUsername &&
    a.webdavPassword === b.webdavPassword &&
    a.webdavToken === b.webdavToken
  )
}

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
  const [draftConfig, setDraftConfig] = useState<ByosConfig>(config)
  const [isImporting, setIsImporting] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [pendingImport, setPendingImport] = useState<ImportedData | null>(null)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false)
  const [storageError, setStorageError] = useState<string | null>(null)

  const updateDraft = useCallback((patch: Partial<ByosConfig>) => {
    setDraftConfig((prev) => ({ ...prev, ...patch }))
  }, [])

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

  const providerMeta = getStorageProviderMeta(draftConfig.provider)
  const hasPendingWebDavCredentials =
    (draftConfig.webdavAuthType === 'basic' &&
      draftConfig.webdavUsername.trim().length > 0 &&
      draftConfig.webdavPassword.length > 0) ||
    (draftConfig.webdavAuthType === 'bearer' &&
      draftConfig.webdavToken.trim().length > 0)
  const isWebDavValid =
    draftConfig.webdavUrl.trim().length > 0 && hasPendingWebDavCredentials

  const isStorageDirty = !isByosConfigEqual(draftConfig, config)
  const canSubmitStorage =
    isStorageDirty &&
    !(
      draftConfig.mode === 'remote' &&
      draftConfig.provider === 'webdav' &&
      !isWebDavValid
    )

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
      const gitlabRaw = draftConfig.gitlabUrl.trim().replace(/\/+$/, '')
      if (gitlabRaw) {
        validateByosUrl(gitlabRaw, { label: 'GitLab URL' })
      }
      validateByosUrl(draftConfig.s3Endpoint, {
        allowEmpty: true,
        label: 'S3 Endpoint URL',
      })
      validateByosUrl(draftConfig.s3PublicUrl, {
        allowEmpty: true,
        label: '公開閲覧用 URL',
      })
      validateByosUrl(draftConfig.webdavUrl, {
        allowEmpty: true,
        label: 'WebDAV URL',
      })
      onSaveByosConfig(draftConfig)
      onClose()
    } catch (err) {
      setStorageError(
        err instanceof Error ? err.message : '保存先設定の検証に失敗しました',
      )
      setActiveTab('storage')
    }
  }

  const handleLogoutClick = () => {
    updateDraft({
      s3AccessKeyId: '',
      s3SecretAccessKey: '',
      webdavPassword: '',
      webdavToken: '',
    })
    onLogout()
  }

  const handleSaveGitLabAndLogin = () => {
    onSaveByosConfig({
      ...config,
      mode: draftConfig.mode,
      provider: draftConfig.provider,
      gitlabUrl: draftConfig.gitlabUrl,
      projectId: draftConfig.projectId,
      branch: draftConfig.branch,
      filePath: draftConfig.filePath,
      clientId: draftConfig.clientId,
    })
    onLogin()
  }

  const handleStorageSubmit = (e: FormEvent) => {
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
          {(
            [
              { id: 'general', label: '一般・データ' },
              { id: 'storage', label: '保存先・外部連携' },
              { id: 'about', label: 'アプリ情報' },
              { id: 'disclaimer', label: '免責' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 whitespace-nowrap border-b-2 px-3 pb-2 text-xs font-semibold transition-colors ${
                activeTab === tab.id
                  ? 'border-[var(--th-accent)] text-[var(--th-accent)]'
                  : 'border-transparent text-[var(--th-text-muted)] hover:text-[var(--th-text)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="overflow-y-auto p-5 text-xs">
          {activeTab === 'general' ? (
            <SettingsGeneralTab
              themePreference={themePreference}
              customTheme={customTheme}
              customThemeRaw={customThemeRaw}
              totalNotesCount={totalNotesCount}
              isImporting={isImporting}
              importError={importError}
              onThemeChange={onThemeChange}
              onApplyCustomTheme={onApplyCustomTheme}
              onResetCustomTheme={onResetCustomTheme}
              onExportRepositoryZip={onExportRepositoryZip}
              onExportWorkspaceJson={onExportWorkspaceJson}
              onSelectImportFile={handleSelectImportFile}
            />
          ) : activeTab === 'storage' ? (
            <SettingsStorageTab
              draftConfig={draftConfig}
              savedConfig={config}
              isAuthenticated={isAuthenticated}
              storageError={storageError}
              onUpdateDraft={updateDraft}
              onSubmit={handleStorageSubmit}
              onSaveGitLabAndLogin={handleSaveGitLabAndLogin}
              onLogout={handleLogoutClick}
            />
          ) : activeTab === 'about' ? (
            <SettingsAboutTab />
          ) : (
            <SettingsDisclaimerTab />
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
