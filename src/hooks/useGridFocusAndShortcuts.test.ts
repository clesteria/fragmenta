import { createRoot, createSignal } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ModalState } from '../components/modal/AppModals'
import type { resolveAppMode } from '../domain'
import type { MediaFilter, Note, NoteColor } from '../types'
import { useGridFocusAndShortcuts } from './useGridFocusAndShortcuts'

function makeNote(id: string): Note {
  return {
    id,
    user_id: 'u1',
    content: `note-${id}`,
    tags: [],
    next_note_ids: [],
    color: 'default',
    is_pinned: false,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  }
}

const LOCAL_APP_MODE = {
  canUseShareLink: false,
} as unknown as ReturnType<typeof resolveAppMode>

describe('useGridFocusAndShortcuts', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      matchMedia: vi.fn(() => ({ matches: true })),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('tracks logical focus, note click, and workspace/visibility reset', () => {
    const n1 = makeNote('n1')
    const n2 = makeNote('n2')

    let dispose!: () => void
    try {
      let hook!: ReturnType<typeof useGridFocusAndShortcuts>
      let setVisibleNoteIds!: (v: string[]) => void
      let setActiveWorkspaceId!: (v: string) => void
      let setIsReadOnly!: (v: boolean) => void
      let setIsOverlayOpen!: (v: boolean) => void
      let setIsManagingTags!: (v: boolean) => void
      let setSelectedNoteIds!: (v: string[]) => void
      let setSelectedTags!: (v: string[]) => void

      const setModalState = vi.fn<(state: ModalState | null) => void>()
      const onToggleNoteSelection = vi.fn()
      const onClearSelection = vi.fn()
      const onCopyNote = vi.fn()
      const onCreateLinkedNote = vi.fn()
      const onToggleCursorPin = vi.fn()
      const onRequestDeleteCursorNote = vi.fn()
      const bulkTriggerAction = vi.fn().mockReturnValue(true)
      const toggleSortMenu = vi.fn().mockReturnValue(true)
      const toggleActionMenu = vi.fn().mockReturnValue(true)
      const toggleNotifications = vi.fn().mockReturnValue(true)
      const toggleWorkspaceMenu = vi.fn().mockReturnValue(true)
      const onExitTagManage = vi.fn(() => {
        setIsManagingTags(false)
      })

      createRoot((d) => {
        dispose = d
        const [notes] = createSignal<Note[]>([n1, n2])
        const [visibleNoteIds, _setVisibleNoteIds] = createSignal(['n1', 'n2'])
        setVisibleNoteIds = _setVisibleNoteIds
        const [activeWorkspaceId, _setActiveWorkspaceId] = createSignal('ws-1')
        setActiveWorkspaceId = _setActiveWorkspaceId
        const [isReadOnly, _setIsReadOnly] = createSignal(false)
        setIsReadOnly = _setIsReadOnly
        const [isOverlayOpen, _setIsOverlayOpen] = createSignal(false)
        setIsOverlayOpen = _setIsOverlayOpen
        const [isManagingTags, _setIsManagingTags] = createSignal(false)
        setIsManagingTags = _setIsManagingTags
        const [selectedNoteIds, _setSelectedNoteIds] = createSignal<string[]>(
          [],
        )
        setSelectedNoteIds = _setSelectedNoteIds
        const [selectedTags, _setSelectedTags] = createSignal<string[]>([])
        setSelectedTags = _setSelectedTags

        hook = useGridFocusAndShortcuts({
          notes,
          visibleNoteIds,
          activeWorkspaceId,
          isReadOnly,
          isOverlayOpen,
          isAnyModalOpen: () => false,
          isShortcutHelpOpen: () => false,
          isMobileSidebarOpen: () => false,
          isManagingTags,
          selectedNoteIds,
          singleSelectedNote: () => null,
          activeUndo: () => null,
          isByos: () => false,
          hasPendingChanges: () => false,
          isSyncing: () => false,
          appMode: () => LOCAL_APP_MODE,
          resolvedTheme: () => 'light',
          searchQuery: () => '',
          selectedDecks: () => [],
          excludedDecks: () => [],
          untaggedOnly: () => false,
          excludeUntagged: () => false,
          pinnedOnly: () => false,
          excludePinned: () => false,
          chainedOnly: () => false,
          excludeChained: () => false,
          mediaFilter: () => null as MediaFilter | null,
          excludedMediaFilter: () => null as MediaFilter | null,
          selectedColors: () => [] as NoteColor[],
          excludedColors: () => [] as NoteColor[],
          selectedTags,
          excludedTags: () => [],
          setModalState,
          setIsConfirmingDiscard: vi.fn(),
          setIsSidebarCollapsed: vi.fn(),
          setIsMobileSidebarOpen: vi.fn(),
          setIsShortcutHelpOpen: vi.fn(),
          setThemePreference: vi.fn(),
          onSelectAllNotes: vi.fn(),
          onToggleNoteSelection,
          onClearSelection,
          onExitTagManage,
          onShareNote: vi.fn(async () => {}),
          onCreateLinkedNote,
          onCopyNote,
          onToggleCursorPin,
          onRequestDeleteCursorNote,
          onToggleBundleChains: vi.fn(),
          onToggleLayoutMode: vi.fn(),
          onSyncNow: vi.fn(async () => {}),
          onClearFilters: vi.fn(),
          getMasonryGridHandle: () => ({
            getSpatialItems: () => [
              {
                id: 'n1',
                rect: { left: 0, top: 0, width: 100, height: 100 },
              },
              {
                id: 'n2',
                rect: { left: 120, top: 0, width: 100, height: 100 },
              },
            ],
            scrollItemIntoView: vi.fn(),
            prefetchMoreNormal: () => false,
          }),
          getTopActionBarHandle: () => ({
            focusSearch: vi.fn(),
            toggleActionMenu,
            toggleNotifications,
          }),
          getBulkActionBarHandle: () => ({
            triggerAction: bulkTriggerAction,
          }),
          getSortBarHandle: () => ({
            toggleSortMenu,
          }),
          getWorkspaceMenuHandle: () => ({
            toggleWorkspaceMenu,
          }),
        })
      })

      expect(hook.hasBreadcrumbFilters()).toBe(false)
      setSelectedTags(['work'])
      expect(hook.hasBreadcrumbFilters()).toBe(true)

      // 通常モード（未選択）クリックでは logicalFocus 更新＋focus modal を開く
      hook.handleNoteClick(n1)
      expect(hook.logicalFocus().itemId).toBe('n1')
      expect(hook.logicalFocus().isVisible).toBe(false)
      expect(setModalState).toHaveBeenCalledWith({
        mode: 'focus',
        noteId: 'n1',
      })

      // Cmd / Ctrl + クリック、長押し、および選択モード中のクリックではタグ管理解除＋選択トグル
      setIsManagingTags(true)
      hook.handleNoteClick(n1, { metaKey: true })
      expect(onExitTagManage).toHaveBeenCalledTimes(1)
      expect(onToggleNoteSelection).toHaveBeenCalledWith('n1')

      setSelectedNoteIds(['n1'])
      hook.handleNoteClick(n2)
      expect(onToggleNoteSelection).toHaveBeenCalledWith('n2')
      setSelectedNoteIds([])

      hook.handleNoteLongPress(n2)
      expect(onToggleNoteSelection).toHaveBeenCalledWith('n2')

      // ReadOnly では常に focus modal を開き、長押しは無効
      setIsReadOnly(true)
      hook.handleNoteClick(n2, { ctrlKey: true })
      expect(setModalState).toHaveBeenCalledWith({
        mode: 'focus',
        noteId: 'n2',
      })
      hook.handleNoteLongPress(n1)
      expect(onToggleNoteSelection).toHaveBeenCalledTimes(3)

      // 右移動でカーソル可視化
      setIsReadOnly(false)
      const moved = hook.handleLogicalFocusAction({
        type: 'move',
        direction: 'right',
      })
      expect(moved).toBe(true)
      expect(hook.isGridCursorVisible()).toBe(true)
      expect(hook.activeCursorNote()?.id).toBe('n2')
      expect(hook.cursorEditFabNote()?.id).toBe('n2')

      // オーバーレイ表示中はカーソル非表示扱い
      setIsOverlayOpen(true)
      expect(hook.isGridCursorVisible()).toBe(false)
      setIsOverlayOpen(false)
      expect(hook.isGridCursorVisible()).toBe(true)

      // 単体カーソル時の機能別カード操作
      expect(
        hook.handleLogicalFocusAction({
          type: 'cardAction',
          action: 'createLinked',
        }),
      ).toBe(true)
      expect(onCreateLinkedNote).toHaveBeenCalledWith(n2)
      expect(
        hook.handleLogicalFocusAction({
          type: 'cardAction',
          action: 'copyBody',
        }),
      ).toBe(true)
      expect(onCopyNote).toHaveBeenCalledWith(n2)
      expect(
        hook.handleLogicalFocusAction({
          type: 'cardAction',
          action: 'togglePin',
        }),
      ).toBe(true)
      expect(onToggleCursorPin).toHaveBeenCalledWith(n2)
      expect(
        hook.handleLogicalFocusAction({
          type: 'cardAction',
          action: 'delete',
        }),
      ).toBe(true)
      expect(onRequestDeleteCursorNote).toHaveBeenCalledWith(n2)
      // 単体カーソル時は複数選択専用アクション（addTags 等）は無効
      expect(
        hook.handleLogicalFocusAction({
          type: 'cardAction',
          action: 'addTags',
        }),
      ).toBe(false)

      // 上部バーメニュー開閉
      expect(
        hook.handleLogicalFocusAction({
          type: 'toggleTopBarMenu',
          menu: 'workspace',
        }),
      ).toBe(true)
      expect(toggleWorkspaceMenu).toHaveBeenCalledTimes(1)
      expect(
        hook.handleLogicalFocusAction({
          type: 'toggleTopBarMenu',
          menu: 'appMenu',
        }),
      ).toBe(true)
      expect(toggleActionMenu).toHaveBeenCalledTimes(1)
      expect(
        hook.handleLogicalFocusAction({
          type: 'toggleTopBarMenu',
          menu: 'sort',
        }),
      ).toBe(true)
      expect(toggleSortMenu).toHaveBeenCalledTimes(1)
      expect(
        hook.handleLogicalFocusAction({
          type: 'toggleTopBarMenu',
          menu: 'notifications',
        }),
      ).toBe(true)
      expect(toggleNotifications).toHaveBeenCalledTimes(1)

      // 複数選択時は addTags が有効、単体専用 createLinked / copyBody は無効
      setSelectedNoteIds(['n2'])
      expect(
        hook.handleLogicalFocusAction({
          type: 'cardAction',
          action: 'addTags',
        }),
      ).toBe(true)
      expect(bulkTriggerAction).toHaveBeenCalledWith('addTag')
      expect(
        hook.handleLogicalFocusAction({
          type: 'cardAction',
          action: 'createLinked',
        }),
      ).toBe(false)
      expect(
        hook.handleLogicalFocusAction({
          type: 'cardAction',
          action: 'copyBody',
        }),
      ).toBe(false)

      // 選択中は cancel で onClearSelection を呼ぶ
      expect(hook.handleLogicalFocusAction({ type: 'cancel' })).toBe(true)
      expect(onClearSelection).toHaveBeenCalledTimes(1)

      // 可視リストから消えると itemId が null になる
      setVisibleNoteIds(['n1'])
      expect(hook.logicalFocus().itemId).toBeNull()

      // ワークスペース切替で初期化
      hook.handleNoteClick(n1)
      expect(hook.logicalFocus().itemId).toBe('n1')
      setActiveWorkspaceId('ws-2')
      expect(hook.logicalFocus().itemId).toBeNull()
    } finally {
      dispose?.()
    }
  })

  it('Tab 領域往復・復帰位置保持・openedSidebarByTab の状態遷移・サイドバー項目操作を検証する', () => {
    const n1 = makeNote('n1')
    const n2 = makeNote('n2')
    const sidebarItems = [
      {
        id: 'builtin:pinned',
        kind: 'builtinFilter' as const,
        filter: 'pinned' as const,
      },
      { id: 'deck:d1', kind: 'deck' as const, deckId: 'd1' },
      {
        id: 'tag:t1',
        kind: 'tag' as const,
        tagId: 't1',
        tagName: 'alpha',
        isPinned: false,
      },
    ]
    const scrollSidebarIntoView = vi.fn()
    const triggerItemAction = vi.fn(() => true)
    const setIsSidebarCollapsed = vi.fn(
      (updater: (prev: boolean) => boolean) => {
        setSidebarCollapsed((prev) => updater(prev))
      },
    )

    let setSidebarCollapsed!: (updater: (prev: boolean) => boolean) => void
    let dispose: (() => void) | undefined

    try {
      const hook = createRoot((d) => {
        dispose = d
        const [isSidebarCollapsed, setCollapsed] = createSignal(true)
        setSidebarCollapsed = setCollapsed
        return useGridFocusAndShortcuts({
          notes: () => [n1, n2],
          visibleNoteIds: () => ['n1', 'n2'],
          activeWorkspaceId: () => 'ws-1',
          isReadOnly: () => false,
          isOverlayOpen: () => false,
          isAnyModalOpen: () => false,
          isShortcutHelpOpen: () => false,
          isSidebarCollapsed,
          isMobileSidebarOpen: () => false,
          workspacesEnabled: () => true,
          isManagingTags: () => false,
          selectedNoteIds: () => [],
          singleSelectedNote: () => null,
          activeUndo: () => null,
          isByos: () => false,
          hasPendingChanges: () => false,
          isSyncing: () => false,
          appMode: () =>
            ({
              canUseShareLink: false,
            }) as ReturnType<typeof import('../domain').resolveAppMode>,
          resolvedTheme: () => 'light',
          searchQuery: () => '',
          selectedDecks: () => [],
          excludedDecks: () => [],
          untaggedOnly: () => false,
          excludeUntagged: () => false,
          pinnedOnly: () => false,
          excludePinned: () => false,
          chainedOnly: () => false,
          excludeChained: () => false,
          mediaFilter: () => null,
          excludedMediaFilter: () => null,
          selectedColors: () => [],
          excludedColors: () => [],
          selectedTags: () => [],
          excludedTags: () => [],
          setModalState: vi.fn(),
          setIsConfirmingDiscard: vi.fn(),
          setIsSidebarCollapsed,
          setIsMobileSidebarOpen: vi.fn(),
          setIsShortcutHelpOpen: vi.fn(),
          setThemePreference: vi.fn(),
          onSelectAllNotes: vi.fn(),
          onToggleNoteSelection: vi.fn(),
          onClearSelection: vi.fn(),
          onExitTagManage: vi.fn(),
          onShareNote: vi.fn(async () => {}),
          onToggleBundleChains: vi.fn(),
          onToggleLayoutMode: vi.fn(),
          onSyncNow: vi.fn(async () => {}),
          onClearFilters: vi.fn(),
          getMasonryGridHandle: () => ({
            getSpatialItems: () => [
              { id: 'n1', rect: { left: 0, top: 0, width: 200, height: 100 } },
              {
                id: 'n2',
                rect: { left: 0, top: 116, width: 200, height: 100 },
              },
            ],
            scrollItemIntoView: vi.fn(),
            prefetchMoreNormal: () => false,
          }),
          getTopActionBarHandle: () => undefined,
          getBulkActionBarHandle: () => undefined,
          getSidebarHandle: () => ({
            getFocusableItems: () => sidebarItems,
            scrollItemIntoView: scrollSidebarIntoView,
            triggerItemAction,
          }),
        })
      })

      // メインで n2 にカーソル移動
      expect(
        hook.handleLogicalFocusAction({ type: 'move', direction: 'down' }),
      ).toBe(true)
      expect(
        hook.handleLogicalFocusAction({ type: 'move', direction: 'down' }),
      ).toBe(true)
      expect(hook.logicalFocus().itemId).toBe('n2')

      // 閉状態で Tab → サイドバーが一時オープンして先頭へフォーカス
      expect(hook.handleLogicalFocusAction({ type: 'moveRegion' })).toBe(true)
      expect(setIsSidebarCollapsed).toHaveBeenCalledTimes(1)
      expect(hook.logicalFocus().region).toBe('sidebar')
      expect(hook.logicalFocus().itemId).toBe('builtin:pinned')

      // サイドバー内で ↓ 移動して deck:d1 へ
      expect(
        hook.handleLogicalFocusAction({ type: 'move', direction: 'down' }),
      ).toBe(true)
      expect(hook.logicalFocus().itemId).toBe('deck:d1')
      expect(scrollSidebarIntoView).toHaveBeenCalledWith('deck:d1')

      // サイドバーフォーカス中に cardAction は発火しない
      expect(
        hook.handleLogicalFocusAction({ type: 'cardAction', action: 'delete' }),
      ).toBe(false)

      // deck:d1 に対して editDeck (s) は有効、rename (r) / togglePin (p) は無効
      expect(
        hook.handleLogicalFocusAction({
          type: 'sidebarAction',
          action: 'editDeck',
        }),
      ).toBe(true)
      expect(triggerItemAction).toHaveBeenCalledWith('deck:d1', 'editDeck')
      expect(
        hook.handleLogicalFocusAction({
          type: 'sidebarAction',
          action: 'rename',
        }),
      ).toBe(false)
      expect(
        hook.handleLogicalFocusAction({
          type: 'sidebarAction',
          action: 'togglePin',
        }),
      ).toBe(false)

      // 再度 Tab → メインの n2 に復帰し、一時オープンしたサイドバーは閉じる
      expect(hook.handleLogicalFocusAction({ type: 'moveRegion' })).toBe(true)
      expect(hook.logicalFocus().region).toBe('main')
      expect(hook.logicalFocus().itemId).toBe('n2')
      expect(setIsSidebarCollapsed).toHaveBeenCalledTimes(2)

      // 再度 Tab → 閉状態から開くが、途中で明示操作（clearOpenedSidebarByTab）すると戻っても閉じない
      expect(hook.handleLogicalFocusAction({ type: 'moveRegion' })).toBe(true)
      expect(hook.logicalFocus().region).toBe('sidebar')
      expect(hook.logicalFocus().itemId).toBe('deck:d1')
      hook.clearOpenedSidebarByTab()
      const callsBeforeReturn = setIsSidebarCollapsed.mock.calls.length
      expect(hook.handleLogicalFocusAction({ type: 'moveRegion' })).toBe(true)
      expect(hook.logicalFocus().region).toBe('main')
      expect(setIsSidebarCollapsed).toHaveBeenCalledTimes(callsBeforeReturn)
    } finally {
      dispose?.()
    }
  })
})
