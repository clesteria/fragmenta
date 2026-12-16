import {
  getByosSnapshotKey,
  getWorkspaceSyncFilePath,
  resolveWorkspaceByosConfig,
  type ByosConfig,
} from '../byos'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'
import { getLocalWorkspaceStorageKeys } from './localNoteRepository'

const LOCAL_WORKSPACES_STORAGE_KEY = 'fragmenta_workspaces_v1'

export interface GetProtectedImageIdsOptions {
  workspaces: readonly Pick<
    WorkspaceMeta,
    'id' | 'syncFilePath' | 'byosConfig'
  >[]
  activeWorkspaceId: string
  byosConfig?: ByosConfig
  snapshotStore: SnapshotStore
  /** テスト差し替え用の Storage 実装（省略時はグローバルの localStorage を使用） */
  storage?: Pick<Storage, 'getItem'> | null
}

function collectLocalStorageImageIds(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  protectedIds: Set<string>,
): void {
  if (!storage) return
  try {
    const rawWs = storage.getItem(LOCAL_WORKSPACES_STORAGE_KEY)
    if (!rawWs) return
    const parsed: unknown = JSON.parse(rawWs)
    if (!Array.isArray(parsed)) return

    for (const ws of parsed) {
      if (!ws || typeof ws !== 'object') continue
      const wsId = (ws as { id?: unknown }).id
      if (typeof wsId !== 'string') continue

      const rawNotes = storage.getItem(
        getLocalWorkspaceStorageKeys(wsId).notesKey,
      )
      if (!rawNotes) continue
      const localNotes: unknown = JSON.parse(rawNotes)
      if (!Array.isArray(localNotes)) continue

      for (const note of localNotes) {
        if (!note || typeof note !== 'object') continue
        const imageId = (note as { image_id?: unknown }).image_id
        if (typeof imageId === 'string' && imageId) {
          protectedIds.add(imageId)
        }
      }
    }
  } catch {
    // localStorage 読み取り失敗時はスキップ
  }
}

/**
 * ガベージコレクション等で削除してはいけない保護対象の添付画像 ID 集合を収集する。
 * ローカル全ワークスペースの localStorage と、BYOS スナップショット（現在選択中または未同期変更あり）を走査する。
 */
export async function getProtectedImageIds({
  workspaces,
  activeWorkspaceId,
  byosConfig,
  snapshotStore,
  storage = typeof localStorage !== 'undefined' ? localStorage : null,
}: GetProtectedImageIdsOptions): Promise<ReadonlySet<string>> {
  const protectedIds = new Set<string>()
  collectLocalStorageImageIds(storage, protectedIds)

  for (const ws of workspaces) {
    const wsConfig = ws.byosConfig ? resolveWorkspaceByosConfig(ws) : byosConfig
    if (!wsConfig || wsConfig.mode !== 'remote') continue
    const key = getByosSnapshotKey(wsConfig, getWorkspaceSyncFilePath(ws))
    const snap = await snapshotStore.load(key)
    if (!snap) continue

    const isCurrentWorkspace = ws.id === activeWorkspaceId
    if (isCurrentWorkspace || snap.hasPendingChanges) {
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
