import { useState } from 'react'
import { AlertTriangle, Pencil, Plus, Trash2, X } from 'lucide-react'
import { RemoteConflictError } from '../../byos'
import { useModalEscape, type WorkspaceConflictState } from '../../hooks'
import type {
  NoteSortBy,
  WorkspaceIconKey,
  WorkspaceMeta,
} from '../../types'
import { IconButton } from '../ui/IconButton'
import { ModalOverlay } from '../ui/ModalOverlay'
import { WorkspaceIcon } from '../workspaceIcons'
import { WorkspaceEditModal } from './WorkspaceEditModal'

interface WorkspaceModalProps {
  workspaces: WorkspaceMeta[]
  activeWorkspaceId: string
  workspaceConflict?: WorkspaceConflictState | null
  onSelectWorkspace: (id: string) => void
  onCreateWorkspace: (input: {
    name: string
    id?: string
    icon?: WorkspaceIconKey
    showNoteDate?: boolean
    noteDateFormat?: string
    readOnlySortBy?: NoteSortBy
  }) => Promise<WorkspaceMeta>
  onUpdateWorkspace: (
    oldId: string,
    input: {
      name: string
      id: string
      icon?: WorkspaceIconKey
      showNoteDate?: boolean
      noteDateFormat?: string
      readOnlySortBy?: NoteSortBy
    },
  ) => Promise<WorkspaceMeta>
  onDeleteWorkspace: (id: string) => Promise<void>
  onAcceptRemoteConflict?: () => Promise<void>
  onOverwriteConflict?: () => Promise<void>
  onClose: () => void
}

/**
 * ワークスペースの一覧・切り替え・削除・コンフリクト解決を行う管理モーダル。
 * 新規作成・編集時は独立した WorkspaceEditModal を開く。
 */
export function WorkspaceModal({
  workspaces,
  activeWorkspaceId,
  workspaceConflict = null,
  onSelectWorkspace,
  onCreateWorkspace,
  onUpdateWorkspace,
  onDeleteWorkspace,
  onAcceptRemoteConflict,
  onOverwriteConflict,
  onClose,
}: WorkspaceModalProps) {
  const [editModalState, setEditModalState] = useState<
    { mode: 'create' } | { mode: 'edit'; workspace: WorkspaceMeta } | null
  >(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const existingIds = workspaces.map((w) => w.id)

  useModalEscape({ onEscape: onClose })

  const handleDelete = async (id: string) => {
    setFormError(null)
    setIsSubmitting(true)
    try {
      await onDeleteWorkspace(id)
      setConfirmDeleteId(null)
    } catch (err) {
      if (err instanceof RemoteConflictError) {
        setConfirmDeleteId(null)
        return
      }
      setFormError(
        err instanceof Error
          ? err.message
          : 'ワークスペースの削除に失敗しました',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleAcceptRemote = async () => {
    if (!onAcceptRemoteConflict) return
    setIsSubmitting(true)
    setFormError(null)
    try {
      await onAcceptRemoteConflict()
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : '最新ワークスペース一覧の読み込みに失敗しました',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleForceOverwrite = async () => {
    if (!onOverwriteConflict) return
    setIsSubmitting(true)
    setFormError(null)
    try {
      await onOverwriteConflict()
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'ワークスペース一覧の上書きに失敗しました',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <ModalOverlay onClose={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="ワークスペースの管理"
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--th-border)] bg-[var(--th-bg)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="flex items-center justify-between border-b border-[var(--th-border)] px-5 py-4">
          <h2 className="text-base font-bold text-[var(--th-text)]">
            ワークスペースの管理
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                setFormError(null)
                setConfirmDeleteId(null)
                setEditModalState({ mode: 'create' })
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--th-accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--th-on-accent)] shadow-xs transition-colors hover:bg-[var(--th-accent-hover)] disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>新規作成</span>
            </button>
            <IconButton
              icon={<X className="h-4.5 w-4.5" aria-hidden="true" />}
              label="閉じる"
              onClick={onClose}
            />
          </div>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          {workspaceConflict && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900">
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    他の端末やブラウザでワークスペース一覧が更新されています
                  </p>
                  <p className="mt-0.5 opacity-90">
                    {workspaceConflict.operationLabel}
                    の反映中に競合が発生しました。最新の一覧を読み込むか、現在の操作で上書きするかを選択してください。
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleAcceptRemote()}
                      className="rounded-md border border-amber-400 bg-[var(--th-surface)] px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-[#e5c07b]/50"
                    >
                      最新を読み込む（変更を破棄）
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleForceOverwrite()}
                      className="rounded-md bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                    >
                      この内容で上書きする
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {formError && (
            <div className="rounded-lg border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-3 py-2 text-xs text-[var(--th-danger-text)]">
              {formError}
            </div>
          )}

          <div className="space-y-2">
            {workspaces.map((ws) => {
              const isActive = ws.id === activeWorkspaceId
              const isConfirmingDelete = confirmDeleteId === ws.id

              return (
                <div
                  key={ws.id}
                  className={`rounded-xl border p-3 transition-colors ${
                    isActive
                      ? 'border-[var(--th-accent)] bg-[var(--th-accent)]/5'
                      : 'border-[var(--th-border)] bg-[var(--th-surface)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectWorkspace(ws.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--th-warning)] text-[var(--th-on-warning)]">
                          <WorkspaceIcon
                            icon={ws.icon}
                            className="h-3.5 w-3.5"
                          />
                        </span>
                        <span className="truncate text-sm font-semibold text-[var(--th-text)]">
                          {ws.name}
                        </span>
                        {isActive && (
                          <span className="shrink-0 rounded-full bg-[var(--th-accent)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--th-accent)]">
                            使用中
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[11px] text-[var(--th-text-muted)]">
                        {ws.id}
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      {isConfirmingDelete ? (
                        <>
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-md border border-[var(--th-border)] px-2 py-1 text-[11px] font-medium text-[var(--th-text)] hover:bg-black/5"
                          >
                            取消
                          </button>
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => void handleDelete(ws.id)}
                            className="rounded-md bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            削除確定
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => {
                              setFormError(null)
                              setConfirmDeleteId(null)
                              setEditModalState({ mode: 'edit', workspace: ws })
                            }}
                            title="名前・IDを編集"
                            aria-label={`${ws.name} を編集`}
                            className="rounded-lg p-1.5 text-[var(--th-text-muted)] hover:bg-black/5 hover:text-[var(--th-text)] disabled:opacity-50"
                          >
                            <Pencil
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                          <button
                            type="button"
                            disabled={isSubmitting || workspaces.length <= 1}
                            onClick={() => setConfirmDeleteId(ws.id)}
                            title={
                              workspaces.length <= 1
                                ? '最後のワークスペースは削除できません'
                                : 'ワークスペースを削除'
                            }
                            aria-label={`${ws.name} を削除`}
                            className="rounded-lg p-1.5 text-[var(--th-text-muted)] hover:bg-[var(--th-danger-soft)] hover:text-[var(--th-danger)] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {editModalState && (
        <WorkspaceEditModal
          mode={editModalState.mode}
          workspace={
            editModalState.mode === 'edit'
              ? editModalState.workspace
              : undefined
          }
          existingIds={existingIds}
          onSubmit={async ({
            name,
            id,
            icon,
            showNoteDate,
            noteDateFormat,
            readOnlySortBy,
          }) => {
            if (editModalState.mode === 'create') {
              await onCreateWorkspace({
                name,
                id: id || undefined,
                icon,
                showNoteDate,
                noteDateFormat,
                readOnlySortBy,
              })
            } else {
              await onUpdateWorkspace(editModalState.workspace.id, {
                name,
                id,
                icon,
                showNoteDate,
                noteDateFormat,
                readOnlySortBy,
              })
            }
          }}
          onClose={() => setEditModalState(null)}
        />
      )}
    </ModalOverlay>
  )
}
