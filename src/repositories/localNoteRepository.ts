import {
  cleanupTagFromDecks,
  createLocalizedError,
  deduplicateIds,
  deleteNotesAndCleanLinks,
  getLocalizedText,
  getNextMinSortOrder,
  hydrateExportedNotes,
  normalizeDecks,
  relinkNotesOnDelete,
  replaceTagInDecks,
  rescueStoredNotes,
  resolveRuntimeLocale,
  toExportedNotes,
  validateNoteContent,
  wouldCreateCycle,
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
import type { LinkedNoteCreatableRepository } from './noteRepository'

const LOCAL_USER_ID = 'local-user'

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
    workspaceId = 'wsguide',
    imageStore: ImageStore = new IndexedDbImageStore(),
    options?: LocalNoteRepositoryOptions,
  ) {
    this.workspaceId = workspaceId
    this.imageStore = imageStore
    this.snapshotStore = options?.snapshotStore ?? new IndexedDbSnapshotStore()
    this.getProtectedImageIds = options?.getProtectedImageIds
    this.snapshotKey = getLocalSnapshotKey(workspaceId)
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
      if (
        this.workspaceId === 'wsguide' ||
        this.workspaceId === 'wssettings' ||
        this.workspaceId === 'wslog'
      ) {
        const sample = await import('./sampleData')
        const seed = sample.getSampleSeedData(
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
      this.pushRepairWarnings([
        getLocalizedText(resolveRuntimeLocale(), {
          en: 'Stored card data format was invalid and has been reset',
          ja: '保存されていた Card データの形式が不正だったため初期化しました',
        }),
      ])
      const normalizedDecks = normalizeDecks(record.decks ?? [])
      await this.saveSnapshot([], normalizedDecks)
      return { notes: [], decks: normalizedDecks }
    }

    const rescued = rescueStoredNotes<ExportedNote>(record.notes, {
      defaultUserId: LOCAL_USER_ID,
      mode: 'exported',
      locale: resolveRuntimeLocale(),
    })
    const normalizedDecks = normalizeDecks(record.decks ?? [])
    if (rescued.repaired) {
      await this.saveSnapshot(rescued.notes, normalizedDecks)
    }
    if (rescued.warnings.length > 0) {
      this.pushRepairWarnings(rescued.warnings)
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
    const prevIds = collectReferencedImageIds(previousNotes)
    if (prevIds.length === 0) return

    const nextSet = new Set(collectReferencedImageIds(nextNotes))
    const orphanedIds = prevIds.filter((id) => !nextSet.has(id))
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
    const targetKeys = new Set(
      tagNames.map((n) => n.trim().toLowerCase()).filter(Boolean),
    )
    if (targetKeys.size === 0) return

    const state = await this.loadSnapshot()
    const currentHydrated = hydrateExportedNotes(state.notes)
    const nextNotes = currentHydrated.notes.map((n) => ({
      ...n,
      tags: n.tags.filter((t) => !targetKeys.has(t.name.trim().toLowerCase())),
    }))
    const nextDecks = cleanupTagFromDecks(state.decks, tagNames)
    await this.saveSnapshot(toExportedNotes(nextNotes), nextDecks)
  }

  async renameTag(oldName: string, newName: string): Promise<void> {
    const trimmedOld = oldName.trim()
    const trimmedNew = newName.trim()
    if (!trimmedOld || !trimmedNew || trimmedOld === trimmedNew) return

    const oldKey = trimmedOld.toLowerCase()
    const newKey = trimmedNew.toLowerCase()
    const state = await this.loadSnapshot()
    const currentHydrated = hydrateExportedNotes(state.notes)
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

    const nextDecks = replaceTagInDecks(
      state.decks,
      sourceTag.name,
      resolvedNewName,
    )
    await this.saveSnapshot(toExportedNotes(nextNotes), nextDecks)
  }

  async createNote(input: CreateNoteInput): Promise<Note> {
    validateNoteContent(input.content)
    const now = new Date().toISOString()
    const createdId = crypto.randomUUID()

    const { notes } = await this.mutateNotes((currentNotes, currentTags) => {
      const nextIds = deduplicateIds(input.next_note_ids ?? [])
      const newNote: Note = {
        id: createdId,
        user_id: LOCAL_USER_ID,
        next_note_ids: nextIds,
        content: input.content,
        color: input.color ?? 'default',
        is_pinned: input.is_pinned ?? false,
        sort_order: getNextMinSortOrder(currentNotes),
        ...(input.image_id ? { image_id: input.image_id } : {}),
        created_at: now,
        updated_at: now,
        tags: buildTagsForNote(input.tagNames, currentTags, LOCAL_USER_ID),
      }
      return [newNote, ...currentNotes]
    })

    return notes.find((n) => n.id === createdId)!
  }

  /**
   * 新規ノートを作成し、同時に親ノート parentId の next_note_ids へ新規ノート ID を追加する。
   */
  async createLinkedNote(
    parentId: string,
    input: CreateNoteInput,
  ): Promise<Note> {
    validateNoteContent(input.content)
    const now = new Date().toISOString()
    const createdId = crypto.randomUUID()

    const { notes } = await this.mutateNotes((currentNotes, currentTags) => {
      const parentExists = currentNotes.some((n) => n.id === parentId)
      if (!parentExists) {
        throw createLocalizedError({
          en: `Parent card not found: ${parentId}`,
          ja: `親 Card が見つかりません: ${parentId}`,
        })
      }

      const newNote: Note = {
        id: createdId,
        user_id: LOCAL_USER_ID,
        next_note_ids: deduplicateIds(input.next_note_ids ?? []),
        content: input.content,
        color: input.color ?? 'default',
        is_pinned: input.is_pinned ?? false,
        sort_order: getNextMinSortOrder(currentNotes),
        ...(input.image_id ? { image_id: input.image_id } : {}),
        created_at: now,
        updated_at: now,
        tags: buildTagsForNote(input.tagNames, currentTags, LOCAL_USER_ID),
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
    })

    return notes.find((n) => n.id === createdId)!
  }

  async updateNote(id: string, input: UpdateNoteInput): Promise<Note> {
    if (input.content !== undefined) {
      validateNoteContent(input.content)
    }

    const { notes } = await this.mutateNotes((currentNotes, currentTags) => {
      const target = currentNotes.find((n) => n.id === id)
      if (!target) {
        throw createLocalizedError({
          en: `Note not found: ${id}`,
          ja: `Card が見つかりません: ${id}`,
        })
      }

      const nextIds =
        input.next_note_ids !== undefined
          ? deduplicateIds(input.next_note_ids)
          : target.next_note_ids

      if (
        input.next_note_ids !== undefined &&
        wouldCreateCycle(id, nextIds, currentNotes)
      ) {
        throw createLocalizedError({
          en: 'Cannot link this card as next because it would create a circular reference',
          ja: '循環参照となるため、この Card を続きに設定できません',
        })
      }

      const updated: Note = {
        ...target,
        content: input.content !== undefined ? input.content : target.content,
        color: input.color !== undefined ? input.color : target.color,
        is_pinned:
          input.is_pinned !== undefined ? input.is_pinned : target.is_pinned,
        next_note_ids: nextIds,
        ...(input.image_id !== undefined
          ? { image_id: input.image_id }
          : target.image_id
            ? { image_id: target.image_id }
            : {}),
        updated_at: new Date().toISOString(),
        tags:
          input.tagNames !== undefined
            ? buildTagsForNote(input.tagNames, currentTags, LOCAL_USER_ID)
            : target.tags,
      }

      return currentNotes.map((n) => (n.id === id ? updated : n))
    })

    return notes.find((n) => n.id === id)!
  }

  async deleteNote(id: string): Promise<void> {
    const now = new Date().toISOString()
    await this.mutateNotes((currentNotes) =>
      relinkNotesOnDelete(currentNotes, id, now),
    )
  }

  async bulkAddTag(noteIds: string[], tagName: string): Promise<void> {
    const targetIds = new Set(noteIds)
    const trimmed = tagName.trim()
    if (targetIds.size === 0 || !trimmed) return

    const now = new Date().toISOString()
    await this.mutateNotes((currentNotes, currentTags) => {
      const [tagToAdd] = buildTagsForNote(
        [trimmed],
        currentTags,
        LOCAL_USER_ID,
      )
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
    await this.mutateNotes((currentNotes) =>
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
    await this.mutateNotes((currentNotes) =>
      currentNotes.map((n) =>
        targetIds.has(n.id) ? { ...n, color, updated_at: now } : n,
      ),
    )
  }

  async bulkUpdatePinned(noteIds: string[], isPinned: boolean): Promise<void> {
    const targetIds = new Set(noteIds)
    if (targetIds.size === 0) return

    await this.mutateNotes((currentNotes) =>
      currentNotes.map((n) =>
        targetIds.has(n.id) ? { ...n, is_pinned: isPinned } : n,
      ),
    )
  }

  async bulkDeleteNotes(noteIds: string[]): Promise<void> {
    if (noteIds.length === 0) return
    const now = new Date().toISOString()
    await this.mutateNotes((currentNotes) =>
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
    await this.mutateNotes((currentNotes) =>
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
