import { createEffect, createMemo, createSignal, type Accessor } from 'solid-js'
import {
  RemoteConflictError,
  createRemoteStorageProvider,
  getByosSnapshotKey,
  type BatchCommitAction,
  type ByosConfig,
  type RemoteStorageProvider,
} from '../byos'
import {
  DEFAULT_LOCALE,
  buildImageFilePath,
  buildWorkspaceFilePath,
  createLocalizedError,
  generateWorkspaceId,
  getLocalizedText,
  normalizeWorkspaceDisplayPreferences,
  parseWorkspaceDataJson,
  resolveLocalizedErrorMessage,
  resolveRuntimeLocale,
  serializeWorkspaceData,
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
  WorkspacesManifest,
} from '../types'

const LOCAL_WORKSPACES_KEY = 'fragmenta_workspaces_v1'
const LOCAL_ACTIVE_WORKSPACE_KEY = 'fragmenta_active_workspace_v1'
const BYOS_ACTIVE_WORKSPACE_KEY = 'fragmenta_byos_active_workspace_v1'
const MANIFEST_FILE_PATH = 'workspaces.json'

function createFallbackWorkspace(): WorkspaceMeta {
  return {
    id: 'default',
    name: 'Default',
    syncFilePath: buildWorkspaceFilePath('default'),
    updatedAt: new Date().toISOString(),
  }
}

function readLocalWorkspaces(): WorkspaceMeta[] {
  const raw = localStorage.getItem(LOCAL_WORKSPACES_KEY)
  if (!raw) {
    const initialWorkspaces = getSampleWorkspaces(resolveRuntimeLocale())
    localStorage.setItem(
      LOCAL_WORKSPACES_KEY,
      JSON.stringify(initialWorkspaces),
    )
    return initialWorkspaces
  }
  try {
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as WorkspaceMeta[]
    }
  } catch {
    // 破損時はサンプルデータで再初期化する
  }
  const fallbackWorkspaces = getSampleWorkspaces(resolveRuntimeLocale())
  localStorage.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(fallbackWorkspaces))
  return fallbackWorkspaces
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

export interface CreateWorkspacesStoreOptions {
  mode: Accessor<'local' | 'remote'>
  byosConfig: Accessor<ByosConfig>
  isAuthenticated: Accessor<boolean>
  getToken: () => Promise<string | null>
  snapshotStore: SnapshotStore
  imageStore?: ImageStore
  locale?: Accessor<Locale>
}

/**
 * ワークスペース一覧・選択・CRUD（ローカル / BYOS 同期）を管理するストア。
 */
export function createWorkspacesStore(options: CreateWorkspacesStoreOptions) {
  const imageStore = options.imageStore ?? new IndexedDbImageStore()
  const initialMode = options.mode()

  const [workspaces, setWorkspaces] = createSignal<WorkspaceMeta[]>(
    initialMode === 'local'
      ? readLocalWorkspaces()
      : [createFallbackWorkspace()],
  )
  const [activeWorkspaceId, setActiveWorkspaceId] = createSignal<string>(
    initialMode === 'local'
      ? readActiveWorkspaceId(LOCAL_ACTIVE_WORKSPACE_KEY, readLocalWorkspaces())
      : (localStorage.getItem(BYOS_ACTIVE_WORKSPACE_KEY) ?? 'default'),
  )
  const [isLoadingWorkspaces, setIsLoadingWorkspaces] = createSignal<boolean>(
    initialMode === 'remote',
  )
  const [workspaceError, setWorkspaceError] = createSignal<string | null>(null)
  const [workspaceConflict, setWorkspaceConflict] =
    createSignal<WorkspaceConflictState | null>(null)

  let manifestExists = false
  let manifestRevision: string | null = null

  const provider = createMemo(() =>
    options.mode() === 'remote'
      ? createRemoteStorageProvider(options.byosConfig())
      : null,
  )

  const selectWorkspace = (id: string) => {
    const key =
      options.mode() === 'local'
        ? LOCAL_ACTIVE_WORKSPACE_KEY
        : BYOS_ACTIVE_WORKSPACE_KEY
    localStorage.setItem(key, id)
    setActiveWorkspaceId(id)
  }

  const reloadWorkspaces = async () => {
    const mode = options.mode()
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

    const remoteProvider = provider()
    if (!remoteProvider) {
      setIsLoadingWorkspaces(false)
      return
    }
    setIsLoadingWorkspaces(true)
    setWorkspaceError(null)
    try {
      const manifest = await pullWorkspacesManifest({
        provider: remoteProvider,
        getToken: options.getToken,
      })
      manifestExists = manifest.exists
      manifestRevision = manifest.revision

      setWorkspaces(manifest.workspaces)
      setActiveWorkspaceId(
        readActiveWorkspaceId(BYOS_ACTIVE_WORKSPACE_KEY, manifest.workspaces),
      )
    } catch (err) {
      const msg = resolveLocalizedErrorMessage(
        err,
        options.locale?.() ?? DEFAULT_LOCALE,
        {
          en: 'Failed to load workspace list',
          ja: 'ワークスペース一覧の読み込みに失敗しました',
        },
      )
      setWorkspaceError(msg)
    } finally {
      setIsLoadingWorkspaces(false)
    }
  }

  createEffect(() => {
    // mode, isAuthenticated, provider 変化時に再読込する
    options.mode()
    options.isAuthenticated()
    provider()
    void reloadWorkspaces()
  })

  const commitManifestBatch = async (batchOptions: {
    operationLabel: string
    actions: BatchCommitAction[]
    commitMessage: string
    onCommitted: () => Promise<void> | void
  }) => {
    const remoteProvider = provider()
    if (!remoteProvider || !options.isAuthenticated()) {
      throw new Error('Authentication is required')
    }

    const runCommit = async (useLatestRevision: boolean) => {
      const token = await options.getToken()
      if (!token) {
        throw new Error('Authentication is required')
      }
      if (useLatestRevision) {
        const latest = await remoteProvider.pullRawFile({
          filePath: MANIFEST_FILE_PATH,
          token,
        })
        manifestExists = latest.exists
        manifestRevision = latest.revision
      }

      const resolvedActions = batchOptions.actions.map((act) =>
        act.filePath === MANIFEST_FILE_PATH
          ? {
              ...act,
              action: (manifestExists
                ? 'update'
                : 'create') as BatchCommitAction['action'],
              lastCommitId: manifestExists
                ? (manifestRevision ?? undefined)
                : undefined,
            }
          : act,
      )

      const res = await remoteProvider.commitBatch({
        token,
        actions: resolvedActions,
        commitMessage: batchOptions.commitMessage,
      })
      manifestExists = true
      manifestRevision = res.revision
      await batchOptions.onCommitted()
      setWorkspaceConflict(null)
    }

    try {
      await runCommit(false)
    } catch (err) {
      if (err instanceof RemoteConflictError) {
        setWorkspaceConflict({
          operationLabel: batchOptions.operationLabel,
          forceOverwrite: async () => {
            await runCommit(true)
          },
        })
      }
      throw err
    }
  }

  const acceptRemoteWorkspaceConflict = async () => {
    setWorkspaceConflict(null)
    await reloadWorkspaces()
  }

  const overwriteWorkspaceConflict = async () => {
    const conflict = workspaceConflict()
    if (!conflict) return
    await conflict.forceOverwrite()
  }

  const createWorkspace = async (input: {
    name: string
    id?: string
    icon?: WorkspaceIconKey
    showNoteDate?: boolean
    noteDateFormat?: string
    readOnlySortBy?: NoteSortBy
  }): Promise<WorkspaceMeta> => {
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
    const idErrorEn = validateWorkspaceId(id, existingIds, undefined, 'en')
    if (idErrorEn) {
      const idErrorJa =
        validateWorkspaceId(id, existingIds, undefined, 'ja') ?? idErrorEn
      throw createLocalizedError({ en: idErrorEn, ja: idErrorJa })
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
    const nextList = [...current, newMeta]

    if (options.mode() === 'local') {
      writeLocalWorkspaces(nextList)
      setWorkspaces(nextList)
      selectWorkspace(newMeta.id)
      return newMeta
    }

    const remoteProvider = provider()
    if (!remoteProvider || !options.isAuthenticated()) {
      throw createLocalizedError({
        en: 'Authentication is required to create a workspace',
        ja: 'ワークスペースの作成には認証が必要です',
      })
    }

    const actions: BatchCommitAction[] = [
      {
        action: manifestExists ? 'update' : 'create',
        filePath: MANIFEST_FILE_PATH,
        content: JSON.stringify({ workspaces: nextList }, null, 2),
        lastCommitId: manifestExists
          ? (manifestRevision ?? undefined)
          : undefined,
      },
      {
        action: 'create',
        filePath: newMeta.syncFilePath,
        content: serializeWorkspaceData([], []),
      },
    ]

    await commitManifestBatch({
      operationLabel: getLocalizedText(options.locale?.() ?? DEFAULT_LOCALE, {
        en: `Create workspace "${name}"`,
        ja: `ワークスペース「${name}」の作成`,
      }),
      actions,
      commitMessage: `chore: create workspace "${name}"`,
      onCommitted: () => {
        setWorkspaces(nextList)
        selectWorkspace(newMeta.id)
      },
    })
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
      readOnlySortBy?: NoteSortBy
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
    const nextList = current.map((w) => (w.id === oldId ? updatedMeta : w))
    const idChanged = oldId !== newId

    if (options.mode() === 'local') {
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
        removeSortPrefs(
          resolveSortScopeKey('local', { id: oldId, syncFilePath: oldId }),
        )
      }
      writeLocalWorkspaces(nextList)
      setWorkspaces(nextList)
      if (idChanged && activeWorkspaceId() === oldId) {
        selectWorkspace(newId)
      }
      return updatedMeta
    }

    const remoteProvider = provider()
    if (!remoteProvider || !options.isAuthenticated()) {
      throw createLocalizedError({
        en: 'Authentication is required to edit a workspace',
        ja: 'ワークスペースの編集には認証が必要です',
      })
    }

    const actions: BatchCommitAction[] = [
      {
        action: manifestExists ? 'update' : 'create',
        filePath: MANIFEST_FILE_PATH,
        content: JSON.stringify({ workspaces: nextList }, null, 2),
        lastCommitId: manifestExists
          ? (manifestRevision ?? undefined)
          : undefined,
      },
    ]

    if (idChanged) {
      const token = await options.getToken()
      if (!token) {
        throw createLocalizedError({
          en: 'Authentication is required to edit a workspace',
          ja: 'ワークスペースの編集には認証が必要です',
        })
      }
      const oldFile = await remoteProvider.pullRawFile({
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

    const config = options.byosConfig()
    await commitManifestBatch({
      operationLabel: getLocalizedText(options.locale?.() ?? DEFAULT_LOCALE, {
        en: `Update workspace "${name}"`,
        ja: `ワークスペース「${name}」の更新`,
      }),
      actions,
      commitMessage: `chore: update workspace "${name}"`,
      onCommitted: async () => {
        if (idChanged) {
          const oldSnapKey = getByosSnapshotKey(config, target.syncFilePath)
          const newSnapKey = getByosSnapshotKey(config, newPath)
          const snap = await options.snapshotStore.load(oldSnapKey)
          if (snap) {
            await options.snapshotStore.save(newSnapKey, snap)
            await options.snapshotStore.clear(oldSnapKey)
          }
        }

        setWorkspaces(nextList)
        if (idChanged && activeWorkspaceId() === oldId) {
          selectWorkspace(newId)
        }
      },
    })
    return updatedMeta
  }

  const deleteWorkspace = async (id: string): Promise<void> => {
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
    const config = options.byosConfig()

    if (options.mode() === 'local') {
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
          activeWorkspaceId() === id ? nextList[0].id : activeWorkspaceId()
        const protectedIds = await getProtectedImageIds({
          workspaces: nextList,
          activeWorkspaceId: nextActiveId,
          byosConfig: config,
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
      return
    }

    const remoteProvider = provider()
    if (!remoteProvider || !options.isAuthenticated()) {
      throw createLocalizedError({
        en: 'Authentication is required to delete a workspace',
        ja: 'ワークスペースの削除には認証が必要です',
      })
    }

    const token = await options.getToken()
    if (!token) {
      throw createLocalizedError({
        en: 'Authentication is required to delete a workspace',
        ja: 'ワークスペースの削除には認証が必要です',
      })
    }

    const remoteFile = await remoteProvider.pullRawFile({
      filePath: target.syncFilePath,
      token,
    })

    const actions: BatchCommitAction[] = [
      {
        action: manifestExists ? 'update' : 'create',
        filePath: MANIFEST_FILE_PATH,
        content: JSON.stringify({ workspaces: nextList }, null, 2),
        lastCommitId: manifestExists
          ? (manifestRevision ?? undefined)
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
      operationLabel: getLocalizedText(options.locale?.() ?? DEFAULT_LOCALE, {
        en: `Delete workspace "${target.name}"`,
        ja: `ワークスペース「${target.name}」の削除`,
      }),
      actions,
      commitMessage: `chore: delete workspace "${target.name}"`,
      onCommitted: async () => {
        await options.snapshotStore.clear(
          getByosSnapshotKey(config, target.syncFilePath),
        )
        removeSortPrefs(resolveSortScopeKey('remote', target))
        if (deletedImageIds.length > 0) {
          const nextActiveId =
            activeWorkspaceId() === id ? nextList[0].id : activeWorkspaceId()
          const protectedIds = await getProtectedImageIds({
            workspaces: nextList,
            activeWorkspaceId: nextActiveId,
            byosConfig: config,
            snapshotStore: options.snapshotStore,
          })
          for (const imgId of deletedImageIds) {
            if (!protectedIds.has(imgId)) {
              await imageStore.delete(imgId)
            }
          }
        }
        setWorkspaces(nextList)
        if (activeWorkspaceId() === id) {
          selectWorkspace(nextList[0].id)
        }
      },
    })
  }

  const activeWorkspace = createMemo(
    () =>
      workspaces().find((w) => w.id === activeWorkspaceId()) ??
      workspaces()[0] ??
      createFallbackWorkspace(),
  )

  return {
    workspaces,
    activeWorkspace,
    activeWorkspaceId: () => activeWorkspace().id,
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

export type WorkspacesStore = ReturnType<typeof createWorkspacesStore>
