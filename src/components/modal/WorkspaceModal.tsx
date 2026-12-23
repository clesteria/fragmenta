import { createSignal, For, onCleanup, Show, untrack } from 'solid-js'
import { Check, Copy, Download, Pencil, Plus, Trash2 } from 'lucide-solid'
import {
  getLocalDefaultByosConfig,
  getStorageProviderMeta,
  RemoteConflictError,
  resolveWorkspaceByosConfig,
  type ByosConfig,
  type PendingRemoteConnectDraft,
} from '../../byos'
import { resolveLocalizedErrorMessage } from '../../domain'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { useModalEscape, type WorkspaceConflictState } from '../../hooks'
import type { NoteSortBy, WorkspaceIconKey, WorkspaceMeta } from '../../types'
import { ActionButton } from '../ui/ActionButton'
import { ConflictBanner } from '../ui/ConflictBanner'
import { DialogShell } from '../ui/DialogShell'
import { IconButton } from '../ui/IconButton'
import { ModalHeader } from '../ui/ModalHeader'
import { ModalOverlay } from '../ui/ModalOverlay'
import { StatusBanner } from '../ui/StatusBanner'
import { WorkspaceIcon } from '../workspaceIcons'
import { WorkspaceEditModal } from './WorkspaceEditModal'

interface WorkspaceModalProps {
  locale?: Locale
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
    focusNoteDateFormat?: string
    readOnlySortBy?: NoteSortBy
    byosConfig?: ByosConfig
  }) => Promise<WorkspaceMeta>
  onConnectRemoteById?: (
    input: PendingRemoteConnectDraft,
    options?: { forceOAuthRedirect?: boolean },
  ) => Promise<'connected' | 'missing' | 'redirecting'>
  onUpdateWorkspace: (
    oldId: string,
    input: {
      name: string
      id: string
      icon?: WorkspaceIconKey
      showNoteDate?: boolean
      noteDateFormat?: string
      focusNoteDateFormat?: string
      readOnlySortBy?: NoteSortBy
      byosConfig?: ByosConfig
    },
  ) => Promise<WorkspaceMeta>
  onDeleteWorkspace: (id: string) => Promise<void>
  onAfterSaveByosConfig?: (
    workspaceId: string,
    prevConfig: ByosConfig,
    nextConfig: ByosConfig,
  ) => void
  onLogin?: () => void
  onLogout?: () => void
  initialEditWorkspaceId?: string | null
  directEditOnly?: boolean
  onAcceptRemoteConflict?: () => Promise<void>
  onOverwriteConflict?: () => Promise<void>
  onExportAllWorkspaces?: () => Promise<void>
  onClose: () => void
}

/**
 * ワークスペースの一覧・切り替え・削除・コンフリクト解決を行う管理モーダル。
 */
export function WorkspaceModal(props: WorkspaceModalProps) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const initialEditTarget = untrack(() =>
    props.initialEditWorkspaceId
      ? props.workspaces.find((w) => w.id === props.initialEditWorkspaceId)
      : undefined,
  )
  const [editModalState, setEditModalState] = createSignal<
    { mode: 'create' } | { mode: 'edit'; workspace: WorkspaceMeta } | null
  >(initialEditTarget ? { mode: 'edit', workspace: initialEditTarget } : null)
  const [confirmDeleteId, setConfirmDeleteId] = createSignal<string | null>(
    null,
  )
  const [copiedWorkspaceId, setCopiedWorkspaceId] = createSignal<string | null>(
    null,
  )
  const [formError, setFormError] = createSignal<string | null>(null)
  const [isSubmitting, setIsSubmitting] = createSignal(false)
  const [isExportingAll, setIsExportingAll] = createSignal(false)

  const handleExportAll = async () => {
    if (!props.onExportAllWorkspaces || isExportingAll()) return
    setFormError(null)
    setIsExportingAll(true)
    try {
      await props.onExportAllWorkspaces()
    } catch (err) {
      setFormError(
        resolveLocalizedErrorMessage(err, locale(), {
          en: 'Failed to export all workspaces',
          ja: '全 Workspace のエクスポートに失敗しました',
        }),
      )
    } finally {
      setIsExportingAll(false)
    }
  }

  let copiedTimer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => {
    if (copiedTimer !== undefined) {
      clearTimeout(copiedTimer)
    }
  })

  const handleCopyWorkspaceId = async (workspaceId: string) => {
    try {
      await navigator.clipboard.writeText(workspaceId)
      setCopiedWorkspaceId(workspaceId)
      if (copiedTimer !== undefined) {
        clearTimeout(copiedTimer)
      }
      copiedTimer = setTimeout(() => {
        setCopiedWorkspaceId(null)
      }, 1500)
    } catch {
      // クリップボードアクセス不可時は無視
    }
  }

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
        resolveLocalizedErrorMessage(err, locale(), {
          en: 'Failed to delete workspace',
          ja: 'Workspace の削除に失敗しました',
        }),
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
      focusNoteDateFormat?: string
      readOnlySortBy?: NoteSortBy
      byosConfig?: ByosConfig
    },
    options?: { skipAfterSaveCheck?: boolean },
  ) => {
    if (current.mode === 'create') {
      const created = await props.onCreateWorkspace({
        name: input.name,
        id: input.id || undefined,
        icon: input.icon,
        showNoteDate: input.showNoteDate,
        noteDateFormat: input.noteDateFormat,
        focusNoteDateFormat: input.focusNoteDateFormat,
        readOnlySortBy: input.readOnlySortBy,
        byosConfig: input.byosConfig,
      })
      if (!options?.skipAfterSaveCheck) {
        props.onAfterSaveByosConfig?.(
          created.id,
          getLocalDefaultByosConfig(),
          resolveWorkspaceByosConfig(created),
        )
      }
      return created
    } else {
      const prevConfig = resolveWorkspaceByosConfig(current.workspace)
      const updated = await props.onUpdateWorkspace(current.workspace.id, {
        name: input.name,
        id: input.id,
        icon: input.icon,
        showNoteDate: input.showNoteDate,
        noteDateFormat: input.noteDateFormat,
        focusNoteDateFormat: input.focusNoteDateFormat,
        readOnlySortBy: input.readOnlySortBy,
        byosConfig: input.byosConfig,
      })
      if (!options?.skipAfterSaveCheck) {
        props.onAfterSaveByosConfig?.(
          updated.id,
          prevConfig,
          resolveWorkspaceByosConfig(updated),
        )
      }
      return updated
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
        resolveLocalizedErrorMessage(err, locale(), {
          en: 'Failed to load latest workspaces',
          ja: '最新の Workspace の読み込みに失敗しました',
        }),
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
        resolveLocalizedErrorMessage(err, locale(), {
          en: 'Failed to overwrite workspaces',
          ja: 'Workspace の上書きに失敗しました',
        }),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <Show when={!props.directEditOnly}>
        <ModalOverlay onClose={() => props.onClose()}>
          <DialogShell
            ariaLabel="Manage workspaces"
            size="lg"
            surface="bg"
            scrollable
          >
            <ModalHeader
              title="Workspace"
              actions={
                <IconButton
                  variant="primary"
                  disabled={isSubmitting()}
                  active={!isSubmitting()}
                  onClick={() => {
                    setFormError(null)
                    setConfirmDeleteId(null)
                    setEditModalState({ mode: 'create' })
                  }}
                  title="Create workspace"
                  label="Create workspace"
                  icon={<Plus class="h-4.5 w-4.5" aria-hidden="true" />}
                />
              }
              onClose={() => props.onClose()}
            />

            <div class="space-y-4 overflow-y-auto p-5">
              <Show when={props.workspaceConflict}>
                {(conflict) => (
                  <ConflictBanner
                    title={getLocalizedText(locale(), {
                      en: 'Workspace list has been updated on another device or browser',
                      ja: '他の端末やブラウザで Workspace 一覧が更新されています',
                    })}
                    description={getLocalizedText(locale(), {
                      en: `A conflict occurred while applying "${conflict().operationLabel}". Load the latest list or overwrite with your current operation.`,
                      ja: `${conflict().operationLabel} の反映中に競合が発生しました。最新の一覧を読み込むか、現在の操作で上書きするかを選択してください。`,
                    })}
                    acceptLabel="Load latest (discard changes)"
                    overwriteLabel="Overwrite with these changes"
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
                                <WorkspaceIcon
                                  icon={ws.icon}
                                  class="h-3.5 w-3.5"
                                />
                              </span>
                              <span class="truncate text-sm font-semibold text-th-text">
                                {ws.name}
                              </span>
                              <Show when={isActive()}>
                                <span class="shrink-0 rounded-full bg-th-accent/15 px-2 py-0.5 text-3xs font-semibold text-th-accent">
                                  Active
                                </span>
                              </Show>
                              {(() => {
                                const cfg = resolveWorkspaceByosConfig(ws)
                                const label =
                                  cfg.mode === 'local'
                                    ? 'Local'
                                    : getStorageProviderMeta(cfg.provider).label
                                return (
                                  <span class="shrink-0 rounded-full border border-th-border bg-th-bg px-1.5 py-0.5 text-3xs font-medium text-th-text-muted">
                                    {label}
                                  </span>
                                )
                              })()}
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
                                  <IconButton
                                    disabled={isSubmitting()}
                                    onClick={() =>
                                      void handleCopyWorkspaceId(ws.id)
                                    }
                                    title={
                                      copiedWorkspaceId() === ws.id
                                        ? 'Copied workspace ID'
                                        : 'Copy workspace ID'
                                    }
                                    label={`Copy ID for ${ws.name}`}
                                    icon={
                                      copiedWorkspaceId() === ws.id ? (
                                        <Check
                                          class="h-3.5 w-3.5 text-th-accent"
                                          aria-hidden="true"
                                        />
                                      ) : (
                                        <Copy
                                          class="h-3.5 w-3.5"
                                          aria-hidden="true"
                                        />
                                      )
                                    }
                                  />
                                  <IconButton
                                    disabled={isSubmitting()}
                                    onClick={() => {
                                      setFormError(null)
                                      setConfirmDeleteId(null)
                                      setEditModalState({
                                        mode: 'edit',
                                        workspace: ws,
                                      })
                                    }}
                                    title="Edit workspace"
                                    label={`Edit ${ws.name}`}
                                    icon={
                                      <Pencil
                                        class="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                    }
                                  />
                                  <IconButton
                                    variant="danger"
                                    disabled={
                                      isSubmitting() ||
                                      props.workspaces.length <= 1
                                    }
                                    onClick={() => setConfirmDeleteId(ws.id)}
                                    title={
                                      props.workspaces.length <= 1
                                        ? 'Cannot delete the last workspace'
                                        : 'Delete workspace'
                                    }
                                    label={`Delete ${ws.name}`}
                                    class="disabled:cursor-not-allowed"
                                    icon={
                                      <Trash2
                                        class="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                    }
                                  />
                                </>
                              }
                            >
                              <ActionButton
                                variant="secondary"
                                size="xs"
                                disabled={isSubmitting()}
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Cancel
                              </ActionButton>
                              <ActionButton
                                variant="danger"
                                size="xs"
                                disabled={isSubmitting()}
                                onClick={() => void handleDelete(ws.id)}
                              >
                                Confirm delete
                              </ActionButton>
                            </Show>
                          </div>
                        </div>
                      </div>
                    )
                  }}
                </For>
              </div>

              <Show when={props.onExportAllWorkspaces}>
                <div class="flex justify-end border-t border-th-border pt-3">
                  <ActionButton
                    variant="secondary"
                    disabled={isSubmitting() || isExportingAll()}
                    onClick={() => void handleExportAll()}
                  >
                    <Download class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {isExportingAll()
                        ? 'Exporting...'
                        : 'Export all workspaces (.json.gz)'}
                    </span>
                  </ActionButton>
                </div>
              </Show>
            </div>
          </DialogShell>
        </ModalOverlay>
      </Show>

      <Show when={editModalState()}>
        {(state) => (
          <WorkspaceEditModal
            locale={locale()}
            mode={state().mode}
            existingWorkspaces={props.workspaces}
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
            onSubmit={(input) => {
              const current = state()
              return handleEditSubmit(current, input).then(() => undefined)
            }}
            onConnectRemoteById={props.onConnectRemoteById}
            onLoginAfterSave={
              props.onLogin
                ? async (input) => {
                    const current = state()
                    const saved = await handleEditSubmit(current, input, {
                      skipAfterSaveCheck: true,
                    })
                    if (saved.id !== props.activeWorkspaceId) {
                      props.onSelectWorkspace(saved.id)
                    }
                    props.onLogin?.()
                  }
                : undefined
            }
            onLogout={props.onLogout}
            onClose={() => {
              setEditModalState(null)
              if (props.directEditOnly) {
                props.onClose()
              }
            }}
          />
        )}
      </Show>
    </>
  )
}
