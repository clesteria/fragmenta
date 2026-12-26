import {
  getLocalizedText,
  hydrateExportedNotes,
  normalizeDecks,
  resolveRuntimeLocale,
  toExportedNotes,
  type ExportedNote,
} from '../domain'
import { IndexedDbImageStore, type ImageStore } from '../storage/imageStore'
import {
  IndexedDbSnapshotStore,
  getLocalSnapshotKey,
  type SnapshotStore,
} from '../storage/snapshotStore'
import type {
  CreateNoteInput,
  Deck,
  Note,
  NoteColor,
  Tag,
  UpdateNoteInput,
} from '../types'
import { INITIAL_WORKSPACE_ID } from './initialData'
import type { LinkedNoteCreatableRepository } from './noteRepository'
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
  findOrphanedImageIds,
  rescueSnapshotNotes,
} from './noteOperations'

const LOCAL_USER_ID = 'local-user'

export interface LocalNoteRepositoryOptions {
  snapshotStore?: SnapshotStore
  getProtectedImageIds?: () => Promise<ReadonlySet<string>>
}

interface LocalSnapshotState {
  notes: ExportedNote[]
  decks: Deck[]
}

/**
 * ブラウザの IndexedDB（SnapshotStore）を永続化先とするローカルモード用 NoteRepository 実装。
 */
export class LocalNoteRepository implements LinkedNoteCreatableRepository {
  private readonly snapshotKey: string
  private readonly snapshotStore: SnapshotStore
  private readonly workspaceId: string
  private readonly imageStore: ImageStore
  private readonly getProtectedImageIds?: () => Promise<ReadonlySet<string>>
  private pendingRepairWarnings: string[] = []

  constructor(
    workspaceId: string,
    imageStore: ImageStore = new IndexedDbImageStore(),
    options?: LocalNoteRepositoryOptions,
  ) {
    this.workspaceId = workspaceId
    this.imageStore = imageStore
    this.snapshotStore = options?.snapshotStore ?? new IndexedDbSnapshotStore()
    this.getProtectedImageIds = options?.getProtectedImageIds
    this.snapshotKey = getLocalSnapshotKey(workspaceId)
  }

  consumeRepairWarnings(): string[] {
    const warnings = [...this.pendingRepairWarnings]
    this.pendingRepairWarnings = []
    return warnings
  }

  private async saveSnapshot(
    notes: ExportedNote[],
    decks: Deck[],
  ): Promise<void> {
    await this.snapshotStore.save(this.snapshotKey, {
      notes,
      decks: normalizeDecks(decks),
      revision: null,
      updatedAt: new Date().toISOString(),
    })
  }

  private async loadSnapshot(): Promise<LocalSnapshotState> {
    const record = await this.snapshotStore.load(this.snapshotKey)
    if (!record) {
      if (import.meta.env.VITE_IS_DEMO === 'true') {
        if (
          this.workspaceId === 'wsguide' ||
          this.workspaceId === 'wssettings' ||
          this.workspaceId === 'wslog'
        ) {
          const demo = await import('./demoData')
          const seed = demo.getDemoSeedData(
            this.workspaceId,
            resolveRuntimeLocale(),
          )
          const exported = toExportedNotes(seed.notes)
          await this.saveSnapshot(exported, [])
          return { notes: exported, decks: [] }
        }
      } else if (this.workspaceId === INITIAL_WORKSPACE_ID) {
        const initial = await import('./initialData')
        const seed = initial.getInitialSeedData(
          this.workspaceId,
          resolveRuntimeLocale(),
        )
        const exported = toExportedNotes(seed.notes)
        await this.saveSnapshot(exported, [])
        return { notes: exported, decks: [] }
      }
      return { notes: [], decks: [] }
    }

    if (!Array.isArray(record.notes)) {
      appendUniqueWarnings(this.pendingRepairWarnings, [
        getLocalizedText(resolveRuntimeLocale(), {
          en: 'Stored card data format was invalid and has been reset',
          ja: '保存されていた Card データの形式が不正だったため初期化しました',
        }),
      ])
      const normalizedDecks = normalizeDecks(record.decks ?? [])
      await this.saveSnapshot([], normalizedDecks)
      return { notes: [], decks: normalizedDecks }
    }

    const rescued = rescueSnapshotNotes(record.notes, {
      defaultUserId: LOCAL_USER_ID,
      locale: resolveRuntimeLocale(),
    })
    const normalizedDecks = normalizeDecks(record.decks ?? [])
    if (rescued.repaired) {
      await this.saveSnapshot(rescued.notes, normalizedDecks)
    }
    if (rescued.warnings.length > 0) {
      appendUniqueWarnings(this.pendingRepairWarnings, rescued.warnings)
    }
    return {
      notes: rescued.notes,
      decks: normalizedDecks,
    }
  }

  private async cleanupOrphanedImages(
    previousNotes: ExportedNote[],
    nextNotes: ExportedNote[],
  ): Promise<void> {
    const orphanedIds = findOrphanedImageIds(previousNotes, nextNotes)
    if (orphanedIds.length === 0) return

    const protectedIds = this.getProtectedImageIds
      ? await this.getProtectedImageIds()
      : undefined
    for (const id of orphanedIds) {
      if (!protectedIds?.has(id)) {
        await this.imageStore.delete(id)
      }
    }
  }

  private async mutateNotes(
    mutate: (currentNotes: Note[], currentTags: Tag[]) => Note[],
  ): Promise<{ notes: Note[]; tags: Tag[] }> {
    const state = await this.loadSnapshot()
    const currentHydrated = hydrateExportedNotes(state.notes)
    const nextNotes = mutate(currentHydrated.notes, currentHydrated.tags)
    const nextExported = toExportedNotes(nextNotes)
    const nextHydrated = hydrateExportedNotes(nextExported)

    await this.saveSnapshot(nextExported, state.decks)
    await this.cleanupOrphanedImages(state.notes, nextExported)

    return nextHydrated
  }

  async getAllNotes(): Promise<Note[]> {
    const state = await this.loadSnapshot()
    return hydrateExportedNotes(state.notes).notes
  }

  async getAllTags(): Promise<Tag[]> {
    const state = await this.loadSnapshot()
    return hydrateExportedNotes(state.notes).tags
  }

  async getDecks(): Promise<Deck[]> {
    const state = await this.loadSnapshot()
    return state.decks
  }

  async saveDecks(decks: Deck[]): Promise<Deck[]> {
    const state = await this.loadSnapshot()
    const normalized = normalizeDecks(decks)
    await this.saveSnapshot(state.notes, normalized)
    return normalized
  }

  async deleteTags(tagNames: string[]): Promise<void> {
    const state = await this.loadSnapshot()
    const result = applyDeleteTags(state.notes, state.decks, tagNames)
    if (!result) return
    await this.saveSnapshot(result.notes, result.decks)
  }

  async renameTag(oldName: string, newName: string): Promise<void> {
    const state = await this.loadSnapshot()
    const result = applyRenameTag(state.notes, state.decks, oldName, newName)
    if (!result) return
    await this.saveSnapshot(result.notes, result.decks)
  }

  async createNote(input: CreateNoteInput): Promise<Note> {
    const now = new Date().toISOString()
    const createdId = crypto.randomUUID()

    const { notes } = await this.mutateNotes((currentNotes, currentTags) =>
      applyCreateNote(currentNotes, currentTags, input, {
        userId: LOCAL_USER_ID,
        createdId,
        now,
      }),
    )

    return notes.find((n) => n.id === createdId)!
  }

  /**
   * 新規ノートを作成し、同時に親ノート parentId の next_note_ids へ新規ノート ID を追加する。
   */
  async createLinkedNote(
    parentId: string,
    input: CreateNoteInput,
  ): Promise<Note> {
    const now = new Date().toISOString()
    const createdId = crypto.randomUUID()

    const { notes } = await this.mutateNotes((currentNotes, currentTags) =>
      applyCreateLinkedNote(currentNotes, currentTags, parentId, input, {
        userId: LOCAL_USER_ID,
        createdId,
        now,
      }),
    )

    return notes.find((n) => n.id === createdId)!
  }

  async updateNote(id: string, input: UpdateNoteInput): Promise<Note> {
    const now = new Date().toISOString()
    const { notes } = await this.mutateNotes((currentNotes, currentTags) =>
      applyUpdateNote(currentNotes, currentTags, id, input, {
        userId: LOCAL_USER_ID,
        now,
      }),
    )

    return notes.find((n) => n.id === id)!
  }

  async deleteNote(id: string): Promise<void> {
    const now = new Date().toISOString()
    await this.mutateNotes((currentNotes) =>
      applyDeleteNote(currentNotes, id, now),
    )
  }

  async bulkAddTag(noteIds: string[], tagName: string): Promise<void> {
    if (noteIds.length === 0 || !tagName.trim()) return

    const now = new Date().toISOString()
    await this.mutateNotes((currentNotes, currentTags) =>
      applyBulkAddTag(currentNotes, currentTags, noteIds, tagName, {
        userId: LOCAL_USER_ID,
        now,
      }),
    )
  }

  async bulkRemoveTag(noteIds: string[], tagName: string): Promise<void> {
    if (noteIds.length === 0 || !tagName.trim()) return

    const now = new Date().toISOString()
    await this.mutateNotes((currentNotes) =>
      applyBulkRemoveTag(currentNotes, noteIds, tagName, now),
    )
  }

  async bulkUpdateColor(noteIds: string[], color: NoteColor): Promise<void> {
    if (noteIds.length === 0) return

    const now = new Date().toISOString()
    await this.mutateNotes((currentNotes) =>
      applyBulkUpdateColor(currentNotes, noteIds, color, now),
    )
  }

  async bulkUpdatePinned(noteIds: string[], isPinned: boolean): Promise<void> {
    if (noteIds.length === 0) return

    await this.mutateNotes((currentNotes) =>
      applyBulkUpdatePinned(currentNotes, noteIds, isPinned),
    )
  }

  async bulkDeleteNotes(noteIds: string[]): Promise<void> {
    if (noteIds.length === 0) return
    const now = new Date().toISOString()
    await this.mutateNotes((currentNotes) =>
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
    await this.mutateNotes((currentNotes) =>
      applyUpdateNoteOrders(currentNotes, updates),
    )
  }

  async getImageBlob(imageId: string): Promise<Blob | null> {
    return this.imageStore.get(imageId)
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
    const existing = await this.snapshotStore.load(this.snapshotKey)
    const decks =
      snapshot.decks !== undefined
        ? normalizeDecks(snapshot.decks)
        : normalizeDecks(existing?.decks ?? [])
    await this.saveSnapshot(toExportedNotes(snapshot.notes), decks)
  }
}
