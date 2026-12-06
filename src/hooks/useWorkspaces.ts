import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  RemoteConflictError,
  createRemoteStorageProvider,
  getByosSnapshotKey,
  type BatchCommitAction,
  type ByosConfig,
  type RemoteStorageProvider,
} from '../byos'
import {
  buildImageFilePath,
  buildWorkspaceFilePath,
  generateWorkspaceId,
  normalizeWorkspaceDisplayPreferences,
  parseWorkspaceDataJson,
  serializeWorkspaceData,
  validateWorkspaceId,
} from '../domain'
import {
  SAMPLE_WORKSPACES,
  getLocalWorkspaceStorageKeys,
  getProtectedImageIds,
} from '../repositories'
import { removeSortPrefs, resolveSortScopeKey } from './useViewPreferences'
import { IndexedDbImageStore, type ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import type {
  NoteSortBy,
  WorkspaceIconKey,
  WorkspaceMeta,
  WorkspacesManifest,
} from '../types'

const LOCAL_WORKSPACES_KEY = 'fragmenta_workspaces_v1'
const LOCAL_ACTIVE_WORKSPACE_KEY = 'fragmenta_active_workspace_v1'
const BYOS_ACTIVE_WORKSPACE_KEY = 'fragmenta_byos_active_workspace_v1'
const MANIFEST_FILE_PATH = 'workspaces.json'

function createFallbackWorkspace(): WorkspaceMeta {
  return {
    id: 'default',
    name: 'デフォルト',
    syncFilePath: buildWorkspaceFilePath('default'),
    updatedAt: new Date().toISOString(),
  }
}

function readLocalWorkspaces(): WorkspaceMeta[] {
  const raw = localStorage.getItem(LOCAL_WORKSPACES_KEY)
  if (!raw) {
    localStorage.setItem(
      LOCAL_WORKSPACES_KEY,
      JSON.stringify(SAMPLE_WORKSPACES),
    )
    return SAMPLE_WORKSPACES
  }
  try {
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as WorkspaceMeta[]
    }
  } catch {
    // 破損時はサンプルデータで再初期化する
  }
  localStorage.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(SAMPLE_WORKSPACES))
  return SAMPLE_WORKSPACES
}

function writeLocalWorkspaces(list: WorkspaceMeta[]): void {
  localStorage.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(list))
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
 * BYOS モードにおいて、未同期変更（hasPendingChanges）を保持しているワークスペース ID 一覧を収集する。
 */
export async function collectPendingWorkspaceIds(
  workspaces: WorkspaceMeta[],
  byosConfig: ByosConfig,
  snapshotStore: SnapshotStore,
): Promise<string[]> {
  if (byosConfig.mode !== 'remote' || workspaces.length === 0) {
    return []
  }

  const results = await Promise.all(
    workspaces.map(async (ws) => {
      const key = getByosSnapshotKey(byosConfig, ws.syncFilePath)
      const record = await snapshotStore.load(key)
      return record?.hasPendingChanges ? ws.id : null
    }),
  )

  return results.filter((id): id is string => id !== null)
}

export async function pullWorkspacesManifest(options: {
  provider: RemoteStorageProvider
  getToken: () => Promise<string | null>
}): Promise<{
  exists: boolean
  revision: string | null
  workspaces: WorkspaceMeta[]
}> {
  const token = await options.getToken()
  const res = await options.provider.pullRawFile({
    filePath: MANIFEST_FILE_PATH,
    token,
  })

  if (!res.exists) {
    return {
      exists: false,
      revision: null,
      workspaces: [createFallbackWorkspace()],
    }
  }

  const parsed = JSON.parse(res.content) as Partial<WorkspacesManifest>
  const workspaces =
    Array.isArray(parsed.workspaces) && parsed.workspaces.length > 0
      ? parsed.workspaces
      : [createFallbackWorkspace()]

  return {
    exists: true,
    revision: res.revision,
    workspaces,
  }
}

export interface UseWorkspacesOptions {
  mode: 'local' | 'remote'
  byosConfig: ByosConfig
  isAuthenticated: boolean
  getToken: () => Promise<string | null>
  snapshotStore: SnapshotStore
  imageStore?: ImageStore
}

/**
 * ワークスペース一覧・選択・CRUD（ローカル / GitLab 同期）を管理するフック。
 */
export function useWorkspaces({
  mode,
  byosConfig,
  isAuthenticated,
  getToken,
  snapshotStore,
  imageStore = new IndexedDbImageStore(),
}: UseWorkspacesOptions) {
  const [workspaces, setWorkspaces] = useState<WorkspaceMeta[]>(() =>
    mode === 'local' ? readLocalWorkspaces() : [createFallbackWorkspace()],
  )
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(() => {
    if (mode === 'local') {
      const list = readLocalWorkspaces()
      return readActiveWorkspaceId(LOCAL_ACTIVE_WORKSPACE_KEY, list)
    }
    return localStorage.getItem(BYOS_ACTIVE_WORKSPACE_KEY) ?? 'default'
  })
  const [isLoadingWorkspaces, setIsLoadingWorkspaces] = useState(
    () => mode === 'remote',
  )
  const [workspaceError, setWorkspaceError] = useState<string | null>(null)
  const [workspaceConflict, setWorkspaceConflict] =
    useState<WorkspaceConflictState | null>(null)

  const manifestExistsRef = useRef(false)
  const manifestRevisionRef = useRef<string | null>(null)

  const provider = useMemo(
    () => (mode === 'remote' ? createRemoteStorageProvider(byosConfig) : null),
    [mode, byosConfig],
  )

  const selectWorkspace = useCallback(
    (id: string) => {
      const key =
        mode === 'local'
          ? LOCAL_ACTIVE_WORKSPACE_KEY
          : BYOS_ACTIVE_WORKSPACE_KEY
      localStorage.setItem(key, id)
      setActiveWorkspaceId(id)
    },
    [mode],
  )

  const reloadWorkspaces = useCallback(async () => {
    if (mode === 'local') {
      const list = readLocalWorkspaces()
      setWorkspaces(list)
      setActiveWorkspaceId(
        readActiveWorkspaceId(LOCAL_ACTIVE_WORKSPACE_KEY, list),
      )
      setWorkspaceError(null)
      setIsLoadingWorkspaces(false)
      return
    }

    if (!provider) {
      setIsLoadingWorkspaces(false)
      return
    }
    setIsLoadingWorkspaces(true)
    setWorkspaceError(null)
    try {
      const manifest = await pullWorkspacesManifest({
        provider,
        getToken,
      })
      manifestExistsRef.current = manifest.exists
      manifestRevisionRef.current = manifest.revision

      setWorkspaces(manifest.workspaces)
      setActiveWorkspaceId(
        readActiveWorkspaceId(BYOS_ACTIVE_WORKSPACE_KEY, manifest.workspaces),
      )
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'ワークスペース一覧の読み込みに失敗しました'
      setWorkspaceError(msg)
    } finally {
      setIsLoadingWorkspaces(false)
    }
  }, [mode, provider, getToken])

  useEffect(() => {
    if (mode === 'remote' && !isAuthenticated) {
      // 未認証（公開閲覧モード）でもマニフェスト取得を試みるためそのまま実行する
    }
    void reloadWorkspaces()
  }, [mode, isAuthenticated, reloadWorkspaces])

  const commitManifestBatch = useCallback(
    async (options: {
      operationLabel: string
      actions: BatchCommitAction[]
      commitMessage: string
      onCommitted: () => Promise<void> | void
    }) => {
      if (!provider || !isAuthenticated) {
        throw new Error('認証が必要です')
      }

      const runCommit = async (useLatestRevision: boolean) => {
        const token = await getToken()
        if (!token) {
          throw new Error('認証が必要です')
        }
        if (useLatestRevision) {
          const latest = await provider.pullRawFile({
            filePath: MANIFEST_FILE_PATH,
            token,
          })
          manifestExistsRef.current = latest.exists
          manifestRevisionRef.current = latest.revision
        }

        const resolvedActions = options.actions.map((act) =>
          act.filePath === MANIFEST_FILE_PATH
            ? {
                ...act,
                action: (manifestExistsRef.current
                  ? 'update'
                  : 'create') as BatchCommitAction['action'],
                lastCommitId: manifestExistsRef.current
                  ? manifestRevisionRef.current
                  : undefined,
              }
            : act,
        )

        const res = await provider.commitBatch({
          token,
          actions: resolvedActions,
          commitMessage: options.commitMessage,
        })
        manifestExistsRef.current = true
        manifestRevisionRef.current = res.revision
        await options.onCommitted()
        setWorkspaceConflict(null)
      }

      try {
        await runCommit(false)
      } catch (err) {
        if (err instanceof RemoteConflictError) {
          setWorkspaceConflict({
            operationLabel: options.operationLabel,
            forceOverwrite: async () => {
              await runCommit(true)
            },
          })
        }
        throw err
      }
    },
    [provider, isAuthenticated, getToken],
  )

  const acceptRemoteWorkspaceConflict = useCallback(async () => {
    setWorkspaceConflict(null)
    await reloadWorkspaces()
  }, [reloadWorkspaces])

  const overwriteWorkspaceConflict = useCallback(async () => {
    if (!workspaceConflict) return
    await workspaceConflict.forceOverwrite()
  }, [workspaceConflict])

  const createWorkspace = useCallback(
    async (input: {
      name: string
      id?: string
      icon?: WorkspaceIconKey
      showNoteDate?: boolean
      noteDateFormat?: string
      readOnlySortBy?: NoteSortBy
    }): Promise<WorkspaceMeta> => {
      const name = input.name.trim()
      if (!name) {
        throw new Error('ワークスペース名を入力してください')
      }

      const id = input.id?.trim() || generateWorkspaceId()
      const existingIds = workspaces.map((w) => w.id)
      const idError = validateWorkspaceId(id, existingIds)
      if (idError) {
        throw new Error(idError)
      }

      const displayPrefs = normalizeWorkspaceDisplayPreferences(input)
      const newMeta: WorkspaceMeta = {
        id,
        name,
        syncFilePath: buildWorkspaceFilePath(id),
        updatedAt: new Date().toISOString(),
        ...(input.icon && input.icon !== 'sticky-note'
          ? { icon: input.icon }
          : {}),
        ...displayPrefs,
      }
      const nextList = [...workspaces, newMeta]

      if (mode === 'local') {
        writeLocalWorkspaces(nextList)
        setWorkspaces(nextList)
        selectWorkspace(newMeta.id)
        return newMeta
      }

      if (!provider || !isAuthenticated) {
        throw new Error('ワークスペースの作成には認証が必要です')
      }

      const actions: BatchCommitAction[] = [
        {
          action: manifestExistsRef.current ? 'update' : 'create',
          filePath: MANIFEST_FILE_PATH,
          content: JSON.stringify({ workspaces: nextList }, null, 2),
          lastCommitId: manifestExistsRef.current
            ? manifestRevisionRef.current
            : undefined,
        },
        {
          action: 'create',
          filePath: newMeta.syncFilePath,
          content: serializeWorkspaceData([], []),
        },
      ]

      await commitManifestBatch({
        operationLabel: `ワークスペース「${name}」の作成`,
        actions,
        commitMessage: `chore: ワークスペース「${name}」を作成`,
        onCommitted: () => {
          setWorkspaces(nextList)
          selectWorkspace(newMeta.id)
        },
      })
      return newMeta
    },
    [
      workspaces,
      mode,
      provider,
      isAuthenticated,
      selectWorkspace,
      commitManifestBatch,
    ],
  )

  const updateWorkspace = useCallback(
    async (
      oldId: string,
      input: {
        name: string
        id: string
        icon?: WorkspaceIconKey
        showNoteDate?: boolean
        noteDateFormat?: string
        readOnlySortBy?: NoteSortBy
      },
    ): Promise<WorkspaceMeta> => {
      const target = workspaces.find((w) => w.id === oldId)
      if (!target) {
        throw new Error('対象のワークスペースが見つかりません')
      }

      const name = input.name.trim()
      if (!name) {
        throw new Error('ワークスペース名を入力してください')
      }

      const newId = input.id.trim()
      const existingIds = workspaces.map((w) => w.id)
      const idError = validateWorkspaceId(newId, existingIds, oldId)
      if (idError) {
        throw new Error(idError)
      }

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
      }
      const nextList = workspaces.map((w) => (w.id === oldId ? updatedMeta : w))
      const idChanged = oldId !== newId

      if (mode === 'local') {
        if (idChanged) {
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
          removeSortPrefs(resolveSortScopeKey('local', { id: oldId, syncFilePath: oldId }))
        }
        writeLocalWorkspaces(nextList)
        setWorkspaces(nextList)
        if (idChanged && activeWorkspaceId === oldId) {
          selectWorkspace(newId)
        }
        return updatedMeta
      }

      if (!provider || !isAuthenticated) {
        throw new Error('ワークスペースの編集には認証が必要です')
      }

      const actions: BatchCommitAction[] = [
        {
          action: manifestExistsRef.current ? 'update' : 'create',
          filePath: MANIFEST_FILE_PATH,
          content: JSON.stringify({ workspaces: nextList }, null, 2),
          lastCommitId: manifestExistsRef.current
            ? manifestRevisionRef.current
            : undefined,
        },
      ]

      if (idChanged) {
        const token = await getToken()
        if (!token) {
          throw new Error('ワークスペースの編集には認証が必要です')
        }
        const oldFile = await provider.pullRawFile({
          filePath: target.syncFilePath,
          token,
        })
        if (oldFile.exists) {
          actions.push({
            action: 'move',
            filePath: newPath,
            previousPath: target.syncFilePath,
          })
        } else {
          actions.push({
            action: 'create',
            filePath: newPath,
            content: serializeWorkspaceData([], []),
          })
        }
      }

      await commitManifestBatch({
        operationLabel: `ワークスペース「${name}」の更新`,
        actions,
        commitMessage: `chore: ワークスペース「${name}」を更新`,
        onCommitted: async () => {
          if (idChanged) {
            const oldSnapKey = getByosSnapshotKey(
              byosConfig,
              target.syncFilePath,
            )
            const newSnapKey = getByosSnapshotKey(byosConfig, newPath)
            const snap = await snapshotStore.load(oldSnapKey)
            if (snap) {
              await snapshotStore.save(newSnapKey, snap)
              await snapshotStore.clear(oldSnapKey)
            }
          }

          setWorkspaces(nextList)
          if (idChanged && activeWorkspaceId === oldId) {
            selectWorkspace(newId)
          }
        },
      })
      return updatedMeta
    },
    [
      workspaces,
      mode,
      activeWorkspaceId,
      selectWorkspace,
      provider,
      isAuthenticated,
      getToken,
      byosConfig,
      snapshotStore,
      commitManifestBatch,
    ],
  )

  const deleteWorkspace = useCallback(
    async (id: string): Promise<void> => {
      if (workspaces.length <= 1) {
        throw new Error('最後のワークスペースは削除できません')
      }
      const target = workspaces.find((w) => w.id === id)
      if (!target) {
        throw new Error('対象のワークスペースが見つかりません')
      }

      const nextList = workspaces.filter((w) => w.id !== id)

      if (mode === 'local') {
        const keys = getLocalWorkspaceStorageKeys(id)
        const candidateImageIds: string[] = []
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
        writeLocalWorkspaces(nextList)
        if (candidateImageIds.length > 0) {
          const nextActiveId =
            activeWorkspaceId === id ? nextList[0].id : activeWorkspaceId
          const protectedIds = await getProtectedImageIds({
            workspaces: nextList,
            activeWorkspaceId: nextActiveId,
            byosConfig,
            snapshotStore,
          })
          for (const imgId of new Set(candidateImageIds)) {
            if (!protectedIds.has(imgId)) {
              await imageStore.delete(imgId)
            }
          }
        }
        setWorkspaces(nextList)
        if (activeWorkspaceId === id) {
          selectWorkspace(nextList[0].id)
        }
        return
      }

      if (!provider || !isAuthenticated) {
        throw new Error('ワークスペースの削除には認証が必要です')
      }

      const token = await getToken()
      if (!token) {
        throw new Error('ワークスペースの削除には認証が必要です')
      }

      const remoteFile = await provider.pullRawFile({
        filePath: target.syncFilePath,
        token,
      })

      const actions: BatchCommitAction[] = [
        {
          action: manifestExistsRef.current ? 'update' : 'create',
          filePath: MANIFEST_FILE_PATH,
          content: JSON.stringify({ workspaces: nextList }, null, 2),
          lastCommitId: manifestExistsRef.current
            ? manifestRevisionRef.current
            : undefined,
        },
      ]

      const deletedImageIds: string[] = []
      if (remoteFile.exists) {
        actions.push({
          action: 'delete',
          filePath: target.syncFilePath,
        })
        try {
          const parsedData = parseWorkspaceDataJson(remoteFile.content)
          const seenImages = new Set<string>()
          for (const note of parsedData.notes) {
            if (note.image_id && !seenImages.has(note.image_id)) {
              seenImages.add(note.image_id)
              deletedImageIds.push(note.image_id)
              actions.push({
                action: 'delete',
                filePath: buildImageFilePath(id, note.image_id),
              })
            }
          }
        } catch {
          // 旧形式や破損時は JSON のみ削除
        }
      }

      await commitManifestBatch({
        operationLabel: `ワークスペース「${target.name}」の削除`,
        actions,
        commitMessage: `chore: ワークスペース「${target.name}」を削除`,
        onCommitted: async () => {
          await snapshotStore.clear(
            getByosSnapshotKey(byosConfig, target.syncFilePath),
          )
          removeSortPrefs(resolveSortScopeKey('remote', target))
          if (deletedImageIds.length > 0) {
            const nextActiveId =
              activeWorkspaceId === id ? nextList[0].id : activeWorkspaceId
            const protectedIds = await getProtectedImageIds({
              workspaces: nextList,
              activeWorkspaceId: nextActiveId,
              byosConfig,
              snapshotStore,
            })
            for (const imgId of deletedImageIds) {
              if (!protectedIds.has(imgId)) {
                await imageStore.delete(imgId)
              }
            }
          }
          setWorkspaces(nextList)
          if (activeWorkspaceId === id) {
            selectWorkspace(nextList[0].id)
          }
        },
      })
    },
    [
      workspaces,
      mode,
      activeWorkspaceId,
      selectWorkspace,
      provider,
      isAuthenticated,
      getToken,
      byosConfig,
      snapshotStore,
      imageStore,
      commitManifestBatch,
    ],
  )

  const activeWorkspace = useMemo(
    () =>
      workspaces.find((w) => w.id === activeWorkspaceId) ??
      workspaces[0] ??
      createFallbackWorkspace(),
    [workspaces, activeWorkspaceId],
  )

  return {
    workspaces,
    activeWorkspace,
    activeWorkspaceId: activeWorkspace.id,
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
  }
}
