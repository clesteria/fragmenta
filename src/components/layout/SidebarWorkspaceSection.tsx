import { createMemo, createSignal, For, onSettled, Show } from 'solid-js'
import { Check, ChevronDown, Settings } from '@lucide/solid'
import {
  focusInitialMenuItem,
  handleMenuArrowNavigation,
  useDismissableLayer,
} from '../../hooks'
import type { WorkspaceMeta } from '../../types'
import { MENU_SURFACE_CLASS } from '../ui/ContextMenu'
import { WorkspaceIcon } from '../workspaceIcons'

export interface SidebarWorkspaceSectionHandle {
  toggleWorkspaceMenu: () => boolean
}

interface SidebarWorkspaceSectionProps {
  workspaces: WorkspaceMeta[]
  activeWorkspaceId: string
  workspacesEnabled?: boolean
  canManageWorkspaces?: boolean
  pendingWorkspaceIds?: string[]
  hasPendingChanges?: boolean
  onSelectWorkspace: (id: string) => void
  onOpenWorkspaceModal: () => void
  onRequireSyncDecision?: (onResolved: () => void) => void
  onCloseMobile?: () => void
  onHandleReady?: (handle: SidebarWorkspaceSectionHandle) => void
}

/**
 * サイドバーヘッダーに統合されたワークスペース切り替え・管理ドロップダウン。
 */
export function SidebarWorkspaceSection(props: SidebarWorkspaceSectionProps) {
  const [isOpen, setIsOpen] = createSignal(false)
  let containerEl: HTMLDivElement | undefined
  let menuEl: HTMLDivElement | undefined

  const isWorkspacesEnabled = () => props.workspacesEnabled !== false
  const activeWorkspace = createMemo(
    () =>
      props.workspaces.find((ws) => ws.id === props.activeWorkspaceId) ??
      props.workspaces[0],
  )
  const pendingSet = createMemo(() => new Set(props.pendingWorkspaceIds ?? []))
  const hasOtherPending = createMemo(() =>
    (props.pendingWorkspaceIds ?? []).some(
      (id) => id !== props.activeWorkspaceId,
    ),
  )

  useDismissableLayer({
    isOpen,
    onDismiss: () => setIsOpen(false),
    containerRef: () => containerEl,
  })

  const openMenuWithFocus = () => {
    setIsOpen(true)
    window.requestAnimationFrame(() => {
      focusInitialMenuItem(menuEl)
    })
  }

  const toggleWorkspaceMenu = (): boolean => {
    if (!isWorkspacesEnabled()) return false
    if (!isOpen()) {
      if (props.hasPendingChanges && props.onRequireSyncDecision) {
        props.onRequireSyncDecision(() => openMenuWithFocus())
        return true
      }
      openMenuWithFocus()
      return true
    }
    setIsOpen(false)
    return true
  }

  onSettled(() => {
    props.onHandleReady?.({
      toggleWorkspaceMenu,
    })
  })

  return (
    <div ref={containerEl} class="relative min-w-0 flex-1">
      <Show
        when={isWorkspacesEnabled()}
        fallback={
          <div class="flex w-full min-w-0 items-center gap-2.5 px-1.5 py-1">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-th-accent text-th-on-accent shadow-xs">
              <WorkspaceIcon
                icon={activeWorkspace()?.icon}
                class="h-4.5 w-4.5"
              />
            </div>
            <span class="min-w-0 flex-1 truncate text-sm font-bold tracking-tight text-th-text">
              {activeWorkspace()?.name ?? 'Workspace'}
            </span>
          </div>
        }
      >
        <button
          type="button"
          onClick={() => {
            if (
              !isOpen() &&
              props.hasPendingChanges &&
              props.onRequireSyncDecision
            ) {
              props.onRequireSyncDecision(() => setIsOpen(true))
              return
            }
            setIsOpen((prev) => !prev)
          }}
          aria-haspopup="menu"
          aria-expanded={isOpen() ? 'true' : 'false'}
          aria-label="Switch workspace"
          class="flex w-full min-w-0 items-center gap-2.5 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-th-hover-tint"
        >
          <div
            data-accent={activeWorkspace()?.accent}
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-th-accent text-th-on-accent shadow-xs"
          >
            <WorkspaceIcon icon={activeWorkspace()?.icon} class="h-4.5 w-4.5" />
          </div>
          <span class="min-w-0 flex-1 truncate text-sm font-bold tracking-tight text-th-text">
            {activeWorkspace()?.name ?? 'Workspace'}
          </span>
          <Show when={hasOtherPending()}>
            <span
              title="Other workspaces have unsynced changes"
              aria-label="Other workspaces have unsynced changes"
              class="h-2 w-2 shrink-0 rounded-full bg-th-warning"
            />
          </Show>
          <ChevronDown
            class={
              isOpen()
                ? 'h-4 w-4 shrink-0 text-th-text-muted transition-transform duration-150 rotate-180'
                : 'h-4 w-4 shrink-0 text-th-text-muted transition-transform duration-150'
            }
            aria-hidden="true"
          />
        </button>

        <Show when={isOpen()}>
          <div
            ref={menuEl}
            role="menu"
            tabindex={-1}
            aria-label="Workspace list"
            onKeyDown={(e) => {
              handleMenuArrowNavigation(e, menuEl)
            }}
            class={`absolute top-full left-0 z-30 mt-1.5 w-60 max-w-[calc(100vw-2rem)] ${MENU_SURFACE_CLASS} p-1.5`}
          >
            <div class="max-h-60 space-y-0.5 overflow-y-auto">
              <For each={props.workspaces}>
                {(ws) => {
                  const isSelected = () => ws.id === props.activeWorkspaceId
                  const isPending = () => pendingSet().has(ws.id)
                  return (
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={isSelected() ? 'true' : 'false'}
                      onClick={() => {
                        props.onSelectWorkspace(ws.id)
                        setIsOpen(false)
                        props.onCloseMobile?.()
                      }}
                      class={[
                        'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors',
                        isSelected()
                          ? 'bg-th-accent-soft font-semibold text-th-accent-text'
                          : 'text-th-text hover:bg-th-hover-tint',
                      ]}
                    >
                      <span
                        data-accent={ws.accent}
                        class="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-th-accent text-th-on-accent"
                      >
                        <WorkspaceIcon icon={ws.icon} class="h-3 w-3" />
                      </span>
                      <span class="min-w-0 flex-1 truncate">{ws.name}</span>
                      <Show when={isPending()}>
                        <span
                          title="Has unsynced changes"
                          aria-label="Has unsynced changes"
                          class="h-2 w-2 shrink-0 rounded-full bg-th-warning"
                        />
                      </Show>
                      <Show when={isSelected()}>
                        <Check
                          class="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      </Show>
                    </button>
                  )
                }}
              </For>
            </div>

            <Show when={props.canManageWorkspaces ?? isWorkspacesEnabled()}>
              <div class="my-1 border-t border-th-border" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsOpen(false)
                  props.onOpenWorkspaceModal()
                  props.onCloseMobile?.()
                }}
                class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-th-text-muted transition-colors hover:bg-th-hover-tint hover:text-th-text"
              >
                <Settings class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Workspace</span>
              </button>
            </Show>
          </div>
        </Show>
      </Show>
    </div>
  )
}
