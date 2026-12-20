import {
  createMemo,
  createSignal,
  createUniqueId,
  For,
  Show,
  untrack,
} from 'solid-js'
import { Check } from 'lucide-solid'
import {
  getLocalDefaultByosConfig,
  RemoteConflictError,
  resolveWorkspaceByosConfig,
  type ByosConfig,
  type PendingRemoteConnectDraft,
} from '../../byos'
import {
  DEFAULT_FOCUS_NOTE_DATE_FORMAT,
  DEFAULT_NOTE_DATE_FORMAT,
  formatNoteDate,
  resolveLocalizedErrorMessage,
  validateNoteDateFormat,
  validateWorkspaceId,
} from '../../domain'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { useModalEscape, useModalSubmitShortcut } from '../../hooks'
import type { NoteSortBy, WorkspaceIconKey, WorkspaceMeta } from '../../types'
import { DialogShell } from '../ui/DialogShell'
import { IconButton } from '../ui/IconButton'
import { ModalHeader } from '../ui/ModalHeader'
import { ModalOverlay } from '../ui/ModalOverlay'
import { WORKSPACE_ICONS } from '../workspaceIconOptions'
import { WorkspaceIcon } from '../workspaceIcons'
import {
  ByosConfigSection,
  isByosConfigEqual,
  S3NoticeConfirmDialog,
  validateByosConfigUrls,
} from './ByosConfigFields'
import { ConfirmDialog } from './ConfirmDialog'

interface WorkspaceEditModalProps {
  locale?: Locale
  mode: 'create' | 'edit'
  workspace?: WorkspaceMeta
  existingWorkspaces?: readonly WorkspaceMeta[]
  onSubmit: (input: {
    name: string
    id: string
    icon: WorkspaceIconKey
    showNoteDate?: boolean
    noteDateFormat?: string
    focusNoteDateFormat?: string
    readOnlySortBy?: NoteSortBy
    byosConfig: ByosConfig
  }) => Promise<void>
  onConnectRemoteById?: (
    input: PendingRemoteConnectDraft,
    options?: { forceOAuthRedirect?: boolean },
  ) => Promise<'connected' | 'missing' | 'redirecting'>
  onLoginAfterSave?: (input: {
    name: string
    id: string
    icon: WorkspaceIconKey
    showNoteDate?: boolean
    noteDateFormat?: string
    focusNoteDateFormat?: string
    readOnlySortBy?: NoteSortBy
    byosConfig: ByosConfig
  }) => Promise<void>
  onLogout?: () => void
  onClose: () => void
}

type DateDisplayChoice = 'default' | 'show' | 'hide'

const READONLY_SORT_OPTIONS: Array<{ value: NoteSortBy | ''; label: string }> =
  [
    { value: '', label: 'Follow preferences (default)' },
    { value: 'custom', label: 'Custom' },
    { value: 'updated_at_desc', label: 'Updated (newest)' },
    { value: 'updated_at_asc', label: 'Updated (oldest)' },
    { value: 'created_at_desc', label: 'Created (newest)' },
    { value: 'created_at_asc', label: 'Created (oldest)' },
  ]

/**
 * ワークスペースの新規作成・編集用モーダル。
 */
export function WorkspaceEditModal(props: WorkspaceEditModalProps) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const nameInputId = createUniqueId()
  const targetIdInputId = createUniqueId()
  const dateModeSelectId = createUniqueId()
  const dateFormatInputId = createUniqueId()
  const focusDateFormatInputId = createUniqueId()
  const readOnlySortSelectId = createUniqueId()
  const initialName = untrack(() =>
    props.mode === 'edit' && props.workspace ? props.workspace.name : '',
  )
  const initialId = untrack(() =>
    props.mode === 'edit' && props.workspace ? props.workspace.id : '',
  )
  const initialIcon: WorkspaceIconKey = untrack(() => {
    if (
      props.mode === 'edit' &&
      props.workspace?.icon &&
      WORKSPACE_ICONS.some((item) => item.id === props.workspace!.icon)
    ) {
      return props.workspace.icon as WorkspaceIconKey
    }
    return 'sticky-note'
  })

  const initialDateMode: DateDisplayChoice = untrack(() =>
    props.mode === 'edit' && props.workspace
      ? props.workspace.showNoteDate === true
        ? 'show'
        : props.workspace.showNoteDate === false
          ? 'hide'
          : 'default'
      : 'default',
  )
  const initialDateFormat = untrack(() =>
    props.mode === 'edit' && props.workspace?.noteDateFormat
      ? props.workspace.noteDateFormat
      : '',
  )
  const initialFocusDateFormat = untrack(() =>
    props.mode === 'edit' && props.workspace?.focusNoteDateFormat
      ? props.workspace.focusNoteDateFormat
      : '',
  )
  const initialReadOnlySortBy: NoteSortBy | '' = untrack(() =>
    props.mode === 'edit' && props.workspace?.readOnlySortBy
      ? props.workspace.readOnlySortBy
      : '',
  )
  const initialByosConfig: ByosConfig = untrack(() =>
    props.mode === 'edit' && props.workspace
      ? resolveWorkspaceByosConfig(props.workspace)
      : getLocalDefaultByosConfig(),
  )

  const [name, setName] = createSignal(initialName)
  const [targetId, setTargetId] = createSignal(initialId)
  const [icon, setIcon] = createSignal<WorkspaceIconKey>(initialIcon)
  const [dateMode, setDateMode] =
    createSignal<DateDisplayChoice>(initialDateMode)
  const [dateFormat, setDateFormat] = createSignal(initialDateFormat)
  const [focusDateFormat, setFocusDateFormat] = createSignal(
    initialFocusDateFormat,
  )
  const [readOnlySortBy, setReadOnlySortBy] = createSignal<NoteSortBy | ''>(
    initialReadOnlySortBy,
  )
  const [draftByosConfig, setDraftByosConfig] =
    createSignal<ByosConfig>(initialByosConfig)
  const [formError, setFormError] = createSignal<string | null>(null)
  const [isSubmitting, setIsSubmitting] = createSignal(false)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = createSignal(false)
  const [pendingS3ConfirmInput, setPendingS3ConfirmInput] = createSignal<{
    name: string
    id: string
    icon: WorkspaceIconKey
    showNoteDate?: boolean
    noteDateFormat?: string
    focusNoteDateFormat?: string
    readOnlySortBy?: NoteSortBy
    byosConfig: ByosConfig
  } | null>(null)

  const updateDraftByosConfig = (patch: Partial<ByosConfig>) => {
    setDraftByosConfig((prev) => ({ ...prev, ...patch }))
  }

  const isDirty = createMemo(
    () =>
      name() !== initialName ||
      (props.mode === 'create' && targetId().trim().length > 0) ||
      icon() !== initialIcon ||
      dateMode() !== initialDateMode ||
      dateFormat() !== initialDateFormat ||
      focusDateFormat() !== initialFocusDateFormat ||
      readOnlySortBy() !== initialReadOnlySortBy ||
      !isByosConfigEqual(draftByosConfig(), initialByosConfig),
  )
  const canSubmit = () =>
    isDirty() && !isSubmitting() && name().trim().length > 0

  const attemptClose = () => {
    if (isSubmitting()) return
    if (!isDirty()) {
      props.onClose()
      return
    }
    setIsConfirmingDiscard(true)
  }

  useModalEscape({ onEscape: attemptClose })

  const buildValidatedInput = () => {
    setFormError(null)
    const trimmedName = name().trim()
    if (!trimmedName) {
      setFormError(
        getLocalizedText(locale(), {
          en: 'Please enter a workspace name',
          ja: 'ワークスペース名を入力してください',
        }),
      )
      return null
    }
    const byosDraft = draftByosConfig()
    const rawTargetId = props.mode === 'create' ? targetId().trim() : initialId
    if (
      props.mode === 'create' &&
      byosDraft.mode === 'remote' &&
      rawTargetId.length > 0
    ) {
      const duplicate = props.existingWorkspaces?.find(
        (w) => w.id === rawTargetId,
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
      const idErr = validateWorkspaceId(rawTargetId, [], undefined, locale())
      if (idErr) {
        setFormError(idErr)
        return null
      }
    }
    const trimmedId =
      props.mode === 'create' && byosDraft.mode !== 'remote' ? '' : rawTargetId

    const trimmedDateFormat = dateFormat().trim()
    if (trimmedDateFormat) {
      const formatErr = validateNoteDateFormat(trimmedDateFormat, locale())
      if (formatErr) {
        setFormError(formatErr)
        return null
      }
    }

    const trimmedFocusDateFormat = focusDateFormat().trim()
    if (trimmedFocusDateFormat) {
      const formatErr = validateNoteDateFormat(trimmedFocusDateFormat, locale())
      if (formatErr) {
        setFormError(formatErr)
        return null
      }
    }

    try {
      validateByosConfigUrls(byosDraft)
    } catch (err) {
      setFormError(
        resolveLocalizedErrorMessage(err, locale(), {
          en: 'Failed to validate storage settings',
          ja: 'ストレージ設定の検証に失敗しました',
        }),
      )
      return null
    }

    return {
      name: trimmedName,
      id: trimmedId,
      icon: icon(),
      showNoteDate:
        dateMode() === 'show'
          ? true
          : dateMode() === 'hide'
            ? false
            : undefined,
      noteDateFormat: trimmedDateFormat || undefined,
      focusNoteDateFormat: trimmedFocusDateFormat || undefined,
      readOnlySortBy: readOnlySortBy() || undefined,
      byosConfig: byosDraft,
    }
  }

  const executeSubmit = async (payload: {
    name: string
    id: string
    icon: WorkspaceIconKey
    showNoteDate?: boolean
    noteDateFormat?: string
    focusNoteDateFormat?: string
    readOnlySortBy?: NoteSortBy
    byosConfig: ByosConfig
  }) => {
    setIsSubmitting(true)
    try {
      if (
        props.mode === 'create' &&
        payload.byosConfig.mode === 'remote' &&
        payload.id.length > 0 &&
        props.onConnectRemoteById
      ) {
        const result = await props.onConnectRemoteById({
          targetId: payload.id,
          name: payload.name,
          icon: payload.icon,
          showNoteDate: payload.showNoteDate,
          noteDateFormat: payload.noteDateFormat,
          focusNoteDateFormat: payload.focusNoteDateFormat,
          readOnlySortBy: payload.readOnlySortBy,
          byosConfig: payload.byosConfig,
        })
        if (result !== 'redirecting') {
          props.onClose()
        }
        return
      }
      await props.onSubmit(payload)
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
          props.mode === 'create'
            ? {
                en: 'Failed to create workspace',
                ja: 'ワークスペースの作成に失敗しました',
              }
            : {
                en: 'Failed to update workspace',
                ja: 'ワークスペースの更新に失敗しました',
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
    const payload = buildValidatedInput()
    if (!payload) return
    if (
      payload.byosConfig.mode === 'remote' &&
      payload.byosConfig.provider === 's3' &&
      !isByosConfigEqual(payload.byosConfig, initialByosConfig)
    ) {
      setPendingS3ConfirmInput(payload)
      return
    }
    await executeSubmit(payload)
  }

  const handleSaveAndLoginGitLab = async () => {
    if (
      (!props.onLoginAfterSave && !props.onConnectRemoteById) ||
      isSubmitting()
    )
      return
    const payload = buildValidatedInput()
    if (!payload) return
    setIsSubmitting(true)
    try {
      if (
        props.mode === 'create' &&
        payload.byosConfig.mode === 'remote' &&
        payload.id.length > 0 &&
        props.onConnectRemoteById
      ) {
        const result = await props.onConnectRemoteById(
          {
            targetId: payload.id,
            name: payload.name,
            icon: payload.icon,
            showNoteDate: payload.showNoteDate,
            noteDateFormat: payload.noteDateFormat,
            focusNoteDateFormat: payload.focusNoteDateFormat,
            readOnlySortBy: payload.readOnlySortBy,
            byosConfig: payload.byosConfig,
          },
          { forceOAuthRedirect: true },
        )
        if (result !== 'redirecting') {
          props.onClose()
        }
        return
      }
      if (!props.onLoginAfterSave) return
      await props.onLoginAfterSave(payload)
    } catch (err) {
      setFormError(
        resolveLocalizedErrorMessage(err, locale(), {
          en: 'Failed to save workspace before sign-in',
          ja: 'ログイン前のワークスペース保存に失敗しました',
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

  return (
    <ModalOverlay onClose={attemptClose}>
      <DialogShell
        ariaLabel={
          props.mode === 'create' ? 'Create workspace' : 'Edit workspace'
        }
        size="lg"
        surface="bg"
      >
        <ModalHeader
          title={
            props.mode === 'create' ? 'Create workspace' : 'Edit workspace'
          }
          actions={
            <IconButton
              variant="primary"
              disabled={!canSubmit()}
              active={canSubmit()}
              onClick={() => void handleSubmit()}
              label={
                props.mode === 'create' ? 'Create workspace' : 'Save changes'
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
            <div class="rounded-lg border border-th-danger-border bg-th-danger-soft px-3 py-2 text-xs text-th-danger-text">
              {formError()}
            </div>
          </Show>

          <div>
            <label
              for={nameInputId}
              class="mb-1 block text-xs font-medium text-th-text"
            >
              Workspace name <span class="text-th-danger">*</span>
            </label>
            <input
              id={nameInputId}
              type="text"
              value={name()}
              onInput={(e) => setName(e.currentTarget.value)}
              placeholder="e.g. Design notes"
              autofocus
              disabled={isSubmitting()}
              class="w-full rounded-lg border border-th-border bg-th-surface px-3 py-1.5 text-base text-th-text placeholder:text-th-text-subtle focus:border-th-accent focus:outline-none md:text-sm"
            />
          </div>

          <div>
            <span class="mb-1.5 block text-2xs font-medium text-th-text-muted">
              Icon
            </span>
            <div class="flex flex-wrap gap-1.5">
              <For each={WORKSPACE_ICONS}>
                {(item) => {
                  const selected = () => icon() === item.id
                  return (
                    <button
                      type="button"
                      disabled={isSubmitting()}
                      onClick={() => setIcon(item.id)}
                      title={item.label}
                      aria-label={item.ariaLabel}
                      aria-pressed={selected()}
                      class={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                        selected()
                          ? 'border-th-accent bg-th-accent/12 text-th-accent'
                          : 'border-th-border bg-th-surface text-th-text-muted hover:bg-th-surface-hover hover:text-th-text'
                      }`}
                    >
                      <WorkspaceIcon icon={item.id} class="h-4 w-4" />
                    </button>
                  )
                }}
              </For>
            </div>
          </div>

          <div class="space-y-3 border-t border-th-border pt-3">
            <span class="block text-2xs font-semibold text-th-text-muted">
              Display & read-only settings
            </span>

            <div>
              <label
                for={dateModeSelectId}
                class="mb-1 block text-xs font-medium text-th-text"
              >
                Show card creation date
              </label>
              <select
                id={dateModeSelectId}
                value={dateMode()}
                onChange={(e) =>
                  setDateMode(e.currentTarget.value as DateDisplayChoice)
                }
                disabled={isSubmitting()}
                class="w-full rounded-lg border border-th-border bg-th-surface px-3 py-1.5 text-xs text-th-text focus:border-th-accent focus:outline-none"
              >
                <option value="default" selected={dateMode() === 'default'}>
                  Follow preferences (default)
                </option>
                <option value="show" selected={dateMode() === 'show'}>
                  Show
                </option>
                <option value="hide" selected={dateMode() === 'hide'}>
                  Hide
                </option>
              </select>
            </div>

            <div>
              <label
                for={dateFormatInputId}
                class="mb-1 block text-xs font-medium text-th-text"
              >
                Date format (leave empty to follow preferences)
              </label>
              <input
                id={dateFormatInputId}
                type="text"
                value={dateFormat()}
                onInput={(e) => setDateFormat(e.currentTarget.value)}
                placeholder={`e.g. ${DEFAULT_NOTE_DATE_FORMAT}`}
                disabled={isSubmitting() || dateMode() === 'hide'}
                class="w-full rounded-lg border border-th-border bg-th-surface px-3 py-1.5 font-mono text-base text-th-text placeholder:text-th-text-subtle focus:border-th-accent focus:outline-none disabled:opacity-50 md:text-xs"
              />
              <Show
                when={dateMode() !== 'hide' && dateFormat().trim().length > 0}
              >
                <p class="mt-1 text-2xs text-th-text-subtle">
                  {validateNoteDateFormat(dateFormat()) === null
                    ? `Preview: ${formatNoteDate('2026-01-15T09:30:00.000Z', dateFormat())}`
                    : validateNoteDateFormat(dateFormat())}
                </p>
              </Show>
            </div>

            <div>
              <label
                for={focusDateFormatInputId}
                class="mb-1 block text-xs font-medium text-th-text"
              >
                Focus view date format (leave empty to follow preferences)
              </label>
              <input
                id={focusDateFormatInputId}
                type="text"
                value={focusDateFormat()}
                onInput={(e) => setFocusDateFormat(e.currentTarget.value)}
                placeholder={`e.g. ${DEFAULT_FOCUS_NOTE_DATE_FORMAT}`}
                disabled={isSubmitting() || dateMode() === 'hide'}
                class="w-full rounded-lg border border-th-border bg-th-surface px-3 py-1.5 font-mono text-base text-th-text placeholder:text-th-text-subtle focus:border-th-accent focus:outline-none disabled:opacity-50 md:text-xs"
              />
              <Show
                when={
                  dateMode() !== 'hide' && focusDateFormat().trim().length > 0
                }
              >
                <p class="mt-1 text-2xs text-th-text-subtle">
                  {validateNoteDateFormat(focusDateFormat()) === null
                    ? `Preview: ${formatNoteDate('2026-01-15T09:30:00.000Z', focusDateFormat())}`
                    : validateNoteDateFormat(focusDateFormat())}
                </p>
              </Show>
            </div>

            <div>
              <label
                for={readOnlySortSelectId}
                class="mb-1 block text-xs font-medium text-th-text"
              >
                Default sort order (read-only)
              </label>
              <select
                id={readOnlySortSelectId}
                value={readOnlySortBy()}
                onChange={(e) =>
                  setReadOnlySortBy(e.currentTarget.value as NoteSortBy | '')
                }
                disabled={isSubmitting()}
                class="w-full rounded-lg border border-th-border bg-th-surface px-3 py-1.5 text-xs text-th-text focus:border-th-accent focus:outline-none"
              >
                <For each={READONLY_SORT_OPTIONS}>
                  {(opt) => (
                    <option
                      value={opt.value}
                      selected={readOnlySortBy() === opt.value}
                    >
                      {opt.label}
                    </option>
                  )}
                </For>
              </select>
            </div>
          </div>

          <ByosConfigSection
            locale={locale()}
            draftConfig={draftByosConfig()}
            onUpdateDraft={updateDraftByosConfig}
            onSaveAndLoginGitLab={
              props.onLoginAfterSave
                ? () => void handleSaveAndLoginGitLab()
                : undefined
            }
            onLogout={
              props.onLogout
                ? () => {
                    updateDraftByosConfig({
                      s3AccessKeyId: '',
                      s3SecretAccessKey: '',
                    })
                    props.onLogout?.()
                  }
                : undefined
            }
          />

          <Show
            when={
              props.mode === 'create' && draftByosConfig().mode === 'remote'
            }
          >
            <div>
              <label
                for={targetIdInputId}
                class="mb-1 block text-xs font-medium text-th-text"
              >
                Target Workspace ID (optional)
              </label>
              <input
                id={targetIdInputId}
                type="text"
                value={targetId()}
                onInput={(e) => setTargetId(e.currentTarget.value)}
                placeholder="e.g. a1b2c3d4e5f6 (leave empty to create new)"
                disabled={isSubmitting()}
                maxLength={12}
                autocapitalize="off"
                autocomplete="off"
                spellcheck={false}
                class="w-full rounded-lg border border-th-border bg-th-surface px-3 py-1.5 font-mono text-base text-th-text placeholder:text-th-text-subtle focus:border-th-accent focus:outline-none disabled:opacity-50 md:text-xs"
              />
              <p class="mt-1 text-2xs text-th-text-subtle">
                {getLocalizedText(locale(), {
                  en: 'Enter the 1–12 character lowercase ID (a-z, 0-9) of an existing remote workspace to connect. Leave empty to create a new workspace.',
                  ja: '既存のリモート Workspace に接続する場合は 1〜12 文字の小文字英数字（a-z, 0-9）の ID を入力してください。空欄の場合は新しい Workspace を作成します。',
                })}
              </p>
            </div>
          </Show>
        </form>
      </DialogShell>

      <Show when={pendingS3ConfirmInput()}>
        {(pending) => (
          <S3NoticeConfirmDialog
            locale={locale()}
            onConfirm={() => {
              const payload = pending()
              setPendingS3ConfirmInput(null)
              void executeSubmit(payload)
            }}
            onCancel={() => setPendingS3ConfirmInput(null)}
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
