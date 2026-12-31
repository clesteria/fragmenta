import {
  createEffect,
  createSignal,
  For,
  onCleanup,
  Show,
  untrack,
} from 'solid-js'
import { Portal, type JSX } from '@solidjs/web'
import {
  BookOpen,
  Check,
  Cloud,
  Copy,
  Download,
  MoreVertical,
  Plus,
  Settings2,
  Trash2,
} from '@lucide/solid'
import {
  getLocalDefaultByosConfig,
  getStorageProviderMeta,
  RemoteConflictError,
  resolveWorkspaceByosConfig,
  type ByosConfig,
  type PendingRemoteConnectDraft,
} from '../../byos'
import { resolveLocalizedErrorMessage } from '../../domain'
import { DEFAULT_LOCALE, type Locale } from '../../domain/i18n'
import {
  handleMenuArrowNavigation,
  useDismissableLayer,
  useModalEscape,
} from '../../hooks'
import { clampMenuPosition, type Point } from '../../hooks/menuUtils'
import type { NoteSortBy, WorkspaceIconKey, WorkspaceMeta } from '../../types'
import { ActionButton } from '../ui/ActionButton'
import { MENU_SURFACE_CLASS, MenuItem } from '../ui/ContextMenu'
import { DialogShell } from '../ui/DialogShell'
import { IconButton } from '../ui/IconButton'
import { ModalHeader } from '../ui/ModalHeader'
import { ModalOverlay } from '../ui/ModalOverlay'
import { StatusBanner } from '../ui/StatusBanner'
import { WorkspaceIcon } from '../workspaceIcons'
import {
  WorkspaceBasicModal,
  type WorkspaceBasicSubmitInput,
} from './WorkspaceBasicModal'
import { isByosConfigEqual } from './ByosConfigFields'
import { WorkspaceRemoteModal } from './WorkspaceRemoteModal'

interface WorkspaceModalProps {
  locale?: Locale
  workspaces: WorkspaceMeta[]
  activeWorkspaceId: string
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
  ) => Promise<'connected' | 'redirecting'>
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
  onLogout?: (workspaceId?: string) => void
  initialEditWorkspaceId?: string | null
  directEditOnly?: boolean
  onExportAllWorkspaces?: () => Promise<void>
  getWorkspaceAutoSync?: (workspaceId: string) => boolean
  onSaveWorkspaceAutoSync?: (workspaceId: string, enabled: boolean) => void
  onClose: () => void
}

type ModalSubView =
  | { kind: 'basic-create' }
  | { kind: 'basic-edit'; workspace: WorkspaceMeta }
  | { kind: 'remote-connect' }
  | { kind: 'remote-edit'; workspace: WorkspaceMeta }
  | null

interface RowMenuState {
  workspace: WorkspaceMeta
  anchorEl: HTMLElement
  x: number
  y: number
}

/**
 * 右下に小さな `+` バッジを重ねたアイコンラッパー。
 */
function PlusBadgeIcon(props: { children: JSX.Element; badgeClass: string }) {
  return (
    <span
      aria-hidden="true"
      class="relative flex h-4.5 w-4.5 items-center justify-center"
    >
      {props.children}
      <span
        class={`absolute -right-1 -bottom-1 inline-flex h-2.5 w-2.5 items-center justify-center rounded-full ${props.badgeClass}`}
      >
        <Plus class="h-2 w-2" stroke-width={3} aria-hidden="true" />
      </span>
    </span>
  )
}

/**
 * ワークスペースの一覧・切り替え・削除を行う管理モーダル。
 */
export function WorkspaceModal(props: WorkspaceModalProps) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const initialEditTarget = untrack(() =>
    props.initialEditWorkspaceId
      ? props.workspaces.find((w) => w.id === props.initialEditWorkspaceId)
      : undefined,
  )
  const [subView, setSubView] = createSignal<ModalSubView>(
    initialEditTarget
      ? { kind: 'remote-edit', workspace: initialEditTarget }
      : null,
  )
  const [rowMenuState, setRowMenuState] = createSignal<RowMenuState | null>(
    null,
  )
  let rowMenuPanelEl: HTMLDivElement | undefined
  const [rowMenuPos, setRowMenuPos] = createSignal<Point>({ x: 0, y: 0 })

  const [confirmDeleteId, setConfirmDeleteId] = createSignal<string | null>(
    null,
  )
  const [copiedWorkspaceId, setCopiedWorkspaceId] = createSignal<string | null>(
    null,
  )
  const [formError, setFormError] = createSignal<string | null>(null)
  const [isSubmitting, setIsSubmitting] = createSignal(false)
  const [isExportingAll, setIsExportingAll] = createSignal(false)

  useDismissableLayer({
    isOpen: () => rowMenuState() !== null,
    onDismiss: () => setRowMenuState(null),
    containerRef: () => rowMenuPanelEl,
    ignoreRefs: () => [rowMenuState()?.anchorEl],
  })

  createEffect(rowMenuState, (state) => {
    if (!state || !rowMenuPanelEl) return
    const rect = rowMenuPanelEl.getBoundingClientRect()
    const pos = clampMenuPosition(
      state.x - rect.width,
      state.y,
      rect.width,
      rect.height,
      window.innerWidth,
      window.innerHeight,
    )
    setRowMenuPos(pos)
  })

  const openRowMenu = (ws: WorkspaceMeta, anchorEl: HTMLElement) => {
    const current = rowMenuState()
    if (current?.workspace.id === ws.id) {
      setRowMenuState(null)
      return
    }
    const rect = anchorEl.getBoundingClientRect()
    setRowMenuPos(
      clampMenuPosition(
        rect.right - 176,
        rect.bottom + 4,
        176,
        160,
        window.innerWidth,
        window.innerHeight,
      ),
    )
    setRowMenuState({
      workspace: ws,
      anchorEl,
      x: rect.right,
      y: rect.bottom + 4,
    })
  }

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

  const handleBasicSubmit = async (
    current:
      | { kind: 'basic-create' }
      | { kind: 'basic-edit'; workspace: WorkspaceMeta },
    input: WorkspaceBasicSubmitInput,
  ) => {
    if (current.kind === 'basic-create') {
      await props.onCreateWorkspace({
        name: input.name,
        icon: input.icon,
        showNoteDate: input.showNoteDate,
        noteDateFormat: input.noteDateFormat,
        focusNoteDateFormat: input.focusNoteDateFormat,
        readOnlySortBy: input.readOnlySortBy,
        byosConfig: getLocalDefaultByosConfig(),
      })
      return
    }
    await props.onUpdateWorkspace(current.workspace.id, {
      name: input.name,
      id: current.workspace.id,
      icon: input.icon,
      showNoteDate: input.showNoteDate,
      noteDateFormat: input.noteDateFormat,
      focusNoteDateFormat: input.focusNoteDateFormat,
      readOnlySortBy: input.readOnlySortBy,
      byosConfig: current.workspace.byosConfig,
    })
  }

  const handleRemoteSave = async (
    workspace: WorkspaceMeta,
    byosConfig: ByosConfig,
    options?: { skipAfterSaveCheck?: boolean; autoSync?: boolean },
  ) => {
    const prevConfig = resolveWorkspaceByosConfig(workspace)
    if (
      !options?.skipAfterSaveCheck &&
      typeof options?.autoSync === 'boolean' &&
      isByosConfigEqual(prevConfig, byosConfig)
    ) {
      props.onSaveWorkspaceAutoSync?.(workspace.id, options.autoSync)
      return workspace
    }
    const updated = await props.onUpdateWorkspace(workspace.id, {
      name: workspace.name,
      id: workspace.id,
      icon: workspace.icon as WorkspaceIconKey | undefined,
      showNoteDate: workspace.showNoteDate,
      noteDateFormat: workspace.noteDateFormat,
      focusNoteDateFormat: workspace.focusNoteDateFormat,
      readOnlySortBy: workspace.readOnlySortBy,
      byosConfig,
    })
    if (typeof options?.autoSync === 'boolean') {
      props.onSaveWorkspaceAutoSync?.(updated.id, options.autoSync)
    }
    if (!options?.skipAfterSaveCheck) {
      props.onAfterSaveByosConfig?.(
        updated.id,
        prevConfig,
        resolveWorkspaceByosConfig(updated),
      )
    }
    return updated
  }

  const closeSubView = () => {
    setSubView(null)
    if (props.directEditOnly) {
      props.onClose()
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
                <div class="flex items-center gap-1.5">
                  <Show when={props.onExportAllWorkspaces}>
                    <IconButton
                      variant="default"
                      disabled={isSubmitting() || isExportingAll()}
                      onClick={() => void handleExportAll()}
                      title={
                        isExportingAll()
                          ? 'Exporting...'
                          : 'Export all workspaces (.json.gz)'
                      }
                      label={
                        isExportingAll()
                          ? 'Exporting...'
                          : 'Export all workspaces (.json.gz)'
                      }
                      icon={<Download class="h-4.5 w-4.5" aria-hidden="true" />}
                    />
                  </Show>
                  <IconButton
                    variant="default"
                    disabled={isSubmitting()}
                    onClick={() => {
                      setFormError(null)
                      setConfirmDeleteId(null)
                      setRowMenuState(null)
                      setSubView({ kind: 'remote-connect' })
                    }}
                    title="Connect remote"
                    label="Connect remote"
                    icon={
                      <PlusBadgeIcon badgeClass="bg-th-bg text-current">
                        <Cloud class="h-4.5 w-4.5" aria-hidden="true" />
                      </PlusBadgeIcon>
                    }
                  />
                  <IconButton
                    variant="primary"
                    disabled={isSubmitting()}
                    active={!isSubmitting()}
                    onClick={() => {
                      setFormError(null)
                      setConfirmDeleteId(null)
                      setRowMenuState(null)
                      setSubView({ kind: 'basic-create' })
                    }}
                    title="Create workspace"
                    label="Create workspace"
                    icon={
                      <PlusBadgeIcon badgeClass="bg-th-accent text-th-on-accent">
                        <BookOpen class="h-4.5 w-4.5" aria-hidden="true" />
                      </PlusBadgeIcon>
                    }
                  />
                </div>
              }
              onClose={() => props.onClose()}
            />

            <div class="space-y-4 overflow-y-auto p-5">
              <Show when={formError()}>
                {(err) => <StatusBanner variant="danger">{err()}</StatusBanner>}
              </Show>

              <div class="space-y-2">
                <For each={props.workspaces}>
                  {(ws) => {
                    const isActive = () => ws.id === props.activeWorkspaceId
                    const isConfirmingDelete = () => confirmDeleteId() === ws.id
                    const isMenuOpen = () =>
                      rowMenuState()?.workspace.id === ws.id

                    return (
                      <div
                        class={[
                          'rounded-xl border p-3 transition-colors',
                          isActive()
                            ? 'border-th-accent bg-th-accent/5'
                            : 'border-th-border bg-th-surface',
                        ]}
                      >
                        <div class="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => props.onSelectWorkspace(ws.id)}
                            class="min-w-0 flex-1 text-left"
                          >
                            <div class="flex items-center gap-2">
                              <span
                                data-accent={ws.accent}
                                class="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-th-accent text-th-on-accent"
                              >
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
                                <IconButton
                                  disabled={isSubmitting()}
                                  active={isMenuOpen()}
                                  aria-haspopup="menu"
                                  aria-expanded={
                                    isMenuOpen() ? 'true' : 'false'
                                  }
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    if (
                                      e.currentTarget instanceof HTMLElement
                                    ) {
                                      openRowMenu(ws, e.currentTarget)
                                    }
                                  }}
                                  title="Workspace actions"
                                  label={`Actions for ${ws.name}`}
                                  icon={
                                    <MoreVertical
                                      class="h-4 w-4"
                                      aria-hidden="true"
                                    />
                                  }
                                />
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
            </div>
          </DialogShell>
        </ModalOverlay>
      </Show>

      <Show when={rowMenuState()}>
        {(menu) => {
          const ws = () => menu().workspace
          const isCopied = () => copiedWorkspaceId() === ws().id
          const isDeleteDisabled = () =>
            isSubmitting() || props.workspaces.length <= 1
          return (
            <Portal mount={document.body}>
              <div
                ref={(el) => {
                  rowMenuPanelEl = el
                }}
                role="menu"
                tabindex={-1}
                aria-label={`Actions for ${ws().name}`}
                style={{
                  left: `${rowMenuPos().x}px`,
                  top: `${rowMenuPos().y}px`,
                }}
                onKeyDown={(e) => handleMenuArrowNavigation(e, rowMenuPanelEl)}
                class={`fixed z-[71] min-w-44 select-none ${MENU_SURFACE_CLASS}`}
              >
                <MenuItem
                  icon={
                    <Settings2
                      class="h-3.5 w-3.5 shrink-0 text-th-text-muted"
                      aria-hidden="true"
                    />
                  }
                  onClick={() => {
                    const target = ws()
                    setRowMenuState(null)
                    setFormError(null)
                    setConfirmDeleteId(null)
                    setSubView({ kind: 'basic-edit', workspace: target })
                  }}
                >
                  Basic settings
                </MenuItem>
                <MenuItem
                  icon={
                    <Cloud
                      class="h-3.5 w-3.5 shrink-0 text-th-text-muted"
                      aria-hidden="true"
                    />
                  }
                  onClick={() => {
                    const target = ws()
                    setRowMenuState(null)
                    setFormError(null)
                    setConfirmDeleteId(null)
                    setSubView({ kind: 'remote-edit', workspace: target })
                  }}
                >
                  Remote settings
                </MenuItem>
                <MenuItem
                  icon={
                    isCopied() ? (
                      <Check
                        class="h-3.5 w-3.5 shrink-0 text-th-accent"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy
                        class="h-3.5 w-3.5 shrink-0 text-th-text-muted"
                        aria-hidden="true"
                      />
                    )
                  }
                  onClick={() => {
                    const targetId = ws().id
                    setRowMenuState(null)
                    void handleCopyWorkspaceId(targetId)
                  }}
                >
                  {isCopied() ? 'Copied ID' : 'Copy ID'}
                </MenuItem>
                <MenuItem
                  variant="danger"
                  disabled={isDeleteDisabled()}
                  icon={
                    <Trash2 class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  }
                  onClick={() => {
                    const targetId = ws().id
                    setRowMenuState(null)
                    setConfirmDeleteId(targetId)
                  }}
                >
                  Delete
                </MenuItem>
              </div>
            </Portal>
          )
        }}
      </Show>

      <Show
        when={
          subView()?.kind === 'basic-create' || subView()?.kind === 'basic-edit'
        }
      >
        {(() => {
          const current = subView() as
            | { kind: 'basic-create' }
            | { kind: 'basic-edit'; workspace: WorkspaceMeta }
          return (
            <WorkspaceBasicModal
              locale={locale()}
              mode={current.kind === 'basic-create' ? 'create' : 'edit'}
              workspace={
                current.kind === 'basic-edit' ? current.workspace : undefined
              }
              onSubmit={(input) => handleBasicSubmit(current, input)}
              onClose={closeSubView}
            />
          )
        })()}
      </Show>

      <Show
        when={
          subView()?.kind === 'remote-connect' ||
          subView()?.kind === 'remote-edit'
        }
      >
        {(() => {
          const current = subView() as
            | { kind: 'remote-connect' }
            | { kind: 'remote-edit'; workspace: WorkspaceMeta }
          return (
            <WorkspaceRemoteModal
              locale={locale()}
              mode={current.kind === 'remote-connect' ? 'connect' : 'edit'}
              existingWorkspaces={props.workspaces}
              workspace={
                current.kind === 'remote-edit' ? current.workspace : undefined
              }
              initialAutoSync={
                current.kind === 'remote-edit'
                  ? (props.getWorkspaceAutoSync?.(current.workspace.id) ?? true)
                  : true
              }
              onSaveRemoteConfig={
                current.kind === 'remote-edit'
                  ? (cfg, autoSync) =>
                      handleRemoteSave(current.workspace, cfg, {
                        autoSync,
                      }).then(() => undefined)
                  : undefined
              }
              onConnectRemoteById={props.onConnectRemoteById}
              onLoginAfterSave={
                current.kind === 'remote-edit' && props.onLogin
                  ? async (cfg) => {
                      const saved = await handleRemoteSave(
                        current.workspace,
                        cfg,
                        { skipAfterSaveCheck: true },
                      )
                      if (saved.id !== props.activeWorkspaceId) {
                        props.onSelectWorkspace(saved.id)
                      }
                      props.onLogin?.()
                    }
                  : undefined
              }
              onLogout={
                current.kind === 'remote-edit' && props.onLogout
                  ? () => props.onLogout?.(current.workspace.id)
                  : undefined
              }
              onClose={closeSubView}
            />
          )
        })()}
      </Show>
    </>
  )
}
