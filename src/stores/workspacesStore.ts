import { createMemo, createSignal, type Accessor } from 'solid-js'
import {
  getByosSnapshotKey,
  getLocalDefaultByosConfig,
  getWorkspaceSyncFilePath,
  isSameByosRemoteTarget,
  resolveReusableS3Credentials,
  resolveWorkspaceByosConfig,
  sanitizeByosConfigForSave,
  saveReusableS3Credentials,
  type ByosConfig,
} from '../byos'
import {
  DEFAULT_LOCALE,
  buildWorkspaceFilePath,
  createLocalizedError,
  generateWorkspaceId,
  normalizeWorkspaceDisplayPreferences,
  resolveRuntimeLocale,
  validateWorkspaceId,
  type Locale,
} from '../domain'
import {
  removeSortPrefs,
  resolveSortScopeKey,
} from '../hooks/useViewPreferences'
import {
  getLocalWorkspaceStorageKeys,
  getProtectedImageIds,
  getSampleWorkspaces,
} from '../repositories'
import { IndexedDbImageStore, type ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import type {
  NoteSortBy,
  WorkspaceIconKey,
  WorkspaceMeta,
  WorkspaceRemoteMeta,
} from '../types'

const LOCAL_WORKSPACES_KEY = 'fragmenta_workspaces_v1'
const LOCAL_ACTIVE_WORKSPACE_KEY = 'fragmenta_active_workspace_v1'

function createFallbackWorkspace(
  byosConfig?: ByosConfig,
  workspaceId = 'default',
): WorkspaceMeta {
  return {
    id: workspaceId,
    name: 'Default',
    syncFilePath: buildWorkspaceFilePath(workspaceId),
    updatedAt: new Date().toISOString(),
    byosConfig: byosConfig ?? getLocalDefaultByosConfig(),
  }
}

function readLocalWorkspaces(
  publicWorkspaceConfig?: ByosConfig | null,
  publicWorkspaceId = 'default',
): WorkspaceMeta[] {
  const raw = localStorage.getItem(LOCAL_WORKSPACES_KEY)
  if (!raw) {
    const initialWorkspaces = publicWorkspaceConfig
      ? [createFallbackWorkspace(publicWorkspaceConfig, publicWorkspaceId)]
      : getSampleWorkspaces(resolveRuntimeLocale()).map((ws) => ({
          ...ws,
          byosConfig: resolveWorkspaceByosConfig(ws),
        }))
    localStorage.setItem(
      LOCAL_WORKSPACES_KEY,
      JSON.stringify(initialWorkspaces),
    )
    return initialWorkspaces
  }
  try {
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed) && parsed.length > 0) {
      return (parsed as WorkspaceMeta[]).map((ws) => ({
        ...ws,
        byosConfig: resolveWorkspaceByosConfig(ws),
      }))
    }
  } catch {
    // 破損時はサンプルデータで再初期化する
  }
  const fallbackWorkspaces = publicWorkspaceConfig
    ? [createFallbackWorkspace(publicWorkspaceConfig, publicWorkspaceId)]
    : getSampleWorkspaces(resolveRuntimeLocale()).map((ws) => ({
        ...ws,
        byosConfig: resolveWorkspaceByosConfig(ws),
      }))
  localStorage.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(fallbackWorkspaces))
  return fallbackWorkspaces
}

function writeLocalWorkspaces(list: WorkspaceMeta[]): void {
  localStorage.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(list))
}

/**
 * 単一ワークスペース固定モード時に localStorage 上の他ワークスペースを破壊せず、
 * 固定ワークスペースを解決する（一致する既存メタ情報があれば引き継ぐ）。
 */
function resolveFixedPublicWorkspace(
  publicWorkspaceConfig: ByosConfig,
  publicWorkspaceId = 'default',
): WorkspaceMeta {
  const raw = localStorage.getItem(LOCAL_WORKSPACES_KEY)
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as unknown
      if (Array.isArray(parsed)) {
        const matched = (parsed as WorkspaceMeta[]).find(
          (ws) =>
            ws.id === publicWorkspaceId &&
            isSameByosRemoteTarget(
              resolveWorkspaceByosConfig(ws),
              publicWorkspaceConfig,
            ),
        )
        if (matched) {
          return {
            ...matched,
            byosConfig: resolveWorkspaceByosConfig(matched),
          }
        }
      }
    } catch {
      // 破損時はフォールバックを生成する
    }
  }
  return createFallbackWorkspace(publicWorkspaceConfig, publicWorkspaceId)
}

function updateSingleWorkspaceInLocalStorage(updated: WorkspaceMeta): void {
  const raw = localStorage.getItem(LOCAL_WORKSPACES_KEY)
  if (!raw) return
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return
    let replaced = false
    const next = (parsed as WorkspaceMeta[]).map((ws) => {
      if (ws.id !== updated.id) return ws
      replaced = true
      return updated
    })
    if (replaced) {
      writeLocalWorkspaces(next)
    }
  } catch {
    // ignore
  }
}

function readActiveWorkspaceId(
  storageKey: string,
  list: WorkspaceMeta[],
): string {
  const saved = localStorage.getItem(storageKey)
  if (saved && list.some((w) => w.id === saved)) {
    return saved
  }
  const fallbackId = list[0]?.id ?? 'default'
  localStorage.setItem(storageKey, fallbackId)
  return fallbackId
}

export interface WorkspaceConflictState {
  operationLabel: string
  forceOverwrite: () => Promise<void>
}

/**
 * 各ワークスペース自身の BYOS 設定を参照し、未同期変更を持つワークスペース ID 一覧を収集する。
 */
export async function collectPendingWorkspaceIds(
  workspaces: WorkspaceMeta[],
  snapshotStore: SnapshotStore,
): Promise<string[]> {
  if (workspaces.length === 0) {
    return []
  }

  const results = await Promise.all(
    workspaces.map(async (ws) => {
      const wsConfig = resolveWorkspaceByosConfig(ws)
      if (wsConfig.mode !== 'remote') {
        return null
      }
      const key = getByosSnapshotKey(wsConfig, getWorkspaceSyncFilePath(ws))
      const record = await snapshotStore.load(key)
      return record?.hasPendingChanges ? ws.id : null
    }),
  )

  return results.filter((id): id is string => id !== null)
}

export interface CreateWorkspacesStoreOptions {
  snapshotStore: SnapshotStore
  imageStore?: ImageStore
  locale?: Accessor<Locale>
  publicWorkspaceConfig?: ByosConfig | null
  publicWorkspaceId?: string
  /** ワークスペース機能が有効か（false かつ公開設定ありのとき単一ワークスペース固定） */
  workspacesEnabled?: boolean
}

/**
 * ワークスペース一覧・選択・CRUD・ワークスペース別 BYOS 接続設定を localStorage 完結で管理するストア。
 */
export function createWorkspacesStore(options: CreateWorkspacesStoreOptions) {
  const imageStore = options.imageStore ?? new IndexedDbImageStore()
  const singleWorkspaceMode =
    options.workspacesEnabled === false &&
    Boolean(options.publicWorkspaceConfig)
  const fixedPublicId = options.publicWorkspaceId || 'default'

  const resolveInitialList = (): WorkspaceMeta[] =>
    singleWorkspaceMode && options.publicWorkspaceConfig
      ? [
          resolveFixedPublicWorkspace(
            options.publicWorkspaceConfig,
            fixedPublicId,
          ),
        ]
      : readLocalWorkspaces(
          options.publicWorkspaceConfig,
          options.publicWorkspaceId,
        )

  const initialList = resolveInitialList()

  const [workspaces, setWorkspaces] = createSignal<WorkspaceMeta[]>(initialList)
  const [activeWorkspaceId, setActiveWorkspaceId] = createSignal<string>(
    singleWorkspaceMode
      ? fixedPublicId
      : readActiveWorkspaceId(LOCAL_ACTIVE_WORKSPACE_KEY, initialList),
  )
  const [isLoadingWorkspaces, setIsLoadingWorkspaces] =
    createSignal<boolean>(false)
  const [hasResolvedRemoteMeta, setHasResolvedRemoteMeta] =
    createSignal<boolean>(
      !singleWorkspaceMode ||
        (initialList[0]?.name !== undefined && initialList[0].name !== 'Default'),
    )
  const [workspaceError, setWorkspaceError] = createSignal<string | null>(null)
  const workspaceConflict: Accessor<WorkspaceConflictState | null> = () => null

  const persistWorkspaceList = (nextList: WorkspaceMeta[]) => {
    if (singleWorkspaceMode) {
      const target = nextList.find((w) => w.id === fixedPublicId)
      if (target) {
        updateSingleWorkspaceInLocalStorage(target)
      }
      return
    }
    writeLocalWorkspaces(nextList)
  }

  const selectWorkspace = (id: string) => {
    if (singleWorkspaceMode) return
    localStorage.setItem(LOCAL_ACTIVE_WORKSPACE_KEY, id)
    setActiveWorkspaceId(id)
  }

  const reloadWorkspaces = async () => {
    setIsLoadingWorkspaces(true)
    try {
      const list = resolveInitialList()
      setWorkspaces(list)
      setHasResolvedRemoteMeta(
        !singleWorkspaceMode ||
          (list[0]?.name !== undefined && list[0].name !== 'Default'),
      )
      setActiveWorkspaceId(
        singleWorkspaceMode
          ? fixedPublicId
          : readActiveWorkspaceId(LOCAL_ACTIVE_WORKSPACE_KEY, list),
      )
      setWorkspaceError(null)
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Failed to load workspaces',
      )
    } finally {
      setIsLoadingWorkspaces(false)
    }
  }

  const acceptRemoteWorkspaceConflict = async () => {
    // localStorage 完結構成ではリモートマニフェスト競合は発生しない
  }

  const overwriteWorkspaceConflict = async () => {
    // localStorage 完結構成ではリモートマニフェスト競合は発生しない
  }

  const normalizeAndCacheByosConfig = (config: ByosConfig): ByosConfig => {
    const sanitized = sanitizeByosConfigForSave(config)
    const resolved = resolveReusableS3Credentials(sanitized)
    saveReusableS3Credentials(resolved)
    return resolved
  }

  const createWorkspace = async (input: {
    name: string
    id?: string
    icon?: WorkspaceIconKey
    showNoteDate?: boolean
    noteDateFormat?: string
    focusNoteDateFormat?: string
    readOnlySortBy?: NoteSortBy
    byosConfig?: ByosConfig
  }): Promise<WorkspaceMeta> => {
    if (singleWorkspaceMode) {
      throw createLocalizedError({
        en: 'Workspaces are disabled in this build',
        ja: 'このビルドではワークスペース機能が制限されています',
      })
    }
    const name = input.name.trim()
    if (!name) {
      throw createLocalizedError({
        en: 'Please enter a workspace name',
        ja: 'ワークスペース名を入力してください',
      })
    }

    const current = workspaces()
    const id = input.id?.trim() || generateWorkspaceId()
    const existingIds = current.map((w) => w.id)
    const idErrorEn = validateWorkspaceId(
      id,
      existingIds,
      undefined,
      options.locale?.() ?? DEFAULT_LOCALE,
    )
    if (idErrorEn) {
      const idErrorJa =
        validateWorkspaceId(id, existingIds, undefined, 'ja') ?? idErrorEn
      throw createLocalizedError({ en: idErrorEn, ja: idErrorJa })
    }

    const displayPrefs = normalizeWorkspaceDisplayPreferences(input)
    const byosConfig = input.byosConfig
      ? normalizeAndCacheByosConfig(input.byosConfig)
      : getLocalDefaultByosConfig()
    const newMeta: WorkspaceMeta = {
      id,
      name,
      syncFilePath: buildWorkspaceFilePath(id),
      updatedAt: new Date().toISOString(),
      ...(input.icon && input.icon !== 'sticky-note'
        ? { icon: input.icon }
        : {}),
      ...displayPrefs,
      byosConfig,
    }
    const nextList = [...current, newMeta]

    writeLocalWorkspaces(nextList)
    setWorkspaces(nextList)
    selectWorkspace(newMeta.id)
    return newMeta
  }

  const updateWorkspace = async (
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
  ): Promise<WorkspaceMeta> => {
    const current = workspaces()
    const target = current.find((w) => w.id === oldId)
    if (!target) {
      throw createLocalizedError({
        en: 'Target workspace not found',
        ja: '対象のワークスペースが見つかりません',
      })
    }

    const name = input.name.trim()
    if (!name) {
      throw createLocalizedError({
        en: 'Please enter a workspace name',
        ja: 'ワークスペース名を入力してください',
      })
    }

    const newId = input.id.trim()
    const existingIds = current.map((w) => w.id)
    const idErrorEn = validateWorkspaceId(newId, existingIds, oldId, 'en')
    if (idErrorEn) {
      const idErrorJa =
        validateWorkspaceId(newId, existingIds, oldId, 'ja') ?? idErrorEn
      throw createLocalizedError({ en: idErrorEn, ja: idErrorJa })
    }

    const nextByosConfig = input.byosConfig
      ? normalizeAndCacheByosConfig(input.byosConfig)
      : resolveWorkspaceByosConfig(target)
    const newPath = buildWorkspaceFilePath(newId)
    const nextIcon = input.icon !== undefined ? input.icon : target.icon
    const displayPrefs = normalizeWorkspaceDisplayPreferences(input)
    const updatedMeta: WorkspaceMeta = {
      id: newId,
      name,
      syncFilePath: newPath,
      updatedAt: new Date().toISOString(),
      ...(nextIcon && nextIcon !== 'sticky-note' ? { icon: nextIcon } : {}),
      ...displayPrefs,
      byosConfig: nextByosConfig,
    }
    const nextList = current.map((w) => (w.id === oldId ? updatedMeta : w))
    const idChanged = oldId !== newId

    if (idChanged) {
      if (nextByosConfig.mode === 'local') {
        const oldKeys = getLocalWorkspaceStorageKeys(oldId)
        const newKeys = getLocalWorkspaceStorageKeys(newId)
        const oldNotes = localStorage.getItem(oldKeys.notesKey)
        const oldTags = localStorage.getItem(oldKeys.tagsKey)
        const oldTagConfigs = localStorage.getItem(oldKeys.tagConfigsKey)
        const oldDecks = localStorage.getItem(oldKeys.decksKey)
        if (oldNotes !== null) {
          localStorage.setItem(newKeys.notesKey, oldNotes)
        }
        if (oldTags !== null) {
          localStorage.setItem(newKeys.tagsKey, oldTags)
        }
        if (oldTagConfigs !== null) {
          localStorage.setItem(newKeys.tagConfigsKey, oldTagConfigs)
        }
        if (oldDecks !== null) {
          localStorage.setItem(newKeys.decksKey, oldDecks)
        }
        localStorage.removeItem(oldKeys.notesKey)
        localStorage.removeItem(oldKeys.tagsKey)
        localStorage.removeItem(oldKeys.tagConfigsKey)
        localStorage.removeItem(oldKeys.decksKey)
        removeSortPrefs(
          resolveSortScopeKey('local', { id: oldId, syncFilePath: oldId }),
        )
      } else {
        removeSortPrefs(resolveSortScopeKey('remote', target))
      }
    }

    persistWorkspaceList(nextList)
    setWorkspaces(nextList)
    if (idChanged && activeWorkspaceId() === oldId) {
      selectWorkspace(newId)
    }
    return updatedMeta
  }

  /**
   * 指定ワークスペースの BYOS 接続設定のみを更新して保存する。
   */
  const updateWorkspaceByosConfig = (
    workspaceId: string,
    nextConfig: ByosConfig,
  ): ByosConfig => {
    const normalized = normalizeAndCacheByosConfig(nextConfig)
    const current = workspaces()
    const nextList = current.map((ws) => {
      if (ws.id !== workspaceId) return ws
      return {
        ...ws,
        syncFilePath: buildWorkspaceFilePath(ws.id),
        updatedAt: new Date().toISOString(),
        byosConfig: normalized,
      }
    })
    persistWorkspaceList(nextList)
    setWorkspaces(nextList)
    return normalized
  }

  const deleteWorkspace = async (id: string): Promise<void> => {
    if (singleWorkspaceMode) {
      throw createLocalizedError({
        en: 'Workspaces are disabled in this build',
        ja: 'このビルドではワークスペース機能が制限されています',
      })
    }
    const current = workspaces()
    if (current.length <= 1) {
      throw createLocalizedError({
        en: 'Cannot delete the last workspace',
        ja: '最後のワークスペースは削除できません',
      })
    }
    const target = current.find((w) => w.id === id)
    if (!target) {
      throw createLocalizedError({
        en: 'Target workspace not found',
        ja: '対象のワークスペースが見つかりません',
      })
    }

    const nextList = current.filter((w) => w.id !== id)
    const targetConfig = resolveWorkspaceByosConfig(target)
    const candidateImageIds: string[] = []

    if (targetConfig.mode === 'local') {
      const keys = getLocalWorkspaceStorageKeys(id)
      const rawNotes = localStorage.getItem(keys.notesKey)
      if (rawNotes) {
        try {
          const parsed = JSON.parse(rawNotes) as Array<{
            image_id?: string | null
          }>
          if (Array.isArray(parsed)) {
            for (const note of parsed) {
              if (typeof note?.image_id === 'string' && note.image_id) {
                candidateImageIds.push(note.image_id)
              }
            }
          }
        } catch {
          // ignore
        }
      }
      localStorage.removeItem(keys.notesKey)
      localStorage.removeItem(keys.tagsKey)
      localStorage.removeItem(keys.tagConfigsKey)
      localStorage.removeItem(keys.decksKey)
      removeSortPrefs(resolveSortScopeKey('local', target))
    } else {
      const snapKey = getByosSnapshotKey(
        targetConfig,
        getWorkspaceSyncFilePath(target),
      )
      const snap = await options.snapshotStore.load(snapKey)
      if (snap) {
        for (const note of snap.notes) {
          if (note.image_id) {
            candidateImageIds.push(note.image_id)
          }
        }
      }
      await options.snapshotStore.clear(snapKey)
      removeSortPrefs(resolveSortScopeKey('remote', target))
    }

    writeLocalWorkspaces(nextList)
    if (candidateImageIds.length > 0) {
      const nextActiveId =
        activeWorkspaceId() === id ? nextList[0].id : activeWorkspaceId()
      const protectedIds = await getProtectedImageIds({
        workspaces: nextList,
        activeWorkspaceId: nextActiveId,
        snapshotStore: options.snapshotStore,
      })
      for (const imgId of new Set(candidateImageIds)) {
        if (!protectedIds.has(imgId)) {
          await imageStore.delete(imgId)
        }
      }
    }

    setWorkspaces(nextList)
    if (activeWorkspaceId() === id) {
      selectWorkspace(nextList[0].id)
    }
  }

  /**
   * リモート同期で取得したワークスペースメタ情報（表示名・アイコン・表示設定等）をローカル一覧へ反映する。
   */
  const applyRemoteWorkspaceMeta = (
    workspaceId: string,
    remoteMeta: WorkspaceRemoteMeta,
  ) => {
    const current = workspaces()
    const target = current.find((w) => w.id === workspaceId)
    if (!target) return
    setHasResolvedRemoteMeta(true)

    const displayPrefs = normalizeWorkspaceDisplayPreferences(remoteMeta)
    const nextIcon = remoteMeta.icon
    const updated: WorkspaceMeta = {
      ...target,
      name: remoteMeta.name || target.name,
      ...(nextIcon && nextIcon !== 'sticky-note' ? { icon: nextIcon } : {}),
      ...displayPrefs,
    }
    if (!nextIcon || nextIcon === 'sticky-note') {
      delete updated.icon
    }
    if (displayPrefs.showNoteDate === undefined) {
      delete updated.showNoteDate
    }
    if (displayPrefs.noteDateFormat === undefined) {
      delete updated.noteDateFormat
    }
    if (displayPrefs.focusNoteDateFormat === undefined) {
      delete updated.focusNoteDateFormat
    }
    if (displayPrefs.readOnlySortBy === undefined) {
      delete updated.readOnlySortBy
    }

    if (
      target.name === updated.name &&
      target.icon === updated.icon &&
      target.showNoteDate === updated.showNoteDate &&
      target.noteDateFormat === updated.noteDateFormat &&
      target.focusNoteDateFormat === updated.focusNoteDateFormat &&
      target.readOnlySortBy === updated.readOnlySortBy
    ) {
      return
    }

    const nextList = current.map((w) => (w.id === workspaceId ? updated : w))
    persistWorkspaceList(nextList)
    setWorkspaces(nextList)
  }

  const activeWorkspace = createMemo(
    () =>
      workspaces().find((w) => w.id === activeWorkspaceId()) ??
      workspaces()[0] ??
      createFallbackWorkspace(
        options.publicWorkspaceConfig ?? undefined,
        options.publicWorkspaceId,
      ),
  )

  const activeByosConfig = createMemo<ByosConfig>(() =>
    resolveReusableS3Credentials(resolveWorkspaceByosConfig(activeWorkspace())),
  )

  return {
    workspaces,
    activeWorkspace,
    activeWorkspaceId: () => activeWorkspace().id,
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
  }
}

export type WorkspacesStore = ReturnType<typeof createWorkspacesStore>
