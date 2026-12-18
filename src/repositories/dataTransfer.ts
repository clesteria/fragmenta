import {
  createRemoteStorageProvider,
  getByosSnapshotKey,
  getWorkspaceSyncFilePath,
  resolveWorkspaceByosConfig,
  sanitizeByosConfigForSave,
  type ByosConfig,
} from '../byos'
import { pushWorkspaceBundlesToRemote } from '../byos/remoteMigration'
import { createLocalizedError, type ImportedData } from '../domain'
import { buildWorkspaceJsonGzExport } from '../domain/export'
import {
  isGzipBuffer,
  parseImportedWorkspaceJson,
  parseImportedWorkspaceJsonGz,
} from '../domain/importData'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { Deck, Note, TagConfig, WorkspaceMeta } from '../types'
import { ByosNoteRepository } from './byosNoteRepository'
import { LocalNoteRepository } from './localNoteRepository'
import type { NoteRepository } from './noteRepository'

const LOCAL_WORKSPACES_KEY = 'fragmenta_workspaces_v1'
const LOCAL_ACTIVE_WORKSPACE_KEY = 'fragmenta_active_workspace_v1'

export {
  buildWorkspaceJsonGzExport,
  isGzipBuffer,
  parseImportedWorkspaceJson,
  parseImportedWorkspaceJsonGz,
}

export interface ExportAllWorkspacesOptions {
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

export interface ExportedWorkspaceFile {
  workspaceId: string
  blob: Blob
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
  storage?: Storage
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
 * 全ワークスペースのデータと画像を収集し、ワークスペースごとの .json.gz Blob を生成する。
 */
export async function exportAllWorkspacesJsonGz({
  workspaces,
  activeWorkspaceId,
  activeData,
  getActiveImageBlob,
  byosConfig,
  snapshotStore,
  imageStore,
  getValidToken,
}: ExportAllWorkspacesOptions): Promise<ExportedWorkspaceFile[]> {
  const results: ExportedWorkspaceFile[] = []

  for (const ws of workspaces) {
    if (ws.id === activeWorkspaceId) {
      const blob = await buildWorkspaceJsonGzExport({
        workspace: ws,
        notes: activeData.notes,
        tagConfigs: activeData.tagConfigs,
        decks: activeData.decks,
        getImageBlob: getActiveImageBlob,
      })
      results.push({ workspaceId: ws.id, blob })
      continue
    }

    const wsConfig = ws.byosConfig ? resolveWorkspaceByosConfig(ws) : byosConfig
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
    const blob = await buildWorkspaceJsonGzExport({
      workspace: ws,
      notes: wsNotes,
      tagConfigs: wsTagConfigs,
      decks: wsDecks,
      getImageBlob: (imageId) => repo.getImageBlob(imageId),
    })
    results.push({ workspaceId: ws.id, blob })
  }

  return results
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

function upsertWorkspaceMetaToStorage(
  storage: Storage,
  meta: WorkspaceMeta,
): void {
  const existingList = readStoredLocalWorkspaces(storage)
  const exists = existingList.some((w) => w.id === meta.id)
  const nextList = exists
    ? existingList.map((w) => (w.id === meta.id ? meta : w))
    : [...existingList, meta]

  storage.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(nextList))
  storage.setItem(LOCAL_ACTIVE_WORKSPACE_KEY, meta.id)
}

/**
 * インポートデータをローカルストレージ（localStorage + IndexedDB 画像ストア）へ復元する。
 * 既存ワークスペース一覧へ upsert する。
 */
export async function restoreImportedDataToLocal({
  data,
  imageStore,
  storage = localStorage,
}: RestoreImportedDataToLocalOptions): Promise<void> {
  upsertWorkspaceMetaToStorage(storage, data.workspace.meta)

  const repo = new LocalNoteRepository(data.workspace.meta.id, imageStore)
  await repo.restoreSnapshot({
    notes: data.workspace.notes,
    tagConfigs: data.workspace.tagConfigs,
    decks: data.workspace.decks ?? [],
    images: data.workspace.images,
  })
}

/**
 * インポートデータをリモート BYOS ストレージへ反映し、ワークスペース一覧へ登録して次に選択すべきワークスペース ID を返す。
 */
export async function pushImportedDataToRemote({
  data,
  byosConfig,
  snapshotStore,
  imageStore,
  getValidToken,
  storage = localStorage,
}: PushImportedDataToRemoteOptions): Promise<string> {
  const token = await getValidToken()
  if (!token) {
    throw createLocalizedError({
      en: 'Authentication is required to apply data to remote storage',
      ja: '外部データストアへの反映には認証が必要です',
    })
  }
  const provider = createRemoteStorageProvider(byosConfig)
  const bundles = [data.workspace]
  await pushWorkspaceBundlesToRemote({
    provider,
    token,
    config: byosConfig,
    snapshotStore,
    imageStore,
    bundles,
    mode: 'upsert_single',
  })

  upsertWorkspaceMetaToStorage(storage, {
    ...data.workspace.meta,
    byosConfig: sanitizeByosConfigForSave(byosConfig),
    remoteMetaSynced: true,
  })

  return data.workspace.meta.id
}
