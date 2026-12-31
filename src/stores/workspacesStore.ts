import {
  createEffect,
  createMemo,
  createSignal,
  untrack,
  type Accessor,
} from 'solid-js'
import {
  createAuthClient,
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
  buildWorkspaceFilePath,
  createLocalizedError,
  DEFAULT_ACCENT_COLOR,
  generateWorkspaceId,
  isValidAccentColor,
  normalizeWorkspaceDisplayPreferences,
  resolveRuntimeLocale,
  toWorkspaceRemoteMeta,
  validateWorkspaceId,
} from '../domain'
import {
  migrateWorkspacePrefs,
  removeWorkspacePrefs,
} from '../hooks/useViewPreferences'
import {
  getDemoWorkspaces,
  getInitialWorkspaces,
  getProtectedImageIds,
} from '../repositories'
import { IndexedDbImageStore, type ImageStore } from '../storage/imageStore'
import { kvStore } from '../storage/kvStore'
import {
  getLocalSnapshotKey,
  type SnapshotStore,
} from '../storage/snapshotStore'
import type {
  AccentColor,
  NoteSortBy,
  WorkspaceIconKey,
  WorkspaceMeta,
  WorkspaceRemoteMeta,
} from '../types'

const LOCAL_WORKSPACES_KEY = 'fragmenta_workspaces_v1'
const LOCAL_ACTIVE_WORKSPACE_KEY = 'fragmenta_active_workspace_v1'

function createWorkspaceStorageErrorMessage(): string {
  return createLocalizedError({
    en: 'Failed to save workspace settings to browser storage. Changes will only be kept in memory for this session.',
    ja: 'ブラウザストレージへの Workspace 設定の保存に失敗しました。変更はこのセッション中のみメモリ上に保持されます。',
  }).message
}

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
  onWriteError?: () => void,
  skipWrite = false,
): WorkspaceMeta[] {
  let raw: string | null = null
  try {
    raw = kvStore.getItem(LOCAL_WORKSPACES_KEY)
  } catch {
    // 読み取り失敗時はフォールバックで初期化する
  }
  if (!raw) {
    const baseWorkspaces =
      import.meta.env.VITE_IS_DEMO === 'true'
        ? getDemoWorkspaces(resolveRuntimeLocale())
        : getInitialWorkspaces(resolveRuntimeLocale())
    const initialWorkspaces = publicWorkspaceConfig
      ? [createFallbackWorkspace(publicWorkspaceConfig, publicWorkspaceId)]
      : baseWorkspaces.map((ws) => ({
          ...ws,
          byosConfig: resolveWorkspaceByosConfig(ws),
        }))
    if (!skipWrite) {
      try {
        kvStore.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(initialWorkspaces))
      } catch {
        onWriteError?.()
      }
    }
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
    // 破損時は初期データ（デモビルド時はサンプルデータ）で再初期化する
  }
  const baseFallbackWorkspaces =
    import.meta.env.VITE_IS_DEMO === 'true'
      ? getDemoWorkspaces(resolveRuntimeLocale())
      : getInitialWorkspaces(resolveRuntimeLocale())
  const fallbackWorkspaces = publicWorkspaceConfig
    ? [createFallbackWorkspace(publicWorkspaceConfig, publicWorkspaceId)]
    : baseFallbackWorkspaces.map((ws) => ({
        ...ws,
        byosConfig: resolveWorkspaceByosConfig(ws),
      }))
  if (!skipWrite) {
    try {
      kvStore.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(fallbackWorkspaces))
    } catch {
      onWriteError?.()
    }
  }
  return fallbackWorkspaces
}

function writeLocalWorkspaces(list: WorkspaceMeta[]): boolean {
  try {
    kvStore.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}

/**
 * 公開環境設定がある場合、一覧に公開ワークスペースが含まれていなければ先頭へ補完する。
 */
function ensurePublicWorkspaceInList(
  list: WorkspaceMeta[],
  publicWorkspaceConfig?: ByosConfig | null,
  publicWorkspaceId = 'default',
): WorkspaceMeta[] {
  if (!publicWorkspaceConfig) return list
  const hasPublic = list.some(
    (ws) =>
      ws.id === publicWorkspaceId ||
      isSameByosRemoteTarget(
        resolveWorkspaceByosConfig(ws),
        publicWorkspaceConfig,
      ),
  )
  if (hasPublic) return list
  return [
    createFallbackWorkspace(publicWorkspaceConfig, publicWorkspaceId),
    ...list,
  ]
}

function findPublicWorkspace(
  list: WorkspaceMeta[],
  publicWorkspaceConfig?: ByosConfig | null,
  publicWorkspaceId = 'default',
): WorkspaceMeta {
  if (publicWorkspaceConfig) {
    const matched =
      list.find((ws) =>
        isSameByosRemoteTarget(
          resolveWorkspaceByosConfig(ws),
          publicWorkspaceConfig,
        ),
      ) ?? list.find((ws) => ws.id === publicWorkspaceId)
    if (matched) return matched
  }
  return (
    list.find((ws) => ws.id === publicWorkspaceId) ??
    list[0] ??
    createFallbackWorkspace(
      publicWorkspaceConfig ?? undefined,
      publicWorkspaceId,
    )
  )
}

function readActiveWorkspaceId(
  storageKey: string,
  list: WorkspaceMeta[],
  onWriteError?: () => void,
  skipWrite = false,
): string {
  let saved: string | null = null
  try {
    saved = kvStore.getItem(storageKey)
  } catch {
    // 読み取り失敗時は先頭ワークスペースへフォールバックする
  }
  if (saved && list.some((w) => w.id === saved)) {
    return saved
  }
  const fallbackId = list[0]?.id ?? 'default'
  if (!skipWrite) {
    try {
      kvStore.setItem(storageKey, fallbackId)
    } catch {
      onWriteError?.()
    }
  }
  return fallbackId
}

/**
 * リモート同期対象のワークスペースメタ情報に変更があるかを判定する。
 */
export function hasWorkspaceRemoteMetaChanged(
  prev: WorkspaceMeta,
  next: WorkspaceMeta,
): boolean {
  return (
    prev.name !== next.name ||
    prev.icon !== next.icon ||
    prev.accent !== next.accent ||
    prev.showNoteDate !== next.showNoteDate ||
    prev.noteDateFormat !== next.noteDateFormat ||
    prev.focusNoteDateFormat !== next.focusNoteDateFormat ||
    prev.readOnlySortBy !== next.readOnlySortBy
  )
}

/**
 * 同一リモート接続先を保持したまま同期対象メタ情報のみが変更されたかを判定する。
 * ローカル→リモート切り替えや接続先変更時は初回 pull を妨げないよう false を返す。
 */
export function shouldMarkWorkspaceRemoteMetaPending(
  prev: WorkspaceMeta,
  next: WorkspaceMeta,
): boolean {
  const prevConfig = resolveWorkspaceByosConfig(prev)
  const nextConfig = resolveWorkspaceByosConfig(next)
  if (prevConfig.mode !== 'remote' || nextConfig.mode !== 'remote') {
    return false
  }
  const prevKey = getByosSnapshotKey(prevConfig, getWorkspaceSyncFilePath(prev))
  const nextKey = getByosSnapshotKey(nextConfig, getWorkspaceSyncFilePath(next))
  return prevKey === nextKey && hasWorkspaceRemoteMetaChanged(prev, next)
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
  publicWorkspaceConfig?: ByosConfig | null
  publicWorkspaceId?: string
  /** ワークスペース機能が有効か（false かつ公開設定ありのとき単一ワークスペース固定） */
  workspacesEnabled?: boolean
  /** 公開単一ワークスペースへ表示・操作を絞り込むか（未指定時は singleWorkspaceMode に従う） */
  restrictToPublicWorkspace?: Accessor<boolean>
  /** リモートワークスペースの認証セッションが成立しているか（未指定時は loadSession で判定） */
  isRemoteWorkspaceAuthenticated?: (workspace: WorkspaceMeta) => boolean
}

/**
 * ワークスペース一覧・選択・CRUD・ワークスペース別 BYOS 接続設定を localStorage 完結で管理するストア。
 */
export function createWorkspacesStore(options: CreateWorkspacesStoreOptions) {
  const imageStore = options.imageStore ?? new IndexedDbImageStore()
  const singleWorkspaceMode =
    options.workspacesEnabled === false &&
    Boolean(options.publicWorkspaceConfig)
  const restrictToPublic = () =>
    options.restrictToPublicWorkspace?.() ?? singleWorkspaceMode
  const fixedPublicId = options.publicWorkspaceId || 'default'

  let storageWriteDisabled = false
  let initialStorageError: string | null = null

  const handleStorageWriteFailure = () => {
    storageWriteDisabled = true
    const message = createWorkspaceStorageErrorMessage()
    initialStorageError = message
    return message
  }

  const resolveInitialList = (
    onWriteError?: () => void,
    skipWrite = false,
  ): WorkspaceMeta[] =>
    ensurePublicWorkspaceInList(
      readLocalWorkspaces(
        options.publicWorkspaceConfig,
        fixedPublicId,
        onWriteError,
        skipWrite,
      ),
      options.publicWorkspaceConfig,
      fixedPublicId,
    )

  const initialList = resolveInitialList(() => {
    handleStorageWriteFailure()
  })
  const initialActiveId = readActiveWorkspaceId(
    LOCAL_ACTIVE_WORKSPACE_KEY,
    initialList,
    () => {
      handleStorageWriteFailure()
    },
    storageWriteDisabled,
  )

  const [workspaces, setWorkspaces] = createSignal<WorkspaceMeta[]>(initialList)
  const publicWorkspace = createMemo(() =>
    findPublicWorkspace(
      workspaces(),
      options.publicWorkspaceConfig,
      fixedPublicId,
    ),
  )
  const visibleWorkspaces = createMemo<WorkspaceMeta[]>(() =>
    restrictToPublic() ? [publicWorkspace()] : workspaces(),
  )
  const [rawActiveWorkspaceId, setRawActiveWorkspaceId] =
    createSignal<string>(initialActiveId)
  const [workspaceStorageError, setWorkspaceStorageError] = createSignal<
    string | null
  >(initialStorageError)

  const reportStorageWriteFailure = () => {
    setWorkspaceStorageError(handleStorageWriteFailure())
  }

  const persistWorkspaceList = (nextList: WorkspaceMeta[]) => {
    if (storageWriteDisabled) return
    if (!writeLocalWorkspaces(nextList)) {
      reportStorageWriteFailure()
    }
  }

  const persistActiveWorkspaceId = (id: string) => {
    if (storageWriteDisabled) return
    try {
      kvStore.setItem(LOCAL_ACTIVE_WORKSPACE_KEY, id)
    } catch {
      reportStorageWriteFailure()
    }
  }

  let prevRestrictToPublic = restrictToPublic()
  createEffect(restrictToPublic, (nextRestrict) => {
    if (nextRestrict === prevRestrictToPublic) return
    prevRestrictToPublic = nextRestrict
    const pubId = untrack(() => publicWorkspace().id)
    // 未認証からのログイン直後、およびログアウト／失効による再制限時は公開ワークスペースへ揃える
    setRawActiveWorkspaceId(pubId)
    if (nextRestrict) {
      persistActiveWorkspaceId(pubId)
    }
  })
  const [isLoadingWorkspaces, setIsLoadingWorkspaces] =
    createSignal<boolean>(false)
  const hasResolvedRemoteMeta = createMemo<boolean>(
    () => !singleWorkspaceMode || publicWorkspace().remoteMetaSynced === true,
  )
  const [workspaceError, setWorkspaceError] = createSignal<string | null>(null)

  const selectWorkspaceWithList = (id: string, list: WorkspaceMeta[]) => {
    if (restrictToPublic()) return
    if (!list.some((w) => w.id === id)) return
    persistActiveWorkspaceId(id)
    setRawActiveWorkspaceId(id)
  }

  const selectWorkspace = (id: string) => {
    selectWorkspaceWithList(id, workspaces())
  }

  const reloadWorkspaces = async () => {
    setIsLoadingWorkspaces(true)
    try {
      const list = resolveInitialList(
        storageWriteDisabled ? undefined : reportStorageWriteFailure,
        storageWriteDisabled,
      )
      setWorkspaces(list)
      setRawActiveWorkspaceId(
        restrictToPublic()
          ? findPublicWorkspace(
              list,
              options.publicWorkspaceConfig,
              fixedPublicId,
            ).id
          : readActiveWorkspaceId(
              LOCAL_ACTIVE_WORKSPACE_KEY,
              list,
              reportStorageWriteFailure,
              storageWriteDisabled,
            ),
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
    accent?: AccentColor
    showNoteDate?: boolean
    noteDateFormat?: string
    focusNoteDateFormat?: string
    readOnlySortBy?: NoteSortBy
    byosConfig?: ByosConfig
  }): Promise<WorkspaceMeta> => {
    if (restrictToPublic()) {
      throw createLocalizedError({
        en: 'Workspaces are disabled in this build',
        ja: 'このビルドでは Workspace 機能が制限されています',
      })
    }
    const name = input.name.trim()
    if (!name) {
      throw createLocalizedError({
        en: 'Please enter a workspace name',
        ja: 'Workspace 名を入力してください',
      })
    }

    const current = workspaces()
    const id = input.id?.trim() || generateWorkspaceId()
    const duplicate = current.find((w) => w.id === id)
    if (duplicate) {
      throw createLocalizedError({
        en: `Workspace "${duplicate.name}" already uses this ID. Delete or switch to it from the Workspaces list.`,
        ja: `この ID はすでに Workspace「${duplicate.name}」で使用されています。Workspaces 一覧から削除または切り替えてください。`,
      })
    }
    const existingIds = current.map((w) => w.id)
    const idErrorEn = validateWorkspaceId(id, existingIds, undefined, 'en')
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
      ...(isValidAccentColor(input.accent) &&
      input.accent !== DEFAULT_ACCENT_COLOR
        ? { accent: input.accent }
        : {}),
      ...displayPrefs,
      byosConfig,
    }
    const nextList = [...current, newMeta]

    persistWorkspaceList(nextList)
    setWorkspaces(nextList)
    selectWorkspaceWithList(newMeta.id, nextList)
    return newMeta
  }

  const updateWorkspace = async (
    oldId: string,
    input: {
      name: string
      id: string
      icon?: WorkspaceIconKey
      accent?: AccentColor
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
        ja: '対象の Workspace が見つかりません',
      })
    }

    const name = input.name.trim()
    if (!name) {
      throw createLocalizedError({
        en: 'Please enter a workspace name',
        ja: 'Workspace 名を入力してください',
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
    const nextAccent = input.accent !== undefined ? input.accent : target.accent
    const displayPrefs = normalizeWorkspaceDisplayPreferences(input)
    const updatedMeta: WorkspaceMeta = {
      id: newId,
      name,
      syncFilePath: newPath,
      updatedAt: new Date().toISOString(),
      ...(target.remoteMetaSynced ? { remoteMetaSynced: true } : {}),
      ...(nextIcon && nextIcon !== 'sticky-note' ? { icon: nextIcon } : {}),
      ...(isValidAccentColor(nextAccent) && nextAccent !== DEFAULT_ACCENT_COLOR
        ? { accent: nextAccent }
        : {}),
      ...displayPrefs,
      byosConfig: nextByosConfig,
    }
    const nextList = current.map((w) => (w.id === oldId ? updatedMeta : w))
    const idChanged = oldId !== newId

    if (idChanged) {
      if (nextByosConfig.mode === 'local') {
        const oldKey = getLocalSnapshotKey(oldId)
        const newKey = getLocalSnapshotKey(newId)
        const oldSnap = await options.snapshotStore.load(oldKey)
        if (oldSnap) {
          await options.snapshotStore.save(newKey, oldSnap)
        }
        await options.snapshotStore.clear(oldKey)
      }
      migrateWorkspacePrefs(oldId, newId)
    }

    const isRemoteAuthenticated = options.isRemoteWorkspaceAuthenticated
      ? options.isRemoteWorkspaceAuthenticated(updatedMeta)
      : (() => {
          const resolvedConfig = resolveReusableS3Credentials(
            resolveWorkspaceByosConfig(updatedMeta),
          )
          if (resolvedConfig.mode !== 'remote') return false
          return (
            createAuthClient(resolvedConfig.provider).loadSession(
              resolvedConfig,
            ) !== null
          )
        })()

    if (
      shouldMarkWorkspaceRemoteMetaPending(target, updatedMeta) &&
      isRemoteAuthenticated
    ) {
      const snapKey = getByosSnapshotKey(
        nextByosConfig,
        getWorkspaceSyncFilePath(updatedMeta),
      )
      const existingSnapshot = await options.snapshotStore.load(snapKey)
      if (existingSnapshot) {
        await options.snapshotStore.save(snapKey, {
          ...existingSnapshot,
          workspace: toWorkspaceRemoteMeta(updatedMeta),
          hasPendingChanges: true,
          baseRevision: existingSnapshot.hasPendingChanges
            ? (existingSnapshot.baseRevision ?? existingSnapshot.revision)
            : existingSnapshot.revision,
          updatedAt: new Date().toISOString(),
        })
      }
    }

    persistWorkspaceList(nextList)
    setWorkspaces(nextList)
    if (idChanged && activeWorkspaceId() === oldId) {
      selectWorkspaceWithList(newId, nextList)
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

  /**
   * 指定ワークスペースのアクセントカラーを更新し、リモート同期対象なら未同期変更としてマークする。
   * 対象が存在しないか変更がない場合は null を返す。
   */
  const updateWorkspaceAccent = async (
    workspaceId: string,
    accent: AccentColor,
  ): Promise<WorkspaceMeta | null> => {
    const current = workspaces()
    const target = current.find((w) => w.id === workspaceId)
    if (!target) return null

    const nextAccent =
      isValidAccentColor(accent) && accent !== DEFAULT_ACCENT_COLOR
        ? accent
        : undefined
    if (target.accent === nextAccent) return null

    const updatedMeta: WorkspaceMeta = {
      ...target,
      updatedAt: new Date().toISOString(),
    }
    if (nextAccent) {
      updatedMeta.accent = nextAccent
    } else {
      delete updatedMeta.accent
    }

    const nextConfig = resolveWorkspaceByosConfig(updatedMeta)
    const isRemoteAuthenticated = options.isRemoteWorkspaceAuthenticated
      ? options.isRemoteWorkspaceAuthenticated(updatedMeta)
      : (() => {
          const resolvedConfig = resolveReusableS3Credentials(nextConfig)
          if (resolvedConfig.mode !== 'remote') return false
          return (
            createAuthClient(resolvedConfig.provider).loadSession(
              resolvedConfig,
            ) !== null
          )
        })()

    if (
      shouldMarkWorkspaceRemoteMetaPending(target, updatedMeta) &&
      isRemoteAuthenticated
    ) {
      const snapKey = getByosSnapshotKey(
        nextConfig,
        getWorkspaceSyncFilePath(updatedMeta),
      )
      const existingSnapshot = await options.snapshotStore.load(snapKey)
      if (existingSnapshot) {
        await options.snapshotStore.save(snapKey, {
          ...existingSnapshot,
          workspace: toWorkspaceRemoteMeta(updatedMeta),
          hasPendingChanges: true,
          baseRevision: existingSnapshot.hasPendingChanges
            ? (existingSnapshot.baseRevision ?? existingSnapshot.revision)
            : existingSnapshot.revision,
          updatedAt: new Date().toISOString(),
        })
      }
    }

    const nextList = current.map((w) =>
      w.id === workspaceId ? updatedMeta : w,
    )
    persistWorkspaceList(nextList)
    setWorkspaces(nextList)
    return updatedMeta
  }

  const deleteWorkspace = async (id: string): Promise<void> => {
    if (restrictToPublic()) {
      throw createLocalizedError({
        en: 'Workspaces are disabled in this build',
        ja: 'このビルドでは Workspace 機能が制限されています',
      })
    }
    const current = workspaces()
    if (current.length <= 1) {
      throw createLocalizedError({
        en: 'Cannot delete the last workspace',
        ja: '最後の Workspace は削除できません',
      })
    }
    const target = current.find((w) => w.id === id)
    if (!target) {
      throw createLocalizedError({
        en: 'Target workspace not found',
        ja: '対象の Workspace が見つかりません',
      })
    }

    const nextList = current.filter((w) => w.id !== id)
    const targetConfig = resolveWorkspaceByosConfig(target)
    const candidateImageIds: string[] = []

    const snapKey =
      targetConfig.mode === 'local'
        ? getLocalSnapshotKey(id)
        : getByosSnapshotKey(targetConfig, getWorkspaceSyncFilePath(target))
    const snap = await options.snapshotStore.load(snapKey)
    if (snap) {
      for (const note of snap.notes) {
        if (note.image_id) {
          candidateImageIds.push(note.image_id)
        }
      }
    }
    await options.snapshotStore.clear(snapKey)
    removeWorkspacePrefs(id)

    persistWorkspaceList(nextList)
    if (candidateImageIds.length > 0) {
      const nextActiveId =
        rawActiveWorkspaceId() === id ? nextList[0].id : activeWorkspaceId()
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
    if (rawActiveWorkspaceId() === id) {
      selectWorkspaceWithList(nextList[0].id, nextList)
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

    const displayPrefs = normalizeWorkspaceDisplayPreferences(remoteMeta)
    const nextIcon = remoteMeta.icon
    const nextAccent =
      isValidAccentColor(remoteMeta.accent) &&
      remoteMeta.accent !== DEFAULT_ACCENT_COLOR
        ? remoteMeta.accent
        : undefined
    const updated: WorkspaceMeta = {
      ...target,
      name: remoteMeta.name || target.name,
      remoteMetaSynced: true,
      ...(nextIcon && nextIcon !== 'sticky-note' ? { icon: nextIcon } : {}),
      ...(nextAccent ? { accent: nextAccent } : {}),
      ...displayPrefs,
    }
    if (!nextIcon || nextIcon === 'sticky-note') {
      delete updated.icon
    }
    if (!nextAccent) {
      delete updated.accent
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
      target.remoteMetaSynced === true &&
      target.name === updated.name &&
      target.icon === updated.icon &&
      target.accent === updated.accent &&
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

  const activeWorkspace = createMemo(() => {
    if (restrictToPublic()) {
      return publicWorkspace()
    }
    const current = workspaces()
    return (
      current.find((w) => w.id === rawActiveWorkspaceId()) ??
      current[0] ??
      publicWorkspace()
    )
  })

  const activeWorkspaceId = () => activeWorkspace().id

  const activeByosConfig = createMemo<ByosConfig>(() =>
    resolveReusableS3Credentials(resolveWorkspaceByosConfig(activeWorkspace())),
  )

  return {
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
  }
}

export type WorkspacesStore = ReturnType<typeof createWorkspacesStore>
