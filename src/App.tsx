import {
  Show,
  Loading,
  createEffect,
  createMemo,
  createSignal,
  lazy,
  onSettled,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { BookOpen, CornerDownLeft, SquarePen } from '@lucide/solid'
import type { BulkActionBarHandle } from './components/layout/BulkActionBar'
import {
  FullscreenLoadingOverlay,
  ModalLoadingFallback,
} from './components/layout/LoadingStates'
import { shouldShowNotesLoading } from './components/layout/loadingStateUtils'
import { PendingSyncToast } from './components/layout/PendingSyncToast'
import { Sidebar, type SidebarHandle } from './components/layout/Sidebar'
import type { SidebarTagListHandle } from './components/layout/SidebarTagList'
import type { SidebarWorkspaceSectionHandle } from './components/layout/SidebarWorkspaceSection'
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
import { AppModals } from './components/modal/AppModals'
import { ConfirmDialog } from './components/modal/ConfirmDialog'
import { StartupTimeoutModal } from './components/modal/StartupTimeoutModal'
import { TauriSettingsBridge } from './components/modal/TauriSettingsBridge'
import { useTauriFontSettings } from './hooks/useTauriFontSettings'
import { useTauriMenuActions } from './hooks/useTauriMenuActions'
import { useTauriZoom } from './hooks/useTauriZoom'
import { FloatingPresence } from './components/ui/FloatingPresence'
import { KeyHintBadge } from './components/ui/KeyHintBadge'
import {
  SingleCardActionFabs,
  SUB_FAB_CLASS,
} from './components/ui/SingleCardActionFabs'
import {
  collectLinkedNoteIds,
  DEFAULT_ACCENT_COLOR,
  isValidAccentColor,
  resolveAppMode,
  resolveLocalizedErrorMessage,
  resolveWorkspaceDisplayPreferences,
} from './domain'
import { buildDemoNoticeNotification } from './domain/demoNotice'
import { getLocalizedText } from './domain/i18n'
import {
  openStorageOrAuthSettings,
  useAppLifecycle,
  useGridFocusAndShortcuts,
  useModalState,
  useNotePermalink,
  useSelectionAndTagManage,
  useUiFeedbackState,
  useWorkspaceOverlayFlows,
} from './hooks'
import { isShareLinkEnabled, resolvePublicWorkspaceEnvConfig } from './byos'
import {
  buildReorderedHeadIds,
  type NoteMoveTarget,
} from './hooks/noteStateUtils'
import { buildRepairWarningNotificationKey } from './hooks/notificationUtils'
import { createAppStores } from './storage/storeFactory'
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
  shouldMarkWorkspaceRemoteMetaPending,
} from './stores'
import type { Note } from './types'

const EMPTY_NOTES: Note[] = []

const loadEditorBundle = () => import('./components/modal/editorBundle')

const BulkActionBar = lazy(() =>
  loadEditorBundle().then((m) => ({
    default: m.BulkActionBar,
  })),
)
const TagManageBar = lazy(() =>
  loadEditorBundle().then((m) => ({
    default: m.TagManageBar,
  })),
)
const RemoteMigrationModal = lazy(() =>
  import('./components/modal/workspaceBundle').then((m) => ({
    default: m.RemoteMigrationModal,
  })),
)
const DemoBadge =
  import.meta.env.VITE_IS_DEMO === 'true'
    ? lazy(() =>
        import('./components/layout/DemoBadge').then((m) => ({
          default: m.DemoBadge,
        })),
      )
    : undefined
const FontSettingsModal =
  import.meta.env.VITE_TAURI === 'true'
    ? lazy(() =>
        import('./components/modal/FontSettingsModal').then((m) => ({
          default: m.FontSettingsModal,
        })),
      )
    : undefined

function App() {
  const { snapshotStore, imageStore } = createAppStores()
  const {
    isPublicAuthOpen,
    setIsPublicAuthOpen,
    isAboutModalOpen,
    setIsAboutModalOpen,
    isDisclaimerModalOpen,
    setIsDisclaimerModalOpen,
    isFontSettingsOpen,
    setIsFontSettingsOpen,
    modalState,
    setModalState,
    deckModalState,
    setDeckModalState,
    lightboxImageId,
    setLightboxImageId,
    isWorkspaceModalOpen,
    setIsWorkspaceModalOpen,
    workspaceModalInitialEditId,
    setWorkspaceModalInitialEditId,
    pendingWorkspaceMenuAction,
    setPendingWorkspaceMenuAction,
    isConfirmingDiscard,
    setIsConfirmingDiscard,
    isSidebarCollapsed,
    setIsSidebarCollapsed,
    isMobileSidebarOpen,
    setIsMobileSidebarOpen,
    isShortcutHelpOpen,
    setIsShortcutHelpOpen,
    handleCloseModalState,
    handleSelectFocusNote,
    handleSelectEditNote,
    handleStartCreateLinkedNote,
    handleOpenLightbox,
  } = useModalState()
  const publicEnvResolution = resolvePublicWorkspaceEnvConfig()
  const workspacesEnabled = publicEnvResolution.workspacesEnabled
  const shareLinkEnabled = isShareLinkEnabled()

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

  if (import.meta.env.VITE_IS_DEMO === 'true') {
    onSettled(() => {
      pushPersistentNotification(buildDemoNoticeNotification())
    })
  }

  const {
    locale,
    setLocale,
    syncFromStorage: syncLocaleFromStorage,
  } = createLocaleStore()

  let tauriFontSettings: ReturnType<typeof useTauriFontSettings> | undefined
  let isFontSettingsOverlayOpen: () => boolean = isFontSettingsOpen
  if (import.meta.env.VITE_TAURI === 'true') {
    tauriFontSettings = useTauriFontSettings({
      locale,
      isFontSettingsOpen,
      setIsFontSettingsOpen,
      pushPersistentNotification,
      clearNotificationByKey,
    })
    const activeTauriFontSettings = tauriFontSettings
    isFontSettingsOverlayOpen = () =>
      isFontSettingsOpen() ||
      activeTauriFontSettings.isFontLoadErrorDialogOpen()
  }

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
    workspaceStorageError,
    setWorkspaceStorageError,
    selectWorkspace,
    createWorkspace,
    updateWorkspace,
    updateWorkspaceByosConfig,
    updateWorkspaceAccent,
    applyRemoteWorkspaceMeta,
    deleteWorkspace,
    reloadWorkspaces,
  } = createWorkspacesStore({
    snapshotStore,
    imageStore,
    publicWorkspaceConfig: publicEnvResolution.config,
    publicWorkspaceId: publicEnvResolution.workspaceId,
    workspacesEnabled,
    restrictToPublicWorkspace,
  })

  const setWorkspaceAutoSyncRef: {
    current?: (workspaceId: string, enabled: boolean) => void
  } = {}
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
    getValidToken,
    executeMigrationUploadLocal,
    executeMigrationUseRemote,
    connectRemoteWorkspaceById,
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
    onSaveWorkspaceAutoSync: (workspaceId, enabled) => {
      setWorkspaceAutoSyncRef.current?.(workspaceId, enabled)
    },
    onSelectWorkspace: selectWorkspace,
    publicEnvResolution,
    snapshotStore,
    imageStore,
    locale,
    onRequireSettings: () => {
      openStorageOrAuthSettings({
        isReadOnly: isReadOnly(),
        canManageWorkspaces: appMode().canManageWorkspaces,
        activeWorkspaceId: activeWorkspaceId(),
        setIsPublicAuthOpen,
        setWorkspaceModalInitialEditId,
        setIsWorkspaceModalOpen,
      })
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

  const {
    sortPrefs,
    updateSortPrefs,
    bundleChains,
    toggleBundleChains,
    layoutMode,
    changeLayoutMode,
    toggleLayoutMode,
    autoSync,
    getWorkspaceAutoSync,
    setWorkspaceAutoSync,
    reloadFromStorage: reloadViewPrefsFromStorage,
  } = createViewPreferencesStore(activeWorkspaceId)
  setWorkspaceAutoSyncRef.current = setWorkspaceAutoSync

  const accentColor = createMemo(() => {
    const raw = activeWorkspace().accent
    return isValidAccentColor(raw) ? raw : DEFAULT_ACCENT_COLOR
  })
  const setAccentColor = (
    next: Parameters<typeof updateWorkspaceAccent>[1],
  ) => {
    void (async () => {
      const prevId = activeWorkspaceId()
      const prev = workspaces().find((w) => w.id === prevId)
      const updated = await updateWorkspaceAccent(prevId, next)
      if (
        prev &&
        updated &&
        updated.id === activeWorkspaceId() &&
        isAuthenticated() &&
        shouldMarkWorkspaceRemoteMetaPending(prev, updated)
      ) {
        markPendingChanges()
      }
    })()
  }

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
  createEffect(
    () => appMode().restrictToPublicWorkspace,
    (restrict) => {
      setRestrictToPublicWorkspace(restrict)
    },
  )
  const isReadOnly = () => appMode().isReadOnly

  const {
    preference,
    resolvedTheme,
    setPreference,
    syncFromStorage: syncThemeFromStorage,
  } = createThemeStore({
    accentColor,
  })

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
    decks,
    chains,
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
    pinnedOnly,
    excludePinned,
    pinnedCount,
    chainedOnly,
    excludeChained,
    imageCount,
    chainedCount,
    mediaFilter,
    excludedMediaFilter,
    selectedColors,
    excludedColors,
    searchQuery,
    isFilteredSubset,
    hasActiveFilters,
    matchingDeckIds,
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
    selectPinned,
    clearPinned,
    selectExcludePinned,
    clearExcludePinned,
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
    getCurrentFilterConditions,
    deleteDeck,
    moveDeckOrder,
    syncFromRemote,
    checkRemoteUpdate,
    discardPendingChanges,
    pushPendingChanges,
    markPendingChanges,
    commitCreateNote,
    commitCreateLinkedNote,
    commitUpdateNote,
    commitDeleteNote,
    acceptRemoteConflict,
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
      sortBy: () =>
        isReadOnly() ? displayPrefs().readOnlySortBy : sortPrefs().sortBy,
      bundleChains,
    },
    onWarning: (msg) =>
      pushPersistentNotification({
        key: buildRepairWarningNotificationKey(msg),
        message: msg,
        variant: 'warning',
        dismissible: true,
      }),
    onAuthExpired: invalidateAuthSession,
  })

  const { pendingPermalink, handleShareNote } = useNotePermalink({
    shareLinkEnabled,
    workspacesEnabled,
    canUseShareLink: () => appMode().canUseShareLink,
    allowWorkspacePermalinkParam: () => appMode().allowWorkspacePermalinkParam,
    hasPendingChanges,
    isLoadingWorkspaces,
    workspaceError,
    workspaces,
    activeWorkspaceId,
    selectWorkspace,
    isLoading,
    isCurrentRepositoryLoaded,
    notes,
    onFocusNote: (noteId) => setModalState({ mode: 'focus', noteId }),
    showToast,
  })
  const { isStartupLoading, isStartupTimedOut, retryStartupTimeout } =
    useAppLifecycle({
      publicEnvWarning: publicEnvResolution.warning,
      locale,
      pushPersistentNotification,
      isResolvingPermalink: () => pendingPermalink() !== null,
      shouldWaitForPublicMetaBeforeReveal: () =>
        appMode().shouldWaitForPublicMetaBeforeReveal,
      hasResolvedRemoteMeta,
      isCurrentRepositoryLoaded,
      isLoading,
      isSyncing,
      isLoadingWorkspaces,
      notesCount: () => notes().length,
      imageStore,
      snapshotStore,
      workspaces,
      activeWorkspace,
      activeWorkspaceId,
      byosConfig,
    })

  let topActionBarHandle: TopActionBarHandle | undefined
  let workspaceMenuHandle: SidebarWorkspaceSectionHandle | undefined
  let sidebarHandle: SidebarHandle | undefined
  let masonryGridHandle: MasonryGridHandle | undefined
  let bulkActionBarHandle: BulkActionBarHandle | undefined
  let sidebarTagListHandle: SidebarTagListHandle | undefined
  let mainScrollContainerEl: HTMLDivElement | undefined

  const {
    selectedNoteIds,
    clearSelectedNoteIds,
    isManagingTags,
    selectedManageTagNames,
    visibleNoteIds,
    selectedNoteIdSet,
    singleSelectedNote,
    bulkSnapshot,
    handleToggleNoteSelection,
    handleClearSelection,
    handleSelectAllNotes,
    handleExitTagManage,
    handleToggleManageTags,
    handleToggleManageTagName,
    handleToggleSelectAllManageTags,
    handleCopyNoteContent,
    handleBulkDeleteSelected,
    handleBulkDeleteTags,
    handleRenameTag,
  } = useSelectionAndTagManage({
    notes,
    chains,
    tagFacets,
    isReadOnly,
    activeWorkspaceId,
    bulkDeleteNotes,
    deleteTags,
    renameTag,
    showToast,
    onClearSelectionFocus: () => hideGridCursor(),
  })

  const {
    pendingImport,
    isImporting,
    isExporting,
    handleExportWorkspaceJsonGz,
    handleExportAllWorkspacesJsonGz,
    handleSelectImportFile,
    handleConfirmImport,
    cancelPendingImport,
    reportImportError,
  } = createDataTransferStore({
    workspaces,
    activeWorkspace,
    activeWorkspaceId,
    notes,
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
      clearSelectedNoteIds()
    },
    pushPersistentNotification,
    clearNotificationByKey,
  })

  let prevWorkspaceId = activeWorkspaceId()
  createEffect(activeWorkspaceId, (nextId) => {
    if (nextId === prevWorkspaceId) return
    prevWorkspaceId = nextId
    clearFilters()
    setSearchQuery('')
    setModalState(null)
  })

  const masonryListKey = createMemo(() =>
    JSON.stringify([
      activeWorkspaceId(),
      sortPrefs().sortBy,
      searchQuery(),
      selectedDecks(),
      excludedDecks(),
      untaggedOnly(),
      excludeUntagged(),
      pinnedOnly(),
      excludePinned(),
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

  const {
    isAnyModalOpen,
    activeNote,
    activeFocusNote,
    isModalOpen,
    isFocusModalOpen,
    isOverlayOpen,
    handleMigrationUploadLocal,
    handleMigrationUseRemote,
    handleConfirmDiscardPendingChanges,
    handleOpenStorageOrAuthSettings,
    handleDiscardAndContinueWorkspaceMenu,
    handleSyncAndContinueWorkspaceMenu,
  } = useWorkspaceOverlayFlows({
    modalState,
    isPublicAuthOpen,
    setIsPublicAuthOpen,
    isAboutModalOpen,
    isDisclaimerModalOpen,
    isFontSettingsOpen: isFontSettingsOverlayOpen,
    deckModalState,
    lightboxImageId,
    isWorkspaceModalOpen,
    setIsWorkspaceModalOpen,
    setWorkspaceModalInitialEditId,
    pendingWorkspaceMenuAction,
    setPendingWorkspaceMenuAction,
    setIsConfirmingDiscard,
    isMobileSidebarOpen,
    isShortcutHelpOpen,
    notes,
    isReadOnly,
    canManageWorkspaces: () => appMode().canManageWorkspaces,
    activeWorkspaceId,
    pendingImport,
    pendingRemoteMigration,
    executeMigrationUploadLocal,
    executeMigrationUseRemote,
    selectWorkspace,
    reloadWorkspaces,
    reload,
    discardPendingChanges,
    pushPendingChanges,
    getMainScrollContainerEl: () => mainScrollContainerEl,
  })

  const errorNotificationSources = createMemo(() => [
    {
      key: 'auth',
      message: authError(),
      onDismiss: () => setAuthError(null),
    },
    { key: 'workspace', message: workspaceError() },
    {
      key: 'workspace-storage',
      message: workspaceStorageError(),
      onDismiss: () => setWorkspaceStorageError(null),
    },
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
      discardPendingChanges,
      acceptRemoteConflict,
      pushPersistentNotification,
      clearNotificationByKey,
      isNotificationDismissed,
      resetDismissedNotification,
    })

  const linkedNoteIds = createMemo(() =>
    bundleChains() ? undefined : collectLinkedNoteIds(notes()),
  )

  const {
    activeUndo,
    showUndoToast,
    showPendingSyncToast,
    mobileFabPositionClass,
    currentUndoLabel,
  } = useUiFeedbackState({
    isReadOnly,
    deleteUndo,
    undoDelete,
    dismissDeleteUndo,
    filterUndo,
    undoClearFilters,
    dismissFilterUndo,
    byosConfig,
    autoSync,
    isAutoSyncPausedByAuthError,
    isAuthenticated,
    hasPendingChanges,
    selectedNoteIds,
    isManagingTags,
    tagFacets,
  })

  const [pendingDeleteCursorNote, setPendingDeleteCursorNote] =
    createSignal<Note | null>(null)
  const [isDeletingCursorNote, setIsDeletingCursorNote] = createSignal(false)

  const handleToggleCursorPin = (note: Note) => {
    void bulkUpdatePinned([note.id], !note.is_pinned)
  }

  const canReorder = createMemo(
    () =>
      !isReadOnly() && sortPrefs().sortBy === 'custom' && !isFilteredSubset(),
  )

  const handleReorderSelected = async (target: NoteMoveTarget) => {
    if (!canReorder()) {
      return
    }
    const orderedHeadIds = chains().map((chain) => chain[0].id)
    const nextOrder = buildReorderedHeadIds(
      orderedHeadIds,
      selectedNoteIdSet(),
      target,
    )
    if (!nextOrder) return
    await updateNoteOrders(nextOrder)
  }

  const handleConfirmDeleteCursorNote = async () => {
    const target = pendingDeleteCursorNote()
    if (!target || isDeletingCursorNote()) return
    setIsDeletingCursorNote(true)
    try {
      await bulkDeleteNotes([target.id])
      setPendingDeleteCursorNote(null)
    } finally {
      setIsDeletingCursorNote(false)
    }
  }

  const {
    logicalFocus,
    hideGridCursor,
    isGridCursorVisible,
    activeSidebarCursorId,
    clearOpenedSidebarByTab,
    activeCursorNote,
    cursorEditFabNote,
    handleNoteClick,
    handleNoteLongPress,
  } = useGridFocusAndShortcuts({
    notes,
    visibleNoteIds,
    activeWorkspaceId,
    isReadOnly,
    isOverlayOpen,
    isAnyModalOpen,
    isShortcutHelpOpen,
    isSidebarCollapsed,
    isMobileSidebarOpen,
    workspacesEnabled: () => appMode().canSwitchWorkspaces,
    isManagingTags,
    selectedNoteIds,
    singleSelectedNote,
    activeUndo,
    isByos,
    hasPendingChanges,
    isSyncing,
    appMode,
    resolvedTheme,
    searchQuery,
    selectedDecks,
    excludedDecks,
    untaggedOnly,
    excludeUntagged,
    pinnedOnly,
    excludePinned,
    chainedOnly,
    excludeChained,
    mediaFilter,
    excludedMediaFilter,
    selectedColors,
    excludedColors,
    selectedTags,
    excludedTags,
    setModalState,
    setIsConfirmingDiscard,
    setIsSidebarCollapsed,
    setIsMobileSidebarOpen,
    setIsShortcutHelpOpen,
    setThemePreference: setPreference,
    onSelectAllNotes: handleSelectAllNotes,
    onToggleNoteSelection: handleToggleNoteSelection,
    onClearSelection: handleClearSelection,
    onExitTagManage: handleExitTagManage,
    onShareNote: handleShareNote,
    onCreateLinkedNote: (note) =>
      setModalState({ mode: 'create', parentNote: note }),
    onCopyNote: (note) => {
      void handleCopyNoteContent(note)
    },
    onToggleCursorPin: handleToggleCursorPin,
    onRequestDeleteCursorNote: (note) => setPendingDeleteCursorNote(note),
    onToggleBundleChains: toggleBundleChains,
    onToggleLayoutMode: toggleLayoutMode,
    onSyncNow: handleSyncNow,
    onClearFilters: clearFilters,
    getMasonryGridHandle: () => masonryGridHandle,
    getTopActionBarHandle: () => topActionBarHandle,
    getBulkActionBarHandle: () => bulkActionBarHandle,
    getWorkspaceMenuHandle: () => workspaceMenuHandle,
    getSidebarHandle: () => sidebarHandle,
  })

  const handleOpenWorkspaceModal = () => {
    if (!appMode().canManageWorkspaces) return
    const open = () => {
      setWorkspaceModalInitialEditId(null)
      setIsWorkspaceModalOpen(true)
    }
    if (hasPendingChanges()) {
      setPendingWorkspaceMenuAction(() => open)
      return
    }
    open()
  }

  let settingsConflictElement: JSX.Element = null
  let fontSettingsModalElement: JSX.Element = null

  if (import.meta.env.VITE_TAURI === 'true') {
    // Solid コンパイラが JSX 三項演算子を createMemo に包むと Web ビルドで除去されないため、
    // 定数 if ブロック内で要素を組み立てる
    settingsConflictElement = (
      <TauriSettingsBridge
        locale={locale()}
        activeWorkspaceId={activeWorkspaceId()}
        pushPersistentNotification={pushPersistentNotification}
        clearNotificationByKey={clearNotificationByKey}
        syncThemeFromStorage={syncThemeFromStorage}
        syncLocaleFromStorage={syncLocaleFromStorage}
        reloadWorkspaces={reloadWorkspaces}
        reloadViewPrefsFromStorage={reloadViewPrefsFromStorage}
      />
    )
    if (FontSettingsModal && tauriFontSettings) {
      const TauriFontSettingsModal = FontSettingsModal
      const activeTauriFontSettings = tauriFontSettings
      fontSettingsModalElement = (
        <>
          <Show
            when={
              isFontSettingsOpen() &&
              activeTauriFontSettings.fontFamilies() !== null
            }
          >
            <Loading fallback={<ModalLoadingFallback />}>
              <TauriFontSettingsModal
                families={activeTauriFontSettings.fontFamilies() ?? []}
                onClose={activeTauriFontSettings.closeFontSettings}
              />
            </Loading>
          </Show>
          <Show when={activeTauriFontSettings.isFontLoadErrorDialogOpen()}>
            <ConfirmDialog
              title="Failed to load system fonts"
              description={getLocalizedText(locale(), {
                en: 'Unable to load the list of system fonts. You can keep your current settings or reset all font slots to System default.',
                ja: 'システムフォント一覧を取得できませんでした。現在の設定を維持するか、すべてのフォント設定を System default にリセットできます。',
              })}
              cancelLabel="Cancel"
              confirmLabel="Reset to System default"
              onCancel={activeTauriFontSettings.cancelFontLoadErrorDialog}
              onConfirm={activeTauriFontSettings.resetFontsToSystemDefault}
            />
          </Show>
        </>
      )
    }
    useTauriMenuActions({
      locale,
      isStartupLoading,
      isStartupTimedOut,
      isOverlayOpen,
      canManageWorkspaces: () => appMode().canManageWorkspaces,
      isReadOnly,
      notesCount: () => notes().length,
      isExporting,
      isImporting,
      onOpenAbout: () => setIsAboutModalOpen(true),
      onOpenWorkspaceModal: handleOpenWorkspaceModal,
      onOpenFontSettings: () => {
        void tauriFontSettings?.openFontSettings()
      },
      onImportFile: handleSelectImportFile,
      onReportImportError: reportImportError,
      onExportWorkspace: handleExportWorkspaceJsonGz,
      onExportAllWorkspaces: handleExportAllWorkspacesJsonGz,
      pushPersistentNotification,
      clearNotificationByKey,
    })
    useTauriZoom()
  }

  const handleCopyFocusNote = (target: Note) => {
    void handleCopyNoteContent(target)
  }

  const handleUpdateWorkspace: typeof updateWorkspace = async (
    oldId,
    input,
  ) => {
    const prev = workspaces().find((w) => w.id === oldId)
    const updated = await updateWorkspace(oldId, input)
    if (
      prev &&
      updated.id === activeWorkspaceId() &&
      isAuthenticated() &&
      shouldMarkWorkspaceRemoteMetaPending(prev, updated)
    ) {
      markPendingChanges()
    }
    return updated
  }
  return (
    <div class="flex h-dvh w-screen overflow-hidden bg-th-bg text-th-text">
      {/* 左サイドバー（PC: 常設ペイン / モバイル: ドロワー） */}
      <Sidebar
        locale={locale()}
        decks={decks()}
        includedDeckIds={includedDeckIds()}
        excludedDeckIds={excludedDeckIds()}
        hasActiveFilters={hasActiveFilters()}
        matchingDeckIds={matchingDeckIds()}
        untaggedCount={untaggedCount()}
        untaggedOnly={untaggedOnly()}
        excludeUntagged={excludeUntagged()}
        pinnedCount={pinnedCount()}
        pinnedOnly={pinnedOnly()}
        excludePinned={excludePinned()}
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
        activeCursorId={activeSidebarCursorId()}
        onUserInteract={clearOpenedSidebarByTab}
        onHandleReady={(handle) => {
          sidebarHandle = handle
        }}
        onToggleManageTags={handleToggleManageTags}
        onToggleManageTagName={handleToggleManageTagName}
        workspaces={visibleWorkspaces()}
        activeWorkspaceId={activeWorkspaceId()}
        workspacesEnabled={appMode().canSwitchWorkspaces}
        canManageWorkspaces={appMode().canManageWorkspaces}
        pendingWorkspaceIds={pendingWorkspaceIds()}
        hasPendingChanges={hasPendingChanges()}
        onSelectWorkspace={selectWorkspace}
        onOpenWorkspaceModal={handleOpenWorkspaceModal}
        onRequireSyncDecision={(onResolved) =>
          setPendingWorkspaceMenuAction(() => onResolved)
        }
        onCloseMobile={() => {
          clearOpenedSidebarByTab()
          setIsMobileSidebarOpen(false)
        }}
        onToggleCollapse={() => {
          clearOpenedSidebarByTab()
          setIsSidebarCollapsed((prev) => !prev)
        }}
        onSelectUntagged={selectUntagged}
        onExcludeUntagged={selectExcludeUntagged}
        onSelectPinned={selectPinned}
        onExcludePinned={selectExcludePinned}
        onSelectImage={selectImage}
        onExcludeImage={excludeImage}
        onSelectChained={selectChained}
        onExcludeChained={selectExcludeChained}
        onToggleColorFilter={toggleColorFilter}
        onExcludeColorFilter={excludeColorFilter}
        onToggleDeck={toggleDeck}
        onSelectDeck={selectDeck}
        onExcludeDeck={excludeDeck}
        onCreateDeck={() => setDeckModalState({ mode: 'create' })}
        onEditDeck={(deck) =>
          setDeckModalState({ mode: 'edit', deckId: deck.id })
        }
        onMoveDeckOrder={moveDeckOrder}
        onDeleteDeck={deleteDeck}
        onSelectTag={selectTag}
        onExcludeTag={excludeTag}
        onRenameTag={handleRenameTag}
        onDeleteTags={deleteTags}
        onTagListHandleReady={(handle) => {
          sidebarTagListHandle = handle
        }}
        onWorkspaceMenuHandleReady={(handle) => {
          workspaceMenuHandle = handle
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
            isAuthenticated={isAuthenticated()}
            isSyncing={isSyncing()}
            hasPendingChanges={hasPendingChanges()}
            onSyncNow={() => void handleSyncNow()}
            onOpenAbout={() => setIsAboutModalOpen(true)}
            demoBadge={
              DemoBadge ? (
                <Loading>
                  <DemoBadge
                    onClick={() => {
                      pushPersistentNotification(buildDemoNoticeNotification())
                      topActionBarHandle?.openNotifications()
                    }}
                  />
                </Loading>
              ) : undefined
            }
            onOpenStorageSettings={
              isReadOnly() ? handleOpenStorageOrAuthSettings : undefined
            }
            totalNotesCount={notes().length}
            cardsCount={
              shouldShowNotesLoading(
                isLoading(),
                isSyncing(),
                isLoadingWorkspaces(),
                notes().length,
              )
                ? undefined
                : chains().length
            }
            sortBy={
              isReadOnly() ? displayPrefs().readOnlySortBy : sortPrefs().sortBy
            }
            isReadOnly={isReadOnly()}
            onSortByChange={(sortBy) => updateSortPrefs({ sortBy })}
            onSaveCurrentAsDeck={
              isReadOnly()
                ? undefined
                : () =>
                    setDeckModalState({
                      mode: 'create',
                      initialConditions: getCurrentFilterConditions(),
                    })
            }
            onExportWorkspaceJsonGz={
              isReadOnly()
                ? undefined
                : async () => {
                    try {
                      await handleExportWorkspaceJsonGz()
                      clearNotificationByKey('export-error')
                    } catch (err) {
                      pushPersistentNotification({
                        key: 'export-error',
                        message: resolveLocalizedErrorMessage(err, locale(), {
                          en: 'Failed to export workspace',
                          ja: 'Workspace のエクスポートに失敗しました',
                        }),
                        variant: 'error',
                        dismissible: true,
                        repeatToastOnUnchanged: true,
                      })
                    }
                  }
            }
            isExporting={isExporting()}
            onSelectImportFile={
              isReadOnly() ? undefined : handleSelectImportFile
            }
            isImporting={isImporting()}
            notifications={notifications()}
            onDismissNotification={handleDismissNotification}
            onClearAllNotifications={handleClearAllNotifications}
            onOpenMobileSidebar={() => {
              clearOpenedSidebarByTab()
              setIsMobileSidebarOpen(true)
            }}
            filterProps={{
              selectedDecks: selectedDecks(),
              excludedDecks: excludedDecks(),
              selectedTags: selectedTags(),
              excludedTags: excludedTags(),
              untaggedOnly: untaggedOnly(),
              excludeUntagged: excludeUntagged(),
              pinnedOnly: pinnedOnly(),
              excludePinned: excludePinned(),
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
              onClearPinned: clearPinned,
              onClearExcludePinned: clearExcludePinned,
              onClearChained: clearChained,
              onClearExcludeChained: clearExcludeChained,
              onClearMediaFilter: clearMediaFilter,
              onClearExcludedMediaFilter: clearExcludedMediaFilter,
              onRemoveColorFilter: removeColorFilter,
              onRemoveExcludedColorFilter: removeExcludedColorFilter,
              onClearAll: () =>
                clearFilters({ includeSearch: true, recordUndo: true }),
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
          onClick={(e) => {
            if (selectedNoteIds().length === 0) return
            const target = e.target as HTMLElement | null
            if (!target) return
            if (
              target.closest(
                'article, button, a, input, textarea, select, [role="button"], [role="menuitem"], [role="dialog"]',
              )
            ) {
              return
            }
            handleClearSelection()
          }}
          tabindex={-1}
          data-notes-scroll-container=""
          data-testid="notes-scroll-container"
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
              chains={chains()}
              layoutMode={layoutMode()}
              sortBy={
                isReadOnly()
                  ? displayPrefs().readOnlySortBy
                  : sortPrefs().sortBy
              }
              isReadOnly={isReadOnly()}
              selectedNoteIds={selectedNoteIdSet()}
              focusedNoteId={
                isGridCursorVisible() ? logicalFocus().itemId : null
              }
              linkedNoteIds={linkedNoteIds()}
              canReorder={canReorder()}
              onReorderBefore={(targetHeadId) => {
                void handleReorderSelected({
                  type: 'before',
                  targetId: targetHeadId,
                })
              }}
              listResetKey={masonryListKey()}
              showNoteDate={displayPrefs().showNoteDate}
              noteDateFormat={displayPrefs().noteDateFormat}
              onNoteClick={handleNoteClick}
              onNoteLongPress={handleNoteLongPress}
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
              <Loading>
                <BulkActionBar
                  locale={locale()}
                  onHandleReady={(handle) => {
                    bulkActionBarHandle = handle
                  }}
                  selectedCount={snapshot.selectedCount}
                  allSelectedPinned={snapshot.allSelectedPinned}
                  allTags={tags()}
                  selectedNotesTags={snapshot.selectedNotesTags}
                  canMove={canReorder()}
                  hasBottomToast={showUndoToast()}
                  isExiting={isExiting}
                  onClearSelection={handleClearSelection}
                  onAddTag={(tagName) => bulkAddTag(selectedNoteIds(), tagName)}
                  onRemoveTag={(tagName) =>
                    bulkRemoveTag(selectedNoteIds(), tagName)
                  }
                  onMoveSelected={(target) =>
                    handleReorderSelected({ type: target })
                  }
                  onUpdateColor={(color) =>
                    bulkUpdateColor(selectedNoteIds(), color)
                  }
                  onUpdatePinned={(isPinned) =>
                    bulkUpdatePinned(selectedNoteIds(), isPinned)
                  }
                  onDeleteSelected={handleBulkDeleteSelected}
                />
              </Loading>
            )
          }}
        </FloatingPresence>

        <FloatingPresence
          isOpen={!isReadOnly() && isManagingTags() && tagFacets().length > 0}
        >
          {({ isExiting }) => (
            <Loading>
              <TagManageBar
                locale={locale()}
                selectedCount={selectedManageTagNames().length}
                totalCount={tagFacets().length}
                selectedTagNames={selectedManageTagNames()}
                isExiting={isExiting}
                onToggleSelectAll={handleToggleSelectAllManageTags}
                onRename={(tagName) =>
                  sidebarTagListHandle?.startRename(tagName)
                }
                onBulkDelete={handleBulkDeleteTags}
              />
            </Loading>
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
              class={[
                'absolute right-6 z-30 h-12 w-12 items-center justify-center rounded-full bg-th-accent text-th-on-accent shadow-lg transition-[background-color,box-shadow,transform] duration-200 hover:scale-105 hover:bg-th-accent-hover hover:shadow-xl active:scale-95',
                mobileFabPositionClass(),
                isExiting
                  ? 'animate-floating-exit pointer-events-none'
                  : 'animate-floating-enter',
              ]}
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
                  class={[
                    'absolute right-6 z-30 flex-col items-end gap-2',
                    mobileFabPositionClass(),
                    isExiting
                      ? 'animate-floating-exit pointer-events-none'
                      : 'animate-floating-enter',
                  ]}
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
                      link: !isReadOnly() ? 'c' : undefined,
                      copy: 'yy',
                      pin: !isReadOnly() ? 'p' : undefined,
                      delete: !isReadOnly() ? 'Del' : undefined,
                      edit: !isReadOnly() ? 'e' : undefined,
                    }}
                    onShareNote={
                      appMode().canUseShareLink
                        ? (note) => void handleShareNote(note)
                        : undefined
                    }
                    onCreateLinkedNote={
                      !isReadOnly()
                        ? (note) =>
                            setModalState({ mode: 'create', parentNote: note })
                        : undefined
                    }
                    onCopyNote={(note) => void handleCopyNoteContent(note)}
                    onTogglePin={
                      !isReadOnly()
                        ? () => handleToggleCursorPin(fabNote())
                        : undefined
                    }
                    onRequestDelete={
                      !isReadOnly()
                        ? () => setPendingDeleteCursorNote(fabNote())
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
        onShowToast={showToast}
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
        imageStore={imageStore}
        getImageBlob={getImageBlob}
        onCloseModalState={() =>
          handleCloseModalState((noteId) =>
            notes().some((n) => n.id === noteId),
          )
        }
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
        isImporting={isImporting()}
        onConfirmImport={(target) => void handleConfirmImport(target)}
        onCancelPendingImport={cancelPendingImport}
        workspacesEnabled={appMode().canManageWorkspaces}
        isWorkspaceModalOpen={
          appMode().canManageWorkspaces && isWorkspaceModalOpen()
        }
        initialEditWorkspaceId={workspaceModalInitialEditId()}
        workspaces={visibleWorkspaces()}
        activeWorkspaceId={activeWorkspaceId()}
        onSelectWorkspace={selectWorkspace}
        onCreateWorkspace={createWorkspace}
        onConnectRemoteById={connectRemoteWorkspaceById}
        onUpdateWorkspace={handleUpdateWorkspace}
        onDeleteWorkspace={deleteWorkspace}
        onAfterSaveByosConfig={handleAfterSaveWorkspaceByosConfig}
        onExportAllWorkspaces={handleExportAllWorkspacesJsonGz}
        isExporting={isExporting()}
        getWorkspaceAutoSync={getWorkspaceAutoSync}
        onSaveWorkspaceAutoSync={setWorkspaceAutoSync}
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

      {/* カーソル FAB からの単体削除確認ダイアログ */}
      <Show when={!isReadOnly() && pendingDeleteCursorNote() !== null}>
        <ConfirmDialog
          title={getLocalizedText(locale(), {
            en: 'Delete selected Card?',
            ja: '選択した Card を削除しますか？',
          })}
          description={getLocalizedText(locale(), {
            en: 'Any Chain links pointing to the deleted Cards will also be removed from remaining Cards. This action cannot be undone.',
            ja: '削除した Card への Chain リンクも残存 Card から自動的に解除されます。この操作は取り消せません。',
          })}
          isSubmitting={isDeletingCursorNote()}
          onConfirm={() => void handleConfirmDeleteCursorNote()}
          onCancel={() => setPendingDeleteCursorNote(null)}
        />
      </Show>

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

      {settingsConflictElement}
      {fontSettingsModalElement}

      <Show when={pendingRemoteMigration()}>
        {(migration) => (
          <Loading fallback={<ModalLoadingFallback />}>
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
          </Loading>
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
          !pendingRemoteMigration()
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
