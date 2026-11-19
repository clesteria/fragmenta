import {
  getNoteSummary,
  hydrateExportedNotes,
  relinkNotesOnDelete,
  toExportedNotes,
  validateNoteContent,
  wouldCreateCycle,
  type ExportedNote,
} from '../domain'
import { RemoteConflictError, type RemoteStorageProvider } from '../byos'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { CreateNoteInput, Note, Tag, UpdateNoteInput } from '../types'
import type { NoteRepository } from './noteRepository'

export type TransactionResult =
  | {
      status: 'committed'
      notes: Note[]
      tags: Tag[]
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
  revision: string | null
}

function deduplicateIds(ids: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const id of ids) {
    if (id && !seen.has(id)) {
      seen.add(id)
      result.push(id)
    }
  }
  return result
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

export interface ByosNoteRepositoryOptions {
  snapshotKey: string
  snapshotStore: SnapshotStore
  remoteProvider: RemoteStorageProvider
  getToken: () => Promise<string | null>
  userId?: string
}

/**
 * IndexedDB をローカルキャッシュ兼作業領域とし、リモート JSON と同期する NoteRepository 実装。
 */
export class ByosNoteRepository implements NoteRepository {
  private readonly snapshotKey: string
  private readonly snapshotStore: SnapshotStore
  private readonly remoteProvider: RemoteStorageProvider
  private readonly getToken: () => Promise<string | null>
  private readonly userId: string

  private currentRevision: string | null = null
  private currentEtag: string | null = null

  constructor(options: ByosNoteRepositoryOptions) {
    this.snapshotKey = options.snapshotKey
    this.snapshotStore = options.snapshotStore
    this.remoteProvider = options.remoteProvider
    this.getToken = options.getToken
    this.userId = options.userId ?? 'byos-user'
  }

  getRevision(): string | null {
    return this.currentRevision
  }

  async loadFromLocalCache(): Promise<{
    notes: Note[]
    tags: Tag[]
    revision: string | null
  } | null> {
    const record = await this.snapshotStore.load(this.snapshotKey)
    if (!record) return null
    this.currentRevision = record.revision
    const hydrated = hydrateExportedNotes(record.notes)
    return {
      notes: hydrated.notes,
      tags: hydrated.tags,
      revision: record.revision,
    }
  }

  async syncFromRemote(force = false): Promise<SyncResult> {
    const token = await this.getToken()
    const pulled = await this.remoteProvider.pull({
      token,
      ifNoneMatch: force ? null : this.currentEtag,
    })

    if (pulled.notModified) {
      const cached = await this.loadFromLocalCache()
      return {
        updated: false,
        notes: cached?.notes ?? [],
        tags: cached?.tags ?? [],
        revision: this.currentRevision,
      }
    }

    const hydrated = hydrateExportedNotes(pulled.notes)
    const isRevisionChanged = pulled.revision !== this.currentRevision
    this.currentRevision = pulled.revision
    this.currentEtag = pulled.etag

    await this.snapshotStore.save(this.snapshotKey, {
      notes: pulled.notes,
      revision: pulled.revision,
      updatedAt: new Date().toISOString(),
    })

    return {
      updated: isRevisionChanged || force,
      notes: hydrated.notes,
      tags: hydrated.tags,
      revision: pulled.revision,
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

  async executeTransaction(
    mutate: (currentNotes: Note[], currentTags: Tag[]) => Note[],
    baseRevision: string | null,
    options?: { forceOverwrite?: boolean; commitMessage?: string },
  ): Promise<TransactionResult> {
    const token = await this.getToken()
    if (!token) {
      throw new Error('編集を行うにはログインが必要です')
    }

    const pulled = await this.remoteProvider.pull({ token })
    const remoteHydrated = hydrateExportedNotes(pulled.notes)

    if (!options?.forceOverwrite && baseRevision !== pulled.revision) {
      return {
        status: 'conflict',
        remoteNotes: remoteHydrated.notes,
        remoteTags: remoteHydrated.tags,
        remoteRevision: pulled.revision,
      }
    }

    const nextNotes = mutate(remoteHydrated.notes, remoteHydrated.tags)
    const nextExported: ExportedNote[] = toExportedNotes(nextNotes)

    try {
      const pushed = await this.remoteProvider.push({
        token,
        notes: nextExported,
        expectedRevision: pulled.revision,
        commitMessage: options?.commitMessage,
      })

      this.currentRevision = pushed.revision
      this.currentEtag = pushed.etag

      await this.snapshotStore.save(this.snapshotKey, {
        notes: nextExported,
        revision: pushed.revision,
        updatedAt: new Date().toISOString(),
      })

      const nextHydrated = hydrateExportedNotes(nextExported)
      return {
        status: 'committed',
        notes: nextHydrated.notes,
        tags: nextHydrated.tags,
        revision: pushed.revision,
      }
    } catch (error) {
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

  async acceptRemoteSnapshot(
    remoteNotes: Note[],
    remoteRevision: string | null,
  ): Promise<void> {
    const exported = toExportedNotes(remoteNotes)
    this.currentRevision = remoteRevision
    this.currentEtag = remoteRevision
    await this.snapshotStore.save(this.snapshotKey, {
      notes: exported,
      revision: remoteRevision,
      updatedAt: new Date().toISOString(),
    })
  }

  async commitCreateNote(
    input: CreateNoteInput,
    baseRevision: string | null,
    options?: { forceOverwrite?: boolean },
  ): Promise<{ result: TransactionResult; createdId: string }> {
    validateNoteContent(input.content)
    const now = new Date().toISOString()
    const createdId = crypto.randomUUID()

    const result = await this.executeTransaction(
      (currentNotes, currentTags) => {
        const nextIds = deduplicateIds(input.next_note_ids ?? [])
        for (const nextId of nextIds) {
          if (!currentNotes.some((n) => n.id === nextId)) {
            throw new Error('指定されたリンク先の付箋が存在しません')
          }
        }

        const newNote: Note = {
          id: createdId,
          user_id: this.userId,
          next_note_ids: nextIds,
          content: input.content,
          color: input.color ?? 'default',
          is_pinned: input.is_pinned ?? false,
          created_at: now,
          updated_at: now,
          tags: buildTagsForNote(input.tagNames, currentTags, this.userId),
        }

        return [newNote, ...currentNotes]
      },
      baseRevision,
      {
        forceOverwrite: options?.forceOverwrite,
        commitMessage: `fragmenta: create note ${getNoteSummary(input.content, 20) || createdId}`,
      },
    )

    return { result, createdId }
  }

  /**
   * 新規ノートを作成し、同時に親ノート parentId の next_note_ids へ新規ノート ID を追加する。
   */
  async commitCreateLinkedNote(
    parentId: string,
    input: CreateNoteInput,
    baseRevision: string | null,
    options?: { forceOverwrite?: boolean },
  ): Promise<{ result: TransactionResult; createdId: string }> {
    validateNoteContent(input.content)
    const now = new Date().toISOString()
    const createdId = crypto.randomUUID()

    const result = await this.executeTransaction(
      (currentNotes, currentTags) => {
        const parentExists = currentNotes.some((n) => n.id === parentId)
        if (!parentExists) {
          throw new Error(`親付箋が見つかりません: ${parentId}`)
        }

        const nextIds = deduplicateIds(input.next_note_ids ?? [])
        const newNote: Note = {
          id: createdId,
          user_id: this.userId,
          next_note_ids: nextIds,
          content: input.content,
          color: input.color ?? 'default',
          is_pinned: input.is_pinned ?? false,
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
      baseRevision,
      {
        forceOverwrite: options?.forceOverwrite,
        commitMessage: `fragmenta: create linked note from ${parentId}`,
      },
    )

    return { result, createdId }
  }

  async commitUpdateNote(
    id: string,
    input: UpdateNoteInput,
    baseRevision: string | null,
    options?: { forceOverwrite?: boolean },
  ): Promise<TransactionResult> {
    if (input.content !== undefined) {
      validateNoteContent(input.content)
    }
    const now = new Date().toISOString()

    return this.executeTransaction(
      (currentNotes, currentTags) => {
        const target = currentNotes.find((n) => n.id === id)
        if (!target) {
          throw new Error(`付箋が見つかりません: ${id}`)
        }

        const nextIds =
          input.next_note_ids !== undefined
            ? deduplicateIds(input.next_note_ids)
            : target.next_note_ids

        if (input.next_note_ids !== undefined) {
          for (const nextId of nextIds) {
            if (!currentNotes.some((n) => n.id === nextId)) {
              throw new Error('指定されたリンク先の付箋が存在しません')
            }
          }
          if (wouldCreateCycle(id, nextIds, currentNotes)) {
            throw new Error('循環参照となる連結設定はできません')
          }
        }

        const updated: Note = {
          ...target,
          content: input.content !== undefined ? input.content : target.content,
          color: input.color !== undefined ? input.color : target.color,
          is_pinned:
            input.is_pinned !== undefined ? input.is_pinned : target.is_pinned,
          next_note_ids: nextIds,
          updated_at: now,
          tags:
            input.tagNames !== undefined
              ? buildTagsForNote(input.tagNames, currentTags, this.userId)
              : target.tags,
        }

        return currentNotes.map((n) => (n.id === id ? updated : n))
      },
      baseRevision,
      {
        forceOverwrite: options?.forceOverwrite,
        commitMessage: `fragmenta: update note ${id}`,
      },
    )
  }

  async commitDeleteNote(
    id: string,
    baseRevision: string | null,
    options?: { forceOverwrite?: boolean },
  ): Promise<TransactionResult> {
    const now = new Date().toISOString()
    return this.executeTransaction(
      (currentNotes) => relinkNotesOnDelete(currentNotes, id, now),
      baseRevision,
      {
        forceOverwrite: options?.forceOverwrite,
        commitMessage: `fragmenta: delete note ${id}`,
      },
    )
  }

  async createNote(input: CreateNoteInput): Promise<Note> {
    const { result, createdId } = await this.commitCreateNote(
      input,
      this.currentRevision,
    )
    if (result.status === 'conflict') {
      throw new RemoteConflictError()
    }
    const created = result.notes.find((n) => n.id === createdId)
    if (!created) {
      throw new Error('作成した付箋が見つかりません')
    }
    return created
  }

  async updateNote(id: string, input: UpdateNoteInput): Promise<Note> {
    const result = await this.commitUpdateNote(id, input, this.currentRevision)
    if (result.status === 'conflict') {
      throw new RemoteConflictError()
    }
    const updated = result.notes.find((n) => n.id === id)
    if (!updated) {
      throw new Error(`付箋が見つかりません: ${id}`)
    }
    return updated
  }

  async deleteNote(id: string): Promise<void> {
    const result = await this.commitDeleteNote(id, this.currentRevision)
    if (result.status === 'conflict') {
      throw new RemoteConflictError()
    }
  }
}
