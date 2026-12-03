import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { AlertTriangle, SquarePen } from 'lucide-react'
import { createRemoteStorageProvider, getByosSnapshotKey } from './byos'
import { BulkActionBar } from './components/layout/BulkActionBar'
import { FilterBreadcrumbBar } from './components/layout/FilterBreadcrumbBar'
import {
  ModalLoadingFallback,
  NotesLoadingSkeleton,
} from './components/layout/LoadingStates'
import { shouldShowNotesLoading } from './components/layout/loadingStateUtils'
import { PendingSyncToast } from './components/layout/PendingSyncToast'
import { Sidebar } from './components/layout/Sidebar'
import { StatusToast } from './components/layout/StatusToast'
import { TagManageBar } from './components/layout/TagManageBar'
import {
  TopActionBar,
  type TopActionBarHandle,
} from './components/layout/TopActionBar'
import { UndoToast } from './components/layout/UndoToast'
import { MasonryGrid } from './components/masonry/MasonryGrid'
import { ConfirmDialog } from './components/modal/ConfirmDialog'
import { RemoteMigrationModal } from './components/modal/RemoteMigrationModal'
import { FloatingPresence } from './components/ui/FloatingPresence'

const ImageLightboxModal = lazy(() =>
  import('./components/modal/ImageLightboxModal').then((m) => ({
    default: m.ImageLightboxModal,
  })),
)
const NoteDetailModal = lazy(() =>
  import('./components/modal/NoteDetailModal').then((m) => ({
    default: m.NoteDetailModal,
  })),
)
const NoteChainFocusModal = lazy(() =>
  import('./components/modal/NoteChainFocusModal').then((m) => ({
    default: m.NoteChainFocusModal,
  })),
)
const NoteSortOrderModal = lazy(() =>
  import('./components/modal/NoteSortOrderModal').then((m) => ({
    default: m.NoteSortOrderModal,
  })),
)
const StorageSettingsModal = lazy(() =>
  import('./components/modal/StorageSettingsModal').then((m) => ({
    default: m.StorageSettingsModal,
  })),
)
const AboutModal = lazy(() =>
  import('./components/modal/AboutModal').then((m) => ({
    default: m.AboutModal,
  })),
)
const DisclaimerModal = lazy(() =>
  import('./components/modal/DisclaimerModal').then((m) => ({
    default: m.DisclaimerModal,
  })),
)
const ImportConfirmModal = lazy(() =>
  import('./components/modal/ImportConfirmModal').then((m) => ({
    default: m.ImportConfirmModal,
  })),
)
const WorkspaceModal = lazy(() =>
  import('./components/modal/WorkspaceModal').then((m) => ({
    default: m.WorkspaceModal,
  })),
)
const DeckModal = lazy(() =>
  import('./components/modal/DeckModal').then((m) => ({
    default: m.DeckModal,
  })),
)
const ShortcutHelpModal = lazy(() =>
  import('./components/modal/ShortcutHelpModal').then((m) => ({
    default: m.ShortcutHelpModal,
  })),
)
import {
  buildWorkspaceJsonExport,
  collectLinkedNoteIds,
  createRepositoryZipBlob,
  parseImportedRepositoryZip,
  parseImportedWorkspaceJson,
  resolveReadOnlySortBy,
  sortChainsBy,
  toExportedNotes,
  type ImportedData,
} from './domain'
import {
  collectPendingWorkspaceIds,
  hasOpenDismissableLayer,
  useByosAuth,
  useGlobalShortcuts,
  useNotes,
  useNotifications,
  useTheme,
  useWorkspaces,
} from './hooks'
import { defaultModalStack } from './hooks/modalStack'
import {
  ByosNoteRepository,
  LocalNoteRepository,
  getLocalWorkspaceStorageKeys,
} from './repositories'
import { IndexedDbImageStore } from './storage/imageStore'
import { IndexedDbSnapshotStore } from './storage/snapshotStore'
import type { LayoutMode, Note, NoteSortBy, Tag } from './types'

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function getDateStamp(): string {
  return new Date().toISOString().slice(0, 10).replace(/-/g, '')
}

type ModalState =
  | { mode: 'create'; parentNote?: Note }
  | { mode: 'edit'; noteId: string }
  | { mode: 'focus'; noteId: string }
  | null

const POLLING_INTERVAL_MS = 30_000

interface SortPrefs {
  pinned: NoteSortBy
  normal: NoteSortBy
}

function isNoteSortBy(value: unknown): value is NoteSortBy {
  return (
    value === 'updated_at_desc' ||
    value === 'updated_at_asc' ||
    value === 'created_at_desc' ||
    value === 'created_at_asc' ||
    value === 'custom'
  )
}

function loadBundleChainsPref(): boolean {
  try {
    const raw = localStorage.getItem('fragmenta_bundle_chains_v1')
    if (raw === 'false') return false
    return true
  } catch {
    return true
  }
}

function loadSortPrefs(scopeKey: string): SortPrefs {
  try {
    const raw = localStorage.getItem(`fragmenta_sort_prefs_${scopeKey}_v1`)
    if (!raw) return { pinned: 'updated_at_desc', normal: 'updated_at_desc' }
    const parsed = JSON.parse(raw) as Partial<SortPrefs>
    return {
      pinned: isNoteSortBy(parsed.pinned) ? parsed.pinned : 'updated_at_desc',
      normal: isNoteSortBy(parsed.normal) ? parsed.normal : 'updated_at_desc',
    }
  } catch {
    return { pinned: 'updated_at_desc', normal: 'updated_at_desc' }
  }
}

export function App() {
  const snapshotStore = useMemo(() => new IndexedDbSnapshotStore(), [])
  const imageStore = useMemo(() => new IndexedDbImageStore(), [])
  const [isStorageSettingsOpen, setIsStorageSettingsOpen] = useState(false)
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false)
  const [isDisclaimerModalOpen, setIsDisclaimerModalOpen] = useState(false)
  const [pendingImport, setPendingImport] = useState<ImportedData | null>(null)
  const [isImporting, setIsImporting] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [modalState, setModalState] = useState<ModalState>(null)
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
  const dismissedNotificationMessagesRef = useRef<Record<string, string | null>>(
    {},
  )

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
    getValidToken,
    executeMigrationUploadLocal,
    executeMigrationUseRemote,
    handleSaveByosConfig,
    handleLogin,
    handleLogout,
    switchToLocalMode,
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

  const cacheContextRef = useRef({
    workspaces,
    activeWorkspace,
    byosConfig,
  })
  cacheContextRef.current = {
    workspaces,
    activeWorkspace,
    byosConfig,
  }

  const getProtectedImageIds = useCallback(async (): Promise<
    ReadonlySet<string>
  > => {
    const protectedIds = new Set<string>()
    try {
      const rawWs = localStorage.getItem('fragmenta_workspaces_v1')
      if (rawWs) {
        const parsed = JSON.parse(rawWs) as Array<{ id?: unknown }>
        if (Array.isArray(parsed)) {
          for (const ws of parsed) {
            if (typeof ws?.id !== 'string') continue
            const rawNotes = localStorage.getItem(
              getLocalWorkspaceStorageKeys(ws.id).notesKey,
            )
            if (!rawNotes) continue
            const localNotes = JSON.parse(rawNotes) as Array<{
              image_id?: unknown
            }>
            if (Array.isArray(localNotes)) {
              for (const n of localNotes) {
                if (typeof n?.image_id === 'string' && n.image_id) {
                  protectedIds.add(n.image_id)
                }
              }
            }
          }
        }
      }
    } catch {
      // localStorage 読み取り失敗時はスキップ
    }

    const {
      workspaces: currentWorkspaces,
      activeWorkspace: currentActiveWorkspace,
      byosConfig: currentByosConfig,
    } = cacheContextRef.current

    for (const ws of currentWorkspaces) {
      const key = getByosSnapshotKey(currentByosConfig, ws.syncFilePath)
      const snap = await snapshotStore.load(key)
      if (!snap) continue
      const isCurrentWorkspace = ws.id === currentActiveWorkspace.id
      if (isCurrentWorkspace || snap.hasPendingChanges) {
        for (const n of snap.notes) {
          if (n.image_id) {
            protectedIds.add(n.image_id)
          }
        }
      }
    }
    return protectedIds
  }, [snapshotStore])

  const repository = useMemo(() => {
    if (byosConfig.mode === 'remote') {
      return new ByosNoteRepository({
        snapshotKey: getByosSnapshotKey(
          byosConfig,
          activeWorkspace.syncFilePath,
        ),
        snapshotStore,
        remoteProvider: createRemoteStorageProvider(byosConfig),
        getToken: getValidToken,
        filePath: activeWorkspace.syncFilePath,
        workspaceId: activeWorkspace.id,
        imageStore,
        getProtectedImageIds,
      })
    }
    return new LocalNoteRepository(activeWorkspace.id, imageStore)
  }, [
    byosConfig,
    activeWorkspace.id,
    activeWorkspace.syncFilePath,
    snapshotStore,
    imageStore,
    getValidToken,
    getProtectedImageIds,
  ])

  const sortScopeKey =
    byosConfig.mode === 'remote'
      ? `byos_${activeWorkspace.syncFilePath}`
      : `local_${activeWorkspace.id}`
  const [sortPrefs, setSortPrefs] = useState<SortPrefs>(() =>
    loadSortPrefs(sortScopeKey),
  )

  useEffect(() => {
    setSortPrefs(loadSortPrefs(sortScopeKey))
  }, [sortScopeKey])

  const [bundleChains, setBundleChains] = useState<boolean>(() =>
    loadBundleChainsPref(),
  )

  const toggleBundleChains = useCallback(() => {
    setBundleChains((prev) => {
      const next = !prev
      try {
        localStorage.setItem('fragmenta_bundle_chains_v1', String(next))
      } catch {
        // ignore
      }
      return next
    })
  }, [])

  const updateSortPrefs = (patch: Partial<SortPrefs>) => {
    setSortPrefs((prev) => {
      const next = { ...prev, ...patch }
      try {
        localStorage.setItem(
          `fragmenta_sort_prefs_${sortScopeKey}_v1`,
          JSON.stringify(next),
        )
      } catch {
        // ignore
      }
      return next
    })
  }

  const isAuthenticated = authToken !== null
  const isReadOnly = byosConfig.mode === 'remote' && !isAuthenticated

  const { preference, resolvedTheme, setPreference } = useTheme()
  const readOnlySortBy = resolveReadOnlySortBy(
    import.meta.env.VITE_READONLY_SORT_BY,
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
    untaggedCount,
    mediaFilter,
    excludedMediaFilter,
    selectedColors,
    excludedColors,
    searchQuery,
    isLoading,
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
    pinnedSortBy: isReadOnly ? readOnlySortBy : sortPrefs.pinned,
    normalSortBy: isReadOnly ? readOnlySortBy : sortPrefs.normal,
    bundleChains,
  })

  const [syncConflict, setSyncConflict] = useState<{
    remoteNotes: Note[]
    remoteTags: Tag[]
    remoteRevision: string | null
  } | null>(null)
  const [deckModalState, setDeckModalState] = useState<
    { mode: 'create' } | { mode: 'edit'; deckId: string } | null
  >(null)

  const [storedPendingWorkspaceIds, setStoredPendingWorkspaceIds] = useState<
    string[]
  >([])

  useEffect(() => {
    const appTitle = import.meta.env.VITE_APP_TITLE || 'fragmenta'
    const workspaceName = activeWorkspace?.name?.trim()
    document.title = workspaceName ? `${workspaceName} | ${appTitle}` : appTitle
  }, [activeWorkspace?.name])

  useEffect(() => {
    if (byosConfig.mode !== 'remote') {
      setStoredPendingWorkspaceIds([])
      return
    }
    let cancelled = false
    void collectPendingWorkspaceIds(workspaces, byosConfig, snapshotStore).then(
      (ids) => {
        if (!cancelled) {
          setStoredPendingWorkspaceIds(ids)
        }
      },
    )
    return () => {
      cancelled = true
    }
  }, [
    workspaces,
    byosConfig,
    snapshotStore,
    activeWorkspaceId,
    hasPendingChanges,
    revision,
  ])

  const pendingWorkspaceIds = useMemo(() => {
    if (byosConfig.mode !== 'remote') return []
    const set = new Set(storedPendingWorkspaceIds)
    if (hasPendingChanges) {
      set.add(activeWorkspaceId)
    } else {
      set.delete(activeWorkspaceId)
    }
    return Array.from(set)
  }, [
    byosConfig.mode,
    storedPendingWorkspaceIds,
    hasPendingChanges,
    activeWorkspaceId,
  ])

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
  const topActionBarRef = useRef<TopActionBarHandle>(null)
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(() => {
    try {
      const saved = localStorage.getItem('fragmenta_layout_v1')
      return saved === 'single' ? 'single' : 'masonry'
    } catch {
      return 'masonry'
    }
  })

  const prevWorkspaceIdRef = useRef(activeWorkspaceId)
  useEffect(() => {
    if (prevWorkspaceIdRef.current !== activeWorkspaceId) {
      prevWorkspaceIdRef.current = activeWorkspaceId
      clearFilters()
      setSearchQuery('')
      setModalState(null)
      setSyncConflict(null)
      setSelectedNoteIds([])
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

  // 付箋選択中・タグ整理中の Escape キーは選択解除／整理終了として扱う
  useEffect(() => {
    if (selectedNoteIds.length === 0 && !isManagingTags) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (
        defaultModalStack.size() > 0 ||
        hasOpenDismissableLayer() ||
        isShortcutHelpOpen
      ) {
        return
      }
      if (isManagingTags) {
        e.preventDefault()
        setIsManagingTags(false)
        setSelectedManageTagNames([])
      }
      if (selectedNoteIds.length > 0) {
        e.preventDefault()
        setSelectedNoteIds([])
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [selectedNoteIds.length, isManagingTags, isShortcutHelpOpen])

  const hasBreadcrumbFilters =
    selectedDecks.length > 0 ||
    excludedDecks.length > 0 ||
    untaggedOnly ||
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

  // BYOS モード有効時の軽量定期ポーリング（変更待ち時は読み取り専用チェックのみ実行）
  useEffect(() => {
    if (!isByos || isAnyModalOpen) return
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      if (typeof navigator !== 'undefined' && !navigator.onLine) return
      if (hasPendingChanges) {
        void checkRemoteUpdate().then((hasUpdate) => {
          if (!hasUpdate) return
          if (
            dismissedNotificationMessagesRef.current['remote-update'] !== null &&
            dismissedNotificationMessagesRef.current['remote-update'] !== undefined
          ) {
            return
          }
          pushPersistentNotification({
            key: 'remote-update',
            message:
              'リモートに新しい更新があります。現在のローカル変更を保存または破棄してから最新状態を確認してください。',
            variant: 'warning',
          })
        })
        return
      }
      void syncFromRemote(false, { silent: true })
    }, POLLING_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [
    isByos,
    hasPendingChanges,
    isAnyModalOpen,
    syncFromRemote,
    checkRemoteUpdate,
    pushPersistentNotification,
  ])

  // 未同期変更が解消されたらリモート更新警告を自動で取り除く
  useEffect(() => {
    if (!isByos || !hasPendingChanges) {
      dismissedNotificationMessagesRef.current['remote-update'] = null
      clearNotificationByKey('remote-update')
    }
  }, [isByos, hasPendingChanges, clearNotificationByKey])

  // 未同期変更がある状態でページを離脱しようとした場合の警告
  useEffect(() => {
    if (!isByos || !hasPendingChanges) return
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isByos, hasPendingChanges])

  const handleSyncNow = async () => {
    if (!isByos) return
    setSyncConflict(null)
    if (isAuthenticated && hasPendingChanges) {
      try {
        const result = await pushPendingChanges()
        if (result.status === 'conflict') {
          setSyncConflict({
            remoteNotes: result.remoteNotes,
            remoteTags: result.remoteTags,
            remoteRevision: result.remoteRevision,
          })
        }
      } catch {
        // エラーメッセージは useNotes 側の error に設定される
      }
      return
    }
    await syncFromRemote(false)
  }

  const handleResolveSyncAcceptRemote = async () => {
    if (!syncConflict) return
    await acceptRemoteConflict(
      syncConflict.remoteNotes,
      syncConflict.remoteTags,
      syncConflict.remoteRevision,
    )
    setSyncConflict(null)
  }

  const handleResolveSyncForceOverwrite = async () => {
    setSyncConflict(null)
    try {
      const result = await pushPendingChanges({ forceOverwrite: true })
      if (result.status === 'conflict') {
        setSyncConflict({
          remoteNotes: result.remoteNotes,
          remoteTags: result.remoteTags,
          remoteRevision: result.remoteRevision,
        })
      }
    } catch {
      // エラーメッセージは useNotes 側の error に設定される
    }
  }

  const handleToggleLayoutMode = (mode: LayoutMode) => {
    setLayoutMode(mode)
    try {
      localStorage.setItem('fragmenta_layout_v1', mode)
    } catch {
      // ignore
    }
  }

  const handleExportWorkspaceJson = async () => {
    const json = await buildWorkspaceJsonExport({
      workspace: activeWorkspace,
      notes,
      tagConfigs,
      decks,
      getImageBlob,
    })
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    triggerDownload(
      blob,
      `fragmenta-${activeWorkspace.id}-${getDateStamp()}.json`,
    )
  }

  const handleExportRepositoryZip = async () => {
    const createRepoForWorkspace = (ws: (typeof workspaces)[number]) =>
      byosConfig.mode === 'remote'
        ? new ByosNoteRepository({
            snapshotKey: getByosSnapshotKey(byosConfig, ws.syncFilePath),
            snapshotStore,
            remoteProvider: createRemoteStorageProvider(byosConfig),
            getToken: getValidToken,
            filePath: ws.syncFilePath,
            workspaceId: ws.id,
            imageStore,
          })
        : new LocalNoteRepository(ws.id, imageStore)

    const blob = await createRepositoryZipBlob({
      workspaces,
      loadWorkspaceData: async (ws) => {
        if (ws.id === activeWorkspaceId) {
          return {
            notes: toExportedNotes(notes),
            tagConfigs,
            decks,
          }
        }
        const repo = createRepoForWorkspace(ws)
        const [wsNotes, wsTagConfigs, wsDecks] = await Promise.all([
          repo.getAllNotes(),
          repo.getTagConfigs(),
          repo.getDecks(),
        ])
        return {
          notes: toExportedNotes(wsNotes),
          tagConfigs: wsTagConfigs,
          decks: wsDecks,
        }
      },
      loadImageBlob: async (wsId, imageId) => {
        if (wsId === activeWorkspaceId) {
          return getImageBlob(imageId)
        }
        const ws = workspaces.find((w) => w.id === wsId)
        if (!ws) return null
        return createRepoForWorkspace(ws).getImageBlob(imageId)
      },
    })
    triggerDownload(blob, `fragmenta-backup-${getDateStamp()}.zip`)
  }

  const handleSelectImportFile = async (file: File) => {
    setImportError(null)
    try {
      const lowerName = file.name.toLowerCase()
      if (lowerName.endsWith('.zip')) {
        const buffer = await file.arrayBuffer()
        const parsed = await parseImportedRepositoryZip(buffer)
        setPendingImport(parsed)
      } else {
        const text = await file.text()
        const parsed = parseImportedWorkspaceJson(text)
        setPendingImport(parsed)
      }
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'インポートファイルの読み込みに失敗しました',
      )
    }
  }

  const handleConfirmImport = async (target: 'local' | 'remote') => {
    if (!pendingImport || isImporting) return
    setIsImporting(true)
    setImportError(null)
    try {
      await handleImportData(pendingImport, target)
      setPendingImport(null)
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'データのインポートに失敗しました',
      )
      setPendingImport(null)
    } finally {
      setIsImporting(false)
    }
  }

  const handleImportData = async (
    data: ImportedData,
    target: 'local' | 'remote' = 'local',
  ) => {
    if (target === 'remote') {
      const token = await getValidToken()
      if (!token) {
        throw new Error('外部データストアへの反映には認証が必要です')
      }
      const provider = createRemoteStorageProvider(byosConfig)
      const { pushWorkspaceBundlesToRemote } =
        await import('./byos/remoteMigration')
      const bundles =
        data.kind === 'workspace' ? [data.workspace] : data.workspaces
      const { activeWorkspaceId: nextActiveId } =
        await pushWorkspaceBundlesToRemote({
          provider,
          token,
          config: byosConfig,
          snapshotStore,
          imageStore,
          bundles,
          mode: data.kind === 'workspace' ? 'upsert_single' : 'replace_all',
        })
      selectWorkspace(
        data.kind === 'workspace' ? data.workspace.meta.id : nextActiveId,
      )
      setModalState(null)
      setSelectedNoteIds([])
      await reloadWorkspaces()
      await reload()
      return
    }

    const LOCAL_WORKSPACES_KEY = 'fragmenta_workspaces_v1'
    const LOCAL_ACTIVE_WORKSPACE_KEY = 'fragmenta_active_workspace_v1'
    const wasByos = byosConfig.mode === 'remote'

    if (wasByos) {
      switchToLocalMode()
    }

    if (data.kind === 'workspace') {
      let existingList: typeof workspaces = []
      try {
        const raw = localStorage.getItem(LOCAL_WORKSPACES_KEY)
        const parsed: unknown = raw ? JSON.parse(raw) : null
        if (Array.isArray(parsed)) {
          existingList = parsed as typeof workspaces
        }
      } catch {
        existingList = []
      }

      const exists = existingList.some((w) => w.id === data.workspace.meta.id)
      const nextList = exists
        ? existingList.map((w) =>
            w.id === data.workspace.meta.id ? data.workspace.meta : w,
          )
        : [...existingList, data.workspace.meta]

      localStorage.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(nextList))
      localStorage.setItem(LOCAL_ACTIVE_WORKSPACE_KEY, data.workspace.meta.id)

      const repo = new LocalNoteRepository(data.workspace.meta.id, imageStore)
      await repo.restoreSnapshot({
        notes: data.workspace.notes,
        tagConfigs: data.workspace.tagConfigs,
        decks: data.workspace.decks ?? [],
        images: data.workspace.images,
      })
    } else {
      try {
        const raw = localStorage.getItem(LOCAL_WORKSPACES_KEY)
        const oldList: unknown = raw ? JSON.parse(raw) : null
        if (Array.isArray(oldList)) {
          for (const ws of oldList as Array<{ id?: string }>) {
            if (!ws?.id) continue
            const keys = getLocalWorkspaceStorageKeys(ws.id)
            localStorage.removeItem(keys.notesKey)
            localStorage.removeItem(keys.tagsKey)
            localStorage.removeItem(keys.tagConfigsKey)
            localStorage.removeItem(keys.decksKey)
          }
        }
      } catch {
        // ignore
      }

      const nextList = data.workspaces.map((w) => w.meta)
      localStorage.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(nextList))
      localStorage.setItem(LOCAL_ACTIVE_WORKSPACE_KEY, nextList[0].id)

      for (const bundle of data.workspaces) {
        const repo = new LocalNoteRepository(bundle.meta.id, imageStore)
        await repo.restoreSnapshot({
          notes: bundle.notes,
          tagConfigs: bundle.tagConfigs,
          decks: bundle.decks ?? [],
          images: bundle.images,
        })
      }
    }

    setModalState(null)
    setSelectedNoteIds([])

    if (!wasByos) {
      await reloadWorkspaces()
      await reload()
    }
  }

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

  const singleSelectedNote = useMemo(() => {
    if (selectedNoteIds.length !== 1) return null
    return notes.find((n) => n.id === selectedNoteIds[0]) ?? null
  }, [notes, selectedNoteIds])

  useGlobalShortcuts({
    isReadOnly,
    canSyncPending: isByos && hasPendingChanges && !isSyncing && !isReadOnly,
    canUndo: !isReadOnly && Boolean(deleteUndo),
    canClearFilters: selectedNoteIds.length === 0 && hasBreadcrumbFilters,
    canSelectAll: !isManagingTags && visibleNoteIds.length > 0,
    canEditSelected: !isManagingTags && singleSelectedNote !== null,
    canFocusSelected: !isManagingTags && singleSelectedNote !== null,
    enabled: !isShortcutHelpOpen,
    handlers: {
      onCreateNote: () => setModalState({ mode: 'create' }),
      onEditSelectedNote: () => {
        if (singleSelectedNote) {
          setModalState({ mode: 'edit', noteId: singleSelectedNote.id })
        }
      },
      onFocusSelectedNote: () => {
        if (singleSelectedNote) {
          setModalState({ mode: 'focus', noteId: singleSelectedNote.id })
        }
      },
      onSelectAllNotes: () => setSelectedNoteIds(visibleNoteIds),
      onToggleBundleChains: toggleBundleChains,
      onToggleLayoutMode: () =>
        handleToggleLayoutMode(layoutMode === 'masonry' ? 'single' : 'masonry'),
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

  const handleToggleNoteSelection = (noteId: string) => {
    setSelectedNoteIds((prev) =>
      prev.includes(noteId)
        ? prev.filter((id) => id !== noteId)
        : [...prev, noteId],
    )
  }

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

  useEffect(() => {
    const syncSourceNotification = (key: string, message: string | null) => {
      if (!message) {
        dismissedNotificationMessagesRef.current[key] = null
        clearNotificationByKey(key)
        return
      }
      if (dismissedNotificationMessagesRef.current[key] === message) {
        return
      }
      pushPersistentNotification({
        key,
        message,
        variant: 'error',
      })
    }

    syncSourceNotification('auth', authError)
    syncSourceNotification('workspace', workspaceError)
    syncSourceNotification('sync', error)
  }, [
    authError,
    workspaceError,
    error,
    clearNotificationByKey,
    pushPersistentNotification,
  ])

  const handleDismissNotification = useCallback(
    (id: string) => {
      const target = notifications.find((item) => item.id === id)
      if (target) {
        dismissedNotificationMessagesRef.current[target.key] = target.message
        if (target.key === 'auth') {
          setAuthError(null)
        }
      }
      dismissNotificationById(id)
    },
    [dismissNotificationById, notifications, setAuthError],
  )

  const handleClearAllNotifications = useCallback(() => {
    for (const item of notifications) {
      dismissedNotificationMessagesRef.current[item.key] = item.message
      if (item.key === 'auth') {
        setAuthError(null)
      }
    }
    clearAllNotifications()
  }, [clearAllNotifications, notifications, setAuthError])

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

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-[var(--th-bg)] text-[var(--th-text)]">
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
          mediaFilter !== null ||
          excludedMediaFilter !== null ||
          selectedColors.length > 0 ||
          excludedColors.length > 0 ||
          searchQuery.trim().length > 0
        }
        untaggedCount={untaggedCount}
        untaggedOnly={untaggedOnly}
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
        <TopActionBar
          ref={topActionBarRef}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          bundleChains={bundleChains}
          onToggleBundleChains={toggleBundleChains}
          layoutMode={layoutMode}
          onChangeLayoutMode={handleToggleLayoutMode}
          themePreference={preference}
          onThemeChange={setPreference}
          storageMode={byosConfig.mode}
          storageProviderLabel={providerMeta.label}
          isAuthenticated={isAuthenticated}
          isSyncing={isSyncing}
          hasPendingChanges={hasPendingChanges}
          onSyncNow={() => void handleSyncNow()}
          onOpenAbout={() => setIsAboutModalOpen(true)}
          onOpenStorageSettings={() => setIsStorageSettingsOpen(true)}
          totalNotesCount={notes.length}
          onExportRepositoryZip={handleExportRepositoryZip}
          onExportWorkspaceJson={handleExportWorkspaceJson}
          onSelectImportFile={handleSelectImportFile}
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
          mediaFilter={mediaFilter}
          excludedMediaFilter={excludedMediaFilter}
          selectedColors={selectedColors}
          excludedColors={excludedColors}
          onRemoveDeck={removeDeck}
          onRemoveExcludedDeck={removeExcludedDeck}
          onRemoveTag={removeTag}
          onRemoveExcludedTag={removeExcludedTag}
          onClearUntagged={clearUntagged}
          onClearMediaFilter={clearMediaFilter}
          onClearExcludedMediaFilter={clearExcludedMediaFilter}
          onRemoveColorFilter={removeColorFilter}
          onRemoveExcludedColorFilter={removeExcludedColorFilter}
          onClearAll={clearFilters}
        />

        <div className="flex-1 overflow-y-auto">
          {syncConflict && (
            <div className="mx-6 mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    他の端末やブラウザでデータが更新されています
                  </p>
                  <p className="mt-0.5 opacity-90">
                    最新のデータを読み込んで未同期の変更を破棄するか、ローカルの変更で上書きするかを選択してください。
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={() => void handleResolveSyncAcceptRemote()}
                      className="rounded-md border border-amber-400 bg-[var(--th-surface)] px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-[#e5c07b]/50"
                    >
                      最新を読み込む（ローカル変更を破棄）
                    </button>
                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={() => void handleResolveSyncForceOverwrite()}
                      className="rounded-md bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                    >
                      ローカルの変更で上書きする
                    </button>
                  </div>
                </div>
              </div>
            </div>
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
              linkedNoteIds={linkedNoteIds}
              listResetKey={masonryListKey}
              onNoteClick={(note) => {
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
                selectedCount={snapshot.selectedCount}
                singleSelectedNote={snapshot.singleSelectedNote}
                allSelectedPinned={snapshot.allSelectedPinned}
                allTags={tags}
                selectedNotesTags={snapshot.selectedNotesTags}
                hasBottomToast={hasBottomToast}
                isExiting={isExiting}
                onClearSelection={() => setSelectedNoteIds([])}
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
            <button
              type="button"
              onClick={() => setModalState({ mode: 'create' })}
              title="新規追加"
              aria-label="新規追加"
              className={`absolute right-6 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--th-accent)] text-[var(--th-on-accent)] shadow-lg transition-[bottom,background-color,transform] duration-200 hover:bg-[var(--th-accent-hover)] active:scale-95 ${
                hasBottomToast ? 'bottom-20' : 'bottom-6'
              }`}
            >
              <SquarePen
                className="h-5 w-5"
                strokeWidth={2.5}
                aria-hidden="true"
              />
            </button>
          )}
      </main>

      <Suspense fallback={<ModalLoadingFallback />}>
        {/* 付箋クリック時: 連結フォーカスビュー */}
        {isFocusModalOpen && activeFocusNote && (
          <NoteChainFocusModal
            note={activeFocusNote}
            allNotes={notes}
            loadImageBlob={getImageBlob}
            isReadOnly={isReadOnly}
            onClose={() => setModalState(null)}
            onSelectNote={(target) =>
              setModalState({ mode: 'focus', noteId: target.id })
            }
            onEditNote={(target) =>
              setModalState({ mode: 'edit', noteId: target.id })
            }
            onCopyNote={(target) => {
              void handleCopyNoteContent(target)
            }}
            onTogglePinNote={(target) => {
              if (isReadOnly) return
              void bulkUpdatePinned([target.id], !target.is_pinned)
            }}
            onTagClick={selectTag}
            onImageClick={(imageId) => setLightboxImageId(imageId)}
          />
        )}

        {/* 付箋作成・詳細編集モーダル */}
        {isModalOpen && (
          <NoteDetailModal
            note={modalState.mode === 'edit' ? activeNote : null}
            parentNote={
              modalState.mode === 'create'
                ? (modalState.parentNote ?? null)
                : null
            }
            defaultTags={selectedTags}
            allNotes={notes}
            allTags={tags}
            currentRevision={revision}
            imageStore={imageStore}
            loadImageBlob={getImageBlob}
            onClose={() => setModalState(null)}
            onSelectNote={(note) =>
              setModalState({ mode: 'edit', noteId: note.id })
            }
            onStartCreateLinkedNote={(parentNote) =>
              setModalState({ mode: 'create', parentNote })
            }
            onCommitCreate={commitCreateNote}
            onCommitCreateLinked={commitCreateLinkedNote}
            onCommitUpdate={commitUpdateNote}
            onCommitDelete={commitDeleteNote}
            onAcceptRemoteConflict={acceptRemoteConflict}
          />
        )}

        {/* 保存先・外部連携設定モーダル */}
        {isStorageSettingsOpen && (
          <StorageSettingsModal
            config={byosConfig}
            isAuthenticated={isAuthenticated}
            onSaveByosConfig={handleSaveByosConfig}
            onLogin={handleLogin}
            onLogout={handleLogout}
            onClose={() => setIsStorageSettingsOpen(false)}
          />
        )}

        {/* アプリ情報モーダル */}
        {isAboutModalOpen && (
          <AboutModal
            onOpenDisclaimer={() => setIsDisclaimerModalOpen(true)}
            onClose={() => setIsAboutModalOpen(false)}
          />
        )}

        {/* 免責事項モーダル */}
        {isDisclaimerModalOpen && (
          <DisclaimerModal onClose={() => setIsDisclaimerModalOpen(false)} />
        )}

        {/* データインポート確認・エラーモーダル */}
        {(pendingImport !== null || importError !== null) && (
          <ImportConfirmModal
            pendingImport={pendingImport}
            importError={importError}
            config={byosConfig}
            isAuthenticated={isAuthenticated}
            isImporting={isImporting}
            onConfirmImport={(target) => void handleConfirmImport(target)}
            onCancelPendingImport={() => {
              if (!isImporting) setPendingImport(null)
            }}
            onClearImportError={() => setImportError(null)}
          />
        )}

        {/* ワークスペース管理モーダル */}
        {!isReadOnly && isWorkspaceModalOpen && (
          <WorkspaceModal
            workspaces={workspaces}
            activeWorkspaceId={activeWorkspaceId}
            workspaceConflict={workspaceConflict}
            onSelectWorkspace={selectWorkspace}
            onCreateWorkspace={createWorkspace}
            onUpdateWorkspace={updateWorkspace}
            onDeleteWorkspace={deleteWorkspace}
            onAcceptRemoteConflict={acceptRemoteWorkspaceConflict}
            onOverwriteConflict={overwriteWorkspaceConflict}
            onClose={() => setIsWorkspaceModalOpen(false)}
          />
        )}

        {/* カスタム並び替えモーダル */}
        {!isReadOnly && sortModalGroup !== null && (
          <NoteSortOrderModal
            title={
              sortModalGroup === 'pinned'
                ? 'ピン留め付箋の並び順を編集'
                : '通常付箋の並び順を編集'
            }
            notes={sortChainsBy(
              sortModalGroup === 'pinned' ? pinnedChains : normalChains,
              'custom',
              sortModalGroup === 'pinned',
            ).map((c) => c[0])}
            onSave={async (orderedIds, isDirty) => {
              if (isDirty) {
                await updateNoteOrders(sortModalGroup, orderedIds)
              }
              updateSortPrefs(
                sortModalGroup === 'pinned'
                  ? { pinned: 'custom' }
                  : { normal: 'custom' },
              )
            }}
            onClose={() => setSortModalGroup(null)}
          />
        )}
        {/* 添付画像ライトボックス */}
        {lightboxImageId && (
          <ImageLightboxModal
            imageId={lightboxImageId}
            loadImageBlob={getImageBlob}
            onClose={() => setLightboxImageId(null)}
          />
        )}
        {/* デッキ作成・編集モーダル */}
        {!isReadOnly && deckModalState && (
          <DeckModal
            mode={deckModalState.mode}
            deck={
              deckModalState.mode === 'edit'
                ? decks.find((d) => d.id === deckModalState.deckId)
                : undefined
            }
            allDecks={decks}
            availableTags={tags}
            onSubmit={async (input) => {
              await saveDeck(input)
            }}
            onDelete={deleteDeck}
            onClose={() => setDeckModalState(null)}
          />
        )}
        {/* キーボードショートカット一覧モーダル */}
        {isShortcutHelpOpen && (
          <ShortcutHelpModal onClose={() => setIsShortcutHelpOpen(false)} />
        )}
      </Suspense>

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
    </div>
  )
}

export default App
