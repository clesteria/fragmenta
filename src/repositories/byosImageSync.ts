import type { BatchCommitAction, RemoteStorageProvider } from '../byos'
import { buildImageFilePath, type ExportedNote } from '../domain'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import {
  collectReferencedImageIds,
  findOrphanedImageIds,
} from './noteOperations'

export interface RollbackStagedRemoteImagesParams {
  remoteProvider: RemoteStorageProvider
  workspaceId: string
  previousRecord: Awaited<ReturnType<SnapshotStore['load']>>
  nextNotes: ExportedNote[]
  token: string | null
}

/**
 * 競合・部分失敗時にリモートへ先行アップロードされた未確定画像のうち、
 * 確定後のリモートデータから参照されていない画像をロールバック削除する（ベストエフォート）。
 */
export async function rollbackStagedRemoteImages(
  params: RollbackStagedRemoteImagesParams,
): Promise<void> {
  const stagedIds = params.previousRecord?.stagedRemoteImageIds ?? []
  if (stagedIds.length === 0 || !params.token) return

  const referencedInNext = new Set(collectReferencedImageIds(params.nextNotes))
  const rollbackActions: BatchCommitAction[] = stagedIds
    .filter((id) => !referencedInNext.has(id))
    .map((id) => ({
      action: 'delete',
      filePath: buildImageFilePath(params.workspaceId, id),
    }))
  if (rollbackActions.length === 0) return

  try {
    await params.remoteProvider.commitBatch({
      token: params.token,
      actions: rollbackActions,
      commitMessage: 'fragmenta: rollback staged images on conflict/discard',
    })
  } catch {
    // リモートロールバック失敗時はローカル破棄・リモート優先解消を継続する
  }
}

export interface CleanupOrphanedLocalImagesParams {
  imageStore: ImageStore
  previousNotes: ExportedNote[]
  nextNotes: ExportedNote[]
  getProtectedImageIds?: () => Promise<ReadonlySet<string>>
}

/**
 * 上書き前のワークスペースのローカルスナップショットが参照していた画像のうち、
 * 上書き後のデータで参照されなくなった画像を ImageStore から削除する。
 */
export async function cleanupOrphanedLocalImages(
  params: CleanupOrphanedLocalImagesParams,
): Promise<void> {
  const orphanedIds = findOrphanedImageIds(
    params.previousNotes,
    params.nextNotes,
  )
  if (orphanedIds.length === 0) return

  const protectedIds = params.getProtectedImageIds
    ? await params.getProtectedImageIds()
    : undefined
  for (const prevId of orphanedIds) {
    if (!protectedIds?.has(prevId)) {
      await params.imageStore.delete(prevId)
    }
  }
}

export interface FetchImageBlobWithCacheParams {
  imageId: string
  imageStore: ImageStore
  remoteProvider: RemoteStorageProvider
  getToken: () => Promise<string | null>
  workspaceId: string
  maxCacheBytes: number
  getProtectedImageIds?: () => Promise<ReadonlySet<string>>
}

/**
 * ローカル ImageStore を優先して画像を取得し、未キャッシュ時のみリモートから取得・保存して
 * 保護画像を考慮した LRU 退避を実行する。
 */
export async function fetchImageBlobWithCache(
  params: FetchImageBlobWithCacheParams,
): Promise<Blob | null> {
  const localBlob = await params.imageStore.get(params.imageId)
  if (localBlob) {
    return localBlob
  }

  const token = await params.getToken()
  const remoteBlob = await params.remoteProvider.pullBinaryFile({
    filePath: buildImageFilePath(params.workspaceId, params.imageId),
    token,
  })
  if (remoteBlob) {
    await params.imageStore.save(params.imageId, remoteBlob)
    if (params.imageStore.evictLru) {
      try {
        const protectedIds = new Set(
          params.getProtectedImageIds
            ? await params.getProtectedImageIds()
            : [],
        )
        protectedIds.add(params.imageId)
        await params.imageStore.evictLru({
          maxBytes: params.maxCacheBytes,
          protectedImageIds: protectedIds,
        })
      } catch {
        // キャッシュ退避失敗は画像取得自体を失敗させない
      }
    }
  }
  return remoteBlob
}
