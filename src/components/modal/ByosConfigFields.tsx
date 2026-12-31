import { createMemo, createUniqueId, For, Show } from 'solid-js'
import { Info, KeyRound } from '@lucide/solid'
import {
  createAuthClient,
  getRedirectUri,
  getStorageProviderMeta,
  hasS3Credentials,
  resolveReusableS3Credentials,
  validateByosUrl,
  type ByosConfig,
} from '../../byos'
import {
  getStorageLocalNotices,
  STORAGE_REMOTE_NOTICES,
} from '../../domain/disclaimer'
import {
  getLocalizedText,
  type Locale,
  type LocalizedText,
} from '../../domain/i18n'
import { useModalEscape } from '../../hooks'
import { ActionButton } from '../ui/ActionButton'
import { DialogShell } from '../ui/DialogShell'
import { FIELD_INPUT_CLASS } from '../ui/FieldInput'
import { ModalOverlay } from '../ui/ModalOverlay'
import { SelectField, type SelectFieldOption } from '../ui/SelectField'

export type StorageTargetValue = 'local' | ByosConfig['provider']

export function isByosConfigEqual(a: ByosConfig, b: ByosConfig): boolean {
  return (
    a.mode === b.mode &&
    a.provider === b.provider &&
    a.gitlabUrl === b.gitlabUrl &&
    a.projectId === b.projectId &&
    a.branch === b.branch &&
    a.clientId === b.clientId &&
    a.s3Endpoint === b.s3Endpoint &&
    a.s3Region === b.s3Region &&
    a.s3Bucket === b.s3Bucket &&
    a.s3AccessKeyId === b.s3AccessKeyId &&
    a.s3SecretAccessKey === b.s3SecretAccessKey &&
    a.s3ForcePathStyle === b.s3ForcePathStyle &&
    a.s3PublicUrl === b.s3PublicUrl
  )
}

export function validateByosConfigUrls(draft: ByosConfig): void {
  const gitlabRaw = draft.gitlabUrl.trim().replace(/\/+$/, '')
  if (gitlabRaw) {
    validateByosUrl(gitlabRaw, { label: 'GitLab URL' })
  }
  validateByosUrl(draft.s3Endpoint, {
    allowEmpty: true,
    label: 'S3 Endpoint URL',
  })
  if (import.meta.env.VITE_TAURI !== 'true') {
    validateByosUrl(draft.s3PublicUrl, {
      allowEmpty: true,
      label: { en: 'Public read URL', ja: '公開閲覧用 URL' },
    })
  }
}

export interface ByosConfigSectionProps {
  locale: Locale
  draftConfig: ByosConfig
  onUpdateDraft: (patch: Partial<ByosConfig>) => void
  onSaveAndLoginGitLab?: () => void
  onLogout?: () => void
  /** Local 選択肢を表示するか（既定: true） */
  allowLocal?: boolean
  /** S3 自動同期設定（リモート設定モーダル用） */
  autoSync?: boolean
  onAutoSyncChange?: (enabled: boolean) => void
}

/**
 * ワークスペース作成・編集モーダル内に埋め込むデータストア接続設定セクション。
 */
export function ByosConfigSection(props: ByosConfigSectionProps) {
  const selectId = createUniqueId()
  const allowLocal = () => props.allowLocal ?? true
  const selectedTarget = (): StorageTargetValue =>
    allowLocal() && props.draftConfig.mode === 'local'
      ? 'local'
      : props.draftConfig.provider
  const storageOptions = createMemo<
    readonly SelectFieldOption<StorageTargetValue>[]
  >(() => [
    ...(allowLocal() ? [{ value: 'local' as const, label: 'Local' }] : []),
    { value: 'gitlab' as const, label: 'GitLab' },
    { value: 's3' as const, label: 'S3-compatible' },
  ])

  const providerMeta = () => getStorageProviderMeta(props.draftConfig.provider)

  const isAuthenticatedForDraft = () => {
    const draft = props.draftConfig
    if (draft.mode !== 'remote') return false
    if (draft.provider === 's3') {
      return hasS3Credentials(resolveReusableS3Credentials(draft))
    }
    return createAuthClient('gitlab').loadSession(draft) !== null
  }

  return (
    <div class="space-y-3 border-t border-th-border pt-3">
      <div>
        <label
          for={selectId}
          class="mb-1 block text-xs font-medium text-th-text-muted"
        >
          Storage
        </label>
        <SelectField
          id={selectId}
          value={selectedTarget()}
          options={storageOptions()}
          onChange={(next) => {
            if (next === 'local') {
              props.onUpdateDraft({ mode: 'local' })
            } else {
              props.onUpdateDraft({ mode: 'remote', provider: next })
            }
          }}
        />
      </div>

      <Show
        when={props.draftConfig.mode === 'remote'}
        fallback={
          <StorageNoticeBox
            locale={props.locale}
            notices={getStorageLocalNotices()}
          />
        }
      >
        <div class="space-y-3 text-xs">
          <Show
            when={props.draftConfig.provider === 'gitlab'}
            fallback={
              <S3StorageFields
                draftConfig={props.draftConfig}
                isSelectedProviderAuthenticated={isAuthenticatedForDraft()}
                onUpdateDraft={props.onUpdateDraft}
                onLogout={props.onLogout}
                autoSync={props.autoSync}
                onAutoSyncChange={props.onAutoSyncChange}
              />
            }
          >
            <GitLabStorageFields
              draftConfig={props.draftConfig}
              providerLabel={providerMeta().label}
              isSelectedProviderAuthenticated={isAuthenticatedForDraft()}
              onUpdateDraft={props.onUpdateDraft}
              onSaveGitLabAndLogin={props.onSaveAndLoginGitLab}
              onLogout={props.onLogout}
            />
          </Show>

          <StorageNoticeBox
            locale={props.locale}
            notices={STORAGE_REMOTE_NOTICES}
          />
        </div>
      </Show>
    </div>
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

export function S3NoticeConfirmDialog(props: {
  locale: Locale
  onConfirm: () => void
  onCancel: () => void
}) {
  const isTauri = import.meta.env.VITE_TAURI === 'true'
  useModalEscape({ onEscape: () => props.onCancel() })

  return (
    <ModalOverlay onClose={() => props.onCancel()}>
      <DialogShell
        ariaLabel="Confirm S3-compatible storage notes"
        size="md"
        surface="surface"
        padding
      >
        <h3 class="text-sm font-bold text-th-text">
          {getLocalizedText(props.locale, {
            en: 'Review S3-compatible storage notes',
            ja: 'S3 互換ストレージ設定の注意点',
          })}
        </h3>
        <ul class="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-th-text-muted">
          <Show
            when={props.locale === 'ja'}
            fallback={
              <>
                <Show when={!isTauri}>
                  <li>
                    Bucket CORS configuration is required (methods:{' '}
                    <code>GET, PUT, DELETE, HEAD</code>; allowed headers:{' '}
                    <code>
                      Authorization, Content-Type, If-Match, If-None-Match,
                      x-amz-*
                    </code>
                    ; exposed header: <code>ETag</code>).
                  </li>
                </Show>
                <Show
                  when={isTauri}
                  fallback={
                    <li>
                      Because credentials are kept in your browser, we recommend
                      issuing a least-privilege policy restricted to the target
                      bucket and prefix.
                    </li>
                  }
                >
                  <li>
                    Because credentials are saved locally in your app data
                    directory (<code>credentials.json</code>), we recommend
                    issuing a least-privilege policy restricted to the target
                    bucket and prefix.
                  </li>
                </Show>
                <Show when={!isTauri}>
                  <li>
                    When using Public Read access, restrict it to a dedicated
                    bucket/prefix and do not allow <code>s3:ListBucket</code>{' '}
                    (also keep data transfer charges in mind).
                  </li>
                </Show>
              </>
            }
          >
            <Show when={!isTauri}>
              <li>
                バケット側で CORS（<code>GET, PUT, DELETE, HEAD</code>、ヘッダ{' '}
                <code>
                  Authorization, Content-Type, If-Match, If-None-Match, x-amz-*
                </code>
                、公開ヘッダ <code>ETag</code>）の設定が必要。
              </li>
            </Show>
            <Show
              when={isTauri}
              fallback={
                <li>
                  キーはブラウザ内に保持されるため、対象バケット／プレフィックスのみに絞った最小権限ポリシーの発行を推奨する。
                </li>
              }
            >
              <li>
                キーはローカルのアプリデータ領域（
                <code>credentials.json</code>
                ）に保存されるため、対象バケット／プレフィックスのみに絞った最小権限ポリシーの発行を推奨する。
              </li>
            </Show>
            <Show when={!isTauri}>
              <li>
                公開閲覧（Public
                Read）を使う場合は専用バケット／プレフィックス限定とし、
                <code>s3:ListBucket</code>{' '}
                は許可しないこと（転送料課金にも留意）。
              </li>
            </Show>
          </Show>
        </ul>

        <div class="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <ActionButton variant="secondary" onClick={() => props.onCancel()}>
            Cancel
          </ActionButton>
          <ActionButton variant="primary" onClick={() => props.onConfirm()}>
            Confirm
          </ActionButton>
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
  onSaveGitLabAndLogin?: () => void
  onLogout?: () => void
}) {
  const redirectUri = getRedirectUri()
  const gitlabUrlInputId = createUniqueId()
  const projectIdInputId = createUniqueId()
  const branchInputId = createUniqueId()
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
            placeholder="e.g. username/my-notes"
            class={FIELD_INPUT_CLASS}
          />
        </div>
      </div>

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
            <Show when={props.onSaveGitLabAndLogin}>
              <button
                type="button"
                disabled={!props.draftConfig.clientId.trim()}
                onClick={() => props.onSaveGitLabAndLogin?.()}
                class="inline-flex items-center gap-1 rounded-md bg-th-accent px-2.5 py-1 font-semibold text-th-on-accent hover:bg-th-accent-hover disabled:opacity-45"
              >
                <KeyRound class="h-3 w-3" aria-hidden="true" />
                <span>Log in with {props.providerLabel}</span>
              </button>
            </Show>
          }
        >
          <Show when={props.onLogout}>
            <button
              type="button"
              onClick={() => props.onLogout?.()}
              class="rounded-md border border-th-danger-border px-2.5 py-1 font-medium text-th-danger-text hover:bg-th-danger-soft"
            >
              Log out
            </button>
          </Show>
        </Show>
      </div>
    </>
  )
}

function S3StorageFields(props: {
  draftConfig: ByosConfig
  isSelectedProviderAuthenticated: boolean
  onUpdateDraft: (patch: Partial<ByosConfig>) => void
  onLogout?: () => void
  autoSync?: boolean
  onAutoSyncChange?: (enabled: boolean) => void
}) {
  const isTauri = import.meta.env.VITE_TAURI === 'true'
  const hasPendingS3Keys = () =>
    props.draftConfig.s3AccessKeyId.trim().length > 0 &&
    props.draftConfig.s3SecretAccessKey.trim().length > 0

  const endpointInputId = createUniqueId()
  const regionInputId = createUniqueId()
  const bucketInputId = createUniqueId()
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
            placeholder="e.g. https://<account>.r2.cloudflarestorage.com"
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
          placeholder="e.g. my-fragmenta-bucket"
          class={FIELD_INPUT_CLASS}
        />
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

      <Show when={props.onAutoSyncChange}>
        <label class="flex cursor-pointer items-center gap-2 text-2xs text-th-text-muted">
          <input
            type="checkbox"
            checked={props.autoSync ?? true}
            onChange={(e) => props.onAutoSyncChange?.(e.currentTarget.checked)}
            class="rounded border-th-border"
          />
          <span>Auto sync</span>
        </label>
      </Show>

      <Show when={!isTauri}>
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
            placeholder="e.g. https://pub-xxxx.r2.dev"
            class={FIELD_INPUT_CLASS}
          />
          <p class="mt-1 text-2xs text-th-text-muted">
            When set, read-only access without keys uses this URL (without
            bucket name).
          </p>
        </div>
      </Show>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            for={accessKeyInputId}
            class="mb-1 block font-medium text-th-text-muted"
          >
            {isTauri ? 'Access Key ID' : 'Access Key ID (edit only)'}
          </label>
          <input
            id={accessKeyInputId}
            type="text"
            value={props.draftConfig.s3AccessKeyId}
            onInput={(e) =>
              props.onUpdateDraft({ s3AccessKeyId: e.currentTarget.value })
            }
            placeholder={
              isTauri ? 'Access Key ID' : 'Leave empty for public read-only'
            }
            class={FIELD_INPUT_CLASS}
          />
        </div>
        <div>
          <label
            for={secretKeyInputId}
            class="mb-1 block font-medium text-th-text-muted"
          >
            {isTauri ? 'Secret Access Key' : 'Secret Access Key (edit only)'}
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

      <div class="flex items-center justify-between border-t border-th-border pt-2.5">
        <span class="text-2xs text-th-text-muted">
          Auth status:{' '}
          {props.isSelectedProviderAuthenticated
            ? 'Keys configured (editable)'
            : hasPendingS3Keys()
              ? 'Unsaved (editable after saving)'
              : isTauri
                ? 'Not set (keys required)'
                : 'Not set (public read-only)'}
        </span>
        <Show when={props.isSelectedProviderAuthenticated && props.onLogout}>
          <button
            type="button"
            onClick={() => props.onLogout?.()}
            class="rounded-md border border-th-danger-border px-2.5 py-1 font-medium text-th-danger-text hover:bg-th-danger-soft"
          >
            Remove keys
          </button>
        </Show>
      </div>
    </>
  )
}
