import { useState } from 'react'
import { Pencil, Plus, Trash2, X } from 'lucide-react'
import { RemoteConflictError } from '../../byos'
import { useModalEscape, type WorkspaceConflictState } from '../../hooks'
import type { NoteSortBy, WorkspaceIconKey, WorkspaceMeta } from '../../types'
import { ActionButton } from '../ui/ActionButton'
import { ConflictBanner } from '../ui/ConflictBanner'
import { DialogShell } from '../ui/DialogShell'
import { IconButton } from '../ui/IconButton'
import { ModalOverlay } from '../ui/ModalOverlay'
import { StatusBanner } from '../ui/StatusBanner'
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
      <DialogShell
        ariaLabel="ワークスペースの管理"
        size="lg"
        surface="bg"
        scrollable
      >
        {/* ヘッダー */}
        <div className="flex items-center justify-between border-b border-th-border px-5 py-4">
          <h2 className="text-base font-bold text-th-text">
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
              className="inline-flex items-center gap-1 rounded-lg bg-th-accent px-2.5 py-1.5 text-xs font-semibold text-th-on-accent shadow-xs transition-colors hover:bg-th-accent-hover disabled:opacity-45"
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
            <ConflictBanner
              title="他の端末やブラウザでワークスペース一覧が更新されています"
              description={`${workspaceConflict.operationLabel}の反映中に競合が発生しました。最新の一覧を読み込むか、現在の操作で上書きするかを選択してください。`}
              acceptLabel="最新を読み込む（変更を破棄）"
              overwriteLabel="この内容で上書きする"
              disabled={isSubmitting}
              onAcceptRemote={() => void handleAcceptRemote()}
              onForceOverwrite={() => void handleForceOverwrite()}
              className="rounded-xl p-3.5"
            />
          )}

          {formError && (
            <StatusBanner variant="danger">{formError}</StatusBanner>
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
                      ? 'border-th-accent bg-th-accent/5'
                      : 'border-th-border bg-th-surface'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectWorkspace(ws.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-th-accent text-th-on-accent">
                          <WorkspaceIcon
                            icon={ws.icon}
                            className="h-3.5 w-3.5"
                          />
                        </span>
                        <span className="truncate text-sm font-semibold text-th-text">
                          {ws.name}
                        </span>
                        {isActive && (
                          <span className="shrink-0 rounded-full bg-th-accent/15 px-2 py-0.5 text-3xs font-semibold text-th-accent">
                            使用中
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-2xs text-th-text-muted">
                        {ws.id}
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      {isConfirmingDelete ? (
                        <>
                          <ActionButton
                            variant="secondary"
                            size="xs"
                            disabled={isSubmitting}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            取消
                          </ActionButton>
                          <ActionButton
                            variant="danger"
                            size="xs"
                            disabled={isSubmitting}
                            onClick={() => void handleDelete(ws.id)}
                          >
                            削除確定
                          </ActionButton>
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
                            className="rounded-lg p-1.5 text-th-text-muted hover:bg-black/5 hover:text-th-text disabled:opacity-50"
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
                            className="rounded-lg p-1.5 text-th-text-muted hover:bg-th-danger-soft hover:text-th-danger disabled:cursor-not-allowed disabled:opacity-40"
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
      </DialogShell>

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
