import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, X } from 'lucide-react'
import { RemoteConflictError } from '../../byos'
import { validateWorkspaceId } from '../../domain'
import type { WorkspaceIconKey, WorkspaceMeta } from '../../types'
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
  }) => Promise<void>
  onClose: () => void
}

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

  const [name, setName] = useState(initialName)
  const [id, setId] = useState(initialId)
  const [icon, setIcon] = useState<WorkspaceIconKey>(initialIcon)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false)

  const isDirty =
    name !== initialName || id !== initialId || icon !== initialIcon
  const canSubmit = isDirty && !isSubmitting && name.trim().length > 0

  const attemptClose = useCallback(() => {
    if (isSubmitting) return
    if (!isDirty) {
      onClose()
      return
    }
    setIsConfirmingDiscard(true)
  }, [isSubmitting, isDirty, onClose])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || isConfirmingDiscard) return
      e.stopPropagation()
      e.stopImmediatePropagation()
      attemptClose()
    }
    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [attemptClose, isConfirmingDiscard])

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

    setIsSubmitting(true)
    try {
      await onSubmit({
        name: trimmedName,
        id: trimmedId,
        icon,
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        e.stopPropagation()
        attemptClose()
      }}
    >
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
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => void handleSubmit()}
              title={mode === 'create' ? 'ワークスペースを作成' : '変更を保存'}
              aria-label={
                mode === 'create' ? 'ワークスペースを作成' : '変更を保存'
              }
              className={`rounded-lg p-1.5 transition-colors ${
                canSubmit
                  ? 'bg-[var(--th-accent)] text-[var(--th-on-accent)] shadow-xs hover:bg-[var(--th-accent-hover)]'
                  : 'cursor-not-allowed bg-black/6 text-[var(--th-text-subtle)] dark:bg-white/6'
              }`}
            >
              <Check className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={attemptClose}
              title="破棄して閉じる"
              aria-label="閉じる"
              className="rounded-lg p-1.5 text-[var(--th-text-muted)] hover:bg-black/5 hover:text-[var(--th-text)] disabled:opacity-45"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-5">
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
    </div>
  )
}
