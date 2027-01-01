import {
  createEffect,
  createMemo,
  createSignal,
  untrack,
  type Accessor,
} from 'solid-js'
import {
  getByosSnapshotKey,
  getWorkspaceSyncFilePath,
  resolveReusableS3Credentials,
  resolveWorkspaceByosConfig,
  type ByosConfig,
} from '../byos'
import {
  buildWorkspaceFilePath,
  createLocalizedError,
  DEFAULT_ACCENT_COLOR,
  isValidAccentColor,
} from '../domain'
import {
  migrateWorkspacePrefs,
  removeWorkspacePrefs,
} from '../hooks/useViewPreferences'
import { getProtectedImageIds } from '../repositories'
import type { ImageStore } from '../storage/imageStore'
import { kvStore } from '../storage/kvStore'
import {
  getLocalSnapshotKey,
  type SnapshotStore,
} from '../storage/snapshotStore'
import type { AccentColor, WorkspaceMeta, WorkspaceRemoteMeta } from '../types'
import {
  buildCreatedWorkspaceMeta,
  buildUpdatedWorkspaceMeta,
  markWorkspaceSnapshotPendingIfNeeded,
  mergeRemoteWorkspaceMeta,
  normalizeAndCacheByosConfig,
  type CreateWorkspaceInput,
  type UpdateWorkspaceInput,
} from './workspacesMeta'
import {
  createWorkspaceStorageErrorMessage,
  ensurePublicWorkspaceInList,
  findPublicWorkspace,
  LOCAL_ACTIVE_WORKSPACE_KEY,
  readActiveWorkspaceId,
  readLocalWorkspaces,
  writeLocalWorkspaces,
} from './workspacesStorage'

export {
  collectPendingWorkspaceIds,
  hasWorkspaceRemoteMetaChanged,
  shouldMarkWorkspaceRemoteMetaPending,
} from './workspacesMeta'

function isSameByosConfig(a: ByosConfig, b: ByosConfig): boolean {
  return (
    a.mode === b.mode &&
    a.provider === b.provider &&
    a.gitlabUrl === b.gitlabUrl &&
    a.projectId === b.projectId &&
    a.branch === b.branch &&
    a.clientId === b.clientId &&
    a.s3Endpoint === b.s3Endpoint &&
    a.s3Region === b.s3Region &&
    a.s3Bucket === b.s3Bucket &&
    a.s3AccessKeyId === b.s3AccessKeyId &&
    a.s3SecretAccessKey === b.s3SecretAccessKey &&
    a.s3ForcePathStyle === b.s3ForcePathStyle &&
    a.s3PublicUrl === b.s3PublicUrl
  )
}

export interface CreateWorkspacesStoreOptions {
  snapshotStore: SnapshotStore
  imageStore: ImageStore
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
  const imageStore = options.imageStore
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

  const createWorkspace = async (
    input: CreateWorkspaceInput,
  ): Promise<WorkspaceMeta> => {
    if (restrictToPublic()) {
      throw createLocalizedError({
        en: 'Workspaces are disabled in this build',
        ja: 'このビルドでは Workspace 機能が制限されています',
      })
    }
    const current = workspaces()
    const newMeta = buildCreatedWorkspaceMeta(input, current)
    const nextList = [...current, newMeta]

    persistWorkspaceList(nextList)
    setWorkspaces(nextList)
    selectWorkspaceWithList(newMeta.id, nextList)
    return newMeta
  }

  const updateWorkspace = async (
    oldId: string,
    input: UpdateWorkspaceInput,
  ): Promise<WorkspaceMeta> => {
    const current = workspaces()
    const target = current.find((w) => w.id === oldId)
    if (!target) {
      throw createLocalizedError({
        en: 'Target workspace not found',
        ja: '対象の Workspace が見つかりません',
      })
    }

    const updatedMeta = buildUpdatedWorkspaceMeta(target, input, current)
    const newId = updatedMeta.id
    const nextByosConfig = resolveWorkspaceByosConfig(updatedMeta)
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

    await markWorkspaceSnapshotPendingIfNeeded({
      prev: target,
      next: updatedMeta,
      snapshotStore: options.snapshotStore,
      isRemoteWorkspaceAuthenticated: options.isRemoteWorkspaceAuthenticated,
    })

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

    await markWorkspaceSnapshotPendingIfNeeded({
      prev: target,
      next: updatedMeta,
      snapshotStore: options.snapshotStore,
      isRemoteWorkspaceAuthenticated: options.isRemoteWorkspaceAuthenticated,
    })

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

    const updated = mergeRemoteWorkspaceMeta(target, remoteMeta)
    if (!updated) return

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

  const activeByosConfig = createMemo<ByosConfig>(
    () =>
      resolveReusableS3Credentials(
        resolveWorkspaceByosConfig(activeWorkspace()),
      ),
    { equals: isSameByosConfig },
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
