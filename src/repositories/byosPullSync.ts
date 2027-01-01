import type { RemoteStorageProvider } from '../byos'
import {
  hydrateExportedNotes,
  normalizeDecks,
  toExportedNotes,
  type ExportedNote,
} from '../domain'
import type { SnapshotRecord, SnapshotStore } from '../storage/snapshotStore'
import type { Deck, Note, Tag, WorkspaceRemoteMeta } from '../types'
import {
  collectReferencedImageIds,
  rescueSnapshotNotes,
} from './noteOperations'
import type { SyncResult } from './noteRepository'

export function isSameWorkspaceRemoteMeta(
  a: WorkspaceRemoteMeta | undefined,
  b: WorkspaceRemoteMeta,
): boolean {
  if (!a) return false
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.icon === b.icon &&
    a.accent === b.accent &&
    a.showNoteDate === b.showNoteDate &&
    a.noteDateFormat === b.noteDateFormat &&
    a.focusNoteDateFormat === b.focusNoteDateFormat &&
    a.readOnlySortBy === b.readOnlySortBy
  )
}

export interface PullSyncStateUpdate {
  revision?: string | null
  etag?: string | null
  pendingChanges?: boolean
  resetRemoteUpdateDetection: boolean
}

export interface PullCleanupContext {
  previousRecord: SnapshotRecord | null
  nextNotes: ExportedNote[]
  token: string | null
}

export interface ExecutePullAndOverwriteSnapshotParams {
  snapshotKey: string
  snapshotStore: SnapshotStore
  remoteProvider: RemoteStorageProvider
  getToken: () => Promise<string | null>
  filePath: string
  userId: string
  currentRevision: string | null
  currentEtag: string | null
  force: boolean
  allowWorkspaceMetaOverwrite?: boolean
  loadFromLocalCache: (options?: { notifyWorkspaceMeta?: boolean }) => Promise<{
    notes: Note[]
    tags: Tag[]
    revision: string | null
    hasPendingChanges: boolean
  } | null>
  onRemoteWorkspaceMeta?: (meta: WorkspaceRemoteMeta) => void
}

export interface ExecutePullAndOverwriteSnapshotResult {
  result: SyncResult
  repairWarnings: string[]
  stateUpdate?: PullSyncStateUpdate
  cleanupContext?: PullCleanupContext
}

/**
 * リモートから最新スナップショットを取得し、キャッシュ再利用またはローカルスナップショット上書きを行う。
 * リポジトリの状態更新と画像ロールバック・孤立画像削除は戻り値を通じて呼び出し元へ委譲する。
 */
export async function executePullAndOverwriteSnapshot(
  params: ExecutePullAndOverwriteSnapshotParams,
): Promise<ExecutePullAndOverwriteSnapshotResult> {
  const token = await params.getToken()
  const pulled = await params.remoteProvider.pull({
    filePath: params.filePath,
    token,
    ifNoneMatch: params.force ? null : params.currentEtag,
  })

  if (
    pulled.notModified ||
    (!params.force &&
      pulled.revision !== null &&
      pulled.revision === params.currentRevision)
  ) {
    const cached = await params.loadFromLocalCache({
      notifyWorkspaceMeta: false,
    })
    if (cached) {
      const record = await params.snapshotStore.load(params.snapshotKey)
      const hasPending = Boolean(record?.hasPendingChanges)
      const shouldUseRemoteMeta =
        Boolean(pulled.workspace) &&
        (Boolean(params.allowWorkspaceMetaOverwrite) || !hasPending)
      if (shouldUseRemoteMeta && pulled.workspace) {
        if (
          record &&
          !isSameWorkspaceRemoteMeta(record.workspace, pulled.workspace)
        ) {
          await params.snapshotStore.save(params.snapshotKey, {
            ...record,
            workspace: pulled.workspace,
          })
        }
        params.onRemoteWorkspaceMeta?.(pulled.workspace)
      } else if (record?.workspace) {
        params.onRemoteWorkspaceMeta?.(record.workspace)
      }
      return {
        result: {
          updated: false,
          notes: cached.notes,
          tags: cached.tags,
          decks: normalizeDecks(record?.decks ?? []),
          revision: cached.revision,
          hasPendingChanges: hasPending,
        },
        repairWarnings: [],
        ...(pulled.etag
          ? {
              stateUpdate: {
                etag: pulled.etag,
                resetRemoteUpdateDetection: false,
              },
            }
          : {}),
      }
    }
  }

  const previousRecord = await params.snapshotStore.load(params.snapshotKey)
  const rescued = rescueSnapshotNotes(pulled.notes, {
    defaultUserId: params.userId,
  })
  const hydrated = hydrateExportedNotes(rescued.notes)
  const normalizedDecks = normalizeDecks(pulled.decks ?? [])
  const shouldOverwriteMeta =
    Boolean(params.allowWorkspaceMetaOverwrite) ||
    !previousRecord?.hasPendingChanges
  const workspaceMeta = shouldOverwriteMeta
    ? (pulled.workspace ?? previousRecord?.workspace)
    : (previousRecord?.workspace ?? pulled.workspace)
  if (pulled.workspace && shouldOverwriteMeta) {
    params.onRemoteWorkspaceMeta?.(pulled.workspace)
  }
  const isRevisionChanged = pulled.revision !== params.currentRevision

  await params.snapshotStore.save(params.snapshotKey, {
    notes: rescued.notes,
    decks: normalizedDecks,
    syncedImageIds: collectReferencedImageIds(rescued.notes),
    stagedRemoteImageIds: [],
    pendingRemoteDeleteImageIds: [],
    revision: pulled.revision,
    baseRevision: pulled.revision,
    hasPendingChanges: false,
    workspace: workspaceMeta,
    updatedAt: new Date().toISOString(),
  })

  return {
    result: {
      updated: isRevisionChanged || params.force,
      notes: hydrated.notes,
      tags: hydrated.tags,
      decks: normalizedDecks,
      revision: pulled.revision,
      hasPendingChanges: false,
    },
    repairWarnings: rescued.warnings,
    stateUpdate: {
      revision: pulled.revision,
      etag: pulled.etag,
      pendingChanges: false,
      resetRemoteUpdateDetection: true,
    },
    cleanupContext: {
      previousRecord,
      nextNotes: rescued.notes,
      token,
    },
  }
}

export interface ExecuteAcceptRemoteSnapshotParams {
  snapshotKey: string
  snapshotStore: SnapshotStore
  remoteNotes: Note[]
  remoteRevision: string | null
  remoteDecks?: Deck[]
}

export interface ExecuteAcceptRemoteSnapshotResult {
  stateUpdate: {
    revision: string | null
    etag: string | null
    pendingChanges: false
    resetRemoteUpdateDetection: true
  }
  cleanupContext: {
    previousRecord: SnapshotRecord | null
    nextNotes: ExportedNote[]
  }
}

/**
 * 既存の workspace メタを保持しつつ、リモートスナップショットでローカル IndexedDB を上書き保存する。
 * リポジトリの状態更新と画像ロールバック・孤立画像削除は戻り値を通じて呼び出し元へ委譲する。
 */
export async function executeAcceptRemoteSnapshot(
  params: ExecuteAcceptRemoteSnapshotParams,
): Promise<ExecuteAcceptRemoteSnapshotResult> {
  const previousRecord = await params.snapshotStore.load(params.snapshotKey)
  const exported = toExportedNotes(params.remoteNotes)

  await params.snapshotStore.save(params.snapshotKey, {
    notes: exported,
    decks: normalizeDecks(params.remoteDecks ?? []),
    syncedImageIds: collectReferencedImageIds(exported),
    stagedRemoteImageIds: [],
    pendingRemoteDeleteImageIds: [],
    revision: params.remoteRevision,
    baseRevision: params.remoteRevision,
    hasPendingChanges: false,
    workspace: previousRecord?.workspace,
    updatedAt: new Date().toISOString(),
  })

  return {
    stateUpdate: {
      revision: params.remoteRevision,
      etag: params.remoteRevision,
      pendingChanges: false,
      resetRemoteUpdateDetection: true,
    },
    cleanupContext: {
      previousRecord,
      nextNotes: exported,
    },
  }
}
