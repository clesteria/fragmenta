import { createSignal, createUniqueId, Show, untrack } from 'solid-js'
import { KeyRound } from '@lucide/solid'
import { getStorageProviderMeta, type ByosConfig } from '../../byos'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { useModalEscape } from '../../hooks'
import { ActionButton } from '../ui/ActionButton'
import { DialogShell } from '../ui/DialogShell'
import { FIELD_INPUT_CLASS } from '../ui/FieldInput'
import { ModalHeader } from '../ui/ModalHeader'
import { ModalOverlay } from '../ui/ModalOverlay'
import { StatusBanner } from '../ui/StatusBanner'

export interface PublicAuthModalProps {
  locale?: Locale
  config: ByosConfig
  isAuthenticated: boolean
  onSaveByosConfig: (nextConfig: ByosConfig) => void
  onLogin: () => void
  onLogout: () => void
  onClose: () => void
}

/**
 * 公開リードオンリー状態から編集モードへ移行するための認証モーダル。
 */
export function PublicAuthModal(props: PublicAuthModalProps) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const [accessKeyId, setAccessKeyId] = createSignal(
    untrack(() => props.config.s3AccessKeyId),
  )
  const [secretAccessKey, setSecretAccessKey] = createSignal(
    untrack(() => props.config.s3SecretAccessKey),
  )
  const [clientId, setClientId] = createSignal(
    untrack(() => props.config.clientId),
  )
  const [error, setError] = createSignal<string | null>(null)

  const accessKeyInputId = createUniqueId()
  const secretKeyInputId = createUniqueId()
  const clientIdInputId = createUniqueId()

  useModalEscape({ onEscape: () => props.onClose() })

  const providerMeta = () => getStorageProviderMeta(props.config.provider)

  const handleSubmitS3 = (e: SubmitEvent) => {
    e.preventDefault()
    const ak = accessKeyId().trim()
    const sk = secretAccessKey().trim()
    if (!ak || !sk) {
      setError(
        getLocalizedText(locale(), {
          en: 'Please enter both Access Key ID and Secret Access Key',
          ja: 'Access Key ID と Secret Access Key の両方を入力してください',
        }),
      )
      return
    }
    setError(null)
    props.onSaveByosConfig({
      ...props.config,
      s3AccessKeyId: ak,
      s3SecretAccessKey: sk,
    })
    props.onClose()
  }

  const handleLoginGitLab = () => {
    const cid = clientId().trim()
    if (!cid) {
      setError(
        getLocalizedText(locale(), {
          en: 'Please enter an OAuth Client ID',
          ja: 'OAuth Client ID を入力してください',
        }),
      )
      return
    }
    setError(null)
    if (cid !== props.config.clientId) {
      props.onSaveByosConfig({
        ...props.config,
        clientId: cid,
      })
    }
    props.onLogin()
  }

  return (
    <ModalOverlay onClose={() => props.onClose()}>
      <DialogShell ariaLabel="Authenticate for editing" size="sm" scrollable>
        <ModalHeader
          title="Authenticate to edit"
          onClose={() => props.onClose()}
        />

        <div class="space-y-4 overflow-y-auto p-5 text-xs">
          <p class="leading-relaxed text-th-text-muted">
            {getLocalizedText(locale(), {
              en: 'This workspace is currently in read-only mode. Enter credentials for the connected storage to switch to edit mode.',
              ja: '現在この Workspace は閲覧専用です。編集モードへ切り替えるには接続先データストアの認証情報を入力してください。',
            })}
          </p>

          <div class="rounded-lg border border-th-border bg-th-bg px-3 py-2 text-2xs text-th-text-muted">
            <div class="font-semibold text-th-text">{providerMeta().label}</div>
            <Show
              when={props.config.provider === 'gitlab'}
              fallback={
                <div class="mt-0.5 truncate font-mono">
                  {props.config.s3Bucket ||
                    props.config.s3PublicUrl ||
                    props.config.s3Endpoint}
                </div>
              }
            >
              <div class="mt-0.5 truncate font-mono">
                {props.config.gitlabUrl} / {props.config.projectId} (
                {props.config.branch})
              </div>
            </Show>
          </div>

          <Show when={error()}>
            {(err) => (
              <StatusBanner variant="danger" class="text-2xs">
                {err()}
              </StatusBanner>
            )}
          </Show>

          <Show
            when={props.config.provider === 's3'}
            fallback={
              <div class="space-y-3">
                <div>
                  <label
                    for={clientIdInputId}
                    class="mb-1 block font-medium text-th-text-muted"
                  >
                    OAuth Client ID
                  </label>
                  <input
                    id={clientIdInputId}
                    type="text"
                    value={clientId()}
                    onInput={(e) => setClientId(e.currentTarget.value)}
                    placeholder="Client ID"
                    class={FIELD_INPUT_CLASS}
                  />
                </div>
                <div class="flex justify-end gap-2 pt-1">
                  <ActionButton
                    variant="secondary"
                    onClick={() => props.onClose()}
                  >
                    Cancel
                  </ActionButton>
                  <Show
                    when={props.isAuthenticated}
                    fallback={
                      <ActionButton
                        variant="primary"
                        onClick={handleLoginGitLab}
                      >
                        <KeyRound class="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Log in with {providerMeta().label}</span>
                      </ActionButton>
                    }
                  >
                    <ActionButton
                      variant="danger"
                      onClick={() => {
                        props.onLogout()
                        props.onClose()
                      }}
                    >
                      Log out
                    </ActionButton>
                  </Show>
                </div>
              </div>
            }
          >
            <form onSubmit={handleSubmitS3} class="space-y-3">
              <div>
                <label
                  for={accessKeyInputId}
                  class="mb-1 block font-medium text-th-text-muted"
                >
                  Access Key ID
                </label>
                <input
                  id={accessKeyInputId}
                  type="text"
                  value={accessKeyId()}
                  onInput={(e) => setAccessKeyId(e.currentTarget.value)}
                  placeholder="Access Key ID"
                  autofocus
                  class={FIELD_INPUT_CLASS}
                />
              </div>
              <div>
                <label
                  for={secretKeyInputId}
                  class="mb-1 block font-medium text-th-text-muted"
                >
                  Secret Access Key
                </label>
                <input
                  id={secretKeyInputId}
                  type="password"
                  value={secretAccessKey()}
                  onInput={(e) => setSecretAccessKey(e.currentTarget.value)}
                  placeholder="••••••••"
                  class={FIELD_INPUT_CLASS}
                />
              </div>
              <div class="flex justify-end gap-2 pt-1">
                <ActionButton
                  variant="secondary"
                  onClick={() => props.onClose()}
                >
                  Cancel
                </ActionButton>
                <ActionButton type="submit" variant="primary">
                  <KeyRound class="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unlock editing</span>
                </ActionButton>
              </div>
            </form>
          </Show>
        </div>
      </DialogShell>
    </ModalOverlay>
  )
}
