import { useCallback, useState, type FormEvent } from 'react'
import { AlertTriangle, Check, Download, Info, KeyRound, X } from 'lucide-react'
import {
  getRedirectUri,
  getStorageProviderMeta,
  shouldConfirmStorageTargetSwitch,
  validateByosUrl,
  type ByosConfig,
} from '../../byos'
import { ActionButton } from '../ui/ActionButton'
import {
  STORAGE_LOCAL_NOTICES,
  STORAGE_REMOTE_NOTICES,
} from '../../domain/disclaimer'
import { useModalEscape } from '../../hooks'
import { DialogShell } from '../ui/DialogShell'
import { FIELD_INPUT_CLASS } from '../ui/FieldInput'
import { IconButton } from '../ui/IconButton'
import { ModalOverlay } from '../ui/ModalOverlay'
import { StatusBanner } from '../ui/StatusBanner'
import { ConfirmDialog } from './ConfirmDialog'

type StorageTargetValue = 'local' | ByosConfig['provider']

interface StorageSettingsModalProps {
  config: ByosConfig
  isAuthenticated: boolean
  hasPendingChanges?: boolean
  onExportBackupZip?: () => Promise<void>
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
    a.s3PublicUrl === b.s3PublicUrl
  )
}

/**
 * 保存先・外部連携設定モーダル（ローカル / GitLab / S3 互換）。
 */
export function StorageSettingsModal({
  config,
  isAuthenticated,
  hasPendingChanges = false,
  onExportBackupZip,
  onSaveByosConfig,
  onLogin,
  onLogout,
  onClose,
}: StorageSettingsModalProps) {
  const [draftConfig, setDraftConfig] = useState<ByosConfig>(config)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false)
  const [pendingSwitchAction, setPendingSwitchAction] = useState<{
    nextConfig: ByosConfig
    triggerLogin: boolean
  } | null>(null)
  const [isExportingBackup, setIsExportingBackup] = useState(false)
  const [backupExportDone, setBackupExportDone] = useState(false)
  const [backupExportError, setBackupExportError] = useState<string | null>(null)
  const [isS3NoticeOpen, setIsS3NoticeOpen] = useState(false)
  const [storageError, setStorageError] = useState<string | null>(null)

  const updateDraft = useCallback((patch: Partial<ByosConfig>) => {
    setDraftConfig((prev) => ({ ...prev, ...patch }))
  }, [])

  const isDirty = !isByosConfigEqual(draftConfig, config)

  const attemptClose = useCallback(() => {
    if (!isDirty) {
      onClose()
      return
    }
    setIsConfirmingDiscard(true)
  }, [isDirty, onClose])

  useModalEscape({ onEscape: attemptClose })

  const commitStorageConfig = () => {
    if (!isDirty) return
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
      if (
        shouldConfirmStorageTargetSwitch(config, draftConfig, hasPendingChanges)
      ) {
        setBackupExportDone(false)
        setBackupExportError(null)
        setPendingSwitchAction({ nextConfig: draftConfig, triggerLogin: false })
        return
      }
      onSaveByosConfig(draftConfig)
      onClose()
    } catch (err) {
      setStorageError(
        err instanceof Error ? err.message : '保存先設定の検証に失敗しました',
      )
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    commitStorageConfig()
  }

  const handleLogoutClick = () => {
    updateDraft({
      s3AccessKeyId: '',
      s3SecretAccessKey: '',
    })
    onLogout()
  }

  const handleSaveGitLabAndLogin = () => {
    const nextConfig: ByosConfig = {
      ...config,
      mode: draftConfig.mode,
      provider: draftConfig.provider,
      gitlabUrl: draftConfig.gitlabUrl,
      projectId: draftConfig.projectId,
      branch: draftConfig.branch,
      filePath: draftConfig.filePath,
      clientId: draftConfig.clientId,
    }
    if (shouldConfirmStorageTargetSwitch(config, nextConfig, hasPendingChanges)) {
      setBackupExportDone(false)
      setBackupExportError(null)
      setPendingSwitchAction({ nextConfig, triggerLogin: true })
      return
    }
    onSaveByosConfig(nextConfig)
    onLogin()
  }

  const handleExportSwitchBackup = async () => {
    if (!onExportBackupZip || isExportingBackup) return
    setIsExportingBackup(true)
    setBackupExportError(null)
    try {
      await onExportBackupZip()
      setBackupExportDone(true)
    } catch (err) {
      setBackupExportError(
        err instanceof Error
          ? err.message
          : 'バックアップ ZIP のエクスポートに失敗しました',
      )
    } finally {
      setIsExportingBackup(false)
    }
  }

  const handleConfirmSwitch = () => {
    if (!pendingSwitchAction) return
    const { nextConfig, triggerLogin } = pendingSwitchAction
    setPendingSwitchAction(null)
    onSaveByosConfig(nextConfig)
    if (triggerLogin) {
      onLogin()
    } else {
      onClose()
    }
  }

  const selectedTarget: StorageTargetValue =
    draftConfig.mode === 'local' ? 'local' : draftConfig.provider
  const providerMeta = getStorageProviderMeta(draftConfig.provider)
  const isSelectedProviderAuthenticated =
    draftConfig.provider === config.provider && isAuthenticated

  return (
    <ModalOverlay onClose={attemptClose}>
      <DialogShell ariaLabel="保存先・外部連携" size="lg" scrollable>
        {/* ヘッダー */}
        <div className="flex items-center justify-between border-b border-th-border px-5 py-3.5">
          <h2 className="text-sm font-bold text-th-text">保存先・外部連携</h2>
          <div className="flex items-center gap-1.5">
            <IconButton
              variant="primary"
              disabled={!isDirty}
              active={isDirty}
              onClick={commitStorageConfig}
              label="保存先設定を保存"
              icon={<Check className="h-4.5 w-4.5" aria-hidden="true" />}
            />
            <IconButton
              onClick={attemptClose}
              label="閉じる"
              icon={<X className="h-4.5 w-4.5" aria-hidden="true" />}
            />
          </div>
        </div>

        <div className="overflow-y-auto p-5 text-xs">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* 保存先・プロバイダ統合プルダウン */}
            <div>
              <label
                htmlFor="storage-target-select"
                className="mb-1.5 block font-semibold text-th-text"
              >
                保存先
              </label>
              <select
                id="storage-target-select"
                value={selectedTarget}
                onChange={(e) => {
                  const next = e.target.value as StorageTargetValue
                  if (next === 'local') {
                    updateDraft({ mode: 'local' })
                  } else {
                    updateDraft({ mode: 'remote', provider: next })
                  }
                }}
                className={FIELD_INPUT_CLASS}
              >
                <option value="local">ローカル</option>
                <option value="gitlab">GitLab</option>
                <option value="s3">S3 互換</option>
              </select>
            </div>

            {storageError && (
              <StatusBanner variant="danger" className="text-2xs">
                {storageError}
              </StatusBanner>
            )}

            {draftConfig.mode === 'local' ? (
              <StorageNoticeBox notices={STORAGE_LOCAL_NOTICES} />
            ) : (
              <div className="space-y-3">
                {draftConfig.provider === 'gitlab' ? (
                  <GitLabStorageFields
                    draftConfig={draftConfig}
                    providerLabel={providerMeta.label}
                    isSelectedProviderAuthenticated={
                      isSelectedProviderAuthenticated
                    }
                    onUpdateDraft={updateDraft}
                    onSaveGitLabAndLogin={handleSaveGitLabAndLogin}
                    onLogout={handleLogoutClick}
                  />
                ) : (
                  <S3StorageFields
                    draftConfig={draftConfig}
                    isSelectedProviderAuthenticated={
                      isSelectedProviderAuthenticated
                    }
                    onUpdateDraft={updateDraft}
                    onOpenS3Notice={() => setIsS3NoticeOpen(true)}
                    onLogout={handleLogoutClick}
                  />
                )}

                <StorageNoticeBox notices={STORAGE_REMOTE_NOTICES} />
              </div>
            )}
          </form>
        </div>
      </DialogShell>

      {isS3NoticeOpen && (
        <S3NoticeModal onClose={() => setIsS3NoticeOpen(false)} />
      )}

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

      {pendingSwitchAction && (
        <ModalOverlay onClose={() => setPendingSwitchAction(null)}>
          <DialogShell
            ariaLabel="保存先切替前のバックアップ確認"
            size="md"
            surface="surface"
            padding
          >
            <h3 className="text-sm font-bold text-th-text">
              保存先を切り替える前にデータを退避できます
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-th-text-muted">
              {hasPendingChanges
                ? '現在の保存先に未同期の変更が残っています。切り替える前にバックアップ ZIP をエクスポートして手元へ退避できます。'
                : '別の保存先またはローカル保存へ切り替えます。必要に応じて現在のデータをバックアップ ZIP として退避してから切り替えてください。'}
            </p>

            {backupExportDone && (
              <p className="mt-2 rounded-lg bg-th-surface-subtle px-3 py-2 text-xs text-th-text">
                バックアップ ZIP をエクスポートしました。
              </p>
            )}
            {backupExportError && (
              <p className="mt-2 rounded-lg bg-th-danger-soft px-3 py-2 text-xs text-th-danger-text">
                {backupExportError}
              </p>
            )}

            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              {onExportBackupZip && (
                <ActionButton
                  variant="secondary"
                  disabled={isExportingBackup}
                  onClick={() => void handleExportSwitchBackup()}
                >
                  <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {isExportingBackup
                      ? 'エクスポート中...'
                      : 'バックアップ ZIP をエクスポート'}
                  </span>
                </ActionButton>
              )}
              <ActionButton
                variant="secondary"
                disabled={isExportingBackup}
                onClick={() => setPendingSwitchAction(null)}
              >
                キャンセル
              </ActionButton>
              <ActionButton
                variant="primary"
                disabled={isExportingBackup}
                onClick={handleConfirmSwitch}
              >
                保存先を切り替える
              </ActionButton>
            </div>
          </DialogShell>
        </ModalOverlay>
      )}
    </ModalOverlay>
  )
}

function StorageNoticeBox({ notices }: { notices: readonly string[] }) {
  return (
    <div className="rounded-xl border border-th-accent/35 bg-th-accent-soft p-3.5">
      <div className="mb-1.5 flex items-center gap-1.5 text-2xs font-semibold text-th-accent-text">
        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>保存に関するご注意</span>
      </div>
      <ul className="list-disc space-y-1.5 pl-4 text-2xs leading-relaxed text-th-text">
        {notices.map((notice, index) => (
          <li key={index}>{notice}</li>
        ))}
      </ul>
    </div>
  )
}

function S3NoticeModal({ onClose }: { onClose: () => void }) {
  useModalEscape({ onEscape: onClose })

  return (
    <ModalOverlay zIndexClassName="z-[60]" onClose={onClose}>
      <DialogShell
        ariaLabel="S3 互換ストレージ設定の注意点"
        size="md"
        scrollable
      >
        <div className="flex items-center justify-between border-b border-th-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <AlertTriangle
              className="h-4 w-4 text-th-warning"
              aria-hidden="true"
            />
            <h3 className="text-sm font-bold text-th-text">
              CORS・権限設定の注意点
            </h3>
          </div>
          <IconButton
            onClick={onClose}
            label="閉じる"
            icon={<X className="h-4.5 w-4.5" aria-hidden="true" />}
          />
        </div>

        <div className="overflow-y-auto p-5 text-xs">
          <div className="space-y-2.5 rounded-xl border border-th-warning-border bg-th-warning-soft p-3.5 text-2xs leading-relaxed text-th-warning-text">
            <p>
              ※ バケット側で CORS（<code>GET, PUT, DELETE, HEAD</code>、ヘッダ{' '}
              <code>
                Authorization, Content-Type, If-Match, If-None-Match, x-amz-*
              </code>
              、公開ヘッダ <code>ETag</code>）の設定が必要。
            </p>
            <p>
              ※
              キーはブラウザ内に保持されるため、対象バケット／プレフィックスのみに絞った最小権限ポリシーの発行を推奨する。
            </p>
            <p>
              ※ 公開閲覧（Public
              Read）を使う場合は専用バケット／プレフィックス限定とし、
              <code>s3:ListBucket</code>{' '}
              は許可しないこと（転送料課金にも留意）。
            </p>
          </div>
        </div>
      </DialogShell>
    </ModalOverlay>
  )
}

function GitLabStorageFields({
  draftConfig,
  providerLabel,
  isSelectedProviderAuthenticated,
  onUpdateDraft,
  onSaveGitLabAndLogin,
  onLogout,
}: {
  draftConfig: ByosConfig
  providerLabel: string
  isSelectedProviderAuthenticated: boolean
  onUpdateDraft: (patch: Partial<ByosConfig>) => void
  onSaveGitLabAndLogin: () => void
  onLogout: () => void
}) {
  const redirectUri = getRedirectUri()

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block font-medium text-th-text-muted">
            {providerLabel} の URL
          </label>
          <input
            type="url"
            value={draftConfig.gitlabUrl}
            onChange={(e) => onUpdateDraft({ gitlabUrl: e.target.value })}
            placeholder="https://gitlab.com"
            className={FIELD_INPUT_CLASS}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-th-text-muted">
            プロジェクト（ID または パス）
          </label>
          <input
            type="text"
            value={draftConfig.projectId}
            onChange={(e) => onUpdateDraft({ projectId: e.target.value })}
            placeholder="username/my-notes"
            className={FIELD_INPUT_CLASS}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block font-medium text-th-text-muted">
            ブランチ
          </label>
          <input
            type="text"
            value={draftConfig.branch}
            onChange={(e) => onUpdateDraft({ branch: e.target.value })}
            placeholder="main"
            className={FIELD_INPUT_CLASS}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-th-text-muted">
            保存ファイル名
          </label>
          <input
            type="text"
            value={draftConfig.filePath}
            onChange={(e) => onUpdateDraft({ filePath: e.target.value })}
            placeholder="notes.json"
            className={FIELD_INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block font-medium text-th-text-muted">
          アプリ連携用 Client ID（編集する場合のみ）
        </label>
        <input
          type="text"
          value={draftConfig.clientId}
          onChange={(e) => onUpdateDraft({ clientId: e.target.value })}
          placeholder={`${providerLabel} で発行した Client ID`}
          className={FIELD_INPUT_CLASS}
        />
        <p className="mt-1 text-2xs text-th-text-muted">
          コールバック URL: <code className="select-all">{redirectUri}</code>
        </p>
      </div>

      <div className="flex items-center justify-between border-t border-th-border pt-2.5">
        <span className="text-2xs text-th-text-muted">
          ログイン状態:{' '}
          {isSelectedProviderAuthenticated
            ? 'ログイン済み（編集可能）'
            : '未ログイン（閲覧のみ）'}
        </span>
        {isSelectedProviderAuthenticated ? (
          <button
            type="button"
            onClick={onLogout}
            className="rounded-md border border-th-danger-border px-2.5 py-1 font-medium text-th-danger-text hover:bg-th-danger-soft"
          >
            ログアウト
          </button>
        ) : (
          <button
            type="button"
            disabled={!draftConfig.clientId.trim()}
            onClick={onSaveGitLabAndLogin}
            className="inline-flex items-center gap-1 rounded-md bg-th-accent px-2.5 py-1 font-semibold text-th-on-accent hover:bg-th-accent-hover disabled:opacity-45"
          >
            <KeyRound className="h-3 w-3" aria-hidden="true" />
            <span>{providerLabel} でログイン</span>
          </button>
        )}
      </div>
    </>
  )
}

function S3StorageFields({
  draftConfig,
  isSelectedProviderAuthenticated,
  onUpdateDraft,
  onOpenS3Notice,
  onLogout,
}: {
  draftConfig: ByosConfig
  isSelectedProviderAuthenticated: boolean
  onUpdateDraft: (patch: Partial<ByosConfig>) => void
  onOpenS3Notice: () => void
  onLogout: () => void
}) {
  const hasPendingS3Keys =
    draftConfig.s3AccessKeyId.trim().length > 0 &&
    draftConfig.s3SecretAccessKey.trim().length > 0

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block font-medium text-th-text-muted">
            Endpoint URL
          </label>
          <input
            type="url"
            value={draftConfig.s3Endpoint}
            onChange={(e) => onUpdateDraft({ s3Endpoint: e.target.value })}
            placeholder="https://<account>.r2.cloudflarestorage.com"
            className={FIELD_INPUT_CLASS}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-th-text-muted">
            Region
          </label>
          <input
            type="text"
            value={draftConfig.s3Region}
            onChange={(e) => onUpdateDraft({ s3Region: e.target.value })}
            placeholder="auto / ap-northeast-1"
            className={FIELD_INPUT_CLASS}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block font-medium text-th-text-muted">
            Bucket 名
          </label>
          <input
            type="text"
            value={draftConfig.s3Bucket}
            onChange={(e) => onUpdateDraft({ s3Bucket: e.target.value })}
            placeholder="my-fragmenta-bucket"
            className={FIELD_INPUT_CLASS}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-th-text-muted">
            キープレフィックス（任意）
          </label>
          <input
            type="text"
            value={draftConfig.s3Prefix}
            onChange={(e) => onUpdateDraft({ s3Prefix: e.target.value })}
            placeholder="fragmenta"
            className={FIELD_INPUT_CLASS}
          />
        </div>
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-2xs text-th-text-muted">
        <input
          type="checkbox"
          checked={draftConfig.s3ForcePathStyle}
          onChange={(e) =>
            onUpdateDraft({ s3ForcePathStyle: e.target.checked })
          }
          className="rounded border-th-border"
        />
        <span>Path-Style URL を使用（R2 / MinIO 等で推奨）</span>
      </label>

      <div>
        <label className="mb-1 block font-medium text-th-text-muted">
          公開閲覧用 URL（任意・R2.dev / CDN 用）
        </label>
        <input
          type="url"
          value={draftConfig.s3PublicUrl}
          onChange={(e) => onUpdateDraft({ s3PublicUrl: e.target.value })}
          placeholder="https://pub-xxxx.r2.dev"
          className={FIELD_INPUT_CLASS}
        />
        <p className="mt-1 text-2xs text-th-text-muted">
          設定時はキー未入力（閲覧専用）の読み込みにこの
          URL（バケット名なし）を使用します。
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block font-medium text-th-text-muted">
            Access Key ID（編集時のみ）
          </label>
          <input
            type="text"
            value={draftConfig.s3AccessKeyId}
            onChange={(e) => onUpdateDraft({ s3AccessKeyId: e.target.value })}
            placeholder="未入力時は公開閲覧モード"
            className={FIELD_INPUT_CLASS}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-th-text-muted">
            Secret Access Key（編集時のみ）
          </label>
          <input
            type="password"
            value={draftConfig.s3SecretAccessKey}
            onChange={(e) =>
              onUpdateDraft({ s3SecretAccessKey: e.target.value })
            }
            placeholder="••••••••"
            className={FIELD_INPUT_CLASS}
          />
        </div>
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onOpenS3Notice}
          className="inline-flex items-center gap-1.5 text-2xs font-medium text-th-warning-text hover:underline"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>CORS・権限設定の注意点を確認する</span>
        </button>
      </div>

      <div className="flex items-center justify-between border-t border-th-border pt-2.5">
        <span className="text-2xs text-th-text-muted">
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
            onClick={onLogout}
            className="rounded-md border border-th-danger-border px-2.5 py-1 font-medium text-th-danger-text hover:bg-th-danger-soft"
          >
            キーを削除
          </button>
        )}
      </div>
    </>
  )
}
