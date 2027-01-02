import {
  createMemo,
  createSignal,
  createUniqueId,
  For,
  Show,
  untrack,
} from 'solid-js'
import { Check } from '@lucide/solid'
import { RemoteConflictError } from '../../byos'
import {
  DEFAULT_FOCUS_NOTE_DATE_FORMAT,
  DEFAULT_NOTE_DATE_FORMAT,
  formatNoteDate,
  resolveLocalizedErrorMessage,
  validateNoteDateFormat,
} from '../../domain'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { useModalEscape, useModalSubmitShortcut } from '../../hooks'
import type {
  ShowToastOptions,
  ToastVariant,
} from '../../hooks/notificationUtils'
import type { NoteSortBy, WorkspaceIconKey, WorkspaceMeta } from '../../types'
import { DialogShell } from '../ui/DialogShell'
import { FieldInput } from '../ui/FieldInput'
import { IconButton } from '../ui/IconButton'
import { ModalHeader } from '../ui/ModalHeader'
import { ModalOverlay } from '../ui/ModalOverlay'
import { SelectField, type SelectFieldOption } from '../ui/SelectField'
import { WORKSPACE_ICONS } from '../workspaceIconOptions'
import { WorkspaceIcon } from '../workspaceIcons'
import { ConfirmDialog } from './ConfirmDialog'

export interface WorkspaceBasicSubmitInput {
  name: string
  icon: WorkspaceIconKey
  showNoteDate?: boolean
  noteDateFormat?: string
  focusNoteDateFormat?: string
  readOnlySortBy?: NoteSortBy
}

interface WorkspaceBasicModalProps {
  locale?: Locale
  onShowToast: (
    message: string,
    variant?: ToastVariant,
    options?: ShowToastOptions,
  ) => void
  mode: 'create' | 'edit'
  workspace?: WorkspaceMeta
  onSubmit: (input: WorkspaceBasicSubmitInput) => Promise<void>
  onClose: () => void
}

type DateDisplayChoice = 'default' | 'show' | 'hide'

const DATE_DISPLAY_OPTIONS: readonly SelectFieldOption<DateDisplayChoice>[] = [
  { value: 'default', label: 'Follow preferences (default)' },
  { value: 'show', label: 'Show' },
  { value: 'hide', label: 'Hide' },
]

const READONLY_SORT_OPTIONS: readonly SelectFieldOption<NoteSortBy | ''>[] = [
  { value: '', label: 'Follow preferences (default)' },
  { value: 'custom', label: 'Custom' },
  { value: 'updated_at_desc', label: 'Updated (newest)' },
  { value: 'updated_at_asc', label: 'Updated (oldest)' },
  { value: 'created_at_desc', label: 'Created (newest)' },
  { value: 'created_at_asc', label: 'Created (oldest)' },
]

/**
 * ワークスペースの基本情報（作成・名前・アイコン・表示／閲覧専用設定）用モーダル。
 */
export function WorkspaceBasicModal(props: WorkspaceBasicModalProps) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const nameInputId = createUniqueId()
  const dateModeSelectId = createUniqueId()
  const dateFormatInputId = createUniqueId()
  const focusDateFormatInputId = createUniqueId()
  const readOnlySortSelectId = createUniqueId()

  const initialName = untrack(() =>
    props.mode === 'edit' && props.workspace ? props.workspace.name : '',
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

  const [name, setName] = createSignal(initialName)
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
  const [isSubmitting, setIsSubmitting] = createSignal(false)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = createSignal(false)

  const isDirty = createMemo(
    () =>
      name() !== initialName ||
      icon() !== initialIcon ||
      dateMode() !== initialDateMode ||
      dateFormat() !== initialDateFormat ||
      focusDateFormat() !== initialFocusDateFormat ||
      readOnlySortBy() !== initialReadOnlySortBy,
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

  const handleSubmit = async (e?: SubmitEvent) => {
    e?.preventDefault()
    if (!canSubmit()) return
    const trimmedName = name().trim()
    if (!trimmedName) {
      props.onShowToast(
        getLocalizedText(locale(), {
          en: 'Please enter a workspace name',
          ja: 'Workspace 名を入力してください',
        }),
        'error',
        { autoDismiss: false },
      )
      return
    }
    const trimmedDateFormat = dateFormat().trim()
    if (trimmedDateFormat) {
      const formatErr = validateNoteDateFormat(trimmedDateFormat, locale())
      if (formatErr) {
        props.onShowToast(formatErr, 'error', { autoDismiss: false })
        return
      }
    }
    const trimmedFocusDateFormat = focusDateFormat().trim()
    if (trimmedFocusDateFormat) {
      const formatErr = validateNoteDateFormat(trimmedFocusDateFormat, locale())
      if (formatErr) {
        props.onShowToast(formatErr, 'error', { autoDismiss: false })
        return
      }
    }

    setIsSubmitting(true)
    try {
      await props.onSubmit({
        name: trimmedName,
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
      })
      props.onClose()
    } catch (err) {
      if (err instanceof RemoteConflictError) {
        props.onClose()
        return
      }
      props.onShowToast(
        resolveLocalizedErrorMessage(
          err,
          locale(),
          props.mode === 'create'
            ? {
                en: 'Failed to create workspace',
                ja: 'Workspace の作成に失敗しました',
              }
            : {
                en: 'Failed to update workspace',
                ja: 'Workspace の更新に失敗しました',
              },
        ),
        'error',
        { autoDismiss: false },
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
    props.mode === 'create' ? 'Create workspace' : 'Workspace settings'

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
          <div>
            <label
              for={nameInputId}
              class="mb-1 block text-xs font-medium text-th-text"
            >
              Workspace name <span class="text-th-danger">*</span>
            </label>
            <FieldInput
              id={nameInputId}
              type="text"
              value={name()}
              onInput={(e) => setName(e.currentTarget.value)}
              placeholder="e.g. Design notes"
              autofocus
              disabled={isSubmitting()}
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
                      aria-pressed={selected() ? 'true' : 'false'}
                      class={[
                        'flex h-8 w-8 items-center justify-center rounded-lg border transition-colors',
                        selected()
                          ? 'border-th-accent bg-th-accent/12 text-th-accent'
                          : 'border-th-border bg-th-surface text-th-text-muted hover:bg-th-surface-hover hover:text-th-text',
                      ]}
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
              <SelectField
                id={dateModeSelectId}
                value={dateMode()}
                options={DATE_DISPLAY_OPTIONS}
                onChange={(next) => setDateMode(next)}
                disabled={isSubmitting()}
              />
            </div>

            <div>
              <label
                for={dateFormatInputId}
                class="mb-1 block text-xs font-medium text-th-text"
              >
                Date format (leave empty to follow preferences)
              </label>
              <FieldInput
                id={dateFormatInputId}
                type="text"
                value={dateFormat()}
                onInput={(e) => setDateFormat(e.currentTarget.value)}
                placeholder={`e.g. ${DEFAULT_NOTE_DATE_FORMAT}`}
                disabled={isSubmitting() || dateMode() === 'hide'}
                class="font-mono disabled:opacity-50"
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
              <FieldInput
                id={focusDateFormatInputId}
                type="text"
                value={focusDateFormat()}
                onInput={(e) => setFocusDateFormat(e.currentTarget.value)}
                placeholder={`e.g. ${DEFAULT_FOCUS_NOTE_DATE_FORMAT}`}
                disabled={isSubmitting() || dateMode() === 'hide'}
                class="font-mono disabled:opacity-50"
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
              <SelectField
                id={readOnlySortSelectId}
                value={readOnlySortBy()}
                options={READONLY_SORT_OPTIONS}
                onChange={(next) => setReadOnlySortBy(next)}
                disabled={isSubmitting()}
              />
            </div>
          </div>
        </form>
      </DialogShell>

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
