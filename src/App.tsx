import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Pencil, Share2, SquarePen } from 'lucide-react'
import {
  BulkActionBar,
  type BulkActionBarHandle,
} from './components/layout/BulkActionBar'
import { FilterBreadcrumbBar } from './components/layout/FilterBreadcrumbBar'
import {
  NotesLoadingSkeleton,
  PermalinkLoadingOverlay,
} from './components/layout/LoadingStates'
import { shouldShowNotesLoading } from './components/layout/loadingStateUtils'
import { PendingSyncToast } from './components/layout/PendingSyncToast'
import { Sidebar } from './components/layout/Sidebar'
import { StatusToast } from './components/layout/StatusToast'
import { SyncConflictBanner } from './components/layout/SyncConflictBanner'
import { TagManageBar } from './components/layout/TagManageBar'
import {
  TopActionBar,
  type TopActionBarHandle,
} from './components/layout/TopActionBar'
import { UndoToast } from './components/layout/UndoToast'
import {
  MasonryGrid,
  type MasonryGridHandle,
} from './components/masonry/MasonryGrid'
import {
  AppModals,
  type DeckModalState,
  type ModalState,
} from './components/modal/AppModals'
import { ConfirmDialog } from './components/modal/ConfirmDialog'
import { PublicConfigConflictModal } from './components/modal/PublicConfigConflictModal'
import { RemoteMigrationModal } from './components/modal/RemoteMigrationModal'
import { FloatingPresence } from './components/ui/FloatingPresence'
import { KeyHintBadge } from './components/ui/KeyHintBadge'
import {
  buildNotePermalinkUrl,
  collectLinkedNoteIds,
  hasNotePermalinkParams,
  parseNotePermalinkSearch,
  resolveWorkspaceDisplayPreferences,
  sortChainsBy,
  stripNotePermalinkSearch,
  type NotePermalinkParams,
} from './domain'
import {
  INITIAL_LOGICAL_FOCUS_STATE,
  findNextSpatialItem,
  findSectionEdgeSpatialItem,
  reduceLogicalFocusState,
  resolveSortScopeKey,
  useByosAuth,
  useByosSync,
  useDataTransfer,
  useGlobalShortcuts,
  useNoteRepository,
  useNotes,
  useNotifications,
  usePublicReady,
  useSourceErrorNotifications,
  useTheme,
  useViewPreferences,
  useWorkspaces,
  type LogicalFocusAction,
  type LogicalFocusState,
} from './hooks'
import { collectOrphanedImages } from './repositories'
import { IndexedDbImageStore } from './storage/imageStore'
import { IndexedDbSnapshotStore } from './storage/snapshotStore'
import type { Note, Tag } from './types'

const EMPTY_NOTES: Note[] = []

export function App() {
  const snapshotStore = useMemo(() => new IndexedDbSnapshotStore(), [])
  const imageStore = useMemo(() => new IndexedDbImageStore(), [])
  const [isStorageSettingsOpen, setIsStorageSettingsOpen] = useState(false)
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false)
  const [isDisclaimerModalOpen, setIsDisclaimerModalOpen] = useState(false)
  const [modalState, setModalState] = useState<ModalState>(null)
  const [pendingPermalink, setPendingPermalink] =
    useState<NotePermalinkParams | null>(() => {
      if (!hasNotePermalinkParams(window.location.search)) return null
      return (
        parseNotePermalinkSearch(window.location.search) ?? {
          workspaceId: '',
          noteId: '',
        }
      )
    })
  const {
    toasts,
    notifications,
    showToast,
    dismissToastById,
    pushPersistentNotification,
    dismissNotificationById,
    clearNotificationByKey,
    clearAllNotifications,
  } = useNotifications()

  const handleRequireSettings = useCallback(() => {
    setIsStorageSettingsOpen(true)
  }, [])

  const handleSessionChanged = useCallback(() => {
    setModalState(null)
  }, [])

  const {
    byosConfig,
    providerMeta,
    authToken,
    authError,
    setAuthError,
    pendingRemoteMigration,
    setPendingRemoteMigration,
    isMigratingRemote,
    publicConfigConflict,
    getValidToken,
    executeMigrationUploadLocal,
    executeMigrationUseRemote,
    handleSaveByosConfig,
    handleLogin,
    handleLogout,
    invalidateAuthSession,
    switchToLocalMode,
    resolvePublicConfigConflict,
  } = useByosAuth({
    snapshotStore,
    imageStore,
    onRequireSettings: handleRequireSettings,
    onSessionChanged: handleSessionChanged,
  })

  const {
    workspaces,
    activeWorkspace,
    activeWorkspaceId,
    isLoadingWorkspaces,
    workspaceError,
    workspaceConflict,
    selectWorkspace,
    createWorkspace,
    updateWorkspace,
    deleteWorkspace,
    reloadWorkspaces,
    acceptRemoteWorkspaceConflict,
    overwriteWorkspaceConflict,
  } = useWorkspaces({
    mode: byosConfig.mode,
    byosConfig,
    isAuthenticated: authToken !== null,
    getToken: getValidToken,
    snapshotStore,
    imageStore,
  })

  const repository = useNoteRepository({
    byosConfig,
    workspaces,
    activeWorkspace,
    snapshotStore,
    imageStore,
    getValidToken,
  })

  const sortScopeKey = resolveSortScopeKey(byosConfig.mode, activeWorkspace)
  const {
    sortPrefs,
    updateSortPrefs,
    bundleChains,
    toggleBundleChains,
    layoutMode,
    changeLayoutMode,
    toggleLayoutMode,
  } = useViewPreferences(sortScopeKey)

  const isAuthenticated = authToken !== null
  const isReadOnly = byosConfig.mode === 'remote' && !isAuthenticated
  const isPublicReady = usePublicReady({
    byosConfig,
    getValidToken,
    isAuthenticated,
  })

  const { preference, resolvedTheme, accentColor, setPreference, setAccentColor } =
    useTheme()
  const displayPrefs = useMemo(
    () =>
      resolveWorkspaceDisplayPreferences(activeWorkspace, {
        showNoteDate: import.meta.env.VITE_SHOW_NOTE_DATE,
        noteDateFormat: import.meta.env.VITE_NOTE_DATE_FORMAT,
        readOnlySortBy: import.meta.env.VITE_READONLY_SORT_BY,
      }),
    [activeWorkspace],
  )

  const {
    notes,
    tags,
    tagConfigs,
    decks,
    chains,
    pinnedChains,
    normalChains,
    tagFacets,
    selectedTags,
    excludedTags,
    selectedDecks,
    excludedDecks,
    includedDeckIds,
    excludedDeckIds,
    untaggedOnly,
    excludeUntagged,
    untaggedCount,
    mediaFilter,
    excludedMediaFilter,
    selectedColors,
    excludedColors,
    searchQuery,
    isLoading,
    isCurrentRepositoryLoaded,
    isSyncing,
    hasPendingChanges,
    isByos,
    revision,
    error,
    deleteUndo,
    undoDelete,
    dismissDeleteUndo,
    setSearchQuery,
    reload,
    selectTag,
    removeTag,
    excludeTag,
    removeExcludedTag,
    selectUntagged,
    clearUntagged,
    selectExcludeUntagged,
    clearExcludeUntagged,
    toggleMediaFilter,
    excludeMediaFilter,
    clearMediaFilter,
    clearExcludedMediaFilter,
    toggleColorFilter,
    excludeColorFilter,
    removeColorFilter,
    removeExcludedColorFilter,
    clearFilters,
    toggleDeck,
    selectDeck,
    removeDeck,
    excludeDeck,
    removeExcludedDeck,
    saveDeck,
    saveCurrentFiltersAsDeck,
    deleteDeck,
    moveDeckOrder,
    syncFromRemote,
    checkRemoteUpdate,
    discardPendingChanges,
    pushPendingChanges,
    commitCreateNote,
    commitCreateLinkedNote,
    commitUpdateNote,
    commitDeleteNote,
    acceptRemoteConflict,
    pinTags,
    movePinnedTag,
    deleteTags,
    bulkAddTag,
    bulkRemoveTag,
    bulkUpdateColor,
    bulkUpdatePinned,
    bulkDeleteNotes,
    updateNoteOrders,
    getImageBlob,
  } = useNotes(repository, {
    pinnedSortBy: isReadOnly ? displayPrefs.readOnlySortBy : sortPrefs.pinned,
    normalSortBy: isReadOnly ? displayPrefs.readOnlySortBy : sortPrefs.normal,
    bundleChains,
    onWarning: (msg) => showToast(msg, 'warning'),
    onAuthExpired: invalidateAuthSession,
  })

  const [deckModalState, setDeckModalState] = useState<DeckModalState>(null)
  const hasRunStartupImageGcRef = useRef(false)

  useEffect(() => {
    if (hasRunStartupImageGcRef.current) return
    if (isLoadingWorkspaces || !isCurrentRepositoryLoaded) return
    hasRunStartupImageGcRef.current = true
    void collectOrphanedImages({
      imageStore,
      workspaces,
      activeWorkspaceId,
      byosConfig,
      snapshotStore,
    }).catch(() => undefined)
  }, [
    isLoadingWorkspaces,
    isCurrentRepositoryLoaded,
    imageStore,
    workspaces,
    activeWorkspaceId,
    byosConfig,
    snapshotStore,
  ])

  useEffect(() => {
    const appTitle = import.meta.env.VITE_APP_TITLE || 'fragmenta'
    const workspaceName = activeWorkspace?.name?.trim()
    document.title = workspaceName ? `${workspaceName} | ${appTitle}` : appTitle
  }, [activeWorkspace?.name])

  const [sortModalGroup, setSortModalGroup] = useState<
    'pinned' | 'normal' | null
  >(null)
  const [lightboxImageId, setLightboxImageId] = useState<string | null>(null)
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = useState(false)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false)
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>([])
  const [isManagingTags, setIsManagingTags] = useState(false)
  const [selectedManageTagNames, setSelectedManageTagNames] = useState<
    string[]
  >([])
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const [isShortcutHelpOpen, setIsShortcutHelpOpen] = useState(false)
  const [logicalFocus, setLogicalFocus] = useState<LogicalFocusState>(
    INITIAL_LOGICAL_FOCUS_STATE,
  )
  const topActionBarRef = useRef<TopActionBarHandle>(null)
  const masonryGridRef = useRef<MasonryGridHandle>(null)
  const bulkActionBarRef = useRef<BulkActionBarHandle>(null)
  const mainScrollContainerRef = useRef<HTMLDivElement>(null)

  const handleImportCompleted = useCallback(() => {
    setModalState(null)
    setSelectedNoteIds([])
  }, [])

  const {
    pendingImport,
    isImporting,
    importError,
    handleExportWorkspaceJson,
    handleExportRepositoryZip,
    handleSelectImportFile,
    handleConfirmImport,
    cancelPendingImport,
    clearImportError,
  } = useDataTransfer({
    workspaces,
    activeWorkspace,
    activeWorkspaceId,
    notes,
    tagConfigs,
    decks,
    getImageBlob,
    byosConfig,
    snapshotStore,
    imageStore,
    getValidToken,
    selectWorkspace,
    switchToLocalMode,
    reloadWorkspaces,
    reload,
    onImportCompleted: handleImportCompleted,
  })

  const prevWorkspaceIdRef = useRef(activeWorkspaceId)
  useEffect(() => {
    if (prevWorkspaceIdRef.current !== activeWorkspaceId) {
      prevWorkspaceIdRef.current = activeWorkspaceId
      clearFilters()
      setSearchQuery('')
      setModalState(null)
      setSelectedNoteIds([])
      setLogicalFocus(INITIAL_LOGICAL_FOCUS_STATE)
    }
  }, [activeWorkspaceId, clearFilters, setSearchQuery])

  useEffect(() => {
    if (isReadOnly) {
      setSelectedNoteIds([])
    }
  }, [isReadOnly])

  // 削除などで存在しなくなった付箋 ID を選択状態から除外する
  useEffect(() => {
    if (selectedNoteIds.length === 0) return
    const existingIds = new Set(notes.map((n) => n.id))
    setSelectedNoteIds((prev) => {
      const next = prev.filter((id) => existingIds.has(id))
      return next.length === prev.length ? prev : next
    })
  }, [notes, selectedNoteIds.length])

  const hasBreadcrumbFilters =
    selectedDecks.length > 0 ||
    excludedDecks.length > 0 ||
    untaggedOnly ||
    excludeUntagged ||
    mediaFilter !== null ||
    excludedMediaFilter !== null ||
    selectedColors.length > 0 ||
    excludedColors.length > 0 ||
    selectedTags.length > 0 ||
    excludedTags.length > 0

  const masonryListKey = useMemo(
    () =>
      JSON.stringify([
        activeWorkspaceId,
        sortPrefs.normal,
        searchQuery,
        selectedDecks,
        excludedDecks,
        untaggedOnly,
        excludeUntagged,
        mediaFilter,
        excludedMediaFilter,
        selectedColors,
        excludedColors,
        selectedTags,
        excludedTags,
      ]),
    [
      activeWorkspaceId,
      sortPrefs.normal,
      searchQuery,
      selectedDecks,
      excludedDecks,
      untaggedOnly,
      excludeUntagged,
      mediaFilter,
      excludedMediaFilter,
      selectedColors,
      excludedColors,
      selectedTags,
      excludedTags,
    ],
  )

  const isAnyModalOpen =
    modalState !== null ||
    isStorageSettingsOpen ||
    isAboutModalOpen ||
    isDisclaimerModalOpen ||
    pendingImport !== null ||
    importError !== null ||
    isWorkspaceModalOpen ||
    sortModalGroup !== null ||
    lightboxImageId !== null ||
    pendingRemoteMigration !== null

  const errorNotificationSources = useMemo(
    () => [
      {
        key: 'auth',
        message: authError,
        onDismiss: () => setAuthError(null),
      },
      { key: 'workspace', message: workspaceError },
      { key: 'sync', message: error },
    ],
    [authError, workspaceError, error, setAuthError],
  )

  const {
    handleDismissNotification,
    handleClearAllNotifications,
    isNotificationDismissed,
    resetDismissedNotification,
  } = useSourceErrorNotifications({
    sources: errorNotificationSources,
    notifications,
    pushPersistentNotification,
    dismissNotificationById,
    clearNotificationByKey,
    clearAllNotifications,
  })

  const {
    syncConflict,
    pendingWorkspaceIds,
    handleSyncNow,
    handleResolveSyncAcceptRemote,
    handleResolveSyncForceOverwrite,
  } = useByosSync({
    byosConfig,
    workspaces,
    activeWorkspaceId,
    snapshotStore,
    isByos,
    isAuthenticated,
    isAnyModalOpen,
    hasPendingChanges,
    revision,
    syncFromRemote,
    checkRemoteUpdate,
    pushPendingChanges,
    acceptRemoteConflict,
    pushPersistentNotification,
    clearNotificationByKey,
    isNotificationDismissed,
    resetDismissedNotification,
  })

  const handleShareNote = useCallback(
    async (target: Note) => {
      if (!isPublicReady || hasPendingChanges) return
      const url = buildNotePermalinkUrl(window.location.href, {
        workspaceId: activeWorkspaceId,
        noteId: target.id,
      })
      try {
        await navigator.clipboard.writeText(url)
        showToast('共有リンクをコピーしました')
      } catch {
        showToast('共有リンクのコピーに失敗しました', 'error')
      }
    },
    [activeWorkspaceId, hasPendingChanges, isPublicReady, showToast],
  )

  useEffect(() => {
    if (!pendingPermalink || publicConfigConflict) return
    if (isLoadingWorkspaces) return

    const clearUrlQuery = () => {
      const cleaned = stripNotePermalinkSearch(window.location.href)
      if (cleaned) {
        window.history.replaceState(null, '', cleaned)
      }
    }

    if (
      workspaceError ||
      !pendingPermalink.workspaceId ||
      workspaces.every((ws) => ws.id !== pendingPermalink.workspaceId)
    ) {
      clearUrlQuery()
      showToast('指定された共有リンクのワークスペースが見つかりません', 'warning')
      setPendingPermalink(null)
      return
    }

    if (activeWorkspaceId !== pendingPermalink.workspaceId) {
      selectWorkspace(pendingPermalink.workspaceId)
      return
    }

    if (isLoading || !isCurrentRepositoryLoaded) return

    const targetNote = notes.find((n) => n.id === pendingPermalink.noteId)
    if (targetNote) {
      setModalState({ mode: 'focus', noteId: targetNote.id })
    } else {
      showToast('指定された共有リンクの付箋が見つかりません', 'warning')
    }
    clearUrlQuery()
    setPendingPermalink(null)
  }, [
    activeWorkspaceId,
    isCurrentRepositoryLoaded,
    isLoading,
    isLoadingWorkspaces,
    notes,
    pendingPermalink,
    publicConfigConflict,
    selectWorkspace,
    showToast,
    workspaceError,
    workspaces,
  ])

  const handleMigrationUploadLocal = async () => {
    await executeMigrationUploadLocal(async (nextActiveId) => {
      selectWorkspace(nextActiveId)
      await reloadWorkspaces()
      await reload()
    })
  }

  const handleMigrationUseRemote = async () => {
    await executeMigrationUseRemote(async () => {
      await reloadWorkspaces()
      await reload()
    })
  }

  const activeNote = useMemo(() => {
    if (modalState?.mode !== 'edit') return null
    return notes.find((n) => n.id === modalState.noteId) ?? null
  }, [notes, modalState])

  const activeFocusNote = useMemo(() => {
    if (modalState?.mode !== 'focus') return null
    return notes.find((n) => n.id === modalState.noteId) ?? null
  }, [notes, modalState])

  const isModalOpen =
    !isReadOnly &&
    (modalState?.mode === 'create' ||
      (modalState?.mode === 'edit' && activeNote !== null))

  const isFocusModalOpen =
    modalState?.mode === 'focus' && activeFocusNote !== null

  const linkedNoteIds = useMemo(
    () => (bundleChains ? undefined : collectLinkedNoteIds(notes)),
    [bundleChains, notes],
  )

  const visibleNoteIds = useMemo(() => chains.map((c) => c[0].id), [chains])

  useEffect(() => {
    if (!logicalFocus.itemId) return
    if (!visibleNoteIds.includes(logicalFocus.itemId)) {
      setLogicalFocus((prev) => reduceLogicalFocusState(prev, null, false))
    }
  }, [visibleNoteIds, logicalFocus.itemId])

  const handleToggleNoteSelection = useCallback((noteId: string) => {
    setSelectedNoteIds((prev) =>
      prev.includes(noteId)
        ? prev.filter((id) => id !== noteId)
        : [...prev, noteId],
    )
  }, [])

  const handleClearSelection = useCallback(() => {
    setSelectedNoteIds([])
    setLogicalFocus((prev) => reduceLogicalFocusState(prev, prev.itemId, false))
  }, [])

  const singleSelectedNote = useMemo(() => {
    if (selectedNoteIds.length !== 1) return null
    return notes.find((n) => n.id === selectedNoteIds[0]) ?? null
  }, [notes, selectedNoteIds])

  const isOverlayOpen =
    isAnyModalOpen ||
    isShortcutHelpOpen ||
    isMobileSidebarOpen ||
    deckModalState !== null

  const wasOverlayOpenRef = useRef(isOverlayOpen)
  const hasInitializedMainFocusRef = useRef(false)

  useEffect(() => {
    const wasOverlayOpen = wasOverlayOpenRef.current
    wasOverlayOpenRef.current = isOverlayOpen

    const isInitialFocusPending = !hasInitializedMainFocusRef.current
    if (isInitialFocusPending) {
      hasInitializedMainFocusRef.current = true
    }

    if (isOverlayOpen) return
    if (!isInitialFocusPending && !wasOverlayOpen) return

    const activeEl = document.activeElement
    if (activeEl && activeEl !== document.body) return

    // リロード直後やモーダル終了後に PageUp/PageDown/Home/End がそのまま効くようメイン領域へフォーカスする
    mainScrollContainerRef.current?.focus({ preventScroll: true })
  }, [isOverlayOpen])

  const isGridCursorVisible =
    !isOverlayOpen &&
    logicalFocus.region === 'main' &&
    logicalFocus.isVisible &&
    logicalFocus.itemId !== null

  const activeCursorNote = useMemo(() => {
    if (!isGridCursorVisible || !logicalFocus.itemId) return null
    return notes.find((n) => n.id === logicalFocus.itemId) ?? null
  }, [isGridCursorVisible, logicalFocus.itemId, notes])

  const lastCursorNoteRef = useRef(activeCursorNote)
  if (activeCursorNote) {
    lastCursorNoteRef.current = activeCursorNote
  }
  const cursorEditFabNote = activeCursorNote ?? lastCursorNoteRef.current

  const editableTargetNote =
    singleSelectedNote ??
    (selectedNoteIds.length === 0 ? activeCursorNote : null)

  const handleLogicalFocusAction = useCallback(
    (action: LogicalFocusAction): boolean => {
      switch (action.type) {
        case 'move': {
          const items = masonryGridRef.current?.getSpatialItems() ?? []
          const nextId = findNextSpatialItem(
            items,
            logicalFocus.itemId,
            action.direction,
          )
          if (!nextId) {
            if (
              !logicalFocus.isVisible &&
              logicalFocus.itemId !== null &&
              items.some((item) => item.id === logicalFocus.itemId)
            ) {
              const targetId = logicalFocus.itemId
              setLogicalFocus((prev) =>
                reduceLogicalFocusState(prev, targetId, true),
              )
              masonryGridRef.current?.scrollItemIntoView(targetId)
              return true
            }
            if (action.direction === 'down') {
              return masonryGridRef.current?.prefetchMoreNormal() ?? false
            }
            return false
          }
          setLogicalFocus((prev) => reduceLogicalFocusState(prev, nextId, true))
          masonryGridRef.current?.scrollItemIntoView(nextId)
          return true
        }
        case 'moveToEdge': {
          if (
            logicalFocus.region !== 'main' ||
            !logicalFocus.isVisible ||
            !logicalFocus.itemId
          ) {
            return false
          }
          const items = masonryGridRef.current?.getSpatialItems() ?? []
          const targetId = findSectionEdgeSpatialItem(
            items,
            logicalFocus.itemId,
            action.edge,
          )
          if (!targetId) return false
          if (targetId !== logicalFocus.itemId) {
            setLogicalFocus((prev) =>
              reduceLogicalFocusState(prev, targetId, true),
            )
          }
          masonryGridRef.current?.scrollItemIntoView(targetId)
          return true
        }
        case 'confirm': {
          if (isManagingTags) return false
          const targetId =
            logicalFocus.isVisible && logicalFocus.itemId
              ? logicalFocus.itemId
              : (singleSelectedNote?.id ?? null)
          if (!targetId) return false
          const target = notes.find((n) => n.id === targetId)
          if (!target) return false
          setModalState({ mode: 'focus', noteId: target.id })
          return true
        }
        case 'toggleSelect': {
          if (isReadOnly || !logicalFocus.isVisible || !logicalFocus.itemId) {
            return false
          }
          if (isManagingTags) {
            setIsManagingTags(false)
            setSelectedManageTagNames([])
          }
          handleToggleNoteSelection(logicalFocus.itemId)
          return true
        }
        case 'cancel': {
          if (isManagingTags) {
            setIsManagingTags(false)
            setSelectedManageTagNames([])
            return true
          }
          if (selectedNoteIds.length > 0) {
            handleClearSelection()
            return true
          }
          if (logicalFocus.isVisible && logicalFocus.itemId !== null) {
            setLogicalFocus((prev) =>
              reduceLogicalFocusState(prev, null, false),
            )
            return true
          }
          return false
        }
      }
    },
    [
      logicalFocus.region,
      logicalFocus.itemId,
      logicalFocus.isVisible,
      notes,
      isReadOnly,
      isManagingTags,
      selectedNoteIds.length,
      singleSelectedNote,
      handleClearSelection,
      handleToggleNoteSelection,
    ],
  )

  useGlobalShortcuts({
    isReadOnly,
    canSyncPending: isByos && hasPendingChanges && !isSyncing && !isReadOnly,
    canUndo: !isReadOnly && Boolean(deleteUndo),
    canClearFilters: selectedNoteIds.length === 0 && hasBreadcrumbFilters,
    canSelectAll: !isManagingTags && visibleNoteIds.length > 0,
    canEditSelected: !isManagingTags && editableTargetNote !== null,
    canShareSelected:
      isPublicReady &&
      !hasPendingChanges &&
      !isManagingTags &&
      editableTargetNote !== null,
    canTriggerBulkAction:
      !isReadOnly &&
      !isMobileSidebarOpen &&
      !isManagingTags &&
      selectedNoteIds.length > 0,
    enabled: !isShortcutHelpOpen && !isAnyModalOpen,
    handlers: {
      onCreateNote: () => setModalState({ mode: 'create' }),
      onEditSelectedNote: () => {
        if (editableTargetNote) {
          setModalState({ mode: 'edit', noteId: editableTargetNote.id })
        }
      },
      onShareSelectedNote: () => {
        if (editableTargetNote) {
          void handleShareNote(editableTargetNote)
        }
      },
      onSelectAllNotes: () => setSelectedNoteIds(visibleNoteIds),
      onToggleBundleChains: toggleBundleChains,
      onToggleLayoutMode: toggleLayoutMode,
      onToggleTheme: () =>
        setPreference(resolvedTheme === 'dark' ? 'light' : 'dark'),
      onSyncPending: () => void handleSyncNow(),
      onUndo: () => void undoDelete(),
      onClearFilters: clearFilters,
      onFocusSearch: () => topActionBarRef.current?.focusSearch(),
      onToggleSidebar: () => {
        if (window.matchMedia('(min-width: 768px)').matches) {
          setIsSidebarCollapsed((prev) => !prev)
        } else {
          setIsMobileSidebarOpen((prev) => !prev)
        }
      },
      onOpenHelp: () => setIsShortcutHelpOpen(true),
      onLogicalFocusAction: handleLogicalFocusAction,
      onTriggerBulkAction: (index) =>
        bulkActionBarRef.current?.triggerActionByIndex(index) ?? false,
    },
  })

  const selectedNoteIdSet = useMemo(
    () => new Set(selectedNoteIds),
    [selectedNoteIds],
  )
  const areAllSelectedPinned = useMemo(() => {
    const selectedNotes = notes.filter((note) => selectedNoteIdSet.has(note.id))
    return (
      selectedNotes.length > 0 && selectedNotes.every((note) => note.is_pinned)
    )
  }, [notes, selectedNoteIdSet])
  const areAllSelectedTagsPinned = useMemo(() => {
    if (selectedManageTagNames.length === 0) return false
    const selectedSet = new Set(selectedManageTagNames)
    const selectedFacets = tagFacets.filter((f) => selectedSet.has(f.tag.name))
    return (
      selectedFacets.length > 0 && selectedFacets.every((f) => f.isPinned)
    )
  }, [selectedManageTagNames, tagFacets])

  const selectedNotesTags = useMemo(() => {
    const tagMap = new Map<string, Tag>()
    for (const note of notes) {
      if (!selectedNoteIdSet.has(note.id)) continue
      for (const tag of note.tags) {
        if (!tagMap.has(tag.id)) {
          tagMap.set(tag.id, tag)
        }
      }
    }
    return Array.from(tagMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name, 'ja'),
    )
  }, [notes, selectedNoteIdSet])

  const handleCopyNoteContent = useCallback(
    async (target: Note) => {
      if (!target.content) return
      try {
        await navigator.clipboard.writeText(target.content)
        showToast('本文をコピーしました', 'success')
      } catch {
        showToast('コピーに失敗しました', 'error')
      }
    },
    [showToast],
  )

  const showUndoToast = !isReadOnly && Boolean(deleteUndo)
  const showPendingSyncToast =
    isAuthenticated &&
    hasPendingChanges &&
    !showUndoToast &&
    !(!isReadOnly && selectedNoteIds.length > 0) &&
    !(!isReadOnly && isManagingTags && tagFacets.length > 0)
  const hasBottomToast = showUndoToast || showPendingSyncToast
  const lastUndoLabelRef = useRef('')
  if (deleteUndo) {
    lastUndoLabelRef.current = deleteUndo.label
  }
  const lastBulkSnapshotRef = useRef<{
    selectedCount: number
    singleSelectedNote: Note | null
    allSelectedPinned: boolean
    selectedNotesTags: Tag[]
  }>({
    selectedCount: 0,
    singleSelectedNote: null,
    allSelectedPinned: false,
    selectedNotesTags: [],
  })
  if (selectedNoteIds.length > 0) {
    lastBulkSnapshotRef.current = {
      selectedCount: selectedNoteIds.length,
      singleSelectedNote,
      allSelectedPinned: areAllSelectedPinned,
      selectedNotesTags,
    }
  }

  const sortModalNotes = useMemo(() => {
    if (isReadOnly || sortModalGroup === null) return EMPTY_NOTES
    return sortChainsBy(
      sortModalGroup === 'pinned' ? pinnedChains : normalChains,
      'custom',
      sortModalGroup === 'pinned',
    ).map((c) => c[0])
  }, [isReadOnly, sortModalGroup, pinnedChains, normalChains])

  const handleSaveSortOrder = useCallback(
    async (
      group: 'pinned' | 'normal',
      orderedIds: string[],
      isDirty: boolean,
    ) => {
      if (isDirty) {
        await updateNoteOrders(group, orderedIds)
      }
      updateSortPrefs(
        group === 'pinned' ? { pinned: 'custom' } : { normal: 'custom' },
      )
    },
    [updateNoteOrders, updateSortPrefs],
  )

  const handleCloseModalState = useCallback(() => setModalState(null), [])
  const handleSelectFocusNote = useCallback(
    (target: Note) => setModalState({ mode: 'focus', noteId: target.id }),
    [],
  )
  const handleSelectEditNote = useCallback(
    (target: Note) => setModalState({ mode: 'edit', noteId: target.id }),
    [],
  )
  const handleStartCreateLinkedNote = useCallback(
    (parentNote: Note) => setModalState({ mode: 'create', parentNote }),
    [],
  )
  const handleCopyFocusNote = useCallback(
    (target: Note) => {
      void handleCopyNoteContent(target)
    },
    [handleCopyNoteContent],
  )
  const handleOpenLightbox = useCallback(
    (imageId: string) => setLightboxImageId(imageId),
    [],
  )

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-th-bg text-th-text">
      {/* 左サイドバー（PC: 常設ペイン / モバイル: ドロワー） */}
      <Sidebar
        decks={decks}
        includedDeckIds={includedDeckIds}
        excludedDeckIds={excludedDeckIds}
        hasActiveFilters={
          selectedTags.length > 0 ||
          excludedTags.length > 0 ||
          includedDeckIds.length > 0 ||
          excludedDeckIds.length > 0 ||
          untaggedOnly ||
          excludeUntagged ||
          mediaFilter !== null ||
          excludedMediaFilter !== null ||
          selectedColors.length > 0 ||
          excludedColors.length > 0 ||
          searchQuery.trim().length > 0
        }
        untaggedCount={untaggedCount}
        untaggedOnly={untaggedOnly}
        excludeUntagged={excludeUntagged}
        mediaFilter={mediaFilter}
        excludedMediaFilter={excludedMediaFilter}
        selectedColors={selectedColors}
        excludedColors={excludedColors}
        tagFacets={tagFacets}
        isCollapsed={isSidebarCollapsed}
        isMobileOpen={isMobileSidebarOpen}
        isReadOnly={isReadOnly}
        isManagingTags={isManagingTags}
        selectedManageTagNames={selectedManageTagNames}
        onToggleManageTags={() => {
          setIsManagingTags((prev) => {
            const next = !prev
            if (next) {
              setSelectedNoteIds([])
            } else {
              setSelectedManageTagNames([])
            }
            return next
          })
        }}
        onToggleManageTagName={(tagName) => {
          setSelectedManageTagNames((prev) =>
            prev.includes(tagName)
              ? prev.filter((name) => name !== tagName)
              : [...prev, tagName],
          )
        }}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        pendingWorkspaceIds={pendingWorkspaceIds}
        onSelectWorkspace={selectWorkspace}
        onOpenWorkspaceModal={() => setIsWorkspaceModalOpen(true)}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        onSelectUntagged={selectUntagged}
        onExcludeUntagged={selectExcludeUntagged}
        onToggleMediaFilter={toggleMediaFilter}
        onExcludeMediaFilter={excludeMediaFilter}
        onToggleColorFilter={toggleColorFilter}
        onExcludeColorFilter={excludeColorFilter}
        onToggleDeck={toggleDeck}
        onSelectDeck={selectDeck}
        onExcludeDeck={excludeDeck}
        onSaveCurrentAsDeck={saveCurrentFiltersAsDeck}
        onCreateDeck={() => setDeckModalState({ mode: 'create' })}
        onEditDeck={(deck) =>
          setDeckModalState({ mode: 'edit', deckId: deck.id })
        }
        onMoveDeckOrder={moveDeckOrder}
        onDeleteDeck={deleteDeck}
        onSelectTag={selectTag}
        onExcludeTag={excludeTag}
        onPinTags={pinTags}
        onMovePinnedTag={movePinnedTag}
        onDeleteTags={deleteTags}
      />

      {/* 右メインエリア */}
      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="relative z-20 shrink-0 bg-th-header-bg">
          <TopActionBar
          ref={topActionBarRef}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          bundleChains={bundleChains}
          onToggleBundleChains={toggleBundleChains}
          layoutMode={layoutMode}
          onChangeLayoutMode={changeLayoutMode}
          themePreference={preference}
          onThemeChange={setPreference}
          accentColor={accentColor}
          onAccentColorChange={setAccentColor}
          storageMode={byosConfig.mode}
          storageProviderLabel={providerMeta.label}
          isAuthenticated={isAuthenticated}
          isSyncing={isSyncing}
          hasPendingChanges={hasPendingChanges}
          onSyncNow={() => void handleSyncNow()}
          onOpenAbout={() => setIsAboutModalOpen(true)}
          onOpenStorageSettings={() => setIsStorageSettingsOpen(true)}
          totalNotesCount={notes.length}
          onExportRepositoryZip={
            isReadOnly ? undefined : handleExportRepositoryZip
          }
          onExportWorkspaceJson={handleExportWorkspaceJson}
          onSelectImportFile={isReadOnly ? undefined : handleSelectImportFile}
          isImporting={isImporting}
          notifications={notifications}
          onDismissNotification={handleDismissNotification}
          onClearAllNotifications={handleClearAllNotifications}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        />
        <FilterBreadcrumbBar
          selectedDecks={selectedDecks}
          excludedDecks={excludedDecks}
          selectedTags={selectedTags}
          excludedTags={excludedTags}
          untaggedOnly={untaggedOnly}
          excludeUntagged={excludeUntagged}
          mediaFilter={mediaFilter}
          excludedMediaFilter={excludedMediaFilter}
          selectedColors={selectedColors}
          excludedColors={excludedColors}
          onRemoveDeck={removeDeck}
          onRemoveExcludedDeck={removeExcludedDeck}
          onRemoveTag={removeTag}
          onRemoveExcludedTag={removeExcludedTag}
          onClearUntagged={clearUntagged}
          onClearExcludeUntagged={clearExcludeUntagged}
          onClearMediaFilter={clearMediaFilter}
          onClearExcludedMediaFilter={clearExcludedMediaFilter}
          onRemoveColorFilter={removeColorFilter}
          onRemoveExcludedColorFilter={removeExcludedColorFilter}
          onClearAll={clearFilters}
        />
          <div
            aria-hidden="true"
            className="top-header-fade pointer-events-none absolute inset-x-0 top-full h-2"
          />
        </div>

        <div
          ref={mainScrollContainerRef}
          tabIndex={-1}
          className="notes-scroll-container flex-1 overflow-y-auto focus:outline-none"
        >
          {syncConflict && (
            <SyncConflictBanner
              isSyncing={isSyncing}
              onAcceptRemote={() => void handleResolveSyncAcceptRemote()}
              onForceOverwrite={() => void handleResolveSyncForceOverwrite()}
            />
          )}

          {shouldShowNotesLoading(
            isLoading,
            isSyncing,
            isLoadingWorkspaces,
            notes.length,
          ) ? (
            <NotesLoadingSkeleton />
          ) : (
            <MasonryGrid
              ref={masonryGridRef}
              pinnedChains={pinnedChains}
              normalChains={normalChains}
              layoutMode={layoutMode}
              pinnedSortBy={sortPrefs.pinned}
              normalSortBy={sortPrefs.normal}
              onPinnedSortByChange={(pinned) => updateSortPrefs({ pinned })}
              onNormalSortByChange={(normal) => updateSortPrefs({ normal })}
              onOpenSortModal={(group) => setSortModalGroup(group)}
              isReadOnly={isReadOnly}
              selectedNoteIds={selectedNoteIdSet}
              focusedNoteId={isGridCursorVisible ? logicalFocus.itemId : null}
              linkedNoteIds={linkedNoteIds}
              listResetKey={masonryListKey}
              showNoteDate={displayPrefs.showNoteDate}
              noteDateFormat={displayPrefs.noteDateFormat}
              onNoteClick={(note) => {
                setLogicalFocus((prev) =>
                  reduceLogicalFocusState(prev, note.id, false),
                )
                if (isReadOnly) {
                  setModalState({ mode: 'focus', noteId: note.id })
                  return
                }
                if (isManagingTags) {
                  setIsManagingTags(false)
                  setSelectedManageTagNames([])
                }
                handleToggleNoteSelection(note.id)
              }}
              onTagClick={selectTag}
              loadImageBlob={getImageBlob}
              onImageClick={
                selectedNoteIds.length > 0
                  ? undefined
                  : (imageId) => setLightboxImageId(imageId)
              }
            />
          )}
        </div>

        <FloatingPresence
          isOpen={
            !isReadOnly &&
            !isMobileSidebarOpen &&
            !isManagingTags &&
            selectedNoteIds.length > 0
          }
        >
          {({ isExiting }) => {
            const snapshot =
              selectedNoteIds.length > 0
                ? {
                    selectedCount: selectedNoteIds.length,
                    singleSelectedNote,
                    allSelectedPinned: areAllSelectedPinned,
                    selectedNotesTags,
                  }
                : lastBulkSnapshotRef.current
          return (
              <BulkActionBar
                ref={bulkActionBarRef}
                selectedCount={snapshot.selectedCount}
                singleSelectedNote={snapshot.singleSelectedNote}
                allSelectedPinned={snapshot.allSelectedPinned}
                allTags={tags}
                selectedNotesTags={snapshot.selectedNotesTags}
                hasBottomToast={hasBottomToast}
                isExiting={isExiting}
                onClearSelection={handleClearSelection}
                onEditNote={(note) =>
                  setModalState({ mode: 'edit', noteId: note.id })
                }
                onOpenFocus={(note) =>
                  setModalState({ mode: 'focus', noteId: note.id })
                }
                onCreateLinkedNote={(note) =>
                  setModalState({ mode: 'create', parentNote: note })
                }
                onCopyNote={(note) => {
                  void handleCopyNoteContent(note)
                }}
                onAddTag={(tagName) => bulkAddTag(selectedNoteIds, tagName)}
                onRemoveTag={(tagName) =>
                  bulkRemoveTag(selectedNoteIds, tagName)
                }
                onUpdateColor={(color) =>
                  bulkUpdateColor(selectedNoteIds, color)
                }
                onUpdatePinned={(isPinned) =>
                  bulkUpdatePinned(selectedNoteIds, isPinned)
                }
                onDeleteSelected={async () => {
                  await bulkDeleteNotes(selectedNoteIds)
                  setSelectedNoteIds([])
                }}
              />
            )
          }}
        </FloatingPresence>

        <FloatingPresence
          isOpen={!isReadOnly && isManagingTags && tagFacets.length > 0}
        >
          {({ isExiting }) => (
            <TagManageBar
              selectedCount={selectedManageTagNames.length}
              totalCount={tagFacets.length}
              selectedTagNames={selectedManageTagNames}
              allSelectedPinned={areAllSelectedTagsPinned}
              isExiting={isExiting}
              onToggleSelectAll={() => {
                if (selectedManageTagNames.length === tagFacets.length) {
                  setSelectedManageTagNames([])
                } else {
                  setSelectedManageTagNames(tagFacets.map((f) => f.tag.name))
                }
              }}
              onBulkPin={async (pinned) => {
                await pinTags(selectedManageTagNames, pinned)
                setSelectedManageTagNames([])
              }}
              onBulkDelete={async (tagNames) => {
                await deleteTags(tagNames)
                setSelectedManageTagNames((prev) =>
                  prev.filter((name) => !tagNames.includes(name)),
                )
              }}
            />
          )}
        </FloatingPresence>

        {!isReadOnly &&
          !isMobileSidebarOpen &&
          !isManagingTags &&
          selectedNoteIds.length === 0 && (
            <>
              <button
                type="button"
                onClick={() => setModalState({ mode: 'create' })}
                title="新規追加 (n)"
                aria-label="新規追加"
                className={`absolute right-6 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-th-accent text-th-on-accent shadow-lg transition-[bottom,background-color,box-shadow,transform] duration-200 hover:scale-105 hover:bg-th-accent-hover hover:shadow-xl active:scale-95 ${
                  activeCursorNote !== null
                    ? hasBottomToast
                      ? 'bottom-34'
                      : 'bottom-20'
                    : hasBottomToast
                      ? 'bottom-20'
                      : 'bottom-6'
                }`}
              >
                <SquarePen
                  className="h-5 w-5"
                  strokeWidth={2.5}
                  aria-hidden="true"
                />
                <KeyHintBadge label="n" />
              </button>
              <FloatingPresence
                isOpen={activeCursorNote !== null}
                exitDurationMs={160}
              >
                {({ isExiting }) =>
                  cursorEditFabNote ? (
                    <button
                      type="button"
                      onClick={() =>
                        setModalState({
                          mode: 'edit',
                          noteId: cursorEditFabNote.id,
                        })
                      }
                      title="カーソル中の付箋を編集 (e)"
                      aria-label="カーソル中の付箋を編集"
                      className={`absolute right-6 z-30 flex h-12 w-12 items-center justify-center rounded-full border-2 border-th-accent bg-th-surface text-th-accent-text shadow-lg transition-[bottom,background-color,box-shadow,transform] duration-200 hover:scale-105 hover:bg-th-accent-soft hover:shadow-xl active:scale-95 ${
                        hasBottomToast ? 'bottom-20' : 'bottom-6'
                      } ${
                        isExiting
                          ? 'animate-floating-exit pointer-events-none'
                          : 'animate-floating-enter'
                      }`}
                    >
                      <Pencil
                        className="h-5 w-5"
                        strokeWidth={2.25}
                        aria-hidden="true"
                      />
                      <KeyHintBadge label="e" />
                    </button>
                  ) : null
                }
              </FloatingPresence>
            </>
          )}

        {isPublicReady &&
          !isMobileSidebarOpen &&
          !isManagingTags &&
          selectedNoteIds.length === 0 && (
            <FloatingPresence
              isOpen={activeCursorNote !== null}
              exitDurationMs={160}
            >
              {({ isExiting }) =>
                cursorEditFabNote ? (
                  <button
                    type="button"
                    disabled={hasPendingChanges}
                    onClick={() => void handleShareNote(cursorEditFabNote)}
                    title={
                      hasPendingChanges
                        ? '未同期の変更があるため共有できません'
                        : '共有リンクをコピー (s)'
                    }
                    aria-label="共有リンクをコピー"
                    className={`absolute z-30 flex h-10 w-10 items-center justify-center rounded-full border border-th-border-strong bg-th-surface text-th-text shadow-lg transition-[bottom,right,background-color,color,border-color,transform] duration-200 hover:bg-th-surface-hover hover:text-th-text-strong active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${
                      isReadOnly ? 'right-6' : 'right-22'
                    } ${hasBottomToast ? 'bottom-20' : 'bottom-6'} ${
                      isExiting
                        ? 'animate-floating-exit pointer-events-none'
                        : 'animate-floating-enter'
                    }`}
                  >
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    {!hasPendingChanges && <KeyHintBadge label="s" />}
                  </button>
                ) : null
              }
            </FloatingPresence>
          )}
      </main>

      <AppModals
        isReadOnly={isReadOnly}
        modalState={modalState}
        isFocusModalOpen={isFocusModalOpen}
        activeFocusNote={activeFocusNote}
        isModalOpen={isModalOpen}
        activeNote={activeNote}
        modalAllNotes={isFocusModalOpen || isModalOpen ? notes : EMPTY_NOTES}
        selectedTags={selectedTags}
        tags={tags}
        revision={revision}
        imageStore={imageStore}
        getImageBlob={getImageBlob}
        onCloseModalState={handleCloseModalState}
        onSelectFocusNote={handleSelectFocusNote}
        onSelectEditNote={handleSelectEditNote}
        onShareNote={
          isPublicReady ? (target) => void handleShareNote(target) : undefined
        }
        isShareDisabled={hasPendingChanges}
        onStartCreateLinkedNote={handleStartCreateLinkedNote}
        onCopyNoteContent={handleCopyFocusNote}
        onSelectTag={selectTag}
        onOpenLightbox={handleOpenLightbox}
        showNoteDate={displayPrefs.showNoteDate}
        noteDateFormat={displayPrefs.noteDateFormat}
        onCommitCreateNote={commitCreateNote}
        onCommitCreateLinkedNote={commitCreateLinkedNote}
        onCommitUpdateNote={commitUpdateNote}
        onCommitDeleteNote={commitDeleteNote}
        onAcceptRemoteConflict={acceptRemoteConflict}
        isStorageSettingsOpen={isStorageSettingsOpen}
        byosConfig={byosConfig}
        isAuthenticated={isAuthenticated}
        hasPendingChanges={hasPendingChanges}
        onExportBackupZip={handleExportRepositoryZip}
        onSaveByosConfig={handleSaveByosConfig}
        onLogin={handleLogin}
        onLogout={handleLogout}
        onCloseStorageSettings={() => setIsStorageSettingsOpen(false)}
        isAboutModalOpen={isAboutModalOpen}
        onOpenDisclaimer={() => setIsDisclaimerModalOpen(true)}
        onCloseAboutModal={() => setIsAboutModalOpen(false)}
        isDisclaimerModalOpen={isDisclaimerModalOpen}
        onCloseDisclaimerModal={() => setIsDisclaimerModalOpen(false)}
        pendingImport={pendingImport}
        importError={importError}
        isImporting={isImporting}
        onConfirmImport={(target) => void handleConfirmImport(target)}
        onCancelPendingImport={cancelPendingImport}
        onClearImportError={clearImportError}
        isWorkspaceModalOpen={isWorkspaceModalOpen}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        workspaceConflict={workspaceConflict}
        onSelectWorkspace={selectWorkspace}
        onCreateWorkspace={createWorkspace}
        onUpdateWorkspace={updateWorkspace}
        onDeleteWorkspace={deleteWorkspace}
        onAcceptRemoteWorkspaceConflict={acceptRemoteWorkspaceConflict}
        onOverwriteWorkspaceConflict={overwriteWorkspaceConflict}
        onCloseWorkspaceModal={() => setIsWorkspaceModalOpen(false)}
        sortModalGroup={sortModalGroup}
        sortModalNotes={sortModalNotes}
        onSaveSortOrder={handleSaveSortOrder}
        onCloseSortModal={() => setSortModalGroup(null)}
        lightboxImageId={lightboxImageId}
        onCloseLightbox={() => setLightboxImageId(null)}
        deckModalState={deckModalState}
        decks={decks}
        onSaveDeck={saveDeck}
        onDeleteDeck={deleteDeck}
        onCloseDeckModal={() => setDeckModalState(null)}
        isShortcutHelpOpen={isShortcutHelpOpen}
        onCloseShortcutHelp={() => setIsShortcutHelpOpen(false)}
      />

      {/* 下部アクション UI（優先度: UndoToast > BulkActionBar > PendingSyncToast） */}
      <FloatingPresence isOpen={showUndoToast && deleteUndo !== null}>
        {({ isExiting }) => (
          <UndoToast
            label={deleteUndo?.label ?? lastUndoLabelRef.current}
            isExiting={isExiting}
            onUndo={() => void undoDelete()}
            onDismiss={dismissDeleteUndo}
          />
        )}
      </FloatingPresence>

      <FloatingPresence isOpen={showPendingSyncToast}>
        {({ isExiting }) => (
          <PendingSyncToast
            storageProviderLabel={providerMeta.label}
            isSyncing={isSyncing}
            isExiting={isExiting}
            onSave={() => void handleSyncNow()}
            onDiscard={() => setIsConfirmingDiscard(true)}
          />
        )}
      </FloatingPresence>

      {/* 操作完了・警告・エラーのトースト */}
      <StatusToast toasts={toasts} onDismiss={dismissToastById} />

      {/* 未同期変更の破棄確認ダイアログ */}
      {!isReadOnly && isConfirmingDiscard && (
        <ConfirmDialog
          title="未同期のローカル変更を破棄しますか？"
          description={`現在の未同期変更をすべて取り消し、${providerMeta.label} 上の最新データで上書きします。この操作は取り消せません。`}
          confirmLabel="破棄して最新を読み込む"
          isSubmitting={isSyncing}
          onConfirm={async () => {
            await discardPendingChanges()
            setIsConfirmingDiscard(false)
          }}
          onCancel={() => setIsConfirmingDiscard(false)}
        />
      )}

      {pendingRemoteMigration && (
        <RemoteMigrationModal
          migration={pendingRemoteMigration}
          isMigrating={isMigratingRemote}
          onConfirmOverwriteChange={(confirmingOverwrite) =>
            setPendingRemoteMigration({
              ...pendingRemoteMigration,
              confirmingOverwrite,
            })
          }
          onUploadLocal={() => void handleMigrationUploadLocal()}
          onUseRemote={() => void handleMigrationUseRemote()}
        />
      )}

      {publicConfigConflict && (
        <PublicConfigConflictModal
          onExportBackupZip={handleExportRepositoryZip}
          onSwitchToPublicConfig={resolvePublicConfigConflict}
        />
      )}

      {!publicConfigConflict && pendingPermalink !== null && (
        <PermalinkLoadingOverlay />
      )}
    </div>
  )
}

export default App
