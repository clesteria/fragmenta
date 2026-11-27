import type { FormEvent } from 'react'
import { Cloud, HardDrive, KeyRound } from 'lucide-react'
import {
  getRedirectUri,
  getStorageProviderMeta,
  type ByosConfig,
} from '../../byos'

interface SettingsStorageTabProps {
  draftConfig: ByosConfig
  savedConfig: ByosConfig
  isAuthenticated: boolean
  storageError: string | null
  onUpdateDraft: (patch: Partial<ByosConfig>) => void
  onSubmit: (e: FormEvent) => void
  onSaveGitLabAndLogin: () => void
  onLogout: () => void
}

const INPUT_CLASS =
  'w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1.5 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs'

/**
 * 設定モーダルの保存先タブ（ローカル / 外部ストレージ設定フォーム）。
 */
export function SettingsStorageTab({
  draftConfig,
  savedConfig,
  isAuthenticated,
  storageError,
  onUpdateDraft,
  onSubmit,
  onSaveGitLabAndLogin,
  onLogout,
}: SettingsStorageTabProps) {
  const providerMeta = getStorageProviderMeta(draftConfig.provider)
  const isSelectedProviderAuthenticated =
    draftConfig.provider === savedConfig.provider && isAuthenticated

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {/* 動作モード切替 */}
      <div>
        <label className="mb-1.5 block font-semibold text-[var(--th-text)]">
          保存先
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onUpdateDraft({ mode: 'local' })}
            className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 font-medium transition-colors ${
              draftConfig.mode === 'local'
                ? 'border-[var(--th-accent)] bg-[var(--th-accent-soft)] text-[var(--th-accent-text)] '
                : 'border-[var(--th-border)] text-[var(--th-text-muted)] hover:bg-black/4'
            }`}
          >
            <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
            <span>このブラウザのみ</span>
          </button>
          <button
            type="button"
            onClick={() => onUpdateDraft({ mode: 'remote' })}
            className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 font-medium transition-colors ${
              draftConfig.mode === 'remote'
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

      {draftConfig.mode === 'remote' && (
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
                  onClick={() => onUpdateDraft({ provider: opt.id })}
                  className={`rounded-lg border px-2.5 py-1.5 text-center font-medium transition-colors ${
                    draftConfig.provider === opt.id
                      ? 'border-[var(--th-accent)] bg-[var(--th-accent-soft)] text-[var(--th-accent-text)]'
                      : 'border-[var(--th-border)] bg-[var(--th-surface)] text-[var(--th-text-muted)] hover:bg-black/4'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {draftConfig.provider === 'gitlab' ? (
            <GitLabStorageFields
              draftConfig={draftConfig}
              providerLabel={providerMeta.label}
              isSelectedProviderAuthenticated={isSelectedProviderAuthenticated}
              onUpdateDraft={onUpdateDraft}
              onSaveGitLabAndLogin={onSaveGitLabAndLogin}
              onLogout={onLogout}
            />
          ) : draftConfig.provider === 's3' ? (
            <S3StorageFields
              draftConfig={draftConfig}
              isSelectedProviderAuthenticated={isSelectedProviderAuthenticated}
              onUpdateDraft={onUpdateDraft}
              onLogout={onLogout}
            />
          ) : (
            <WebDavStorageFields
              draftConfig={draftConfig}
              isSelectedProviderAuthenticated={isSelectedProviderAuthenticated}
              onUpdateDraft={onUpdateDraft}
              onLogout={onLogout}
            />
          )}
        </div>
      )}
    </form>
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
          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
            {providerLabel} の URL
          </label>
          <input
            type="url"
            value={draftConfig.gitlabUrl}
            onChange={(e) => onUpdateDraft({ gitlabUrl: e.target.value })}
            placeholder="https://gitlab.com"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
            プロジェクト（ID または パス）
          </label>
          <input
            type="text"
            value={draftConfig.projectId}
            onChange={(e) => onUpdateDraft({ projectId: e.target.value })}
            placeholder="username/my-notes"
            className={INPUT_CLASS}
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
            value={draftConfig.branch}
            onChange={(e) => onUpdateDraft({ branch: e.target.value })}
            placeholder="main"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
            保存ファイル名
          </label>
          <input
            type="text"
            value={draftConfig.filePath}
            onChange={(e) => onUpdateDraft({ filePath: e.target.value })}
            placeholder="notes.json"
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
          アプリ連携用 Client ID（編集する場合のみ）
        </label>
        <input
          type="text"
          value={draftConfig.clientId}
          onChange={(e) => onUpdateDraft({ clientId: e.target.value })}
          placeholder={`${providerLabel} で発行した Client ID`}
          className={INPUT_CLASS}
        />
        <p className="mt-1 text-[11px] text-[var(--th-text-muted)]">
          コールバック URL: <code className="select-all">{redirectUri}</code>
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
            onClick={onLogout}
            className="rounded-md border border-[var(--th-danger-border)] px-2.5 py-1 font-medium text-[var(--th-danger-text)] hover:bg-[var(--th-danger-soft)]"
          >
            ログアウト
          </button>
        ) : (
          <button
            type="button"
            disabled={!draftConfig.clientId.trim()}
            onClick={onSaveGitLabAndLogin}
            className="inline-flex items-center gap-1 rounded-md bg-[var(--th-accent)] px-2.5 py-1 font-semibold text-[var(--th-on-accent)] hover:bg-[var(--th-accent-hover)] disabled:opacity-45"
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
  onLogout,
}: {
  draftConfig: ByosConfig
  isSelectedProviderAuthenticated: boolean
  onUpdateDraft: (patch: Partial<ByosConfig>) => void
  onLogout: () => void
}) {
  const hasPendingS3Keys =
    draftConfig.s3AccessKeyId.trim().length > 0 &&
    draftConfig.s3SecretAccessKey.trim().length > 0

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
            Endpoint URL
          </label>
          <input
            type="url"
            value={draftConfig.s3Endpoint}
            onChange={(e) => onUpdateDraft({ s3Endpoint: e.target.value })}
            placeholder="https://<account>.r2.cloudflarestorage.com"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
            Region
          </label>
          <input
            type="text"
            value={draftConfig.s3Region}
            onChange={(e) => onUpdateDraft({ s3Region: e.target.value })}
            placeholder="auto / ap-northeast-1"
            className={INPUT_CLASS}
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
            value={draftConfig.s3Bucket}
            onChange={(e) => onUpdateDraft({ s3Bucket: e.target.value })}
            placeholder="my-fragmenta-bucket"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
            キープレフィックス（任意）
          </label>
          <input
            type="text"
            value={draftConfig.s3Prefix}
            onChange={(e) => onUpdateDraft({ s3Prefix: e.target.value })}
            placeholder="fragmenta"
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[var(--th-text-muted)]">
        <input
          type="checkbox"
          checked={draftConfig.s3ForcePathStyle}
          onChange={(e) =>
            onUpdateDraft({ s3ForcePathStyle: e.target.checked })
          }
          className="rounded border-[var(--th-border)]"
        />
        <span>Path-Style URL を使用（R2 / MinIO 等で推奨）</span>
      </label>

      <div>
        <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
          公開閲覧用 URL（任意・R2.dev / CDN 用）
        </label>
        <input
          type="url"
          value={draftConfig.s3PublicUrl}
          onChange={(e) => onUpdateDraft({ s3PublicUrl: e.target.value })}
          placeholder="https://pub-xxxx.r2.dev"
          className={INPUT_CLASS}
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
            value={draftConfig.s3AccessKeyId}
            onChange={(e) => onUpdateDraft({ s3AccessKeyId: e.target.value })}
            placeholder="未入力時は公開閲覧モード"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
            Secret Access Key（編集時のみ）
          </label>
          <input
            type="password"
            value={draftConfig.s3SecretAccessKey}
            onChange={(e) =>
              onUpdateDraft({ s3SecretAccessKey: e.target.value })
            }
            placeholder="••••••••"
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div className="rounded-lg border border-[var(--th-warning-border)] bg-[var(--th-warning-soft)] p-2.5 text-[11px] leading-relaxed text-[var(--th-warning-text)]">
        <p>
          ※ バケット側で CORS（<code>GET, PUT, DELETE, HEAD</code>、ヘッダ{' '}
          <code>
            Authorization, Content-Type, If-Match, If-None-Match, x-amz-*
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
          <code>s3:ListBucket</code> は許可しないこと（転送料課金にも留意）。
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
            onClick={onLogout}
            className="rounded-md border border-[var(--th-danger-border)] px-2.5 py-1 font-medium text-[var(--th-danger-text)] hover:bg-[var(--th-danger-soft)]"
          >
            キーを削除
          </button>
        )}
      </div>
    </>
  )
}

function WebDavStorageFields({
  draftConfig,
  isSelectedProviderAuthenticated,
  onUpdateDraft,
  onLogout,
}: {
  draftConfig: ByosConfig
  isSelectedProviderAuthenticated: boolean
  onUpdateDraft: (patch: Partial<ByosConfig>) => void
  onLogout: () => void
}) {
  const hasPendingWebDavCredentials =
    (draftConfig.webdavAuthType === 'basic' &&
      draftConfig.webdavUsername.trim().length > 0 &&
      draftConfig.webdavPassword.length > 0) ||
    (draftConfig.webdavAuthType === 'bearer' &&
      draftConfig.webdavToken.trim().length > 0)
  const isWebDavValid =
    draftConfig.webdavUrl.trim().length > 0 && hasPendingWebDavCredentials

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
            WebDAV URL
          </label>
          <input
            type="url"
            value={draftConfig.webdavUrl}
            onChange={(e) => onUpdateDraft({ webdavUrl: e.target.value })}
            placeholder="https://cloud.example.com/remote.php/dav/files/user"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
            格納ルートパス（任意）
          </label>
          <input
            type="text"
            value={draftConfig.webdavRootPath}
            onChange={(e) => onUpdateDraft({ webdavRootPath: e.target.value })}
            placeholder="fragmenta"
            className={INPUT_CLASS}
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
              onClick={() => onUpdateDraft({ webdavAuthType: opt.id })}
              className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-medium transition-colors ${
                draftConfig.webdavAuthType === opt.id
                  ? 'border-[var(--th-accent)] bg-[var(--th-accent-soft)] text-[var(--th-accent-text)]'
                  : 'border-[var(--th-border)] bg-[var(--th-surface)] text-[var(--th-text-muted)] hover:bg-black/4'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {draftConfig.webdavAuthType === 'basic' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
              ユーザー名
            </label>
            <input
              type="text"
              value={draftConfig.webdavUsername}
              onChange={(e) =>
                onUpdateDraft({ webdavUsername: e.target.value })
              }
              placeholder="username"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
              アプリパスワード / パスワード
            </label>
            <input
              type="password"
              value={draftConfig.webdavPassword}
              onChange={(e) =>
                onUpdateDraft({ webdavPassword: e.target.value })
              }
              placeholder="••••••••"
              className={INPUT_CLASS}
            />
          </div>
        </div>
      )}

      {draftConfig.webdavAuthType === 'bearer' && (
        <div>
          <label className="mb-1 block font-medium text-[var(--th-text-muted)]">
            Bearer トークン
          </label>
          <input
            type="password"
            value={draftConfig.webdavToken}
            onChange={(e) => onUpdateDraft({ webdavToken: e.target.value })}
            placeholder="••••••••"
            className={INPUT_CLASS}
          />
        </div>
      )}

      <div className="rounded-lg border border-[var(--th-warning-border)] bg-[var(--th-warning-soft)] p-2.5 text-[11px] leading-relaxed text-[var(--th-warning-text)]">
        <p>
          ※ セルフホスト環境側で CORS（
          <code>GET, PUT, DELETE, MKCOL, HEAD</code>
          、ヘッダ{' '}
          <code>Authorization, Content-Type, If-Match, If-None-Match</code>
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
            onClick={onLogout}
            className="rounded-md border border-[var(--th-danger-border)] px-2.5 py-1 font-medium text-[var(--th-danger-text)] hover:bg-[var(--th-danger-soft)]"
          >
            認証情報を削除
          </button>
        )}
      </div>
    </>
  )
}
