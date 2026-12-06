import { useCallback, useMemo, useRef } from 'react'
import {
  createRemoteStorageProvider,
  getByosSnapshotKey,
  type ByosConfig,
} from '../byos'
import {
  ByosNoteRepository,
  LocalNoteRepository,
  getProtectedImageIds,
  type NoteRepository,
} from '../repositories'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'

export interface UseNoteRepositoryOptions {
  byosConfig: ByosConfig
  workspaces: readonly WorkspaceMeta[]
  activeWorkspace: WorkspaceMeta
  snapshotStore: SnapshotStore
  imageStore: ImageStore
  getValidToken: () => Promise<string | null>
}

/**
 * 現在の接続モード・アクティブワークスペースに応じた NoteRepository インスタンスをメモ化して返すフック。
 */
export function useNoteRepository({
  byosConfig,
  workspaces,
  activeWorkspace,
  snapshotStore,
  imageStore,
  getValidToken,
}: UseNoteRepositoryOptions): NoteRepository {
  const cacheContextRef = useRef({
    workspaces,
    activeWorkspaceId: activeWorkspace.id,
    byosConfig,
  })
  cacheContextRef.current = {
    workspaces,
    activeWorkspaceId: activeWorkspace.id,
    byosConfig,
  }

  const resolveProtectedImageIds = useCallback(async (): Promise<
    ReadonlySet<string>
  > => {
    const {
      workspaces: currentWorkspaces,
      activeWorkspaceId: currentActiveWorkspaceId,
      byosConfig: currentByosConfig,
    } = cacheContextRef.current

    return getProtectedImageIds({
      workspaces: currentWorkspaces,
      activeWorkspaceId: currentActiveWorkspaceId,
      byosConfig: currentByosConfig,
      snapshotStore,
    })
  }, [snapshotStore])

  return useMemo(() => {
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
        getProtectedImageIds: resolveProtectedImageIds,
      })
    }
    return new LocalNoteRepository(activeWorkspace.id, imageStore, {
      getProtectedImageIds: resolveProtectedImageIds,
    })
  }, [
    byosConfig,
    activeWorkspace.id,
    activeWorkspace.syncFilePath,
    snapshotStore,
    imageStore,
    getValidToken,
    resolveProtectedImageIds,
  ])
}
