import { useCallback, useMemo, useState } from 'react'
import { Check, X } from 'lucide-react'
import { RemoteConflictError } from '../../byos'
import {
  DEFAULT_NOTE_DATE_FORMAT,
  formatNoteDate,
  validateNoteDateFormat,
  validateWorkspaceId,
} from '../../domain'
import { useModalEscape, useModalSubmitShortcut } from '../../hooks'
import type { NoteSortBy, WorkspaceIconKey, WorkspaceMeta } from '../../types'
import { IconButton } from '../ui/IconButton'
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

const READONLY_SORT_OPTIONS: Array<{ value: NoteSortBy | ''; label: string }> = [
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
export function WorkspaceEditModal({
  mode,
  workspace,
  existingIds,
  onSubmit,
  onClose,
}: WorkspaceEditModalProps) {
  const initialName = mode === 'edit' && workspace ? workspace.name : ''
  const initialId = mode === 'edit' && workspace ? workspace.id : ''
  const initialIcon: WorkspaceIconKey = useMemo(() => {
    if (
      mode === 'edit' &&
      workspace?.icon &&
      WORKSPACE_ICONS.some((item) => item.id === workspace.icon)
    ) {
      return workspace.icon as WorkspaceIconKey
    }
    return 'sticky-note'
  }, [mode, workspace])

  const initialDateMode: DateDisplayChoice =
    mode === 'edit' && workspace
      ? workspace.showNoteDate === true
        ? 'show'
        : workspace.showNoteDate === false
          ? 'hide'
          : 'default'
      : 'default'
  const initialDateFormat =
    mode === 'edit' && workspace?.noteDateFormat ? workspace.noteDateFormat : ''
  const initialReadOnlySortBy: NoteSortBy | '' =
    mode === 'edit' && workspace?.readOnlySortBy ? workspace.readOnlySortBy : ''

  const [name, setName] = useState(initialName)
  const [id, setId] = useState(initialId)
  const [icon, setIcon] = useState<WorkspaceIconKey>(initialIcon)
  const [dateMode, setDateMode] = useState<DateDisplayChoice>(initialDateMode)
  const [dateFormat, setDateFormat] = useState(initialDateFormat)
  const [readOnlySortBy, setReadOnlySortBy] = useState<NoteSortBy | ''>(
    initialReadOnlySortBy,
  )
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false)

  const isDirty =
    name !== initialName ||
    id !== initialId ||
    icon !== initialIcon ||
    dateMode !== initialDateMode ||
    dateFormat !== initialDateFormat ||
    readOnlySortBy !== initialReadOnlySortBy
  const canSubmit = isDirty && !isSubmitting && name.trim().length > 0

  const attemptClose = useCallback(() => {
    if (isSubmitting) return
    if (!isDirty) {
      onClose()
      return
    }
    setIsConfirmingDiscard(true)
  }, [isSubmitting, isDirty, onClose])

  useModalEscape({ onEscape: attemptClose })

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!canSubmit) return
    setFormError(null)
    const trimmedName = name.trim()
    if (!trimmedName) {
      setFormError('ワークスペース名を入力してください')
      return
    }
    const trimmedId = id.trim()
    if (mode === 'edit') {
      const idErr = validateWorkspaceId(trimmedId, existingIds, initialId)
      if (idErr) {
        setFormError(idErr)
        return
      }
    } else if (trimmedId) {
      const idErr = validateWorkspaceId(trimmedId, existingIds)
      if (idErr) {
        setFormError(idErr)
        return
      }
    }

    const trimmedDateFormat = dateFormat.trim()
    if (trimmedDateFormat) {
      const formatErr = validateNoteDateFormat(trimmedDateFormat)
      if (formatErr) {
        setFormError(formatErr)
        return
      }
    }

    setIsSubmitting(true)
    try {
      await onSubmit({
        name: trimmedName,
        id: trimmedId,
        icon,
        showNoteDate:
          dateMode === 'show' ? true : dateMode === 'hide' ? false : undefined,
        noteDateFormat: trimmedDateFormat || undefined,
        readOnlySortBy: readOnlySortBy || undefined,
      })
      onClose()
    } catch (err) {
      if (err instanceof RemoteConflictError) {
        onClose()
        return
      }
      setFormError(
        err instanceof Error
          ? err.message
          : mode === 'create'
            ? 'ワークスペースの作成に失敗しました'
            : 'ワークスペースの更新に失敗しました',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  useModalSubmitShortcut({
    enabled: canSubmit && !isConfirmingDiscard,
    onSubmit: () => void handleSubmit(),
  })

  return (
    <ModalOverlay onClose={attemptClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          mode === 'create'
            ? '新しいワークスペースを作成'
            : 'ワークスペースを編集'
        }
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--th-border)] bg-[var(--th-bg)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--th-border)] px-5 py-3.5">
          <h3 className="text-sm font-bold text-[var(--th-text)]">
            {mode === 'create'
              ? '新しいワークスペースを作成'
              : 'ワークスペースを編集'}
          </h3>
          <div className="flex items-center gap-1.5">
            <IconButton
              variant="primary"
              disabled={!canSubmit}
              active={canSubmit}
              onClick={() => void handleSubmit()}
              label={mode === 'create' ? 'ワークスペースを作成' : '変更を保存'}
              icon={<Check className="h-4.5 w-4.5" aria-hidden="true" />}
            />
            <IconButton
              disabled={isSubmitting}
              onClick={attemptClose}
              title="破棄して閉じる"
              label="閉じる"
              icon={<X className="h-4.5 w-4.5" aria-hidden="true" />}
            />
          </div>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="max-h-[75vh] space-y-4 overflow-y-auto p-5"
        >
          {formError && (
            <div className="rounded-lg border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-3 py-2 text-xs text-[var(--th-danger-text)]">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--th-text)]">
              ワークスペース名{' '}
              <span className="text-[var(--th-danger)]">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例: 設計メモ"
              autoFocus
              disabled={isSubmitting}
              className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-3 py-1.5 text-base text-[var(--th-text)] placeholder:text-[var(--th-text-subtle)] focus:border-[var(--th-accent)] focus:outline-none md:text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--th-text)]">
              {mode === 'create'
                ? 'ID（任意・空欄で自動生成）'
                : 'ID（英数字・ハイフン・アンダースコア）'}
            </label>
            <input
              type="text"
              value={id}
              onChange={(e) => setId(e.target.value)}
              placeholder="例: design-notes"
              disabled={isSubmitting}
              className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-3 py-1.5 font-mono text-base text-[var(--th-text)] placeholder:text-[var(--th-text-subtle)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] font-medium text-[var(--th-text-muted)]">
              アイコン
            </span>
            <div className="flex flex-wrap gap-1.5">
              {WORKSPACE_ICONS.map((item) => {
                const selected = icon === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setIcon(item.id)}
                    title={item.label}
                    aria-label={item.label}
                    aria-pressed={selected}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                      selected
                        ? 'border-[var(--th-accent)] bg-[var(--th-accent)]/12 text-[var(--th-accent)]'
                        : 'border-[var(--th-border)] bg-[var(--th-surface)] text-[var(--th-text-muted)] hover:bg-black/5 hover:text-[var(--th-text)]'
                    }`}
                  >
                    <WorkspaceIcon icon={item.id} className="h-4 w-4" />
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-3 border-t border-[var(--th-border)] pt-3">
            <span className="block text-[11px] font-semibold text-[var(--th-text-muted)]">
              表示・閲覧専用設定
            </span>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--th-text)]">
                付箋の作成日時表示
              </label>
              <select
                value={dateMode}
                onChange={(e) =>
                  setDateMode(e.target.value as DateDisplayChoice)
                }
                disabled={isSubmitting}
                className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-3 py-1.5 text-xs text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none"
              >
                <option value="default">環境設定に従う（既定）</option>
                <option value="show">表示する</option>
                <option value="hide">表示しない</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--th-text)]">
                日付フォーマット（空欄で環境設定に従う）
              </label>
              <input
                type="text"
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value)}
                placeholder={`例: ${DEFAULT_NOTE_DATE_FORMAT}`}
                disabled={isSubmitting || dateMode === 'hide'}
                className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-3 py-1.5 font-mono text-base text-[var(--th-text)] placeholder:text-[var(--th-text-subtle)] focus:border-[var(--th-accent)] focus:outline-none disabled:opacity-50 md:text-xs"
              />
              {dateMode !== 'hide' && dateFormat.trim().length > 0 && (
                <p className="mt-1 text-[11px] text-[var(--th-text-subtle)]">
                  {validateNoteDateFormat(dateFormat) === null
                    ? `プレビュー: ${formatNoteDate('2026-01-15T09:30:00.000Z', dateFormat)}`
                    : validateNoteDateFormat(dateFormat)}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--th-text)]">
                閲覧専用時の標準ソート順
              </label>
              <select
                value={readOnlySortBy}
                onChange={(e) =>
                  setReadOnlySortBy(e.target.value as NoteSortBy | '')
                }
                disabled={isSubmitting}
                className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-3 py-1.5 text-xs text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none"
              >
                {READONLY_SORT_OPTIONS.map((opt) => (
                  <option key={opt.value || 'default'} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </form>
      </div>

      {isConfirmingDiscard && (
        <ConfirmDialog
          title="変更を破棄しますか？"
          description="保存されていないワークスペースの変更があります。このまま閉じると変更内容は失われます。"
          confirmLabel="破棄して閉じる"
          cancelLabel="編集に戻る"
          onConfirm={() => {
            setIsConfirmingDiscard(false)
            onClose()
          }}
          onCancel={() => setIsConfirmingDiscard(false)}
        />
      )}
    </ModalOverlay>
  )
}
