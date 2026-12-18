import {
  Show,
  Suspense,
  createEffect,
  createMemo,
  createSignal,
  lazy,
  on,
  untrack,
} from 'solid-js'
import { BookOpen, CornerDownLeft, SquarePen } from 'lucide-solid'
import type { BulkActionBarHandle } from './components/layout/BulkActionBar'
import {
  FullscreenLoadingOverlay,
  ModalLoadingFallback,
} from './components/layout/LoadingStates'
import { shouldShowNotesLoading } from './components/layout/loadingStateUtils'
import { PendingSyncToast } from './components/layout/PendingSyncToast'
import { Sidebar } from './components/layout/Sidebar'
import type { SidebarTagListHandle } from './components/layout/SidebarTagList'
import { StatusToast } from './components/layout/StatusToast'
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
import { StartupTimeoutModal } from './components/modal/StartupTimeoutModal'
import { FloatingPresence } from './components/ui/FloatingPresence'
import { KeyHintBadge } from './components/ui/KeyHintBadge'
import {
  SingleCardActionFabs,
  SUB_FAB_CLASS,
} from './components/ui/SingleCardActionFabs'
import {
  buildNotePermalinkUrl,
  collectLinkedNoteIds,
  hasNotePermalinkParams,
  parseNotePermalinkSearch,
  resolveAppMode,
  resolveWorkspaceDisplayPreferences,
  sortChainsBy,
  stripNotePermalinkSearch,
  type NotePermalinkParams,
} from './domain'
import { getLocalizedText } from './domain/i18n'
import {
  INITIAL_LOGICAL_FOCUS_STATE,
  findNextSpatialItem,
  findSectionEdgeSpatialItem,
  reduceLogicalFocusState,
  useGlobalShortcuts,
  useStartupTimeout,
  type LogicalFocusAction,
  type LogicalFocusState,
} from './hooks'
import {
  isS3AutoSyncEligible,
  isShareLinkEnabled,
  resolvePublicWorkspaceEnvConfig,
} from './byos'
import { resolveSortScopeKey } from './hooks/useViewPreferences'
import { collectOrphanedImages } from './repositories'
import { IndexedDbImageStore } from './storage/imageStore'
import { IndexedDbSnapshotStore } from './storage/snapshotStore'
import {
  createByosAuthStore,
  createByosSyncStore,
  createDataTransferStore,
  createLocaleStore,
  createNoteRepositoryMemo,
  createNotesStore,
  createNotificationsStore,
  createSourceErrorNotifications,
  createThemeStore,
  createViewPreferencesStore,
  hasStoredPublicWorkspaceSession,
  createWorkspacesStore,
} from './stores'
import type { Note, Tag } from './types'

const EMPTY_NOTES: Note[] = []

const BulkActionBar = lazy(() =>
  import('./components/layout/BulkActionBar').then((m) => ({
    default: m.BulkActionBar,
  })),
)
const TagManageBar = lazy(() =>
  import('./components/layout/TagManageBar').then((m) => ({
    default: m.TagManageBar,
  })),
)
const RemoteMigrationModal = lazy(() =>
  import('./components/modal/RemoteMigrationModal').then((m) => ({
    default: m.RemoteMigrationModal,
  })),
)

export function App() {
  const snapshotStore = new IndexedDbSnapshotStore()
  const imageStore = new IndexedDbImageStore()
  const [isPublicAuthOpen, setIsPublicAuthOpen] = createSignal(false)
  const [isAboutModalOpen, setIsAboutModalOpen] = createSignal(false)
  const [isDisclaimerModalOpen, setIsDisclaimerModalOpen] = createSignal(false)
  const [modalState, setModalState] = createSignal<ModalState>(null)
  const publicEnvResolution = resolvePublicWorkspaceEnvConfig()
  const workspacesEnabled = publicEnvResolution.workspacesEnabled
  const shareLinkEnabled = isShareLinkEnabled()
  const [pendingPermalink, setPendingPermalink] =
    createSignal<NotePermalinkParams | null>(
      (() => {
        if (
          !shareLinkEnabled ||
          !hasNotePermalinkParams(window.location.search, { workspacesEnabled })
        ) {
          return null
        }
        return (
          parseNotePermalinkSearch(window.location.search, {
            workspacesEnabled,
          }) ?? {
            workspaceId: '',
            noteId: '',
          }
        )
      })(),
    )

  const {
    toasts,
    notifications,
    showToast,
    dismissToastById,
    pushPersistentNotification,
    dismissNotificationById,
    clearNotificationByKey,
    clearAllNotifications,
  } = createNotificationsStore()

  const { locale, setLocale } = createLocaleStore()

  const [restrictToPublicWorkspace, setRestrictToPublicWorkspace] =
    createSignal(
      Boolean(publicEnvResolution.config) &&
        !workspacesEnabled &&
        !hasStoredPublicWorkspaceSession(publicEnvResolution.config),
    )

  const {
    workspaces,
    visibleWorkspaces,
    activeWorkspace,
    activeWorkspaceId,
    activeByosConfig,
    isLoadingWorkspaces,
    hasResolvedRemoteMeta,
    workspaceError,
    workspaceConflict,
    selectWorkspace,
    createWorkspace,
    updateWorkspace,
    updateWorkspaceByosConfig,
    applyRemoteWorkspaceMeta,
    deleteWorkspace,
    reloadWorkspaces,
    acceptRemoteWorkspaceConflict,
    overwriteWorkspaceConflict,
  } = createWorkspacesStore({
    snapshotStore,
    imageStore,
    locale,
    publicWorkspaceConfig: publicEnvResolution.config,
    publicWorkspaceId: publicEnvResolution.workspaceId,
    workspacesEnabled,
    restrictToPublicWorkspace,
  })

  if (publicEnvResolution.warning) {
    const warningText = publicEnvResolution.warning
    createEffect(() => {
      pushPersistentNotification({
        key: 'public-env-config-warning',
        variant: 'warning',
        message: getLocalizedText(locale(), warningText),
      })
    })
  }

  const {
    byosConfig,
    providerMeta,
    authToken,
    isPublicWorkspaceAuthenticated,
    authError,
    setAuthError,
    pendingRemoteMigration,
    setPendingRemoteMigration,
    isMigratingRemote,
    pendingRemoteConnectMissing,
    getValidToken,
    executeMigrationUploadLocal,
    executeMigrationUseRemote,
    connectRemoteWorkspaceById,
    cancelMissingRemoteConnect,
    createNewOnMissingRemoteConnect,
    handleSaveByosConfig,
    handleAfterSaveWorkspaceByosConfig,
    handleLogin,
    handleLogout,
    invalidateAuthSession,
    switchToLocalMode,
  } = createByosAuthStore({
    byosConfig: activeByosConfig,
    activeWorkspaceId,
    workspaces,
    onSaveWorkspaceByosConfig: updateWorkspaceByosConfig,
    onCreateWorkspace: createWorkspace,
    onSelectWorkspace: selectWorkspace,
    publicEnvResolution,
    snapshotStore,
    imageStore,
    locale,
    onRequireSettings: () => {
      if (isReadOnly()) {
        setIsPublicAuthOpen(true)
      } else if (appMode().canManageWorkspaces) {
        setWorkspaceModalInitialEditId(activeWorkspaceId())
        setIsWorkspaceModalOpen(true)
      }
    },
    onSessionChanged: () => setModalState(null),
  })

  const repository = createNoteRepositoryMemo({
    byosConfig,
    workspaces,
    activeWorkspace,
    snapshotStore,
    imageStore,
    getValidToken,
    onRemoteWorkspaceMeta: applyRemoteWorkspaceMeta,
  })

  const sortScopeKey = createMemo(() =>
    resolveSortScopeKey(byosConfig().mode, activeWorkspace()),
  )
  const {
    sortPrefs,
    updateSortPrefs,
    bundleChains,
    toggleBundleChains,
    layoutMode,
    changeLayoutMode,
    toggleLayoutMode,
    autoSync,
    toggleAutoSync,
  } = createViewPreferencesStore(sortScopeKey)

  const isAuthenticated = () => authToken() !== null
  const appMode = createMemo(() =>
    resolveAppMode({
      hasPublicEnvConfig: Boolean(publicEnvResolution.config),
      workspacesEnabled,
      shareLinkEnabled,
      byosMode: byosConfig().mode,
      isAuthenticated: isAuthenticated(),
      isPublicWorkspaceAuthenticated: isPublicWorkspaceAuthenticated(),
    }),
  )
  createEffect(() => {
    setRestrictToPublicWorkspace(appMode().restrictToPublicWorkspace)
  })
  const isReadOnly = () => appMode().isReadOnly

  const {
    preference,
    resolvedTheme,
    accentColor,
    setPreference,
    setAccentColor,
  } = createThemeStore()

  const displayPrefs = createMemo(() =>
    resolveWorkspaceDisplayPreferences(activeWorkspace(), {
      showNoteDate: import.meta.env.VITE_SHOW_NOTE_DATE,
      noteDateFormat: import.meta.env.VITE_NOTE_DATE_FORMAT,
      focusNoteDateFormat: import.meta.env.VITE_FOCUS_NOTE_DATE_FORMAT,
      readOnlySortBy: import.meta.env.VITE_READONLY_SORT_BY,
    }),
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
    chainedOnly,
    excludeChained,
    imageCount,
    chainedCount,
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
    filterUndo,
    undoClearFilters,
    dismissFilterUndo,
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
    selectImage,
    excludeImage,
    selectChained,
    clearChained,
    selectExcludeChained,
    clearExcludeChained,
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
    renameTag,
    bulkAddTag,
    bulkRemoveTag,
    bulkUpdateColor,
    bulkUpdatePinned,
    bulkDeleteNotes,
    updateNoteOrders,
    getImageBlob,
  } = createNotesStore({
    repository,
    locale,
    sortOptions: {
      pinnedSortBy: () =>
        isReadOnly() ? displayPrefs().readOnlySortBy : sortPrefs().pinned,
      normalSortBy: () =>
        isReadOnly() ? displayPrefs().readOnlySortBy : sortPrefs().normal,
      bundleChains,
    },
    onWarning: (msg) => showToast(msg, 'warning'),
    onAuthExpired: invalidateAuthSession,
  })

  const [deckModalState, setDeckModalState] = createSignal<DeckModalState>(null)
  const isStartupLoading = () =>
    pendingPermalink() !== null ||
    (appMode().shouldWaitForPublicMetaBeforeReveal &&
      !hasResolvedRemoteMeta() &&
      !isCurrentRepositoryLoaded()) ||
    shouldShowNotesLoading(
      isLoading(),
      isSyncing(),
      isLoadingWorkspaces(),
      notes().length,
    )
  const { isTimedOut: isStartupTimedOut, retryTimeout: retryStartupTimeout } =
    useStartupTimeout({
      isLoading: isStartupLoading,
    })
  let hasRunStartupImageGc = false

  createEffect(() => {
    if (hasRunStartupImageGc) return
    if (isLoadingWorkspaces() || !isCurrentRepositoryLoaded()) return
    hasRunStartupImageGc = true
    void collectOrphanedImages({
      imageStore,
      workspaces: workspaces(),
      activeWorkspaceId: activeWorkspaceId(),
      byosConfig: byosConfig(),
      snapshotStore,
    }).catch(() => undefined)
  })

  createEffect(() => {
    const appTitle = import.meta.env.VITE_APP_TITLE || 'fragmenta'
    const workspaceName = activeWorkspace()?.name?.trim()
    document.title = workspaceName ? `${workspaceName} | ${appTitle}` : appTitle
  })

  const [sortModalGroup, setSortModalGroup] = createSignal<
    'pinned' | 'normal' | null
  >(null)
  const [lightboxImageId, setLightboxImageId] = createSignal<string | null>(
    null,
  )
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = createSignal(false)
  const [workspaceModalInitialEditId, setWorkspaceModalInitialEditId] =
    createSignal<string | null>(null)
  const [pendingWorkspaceMenuAction, setPendingWorkspaceMenuAction] =
    createSignal<(() => void) | null>(null)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = createSignal(false)
  const [selectedNoteIds, setSelectedNoteIds] = createSignal<string[]>([])
  const [isManagingTags, setIsManagingTags] = createSignal(false)
  const [selectedManageTagNames, setSelectedManageTagNames] = createSignal<
    string[]
  >([])
  const [isSidebarCollapsed, setIsSidebarCollapsed] = createSignal(false)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = createSignal(false)
  const [isShortcutHelpOpen, setIsShortcutHelpOpen] = createSignal(false)
  const [logicalFocus, setLogicalFocus] = createSignal<LogicalFocusState>(
    INITIAL_LOGICAL_FOCUS_STATE,
  )

  let topActionBarHandle: TopActionBarHandle | undefined
  let masonryGridHandle: MasonryGridHandle | undefined
  let bulkActionBarHandle: BulkActionBarHandle | undefined
  let sidebarTagListHandle: SidebarTagListHandle | undefined
  let mainScrollContainerEl: HTMLDivElement | undefined

  const {
    pendingImport,
    isImporting,
    importError,
    handleExportWorkspaceJsonGz,
    handleExportAllWorkspacesJsonGz,
    handleSelectImportFile,
    handleConfirmImport,
    cancelPendingImport,
    clearImportError,
  } = createDataTransferStore({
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
    locale,
    getValidToken,
    selectWorkspace,
    switchToLocalMode,
    reloadWorkspaces,
    reload,
    onImportCompleted: () => {
      setModalState(null)
      setSelectedNoteIds([])
    },
  })

  createEffect(
    on(
      activeWorkspaceId,
      () => {
        clearFilters()
        setSearchQuery('')
        setModalState(null)
        setSelectedNoteIds([])
        setLogicalFocus(INITIAL_LOGICAL_FOCUS_STATE)
      },
      { defer: true },
    ),
  )

  createEffect(() => {
    if (isReadOnly()) {
      setSelectedNoteIds([])
    }
  })

  const hasBreadcrumbFilters = () =>
    selectedDecks().length > 0 ||
    excludedDecks().length > 0 ||
    untaggedOnly() ||
    excludeUntagged() ||
    chainedOnly() ||
    excludeChained() ||
    mediaFilter() !== null ||
    excludedMediaFilter() !== null ||
    selectedColors().length > 0 ||
    excludedColors().length > 0 ||
    selectedTags().length > 0 ||
    excludedTags().length > 0

  const masonryListKey = createMemo(() =>
    JSON.stringify([
      activeWorkspaceId(),
      sortPrefs().normal,
      searchQuery(),
      selectedDecks(),
      excludedDecks(),
      untaggedOnly(),
      excludeUntagged(),
      chainedOnly(),
      excludeChained(),
      mediaFilter(),
      excludedMediaFilter(),
      selectedColors(),
      excludedColors(),
      selectedTags(),
      excludedTags(),
    ]),
  )

  const isAnyModalOpen = () =>
    modalState() !== null ||
    isPublicAuthOpen() ||
    isAboutModalOpen() ||
    isDisclaimerModalOpen() ||
    pendingImport() !== null ||
    importError() !== null ||
    isWorkspaceModalOpen() ||
    pendingWorkspaceMenuAction() !== null ||
    sortModalGroup() !== null ||
    lightboxImageId() !== null ||
    pendingRemoteMigration() !== null ||
    pendingRemoteConnectMissing() !== null

  const errorNotificationSources = createMemo(() => [
    {
      key: 'auth',
      message: authError(),
      onDismiss: () => setAuthError(null),
    },
    { key: 'workspace', message: workspaceError() },
    { key: 'sync', message: error() },
  ])

  const {
    handleDismissNotification,
    handleClearAllNotifications,
    isNotificationDismissed,
    resetDismissedNotification,
  } = createSourceErrorNotifications({
    sources: errorNotificationSources,
    notifications,
    pushPersistentNotification,
    dismissNotificationById,
    clearNotificationByKey,
    clearAllNotifications,
  })

  const { pendingWorkspaceIds, isAutoSyncPausedByAuthError, handleSyncNow } =
    createByosSyncStore({
      byosConfig,
      workspaces,
      activeWorkspaceId,
      snapshotStore,
      isByos,
      isAuthenticated,
      isAnyModalOpen,
      isSyncing,
      isDeleteUndoActive: () => deleteUndo() !== null,
      autoSyncEnabled: autoSync,
      hasPendingChanges,
      revision,
      locale,
      syncFromRemote,
      checkRemoteUpdate,
      pushPendingChanges,
      acceptRemoteConflict,
      pushPersistentNotification,
      clearNotificationByKey,
      isNotificationDismissed,
      resetDismissedNotification,
    })

  const handleShareNote = async (target: Note) => {
    if (!appMode().canUseShareLink || hasPendingChanges()) return
    const url = buildNotePermalinkUrl(
      window.location.href,
      {
        workspaceId: appMode().allowWorkspacePermalinkParam
          ? activeWorkspaceId()
          : undefined,
        noteId: target.id,
      },
      { workspacesEnabled: appMode().allowWorkspacePermalinkParam },
    )
    try {
      await navigator.clipboard.writeText(url)
      showToast('Share link copied')
    } catch {
      showToast('Failed to copy share link', 'error')
    }
  }

  createEffect(() => {
    const permalink = pendingPermalink()
    if (!permalink) return
    if (isLoadingWorkspaces()) return

    const clearUrlQuery = () => {
      const cleaned = stripNotePermalinkSearch(window.location.href)
      if (cleaned) {
        window.history.replaceState(null, '', cleaned)
      }
    }

    if (appMode().allowWorkspacePermalinkParam) {
      if (
        workspaceError() ||
        !permalink.workspaceId ||
        workspaces().every((ws) => ws.id !== permalink.workspaceId)
      ) {
        clearUrlQuery()
        showToast(
          'Workspace for the specified share link was not found',
          'warning',
        )
        setPendingPermalink(null)
        return
      }

      if (activeWorkspaceId() !== permalink.workspaceId) {
        selectWorkspace(permalink.workspaceId)
        return
      }
    } else if (workspaceError() || !permalink.noteId) {
      clearUrlQuery()
      showToast('Card for the specified share link was not found', 'warning')
      setPendingPermalink(null)
      return
    }

    if (isLoading() || !isCurrentRepositoryLoaded()) return

    const targetNote = notes().find((n) => n.id === permalink.noteId)
    if (targetNote) {
      setModalState({ mode: 'focus', noteId: targetNote.id })
    } else {
      showToast('Card for the specified share link was not found', 'warning')
    }
    clearUrlQuery()
    setPendingPermalink(null)
  })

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

  const activeNote = createMemo(() => {
    const current = modalState()
    if (current?.mode !== 'edit') return null
    return notes().find((n) => n.id === current.noteId) ?? null
  })

  const activeFocusNote = createMemo(() => {
    const current = modalState()
    if (current?.mode !== 'focus') return null
    return notes().find((n) => n.id === current.noteId) ?? null
  })

  const isModalOpen = () => {
    const current = modalState()
    return (
      !isReadOnly() &&
      (current?.mode === 'create' ||
        (current?.mode === 'edit' && activeNote() !== null))
    )
  }

  const isFocusModalOpen = () => {
    const current = modalState()
    return current?.mode === 'focus' && activeFocusNote() !== null
  }

  const linkedNoteIds = createMemo(() =>
    bundleChains() ? undefined : collectLinkedNoteIds(notes()),
  )

  const visibleNoteIds = createMemo(() => chains().map((c) => c[0].id))

  createEffect(() => {
    const currentFocus = logicalFocus()
    if (!currentFocus.itemId) return
    if (!visibleNoteIds().includes(currentFocus.itemId)) {
      setLogicalFocus((prev) => reduceLogicalFocusState(prev, null, false))
    }
  })

  // 削除や絞り込み・編集により一覧から非表示になった付箋 ID を選択状態から除外する
  createEffect(() => {
    const currentSelected = selectedNoteIds()
    if (currentSelected.length === 0) return
    const visibleIdSet = new Set(visibleNoteIds())
    const next = currentSelected.filter((id) => visibleIdSet.has(id))
    if (next.length !== currentSelected.length) {
      setSelectedNoteIds(next)
    }
  })

  const handleToggleNoteSelection = (noteId: string) => {
    setSelectedNoteIds((prev) =>
      prev.includes(noteId)
        ? prev.filter((id) => id !== noteId)
        : [...prev, noteId],
    )
  }

  const handleClearSelection = () => {
    setSelectedNoteIds([])
    setLogicalFocus((prev) => reduceLogicalFocusState(prev, prev.itemId, false))
  }

  const singleSelectedNote = createMemo(() => {
    const ids = selectedNoteIds()
    if (ids.length !== 1) return null
    return notes().find((n) => n.id === ids[0]) ?? null
  })

  const isOverlayOpen = () =>
    isAnyModalOpen() ||
    isShortcutHelpOpen() ||
    isMobileSidebarOpen() ||
    deckModalState() !== null

  let wasOverlayOpen = untrack(isOverlayOpen)
  let hasInitializedMainFocus = false

  createEffect(() => {
    const open = isOverlayOpen()
    const prevWasOverlayOpen = wasOverlayOpen
    wasOverlayOpen = open

    const isInitialFocusPending = !hasInitializedMainFocus
    if (isInitialFocusPending) {
      hasInitializedMainFocus = true
    }

    if (open) return
    if (!isInitialFocusPending && !prevWasOverlayOpen) return

    const activeEl = document.activeElement
    if (activeEl && activeEl !== document.body) return

    // リロード直後やモーダル終了後に PageUp/PageDown/Home/End がそのまま効くようメイン領域へフォーカスする
    mainScrollContainerEl?.focus({ preventScroll: true })
  })

  const isGridCursorVisible = () => {
    const focus = logicalFocus()
    return (
      !isOverlayOpen() &&
      focus.region === 'main' &&
      focus.isVisible &&
      focus.itemId !== null
    )
  }

  const activeCursorNote = createMemo(() => {
    const focus = logicalFocus()
    if (!isGridCursorVisible() || !focus.itemId) return null
    return notes().find((n) => n.id === focus.itemId) ?? null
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
    singleSelectedNote() ??
    (selectedNoteIds().length === 0 ? activeCursorNote() : null)

  const handleLogicalFocusAction = (action: LogicalFocusAction): boolean => {
    const focus = logicalFocus()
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
        if (isManagingTags()) return false
        const targetId =
          focus.isVisible && focus.itemId
            ? focus.itemId
            : (singleSelectedNote()?.id ?? null)
        if (!targetId) return false
        const target = notes().find((n) => n.id === targetId)
        if (!target) return false
        setModalState({ mode: 'focus', noteId: target.id })
        return true
      }
      case 'toggleSelect': {
        if (isReadOnly() || !focus.isVisible || !focus.itemId) {
          return false
        }
        if (isManagingTags()) {
          setIsManagingTags(false)
          setSelectedManageTagNames([])
        }
        handleToggleNoteSelection(focus.itemId)
        return true
      }
      case 'cancel': {
        if (isManagingTags()) {
          setIsManagingTags(false)
          setSelectedManageTagNames([])
          return true
        }
        if (selectedNoteIds().length > 0) {
          handleClearSelection()
          return true
        }
        if (focus.isVisible && focus.itemId !== null) {
          setLogicalFocus((prev) => reduceLogicalFocusState(prev, null, false))
          return true
        }
        return false
      }
    }
  }

  useGlobalShortcuts({
    isReadOnly,
    canSyncPending: () =>
      isByos() && hasPendingChanges() && !isSyncing() && !isReadOnly(),
    canUndo: () => Boolean(activeUndo()),
    canClearFilters: () =>
      selectedNoteIds().length === 0 &&
      (hasBreadcrumbFilters() || searchQuery().trim().length > 0),
    canSelectAll: () => !isManagingTags() && visibleNoteIds().length > 0,
    canEditSelected: () => !isManagingTags() && editableTargetNote() !== null,
    canShareSelected: () =>
      appMode().canUseShareLink &&
      !hasPendingChanges() &&
      !isManagingTags() &&
      editableTargetNote() !== null,
    canTriggerBulkAction: () =>
      !isReadOnly() &&
      !isMobileSidebarOpen() &&
      !isManagingTags() &&
      selectedNoteIds().length > 0,
    enabled: () => !isShortcutHelpOpen() && !isAnyModalOpen(),
    handlers: {
      onCreateNote: () => setModalState({ mode: 'create' }),
      onEditSelectedNote: () => {
        const target = editableTargetNote()
        if (target) {
          setModalState({ mode: 'edit', noteId: target.id })
        }
      },
      onShareSelectedNote: () => {
        const target = editableTargetNote()
        if (target) {
          void handleShareNote(target)
        }
      },
      onSelectAllNotes: () => setSelectedNoteIds(visibleNoteIds()),
      onToggleBundleChains: toggleBundleChains,
      onToggleLayoutMode: toggleLayoutMode,
      onToggleTheme: () =>
        setPreference(resolvedTheme() === 'dark' ? 'light' : 'dark'),
      onSyncPending: () => void handleSyncNow(),
      onDiscardPending: () => setIsConfirmingDiscard(true),
      onUndo: () => activeUndo()?.onUndo(),
      onClearFilters: () =>
        clearFilters({ includeSearch: true, recordUndo: true }),
      onFocusSearch: () => topActionBarHandle?.focusSearch(),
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
        bulkActionBarHandle?.triggerActionByIndex(index) ?? false,
    },
  })

  const selectedNoteIdSet = createMemo(() => new Set(selectedNoteIds()))
  const areAllSelectedPinned = createMemo(() => {
    const idSet = selectedNoteIdSet()
    const selectedNotes = notes().filter((note) => idSet.has(note.id))
    return (
      selectedNotes.length > 0 && selectedNotes.every((note) => note.is_pinned)
    )
  })
  const areAllSelectedTagsPinned = createMemo(() => {
    const selectedNames = selectedManageTagNames()
    if (selectedNames.length === 0) return false
    const selectedSet = new Set(selectedNames)
    const selectedFacets = tagFacets().filter((f) =>
      selectedSet.has(f.tag.name),
    )
    return selectedFacets.length > 0 && selectedFacets.every((f) => f.isPinned)
  })

  const selectedNotesTags = createMemo(() => {
    const idSet = selectedNoteIdSet()
    const tagMap = new Map<string, Tag>()
    for (const note of notes()) {
      if (!idSet.has(note.id)) continue
      for (const tag of note.tags) {
        if (!tagMap.has(tag.id)) {
          tagMap.set(tag.id, tag)
        }
      }
    }
    return Array.from(tagMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name, 'ja'),
    )
  })

  const handleCopyNoteContent = async (target: Note) => {
    if (!target.content) return
    try {
      await navigator.clipboard.writeText(target.content)
      showToast('Copied body', 'success')
    } catch {
      showToast('Failed to copy', 'error')
    }
  }

  const activeUndo = () => {
    const del = !isReadOnly() ? deleteUndo() : null
    if (del) {
      return {
        label: del.label,
        onUndo: () => void undoDelete(),
        onDismiss: dismissDeleteUndo,
      }
    }
    const flt = filterUndo()
    if (flt) {
      return {
        label: 'Cleared filters',
        onUndo: undoClearFilters,
        onDismiss: dismissFilterUndo,
      }
    }
    return null
  }
  const showUndoToast = () => Boolean(activeUndo())
  const isS3AutoSyncActive = () =>
    isS3AutoSyncEligible(byosConfig()) &&
    autoSync() &&
    !isAutoSyncPausedByAuthError()
  const showPendingSyncToast = () =>
    isAuthenticated() &&
    hasPendingChanges() &&
    !isS3AutoSyncActive() &&
    !(!isReadOnly() && selectedNoteIds().length > 0) &&
    !(!isReadOnly() && isManagingTags() && tagFacets().length > 0)
  const mobileFabPositionClass = () =>
    showUndoToast()
      ? 'hidden md:flex bottom-6'
      : showPendingSyncToast()
        ? 'flex bottom-20 md:bottom-6'
        : 'flex bottom-6'

  let lastUndoLabel = ''
  const currentUndoLabel = () => {
    const undo = activeUndo()
    if (undo) {
      lastUndoLabel = undo.label
    }
    return undo?.label ?? lastUndoLabel
  }

  let lastBulkSnapshot: {
    selectedCount: number
    singleSelectedNote: Note | null
    allSelectedPinned: boolean
    selectedNotesTags: Tag[]
  } = {
    selectedCount: 0,
    singleSelectedNote: null,
    allSelectedPinned: false,
    selectedNotesTags: [],
  }
  const bulkSnapshot = () => {
    const ids = selectedNoteIds()
    if (ids.length > 0) {
      lastBulkSnapshot = {
        selectedCount: ids.length,
        singleSelectedNote: singleSelectedNote(),
        allSelectedPinned: areAllSelectedPinned(),
        selectedNotesTags: selectedNotesTags(),
      }
    }
    return lastBulkSnapshot
  }

  const sortModalNotes = createMemo(() => {
    const group = sortModalGroup()
    if (isReadOnly() || group === null) return EMPTY_NOTES
    return sortChainsBy(
      group === 'pinned' ? pinnedChains() : normalChains(),
      'custom',
      group === 'pinned',
    ).map((c) => c[0])
  })

  const handleSaveSortOrder = async (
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
  }

  const handleCloseModalState = () => setModalState(null)
  const handleSelectFocusNote = (target: Note) =>
    setModalState({ mode: 'focus', noteId: target.id })
  const handleSelectEditNote = (target: Note) =>
    setModalState({ mode: 'edit', noteId: target.id })
  const handleStartCreateLinkedNote = (parentNote: Note) =>
    setModalState({ mode: 'create', parentNote })
  const handleCopyFocusNote = (target: Note) => {
    void handleCopyNoteContent(target)
  }
  const handleOpenLightbox = (imageId: string) => setLightboxImageId(imageId)
  const handleBulkDeleteSelected = async () => {
    await bulkDeleteNotes(selectedNoteIds())
    setSelectedNoteIds([])
  }
  const handleBulkPinTags = async (pinned: boolean) => {
    await pinTags(selectedManageTagNames(), pinned)
    setSelectedManageTagNames([])
  }
  const handleBulkDeleteTags = async (tagNames: string[]) => {
    await deleteTags(tagNames)
    setSelectedManageTagNames((prev) =>
      prev.filter((name) => !tagNames.includes(name)),
    )
  }
  const handleRenameTag = async (oldName: string, newName: string) => {
    await renameTag(oldName, newName)
    const resolved = newName.trim()
    setSelectedManageTagNames((prev) =>
      prev.includes(oldName)
        ? Array.from(new Set(prev.map((n) => (n === oldName ? resolved : n))))
        : prev,
    )
  }
  const handleConfirmDiscardPendingChanges = async () => {
    await discardPendingChanges()
    setIsConfirmingDiscard(false)
  }

  const handleOpenStorageOrAuthSettings = () => {
    if (isReadOnly()) {
      setIsPublicAuthOpen(true)
      return
    }
    if (!appMode().canManageWorkspaces) return
    setWorkspaceModalInitialEditId(activeWorkspaceId())
    setIsWorkspaceModalOpen(true)
  }

  const handleDiscardAndContinueWorkspaceMenu = async () => {
    const action = pendingWorkspaceMenuAction()
    await discardPendingChanges()
    setPendingWorkspaceMenuAction(null)
    action?.()
  }

  const handleSyncAndContinueWorkspaceMenu = async () => {
    const action = pendingWorkspaceMenuAction()
    const result = await pushPendingChanges()
    setPendingWorkspaceMenuAction(null)
    if (result.status === 'committed') {
      action?.()
    }
  }

  return (
    <div class="flex h-dvh w-screen overflow-hidden bg-th-bg text-th-text">
      {/* 左サイドバー（PC: 常設ペイン / モバイル: ドロワー） */}
      <Sidebar
        locale={locale()}
        decks={decks()}
        includedDeckIds={includedDeckIds()}
        excludedDeckIds={excludedDeckIds()}
        hasActiveFilters={
          selectedTags().length > 0 ||
          excludedTags().length > 0 ||
          includedDeckIds().length > 0 ||
          excludedDeckIds().length > 0 ||
          untaggedOnly() ||
          excludeUntagged() ||
          chainedOnly() ||
          excludeChained() ||
          mediaFilter() !== null ||
          excludedMediaFilter() !== null ||
          selectedColors().length > 0 ||
          excludedColors().length > 0 ||
          searchQuery().trim().length > 0
        }
        untaggedCount={untaggedCount()}
        untaggedOnly={untaggedOnly()}
        excludeUntagged={excludeUntagged()}
        imageCount={imageCount()}
        hasImageFilter={mediaFilter() === 'with_image'}
        excludeImageFilter={excludedMediaFilter() === 'with_image'}
        chainedCount={chainedCount()}
        chainedOnly={chainedOnly()}
        excludeChained={excludeChained()}
        selectedColors={selectedColors()}
        excludedColors={excludedColors()}
        allTags={tags()}
        tagFacets={tagFacets()}
        isCollapsed={isSidebarCollapsed()}
        isMobileOpen={isMobileSidebarOpen()}
        isReadOnly={isReadOnly()}
        isManagingTags={isManagingTags()}
        selectedManageTagNames={selectedManageTagNames()}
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
        workspaces={visibleWorkspaces()}
        activeWorkspaceId={activeWorkspaceId()}
        workspacesEnabled={appMode().canSwitchWorkspaces}
        pendingWorkspaceIds={pendingWorkspaceIds()}
        hasPendingChanges={hasPendingChanges()}
        onSelectWorkspace={selectWorkspace}
        onOpenWorkspaceModal={() => {
          if (!appMode().canManageWorkspaces) return
          setWorkspaceModalInitialEditId(null)
          setIsWorkspaceModalOpen(true)
        }}
        onRequireSyncDecision={(onResolved) =>
          setPendingWorkspaceMenuAction(() => onResolved)
        }
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        onSelectUntagged={selectUntagged}
        onExcludeUntagged={selectExcludeUntagged}
        onSelectImage={selectImage}
        onExcludeImage={excludeImage}
        onSelectChained={selectChained}
        onExcludeChained={selectExcludeChained}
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
        onRenameTag={handleRenameTag}
        onDeleteTags={deleteTags}
        onTagListHandleReady={(handle) => {
          sidebarTagListHandle = handle
        }}
      />

      {/* 右メインエリア */}
      <main class="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <div class="relative z-20 shrink-0 bg-th-header-bg">
          <TopActionBar
            onHandleReady={(handle) => {
              topActionBarHandle = handle
            }}
            searchQuery={searchQuery()}
            onSearchChange={setSearchQuery}
            bundleChains={bundleChains()}
            onToggleBundleChains={toggleBundleChains}
            layoutMode={layoutMode()}
            onChangeLayoutMode={changeLayoutMode}
            themePreference={preference()}
            onThemeChange={setPreference}
            accentColor={accentColor()}
            onAccentColorChange={setAccentColor}
            locale={locale()}
            onLocaleChange={setLocale}
            storageMode={byosConfig().mode}
            storageProviderLabel={providerMeta().label}
            canAutoSync={isS3AutoSyncEligible(byosConfig())}
            autoSyncEnabled={autoSync()}
            onToggleAutoSync={toggleAutoSync}
            isAuthenticated={isAuthenticated()}
            isSyncing={isSyncing()}
            hasPendingChanges={hasPendingChanges()}
            onSyncNow={() => void handleSyncNow()}
            onOpenAbout={() => setIsAboutModalOpen(true)}
            onOpenStorageSettings={
              isReadOnly() ? () => setIsPublicAuthOpen(true) : undefined
            }
            totalNotesCount={notes().length}
            onExportWorkspaceJsonGz={handleExportWorkspaceJsonGz}
            onSelectImportFile={
              isReadOnly() ? undefined : handleSelectImportFile
            }
            isImporting={isImporting()}
            notifications={notifications()}
            onDismissNotification={handleDismissNotification}
            onClearAllNotifications={handleClearAllNotifications}
            onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
            filterProps={{
              selectedDecks: selectedDecks(),
              excludedDecks: excludedDecks(),
              selectedTags: selectedTags(),
              excludedTags: excludedTags(),
              untaggedOnly: untaggedOnly(),
              excludeUntagged: excludeUntagged(),
              chainedOnly: chainedOnly(),
              excludeChained: excludeChained(),
              mediaFilter: mediaFilter(),
              excludedMediaFilter: excludedMediaFilter(),
              selectedColors: selectedColors(),
              excludedColors: excludedColors(),
              onRemoveDeck: removeDeck,
              onRemoveExcludedDeck: removeExcludedDeck,
              onRemoveTag: removeTag,
              onRemoveExcludedTag: removeExcludedTag,
              onClearUntagged: clearUntagged,
              onClearExcludeUntagged: clearExcludeUntagged,
              onClearChained: clearChained,
              onClearExcludeChained: clearExcludeChained,
              onClearMediaFilter: clearMediaFilter,
              onClearExcludedMediaFilter: clearExcludedMediaFilter,
              onRemoveColorFilter: removeColorFilter,
              onRemoveExcludedColorFilter: removeExcludedColorFilter,
              onClearAll: () => clearFilters({ recordUndo: true }),
            }}
          />
          <div
            aria-hidden="true"
            class="top-header-fade pointer-events-none absolute inset-x-0 top-full h-2"
          />
        </div>

        <div
          ref={(el) => {
            mainScrollContainerEl = el
          }}
          tabIndex={-1}
          class="notes-scroll-container flex-1 overflow-y-auto focus:outline-none"
        >
          <Show
            when={
              !shouldShowNotesLoading(
                isLoading(),
                isSyncing(),
                isLoadingWorkspaces(),
                notes().length,
              )
            }
          >
            <MasonryGrid
              onHandleReady={(handle) => {
                masonryGridHandle = handle
              }}
              pinnedChains={pinnedChains()}
              normalChains={normalChains()}
              layoutMode={layoutMode()}
              pinnedSortBy={sortPrefs().pinned}
              normalSortBy={sortPrefs().normal}
              onPinnedSortByChange={(pinned) => updateSortPrefs({ pinned })}
              onNormalSortByChange={(normal) => updateSortPrefs({ normal })}
              onOpenSortModal={(group) => setSortModalGroup(group)}
              isReadOnly={isReadOnly()}
              selectedNoteIds={selectedNoteIdSet()}
              focusedNoteId={
                isGridCursorVisible() ? logicalFocus().itemId : null
              }
              linkedNoteIds={linkedNoteIds()}
              listResetKey={masonryListKey()}
              showNoteDate={displayPrefs().showNoteDate}
              noteDateFormat={displayPrefs().noteDateFormat}
              onNoteClick={(note) => {
                setLogicalFocus((prev) =>
                  reduceLogicalFocusState(prev, note.id, false),
                )
                if (isReadOnly()) {
                  setModalState({ mode: 'focus', noteId: note.id })
                  return
                }
                if (isManagingTags()) {
                  setIsManagingTags(false)
                  setSelectedManageTagNames([])
                }
                handleToggleNoteSelection(note.id)
              }}
              onTagClick={selectTag}
              loadImageBlob={getImageBlob}
              onImageClick={
                selectedNoteIds().length > 0
                  ? undefined
                  : (imageId) => setLightboxImageId(imageId)
              }
            />
          </Show>
        </div>

        <FloatingPresence
          isOpen={
            !isReadOnly() &&
            !isMobileSidebarOpen() &&
            !isManagingTags() &&
            selectedNoteIds().length > 0
          }
        >
          {({ isExiting }) => {
            const snapshot = bulkSnapshot()
            return (
              <Suspense>
                <BulkActionBar
                  locale={locale()}
                  onHandleReady={(handle) => {
                    bulkActionBarHandle = handle
                  }}
                  selectedCount={snapshot.selectedCount}
                  singleSelectedNote={snapshot.singleSelectedNote}
                  allSelectedPinned={snapshot.allSelectedPinned}
                  allTags={tags()}
                  selectedNotesTags={snapshot.selectedNotesTags}
                  hasBottomToast={showUndoToast()}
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
                  onAddTag={(tagName) => bulkAddTag(selectedNoteIds(), tagName)}
                  onRemoveTag={(tagName) =>
                    bulkRemoveTag(selectedNoteIds(), tagName)
                  }
                  onUpdateColor={(color) =>
                    bulkUpdateColor(selectedNoteIds(), color)
                  }
                  onUpdatePinned={(isPinned) =>
                    bulkUpdatePinned(selectedNoteIds(), isPinned)
                  }
                  onDeleteSelected={handleBulkDeleteSelected}
                />
              </Suspense>
            )
          }}
        </FloatingPresence>

        <FloatingPresence
          isOpen={!isReadOnly() && isManagingTags() && tagFacets().length > 0}
        >
          {({ isExiting }) => (
            <Suspense>
              <TagManageBar
                locale={locale()}
                selectedCount={selectedManageTagNames().length}
                totalCount={tagFacets().length}
                selectedTagNames={selectedManageTagNames()}
                allSelectedPinned={areAllSelectedTagsPinned()}
                isExiting={isExiting}
                onToggleSelectAll={() => {
                  if (selectedManageTagNames().length === tagFacets().length) {
                    setSelectedManageTagNames([])
                  } else {
                    setSelectedManageTagNames(
                      tagFacets().map((f) => f.tag.name),
                    )
                  }
                }}
                onRename={(tagName) =>
                  sidebarTagListHandle?.startRename(tagName)
                }
                onBulkPin={handleBulkPinTags}
                onBulkDelete={handleBulkDeleteTags}
              />
            </Suspense>
          )}
        </FloatingPresence>

        <FloatingPresence
          isOpen={
            !isReadOnly() &&
            !isMobileSidebarOpen() &&
            !isManagingTags() &&
            selectedNoteIds().length === 0 &&
            activeCursorNote() === null
          }
          exitDurationMs={160}
        >
          {({ isExiting }) => (
            <button
              type="button"
              onClick={() => setModalState({ mode: 'create' })}
              title="New card (n)"
              aria-label="New card"
              class={`absolute right-6 z-30 h-12 w-12 items-center justify-center rounded-full bg-th-accent text-th-on-accent shadow-lg transition-[background-color,box-shadow,transform] duration-200 hover:scale-105 hover:bg-th-accent-hover hover:shadow-xl active:scale-95 ${mobileFabPositionClass()} ${
                isExiting
                  ? 'animate-floating-exit pointer-events-none'
                  : 'animate-floating-enter'
              }`}
            >
              <SquarePen
                class="h-5 w-5"
                stroke-width={2.5}
                aria-hidden="true"
              />
              <KeyHintBadge label="n" />
            </button>
          )}
        </FloatingPresence>

        <FloatingPresence
          isOpen={
            !isMobileSidebarOpen() &&
            !isManagingTags() &&
            selectedNoteIds().length === 0 &&
            activeCursorNote() !== null
          }
          exitDurationMs={160}
        >
          {({ isExiting }) => (
            <Show when={cursorEditFabNote()}>
              {(fabNote) => (
                <div
                  class={`absolute right-6 z-30 flex-col items-end gap-2 ${mobileFabPositionClass()} ${
                    isExiting
                      ? 'animate-floating-exit pointer-events-none'
                      : 'animate-floating-enter'
                  }`}
                >
                  <SingleCardActionFabs
                    note={fabNote()}
                    isShareDisabled={hasPendingChanges()}
                    topSlot={
                      <button
                        type="button"
                        onClick={() =>
                          setModalState({
                            mode: 'focus',
                            noteId: fabNote().id,
                          })
                        }
                        title="Open focus (Enter)"
                        aria-label="Open focus"
                        class={SUB_FAB_CLASS}
                      >
                        <BookOpen class="h-4 w-4" aria-hidden="true" />
                        <KeyHintBadge
                          label={
                            <CornerDownLeft
                              class="h-2.5 w-2.5"
                              stroke-width={2.5}
                              aria-hidden="true"
                            />
                          }
                        />
                      </button>
                    }
                    hints={{
                      share: appMode().canUseShareLink ? 's' : undefined,
                      edit: !isReadOnly() ? 'e' : undefined,
                    }}
                    onShareNote={
                      appMode().canUseShareLink
                        ? (note) => void handleShareNote(note)
                        : undefined
                    }
                    onEditNote={
                      !isReadOnly()
                        ? (note) =>
                            setModalState({
                              mode: 'edit',
                              noteId: note.id,
                            })
                        : undefined
                    }
                  />
                </div>
              )}
            </Show>
          )}
        </FloatingPresence>
      </main>

      <AppModals
        locale={locale()}
        isReadOnly={isReadOnly()}
        modalState={modalState()}
        isFocusModalOpen={isFocusModalOpen()}
        activeFocusNote={activeFocusNote()}
        isModalOpen={isModalOpen()}
        activeNote={activeNote()}
        modalAllNotes={
          isFocusModalOpen() || isModalOpen() ? notes() : EMPTY_NOTES
        }
        selectedTags={selectedTags()}
        tags={tags()}
        revision={revision()}
        imageStore={imageStore}
        getImageBlob={getImageBlob}
        onCloseModalState={handleCloseModalState}
        onSelectFocusNote={handleSelectFocusNote}
        onSelectEditNote={handleSelectEditNote}
        onShareNote={
          appMode().canUseShareLink
            ? (target) => void handleShareNote(target)
            : undefined
        }
        shareLinkEnabled={appMode().canUseShareLink}
        isShareDisabled={hasPendingChanges()}
        onStartCreateLinkedNote={handleStartCreateLinkedNote}
        onCopyNoteContent={handleCopyFocusNote}
        onSelectTag={selectTag}
        onOpenLightbox={handleOpenLightbox}
        showNoteDate={displayPrefs().showNoteDate}
        focusNoteDateFormat={displayPrefs().focusNoteDateFormat}
        onCommitCreateNote={commitCreateNote}
        onCommitCreateLinkedNote={commitCreateLinkedNote}
        onCommitUpdateNote={commitUpdateNote}
        onCommitDeleteNote={commitDeleteNote}
        onAcceptRemoteConflict={acceptRemoteConflict}
        isPublicAuthOpen={isPublicAuthOpen()}
        byosConfig={byosConfig()}
        isAuthenticated={isAuthenticated()}
        onSaveByosConfig={handleSaveByosConfig}
        onLogin={handleLogin}
        onLogout={handleLogout}
        onClosePublicAuth={() => setIsPublicAuthOpen(false)}
        isAboutModalOpen={isAboutModalOpen()}
        onOpenDisclaimer={() => setIsDisclaimerModalOpen(true)}
        onCloseAboutModal={() => setIsAboutModalOpen(false)}
        isDisclaimerModalOpen={isDisclaimerModalOpen()}
        onCloseDisclaimerModal={() => setIsDisclaimerModalOpen(false)}
        pendingImport={pendingImport()}
        importError={importError()}
        isImporting={isImporting()}
        onConfirmImport={(target) => void handleConfirmImport(target)}
        onCancelPendingImport={cancelPendingImport}
        onClearImportError={clearImportError}
        workspacesEnabled={appMode().canManageWorkspaces}
        isWorkspaceModalOpen={
          appMode().canManageWorkspaces && isWorkspaceModalOpen()
        }
        initialEditWorkspaceId={workspaceModalInitialEditId()}
        workspaces={visibleWorkspaces()}
        activeWorkspaceId={activeWorkspaceId()}
        workspaceConflict={workspaceConflict()}
        onSelectWorkspace={selectWorkspace}
        onCreateWorkspace={createWorkspace}
        onConnectRemoteById={connectRemoteWorkspaceById}
        onUpdateWorkspace={updateWorkspace}
        onDeleteWorkspace={deleteWorkspace}
        onAfterSaveByosConfig={handleAfterSaveWorkspaceByosConfig}
        onAcceptRemoteWorkspaceConflict={acceptRemoteWorkspaceConflict}
        onOverwriteWorkspaceConflict={overwriteWorkspaceConflict}
        onExportAllWorkspaces={handleExportAllWorkspacesJsonGz}
        onCloseWorkspaceModal={() => {
          setIsWorkspaceModalOpen(false)
          setWorkspaceModalInitialEditId(null)
        }}
        isWorkspaceMenuConfirmOpen={pendingWorkspaceMenuAction() !== null}
        canSyncBeforeSwitch={isAuthenticated()}
        onDiscardAndContinueWorkspaceMenu={
          handleDiscardAndContinueWorkspaceMenu
        }
        onSyncAndContinueWorkspaceMenu={handleSyncAndContinueWorkspaceMenu}
        onCancelWorkspaceMenuConfirm={() => setPendingWorkspaceMenuAction(null)}
        sortModalGroup={sortModalGroup()}
        sortModalNotes={sortModalNotes()}
        onSaveSortOrder={handleSaveSortOrder}
        onCloseSortModal={() => setSortModalGroup(null)}
        lightboxImageId={lightboxImageId()}
        onCloseLightbox={() => setLightboxImageId(null)}
        deckModalState={deckModalState()}
        decks={decks()}
        onSaveDeck={saveDeck}
        onDeleteDeck={deleteDeck}
        onCloseDeckModal={() => setDeckModalState(null)}
        isShortcutHelpOpen={isShortcutHelpOpen()}
        onCloseShortcutHelp={() => setIsShortcutHelpOpen(false)}
      />

      {/* 下部アクション UI（PendingSyncToast の上に UndoToast をスタック表示） */}
      <div class="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex flex-col-reverse items-center gap-2 px-3">
        <FloatingPresence isOpen={showPendingSyncToast()}>
          {({ isExiting }) => (
            <PendingSyncToast
              storageProviderLabel={providerMeta().label}
              isSyncing={isSyncing()}
              isExiting={isExiting}
              onSave={() => void handleSyncNow()}
              onDiscard={() => setIsConfirmingDiscard(true)}
            />
          )}
        </FloatingPresence>

        <FloatingPresence isOpen={showUndoToast()}>
          {({ isExiting }) => (
            <UndoToast
              label={currentUndoLabel()}
              isExiting={isExiting}
              onUndo={() => activeUndo()?.onUndo()}
              onDismiss={() => activeUndo()?.onDismiss()}
            />
          )}
        </FloatingPresence>
      </div>

      {/* 操作完了・警告・エラーのトースト */}
      <StatusToast toasts={toasts()} onDismiss={dismissToastById} />

      {/* 未同期変更の破棄確認ダイアログ */}
      <Show when={!isReadOnly() && isConfirmingDiscard()}>
        <ConfirmDialog
          title={getLocalizedText(locale(), {
            en: 'Discard unsynced local changes?',
            ja: '未同期のローカル変更を破棄しますか？',
          })}
          description={getLocalizedText(locale(), {
            en: `This will undo all current unsynced changes and overwrite them with the latest data from ${providerMeta().label}. This action cannot be undone.`,
            ja: `現在の未同期変更をすべて取り消し、${providerMeta().label} 上の最新データで上書きします。この操作は取り消せません。`,
          })}
          confirmLabel="Discard and load latest"
          isSubmitting={isSyncing()}
          onConfirm={handleConfirmDiscardPendingChanges}
          onCancel={() => setIsConfirmingDiscard(false)}
        />
      </Show>

      <Show when={pendingRemoteConnectMissing()}>
        {(missing) => (
          <ConfirmDialog
            title={getLocalizedText(locale(), {
              en: 'Remote workspace not found',
              ja: '指定されたリモート Workspace が見つかりません',
            })}
            description={getLocalizedText(locale(), {
              en: `Workspace data was not found for ID "${missing().draft.targetId}". Do you want to create a new workspace with a newly generated ID instead?`,
              ja: `指定された ID「${missing().draft.targetId}」のリモートデータが見つかりませんでした。入力した ID を破棄し、新しく採番した ID で Workspace を作成しますか？`,
            })}
            confirmLabel="Create new workspace"
            cancelLabel="Cancel"
            onConfirm={() => void createNewOnMissingRemoteConnect()}
            onCancel={cancelMissingRemoteConnect}
          />
        )}
      </Show>

      <Show when={pendingRemoteMigration()}>
        {(migration) => (
          <Suspense fallback={<ModalLoadingFallback />}>
            <RemoteMigrationModal
              locale={locale()}
              migration={migration()}
              isMigrating={isMigratingRemote()}
              onConfirmOverwriteChange={(confirmingOverwrite) =>
                setPendingRemoteMigration({
                  ...migration(),
                  confirmingOverwrite,
                })
              }
              onUploadLocal={() => void handleMigrationUploadLocal()}
              onUseRemote={() => void handleMigrationUseRemote()}
            />
          </Suspense>
        )}
      </Show>

      <FullscreenLoadingOverlay
        isOpen={isStartupLoading()}
        ariaLabel={
          pendingPermalink() !== null ? 'Loading shared card' : 'Loading'
        }
      />

      <Show
        when={
          isStartupTimedOut() &&
          !isPublicAuthOpen() &&
          !isWorkspaceModalOpen() &&
          !pendingRemoteMigration() &&
          !pendingRemoteConnectMissing()
        }
      >
        <StartupTimeoutModal
          locale={locale()}
          isRemoteMode={byosConfig().mode === 'remote'}
          onOpenSettings={handleOpenStorageOrAuthSettings}
          onContinueLocal={() => {
            switchToLocalMode()
            retryStartupTimeout()
          }}
          onRetry={() => {
            retryStartupTimeout()
            void reloadWorkspaces()
            void reload()
          }}
        />
      </Show>
    </div>
  )
}

export default App
