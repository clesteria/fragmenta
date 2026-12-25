import {
  blobToBase64,
  buildImageFilePath,
  createLocalizedError,
  deduplicateIds,
  getNoteSummary,
  hydrateExportedNotes,
  normalizeDecks,
  serializeWorkspaceData,
  toExportedNotes,
  type ExportedNote,
} from '../domain'
import {
  RemoteConflictError,
  RemotePartialSyncError,
  type BatchCommitAction,
  type RemoteStorageProvider,
} from '../byos'
import {
  DEFAULT_IMAGE_CACHE_MAX_BYTES,
  IndexedDbImageStore,
  type ImageStore,
} from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import type {
  CreateNoteInput,
  Deck,
  Note,
  NoteColor,
  Tag,
  UpdateNoteInput,
  WorkspaceRemoteMeta,
} from '../types'
import type {
  SyncResult,
  SyncableNoteRepository,
  TransactionResult,
} from './noteRepository'
import {
  appendUniqueWarnings,
  applyBulkAddTag,
  applyBulkDeleteNotes,
  applyBulkRemoveTag,
  applyBulkUpdateColor,
  applyBulkUpdatePinned,
  applyCreateLinkedNote,
  applyCreateNote,
  applyDeleteNote,
  applyDeleteTags,
  applyRenameTag,
  applyUpdateNote,
  applyUpdateNoteOrders,
  collectReferencedImageIds,
  findOrphanedImageIds,
  rescueSnapshotNotes,
} from './noteOperations'

export type { SyncResult, TransactionResult }

export interface ByosNoteRepositoryOptions {
  snapshotKey: string
  snapshotStore: SnapshotStore
  remoteProvider: RemoteStorageProvider
  getToken: () => Promise<string | null>
  filePath?: string
  workspaceId?: string
  imageStore?: ImageStore
  userId?: string
  maxCacheBytes?: number
  getProtectedImageIds?: () => Promise<ReadonlySet<string>>
  getWorkspaceMeta?: () => WorkspaceRemoteMeta | undefined
  onRemoteWorkspaceMeta?: (meta: WorkspaceRemoteMeta) => void
}

/**
 * IndexedDB をローカルキャッシュ兼作業領域とし、変更をローカルに蓄積した上で
 * GitLab Commits API 等によりまとめてリモート同期する NoteRepository 実装。
 */
export class ByosNoteRepository implements SyncableNoteRepository {
  private readonly snapshotKey: string
  private readonly snapshotStore: SnapshotStore
  private readonly remoteProvider: RemoteStorageProvider
  private readonly getToken: () => Promise<string | null>
  private readonly filePath: string
  private readonly workspaceId: string
  private readonly imageStore: ImageStore
  private readonly userId: string
  private readonly maxCacheBytes: number
  private readonly getProtectedImageIds?: () => Promise<ReadonlySet<string>>
  private readonly getWorkspaceMeta?: () => WorkspaceRemoteMeta | undefined
  private readonly onRemoteWorkspaceMeta?: (meta: WorkspaceRemoteMeta) => void

  private currentRevision: string | null = null
  private currentEtag: string | null = null
  private pendingChanges = false
  private detectedRemoteEtag: string | null = null
  private hasDetectedRemoteUpdate = false
  private pendingRepairWarnings: string[] = []
  private localMutationGeneration = 0
  private pushQueue: Promise<void> = Promise.resolve()

  private resetRemoteUpdateDetection(): void {
    this.detectedRemoteEtag = null
    this.hasDetectedRemoteUpdate = false
  }

  consumeRepairWarnings(): string[] {
    const warnings = [...this.pendingRepairWarnings]
    this.pendingRepairWarnings = []
    return warnings
  }

  constructor(options: ByosNoteRepositoryOptions) {
    this.snapshotKey = options.snapshotKey
    this.snapshotStore = options.snapshotStore
    this.remoteProvider = options.remoteProvider
    this.getToken = options.getToken
    this.filePath = options.filePath ?? 'notes.json'
    this.workspaceId = options.workspaceId ?? 'default'
    this.imageStore = options.imageStore ?? new IndexedDbImageStore()
    this.userId = options.userId ?? 'byos-user'
    this.maxCacheBytes = options.maxCacheBytes ?? DEFAULT_IMAGE_CACHE_MAX_BYTES
    this.getProtectedImageIds = options.getProtectedImageIds
    this.getWorkspaceMeta = options.getWorkspaceMeta
    this.onRemoteWorkspaceMeta = options.onRemoteWorkspaceMeta
  }

  getRevision(): string | null {
    return this.currentRevision
  }

  hasPendingChanges(): boolean {
    return this.pendingChanges
  }

  /**
   * ワークスペースメタ情報などスナップショット外で未同期変更が保存された際、
   * メモリ上の未同期フラグと変更世代を同期させる。
   */
  markPendingChanges(): void {
    this.localMutationGeneration += 1
    this.pendingChanges = true
  }

  async loadFromLocalCache(): Promise<{
    notes: Note[]
    tags: Tag[]
    revision: string | null
    hasPendingChanges: boolean
  } | null> {
    const record = await this.snapshotStore.load(this.snapshotKey)
    if (!record) return null
    this.currentRevision = record.revision
    this.pendingChanges = Boolean(record.hasPendingChanges)
    if (record.workspace) {
      this.onRemoteWorkspaceMeta?.(record.workspace)
    }
    const rescued = rescueSnapshotNotes(record.notes, {
      defaultUserId: this.userId,
    })
    if (rescued.repaired) {
      await this.snapshotStore.save(this.snapshotKey, {
        ...record,
        notes: rescued.notes,
      })
    }
    if (rescued.warnings.length > 0) {
      appendUniqueWarnings(this.pendingRepairWarnings, rescued.warnings)
    }
    const hydrated = hydrateExportedNotes(rescued.notes)
    return {
      notes: hydrated.notes,
      tags: hydrated.tags,
      revision: record.revision,
      hasPendingChanges: this.pendingChanges,
    }
  }

  /**
   * リモートから最新データを取得し、変更があれば IndexedDB を更新する。
   * 未同期のローカル変更がある場合（hasPendingChanges === true）は上書きを抑止する。
   */
  async syncFromRemote(force = false): Promise<SyncResult> {
    if (this.pendingChanges) {
      const cached = await this.loadFromLocalCache()
      const record = await this.snapshotStore.load(this.snapshotKey)
      return {
        updated: false,
        notes: cached?.notes ?? [],
        tags: cached?.tags ?? [],
        decks: normalizeDecks(record?.decks ?? []),
        revision: this.currentRevision,
        hasPendingChanges: true,
      }
    }

    return this.pullAndOverwriteSnapshot(force)
  }

  /**
   * 未同期のローカル変更を破棄し、リモートから最新データを再取得してスナップショットを上書きする。
   * リモート取得に失敗した場合は既存のローカル変更と pendingChanges 状態を保持する。
   */
  async discardPendingChanges(): Promise<SyncResult> {
    return this.pullAndOverwriteSnapshot(true, {
      allowWorkspaceMetaOverwrite: true,
    })
  }

  /**
   * ローカルのキャッシュ・スナップショット・currentRevision・currentEtag を一切変更せず、
   * リモートに新しい更新があるかのみを読み取り専用で確認する。
   * 一度検知した後は、変更の保存または破棄まで再ダウンロードを抑止する。
   */
  async checkRemoteUpdate(): Promise<boolean> {
    if (this.hasDetectedRemoteUpdate) {
      return true
    }

    const token = await this.getToken()
    const pulled = await this.remoteProvider.pull({
      filePath: this.filePath,
      token,
      ifNoneMatch: this.detectedRemoteEtag ?? this.currentEtag,
    })

    if (pulled.notModified) {
      return false
    }

    this.detectedRemoteEtag = pulled.etag
    const hasUpdate = pulled.revision !== this.currentRevision
    if (hasUpdate) {
      this.hasDetectedRemoteUpdate = true
    }
    return hasUpdate
  }

  private async pullAndOverwriteSnapshot(
    force: boolean,
    options?: { allowWorkspaceMetaOverwrite?: boolean },
  ): Promise<SyncResult> {
    const token = await this.getToken()
    const pulled = await this.remoteProvider.pull({
      filePath: this.filePath,
      token,
      ifNoneMatch: force ? null : this.currentEtag,
    })

    if (
      pulled.notModified ||
      (!force &&
        pulled.revision !== null &&
        pulled.revision === this.currentRevision)
    ) {
      const cached = await this.loadFromLocalCache()
      if (cached) {
        if (pulled.etag) {
          this.currentEtag = pulled.etag
        }
        const record = await this.snapshotStore.load(this.snapshotKey)
        const hasPending = Boolean(record?.hasPendingChanges)
        if (
          pulled.workspace &&
          (options?.allowWorkspaceMetaOverwrite || !hasPending)
        ) {
          this.onRemoteWorkspaceMeta?.(pulled.workspace)
        }
        return {
          updated: false,
          notes: cached.notes,
          tags: cached.tags,
          decks: normalizeDecks(record?.decks ?? []),
          revision: this.currentRevision,
          hasPendingChanges: hasPending,
        }
      }
    }

    const previousRecord = await this.snapshotStore.load(this.snapshotKey)
    const rescued = rescueSnapshotNotes(pulled.notes, {
      defaultUserId: this.userId,
    })
    if (rescued.warnings.length > 0) {
      appendUniqueWarnings(this.pendingRepairWarnings, rescued.warnings)
    }
    const hydrated = hydrateExportedNotes(rescued.notes)
    const normalizedDecks = normalizeDecks(pulled.decks ?? [])
    const shouldOverwriteMeta =
      Boolean(options?.allowWorkspaceMetaOverwrite) ||
      !previousRecord?.hasPendingChanges
    const workspaceMeta = shouldOverwriteMeta
      ? (pulled.workspace ?? previousRecord?.workspace)
      : (previousRecord?.workspace ?? pulled.workspace)
    if (pulled.workspace && shouldOverwriteMeta) {
      this.onRemoteWorkspaceMeta?.(pulled.workspace)
    }
    const isRevisionChanged = pulled.revision !== this.currentRevision
    this.currentRevision = pulled.revision
    this.currentEtag = pulled.etag
    this.pendingChanges = false
    this.resetRemoteUpdateDetection()

    await this.snapshotStore.save(this.snapshotKey, {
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

    await this.rollbackStagedRemoteImages(previousRecord, rescued.notes, token)
    await this.cleanupOrphanedLocalImages(
      previousRecord?.notes ?? [],
      rescued.notes,
    )

    return {
      updated: isRevisionChanged || force,
      notes: hydrated.notes,
      tags: hydrated.tags,
      decks: normalizedDecks,
      revision: pulled.revision,
      hasPendingChanges: false,
    }
  }

  async getAllNotes(): Promise<Note[]> {
    const cached = await this.loadFromLocalCache()
    if (cached) {
      return cached.notes
    }
    const synced = await this.syncFromRemote(true)
    return synced.notes
  }

  async getAllTags(): Promise<Tag[]> {
    const cached = await this.loadFromLocalCache()
    if (cached) {
      return cached.tags
    }
    const synced = await this.syncFromRemote(true)
    return synced.tags
  }

  async getDecks(): Promise<Deck[]> {
    const record = await this.snapshotStore.load(this.snapshotKey)
    if (record) {
      return normalizeDecks(record.decks ?? [])
    }
    const synced = await this.syncFromRemote(true)
    return synced.decks ?? []
  }

  private async savePendingSnapshot(
    record: Awaited<ReturnType<SnapshotStore['load']>>,
    notes: ExportedNote[],
    decks: Deck[] = record?.decks ?? [],
  ): Promise<void> {
    const baseRev = record?.hasPendingChanges
      ? (record.baseRevision ?? record.revision)
      : (record?.revision ?? this.currentRevision)

    this.localMutationGeneration += 1
    this.pendingChanges = true
    await this.snapshotStore.save(this.snapshotKey, {
      notes,
      decks,
      syncedImageIds: record?.syncedImageIds,
      stagedRemoteImageIds: record?.stagedRemoteImageIds,
      pendingRemoteDeleteImageIds: record?.pendingRemoteDeleteImageIds,
      revision: this.currentRevision,
      baseRevision: baseRev,
      hasPendingChanges: true,
      workspace: record?.workspace,
      updatedAt: new Date().toISOString(),
    })
  }

  async saveDecks(decks: Deck[]): Promise<Deck[]> {
    const record = await this.snapshotStore.load(this.snapshotKey)
    const normalized = normalizeDecks(decks)
    await this.savePendingSnapshot(record, record?.notes ?? [], normalized)
    return normalized
  }

  async deleteTags(tagNames: string[]): Promise<void> {
    const record = await this.snapshotStore.load(this.snapshotKey)
    const result = applyDeleteTags(
      record?.notes ?? [],
      record?.decks ?? [],
      tagNames,
    )
    if (!result) return
    await this.savePendingSnapshot(record, result.notes, result.decks)
  }

  async renameTag(oldName: string, newName: string): Promise<void> {
    const record = await this.snapshotStore.load(this.snapshotKey)
    const result = applyRenameTag(
      record?.notes ?? [],
      record?.decks ?? [],
      oldName,
      newName,
    )
    if (!result) return
    await this.savePendingSnapshot(record, result.notes, result.decks)
  }

  /**
   * ローカル作業領域（IndexedDB）に変更を蓄積する。リモート通信は発生しない。
   */
  private async applyLocalMutation(
    mutate: (currentNotes: Note[], currentTags: Tag[]) => Note[],
  ): Promise<Extract<TransactionResult, { status: 'committed' }>> {
    const record = await this.snapshotStore.load(this.snapshotKey)
    const currentExported = record?.notes ?? []
    const currentHydrated = hydrateExportedNotes(currentExported)

    const nextNotes = mutate(currentHydrated.notes, currentHydrated.tags)
    const nextExported: ExportedNote[] = toExportedNotes(nextNotes)
    const nextHydrated = hydrateExportedNotes(nextExported)

    await this.savePendingSnapshot(record, nextExported)

    const orphanedIds = findOrphanedImageIds(currentExported, nextExported)
    if (orphanedIds.length > 0) {
      const protectedIds = this.getProtectedImageIds
        ? await this.getProtectedImageIds()
        : undefined
      for (const prevId of orphanedIds) {
        if (!protectedIds?.has(prevId)) {
          await this.imageStore.delete(prevId)
        }
      }
    }

    return {
      status: 'committed',
      notes: nextHydrated.notes,
      tags: nextHydrated.tags,
      revision: this.currentRevision,
    }
  }

  /**
   * IndexedDB に蓄積された未同期変更をリモートへ 1 コミットとして push する。
   * 1. リモートから最新データとリビジョンを pull
   * 2. baseRevision との競合チェック（不一致時は conflict を返却しローカル変更を保持）
   * 3. GitLab Commits API (commitBatch) で push
   * 4. 成功後に IndexedDB の hasPendingChanges を false に更新
   */
  async pushPendingChanges(options?: {
    forceOverwrite?: boolean
    commitMessage?: string
  }): Promise<TransactionResult> {
    const run = this.pushQueue.then(() =>
      this.executePushPendingChanges(options),
    )
    this.pushQueue = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }

  private async executePushPendingChanges(options?: {
    forceOverwrite?: boolean
    commitMessage?: string
  }): Promise<TransactionResult> {
    const token = await this.getToken()
    if (!token) {
      throw createLocalizedError({
        en: 'Sign in is required to sync',
        ja: '同期を行うにはログインが必要です',
      })
    }

    const pushGeneration = this.localMutationGeneration
    const record = await this.snapshotStore.load(this.snapshotKey)
    if (!record || !record.hasPendingChanges) {
      const synced = await this.syncFromRemote(true)
      return {
        status: 'committed',
        notes: synced.notes,
        tags: synced.tags,
        revision: synced.revision,
      }
    }

    const expectedBase =
      record.baseRevision !== undefined ? record.baseRevision : record.revision
    const pulled = await this.remoteProvider.pull({
      filePath: this.filePath,
      token,
    })
    const remoteHydrated = hydrateExportedNotes(pulled.notes)

    if (!options?.forceOverwrite && expectedBase !== pulled.revision) {
      return {
        status: 'conflict',
        remoteNotes: remoteHydrated.notes,
        remoteTags: remoteHydrated.tags,
        remoteDecks: normalizeDecks(pulled.decks ?? []),
        remoteRevision: pulled.revision,
      }
    }

    const workspaceMeta = this.getWorkspaceMeta?.()
    let deleteCandidateImageIds: string[] = []
    try {
      const actionType = pulled.revision === null ? 'create' : 'update'
      const actions: BatchCommitAction[] = [
        {
          action: actionType,
          filePath: this.filePath,
          content: serializeWorkspaceData(
            record.notes,
            record.decks ?? [],
            workspaceMeta,
          ),
          lastCommitId:
            this.remoteProvider.providerType === 's3'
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
        const blob = await this.imageStore.get(imageId)
        if (!blob) continue
        uploadCandidateImageIds.push(imageId)
        const base64 = await blobToBase64(blob)
        actions.push({
          action: 'create',
          filePath: buildImageFilePath(this.workspaceId, imageId),
          content: base64,
          encoding: 'base64',
        })
      }

      if (uploadCandidateImageIds.length > 0) {
        const latestForStage =
          (await this.snapshotStore.load(this.snapshotKey)) ?? record
        await this.snapshotStore.save(this.snapshotKey, {
          ...latestForStage,
          stagedRemoteImageIds: deduplicateIds([
            ...(latestForStage.stagedRemoteImageIds ?? []),
            ...uploadCandidateImageIds,
          ]),
        })
      }

      deleteCandidateImageIds = deduplicateIds([
        ...Array.from(remoteImageSet).filter((id) => !localImageSet.has(id)),
        ...(record.pendingRemoteDeleteImageIds ?? []).filter(
          (id) => !localImageSet.has(id) && !remoteImageSet.has(id),
        ),
      ])
      for (const remoteId of deleteCandidateImageIds) {
        actions.push({
          action: 'delete',
          filePath: buildImageFilePath(this.workspaceId, remoteId),
        })
      }

      const pushed = await this.remoteProvider.commitBatch({
        token,
        actions,
        commitMessage:
          options?.commitMessage ??
          `fragmenta: sync notes (${new Date().toISOString()})`,
      })

      const hasConcurrentLocalMutation =
        this.localMutationGeneration !== pushGeneration
      const latestRecord = hasConcurrentLocalMutation
        ? ((await this.snapshotStore.load(this.snapshotKey)) ?? record)
        : record

      this.currentRevision = pushed.revision
      this.currentEtag = pushed.etag
      this.pendingChanges = hasConcurrentLocalMutation
      this.resetRemoteUpdateDetection()

      await this.snapshotStore.save(this.snapshotKey, {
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
        status: 'committed',
        notes: hydrated.notes,
        tags: hydrated.tags,
        revision: pushed.revision,
      }
    } catch (error) {
      if (error instanceof RemotePartialSyncError) {
        const hasConcurrentLocalMutation =
          this.localMutationGeneration !== pushGeneration
        const latestRecord = hasConcurrentLocalMutation
          ? ((await this.snapshotStore.load(this.snapshotKey)) ?? record)
          : record
        this.currentRevision = error.updatedRevision
        this.currentEtag = error.updatedEtag
        this.pendingChanges = true
        await this.snapshotStore.save(this.snapshotKey, {
          notes: latestRecord.notes,
          decks: latestRecord.decks ?? [],
          syncedImageIds: latestRecord.syncedImageIds,
          stagedRemoteImageIds: [],
          pendingRemoteDeleteImageIds: deduplicateIds([
            ...(latestRecord.pendingRemoteDeleteImageIds ?? []),
            ...deleteCandidateImageIds,
          ]),
          revision: error.updatedRevision,
          baseRevision: error.updatedRevision,
          hasPendingChanges: true,
          workspace: latestRecord.workspace,
          updatedAt: new Date().toISOString(),
        })
        throw error
      }
      if (error instanceof RemoteConflictError) {
        const latest = await this.remoteProvider.pull({ token })
        const latestHydrated = hydrateExportedNotes(latest.notes)
        return {
          status: 'conflict',
          remoteNotes: latestHydrated.notes,
          remoteTags: latestHydrated.tags,
          remoteDecks: normalizeDecks(latest.decks ?? []),
          remoteRevision: latest.revision,
        }
      }
      throw error
    }
  }

  /**
   * ローカルの未同期変更を破棄し、リモートスナップショットで IndexedDB を上書き同期する。
   */
  async acceptRemoteSnapshot(
    remoteNotes: Note[],
    remoteRevision: string | null,
    remoteDecks?: Deck[],
  ): Promise<void> {
    const previousRecord = await this.snapshotStore.load(this.snapshotKey)
    const exported = toExportedNotes(remoteNotes)
    this.localMutationGeneration += 1
    this.currentRevision = remoteRevision
    this.currentEtag = remoteRevision
    this.pendingChanges = false
    this.resetRemoteUpdateDetection()
    await this.snapshotStore.save(this.snapshotKey, {
      notes: exported,
      decks: normalizeDecks(remoteDecks ?? []),
      syncedImageIds: collectReferencedImageIds(exported),
      stagedRemoteImageIds: [],
      pendingRemoteDeleteImageIds: [],
      revision: remoteRevision,
      baseRevision: remoteRevision,
      hasPendingChanges: false,
      workspace: previousRecord?.workspace,
      updatedAt: new Date().toISOString(),
    })

    const token = await this.getToken().catch(() => null)
    await this.rollbackStagedRemoteImages(previousRecord, exported, token)
    await this.cleanupOrphanedLocalImages(previousRecord?.notes ?? [], exported)
  }

  /**
   * 競合・部分失敗時にリモートへ先行アップロードされた未確定画像のうち、
   * 確定後のリモートデータから参照されていない画像をロールバック削除する（ベストエフォート）。
   */
  private async rollbackStagedRemoteImages(
    previousRecord: Awaited<ReturnType<SnapshotStore['load']>>,
    nextNotes: ExportedNote[],
    token: string | null,
  ): Promise<void> {
    const stagedIds = previousRecord?.stagedRemoteImageIds ?? []
    if (stagedIds.length === 0 || !token) return

    const referencedInNext = new Set(collectReferencedImageIds(nextNotes))
    const rollbackActions: BatchCommitAction[] = stagedIds
      .filter((id) => !referencedInNext.has(id))
      .map((id) => ({
        action: 'delete',
        filePath: buildImageFilePath(this.workspaceId, id),
      }))
    if (rollbackActions.length === 0) return

    try {
      await this.remoteProvider.commitBatch({
        token,
        actions: rollbackActions,
        commitMessage: 'fragmenta: rollback staged images on conflict/discard',
      })
    } catch {
      // リモートロールバック失敗時はローカル破棄・リモート優先解消を継続する
    }
  }

  /**
   * 上書き前のこのワークスペースのローカルスナップショットが参照していた画像のうち、
   * 上書き後のデータで参照されなくなった画像を ImageStore から削除する。
   */
  private async cleanupOrphanedLocalImages(
    previousNotes: ExportedNote[],
    nextNotes: ExportedNote[],
  ): Promise<void> {
    const orphanedIds = findOrphanedImageIds(previousNotes, nextNotes)
    if (orphanedIds.length === 0) return

    const protectedIds = this.getProtectedImageIds
      ? await this.getProtectedImageIds()
      : undefined
    for (const prevId of orphanedIds) {
      if (!protectedIds?.has(prevId)) {
        await this.imageStore.delete(prevId)
      }
    }
  }

  async commitCreateNote(
    input: CreateNoteInput,
    _baseRevision?: string | null,
    _options?: { forceOverwrite?: boolean },
  ): Promise<{ result: TransactionResult; createdId: string }> {
    const now = new Date().toISOString()
    const createdId = crypto.randomUUID()

    const result = await this.applyLocalMutation((currentNotes, currentTags) =>
      applyCreateNote(currentNotes, currentTags, input, {
        userId: this.userId,
        createdId,
        now,
        validateLinkTargets: true,
      }),
    )

    return { result, createdId }
  }

  async commitCreateLinkedNote(
    parentId: string,
    input: CreateNoteInput,
    _baseRevision?: string | null,
    _options?: { forceOverwrite?: boolean },
  ): Promise<{ result: TransactionResult; createdId: string }> {
    const now = new Date().toISOString()
    const createdId = crypto.randomUUID()

    const result = await this.applyLocalMutation((currentNotes, currentTags) =>
      applyCreateLinkedNote(currentNotes, currentTags, parentId, input, {
        userId: this.userId,
        createdId,
        now,
      }),
    )

    return { result, createdId }
  }

  async commitUpdateNote(
    id: string,
    input: UpdateNoteInput,
    _baseRevision?: string | null,
    _options?: { forceOverwrite?: boolean },
  ): Promise<TransactionResult> {
    const now = new Date().toISOString()

    return this.applyLocalMutation((currentNotes, currentTags) =>
      applyUpdateNote(currentNotes, currentTags, id, input, {
        userId: this.userId,
        now,
        validateLinkTargets: true,
      }),
    )
  }

  async commitDeleteNote(
    id: string,
    _baseRevision?: string | null,
    _options?: { forceOverwrite?: boolean },
  ): Promise<TransactionResult> {
    const now = new Date().toISOString()
    return this.applyLocalMutation((currentNotes) =>
      applyDeleteNote(currentNotes, id, now),
    )
  }

  async createNote(input: CreateNoteInput): Promise<Note> {
    const { result, createdId } = await this.commitCreateNote(input)
    if (result.status === 'conflict') {
      throw new RemoteConflictError()
    }
    const created = result.notes.find((n) => n.id === createdId)
    if (!created) {
      throw createLocalizedError({
        en: `Created card not found: ${getNoteSummary(input.content, 20)}`,
        ja: `作成した Card が見つかりません: ${getNoteSummary(input.content, 20)}`,
      })
    }
    return created
  }

  async updateNote(id: string, input: UpdateNoteInput): Promise<Note> {
    const result = await this.commitUpdateNote(id, input)
    if (result.status === 'conflict') {
      throw new RemoteConflictError()
    }
    const updated = result.notes.find((n) => n.id === id)
    if (!updated) {
      throw createLocalizedError({
        en: `Card not found: ${id}`,
        ja: `Card が見つかりません: ${id}`,
      })
    }
    return updated
  }

  async deleteNote(id: string): Promise<void> {
    const result = await this.commitDeleteNote(id)
    if (result.status === 'conflict') {
      throw new RemoteConflictError()
    }
  }

  async bulkAddTag(noteIds: string[], tagName: string): Promise<void> {
    if (noteIds.length === 0 || !tagName.trim()) return

    const now = new Date().toISOString()
    await this.applyLocalMutation((currentNotes, currentTags) =>
      applyBulkAddTag(currentNotes, currentTags, noteIds, tagName, {
        userId: this.userId,
        now,
      }),
    )
  }

  async bulkRemoveTag(noteIds: string[], tagName: string): Promise<void> {
    if (noteIds.length === 0 || !tagName.trim()) return

    const now = new Date().toISOString()
    await this.applyLocalMutation((currentNotes) =>
      applyBulkRemoveTag(currentNotes, noteIds, tagName, now),
    )
  }

  async bulkUpdateColor(noteIds: string[], color: NoteColor): Promise<void> {
    if (noteIds.length === 0) return

    const now = new Date().toISOString()
    await this.applyLocalMutation((currentNotes) =>
      applyBulkUpdateColor(currentNotes, noteIds, color, now),
    )
  }

  async bulkUpdatePinned(noteIds: string[], isPinned: boolean): Promise<void> {
    if (noteIds.length === 0) return

    await this.applyLocalMutation((currentNotes) =>
      applyBulkUpdatePinned(currentNotes, noteIds, isPinned),
    )
  }

  async bulkDeleteNotes(noteIds: string[]): Promise<void> {
    if (noteIds.length === 0) return
    const now = new Date().toISOString()
    await this.applyLocalMutation((currentNotes) =>
      applyBulkDeleteNotes(currentNotes, noteIds, now),
    )
  }

  async updateNoteOrders(
    updates: Array<{
      id: string
      sort_order?: number
      pinned_sort_order?: number
    }>,
  ): Promise<void> {
    if (updates.length === 0) return
    await this.applyLocalMutation((currentNotes) =>
      applyUpdateNoteOrders(currentNotes, updates),
    )
  }

  async getImageBlob(imageId: string): Promise<Blob | null> {
    const localBlob = await this.imageStore.get(imageId)
    if (localBlob) {
      return localBlob
    }

    const token = await this.getToken()
    const remoteBlob = await this.remoteProvider.pullBinaryFile({
      filePath: buildImageFilePath(this.workspaceId, imageId),
      token,
    })
    if (remoteBlob) {
      await this.imageStore.save(imageId, remoteBlob)
      if (this.imageStore.evictLru) {
        try {
          const protectedIds = new Set(
            this.getProtectedImageIds ? await this.getProtectedImageIds() : [],
          )
          protectedIds.add(imageId)
          await this.imageStore.evictLru({
            maxBytes: this.maxCacheBytes,
            protectedImageIds: protectedIds,
          })
        } catch {
          // キャッシュ退避失敗は画像取得自体を失敗させない
        }
      }
    }
    return remoteBlob
  }

  async restoreSnapshot(snapshot: {
    notes: Note[]
    decks?: Deck[]
    images?: Array<{ id: string; blob: Blob }>
  }): Promise<void> {
    if (snapshot.images) {
      for (const { id, blob } of snapshot.images) {
        await this.imageStore.save(id, blob)
      }
    }
    const record = await this.snapshotStore.load(this.snapshotKey)
    await this.savePendingSnapshot(
      record,
      toExportedNotes(snapshot.notes),
      snapshot.decks !== undefined
        ? normalizeDecks(snapshot.decks)
        : normalizeDecks(record?.decks ?? []),
    )
  }
}
