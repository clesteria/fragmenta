import {
  createMemo,
  createSignal,
  createUniqueId,
  Show,
  untrack,
} from 'solid-js'
import { Check } from '@lucide/solid'
import {
  assertTauriS3CredentialsForSave,
  getDefaultByosConfig,
  RemoteConflictError,
  resolveWorkspaceByosConfig,
  type ByosConfig,
  type PendingRemoteConnectDraft,
} from '../../byos'
import { resolveLocalizedErrorMessage, validateWorkspaceId } from '../../domain'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { useModalEscape, useModalSubmitShortcut } from '../../hooks'
import type { WorkspaceMeta } from '../../types'
import { DialogShell } from '../ui/DialogShell'
import { FieldInput } from '../ui/FieldInput'
import { IconButton } from '../ui/IconButton'
import { ModalHeader } from '../ui/ModalHeader'
import { ModalOverlay } from '../ui/ModalOverlay'
import { StatusBanner } from '../ui/StatusBanner'
import {
  ByosConfigSection,
  isByosConfigEqual,
  S3NoticeConfirmDialog,
  validateByosConfigUrls,
} from './ByosConfigFields'
import { ConfirmDialog } from './ConfirmDialog'

interface WorkspaceRemoteModalProps {
  locale?: Locale
  mode: 'connect' | 'edit'
  workspace?: WorkspaceMeta
  existingWorkspaces?: readonly WorkspaceMeta[]
  initialAutoSync?: boolean
  onSaveRemoteConfig?: (
    byosConfig: ByosConfig,
    autoSync: boolean,
  ) => Promise<void>
  onConnectRemoteById?: (
    input: PendingRemoteConnectDraft,
    options?: { forceOAuthRedirect?: boolean },
  ) => Promise<'connected' | 'redirecting'>
  onLoginAfterSave?: (byosConfig: ByosConfig) => Promise<void>
  onLogout?: () => void
  onClose: () => void
}

/**
 * 既存リモート Workspace への接続、および Workspace のリモート／認証設定用モーダル。
 */
export function WorkspaceRemoteModal(props: WorkspaceRemoteModalProps) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const targetIdInputId = createUniqueId()

  const initialByosConfig: ByosConfig = untrack(() => {
    if (props.mode === 'edit' && props.workspace) {
      return resolveWorkspaceByosConfig(props.workspace)
    }
    return {
      ...getDefaultByosConfig(),
      mode: 'remote',
      provider: 'gitlab',
    }
  })

  const initialAutoSync = untrack(() => props.initialAutoSync ?? true)

  const [targetId, setTargetId] = createSignal('')
  const [draftByosConfig, setDraftByosConfig] =
    createSignal<ByosConfig>(initialByosConfig)
  const [draftAutoSync, setDraftAutoSync] =
    createSignal<boolean>(initialAutoSync)
  const [formError, setFormError] = createSignal<string | null>(null)
  const [isSubmitting, setIsSubmitting] = createSignal(false)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = createSignal(false)
  const [pendingS3Config, setPendingS3Config] = createSignal<{
    targetId: string
    byosConfig: ByosConfig
    autoSync: boolean
  } | null>(null)

  const updateDraftByosConfig = (patch: Partial<ByosConfig>) => {
    setDraftByosConfig((prev) => ({ ...prev, ...patch }))
  }

  const isAutoSyncDirty = () =>
    draftByosConfig().mode === 'remote' &&
    draftByosConfig().provider === 's3' &&
    draftAutoSync() !== initialAutoSync

  const isDirty = createMemo(() =>
    props.mode === 'connect'
      ? targetId().trim().length > 0 ||
        !isByosConfigEqual(draftByosConfig(), initialByosConfig) ||
        isAutoSyncDirty()
      : !isByosConfigEqual(draftByosConfig(), initialByosConfig) ||
        isAutoSyncDirty(),
  )

  const canSubmit = () => {
    if (isSubmitting()) return false
    if (props.mode === 'connect') {
      return targetId().trim().length > 0
    }
    return isDirty()
  }

  const attemptClose = () => {
    if (isSubmitting()) return
    if (!isDirty()) {
      props.onClose()
      return
    }
    setIsConfirmingDiscard(true)
  }

  useModalEscape({ onEscape: attemptClose })

  const buildValidatedPayload = () => {
    setFormError(null)
    const byosDraft: ByosConfig =
      props.mode === 'connect'
        ? { ...draftByosConfig(), mode: 'remote' }
        : draftByosConfig()

    const trimmedTargetId = targetId().trim()
    if (props.mode === 'connect') {
      if (!trimmedTargetId) {
        setFormError(
          getLocalizedText(locale(), {
            en: 'Please enter a Target Workspace ID.',
            ja: 'Target Workspace ID を入力してください。',
          }),
        )
        return null
      }
      const duplicate = props.existingWorkspaces?.find(
        (w) => w.id === trimmedTargetId,
      )
      if (duplicate) {
        setFormError(
          getLocalizedText(locale(), {
            en: `Workspace "${duplicate.name}" already uses this ID. Delete or switch to it from the Workspaces list.`,
            ja: `この ID はすでに Workspace「${duplicate.name}」で使用されています。Workspaces 一覧から削除または切り替えてください。`,
          }),
        )
        return null
      }
      const idErr = validateWorkspaceId(
        trimmedTargetId,
        [],
        undefined,
        locale(),
      )
      if (idErr) {
        setFormError(idErr)
        return null
      }
    }

    try {
      validateByosConfigUrls(byosDraft)
      assertTauriS3CredentialsForSave(byosDraft)
    } catch (err) {
      setFormError(
        resolveLocalizedErrorMessage(err, locale(), {
          en: 'Failed to validate storage settings',
          ja: 'ストレージ設定の検証に失敗しました',
        }),
      )
      return null
    }

    const normalizedByosConfig: ByosConfig =
      import.meta.env.VITE_TAURI === 'true' && byosDraft.provider === 's3'
        ? { ...byosDraft, s3PublicUrl: '' }
        : byosDraft

    return {
      targetId: trimmedTargetId,
      byosConfig: normalizedByosConfig,
      autoSync: draftAutoSync(),
    }
  }

  const executeSubmit = async (payload: {
    targetId: string
    byosConfig: ByosConfig
    autoSync: boolean
  }) => {
    setIsSubmitting(true)
    try {
      if (props.mode === 'connect') {
        if (!props.onConnectRemoteById) {
          throw new Error('onConnectRemoteById is not configured')
        }
        const result = await props.onConnectRemoteById({
          targetId: payload.targetId,
          byosConfig: payload.byosConfig,
          autoSync: payload.autoSync,
        })
        if (result !== 'redirecting') {
          props.onClose()
        }
        return
      }
      if (!props.onSaveRemoteConfig) {
        throw new Error('onSaveRemoteConfig is not configured')
      }
      await props.onSaveRemoteConfig(payload.byosConfig, payload.autoSync)
      props.onClose()
    } catch (err) {
      if (err instanceof RemoteConflictError) {
        props.onClose()
        return
      }
      setFormError(
        resolveLocalizedErrorMessage(
          err,
          locale(),
          props.mode === 'connect'
            ? {
                en: 'Failed to connect remote workspace',
                ja: 'リモート Workspace の接続に失敗しました',
              }
            : {
                en: 'Failed to update remote settings',
                ja: 'リモート設定の更新に失敗しました',
              },
        ),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSubmit = async (e?: SubmitEvent) => {
    e?.preventDefault()
    if (!canSubmit()) return
    const payload = buildValidatedPayload()
    if (!payload) return
    const shouldConfirmS3 =
      payload.byosConfig.mode === 'remote' &&
      payload.byosConfig.provider === 's3' &&
      (props.mode === 'connect' ||
        !isByosConfigEqual(payload.byosConfig, initialByosConfig))
    if (shouldConfirmS3) {
      setPendingS3Config(payload)
      return
    }
    await executeSubmit(payload)
  }

  const handleSaveAndLoginGitLab = async () => {
    if (isSubmitting()) return
    if (props.mode === 'connect' && !props.onConnectRemoteById) return
    if (props.mode === 'edit' && !props.onLoginAfterSave) return
    const payload = buildValidatedPayload()
    if (!payload) return
    setIsSubmitting(true)
    try {
      if (props.mode === 'connect') {
        const result = await props.onConnectRemoteById!(
          {
            targetId: payload.targetId,
            byosConfig: payload.byosConfig,
            autoSync: payload.autoSync,
          },
          { forceOAuthRedirect: true },
        )
        if (result !== 'redirecting') {
          props.onClose()
        }
        return
      }
      await props.onLoginAfterSave!(payload.byosConfig)
    } catch (err) {
      setFormError(
        resolveLocalizedErrorMessage(err, locale(), {
          en: 'Failed to save workspace before sign-in',
          ja: 'ログイン前の Workspace 保存に失敗しました',
        }),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  useModalSubmitShortcut({
    enabled: () => canSubmit() && !isConfirmingDiscard(),
    onSubmit: () => void handleSubmit(),
  })

  const modalTitle = () =>
    props.mode === 'connect' ? 'Connect remote workspace' : 'Remote settings'

  return (
    <ModalOverlay onClose={attemptClose}>
      <DialogShell ariaLabel={modalTitle()} size="lg" surface="bg">
        <ModalHeader
          title={modalTitle()}
          actions={
            <IconButton
              variant="primary"
              disabled={!canSubmit()}
              active={canSubmit()}
              onClick={() => void handleSubmit()}
              label={
                props.mode === 'connect'
                  ? 'Connect remote workspace'
                  : 'Save changes'
              }
              icon={<Check class="h-4.5 w-4.5" aria-hidden="true" />}
            />
          }
          onClose={attemptClose}
          closeDisabled={isSubmitting()}
          closeTitle="Discard and close"
        />

        <form
          onSubmit={(e) => void handleSubmit(e)}
          class="max-h-[75vh] space-y-4 overflow-y-auto p-5"
        >
          <Show when={formError()}>
            <StatusBanner variant="danger" role="alert">
              {formError()}
            </StatusBanner>
          </Show>

          <ByosConfigSection
            locale={locale()}
            draftConfig={draftByosConfig()}
            allowLocal={props.mode === 'edit'}
            autoSync={draftAutoSync()}
            onAutoSyncChange={setDraftAutoSync}
            onUpdateDraft={updateDraftByosConfig}
            onSaveAndLoginGitLab={
              (props.mode === 'connect' && props.onConnectRemoteById) ||
              (props.mode === 'edit' && props.onLoginAfterSave)
                ? () => void handleSaveAndLoginGitLab()
                : undefined
            }
            onLogout={
              props.mode === 'edit' && props.onLogout
                ? () => {
                    updateDraftByosConfig(
                      import.meta.env.VITE_TAURI === 'true' &&
                        draftByosConfig().provider === 's3'
                        ? {
                            mode: 'local',
                            s3AccessKeyId: '',
                            s3SecretAccessKey: '',
                          }
                        : {
                            s3AccessKeyId: '',
                            s3SecretAccessKey: '',
                          },
                    )
                    props.onLogout?.()
                  }
                : undefined
            }
          />

          <Show when={props.mode === 'connect'}>
            <div>
              <label
                for={targetIdInputId}
                class="mb-1 block text-xs font-medium text-th-text"
              >
                Target Workspace ID <span class="text-th-danger">*</span>
              </label>
              <FieldInput
                id={targetIdInputId}
                type="text"
                value={targetId()}
                onInput={(e) => setTargetId(e.currentTarget.value)}
                placeholder="e.g. a1b2c3d4e5f6"
                autofocus
                disabled={isSubmitting()}
                maxlength={12}
                autocapitalize="off"
                autocomplete="off"
                spellcheck={false}
                class="font-mono disabled:opacity-50"
              />
              <p class="mt-1 text-2xs text-th-text-subtle">
                {getLocalizedText(locale(), {
                  en: 'Enter the 1–12 character lowercase ID (a-z, 0-9) of an existing remote workspace to connect.',
                  ja: '接続する既存のリモート Workspace の 1〜12 文字の小文字英数字（a-z, 0-9）の ID を入力してください。',
                })}
              </p>
            </div>
          </Show>
        </form>
      </DialogShell>

      <Show when={pendingS3Config()}>
        {(pending) => (
          <S3NoticeConfirmDialog
            locale={locale()}
            onConfirm={() => {
              const payload = pending()
              setPendingS3Config(null)
              void executeSubmit(payload)
            }}
            onCancel={() => setPendingS3Config(null)}
          />
        )}
      </Show>

      <Show when={isConfirmingDiscard()}>
        <ConfirmDialog
          title={getLocalizedText(locale(), {
            en: 'Discard changes?',
            ja: '変更を破棄しますか？',
          })}
          description={getLocalizedText(locale(), {
            en: 'You have unsaved Workspace changes. Closing now will discard them.',
            ja: '保存されていない Workspace の変更があります。このまま閉じると変更内容は失われます。',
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
    </ModalOverlay>
  )
}
