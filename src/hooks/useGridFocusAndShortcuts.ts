import {
  createEffect,
  createMemo,
  createSignal,
  on,
  type Accessor,
} from 'solid-js'
import type { BulkActionBarHandle } from '../components/layout/BulkActionBar'
import type { SidebarWorkspaceSectionHandle } from '../components/layout/SidebarWorkspaceSection'
import type { SortBarHandle } from '../components/layout/SortBar'
import type { TopActionBarHandle } from '../components/layout/TopActionBar'
import type { MasonryGridHandle } from '../components/masonry/MasonryGrid'
import type { ModalState } from '../components/modal/AppModals'
import type { resolveAppMode } from '../domain'
import type { MediaFilter, Note, NoteColor } from '../types'
import {
  INITIAL_LOGICAL_FOCUS_STATE,
  findNextSpatialItem,
  findSectionEdgeSpatialItem,
  isLogicalFocusActionEnabled,
  reduceLogicalFocusState,
  type LogicalActionContext,
  type LogicalFocusAction,
  type LogicalFocusState,
} from './logicalFocus'
import { useGlobalShortcuts } from './useGlobalShortcuts'
import type { ActiveUndoInfo } from './useUiFeedbackState'

export interface UseGridFocusAndShortcutsOptions {
  notes: Accessor<Note[]>
  visibleNoteIds: Accessor<string[]>
  activeWorkspaceId: Accessor<string>
  isReadOnly: Accessor<boolean>
  isOverlayOpen: Accessor<boolean>
  isAnyModalOpen: Accessor<boolean>
  isShortcutHelpOpen: Accessor<boolean>
  isSidebarCollapsed?: Accessor<boolean>
  isMobileSidebarOpen: Accessor<boolean>
  workspacesEnabled?: Accessor<boolean>
  isManagingTags: Accessor<boolean>
  selectedNoteIds: Accessor<string[]>
  singleSelectedNote: Accessor<Note | null>
  activeUndo: Accessor<ActiveUndoInfo | null>
  isByos: Accessor<boolean>
  hasPendingChanges: Accessor<boolean>
  isSyncing: Accessor<boolean>
  appMode: Accessor<ReturnType<typeof resolveAppMode>>
  resolvedTheme: Accessor<'light' | 'dark'>
  searchQuery: Accessor<string>
  selectedDecks: Accessor<readonly unknown[]>
  excludedDecks: Accessor<readonly unknown[]>
  untaggedOnly: Accessor<boolean>
  excludeUntagged: Accessor<boolean>
  pinnedOnly: Accessor<boolean>
  excludePinned: Accessor<boolean>
  chainedOnly: Accessor<boolean>
  excludeChained: Accessor<boolean>
  mediaFilter: Accessor<MediaFilter | null>
  excludedMediaFilter: Accessor<MediaFilter | null>
  selectedColors: Accessor<NoteColor[]>
  excludedColors: Accessor<NoteColor[]>
  selectedTags: Accessor<readonly unknown[]>
  excludedTags: Accessor<readonly unknown[]>
  setModalState: (state: ModalState | null) => void
  setIsConfirmingDiscard: (open: boolean) => void
  setIsSidebarCollapsed: (updater: (prev: boolean) => boolean) => void
  setIsMobileSidebarOpen: (updater: (prev: boolean) => boolean) => void
  setIsShortcutHelpOpen: (open: boolean) => void
  setThemePreference: (theme: 'light' | 'dark') => void
  onSelectAllNotes: () => void
  onToggleNoteSelection: (noteId: string) => void
  onClearSelection: () => void
  onExitTagManage: () => void
  onShareNote: (note: Note) => Promise<void>
  onCreateLinkedNote?: (note: Note) => void
  onCopyNote?: (note: Note) => void
  onToggleCursorPin?: (note: Note) => void
  onRequestDeleteCursorNote?: (note: Note) => void
  onToggleBundleChains: () => void
  onToggleLayoutMode: () => void
  onSyncNow: () => Promise<void>
  onClearFilters: (options?: {
    includeSearch?: boolean
    recordUndo?: boolean
  }) => void
  getMasonryGridHandle: () => MasonryGridHandle | undefined
  getTopActionBarHandle: () => TopActionBarHandle | undefined
  getBulkActionBarHandle: () => BulkActionBarHandle | undefined
  getSortBarHandle?: () => SortBarHandle | undefined
  getWorkspaceMenuHandle?: () => SidebarWorkspaceSectionHandle | undefined
}

/**
 * 論理フォーカス（グリッドカーソル）制御、カードクリック時の選択遷移、およびグローバルショートカット配線を担うフック。
 */
export function useGridFocusAndShortcuts(
  options: UseGridFocusAndShortcutsOptions,
) {
  const [logicalFocus, setLogicalFocus] = createSignal<LogicalFocusState>(
    INITIAL_LOGICAL_FOCUS_STATE,
  )

  createEffect(
    on(
      options.activeWorkspaceId,
      () => {
        setLogicalFocus(INITIAL_LOGICAL_FOCUS_STATE)
      },
      { defer: true },
    ),
  )

  createEffect(() => {
    const currentFocus = logicalFocus()
    if (!currentFocus.itemId) return
    if (!options.visibleNoteIds().includes(currentFocus.itemId)) {
      setLogicalFocus((prev) => reduceLogicalFocusState(prev, null, false))
    }
  })

  const hideGridCursor = () => {
    setLogicalFocus((prev) => reduceLogicalFocusState(prev, prev.itemId, false))
  }

  const isGridCursorVisible = () => {
    const focus = logicalFocus()
    return (
      !options.isOverlayOpen() &&
      focus.region === 'main' &&
      focus.isVisible &&
      focus.itemId !== null
    )
  }

  const activeCursorNote = createMemo(() => {
    const focus = logicalFocus()
    if (!isGridCursorVisible() || !focus.itemId) return null
    return options.notes().find((n) => n.id === focus.itemId) ?? null
  })

  let lastCursorNote: Note | null = null
  const cursorEditFabNote = () => {
    const active = activeCursorNote()
    if (active) {
      lastCursorNote = active
    }
    return active ?? lastCursorNote
  }

  const editableTargetNote = () =>
    options.singleSelectedNote() ??
    (options.selectedNoteIds().length === 0 ? activeCursorNote() : null)

  const hasBreadcrumbFilters = () =>
    options.selectedDecks().length > 0 ||
    options.excludedDecks().length > 0 ||
    options.untaggedOnly() ||
    options.excludeUntagged() ||
    options.pinnedOnly() ||
    options.excludePinned() ||
    options.chainedOnly() ||
    options.excludeChained() ||
    options.mediaFilter() !== null ||
    options.excludedMediaFilter() !== null ||
    options.selectedColors().length > 0 ||
    options.excludedColors().length > 0 ||
    options.selectedTags().length > 0 ||
    options.excludedTags().length > 0

  const isDesktopViewport = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(min-width: 768px)').matches

  const isSidebarOpenNow = () =>
    isDesktopViewport()
      ? !(options.isSidebarCollapsed?.() ?? false)
      : options.isMobileSidebarOpen()

  const buildLogicalActionContext = (): LogicalActionContext => {
    const focus = logicalFocus()
    return {
      region: focus.region,
      activeItemId: focus.isVisible ? focus.itemId : null,
      selectedCount: options.selectedNoteIds().length,
      isReadOnly: options.isReadOnly(),
      isTagManageMode: options.isManagingTags(),
      workspacesEnabled: options.workspacesEnabled?.() ?? true,
      isSidebarOpen: isSidebarOpenNow(),
      sidebarItemKind: null,
    }
  }

  const handleLogicalFocusAction = (action: LogicalFocusAction): boolean => {
    const focus = logicalFocus()
    const masonryGridHandle = options.getMasonryGridHandle()
    switch (action.type) {
      case 'move': {
        const items = masonryGridHandle?.getSpatialItems() ?? []
        const nextId = findNextSpatialItem(
          items,
          focus.itemId,
          action.direction,
        )
        if (!nextId) {
          if (
            !focus.isVisible &&
            focus.itemId !== null &&
            items.some((item) => item.id === focus.itemId)
          ) {
            const targetId = focus.itemId
            setLogicalFocus((prev) =>
              reduceLogicalFocusState(prev, targetId, true),
            )
            masonryGridHandle?.scrollItemIntoView(targetId)
            return true
          }
          if (action.direction === 'down') {
            return masonryGridHandle?.prefetchMoreNormal() ?? false
          }
          return false
        }
        setLogicalFocus((prev) => reduceLogicalFocusState(prev, nextId, true))
        masonryGridHandle?.scrollItemIntoView(nextId)
        return true
      }
      case 'moveToEdge': {
        if (focus.region !== 'main' || !focus.isVisible || !focus.itemId) {
          return false
        }
        const items = masonryGridHandle?.getSpatialItems() ?? []
        const targetId = findSectionEdgeSpatialItem(
          items,
          focus.itemId,
          action.edge,
        )
        if (!targetId) return false
        if (targetId !== focus.itemId) {
          setLogicalFocus((prev) =>
            reduceLogicalFocusState(prev, targetId, true),
          )
        }
        masonryGridHandle?.scrollItemIntoView(targetId)
        return true
      }
      case 'confirm': {
        if (options.isManagingTags()) return false
        const targetId =
          focus.isVisible && focus.itemId
            ? focus.itemId
            : (options.singleSelectedNote()?.id ?? null)
        if (!targetId) return false
        const target = options.notes().find((n) => n.id === targetId)
        if (!target) return false
        options.setModalState({ mode: 'focus', noteId: target.id })
        return true
      }
      case 'toggleSelect': {
        if (options.isReadOnly() || !focus.isVisible || !focus.itemId) {
          return false
        }
        if (options.isManagingTags()) {
          options.onExitTagManage()
        }
        options.onToggleNoteSelection(focus.itemId)
        return true
      }
      case 'cancel': {
        if (options.isManagingTags()) {
          options.onExitTagManage()
          return true
        }
        if (options.selectedNoteIds().length > 0) {
          options.onClearSelection()
          return true
        }
        if (focus.isVisible && focus.itemId !== null) {
          setLogicalFocus((prev) => reduceLogicalFocusState(prev, null, false))
          return true
        }
        return false
      }
      case 'cardAction': {
        if (options.isMobileSidebarOpen()) return false
        const ctx = buildLogicalActionContext()
        if (!isLogicalFocusActionEnabled(action, ctx)) return false

        if (options.selectedNoteIds().length > 0) {
          const bulkHandle = options.getBulkActionBarHandle()
          if (!bulkHandle) return false
          switch (action.action) {
            case 'addTags':
              return bulkHandle.triggerAction('addTag')
            case 'removeTags':
              return bulkHandle.triggerAction('removeTag')
            case 'changeColor':
              return bulkHandle.triggerAction('color')
            case 'togglePin':
              return bulkHandle.triggerAction('pin')
            case 'delete':
              return bulkHandle.triggerAction('delete')
            default:
              return false
          }
        }

        const cursorNote = activeCursorNote()
        if (!cursorNote) return false
        switch (action.action) {
          case 'createLinked':
            if (!options.onCreateLinkedNote) return false
            options.onCreateLinkedNote(cursorNote)
            return true
          case 'copyBody':
            if (!cursorNote.content || !options.onCopyNote) return false
            options.onCopyNote(cursorNote)
            return true
          case 'togglePin':
            if (!options.onToggleCursorPin) return false
            options.onToggleCursorPin(cursorNote)
            return true
          case 'delete':
            if (!options.onRequestDeleteCursorNote) return false
            options.onRequestDeleteCursorNote(cursorNote)
            return true
          default:
            return false
        }
      }
      case 'toggleTopBarMenu': {
        const ctx = buildLogicalActionContext()
        if (!isLogicalFocusActionEnabled(action, ctx)) return false
        switch (action.menu) {
          case 'workspace':
            return options.getWorkspaceMenuHandle?.()?.toggleWorkspaceMenu() ?? false
          case 'appMenu':
            return options.getTopActionBarHandle()?.toggleActionMenu() ?? false
          case 'sort':
            if (options.isReadOnly()) return false
            return options.getSortBarHandle?.()?.toggleSortMenu() ?? false
          case 'notifications':
            return (
              options.getTopActionBarHandle()?.toggleNotifications() ?? false
            )
        }
        return false
      }
      default:
        return false
    }
  }

  const handleNoteClick = (
    note: Note,
    modifiers?: { metaKey?: boolean; ctrlKey?: boolean },
  ) => {
    setLogicalFocus((prev) => reduceLogicalFocusState(prev, note.id, false))
    if (options.isReadOnly()) {
      options.setModalState({ mode: 'focus', noteId: note.id })
      return
    }
    const isModClick = Boolean(modifiers?.metaKey || modifiers?.ctrlKey)
    if (options.selectedNoteIds().length > 0 || isModClick) {
      if (options.isManagingTags()) {
        options.onExitTagManage()
      }
      options.onToggleNoteSelection(note.id)
      return
    }
    options.setModalState({ mode: 'focus', noteId: note.id })
  }

  const handleNoteLongPress = (note: Note) => {
    setLogicalFocus((prev) => reduceLogicalFocusState(prev, note.id, false))
    if (options.isReadOnly()) return
    if (options.isManagingTags()) {
      options.onExitTagManage()
    }
    options.onToggleNoteSelection(note.id)
  }

  useGlobalShortcuts({
    isReadOnly: options.isReadOnly,
    canSyncPending: () =>
      options.isByos() &&
      options.hasPendingChanges() &&
      !options.isSyncing() &&
      !options.isReadOnly(),
    canUndo: () => Boolean(options.activeUndo()),
    canClearFilters: () =>
      options.selectedNoteIds().length === 0 &&
      (hasBreadcrumbFilters() || options.searchQuery().trim().length > 0),
    canSelectAll: () =>
      !options.isManagingTags() && options.visibleNoteIds().length > 0,
    canEditSelected: () =>
      !options.isManagingTags() && editableTargetNote() !== null,
    canShareSelected: () =>
      options.appMode().canUseShareLink &&
      !options.hasPendingChanges() &&
      !options.isManagingTags() &&
      editableTargetNote() !== null,
    canCopySelected: () =>
      !options.isMobileSidebarOpen() &&
      !options.isManagingTags() &&
      options.selectedNoteIds().length === 0 &&
      Boolean(activeCursorNote()?.content),
    focusRegion: () => logicalFocus().region,
    enabled: () => !options.isShortcutHelpOpen() && !options.isAnyModalOpen(),
    handlers: {
      onCreateNote: () => options.setModalState({ mode: 'create' }),
      onEditSelectedNote: () => {
        const target = editableTargetNote()
        if (target) {
          options.setModalState({ mode: 'edit', noteId: target.id })
        }
      },
      onShareSelectedNote: () => {
        const target = editableTargetNote()
        if (target) {
          void options.onShareNote(target)
        }
      },
      onSelectAllNotes: options.onSelectAllNotes,
      onToggleBundleChains: options.onToggleBundleChains,
      onToggleLayoutMode: options.onToggleLayoutMode,
      onToggleTheme: () =>
        options.setThemePreference(
          options.resolvedTheme() === 'dark' ? 'light' : 'dark',
        ),
      onSyncPending: () => void options.onSyncNow(),
      onDiscardPending: () => options.setIsConfirmingDiscard(true),
      onUndo: () => options.activeUndo()?.onUndo(),
      onClearFilters: () =>
        options.onClearFilters({ includeSearch: true, recordUndo: true }),
      onFocusSearch: () => options.getTopActionBarHandle()?.focusSearch(),
      onToggleSidebar: () => {
        if (window.matchMedia('(min-width: 768px)').matches) {
          options.setIsSidebarCollapsed((prev) => !prev)
        } else {
          options.setIsMobileSidebarOpen((prev) => !prev)
        }
      },
      onOpenHelp: () => options.setIsShortcutHelpOpen(true),
      onLogicalFocusAction: handleLogicalFocusAction,
    },
  })

  return {
    logicalFocus,
    hideGridCursor,
    isGridCursorVisible,
    activeCursorNote,
    cursorEditFabNote,
    editableTargetNote,
    hasBreadcrumbFilters,
    handleLogicalFocusAction,
    handleNoteClick,
    handleNoteLongPress,
  }
}
