import {
  createRemoteStorageProvider,
  getByosSnapshotKey,
  getWorkspaceSyncFilePath,
  resolveWorkspaceByosConfig,
  type ByosConfig,
} from '../byos'
import {
  createLocalizedError,
  createRepositoryZipBlob,
  toExportedNotes,
  type ImportedData,
} from '../domain'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { Deck, Note, TagConfig, WorkspaceMeta } from '../types'
import { ByosNoteRepository } from './byosNoteRepository'
import {
  LocalNoteRepository,
  getLocalWorkspaceStorageKeys,
} from './localNoteRepository'
import type { NoteRepository } from './noteRepository'

const LOCAL_WORKSPACES_KEY = 'fragmenta_workspaces_v1'
const LOCAL_ACTIVE_WORKSPACE_KEY = 'fragmenta_active_workspace_v1'

export interface ExportRepositoryZipOptions {
  workspaces: readonly WorkspaceMeta[]
  activeWorkspaceId: string
  activeData: {
    notes: Note[]
    tagConfigs: TagConfig[]
    decks: Deck[]
  }
  getActiveImageBlob: (imageId: string) => Promise<Blob | null>
  byosConfig: ByosConfig
  snapshotStore: SnapshotStore
  imageStore: ImageStore
  getValidToken: () => Promise<string | null>
}

export interface RestoreImportedDataToLocalOptions {
  data: ImportedData
  imageStore: ImageStore
  storage?: Storage
}

export interface PushImportedDataToRemoteOptions {
  data: ImportedData
  byosConfig: ByosConfig
  snapshotStore: SnapshotStore
  imageStore: ImageStore
  getValidToken: () => Promise<string | null>
}

function createWorkspaceRepository(
  workspace: WorkspaceMeta,
  byosConfig: ByosConfig,
  snapshotStore: SnapshotStore,
  imageStore: ImageStore,
  getValidToken: () => Promise<string | null>,
): NoteRepository {
  if (byosConfig.mode === 'remote') {
    return new ByosNoteRepository({
      snapshotKey: getByosSnapshotKey(byosConfig, workspace.syncFilePath),
      snapshotStore,
      remoteProvider: createRemoteStorageProvider(byosConfig),
      getToken: getValidToken,
      filePath: workspace.syncFilePath,
      workspaceId: workspace.id,
      imageStore,
    })
  }
  return new LocalNoteRepository(workspace.id, imageStore)
}

/**
 * 全ワークスペースのデータと画像を収集し、リポジトリバックアップ用 ZIP Blob を生成する。
 */
export async function exportRepositoryZipBlob({
  workspaces,
  activeWorkspaceId,
  activeData,
  getActiveImageBlob,
  byosConfig,
  snapshotStore,
  imageStore,
  getValidToken,
}: ExportRepositoryZipOptions): Promise<Blob> {
  return createRepositoryZipBlob({
    workspaces: [...workspaces],
    loadWorkspaceData: async (ws) => {
      if (ws.id === activeWorkspaceId) {
        return {
          notes: toExportedNotes(activeData.notes),
          tagConfigs: activeData.tagConfigs,
          decks: activeData.decks,
        }
      }
      const wsConfig = ws.byosConfig
        ? resolveWorkspaceByosConfig(ws)
        : byosConfig
      const repo = createWorkspaceRepository(
        {
          ...ws,
          syncFilePath: getWorkspaceSyncFilePath(ws),
        },
        wsConfig,
        snapshotStore,
        imageStore,
        getValidToken,
      )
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
        return getActiveImageBlob(imageId)
      }
      const ws = workspaces.find((w) => w.id === wsId)
      if (!ws) return null
      return createWorkspaceRepository(
        ws,
        byosConfig,
        snapshotStore,
        imageStore,
        getValidToken,
      ).getImageBlob(imageId)
    },
  })
}

function readStoredLocalWorkspaces(storage: Storage): WorkspaceMeta[] {
  try {
    const raw = storage.getItem(LOCAL_WORKSPACES_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : null
    if (Array.isArray(parsed)) {
      return parsed as WorkspaceMeta[]
    }
  } catch {
    // 破損時は空配列として扱う
  }
  return []
}

/**
 * インポートデータをローカルストレージ（localStorage + IndexedDB 画像ストア）へ復元する。
 * 単一ワークスペースの場合は既存一覧へ upsert し、全リポジトリの場合は既存ローカルデータを置換する。
 */
export async function restoreImportedDataToLocal({
  data,
  imageStore,
  storage = localStorage,
}: RestoreImportedDataToLocalOptions): Promise<void> {
  if (data.kind === 'workspace') {
    const existingList = readStoredLocalWorkspaces(storage)
    const exists = existingList.some((w) => w.id === data.workspace.meta.id)
    const nextList = exists
      ? existingList.map((w) =>
          w.id === data.workspace.meta.id ? data.workspace.meta : w,
        )
      : [...existingList, data.workspace.meta]

    storage.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(nextList))
    storage.setItem(LOCAL_ACTIVE_WORKSPACE_KEY, data.workspace.meta.id)

    const repo = new LocalNoteRepository(data.workspace.meta.id, imageStore)
    await repo.restoreSnapshot({
      notes: data.workspace.notes,
      tagConfigs: data.workspace.tagConfigs,
      decks: data.workspace.decks ?? [],
      images: data.workspace.images,
    })
    return
  }

  const oldList = readStoredLocalWorkspaces(storage)
  for (const ws of oldList) {
    if (!ws?.id) continue
    const keys = getLocalWorkspaceStorageKeys(ws.id)
    storage.removeItem(keys.notesKey)
    storage.removeItem(keys.tagsKey)
    storage.removeItem(keys.tagConfigsKey)
    storage.removeItem(keys.decksKey)
  }

  const nextList = data.workspaces.map((w) => w.meta)
  storage.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(nextList))
  storage.setItem(LOCAL_ACTIVE_WORKSPACE_KEY, nextList[0].id)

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

/**
 * インポートデータをリモート BYOS ストレージへ反映し、次に選択すべきワークスペース ID を返す。
 */
export async function pushImportedDataToRemote({
  data,
  byosConfig,
  snapshotStore,
  imageStore,
  getValidToken,
}: PushImportedDataToRemoteOptions): Promise<string> {
  const token = await getValidToken()
  if (!token) {
    throw createLocalizedError({
      en: 'Authentication is required to apply data to remote storage',
      ja: '外部データストアへの反映には認証が必要です',
    })
  }
  const provider = createRemoteStorageProvider(byosConfig)
  const { pushWorkspaceBundlesToRemote } =
    await import('../byos/remoteMigration')
  const bundles = data.kind === 'workspace' ? [data.workspace] : data.workspaces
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

  return data.kind === 'workspace' ? data.workspace.meta.id : nextActiveId
}
