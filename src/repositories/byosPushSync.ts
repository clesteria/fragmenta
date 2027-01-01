import {
  RemoteConflictError,
  RemotePartialSyncError,
  type BatchCommitAction,
  type RemoteStorageProvider,
} from '../byos'
import {
  blobToBase64,
  buildImageFilePath,
  createLocalizedError,
  deduplicateIds,
  hydrateExportedNotes,
  normalizeDecks,
  serializeWorkspaceData,
} from '../domain'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotRecord, SnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceRemoteMeta } from '../types'
import { collectReferencedImageIds } from './noteOperations'
import type { SyncResult, TransactionResult } from './noteRepository'

export interface PushPendingChangesStateUpdate {
  revision: string | null
  etag: string | null
  pendingChanges: boolean
  resetRemoteUpdateDetection: boolean
}

export interface ExecutePushPendingChangesResult {
  result: TransactionResult
  stateUpdate?: PushPendingChangesStateUpdate
}

export interface ExecutePushPendingChangesParams {
  snapshotKey: string
  snapshotStore: SnapshotStore
  remoteProvider: RemoteStorageProvider
  getToken: () => Promise<string | null>
  filePath: string
  workspaceId: string
  imageStore: ImageStore
  getWorkspaceMeta?: () => WorkspaceRemoteMeta | undefined
  getLocalMutationGeneration: () => number
  syncFromRemote: (force: boolean) => Promise<SyncResult>
  options?: {
    forceOverwrite?: boolean
    commitMessage?: string
  }
}

/**
 * Push 時にリモートから削除すべき画像 ID 一覧（重複排除済み）を構築する。
 */
export function buildDeleteCandidateImageIds(
  remoteImageSet: ReadonlySet<string>,
  localImageSet: ReadonlySet<string>,
  pendingRemoteDeleteImageIds?: readonly string[],
): string[] {
  return deduplicateIds([
    ...Array.from(remoteImageSet).filter((id) => !localImageSet.has(id)),
    ...(pendingRemoteDeleteImageIds ?? []).filter(
      (id) => !localImageSet.has(id) && !remoteImageSet.has(id),
    ),
  ])
}

/**
 * 部分失敗（RemotePartialSyncError）後にローカルへ保存するリカバリスナップショットを構築する。
 */
export function buildPartialSyncRecoverySnapshot(
  latestRecord: SnapshotRecord,
  deleteCandidateImageIds: readonly string[],
  updatedRevision: string | null,
  updatedAt: string,
): SnapshotRecord {
  return {
    notes: latestRecord.notes,
    decks: latestRecord.decks ?? [],
    syncedImageIds: latestRecord.syncedImageIds,
    stagedRemoteImageIds: [],
    pendingRemoteDeleteImageIds: deduplicateIds([
      ...(latestRecord.pendingRemoteDeleteImageIds ?? []),
      ...deleteCandidateImageIds,
    ]),
    revision: updatedRevision,
    baseRevision: updatedRevision,
    hasPendingChanges: true,
    workspace: latestRecord.workspace,
    updatedAt,
  }
}

/**
 * IndexedDB に蓄積された未同期変更をリモートへ 1 コミットとして push する実体処理。
 * リポジトリの状態フィールド（currentRevision 等）の更新は戻り値の stateUpdate または
 * 送出された RemotePartialSyncError を呼び出し元が受けて反映する。
 */
export async function executePushPendingChanges(
  params: ExecutePushPendingChangesParams,
): Promise<ExecutePushPendingChangesResult> {
  const token = await params.getToken()
  if (!token) {
    throw createLocalizedError({
      en: 'Sign in is required to sync',
      ja: '同期を行うにはログインが必要です',
    })
  }

  const pushGeneration = params.getLocalMutationGeneration()
  const record = await params.snapshotStore.load(params.snapshotKey)
  if (!record || !record.hasPendingChanges) {
    const synced = await params.syncFromRemote(true)
    return {
      result: {
        status: 'committed',
        notes: synced.notes,
        tags: synced.tags,
        revision: synced.revision,
      },
    }
  }

  const expectedBase =
    record.baseRevision !== undefined ? record.baseRevision : record.revision
  const pulled = await params.remoteProvider.pull({
    filePath: params.filePath,
    token,
  })
  const remoteHydrated = hydrateExportedNotes(pulled.notes)

  if (!params.options?.forceOverwrite && expectedBase !== pulled.revision) {
    return {
      result: {
        status: 'conflict',
        remoteNotes: remoteHydrated.notes,
        remoteTags: remoteHydrated.tags,
        remoteDecks: normalizeDecks(pulled.decks ?? []),
        remoteRevision: pulled.revision,
      },
    }
  }

  const workspaceMeta = params.getWorkspaceMeta?.()
  let deleteCandidateImageIds: string[] = []
  try {
    const actionType = pulled.revision === null ? 'create' : 'update'
    const actions: BatchCommitAction[] = [
      {
        action: actionType,
        filePath: params.filePath,
        content: serializeWorkspaceData(
          record.notes,
          record.decks ?? [],
          workspaceMeta,
        ),
        lastCommitId:
          params.remoteProvider.providerType === 's3'
            ? pulled.etag
            : pulled.revision,
      },
    ]

    const localImageIds = collectReferencedImageIds(record.notes)
    const localImageSet = new Set(localImageIds)
    const remoteImageSet = new Set(
      pulled.revision !== null
        ? collectReferencedImageIds(pulled.notes)
        : (record.syncedImageIds ?? []),
    )

    const uploadCandidateImageIds: string[] = []
    for (const imageId of localImageIds) {
      if (remoteImageSet.has(imageId)) continue
      const blob = await params.imageStore.get(imageId)
      if (!blob) continue
      uploadCandidateImageIds.push(imageId)
      const base64 = await blobToBase64(blob)
      actions.push({
        action: 'create',
        filePath: buildImageFilePath(params.workspaceId, imageId),
        content: base64,
        encoding: 'base64',
      })
    }

    if (uploadCandidateImageIds.length > 0) {
      const latestForStage =
        (await params.snapshotStore.load(params.snapshotKey)) ?? record
      await params.snapshotStore.save(params.snapshotKey, {
        ...latestForStage,
        stagedRemoteImageIds: deduplicateIds([
          ...(latestForStage.stagedRemoteImageIds ?? []),
          ...uploadCandidateImageIds,
        ]),
      })
    }

    deleteCandidateImageIds = buildDeleteCandidateImageIds(
      remoteImageSet,
      localImageSet,
      record.pendingRemoteDeleteImageIds,
    )
    for (const remoteId of deleteCandidateImageIds) {
      actions.push({
        action: 'delete',
        filePath: buildImageFilePath(params.workspaceId, remoteId),
      })
    }

    const pushed = await params.remoteProvider.commitBatch({
      token,
      actions,
      commitMessage:
        params.options?.commitMessage ??
        `fragmenta: sync notes (${new Date().toISOString()})`,
    })

    const hasConcurrentLocalMutation =
      params.getLocalMutationGeneration() !== pushGeneration
    const latestRecord = hasConcurrentLocalMutation
      ? ((await params.snapshotStore.load(params.snapshotKey)) ?? record)
      : record

    await params.snapshotStore.save(params.snapshotKey, {
      notes: latestRecord.notes,
      decks: latestRecord.decks ?? [],
      syncedImageIds: localImageIds,
      stagedRemoteImageIds: [],
      pendingRemoteDeleteImageIds: [],
      revision: pushed.revision,
      baseRevision: pushed.revision,
      hasPendingChanges: hasConcurrentLocalMutation,
      workspace: workspaceMeta ?? latestRecord.workspace,
      updatedAt: new Date().toISOString(),
    })

    const hydrated = hydrateExportedNotes(latestRecord.notes)
    return {
      result: {
        status: 'committed',
        notes: hydrated.notes,
        tags: hydrated.tags,
        revision: pushed.revision,
      },
      stateUpdate: {
        revision: pushed.revision,
        etag: pushed.etag,
        pendingChanges: hasConcurrentLocalMutation,
        resetRemoteUpdateDetection: true,
      },
    }
  } catch (error) {
    if (error instanceof RemotePartialSyncError) {
      const hasConcurrentLocalMutation =
        params.getLocalMutationGeneration() !== pushGeneration
      const latestRecord = hasConcurrentLocalMutation
        ? ((await params.snapshotStore.load(params.snapshotKey)) ?? record)
        : record
      await params.snapshotStore.save(
        params.snapshotKey,
        buildPartialSyncRecoverySnapshot(
          latestRecord,
          deleteCandidateImageIds,
          error.updatedRevision,
          new Date().toISOString(),
        ),
      )
      throw error
    }
    if (error instanceof RemoteConflictError) {
      const latest = await params.remoteProvider.pull({ token })
      const latestHydrated = hydrateExportedNotes(latest.notes)
      return {
        result: {
          status: 'conflict',
          remoteNotes: latestHydrated.notes,
          remoteTags: latestHydrated.tags,
          remoteDecks: normalizeDecks(latest.decks ?? []),
          remoteRevision: latest.revision,
        },
      }
    }
    throw error
  }
}
