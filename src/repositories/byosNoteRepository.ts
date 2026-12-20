import {
  blobToBase64,
  buildImageFilePath,
  cleanupTagFromDecks,
  createLocalizedError,
  deduplicateIds,
  deleteNotesAndCleanLinks,
  getNextMinSortOrder,
  getNoteSummary,
  hydrateExportedNotes,
  normalizeDecks,
  normalizeTagConfigs,
  relinkNotesOnDelete,
  removeTagConfigs,
  renameTagConfig,
  replaceTagInDecks,
  rescueStoredNotes,
  serializeWorkspaceData,
  toExportedNotes,
  validateNoteContent,
  wouldCreateCycle,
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
  TagConfig,
  UpdateNoteInput,
  WorkspaceRemoteMeta,
} from '../types'
import type { NoteRepository } from './noteRepository'

export type TransactionResult =
  | {
      status: 'committed'
      notes: Note[]
      tags: Tag[]
      tagConfigs?: TagConfig[]
      decks?: Deck[]
      revision: string | null
    }
  | {
      status: 'conflict'
      remoteNotes: Note[]
      remoteTags: Tag[]
      remoteRevision: string | null
    }

export interface SyncResult {
  updated: boolean
  notes: Note[]
  tags: Tag[]
  tagConfigs?: TagConfig[]
  decks?: Deck[]
  revision: string | null
  hasPendingChanges: boolean
}

function buildTagsForNote(
  tagNames: string[] | undefined,
  existingTags: Tag[],
  userId: string,
): Tag[] {
  if (!tagNames) return []
  const byName = new Map(existingTags.map((t) => [t.name.toLowerCase(), t]))
  const resolved: Tag[] = []
  const seen = new Set<string>()

  for (const rawName of tagNames) {
    const name = rawName.trim()
    if (!name) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)

    const existing = byName.get(key)
    resolved.push(
      existing ?? {
        id: `tag:${key}`,
        user_id: userId,
        name,
      },
    )
  }
  return resolved
}

function collectReferencedImageIds(
  notes: Array<{ image_id?: string | null }>,
): string[] {
  const seen = new Set<string>()
  for (const n of notes) {
    if (typeof n.image_id === 'string' && n.image_id.length > 0) {
      seen.add(n.image_id)
    }
  }
  return Array.from(seen)
}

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
export class ByosNoteRepository implements NoteRepository {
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

  private pushRepairWarnings(warnings: string[]): void {
    for (const msg of warnings) {
      if (!this.pendingRepairWarnings.includes(msg)) {
        this.pendingRepairWarnings.push(msg)
      }
    }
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
    const rescued = rescueStoredNotes<ExportedNote>(record.notes, {
      defaultUserId: this.userId,
      mode: 'exported',
    })
    if (rescued.repaired) {
      await this.snapshotStore.save(this.snapshotKey, {
        ...record,
        notes: rescued.notes,
      })
    }
    if (rescued.warnings.length > 0) {
      this.pushRepairWarnings(rescued.warnings)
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
        tagConfigs: normalizeTagConfigs(record?.tagConfigs ?? []),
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
          tagConfigs: normalizeTagConfigs(record?.tagConfigs ?? []),
          decks: normalizeDecks(record?.decks ?? []),
          revision: this.currentRevision,
          hasPendingChanges: hasPending,
        }
      }
    }

    const previousRecord = await this.snapshotStore.load(this.snapshotKey)
    const rescued = rescueStoredNotes<ExportedNote>(pulled.notes, {
      defaultUserId: this.userId,
      mode: 'exported',
    })
    if (rescued.warnings.length > 0) {
      this.pushRepairWarnings(rescued.warnings)
    }
    const hydrated = hydrateExportedNotes(rescued.notes)
    const normalizedTagConfigs = normalizeTagConfigs(pulled.tagConfigs)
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
      tagConfigs: normalizedTagConfigs,
      decks: normalizedDecks,
      syncedImageIds: collectReferencedImageIds(rescued.notes),
      stagedRemoteImageIds: [],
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
      tagConfigs: normalizedTagConfigs,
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

  async getTagConfigs(): Promise<TagConfig[]> {
    const record = await this.snapshotStore.load(this.snapshotKey)
    if (record) {
      return normalizeTagConfigs(record.tagConfigs ?? [])
    }
    const synced = await this.syncFromRemote(true)
    return synced.tagConfigs ?? []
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
    tagConfigs: TagConfig[],
    decks: Deck[] = record?.decks ?? [],
  ): Promise<void> {
    const baseRev = record?.hasPendingChanges
      ? (record.baseRevision ?? record.revision)
      : (record?.revision ?? this.currentRevision)

    this.localMutationGeneration += 1
    this.pendingChanges = true
    await this.snapshotStore.save(this.snapshotKey, {
      notes,
      tagConfigs,
      decks,
      syncedImageIds: record?.syncedImageIds,
      stagedRemoteImageIds: record?.stagedRemoteImageIds,
      revision: this.currentRevision,
      baseRevision: baseRev,
      hasPendingChanges: true,
      workspace: record?.workspace,
      updatedAt: new Date().toISOString(),
    })
  }

  async saveTagConfigs(configs: TagConfig[]): Promise<TagConfig[]> {
    const record = await this.snapshotStore.load(this.snapshotKey)
    const normalized = normalizeTagConfigs(configs)
    await this.savePendingSnapshot(record, record?.notes ?? [], normalized)
    return normalized
  }

  async saveDecks(decks: Deck[]): Promise<Deck[]> {
    const record = await this.snapshotStore.load(this.snapshotKey)
    const normalized = normalizeDecks(decks)
    await this.savePendingSnapshot(
      record,
      record?.notes ?? [],
      record?.tagConfigs ?? [],
      normalized,
    )
    return normalized
  }

  async deleteTags(tagNames: string[]): Promise<void> {
    const targetKeys = new Set(
      tagNames.map((n) => n.trim().toLowerCase()).filter(Boolean),
    )
    if (targetKeys.size === 0) return

    const record = await this.snapshotStore.load(this.snapshotKey)
    const currentHydrated = hydrateExportedNotes(record?.notes ?? [])
    const nextNotes = currentHydrated.notes.map((n) => ({
      ...n,
      tags: n.tags.filter((t) => !targetKeys.has(t.name.trim().toLowerCase())),
    }))
    const nextTagConfigs = removeTagConfigs(record?.tagConfigs ?? [], tagNames)
    const nextDecks = cleanupTagFromDecks(record?.decks ?? [], tagNames)
    await this.savePendingSnapshot(
      record,
      toExportedNotes(nextNotes),
      nextTagConfigs,
      nextDecks,
    )
  }

  async renameTag(oldName: string, newName: string): Promise<void> {
    const trimmedOld = oldName.trim()
    const trimmedNew = newName.trim()
    if (!trimmedOld || !trimmedNew || trimmedOld === trimmedNew) return

    const oldKey = trimmedOld.toLowerCase()
    const newKey = trimmedNew.toLowerCase()
    const record = await this.snapshotStore.load(this.snapshotKey)
    const currentHydrated = hydrateExportedNotes(record?.notes ?? [])
    const sourceTag = currentHydrated.tags.find(
      (t) => t.name.trim().toLowerCase() === oldKey,
    )
    if (!sourceTag) return

    const targetTag = currentHydrated.tags.find(
      (t) => t.name.trim().toLowerCase() === newKey && t.id !== sourceTag.id,
    )
    const resolvedNewName = targetTag ? targetTag.name : trimmedNew

    const nextNotes = currentHydrated.notes.map((n) => {
      const hasOld = n.tags.some((t) => t.name.trim().toLowerCase() === oldKey)
      if (!hasOld) return n

      const seenKeys = new Set<string>()
      const dedupedTags: Tag[] = []
      for (const tag of n.tags) {
        const isOld = tag.name.trim().toLowerCase() === oldKey
        const nextTag = isOld
          ? targetTag
            ? targetTag
            : { ...tag, name: resolvedNewName }
          : tag
        const key = nextTag.name.trim().toLowerCase()
        if (!key || seenKeys.has(key)) continue
        seenKeys.add(key)
        dedupedTags.push(nextTag)
      }
      return {
        ...n,
        tags: dedupedTags,
      }
    })

    const nextTagConfigs = targetTag
      ? removeTagConfigs(record?.tagConfigs ?? [], [sourceTag.name])
      : renameTagConfig(
          record?.tagConfigs ?? [],
          sourceTag.name,
          resolvedNewName,
        )
    const nextDecks = replaceTagInDecks(
      record?.decks ?? [],
      sourceTag.name,
      resolvedNewName,
    )

    await this.savePendingSnapshot(
      record,
      toExportedNotes(nextNotes),
      nextTagConfigs,
      nextDecks,
    )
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

    await this.savePendingSnapshot(
      record,
      nextExported,
      record?.tagConfigs ?? [],
    )

    const prevImageIds = collectReferencedImageIds(currentExported)
    const nextImageIdSet = new Set(collectReferencedImageIds(nextExported))
    const orphanedIds = prevImageIds.filter((id) => !nextImageIdSet.has(id))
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
        remoteRevision: pulled.revision,
      }
    }

    const workspaceMeta = this.getWorkspaceMeta?.()
    try {
      const actionType = pulled.revision === null ? 'create' : 'update'
      const actions: BatchCommitAction[] = [
        {
          action: actionType,
          filePath: this.filePath,
          content: serializeWorkspaceData(
            record.notes,
            record.tagConfigs ?? [],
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

      for (const remoteId of remoteImageSet) {
        if (!localImageSet.has(remoteId)) {
          actions.push({
            action: 'delete',
            filePath: buildImageFilePath(this.workspaceId, remoteId),
          })
        }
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
        tagConfigs: latestRecord.tagConfigs ?? [],
        decks: latestRecord.decks ?? [],
        syncedImageIds: localImageIds,
        stagedRemoteImageIds: [],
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
          tagConfigs: latestRecord.tagConfigs ?? [],
          decks: latestRecord.decks ?? [],
          syncedImageIds: latestRecord.syncedImageIds,
          stagedRemoteImageIds: [],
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
      syncedImageIds: collectReferencedImageIds(exported),
      stagedRemoteImageIds: [],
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
    const prevIds = collectReferencedImageIds(previousNotes)
    if (prevIds.length === 0) return

    const nextSet = new Set(collectReferencedImageIds(nextNotes))
    const orphanedIds = prevIds.filter((id) => !nextSet.has(id))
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
    validateNoteContent(input.content)
    const now = new Date().toISOString()
    const createdId = crypto.randomUUID()

    const result = await this.applyLocalMutation(
      (currentNotes, currentTags) => {
        const nextIds = deduplicateIds(input.next_note_ids ?? [])
        for (const nextId of nextIds) {
          if (!currentNotes.some((n) => n.id === nextId)) {
            throw createLocalizedError({
              en: 'Specified target card does not exist',
              ja: '指定されたリンク先の付箋が存在しません',
            })
          }
        }

        const newNote: Note = {
          id: createdId,
          user_id: this.userId,
          next_note_ids: nextIds,
          content: input.content,
          color: input.color ?? 'default',
          is_pinned: input.is_pinned ?? false,
          sort_order: getNextMinSortOrder(currentNotes, 'sort_order'),
          ...(input.is_pinned
            ? {
                pinned_sort_order: getNextMinSortOrder(
                  currentNotes,
                  'pinned_sort_order',
                ),
              }
            : {}),
          ...(input.image_id ? { image_id: input.image_id } : {}),
          created_at: now,
          updated_at: now,
          tags: buildTagsForNote(input.tagNames, currentTags, this.userId),
        }

        return [newNote, ...currentNotes]
      },
    )

    return { result, createdId }
  }

  async commitCreateLinkedNote(
    parentId: string,
    input: CreateNoteInput,
    _baseRevision?: string | null,
    _options?: { forceOverwrite?: boolean },
  ): Promise<{ result: TransactionResult; createdId: string }> {
    validateNoteContent(input.content)
    const now = new Date().toISOString()
    const createdId = crypto.randomUUID()

    const result = await this.applyLocalMutation(
      (currentNotes, currentTags) => {
        const parentExists = currentNotes.some((n) => n.id === parentId)
        if (!parentExists) {
          throw createLocalizedError({
            en: `Parent card not found: ${parentId}`,
            ja: `親付箋が見つかりません: ${parentId}`,
          })
        }

        const nextIds = deduplicateIds(input.next_note_ids ?? [])
        const newNote: Note = {
          id: createdId,
          user_id: this.userId,
          next_note_ids: nextIds,
          content: input.content,
          color: input.color ?? 'default',
          is_pinned: input.is_pinned ?? false,
          sort_order: getNextMinSortOrder(currentNotes, 'sort_order'),
          ...(input.is_pinned
            ? {
                pinned_sort_order: getNextMinSortOrder(
                  currentNotes,
                  'pinned_sort_order',
                ),
              }
            : {}),
          ...(input.image_id ? { image_id: input.image_id } : {}),
          created_at: now,
          updated_at: now,
          tags: buildTagsForNote(input.tagNames, currentTags, this.userId),
        }

        const updatedNotes = currentNotes.map((n) =>
          n.id === parentId
            ? {
                ...n,
                next_note_ids: deduplicateIds([...n.next_note_ids, createdId]),
                updated_at: now,
              }
            : n,
        )

        return [newNote, ...updatedNotes]
      },
    )

    return { result, createdId }
  }

  async commitUpdateNote(
    id: string,
    input: UpdateNoteInput,
    _baseRevision?: string | null,
    _options?: { forceOverwrite?: boolean },
  ): Promise<TransactionResult> {
    if (input.content !== undefined) {
      validateNoteContent(input.content)
    }
    const now = new Date().toISOString()

    return this.applyLocalMutation((currentNotes, currentTags) => {
      const target = currentNotes.find((n) => n.id === id)
      if (!target) {
        throw createLocalizedError({
          en: `Card not found: ${id}`,
          ja: `付箋が見つかりません: ${id}`,
        })
      }

      const nextIds =
        input.next_note_ids !== undefined
          ? deduplicateIds(input.next_note_ids)
          : target.next_note_ids

      if (input.next_note_ids !== undefined) {
        for (const nextId of nextIds) {
          if (!currentNotes.some((n) => n.id === nextId)) {
            throw createLocalizedError({
              en: 'Specified target card does not exist',
              ja: '指定されたリンク先の付箋が存在しません',
            })
          }
        }
        if (wouldCreateCycle(id, nextIds, currentNotes)) {
          throw createLocalizedError({
            en: 'Cannot create chain link that forms a circular reference',
            ja: '循環参照となる連結設定はできません',
          })
        }
      }

      const updated: Note = {
        ...target,
        content: input.content !== undefined ? input.content : target.content,
        color: input.color !== undefined ? input.color : target.color,
        is_pinned:
          input.is_pinned !== undefined ? input.is_pinned : target.is_pinned,
        ...(input.image_id !== undefined
          ? { image_id: input.image_id }
          : target.image_id
            ? { image_id: target.image_id }
            : {}),
        next_note_ids: nextIds,
        updated_at: now,
        tags:
          input.tagNames !== undefined
            ? buildTagsForNote(input.tagNames, currentTags, this.userId)
            : target.tags,
      }

      return currentNotes.map((n) => (n.id === id ? updated : n))
    })
  }

  async commitDeleteNote(
    id: string,
    _baseRevision?: string | null,
    _options?: { forceOverwrite?: boolean },
  ): Promise<TransactionResult> {
    const now = new Date().toISOString()
    return this.applyLocalMutation((currentNotes) =>
      relinkNotesOnDelete(currentNotes, id, now),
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
        ja: `作成した付箋が見つかりません: ${getNoteSummary(input.content, 20)}`,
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
        ja: `付箋が見つかりません: ${id}`,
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
    const targetIds = new Set(noteIds)
    const trimmed = tagName.trim()
    if (targetIds.size === 0 || !trimmed) return

    const now = new Date().toISOString()
    await this.applyLocalMutation((currentNotes, currentTags) => {
      const [tagToAdd] = buildTagsForNote([trimmed], currentTags, this.userId)
      if (!tagToAdd) return currentNotes
      const key = tagToAdd.name.trim().toLowerCase()
      return currentNotes.map((n) => {
        if (!targetIds.has(n.id)) return n
        if (n.tags.some((t) => t.name.trim().toLowerCase() === key)) return n
        return {
          ...n,
          tags: [...n.tags, tagToAdd],
          updated_at: now,
        }
      })
    })
  }

  async bulkRemoveTag(noteIds: string[], tagName: string): Promise<void> {
    const targetIds = new Set(noteIds)
    const key = tagName.trim().toLowerCase()
    if (targetIds.size === 0 || !key) return

    const now = new Date().toISOString()
    await this.applyLocalMutation((currentNotes) =>
      currentNotes.map((n) => {
        if (!targetIds.has(n.id)) return n
        const nextTags = n.tags.filter(
          (t) => t.name.trim().toLowerCase() !== key,
        )
        if (nextTags.length === n.tags.length) return n
        return {
          ...n,
          tags: nextTags,
          updated_at: now,
        }
      }),
    )
  }

  async bulkUpdateColor(noteIds: string[], color: NoteColor): Promise<void> {
    const targetIds = new Set(noteIds)
    if (targetIds.size === 0) return

    const now = new Date().toISOString()
    await this.applyLocalMutation((currentNotes) =>
      currentNotes.map((n) =>
        targetIds.has(n.id) ? { ...n, color, updated_at: now } : n,
      ),
    )
  }

  async bulkUpdatePinned(noteIds: string[], isPinned: boolean): Promise<void> {
    const targetIds = new Set(noteIds)
    if (targetIds.size === 0) return

    const now = new Date().toISOString()
    await this.applyLocalMutation((currentNotes) =>
      currentNotes.map((n) =>
        targetIds.has(n.id)
          ? { ...n, is_pinned: isPinned, updated_at: now }
          : n,
      ),
    )
  }

  async bulkDeleteNotes(noteIds: string[]): Promise<void> {
    if (noteIds.length === 0) return
    const now = new Date().toISOString()
    await this.applyLocalMutation((currentNotes) =>
      deleteNotesAndCleanLinks(currentNotes, noteIds, now),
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
    const updateMap = new Map(updates.map((u) => [u.id, u]))
    await this.applyLocalMutation((currentNotes) =>
      currentNotes.map((n) => {
        const patch = updateMap.get(n.id)
        if (!patch) return n
        return {
          ...n,
          ...(patch.sort_order !== undefined
            ? { sort_order: patch.sort_order }
            : {}),
          ...(patch.pinned_sort_order !== undefined
            ? { pinned_sort_order: patch.pinned_sort_order }
            : {}),
        }
      }),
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
    tagConfigs: TagConfig[]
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
      normalizeTagConfigs(snapshot.tagConfigs),
      snapshot.decks !== undefined
        ? normalizeDecks(snapshot.decks)
        : normalizeDecks(record?.decks ?? []),
    )
  }
}
