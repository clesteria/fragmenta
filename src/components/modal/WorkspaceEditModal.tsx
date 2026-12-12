import {
  createMemo,
  createSignal,
  createUniqueId,
  For,
  Show,
  untrack,
} from 'solid-js'
import { Check } from 'lucide-solid'
import { RemoteConflictError } from '../../byos'
import {
  DEFAULT_NOTE_DATE_FORMAT,
  formatNoteDate,
  validateNoteDateFormat,
  validateWorkspaceId,
} from '../../domain'
import { useModalEscape, useModalSubmitShortcut } from '../../hooks'
import type { NoteSortBy, WorkspaceIconKey, WorkspaceMeta } from '../../types'
import { DialogShell } from '../ui/DialogShell'
import { IconButton } from '../ui/IconButton'
import { ModalHeader } from '../ui/ModalHeader'
import { ModalOverlay } from '../ui/ModalOverlay'
import { WORKSPACE_ICONS } from '../workspaceIconOptions'
import { WorkspaceIcon } from '../workspaceIcons'
import { ConfirmDialog } from './ConfirmDialog'

interface WorkspaceEditModalProps {
  mode: 'create' | 'edit'
  workspace?: WorkspaceMeta
  existingIds: string[]
  onSubmit: (input: {
    name: string
    id: string
    icon: WorkspaceIconKey
    showNoteDate?: boolean
    noteDateFormat?: string
    readOnlySortBy?: NoteSortBy
  }) => Promise<void>
  onClose: () => void
}

type DateDisplayChoice = 'default' | 'show' | 'hide'

const READONLY_SORT_OPTIONS: Array<{ value: NoteSortBy | ''; label: string }> =
  [
    { value: '', label: '環境設定に従う（既定）' },
    { value: 'custom', label: '任意' },
    { value: 'updated_at_desc', label: '更新日時（新しい順）' },
    { value: 'updated_at_asc', label: '更新日時（古い順）' },
    { value: 'created_at_desc', label: '作成日時（新しい順）' },
    { value: 'created_at_asc', label: '作成日時（古い順）' },
  ]

/**
 * ワークスペースの新規作成・編集用モーダル。
 */
export function WorkspaceEditModal(props: WorkspaceEditModalProps) {
  const nameInputId = createUniqueId()
  const idInputId = createUniqueId()
  const dateModeSelectId = createUniqueId()
  const dateFormatInputId = createUniqueId()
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
  const initialReadOnlySortBy: NoteSortBy | '' = untrack(() =>
    props.mode === 'edit' && props.workspace?.readOnlySortBy
      ? props.workspace.readOnlySortBy
      : '',
  )

  const [name, setName] = createSignal(initialName)
  const [id, setId] = createSignal(initialId)
  const [icon, setIcon] = createSignal<WorkspaceIconKey>(initialIcon)
  const [dateMode, setDateMode] =
    createSignal<DateDisplayChoice>(initialDateMode)
  const [dateFormat, setDateFormat] = createSignal(initialDateFormat)
  const [readOnlySortBy, setReadOnlySortBy] = createSignal<NoteSortBy | ''>(
    initialReadOnlySortBy,
  )
  const [formError, setFormError] = createSignal<string | null>(null)
  const [isSubmitting, setIsSubmitting] = createSignal(false)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = createSignal(false)

  const isDirty = createMemo(
    () =>
      name() !== initialName ||
      id() !== initialId ||
      icon() !== initialIcon ||
      dateMode() !== initialDateMode ||
      dateFormat() !== initialDateFormat ||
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
    setFormError(null)
    const trimmedName = name().trim()
    if (!trimmedName) {
      setFormError('ワークスペース名を入力してください')
      return
    }
    const trimmedId = id().trim()
    if (props.mode === 'edit') {
      const idErr = validateWorkspaceId(trimmedId, props.existingIds, initialId)
      if (idErr) {
        setFormError(idErr)
        return
      }
    } else if (trimmedId) {
      const idErr = validateWorkspaceId(trimmedId, props.existingIds)
      if (idErr) {
        setFormError(idErr)
        return
      }
    }

    const trimmedDateFormat = dateFormat().trim()
    if (trimmedDateFormat) {
      const formatErr = validateNoteDateFormat(trimmedDateFormat)
      if (formatErr) {
        setFormError(formatErr)
        return
      }
    }

    setIsSubmitting(true)
    try {
      await props.onSubmit({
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
        readOnlySortBy: readOnlySortBy() || undefined,
      })
      props.onClose()
    } catch (err) {
      if (err instanceof RemoteConflictError) {
        props.onClose()
        return
      }
      setFormError(
        err instanceof Error
          ? err.message
          : props.mode === 'create'
            ? 'ワークスペースの作成に失敗しました'
            : 'ワークスペースの更新に失敗しました',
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
          props.mode === 'create'
            ? 'Create workspace'
            : 'Edit workspace'
        }
        size="md"
        surface="bg"
      >
        <ModalHeader
          title={
            props.mode === 'create'
              ? '新しいワークスペースを作成'
              : 'ワークスペースを編集'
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
          closeTitle="破棄して閉じる"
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
              ワークスペース名 <span class="text-th-danger">*</span>
            </label>
            <input
              id={nameInputId}
              type="text"
              value={name()}
              onInput={(e) => setName(e.currentTarget.value)}
              placeholder="例: 設計メモ"
              autofocus
              disabled={isSubmitting()}
              class="w-full rounded-lg border border-th-border bg-th-surface px-3 py-1.5 text-base text-th-text placeholder:text-th-text-subtle focus:border-th-accent focus:outline-none md:text-sm"
            />
          </div>

          <div>
            <label
              for={idInputId}
              class="mb-1 block text-xs font-medium text-th-text"
            >
              {props.mode === 'create'
                ? 'ID（任意・空欄で自動生成）'
                : 'ID（英数字・ハイフン・アンダースコア）'}
            </label>
            <input
              id={idInputId}
              type="text"
              value={id()}
              onInput={(e) => setId(e.currentTarget.value)}
              placeholder="例: design-notes"
              disabled={isSubmitting()}
              class="w-full rounded-lg border border-th-border bg-th-surface px-3 py-1.5 font-mono text-base text-th-text placeholder:text-th-text-subtle focus:border-th-accent focus:outline-none md:text-xs"
            />
          </div>

          <div>
            <span class="mb-1.5 block text-2xs font-medium text-th-text-muted">
              アイコン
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
              表示・閲覧専用設定
            </span>

            <div>
              <label
                for={dateModeSelectId}
                class="mb-1 block text-xs font-medium text-th-text"
              >
                付箋の作成日時表示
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
                <option value="default">環境設定に従う（既定）</option>
                <option value="show">表示する</option>
                <option value="hide">表示しない</option>
              </select>
            </div>

            <div>
              <label
                for={dateFormatInputId}
                class="mb-1 block text-xs font-medium text-th-text"
              >
                日付フォーマット（空欄で環境設定に従う）
              </label>
              <input
                id={dateFormatInputId}
                type="text"
                value={dateFormat()}
                onInput={(e) => setDateFormat(e.currentTarget.value)}
                placeholder={`例: ${DEFAULT_NOTE_DATE_FORMAT}`}
                disabled={isSubmitting() || dateMode() === 'hide'}
                class="w-full rounded-lg border border-th-border bg-th-surface px-3 py-1.5 font-mono text-base text-th-text placeholder:text-th-text-subtle focus:border-th-accent focus:outline-none disabled:opacity-50 md:text-xs"
              />
              <Show
                when={dateMode() !== 'hide' && dateFormat().trim().length > 0}
              >
                <p class="mt-1 text-2xs text-th-text-subtle">
                  {validateNoteDateFormat(dateFormat()) === null
                    ? `プレビュー: ${formatNoteDate('2026-01-15T09:30:00.000Z', dateFormat())}`
                    : validateNoteDateFormat(dateFormat())}
                </p>
              </Show>
            </div>

            <div>
              <label
                for={readOnlySortSelectId}
                class="mb-1 block text-xs font-medium text-th-text"
              >
                閲覧専用時の標準ソート順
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
                  {(opt) => <option value={opt.value}>{opt.label}</option>}
                </For>
              </select>
            </div>
          </div>
        </form>
      </DialogShell>

      <Show when={isConfirmingDiscard()}>
        <ConfirmDialog
          title="変更を破棄しますか？"
          description="保存されていないワークスペースの変更があります。このまま閉じると変更内容は失われます。"
          confirmLabel="破棄して閉じる"
          cancelLabel="編集に戻る"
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
