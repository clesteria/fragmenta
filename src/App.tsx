import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { AlertTriangle, LayoutGrid, Rows3, X } from 'lucide-react'
import {
  createAuthClient,
  createRemoteStorageProvider,
  getByosSnapshotKey,
  getStorageProviderMeta,
  loadByosConfig,
  saveByosConfig,
  type ByosConfig,
  type OAuthToken,
} from './byos'
import { BulkActionBar } from './components/layout/BulkActionBar'
import { FilterBreadcrumbBar } from './components/layout/FilterBreadcrumbBar'
import {
  ModalLoadingFallback,
  NotesLoadingSkeleton,
} from './components/layout/LoadingStates'
import { shouldShowNotesLoading } from './components/layout/loadingStateUtils'
import { Sidebar } from './components/layout/Sidebar'
import { TagManageBar } from './components/layout/TagManageBar'
import { TopActionBar } from './components/layout/TopActionBar'
import { UndoToast } from './components/layout/UndoToast'
import { MasonryGrid } from './components/masonry/MasonryGrid'
import { ConfirmDialog } from './components/modal/ConfirmDialog'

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
const SettingsModal = lazy(() =>
  import('./components/modal/SettingsModal').then((m) => ({
    default: m.SettingsModal,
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
import {
  buildWorkspaceJsonExport,
  createRepositoryZipBlob,
  toExportedNotes,
  type ImportedData,
} from './domain'
import {
  collectPendingWorkspaceIds,
  useNotes,
  useTheme,
  useWorkspaces,
} from './hooks'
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
  return value === 'updated_at' || value === 'created_at' || value === 'custom'
}

function loadSortPrefs(scopeKey: string): SortPrefs {
  try {
    const raw = localStorage.getItem(`fragmenta_sort_prefs_${scopeKey}_v1`)
    if (!raw) return { pinned: 'updated_at', normal: 'updated_at' }
    const parsed = JSON.parse(raw) as Partial<SortPrefs>
    return {
      pinned: isNoteSortBy(parsed.pinned) ? parsed.pinned : 'updated_at',
      normal: isNoteSortBy(parsed.normal) ? parsed.normal : 'updated_at',
    }
  } catch {
    return { pinned: 'updated_at', normal: 'updated_at' }
  }
}

export function App() {
  const [byosConfig, setByosConfig] = useState<ByosConfig>(() =>
    loadByosConfig(),
  )
  const providerMeta = useMemo(
    () => getStorageProviderMeta(byosConfig.provider),
    [byosConfig.provider],
  )
  const authClient = useMemo(
    () => createAuthClient(byosConfig.provider),
    [byosConfig.provider],
  )
  const [authToken, setAuthToken] = useState<OAuthToken | null>(() =>
    createAuthClient(loadByosConfig().provider).loadSession(),
  )
  const [authError, setAuthError] = useState<string | null>(null)
  const [dismissedError, setDismissedError] = useState<string | null>(null)
  const [isByosSettingsOpen, setIsByosSettingsOpen] = useState(false)
  const [pendingRemoteMigration, setPendingRemoteMigration] = useState<{
    config: ByosConfig
    token: string
    remoteExists: boolean
    confirmingOverwrite: boolean
  } | null>(null)
  const [isMigratingRemote, setIsMigratingRemote] = useState(false)

  const authTokenRef = useRef<OAuthToken | null>(authToken)
  authTokenRef.current = authToken

  // OAuth 2.0 PKCE 等の認証リダイレクトコールバック処理
  useEffect(() => {
    let active = true
    const processCallback = async () => {
      try {
        const token = await authClient.completeRedirectCallback(byosConfig)
        if (active && token) {
          setAuthToken(token)
          setAuthError(null)
          const latestConfig = loadByosConfig()
          if (latestConfig.mode === 'remote') {
            const snapKey = getByosSnapshotKey(
              latestConfig,
              'data/default.json',
            )
            const existingSnap = await snapshotStore.load(snapKey)
            if (!existingSnap) {
              const provider = createRemoteStorageProvider(latestConfig)
              const { checkRemoteManifestExists } =
                await import('./byos/remoteMigration')
              const { exists } = await checkRemoteManifestExists(
                provider,
                token.access_token,
              )
              if (active) {
                setPendingRemoteMigration({
                  config: latestConfig,
                  token: token.access_token,
                  remoteExists: exists,
                  confirmingOverwrite: false,
                })
              }
            }
          }
        }
      } catch (e) {
        if (active) {
          setAuthError(
            e instanceof Error ? e.message : 'OAuth 認証に失敗しました',
          )
        }
      }
    }
    void processCallback()
    return () => {
      active = false
    }
    // 初回マウント時の URL コールバックのみ処理する
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const getValidToken = useCallback(async (): Promise<string | null> => {
    const resolved = await authClient.resolveValidToken(
      byosConfig,
      authTokenRef.current,
    )
    if (resolved.cleared) {
      setAuthToken(null)
    } else if (
      resolved.updatedSession &&
      resolved.updatedSession !== authTokenRef.current
    ) {
      setAuthToken(resolved.updatedSession)
    }
    return resolved.token
  }, [authClient, byosConfig])

  const snapshotStore = useMemo(() => new IndexedDbSnapshotStore(), [])
  const imageStore = useMemo(() => new IndexedDbImageStore(), [])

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
    byosToken: authToken?.access_token ?? null,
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

  const {
    preference,
    customTheme,
    customThemeRaw,
    setPreference,
    applyCustomTheme,
    resetCustomTheme,
  } = useTheme()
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
    pinnedSortBy: sortPrefs.pinned,
    normalSortBy: sortPrefs.normal,
  })

  const [syncConflict, setSyncConflict] = useState<{
    remoteNotes: Note[]
    remoteTags: Tag[]
    remoteRevision: string | null
  } | null>(null)
  const [deckModalState, setDeckModalState] = useState<
    { mode: 'create' } | { mode: 'edit'; deckId: string } | null
  >(null)

  const isAuthenticated = authToken !== null
  const isReadOnly = byosConfig.mode === 'remote' && !isAuthenticated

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

  const [modalState, setModalState] = useState<ModalState>(null)
  const [sortModalGroup, setSortModalGroup] = useState<
    'pinned' | 'normal' | null
  >(null)
  const [lightboxImageId, setLightboxImageId] = useState<string | null>(null)
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = useState(false)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false)
  const [isSelectionMode, setIsSelectionMode] = useState(false)
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>([])
  const [isManagingTags, setIsManagingTags] = useState(false)
  const [selectedManageTagNames, setSelectedManageTagNames] = useState<
    string[]
  >([])
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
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
      setIsSelectionMode(false)
      setSelectedNoteIds([])
    }
  }, [activeWorkspaceId, clearFilters, setSearchQuery])

  useEffect(() => {
    if (isReadOnly) {
      setIsSelectionMode(false)
      setSelectedNoteIds([])
    }
  }, [isReadOnly])

  const isAnyModalOpen =
    modalState !== null ||
    isByosSettingsOpen ||
    isWorkspaceModalOpen ||
    sortModalGroup !== null ||
    lightboxImageId !== null ||
    pendingRemoteMigration !== null

  // BYOS モード有効時の軽量定期ポーリング（If-None-Match、未同期変更・オフライン・モーダル表示時はスキップ）
  useEffect(() => {
    if (!isByos || hasPendingChanges || isAnyModalOpen) return
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      if (typeof navigator !== 'undefined' && !navigator.onLine) return
      void syncFromRemote(false, { silent: true })
    }, POLLING_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [isByos, hasPendingChanges, isAnyModalOpen, syncFromRemote])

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
      setIsSelectionMode(false)
      setSelectedNoteIds([])
      await reloadWorkspaces()
      await reload()
      return
    }

    const LOCAL_WORKSPACES_KEY = 'fragmenta_workspaces_v1'
    const LOCAL_ACTIVE_WORKSPACE_KEY = 'fragmenta_active_workspace_v1'
    const wasByos = byosConfig.mode === 'remote'

    if (wasByos) {
      authClient.clearSession()
      setAuthToken(null)
      const localConfig = saveByosConfig({ ...byosConfig, mode: 'local' })
      setByosConfig(localConfig)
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
    setIsSelectionMode(false)
    setSelectedNoteIds([])

    if (!wasByos) {
      await reloadWorkspaces()
      await reload()
    }
  }

  const startMigrationCheck = async (nextConfig: ByosConfig, token: string) => {
    try {
      const provider = createRemoteStorageProvider(nextConfig)
      const { checkRemoteManifestExists } =
        await import('./byos/remoteMigration')
      const { exists } = await checkRemoteManifestExists(provider, token)
      setPendingRemoteMigration({
        config: nextConfig,
        token,
        remoteExists: exists,
        confirmingOverwrite: false,
      })
    } catch (e) {
      setAuthError(
        e instanceof Error
          ? e.message
          : '外部データストアの状態確認に失敗しました',
      )
    }
  }

  const handleMigrationUploadLocal = async () => {
    if (!pendingRemoteMigration || isMigratingRemote) return
    setIsMigratingRemote(true)
    setAuthError(null)
    try {
      const { collectLocalWorkspaceBundles, pushWorkspaceBundlesToRemote } =
        await import('./byos/remoteMigration')
      const bundles = await collectLocalWorkspaceBundles(imageStore)
      const provider = createRemoteStorageProvider(
        pendingRemoteMigration.config,
      )
      const { activeWorkspaceId: nextActiveId } =
        await pushWorkspaceBundlesToRemote({
          provider,
          token: pendingRemoteMigration.token,
          config: pendingRemoteMigration.config,
          snapshotStore,
          imageStore,
          bundles,
          mode: 'replace_all',
          commitMessage: 'fragmenta: initial migration from local storage',
        })
      selectWorkspace(nextActiveId)
      setPendingRemoteMigration(null)
      await reloadWorkspaces()
      await reload()
    } catch (e) {
      setAuthError(
        e instanceof Error
          ? e.message
          : 'ローカルデータの外部保存に失敗しました',
      )
      setPendingRemoteMigration(null)
    } finally {
      setIsMigratingRemote(false)
    }
  }

  const handleMigrationUseRemote = async () => {
    setPendingRemoteMigration(null)
    await reloadWorkspaces()
    await reload()
  }

  const handleSaveByosConfig = (nextConfig: ByosConfig) => {
    const prevKey = getByosSnapshotKey(byosConfig, '')
    const nextKey = getByosSnapshotKey(nextConfig, '')
    const shouldCheckMigration =
      nextConfig.mode === 'remote' &&
      (byosConfig.mode !== 'remote' || prevKey !== nextKey)

    const saved = saveByosConfig(nextConfig)
    setByosConfig(saved)
    const session = createAuthClient(saved.provider).loadSession()
    setAuthToken(session)
    setModalState(null)

    if (shouldCheckMigration && session?.access_token) {
      void startMigrationCheck(saved, session.access_token)
    }
  }

  const handleLogin = () => {
    const latestConfig = loadByosConfig()
    const latestMeta = getStorageProviderMeta(latestConfig.provider)
    if (
      latestMeta.authMethod === 'sigv4' ||
      latestMeta.authMethod === 'webdav' ||
      (latestMeta.requiresClientId && !latestConfig.clientId)
    ) {
      setIsByosSettingsOpen(true)
      return
    }
    void createAuthClient(latestConfig.provider)
      .startLogin(latestConfig)
      .catch((e) => {
        setAuthError(
          e instanceof Error ? e.message : 'ログインの開始に失敗しました',
        )
      })
  }

  const handleLogout = () => {
    authClient.clearSession()
    if (byosConfig.provider === 's3' || byosConfig.provider === 'webdav') {
      setByosConfig(loadByosConfig())
    }
    setAuthToken(null)
    setModalState(null)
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
    !isReadOnly && modalState?.mode === 'focus' && activeFocusNote !== null

  const visibleNoteIds = useMemo(() => chains.map((c) => c[0].id), [chains])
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

  const handleExitSelectionMode = () => {
    setIsSelectionMode(false)
    setSelectedNoteIds([])
  }

  const displayError = authError ?? workspaceError ?? error
  const visibleError =
    displayError && displayError !== dismissedError ? displayError : null

  useEffect(() => {
    if (!displayError) {
      setDismissedError(null)
    }
  }, [displayError])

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
        storageMode={byosConfig.mode}
        storageProvider={byosConfig.provider}
        storageProviderLabel={providerMeta.label}
        isAuthenticated={isAuthenticated}
        isReadOnly={isReadOnly}
        isManagingTags={isManagingTags}
        selectedManageTagNames={selectedManageTagNames}
        onToggleManageTags={() => {
          setIsManagingTags((prev) => {
            const next = !prev
            if (next) {
              setIsSelectionMode(false)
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
        isSyncing={isSyncing}
        hasPendingChanges={hasPendingChanges}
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
        onOpenCreateModal={() => setModalState({ mode: 'create' })}
        onOpenSettings={() => setIsByosSettingsOpen(true)}
        onSyncNow={() => void handleSyncNow()}
        onDiscardPendingChanges={() => setIsConfirmingDiscard(true)}
      />

      {/* 右メインエリア */}
      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopActionBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          isReadOnly={isReadOnly}
          isSelectionMode={isSelectionMode}
          selectedCount={selectedNoteIds.length}
          visibleNotesCount={visibleNoteIds.length}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          onOpenCreateModal={
            isReadOnly ? undefined : () => setModalState({ mode: 'create' })
          }
          onEnterSelectionMode={() => {
            setIsManagingTags(false)
            setSelectedManageTagNames([])
            setIsSelectionMode(true)
            setSelectedNoteIds([])
          }}
          onSelectAllVisible={() => setSelectedNoteIds(visibleNoteIds)}
          onClearSelection={() => setSelectedNoteIds([])}
          onExitSelectionMode={handleExitSelectionMode}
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

          {visibleError && (
            <div className="mx-6 mt-4 flex items-start justify-between gap-3 rounded-xl border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-4 py-3 text-sm text-[var(--th-danger-text)]">
              <span className="min-w-0 flex-1 break-words">{visibleError}</span>
              <button
                type="button"
                onClick={() => {
                  setAuthError(null)
                  setDismissedError(visibleError)
                }}
                aria-label="エラー表示を閉じる"
                className="shrink-0 rounded p-0.5 transition-colors hover:bg-black/10 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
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
              isSelectionMode={isSelectionMode}
              selectedNoteIds={selectedNoteIdSet}
              onNoteClick={(note) => {
                if (isReadOnly) return
                if (isSelectionMode) {
                  handleToggleNoteSelection(note.id)
                } else {
                  setModalState({ mode: 'focus', noteId: note.id })
                }
              }}
              onEditNote={(note) => {
                if (isReadOnly) return
                setModalState({ mode: 'edit', noteId: note.id })
              }}
              onTogglePinNote={(note) => {
                if (isReadOnly) return
                void bulkUpdatePinned([note.id], !note.is_pinned)
              }}
              onTagClick={selectTag}
              loadImageBlob={getImageBlob}
              onImageClick={(imageId) => setLightboxImageId(imageId)}
            />
          )}
        </div>

        {!isReadOnly && isSelectionMode && selectedNoteIds.length > 0 && (
          <BulkActionBar
            selectedCount={selectedNoteIds.length}
            allSelectedPinned={areAllSelectedPinned}
            allTags={tags}
            selectedNotesTags={selectedNotesTags}
            onAddTag={(tagName) => bulkAddTag(selectedNoteIds, tagName)}
            onRemoveTag={(tagName) => bulkRemoveTag(selectedNoteIds, tagName)}
            onUpdateColor={(color) => bulkUpdateColor(selectedNoteIds, color)}
            onUpdatePinned={(isPinned) =>
              bulkUpdatePinned(selectedNoteIds, isPinned)
            }
            onDeleteSelected={async () => {
              await bulkDeleteNotes(selectedNoteIds)
              setSelectedNoteIds([])
            }}
          />
        )}

        {!isReadOnly && isManagingTags && tagFacets.length > 0 && (
          <TagManageBar
            selectedCount={selectedManageTagNames.length}
            totalCount={tagFacets.length}
            selectedTagNames={selectedManageTagNames}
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
            onExitManageMode={() => {
              setIsManagingTags(false)
              setSelectedManageTagNames([])
            }}
          />
        )}

        {!(isSelectionMode && selectedNoteIds.length > 0) &&
          !isManagingTags && (
            <div
              role="group"
              aria-label="表示レイアウト"
              className="absolute right-6 bottom-6 z-30 hidden items-center rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)]/95 p-0.5 shadow-md backdrop-blur-sm sm:inline-flex"
            >
              <button
                type="button"
                onClick={() => handleToggleLayoutMode('masonry')}
                aria-pressed={layoutMode === 'masonry'}
                title="タイル表示"
                aria-label="タイル表示"
                className={`rounded-md p-1.5 transition-colors ${
                  layoutMode === 'masonry'
                    ? 'bg-[var(--th-accent-soft)] text-[var(--th-accent-text)] shadow-2xs'
                    : 'text-[var(--th-text-muted)] hover:text-[var(--th-text)]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleToggleLayoutMode('single')}
                aria-pressed={layoutMode === 'single'}
                title="リスト表示"
                aria-label="リスト表示"
                className={`rounded-md p-1.5 transition-colors ${
                  layoutMode === 'single'
                    ? 'bg-[var(--th-accent-soft)] text-[var(--th-accent-text)] shadow-2xs'
                    : 'text-[var(--th-text-muted)] hover:text-[var(--th-text)]'
                }`}
              >
                <Rows3 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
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

        {/* 統合設定モーダル */}
        {isByosSettingsOpen && (
          <SettingsModal
            config={byosConfig}
            isAuthenticated={isAuthenticated}
            themePreference={preference}
            customTheme={customTheme}
            customThemeRaw={customThemeRaw}
            totalNotesCount={notes.length}
            onThemeChange={setPreference}
            onApplyCustomTheme={applyCustomTheme}
            onResetCustomTheme={resetCustomTheme}
            onExportRepositoryZip={handleExportRepositoryZip}
            onExportWorkspaceJson={handleExportWorkspaceJson}
            onImportData={handleImportData}
            onSaveByosConfig={handleSaveByosConfig}
            onLogin={handleLogin}
            onLogout={handleLogout}
            onClose={() => setIsByosSettingsOpen(false)}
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
            notes={(sortModalGroup === 'pinned'
              ? pinnedChains
              : normalChains
            ).map((c) => c[0])}
            onSave={(orderedIds) =>
              updateNoteOrders(sortModalGroup, orderedIds)
            }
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
      </Suspense>

      {/* 削除操作の Undo トースト */}
      {!isReadOnly && deleteUndo && (
        <UndoToast
          label={deleteUndo.label}
          liftAboveBulkBar={isSelectionMode && selectedNoteIds.length > 0}
          onUndo={() => void undoDelete()}
          onDismiss={dismissDeleteUndo}
        />
      )}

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

      {/* 外部データストア連携開始時のローカルデータ移行確認ダイアログ */}
      {pendingRemoteMigration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="外部データストアへの移行確認"
            className="w-full max-w-md rounded-2xl border border-[var(--th-border)] bg-[var(--th-surface)] p-5 shadow-2xl"
          >
            {!pendingRemoteMigration.remoteExists ? (
              <>
                <h3 className="text-sm font-bold text-[var(--th-text)]">
                  ローカルデータを外部データストアへ保存しますか？
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--th-text-muted)]">
                  接続先の外部データストアにはまだデータがありません。現在のローカルに保存されているワークスペース・付箋・画像をそのまま外部データストアへ保存して開始できます。
                </p>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    disabled={isMigratingRemote}
                    onClick={() => void handleMigrationUseRemote()}
                    className="rounded-lg border border-[var(--th-border)] px-3 py-1.5 text-xs font-medium text-[var(--th-text-muted)] transition-colors hover:bg-[var(--th-surface-hover)] disabled:opacity-50"
                  >
                    空の状態で開始
                  </button>
                  <button
                    type="button"
                    disabled={isMigratingRemote}
                    onClick={() => void handleMigrationUploadLocal()}
                    className="rounded-lg bg-[var(--th-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--th-on-accent)] transition-colors hover:bg-[var(--th-accent-hover)] disabled:opacity-50"
                  >
                    {isMigratingRemote
                      ? '保存中...'
                      : 'ローカルデータを保存して開始'}
                  </button>
                </div>
              </>
            ) : pendingRemoteMigration.confirmingOverwrite ? (
              <>
                <h3 className="text-sm font-bold text-[var(--th-danger-text)]">
                  本当にローカルデータで上書きしますか？
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--th-text-muted)]">
                  外部データストアに保存されている既存のワークスペースと付箋はすべて置き換わります（2台目端末から接続する場合はキャンセルして「リモートのデータを読み込む」を選んでください）。
                </p>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={isMigratingRemote}
                    onClick={() =>
                      setPendingRemoteMigration({
                        ...pendingRemoteMigration,
                        confirmingOverwrite: false,
                      })
                    }
                    className="rounded-lg border border-[var(--th-border)] px-3 py-1.5 text-xs font-medium text-[var(--th-text-muted)] transition-colors hover:bg-[var(--th-surface-hover)] disabled:opacity-50"
                  >
                    戻る
                  </button>
                  <button
                    type="button"
                    disabled={isMigratingRemote}
                    onClick={() => void handleMigrationUploadLocal()}
                    className="rounded-lg bg-[var(--th-danger)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-50"
                  >
                    {isMigratingRemote ? '上書き中...' : '上書きを実行'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <h3 className="text-sm font-bold text-[var(--th-text)]">
                  外部データストアに既存データがあります
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--th-text-muted)]">
                  接続先の外部データストアにはすでにデータが存在します。通常はリモートのデータを読み込みます。ローカルの内容で上書きすると、リモートの既存データは失われます。
                </p>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    disabled={isMigratingRemote}
                    onClick={() =>
                      setPendingRemoteMigration({
                        ...pendingRemoteMigration,
                        confirmingOverwrite: true,
                      })
                    }
                    className="rounded-lg border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-3 py-1.5 text-xs font-medium text-[var(--th-danger-text)] transition-colors hover:opacity-90 disabled:opacity-50"
                  >
                    ローカルデータで上書きする
                  </button>
                  <button
                    type="button"
                    disabled={isMigratingRemote}
                    onClick={() => void handleMigrationUseRemote()}
                    className="rounded-lg bg-[var(--th-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--th-on-accent)] transition-colors hover:bg-[var(--th-accent-hover)] disabled:opacity-50"
                  >
                    リモートのデータを読み込む（推奨）
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default App
