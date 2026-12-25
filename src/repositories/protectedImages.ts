import {
  getByosSnapshotKey,
  getWorkspaceSyncFilePath,
  resolveWorkspaceByosConfig,
  type ByosConfig,
} from '../byos'
import type { ImageStore } from '../storage/imageStore'
import {
  getLocalSnapshotKey,
  type SnapshotStore,
} from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'

export interface GetProtectedImageIdsOptions {
  workspaces: readonly Pick<
    WorkspaceMeta,
    'id' | 'syncFilePath' | 'byosConfig'
  >[]
  activeWorkspaceId: string
  byosConfig?: ByosConfig
  snapshotStore: SnapshotStore
}

/**
 * ガベージコレクション等で削除してはいけない保護対象の添付画像 ID 集合を収集する。
 * ローカルワークスペースはリモート側にバックアップがないため常時保護対象とし、
 * BYOS ワークスペースは現在選択中または未同期変更あり（hasPendingChanges）のスナップショットのみ保護対象とする。
 */
export async function getProtectedImageIds({
  workspaces,
  activeWorkspaceId,
  byosConfig,
  snapshotStore,
}: GetProtectedImageIdsOptions): Promise<ReadonlySet<string>> {
  const protectedIds = new Set<string>()

  for (const ws of workspaces) {
    const wsConfig = ws.byosConfig ? resolveWorkspaceByosConfig(ws) : byosConfig
    const isRemote = wsConfig?.mode === 'remote'
    const key = isRemote
      ? getByosSnapshotKey(wsConfig, getWorkspaceSyncFilePath(ws))
      : getLocalSnapshotKey(ws.id)
    const snap = await snapshotStore.load(key)
    if (!snap) continue

    const isCurrentWorkspace = ws.id === activeWorkspaceId
    if (!isRemote || isCurrentWorkspace || snap.hasPendingChanges) {
      for (const note of snap.notes) {
        if (note.image_id) {
          protectedIds.add(note.image_id)
        }
      }
    }
  }

  return protectedIds
}

export interface CollectOrphanedImagesOptions extends GetProtectedImageIdsOptions {
  imageStore: ImageStore
}

/**
 * ImageStore に保存されている全画像のうち、どの保護対象（ローカル全ワークスペース・BYOS スナップショット）からも
 * 参照されていない孤立画像 Blob を削除し、削除した画像 ID 一覧を返す。
 */
export async function collectOrphanedImages({
  imageStore,
  ...protectedOptions
}: CollectOrphanedImagesOptions): Promise<string[]> {
  if (!imageStore.listIds) return []
  const storedIds = await imageStore.listIds()
  if (storedIds.length === 0) return []

  const protectedIds = await getProtectedImageIds(protectedOptions)
  const deletedIds: string[] = []
  for (const id of storedIds) {
    if (!protectedIds.has(id)) {
      await imageStore.delete(id)
      deletedIds.push(id)
    }
  }
  return deletedIds
}
