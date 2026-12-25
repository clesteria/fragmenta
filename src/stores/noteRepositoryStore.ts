import { createMemo, untrack, type Accessor } from 'solid-js'
import {
  createRemoteStorageProvider,
  getByosSnapshotKey,
  getWorkspaceSyncFilePath,
  type ByosConfig,
} from '../byos'
import { toWorkspaceRemoteMeta } from '../domain'
import {
  ByosNoteRepository,
  LocalNoteRepository,
  getProtectedImageIds,
  type NoteRepository,
} from '../repositories'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta, WorkspaceRemoteMeta } from '../types'

export interface CreateNoteRepositoryStoreOptions {
  byosConfig: Accessor<ByosConfig>
  workspaces: Accessor<readonly WorkspaceMeta[]>
  activeWorkspace: Accessor<WorkspaceMeta>
  snapshotStore: SnapshotStore
  imageStore: ImageStore
  getValidToken: () => Promise<string | null>
  onRemoteWorkspaceMeta?: (
    workspaceId: string,
    meta: WorkspaceRemoteMeta,
  ) => void
}

/**
 * 現在の接続モード・アクティブワークスペースに応じた NoteRepository インスタンスをメモ化して返す。
 */
export function createNoteRepositoryMemo(
  options: CreateNoteRepositoryStoreOptions,
): Accessor<NoteRepository> {
  const resolveProtectedImageIds = async (): Promise<ReadonlySet<string>> => {
    return getProtectedImageIds({
      workspaces: options.workspaces(),
      activeWorkspaceId: options.activeWorkspace().id,
      byosConfig: options.byosConfig(),
      snapshotStore: options.snapshotStore,
    })
  }

  const workspaceConnectionKey = createMemo(() => {
    const workspace = options.activeWorkspace()
    return `${workspace.id}\0${getWorkspaceSyncFilePath(workspace)}`
  })

  return createMemo(() => {
    const config = options.byosConfig()
    workspaceConnectionKey()
    const workspace = untrack(options.activeWorkspace)
    if (config.mode === 'remote') {
      const syncFilePath = getWorkspaceSyncFilePath(workspace)
      return new ByosNoteRepository({
        snapshotKey: getByosSnapshotKey(config, syncFilePath),
        snapshotStore: options.snapshotStore,
        remoteProvider: createRemoteStorageProvider(config),
        getToken: options.getValidToken,
        filePath: syncFilePath,
        workspaceId: workspace.id,
        imageStore: options.imageStore,
        getProtectedImageIds: resolveProtectedImageIds,
        getWorkspaceMeta: () =>
          toWorkspaceRemoteMeta(untrack(options.activeWorkspace)),
        onRemoteWorkspaceMeta: (meta) =>
          options.onRemoteWorkspaceMeta?.(workspace.id, meta),
      })
    }
    return new LocalNoteRepository(workspace.id, options.imageStore, {
      snapshotStore: options.snapshotStore,
      getProtectedImageIds: resolveProtectedImageIds,
    })
  })
}
