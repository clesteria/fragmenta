import {
  createMemo,
  createSignal,
  createUniqueId,
  For,
  Show,
  untrack,
} from 'solid-js'
import { AlertTriangle, Check, Download, Info, KeyRound, X } from 'lucide-solid'
import {
  getRedirectUri,
  getStorageProviderMeta,
  shouldConfirmStorageTargetSwitch,
  validateByosUrl,
  type ByosConfig,
} from '../../byos'
import {
  STORAGE_LOCAL_NOTICES,
  STORAGE_REMOTE_NOTICES,
} from '../../domain/disclaimer'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
  type LocalizedText,
} from '../../domain/i18n'
import { useModalEscape } from '../../hooks'
import { ActionButton } from '../ui/ActionButton'
import { DialogShell } from '../ui/DialogShell'
import { FIELD_INPUT_CLASS } from '../ui/FieldInput'
import { IconButton } from '../ui/IconButton'
import { ModalHeader } from '../ui/ModalHeader'
import { ModalOverlay } from '../ui/ModalOverlay'
import { StatusBanner } from '../ui/StatusBanner'
import { ConfirmDialog } from './ConfirmDialog'

type StorageTargetValue = 'local' | ByosConfig['provider']

interface StorageSettingsModalProps {
  locale?: Locale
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
export function StorageSettingsModal(props: StorageSettingsModalProps) {
  const [draftConfig, setDraftConfig] = createSignal<ByosConfig>(
    untrack(() => props.config),
  )
  const [isConfirmingDiscard, setIsConfirmingDiscard] = createSignal(false)
  const [pendingSwitchAction, setPendingSwitchAction] = createSignal<{
    nextConfig: ByosConfig
    triggerLogin: boolean
  } | null>(null)
  const [isExportingBackup, setIsExportingBackup] = createSignal(false)
  const [backupExportDone, setBackupExportDone] = createSignal(false)
  const [backupExportError, setBackupExportError] = createSignal<string | null>(
    null,
  )
  const [isS3NoticeOpen, setIsS3NoticeOpen] = createSignal(false)
  const [storageError, setStorageError] = createSignal<string | null>(null)
  const locale = () => props.locale ?? DEFAULT_LOCALE

  const updateDraft = (patch: Partial<ByosConfig>) => {
    setDraftConfig((prev) => ({ ...prev, ...patch }))
  }

  const isDirty = createMemo(
    () => !isByosConfigEqual(draftConfig(), props.config),
  )

  const attemptClose = () => {
    if (!isDirty()) {
      props.onClose()
      return
    }
    setIsConfirmingDiscard(true)
  }

  useModalEscape({ onEscape: attemptClose })

  const commitStorageConfig = () => {
    if (!isDirty()) return
    const draft = draftConfig()
    setStorageError(null)
    try {
      const gitlabRaw = draft.gitlabUrl.trim().replace(/\/+$/, '')
      if (gitlabRaw) {
        validateByosUrl(gitlabRaw, { label: 'GitLab URL' })
      }
      validateByosUrl(draft.s3Endpoint, {
        allowEmpty: true,
        label: 'S3 Endpoint URL',
      })
      validateByosUrl(draft.s3PublicUrl, {
        allowEmpty: true,
        label: 'Public read URL',
      })
      if (
        shouldConfirmStorageTargetSwitch(
          props.config,
          draft,
          props.hasPendingChanges ?? false,
        )
      ) {
        setBackupExportDone(false)
        setBackupExportError(null)
        setPendingSwitchAction({ nextConfig: draft, triggerLogin: false })
        return
      }
      props.onSaveByosConfig(draft)
      props.onClose()
    } catch (err) {
      setStorageError(
        err instanceof Error ? err.message : 'Failed to validate storage settings',
      )
    }
  }

  const handleSubmit = (e: SubmitEvent) => {
    e.preventDefault()
    commitStorageConfig()
  }

  const handleLogoutClick = () => {
    updateDraft({
      s3AccessKeyId: '',
      s3SecretAccessKey: '',
    })
    props.onLogout()
  }

  const handleSaveGitLabAndLogin = () => {
    const draft = draftConfig()
    const nextConfig: ByosConfig = {
      ...props.config,
      mode: draft.mode,
      provider: draft.provider,
      gitlabUrl: draft.gitlabUrl,
      projectId: draft.projectId,
      branch: draft.branch,
      filePath: draft.filePath,
      clientId: draft.clientId,
    }
    if (
      shouldConfirmStorageTargetSwitch(
        props.config,
        nextConfig,
        props.hasPendingChanges ?? false,
      )
    ) {
      setBackupExportDone(false)
      setBackupExportError(null)
      setPendingSwitchAction({ nextConfig, triggerLogin: true })
      return
    }
    props.onSaveByosConfig(nextConfig)
    props.onLogin()
  }

  const handleExportSwitchBackup = async () => {
    if (!props.onExportBackupZip || isExportingBackup()) return
    setIsExportingBackup(true)
    setBackupExportError(null)
    try {
      await props.onExportBackupZip()
      setBackupExportDone(true)
    } catch (err) {
      setBackupExportError(
        err instanceof Error
          ? err.message
          : 'Failed to export backup ZIP',
      )
    } finally {
      setIsExportingBackup(false)
    }
  }

  const handleConfirmSwitch = () => {
    const pending = pendingSwitchAction()
    if (!pending) return
    setPendingSwitchAction(null)
    props.onSaveByosConfig(pending.nextConfig)
    if (pending.triggerLogin) {
      props.onLogin()
    } else {
      props.onClose()
    }
  }

  const selectedTarget = (): StorageTargetValue =>
    draftConfig().mode === 'local' ? 'local' : draftConfig().provider
  const providerMeta = () => getStorageProviderMeta(draftConfig().provider)
  const isSelectedProviderAuthenticated = () =>
    draftConfig().provider === props.config.provider && props.isAuthenticated

  return (
    <ModalOverlay onClose={attemptClose}>
      <DialogShell ariaLabel="Storage" size="lg" scrollable>
        <ModalHeader
          title="Storage"
          actions={
            <IconButton
              variant="primary"
              disabled={!isDirty()}
              active={isDirty()}
              onClick={commitStorageConfig}
              label="Save storage settings"
              icon={<Check class="h-4.5 w-4.5" aria-hidden="true" />}
            />
          }
          onClose={attemptClose}
        />

        <div class="overflow-y-auto p-5 text-xs">
          <form onSubmit={handleSubmit} class="space-y-4">
            <div>
              <label
                for="storage-target-select"
                class="mb-1.5 block font-semibold text-th-text"
              >
                Storage
              </label>
              <select
                id="storage-target-select"
                value={selectedTarget()}
                onChange={(e) => {
                  const next = e.currentTarget.value as StorageTargetValue
                  if (next === 'local') {
                    updateDraft({ mode: 'local' })
                  } else {
                    updateDraft({ mode: 'remote', provider: next })
                  }
                }}
                class={FIELD_INPUT_CLASS}
              >
                <option value="local">Local</option>
                <option value="gitlab">GitLab</option>
                <option value="s3">S3-compatible</option>
              </select>
            </div>

            <Show when={storageError()}>
              {(err) => (
                <StatusBanner variant="danger" class="text-2xs">
                  {err()}
                </StatusBanner>
              )}
            </Show>

            <Show
              when={draftConfig().mode === 'remote'}
              fallback={
                <StorageNoticeBox
                  locale={locale()}
                  notices={STORAGE_LOCAL_NOTICES}
                />
              }
            >
              <div class="space-y-3">
                <Show
                  when={draftConfig().provider === 'gitlab'}
                  fallback={
                    <S3StorageFields
                      draftConfig={draftConfig()}
                      isSelectedProviderAuthenticated={isSelectedProviderAuthenticated()}
                      onUpdateDraft={updateDraft}
                      onOpenS3Notice={() => setIsS3NoticeOpen(true)}
                      onLogout={handleLogoutClick}
                    />
                  }
                >
                  <GitLabStorageFields
                    draftConfig={draftConfig()}
                    providerLabel={providerMeta().label}
                    isSelectedProviderAuthenticated={isSelectedProviderAuthenticated()}
                    onUpdateDraft={updateDraft}
                    onSaveGitLabAndLogin={handleSaveGitLabAndLogin}
                    onLogout={handleLogoutClick}
                  />
                </Show>

                <StorageNoticeBox
                  locale={locale()}
                  notices={STORAGE_REMOTE_NOTICES}
                />
              </div>
            </Show>
          </form>
        </div>
      </DialogShell>

      <Show when={isS3NoticeOpen()}>
        <S3NoticeModal
          locale={locale()}
          onClose={() => setIsS3NoticeOpen(false)}
        />
      </Show>

      <Show when={isConfirmingDiscard()}>
        <ConfirmDialog
          title={getLocalizedText(locale(), {
            en: 'Discard changes?',
            ja: '変更を破棄しますか？',
          })}
          description={getLocalizedText(locale(), {
            en: 'You have unsaved settings changes. Closing now will discard them.',
            ja: '保存されていない設定の変更があります。このまま閉じると変更内容は失われます。',
          })}
          confirmLabel="Discard and close"
          cancelLabel="Back to editing"
          onConfirm={() => {
            setIsConfirmingDiscard(false)
            props.onClose()
          }}
          onCancel={() => setIsConfirmingDiscard(false)}
        />
      </Show>

      <Show when={pendingSwitchAction()}>
        <ModalOverlay onClose={() => setPendingSwitchAction(null)}>
          <DialogShell
            ariaLabel="Confirm backup before switching storage"
            size="md"
            surface="surface"
            padding
          >
            <h3 class="text-sm font-bold text-th-text">
              {getLocalizedText(locale(), {
                en: 'Back up your data before switching storage',
                ja: '保存先を切り替える前にデータを退避できます',
              })}
            </h3>
            <p class="mt-2 text-xs leading-relaxed text-th-text-muted">
              {props.hasPendingChanges
                ? getLocalizedText(locale(), {
                    en: 'You have unsynced changes in the current storage. You can export a backup ZIP before switching.',
                    ja: '現在の保存先に未同期の変更が残っています。切り替える前にバックアップ ZIP をエクスポートして手元へ退避できます。',
                  })
                : getLocalizedText(locale(), {
                    en: 'You are about to switch to another remote storage or local storage. Export a backup ZIP first if needed.',
                    ja: '別の保存先またはローカル保存へ切り替えます。必要に応じて現在のデータをバックアップ ZIP として退避してから切り替えてください。',
                  })}
            </p>

            <Show when={backupExportDone()}>
              <p class="mt-2 rounded-lg bg-th-surface-subtle px-3 py-2 text-xs text-th-text">
                Backup ZIP exported.
              </p>
            </Show>
            <Show when={backupExportError()}>
              <p class="mt-2 rounded-lg bg-th-danger-soft px-3 py-2 text-xs text-th-danger-text">
                {backupExportError()}
              </p>
            </Show>

            <div class="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Show when={props.onExportBackupZip}>
                <ActionButton
                  variant="secondary"
                  disabled={isExportingBackup()}
                  onClick={() => void handleExportSwitchBackup()}
                >
                  <Download class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {isExportingBackup()
                      ? 'Exporting...'
                      : 'Export backup ZIP'}
                  </span>
                </ActionButton>
              </Show>
              <ActionButton
                variant="secondary"
                disabled={isExportingBackup()}
                onClick={() => setPendingSwitchAction(null)}
              >
                Cancel
              </ActionButton>
              <ActionButton
                variant="primary"
                disabled={isExportingBackup()}
                onClick={handleConfirmSwitch}
              >
                Switch storage
              </ActionButton>
            </div>
          </DialogShell>
        </ModalOverlay>
      </Show>
    </ModalOverlay>
  )
}

function StorageNoticeBox(props: {
  locale: Locale
  notices: readonly LocalizedText[]
}) {
  return (
    <div class="rounded-xl border border-th-accent/35 bg-th-accent-soft p-3.5">
      <div class="mb-1.5 flex items-center gap-1.5 text-2xs font-semibold text-th-accent-text">
        <Info class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          {getLocalizedText(props.locale, {
            en: 'Storage notices',
            ja: '保存に関するご注意',
          })}
        </span>
      </div>
      <ul class="list-disc space-y-1.5 pl-4 text-2xs leading-relaxed text-th-text">
        <For each={props.notices}>
          {(notice) => <li>{getLocalizedText(props.locale, notice)}</li>}
        </For>
      </ul>
    </div>
  )
}

function S3NoticeModal(props: { locale: Locale; onClose: () => void }) {
  useModalEscape({ onEscape: () => props.onClose() })

  return (
    <ModalOverlay zIndexClassName="z-[60]" onClose={() => props.onClose()}>
      <DialogShell
        ariaLabel="S3-compatible storage notes"
        size="md"
        scrollable
      >
        <div class="flex items-center justify-between border-b border-th-border px-5 py-3.5">
          <div class="flex items-center gap-2">
            <AlertTriangle class="h-4 w-4 text-th-warning" aria-hidden="true" />
            <h3 class="text-sm font-bold text-th-text">
              {getLocalizedText(props.locale, {
                en: 'CORS and permission notes',
                ja: 'CORS・権限設定の注意点',
              })}
            </h3>
          </div>
          <IconButton
            onClick={() => props.onClose()}
            label="Close"
            icon={<X class="h-4.5 w-4.5" aria-hidden="true" />}
          />
        </div>

        <div class="overflow-y-auto p-5 text-xs">
          <div class="space-y-2.5 rounded-xl border border-th-warning-border bg-th-warning-soft p-3.5 text-2xs leading-relaxed text-th-warning-text">
            <Show
              when={props.locale === 'ja'}
              fallback={
                <>
                  <p>
                    * Bucket CORS configuration is required (methods:{' '}
                    <code>GET, PUT, DELETE, HEAD</code>; allowed headers:{' '}
                    <code>
                      Authorization, Content-Type, If-Match, If-None-Match,
                      x-amz-*
                    </code>
                    ; exposed header: <code>ETag</code>).
                  </p>
                  <p>
                    * Because credentials are kept in your browser, we
                    recommend issuing a least-privilege policy restricted to
                    the target bucket and prefix.
                  </p>
                  <p>
                    * When using Public Read access, restrict it to a dedicated
                    bucket/prefix and do not allow <code>s3:ListBucket</code>{' '}
                    (also keep data transfer charges in mind).
                  </p>
                </>
              }
            >
              <p>
                ※ バケット側で CORS（<code>GET, PUT, DELETE, HEAD</code>
                、ヘッダ{' '}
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
            </Show>
          </div>
        </div>
      </DialogShell>
    </ModalOverlay>
  )
}

function GitLabStorageFields(props: {
  draftConfig: ByosConfig
  providerLabel: string
  isSelectedProviderAuthenticated: boolean
  onUpdateDraft: (patch: Partial<ByosConfig>) => void
  onSaveGitLabAndLogin: () => void
  onLogout: () => void
}) {
  const redirectUri = getRedirectUri()
  const gitlabUrlInputId = createUniqueId()
  const projectIdInputId = createUniqueId()
  const branchInputId = createUniqueId()
  const filePathInputId = createUniqueId()
  const clientIdInputId = createUniqueId()

  return (
    <>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            for={gitlabUrlInputId}
            class="mb-1 block font-medium text-th-text-muted"
          >
            {props.providerLabel} URL
          </label>
          <input
            id={gitlabUrlInputId}
            type="url"
            value={props.draftConfig.gitlabUrl}
            onInput={(e) =>
              props.onUpdateDraft({ gitlabUrl: e.currentTarget.value })
            }
            placeholder="https://gitlab.com"
            class={FIELD_INPUT_CLASS}
          />
        </div>
        <div>
          <label
            for={projectIdInputId}
            class="mb-1 block font-medium text-th-text-muted"
          >
            Project (ID or path)
          </label>
          <input
            id={projectIdInputId}
            type="text"
            value={props.draftConfig.projectId}
            onInput={(e) =>
              props.onUpdateDraft({ projectId: e.currentTarget.value })
            }
            placeholder="username/my-notes"
            class={FIELD_INPUT_CLASS}
          />
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            for={branchInputId}
            class="mb-1 block font-medium text-th-text-muted"
          >
            Branch
          </label>
          <input
            id={branchInputId}
            type="text"
            value={props.draftConfig.branch}
            onInput={(e) =>
              props.onUpdateDraft({ branch: e.currentTarget.value })
            }
            placeholder="main"
            class={FIELD_INPUT_CLASS}
          />
        </div>
        <div>
          <label
            for={filePathInputId}
            class="mb-1 block font-medium text-th-text-muted"
          >
            File path
          </label>
          <input
            id={filePathInputId}
            type="text"
            value={props.draftConfig.filePath}
            onInput={(e) =>
              props.onUpdateDraft({ filePath: e.currentTarget.value })
            }
            placeholder="notes.json"
            class={FIELD_INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label
          for={clientIdInputId}
          class="mb-1 block font-medium text-th-text-muted"
        >
          Client ID for app integration (edit only)
        </label>
        <input
          id={clientIdInputId}
          type="text"
          value={props.draftConfig.clientId}
          onInput={(e) =>
            props.onUpdateDraft({ clientId: e.currentTarget.value })
          }
          placeholder={`Client ID issued by ${props.providerLabel}`}
          class={FIELD_INPUT_CLASS}
        />
        <p class="mt-1 text-2xs text-th-text-muted">
          Callback URL: <code class="select-all">{redirectUri}</code>
        </p>
      </div>

      <div class="flex items-center justify-between border-t border-th-border pt-2.5">
        <span class="text-2xs text-th-text-muted">
          Login status:{' '}
          {props.isSelectedProviderAuthenticated
            ? 'Logged in (editable)'
            : 'Not logged in (read-only)'}
        </span>
        <Show
          when={props.isSelectedProviderAuthenticated}
          fallback={
            <button
              type="button"
              disabled={!props.draftConfig.clientId.trim()}
              onClick={() => props.onSaveGitLabAndLogin()}
              class="inline-flex items-center gap-1 rounded-md bg-th-accent px-2.5 py-1 font-semibold text-th-on-accent hover:bg-th-accent-hover disabled:opacity-45"
            >
              <KeyRound class="h-3 w-3" aria-hidden="true" />
              <span>Log in with {props.providerLabel}</span>
            </button>
          }
        >
          <button
            type="button"
            onClick={() => props.onLogout()}
            class="rounded-md border border-th-danger-border px-2.5 py-1 font-medium text-th-danger-text hover:bg-th-danger-soft"
          >
            Log out
          </button>
        </Show>
      </div>
    </>
  )
}

function S3StorageFields(props: {
  draftConfig: ByosConfig
  isSelectedProviderAuthenticated: boolean
  onUpdateDraft: (patch: Partial<ByosConfig>) => void
  onOpenS3Notice: () => void
  onLogout: () => void
}) {
  const hasPendingS3Keys = () =>
    props.draftConfig.s3AccessKeyId.trim().length > 0 &&
    props.draftConfig.s3SecretAccessKey.trim().length > 0

  const endpointInputId = createUniqueId()
  const regionInputId = createUniqueId()
  const bucketInputId = createUniqueId()
  const prefixInputId = createUniqueId()
  const publicUrlInputId = createUniqueId()
  const accessKeyInputId = createUniqueId()
  const secretKeyInputId = createUniqueId()

  return (
    <>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            for={endpointInputId}
            class="mb-1 block font-medium text-th-text-muted"
          >
            Endpoint URL
          </label>
          <input
            id={endpointInputId}
            type="url"
            value={props.draftConfig.s3Endpoint}
            onInput={(e) =>
              props.onUpdateDraft({ s3Endpoint: e.currentTarget.value })
            }
            placeholder="https://<account>.r2.cloudflarestorage.com"
            class={FIELD_INPUT_CLASS}
          />
        </div>
        <div>
          <label
            for={regionInputId}
            class="mb-1 block font-medium text-th-text-muted"
          >
            Region
          </label>
          <input
            id={regionInputId}
            type="text"
            value={props.draftConfig.s3Region}
            onInput={(e) =>
              props.onUpdateDraft({ s3Region: e.currentTarget.value })
            }
            placeholder="auto / ap-northeast-1"
            class={FIELD_INPUT_CLASS}
          />
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            for={bucketInputId}
            class="mb-1 block font-medium text-th-text-muted"
          >
            Bucket name
          </label>
          <input
            id={bucketInputId}
            type="text"
            value={props.draftConfig.s3Bucket}
            onInput={(e) =>
              props.onUpdateDraft({ s3Bucket: e.currentTarget.value })
            }
            placeholder="my-fragmenta-bucket"
            class={FIELD_INPUT_CLASS}
          />
        </div>
        <div>
          <label
            for={prefixInputId}
            class="mb-1 block font-medium text-th-text-muted"
          >
            Key prefix (optional)
          </label>
          <input
            id={prefixInputId}
            type="text"
            value={props.draftConfig.s3Prefix}
            onInput={(e) =>
              props.onUpdateDraft({ s3Prefix: e.currentTarget.value })
            }
            placeholder="fragmenta"
            class={FIELD_INPUT_CLASS}
          />
        </div>
      </div>

      <label class="flex cursor-pointer items-center gap-2 text-2xs text-th-text-muted">
        <input
          type="checkbox"
          checked={props.draftConfig.s3ForcePathStyle}
          onChange={(e) =>
            props.onUpdateDraft({ s3ForcePathStyle: e.currentTarget.checked })
          }
          class="rounded border-th-border"
        />
        <span>Use path-style URL (recommended for R2 / MinIO)</span>
      </label>

      <div>
        <label
          for={publicUrlInputId}
          class="mb-1 block font-medium text-th-text-muted"
        >
          Public read URL (optional, for R2.dev / CDN)
        </label>
        <input
          id={publicUrlInputId}
          type="url"
          value={props.draftConfig.s3PublicUrl}
          onInput={(e) =>
            props.onUpdateDraft({ s3PublicUrl: e.currentTarget.value })
          }
          placeholder="https://pub-xxxx.r2.dev"
          class={FIELD_INPUT_CLASS}
        />
        <p class="mt-1 text-2xs text-th-text-muted">
          When set, read-only access without keys uses this URL (without bucket name).
        </p>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            for={accessKeyInputId}
            class="mb-1 block font-medium text-th-text-muted"
          >
            Access Key ID (edit only)
          </label>
          <input
            id={accessKeyInputId}
            type="text"
            value={props.draftConfig.s3AccessKeyId}
            onInput={(e) =>
              props.onUpdateDraft({ s3AccessKeyId: e.currentTarget.value })
            }
            placeholder="Leave empty for public read-only"
            class={FIELD_INPUT_CLASS}
          />
        </div>
        <div>
          <label
            for={secretKeyInputId}
            class="mb-1 block font-medium text-th-text-muted"
          >
            Secret Access Key (edit only)
          </label>
          <input
            id={secretKeyInputId}
            type="password"
            value={props.draftConfig.s3SecretAccessKey}
            onInput={(e) =>
              props.onUpdateDraft({
                s3SecretAccessKey: e.currentTarget.value,
              })
            }
            placeholder="••••••••"
            class={FIELD_INPUT_CLASS}
          />
        </div>
      </div>

      <div class="flex items-center justify-between">
        <button
          type="button"
          onClick={() => props.onOpenS3Notice()}
          class="inline-flex items-center gap-1.5 text-2xs font-medium text-th-warning-text hover:underline"
        >
          <AlertTriangle class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>View CORS & permission notes</span>
        </button>
      </div>

      <div class="flex items-center justify-between border-t border-th-border pt-2.5">
        <span class="text-2xs text-th-text-muted">
          Auth status:{' '}
          {props.isSelectedProviderAuthenticated
            ? 'Keys configured (editable)'
            : hasPendingS3Keys()
              ? 'Unsaved (editable after saving)'
              : 'Not set (public read-only)'}
        </span>
        <Show when={props.isSelectedProviderAuthenticated}>
          <button
            type="button"
            onClick={() => props.onLogout()}
            class="rounded-md border border-th-danger-border px-2.5 py-1 font-medium text-th-danger-text hover:bg-th-danger-soft"
          >
            Remove keys
          </button>
        </Show>
      </div>
    </>
  )
}
