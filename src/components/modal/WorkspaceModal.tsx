import { createMemo, createSignal, For, Show } from 'solid-js'
import { Pencil, Plus, Trash2, X } from 'lucide-solid'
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
 */
export function WorkspaceModal(props: WorkspaceModalProps) {
  const [editModalState, setEditModalState] = createSignal<
    { mode: 'create' } | { mode: 'edit'; workspace: WorkspaceMeta } | null
  >(null)
  const [confirmDeleteId, setConfirmDeleteId] = createSignal<string | null>(
    null,
  )
  const [formError, setFormError] = createSignal<string | null>(null)
  const [isSubmitting, setIsSubmitting] = createSignal(false)

  const existingIds = createMemo(() => props.workspaces.map((w) => w.id))

  useModalEscape({ onEscape: () => props.onClose() })

  const handleDelete = async (id: string) => {
    setFormError(null)
    setIsSubmitting(true)
    try {
      await props.onDeleteWorkspace(id)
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

  const handleEditSubmit = async (
    current: { mode: 'create' } | { mode: 'edit'; workspace: WorkspaceMeta },
    input: {
      name: string
      id: string
      icon?: WorkspaceIconKey
      showNoteDate?: boolean
      noteDateFormat?: string
      readOnlySortBy?: NoteSortBy
    },
  ) => {
    if (current.mode === 'create') {
      await props.onCreateWorkspace({
        name: input.name,
        id: input.id || undefined,
        icon: input.icon,
        showNoteDate: input.showNoteDate,
        noteDateFormat: input.noteDateFormat,
        readOnlySortBy: input.readOnlySortBy,
      })
    } else {
      await props.onUpdateWorkspace(current.workspace.id, {
        name: input.name,
        id: input.id,
        icon: input.icon,
        showNoteDate: input.showNoteDate,
        noteDateFormat: input.noteDateFormat,
        readOnlySortBy: input.readOnlySortBy,
      })
    }
  }

  const handleAcceptRemote = async () => {
    if (!props.onAcceptRemoteConflict) return
    setIsSubmitting(true)
    setFormError(null)
    try {
      await props.onAcceptRemoteConflict()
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
    if (!props.onOverwriteConflict) return
    setIsSubmitting(true)
    setFormError(null)
    try {
      await props.onOverwriteConflict()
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
    <ModalOverlay onClose={() => props.onClose()}>
      <DialogShell
        ariaLabel="ワークスペースの管理"
        size="lg"
        surface="bg"
        scrollable
      >
        <div class="flex items-center justify-between border-b border-th-border px-5 py-4">
          <h2 class="text-base font-bold text-th-text">ワークスペースの管理</h2>
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isSubmitting()}
              onClick={() => {
                setFormError(null)
                setConfirmDeleteId(null)
                setEditModalState({ mode: 'create' })
              }}
              class="inline-flex items-center gap-1 rounded-lg bg-th-accent px-2.5 py-1.5 text-xs font-semibold text-th-on-accent shadow-xs transition-colors hover:bg-th-accent-hover disabled:opacity-45"
            >
              <Plus class="h-3.5 w-3.5" aria-hidden="true" />
              <span>新規作成</span>
            </button>
            <IconButton
              icon={<X class="h-4.5 w-4.5" aria-hidden="true" />}
              label="閉じる"
              onClick={() => props.onClose()}
            />
          </div>
        </div>

        <div class="space-y-4 overflow-y-auto p-5">
          <Show when={props.workspaceConflict}>
            {(conflict) => (
              <ConflictBanner
                title="他の端末やブラウザでワークスペース一覧が更新されています"
                description={`${conflict().operationLabel}の反映中に競合が発生しました。最新の一覧を読み込むか、現在の操作で上書きするかを選択してください。`}
                acceptLabel="最新を読み込む（変更を破棄）"
                overwriteLabel="この内容で上書きする"
                disabled={isSubmitting()}
                onAcceptRemote={() => void handleAcceptRemote()}
                onForceOverwrite={() => void handleForceOverwrite()}
                class="rounded-xl p-3.5"
              />
            )}
          </Show>

          <Show when={formError()}>
            {(err) => <StatusBanner variant="danger">{err()}</StatusBanner>}
          </Show>

          <div class="space-y-2">
            <For each={props.workspaces}>
              {(ws) => {
                const isActive = () => ws.id === props.activeWorkspaceId
                const isConfirmingDelete = () => confirmDeleteId() === ws.id

                return (
                  <div
                    class={`rounded-xl border p-3 transition-colors ${
                      isActive()
                        ? 'border-th-accent bg-th-accent/5'
                        : 'border-th-border bg-th-surface'
                    }`}
                  >
                    <div class="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => props.onSelectWorkspace(ws.id)}
                        class="min-w-0 flex-1 text-left"
                      >
                        <div class="flex items-center gap-2">
                          <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-th-accent text-th-on-accent">
                            <WorkspaceIcon icon={ws.icon} class="h-3.5 w-3.5" />
                          </span>
                          <span class="truncate text-sm font-semibold text-th-text">
                            {ws.name}
                          </span>
                          <Show when={isActive()}>
                            <span class="shrink-0 rounded-full bg-th-accent/15 px-2 py-0.5 text-3xs font-semibold text-th-accent">
                              使用中
                            </span>
                          </Show>
                        </div>
                        <div class="mt-0.5 truncate font-mono text-2xs text-th-text-muted">
                          {ws.id}
                        </div>
                      </button>

                      <div class="flex shrink-0 items-center gap-1">
                        <Show
                          when={isConfirmingDelete()}
                          fallback={
                            <>
                              <button
                                type="button"
                                disabled={isSubmitting()}
                                onClick={() => {
                                  setFormError(null)
                                  setConfirmDeleteId(null)
                                  setEditModalState({
                                    mode: 'edit',
                                    workspace: ws,
                                  })
                                }}
                                title="名前・IDを編集"
                                aria-label={`${ws.name} を編集`}
                                class="rounded-lg p-1.5 text-th-text-muted hover:bg-th-hover-tint hover:text-th-text disabled:opacity-50"
                              >
                                <Pencil
                                  class="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                              <button
                                type="button"
                                disabled={
                                  isSubmitting() || props.workspaces.length <= 1
                                }
                                onClick={() => setConfirmDeleteId(ws.id)}
                                title={
                                  props.workspaces.length <= 1
                                    ? '最後のワークスペースは削除できません'
                                    : 'ワークスペースを削除'
                                }
                                aria-label={`${ws.name} を削除`}
                                class="rounded-lg p-1.5 text-th-text-muted hover:bg-th-danger-soft hover:text-th-danger disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Trash2
                                  class="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                            </>
                          }
                        >
                          <ActionButton
                            variant="secondary"
                            size="xs"
                            disabled={isSubmitting()}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            取消
                          </ActionButton>
                          <ActionButton
                            variant="danger"
                            size="xs"
                            disabled={isSubmitting()}
                            onClick={() => void handleDelete(ws.id)}
                          >
                            削除確定
                          </ActionButton>
                        </Show>
                      </div>
                    </div>
                  </div>
                )
              }}
            </For>
          </div>
        </div>
      </DialogShell>

      <Show when={editModalState()}>
        {(state) => (
          <WorkspaceEditModal
            mode={state().mode}
            workspace={
              state().mode === 'edit'
                ? (
                    state() as {
                      mode: 'edit'
                      workspace: WorkspaceMeta
                    }
                  ).workspace
                : undefined
            }
            existingIds={existingIds()}
            onSubmit={(input) => handleEditSubmit(state(), input)}
            onClose={() => setEditModalState(null)}
          />
        )}
      </Show>
    </ModalOverlay>
  )
}
