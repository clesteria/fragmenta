import {
  cleanupTagFromDecks,
  createLocalizedError,
  deduplicateIds,
  deleteNotesAndCleanLinks,
  getLocalizedText,
  getNextMinSortOrder,
  normalizeDecks,
  normalizeTagConfigs,
  relinkNotesOnDelete,
  removeTagConfigs,
  renameTagConfig,
  replaceTagInDecks,
  rescueStoredNotes,
  resolveRuntimeLocale,
  validateNoteContent,
  wouldCreateCycle,
} from '../domain'
import type {
  CreateNoteInput,
  Deck,
  Note,
  NoteColor,
  Tag,
  TagConfig,
  UpdateNoteInput,
} from '../types'
import { IndexedDbImageStore, type ImageStore } from '../storage/imageStore'
import type { NoteRepository } from './noteRepository'

const LOCAL_USER_ID = 'local-user'

export function getLocalWorkspaceStorageKeys(workspaceId: string) {
  return {
    notesKey: `fragmenta_notes_${workspaceId}_v1`,
    tagsKey: `fragmenta_tags_${workspaceId}_v1`,
    tagConfigsKey: `fragmenta_tag_configs_${workspaceId}_v1`,
    decksKey: `fragmenta_decks_${workspaceId}_v1`,
  }
}

interface StoredNote {
  id: string
  user_id: string
  next_note_ids: string[]
  content: string
  color: Note['color']
  is_pinned: boolean
  sort_order?: number
  pinned_sort_order?: number
  image_id?: string | null
  created_at: string
  updated_at: string
  tagIds: string[]
}

/**
 * ブラウザの localStorage を永続化先とする NoteRepository 実装。
 */
export class LocalNoteRepository implements NoteRepository {
  private readonly notesKey: string
  private readonly tagsKey: string
  private readonly tagConfigsKey: string
  private readonly decksKey: string
  private readonly workspaceId: string
  private readonly imageStore: ImageStore
  private readonly getProtectedImageIds?: () => Promise<ReadonlySet<string>>
  private pendingRepairWarnings: string[] = []

  constructor(
    workspaceId = 'ws-guide',
    imageStore: ImageStore = new IndexedDbImageStore(),
    options?: {
      getProtectedImageIds?: () => Promise<ReadonlySet<string>>
    },
  ) {
    this.workspaceId = workspaceId
    this.imageStore = imageStore
    this.getProtectedImageIds = options?.getProtectedImageIds
    const keys = getLocalWorkspaceStorageKeys(workspaceId)
    this.notesKey = keys.notesKey
    this.tagsKey = keys.tagsKey
    this.tagConfigsKey = keys.tagConfigsKey
    this.decksKey = keys.decksKey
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

  private async ensureInitialized(): Promise<void> {
    if (localStorage.getItem(this.notesKey) === null) {
      let seedTags: Tag[] = []
      let seedNotes: Note[] = []
      if (
        this.workspaceId === 'ws-guide' ||
        this.workspaceId === 'ws-settings' ||
        this.workspaceId === 'ws-log'
      ) {
        const sample = await import('./sampleData')
        const seed = sample.getSampleSeedData(
          this.workspaceId,
          resolveRuntimeLocale(),
        )
        seedTags = seed.tags
        seedNotes = seed.notes
      }

      const initialTags: Tag[] = seedTags.map((t) => ({ ...t }))
      const initialNotes: StoredNote[] = seedNotes.map((n) => ({
        id: n.id,
        user_id: n.user_id,
        next_note_ids: [...n.next_note_ids],
        content: n.content,
        color: n.color,
        is_pinned: n.is_pinned,
        created_at: n.created_at,
        updated_at: n.updated_at,
        tagIds: n.tags.map((t) => t.id),
      }))
      localStorage.setItem(this.tagsKey, JSON.stringify(initialTags))
      localStorage.setItem(this.notesKey, JSON.stringify(initialNotes))
    }
  }

  private async readTags(): Promise<Tag[]> {
    await this.ensureInitialized()
    const raw = localStorage.getItem(this.tagsKey)
    if (!raw) return []
    try {
      const parsed: unknown = JSON.parse(raw)
      if (!Array.isArray(parsed)) return []
      return parsed.filter(
        (t): t is Tag =>
          Boolean(t) &&
          typeof t === 'object' &&
          typeof (t as Tag).id === 'string' &&
          (t as Tag).id.trim().length > 0 &&
          typeof (t as Tag).name === 'string' &&
          (t as Tag).name.trim().length > 0,
      )
    } catch {
      return []
    }
  }

  private writeTags(tags: Tag[]): void {
    localStorage.setItem(this.tagsKey, JSON.stringify(tags))
  }

  private async readStoredNotes(): Promise<StoredNote[]> {
    await this.ensureInitialized()
    const raw = localStorage.getItem(this.notesKey)
    if (!raw) return []
    try {
      const parsed: unknown = JSON.parse(raw)
      if (!Array.isArray(parsed)) {
        this.pushRepairWarnings([
          getLocalizedText(resolveRuntimeLocale(), {
            en: 'Stored card data format was invalid and has been reset',
            ja: '保存されていた付箋データの形式が不正だったため初期化しました',
          }),
        ])
        this.writeStoredNotes([])
        return []
      }
      const rescued = rescueStoredNotes<StoredNote>(parsed, {
        defaultUserId: LOCAL_USER_ID,
        mode: 'localStored',
        locale: resolveRuntimeLocale(),
      })
      if (rescued.repaired) {
        this.writeStoredNotes(rescued.notes)
      }
      if (rescued.warnings.length > 0) {
        this.pushRepairWarnings(rescued.warnings)
      }
      return rescued.notes
    } catch {
      this.pushRepairWarnings([
        getLocalizedText(resolveRuntimeLocale(), {
          en: 'Stored card data format was invalid and has been reset',
          ja: '保存されていた付箋データの形式が不正だったため初期化しました',
        }),
      ])
      this.writeStoredNotes([])
      return []
    }
  }

  private writeStoredNotes(notes: StoredNote[]): void {
    localStorage.setItem(this.notesKey, JSON.stringify(notes))
  }

  private async resolveTagIds(
    tagNames: string[] | undefined,
  ): Promise<string[]> {
    if (!tagNames) return []
    const allTags = await this.readTags()
    const tagByName = new Map(allTags.map((t) => [t.name.toLowerCase(), t]))
    const resolvedIds: string[] = []
    const seen = new Set<string>()
    let tagsChanged = false

    for (const rawName of tagNames) {
      const name = rawName.trim()
      if (!name) continue
      const key = name.toLowerCase()
      let tag = tagByName.get(key)
      if (!tag) {
        tag = {
          id: crypto.randomUUID(),
          user_id: LOCAL_USER_ID,
          name,
        }
        allTags.push(tag)
        tagByName.set(key, tag)
        tagsChanged = true
      }
      if (!seen.has(tag.id)) {
        seen.add(tag.id)
        resolvedIds.push(tag.id)
      }
    }

    if (tagsChanged) {
      this.writeTags(allTags)
    }
    return resolvedIds
  }

  private hydrateNotes(storedNotes: StoredNote[], allTags: Tag[]): Note[] {
    const tagMap = new Map(allTags.map((t) => [t.id, t]))
    return storedNotes.map((sn) => ({
      id: sn.id,
      user_id: sn.user_id,
      next_note_ids: Array.isArray(sn.next_note_ids) ? sn.next_note_ids : [],
      content: sn.content,
      color: sn.color,
      is_pinned: sn.is_pinned,
      ...(typeof sn.sort_order === 'number'
        ? { sort_order: sn.sort_order }
        : {}),
      ...(typeof sn.pinned_sort_order === 'number'
        ? { pinned_sort_order: sn.pinned_sort_order }
        : {}),
      ...(typeof sn.image_id === 'string' && sn.image_id
        ? { image_id: sn.image_id }
        : {}),
      created_at: sn.created_at,
      updated_at: sn.updated_at,
      tags: sn.tagIds
        .map((id) => tagMap.get(id))
        .filter((t): t is Tag => t !== undefined),
    }))
  }

  private async cleanupUnusedTags(storedNotes: StoredNote[]): Promise<void> {
    const usedTagIds = new Set<string>()
    for (const note of storedNotes) {
      for (const tid of note.tagIds) {
        usedTagIds.add(tid)
      }
    }
    const allTags = await this.readTags()
    const remaining = allTags.filter((t) => usedTagIds.has(t.id))
    if (remaining.length !== allTags.length) {
      this.writeTags(remaining)
    }
  }

  private async cleanupOrphanedImages(
    candidateIds: Array<string | null | undefined>,
    storedNotes: StoredNote[],
  ): Promise<void> {
    const referenced = new Set(
      storedNotes
        .map((n) => n.image_id)
        .filter((id): id is string => typeof id === 'string' && id.length > 0),
    )
    const protectedIds = this.getProtectedImageIds
      ? await this.getProtectedImageIds()
      : undefined
    for (const id of candidateIds) {
      if (id && !referenced.has(id) && !protectedIds?.has(id)) {
        await this.imageStore.delete(id)
      }
    }
  }

  async getAllNotes(): Promise<Note[]> {
    const storedNotes = await this.readStoredNotes()
    const allTags = await this.readTags()
    return this.hydrateNotes(storedNotes, allTags)
  }

  async getAllTags(): Promise<Tag[]> {
    return this.readTags()
  }

  async getTagConfigs(): Promise<TagConfig[]> {
    const raw = localStorage.getItem(this.tagConfigsKey)
    if (!raw) return []
    try {
      const parsed: unknown = JSON.parse(raw)
      return Array.isArray(parsed) ? normalizeTagConfigs(parsed) : []
    } catch {
      return []
    }
  }

  async saveTagConfigs(configs: TagConfig[]): Promise<TagConfig[]> {
    const normalized = normalizeTagConfigs(configs)
    localStorage.setItem(this.tagConfigsKey, JSON.stringify(normalized))
    return normalized
  }

  async getDecks(): Promise<Deck[]> {
    const raw = localStorage.getItem(this.decksKey)
    if (!raw) return []
    try {
      const parsed: unknown = JSON.parse(raw)
      return normalizeDecks(parsed)
    } catch {
      return []
    }
  }

  async saveDecks(decks: Deck[]): Promise<Deck[]> {
    const normalized = normalizeDecks(decks)
    localStorage.setItem(this.decksKey, JSON.stringify(normalized))
    return normalized
  }

  async deleteTags(tagNames: string[]): Promise<void> {
    const targetKeys = new Set(
      tagNames.map((n) => n.trim().toLowerCase()).filter(Boolean),
    )
    if (targetKeys.size === 0) return

    const allTags = await this.readTags()
    const targetTagIds = new Set(
      allTags
        .filter((t) => targetKeys.has(t.name.trim().toLowerCase()))
        .map((t) => t.id),
    )

    if (targetTagIds.size > 0) {
      const storedNotes = await this.readStoredNotes()
      const updatedNotes = storedNotes.map((n) => ({
        ...n,
        tagIds: n.tagIds.filter((tid) => !targetTagIds.has(tid)),
      }))
      this.writeStoredNotes(updatedNotes)
      this.writeTags(allTags.filter((t) => !targetTagIds.has(t.id)))
    }

    const currentConfigs = await this.getTagConfigs()
    await this.saveTagConfigs(removeTagConfigs(currentConfigs, tagNames))

    const currentDecks = await this.getDecks()
    if (currentDecks.length > 0) {
      await this.saveDecks(cleanupTagFromDecks(currentDecks, tagNames))
    }
  }

  async renameTag(oldName: string, newName: string): Promise<void> {
    const trimmedOld = oldName.trim()
    const trimmedNew = newName.trim()
    if (!trimmedOld || !trimmedNew || trimmedOld === trimmedNew) return

    const oldKey = trimmedOld.toLowerCase()
    const newKey = trimmedNew.toLowerCase()
    const allTags = await this.readTags()
    const sourceTag = allTags.find(
      (t) => t.name.trim().toLowerCase() === oldKey,
    )
    if (!sourceTag) return

    const targetTag = allTags.find(
      (t) => t.name.trim().toLowerCase() === newKey && t.id !== sourceTag.id,
    )

    if (!targetTag) {
      const updatedTags = allTags.map((t) =>
        t.id === sourceTag.id ? { ...t, name: trimmedNew } : t,
      )
      this.writeTags(updatedTags)

      const currentConfigs = await this.getTagConfigs()
      await this.saveTagConfigs(
        renameTagConfig(currentConfigs, sourceTag.name, trimmedNew),
      )

      const currentDecks = await this.getDecks()
      if (currentDecks.length > 0) {
        await this.saveDecks(
          replaceTagInDecks(currentDecks, sourceTag.name, trimmedNew),
        )
      }
      return
    }

    const storedNotes = await this.readStoredNotes()
    const updatedNotes = storedNotes.map((n) => {
      if (!n.tagIds.includes(sourceTag.id)) return n
      return {
        ...n,
        tagIds: deduplicateIds(
          n.tagIds.map((tid) => (tid === sourceTag.id ? targetTag.id : tid)),
        ),
      }
    })
    this.writeStoredNotes(updatedNotes)
    this.writeTags(allTags.filter((t) => t.id !== sourceTag.id))

    const currentConfigs = await this.getTagConfigs()
    await this.saveTagConfigs(
      removeTagConfigs(currentConfigs, [sourceTag.name]),
    )

    const currentDecks = await this.getDecks()
    if (currentDecks.length > 0) {
      await this.saveDecks(
        replaceTagInDecks(currentDecks, sourceTag.name, targetTag.name),
      )
    }
  }

  async createNote(input: CreateNoteInput): Promise<Note> {
    validateNoteContent(input.content)
    const now = new Date().toISOString()
    const tagIds = await this.resolveTagIds(input.tagNames)
    const storedNotes = await this.readStoredNotes()
    const nextIds = deduplicateIds(input.next_note_ids ?? [])

    const newNote: StoredNote = {
      id: crypto.randomUUID(),
      user_id: LOCAL_USER_ID,
      next_note_ids: nextIds,
      content: input.content,
      color: input.color ?? 'default',
      is_pinned: input.is_pinned ?? false,
      sort_order: getNextMinSortOrder(storedNotes, 'sort_order'),
      ...(input.is_pinned
        ? {
            pinned_sort_order: getNextMinSortOrder(
              storedNotes,
              'pinned_sort_order',
            ),
          }
        : {}),
      ...(input.image_id ? { image_id: input.image_id } : {}),
      created_at: now,
      updated_at: now,
      tagIds,
    }

    storedNotes.unshift(newNote)
    this.writeStoredNotes(storedNotes)

    const allTags = await this.readTags()
    return this.hydrateNotes([newNote], allTags)[0]
  }

  /**
   * 新規ノートを作成し、同時に親ノート parentId の next_note_ids へ新規ノート ID を追加する。
   */
  async createLinkedNote(
    parentId: string,
    input: CreateNoteInput,
  ): Promise<Note> {
    validateNoteContent(input.content)
    const storedNotes = await this.readStoredNotes()
    const parentIndex = storedNotes.findIndex((n) => n.id === parentId)
    if (parentIndex === -1) {
      throw createLocalizedError({
        en: `Parent card not found: ${parentId}`,
        ja: `親付箋が見つかりません: ${parentId}`,
      })
    }

    const now = new Date().toISOString()
    const tagIds = await this.resolveTagIds(input.tagNames)
    const newId = crypto.randomUUID()

    const newNote: StoredNote = {
      id: newId,
      user_id: LOCAL_USER_ID,
      next_note_ids: deduplicateIds(input.next_note_ids ?? []),
      content: input.content,
      color: input.color ?? 'default',
      is_pinned: input.is_pinned ?? false,
      sort_order: getNextMinSortOrder(storedNotes, 'sort_order'),
      ...(input.is_pinned
        ? {
            pinned_sort_order: getNextMinSortOrder(
              storedNotes,
              'pinned_sort_order',
            ),
          }
        : {}),
      ...(input.image_id ? { image_id: input.image_id } : {}),
      created_at: now,
      updated_at: now,
      tagIds,
    }

    const parent = storedNotes[parentIndex]
    storedNotes[parentIndex] = {
      ...parent,
      next_note_ids: deduplicateIds([...parent.next_note_ids, newId]),
      updated_at: now,
    }
    storedNotes.unshift(newNote)
    this.writeStoredNotes(storedNotes)

    const allTags = await this.readTags()
    return this.hydrateNotes([newNote], allTags)[0]
  }

  async updateNote(id: string, input: UpdateNoteInput): Promise<Note> {
    if (input.content !== undefined) {
      validateNoteContent(input.content)
    }

    const storedNotes = await this.readStoredNotes()
    const index = storedNotes.findIndex((n) => n.id === id)
    if (index === -1) {
      throw createLocalizedError({
        en: `Note not found: ${id}`,
        ja: `付箋が見つかりません: ${id}`,
      })
    }

    const existing = storedNotes[index]
    const nextIds =
      input.next_note_ids !== undefined
        ? deduplicateIds(input.next_note_ids)
        : existing.next_note_ids

    if (
      input.next_note_ids !== undefined &&
      wouldCreateCycle(id, nextIds, storedNotes)
    ) {
      throw createLocalizedError({
        en: 'Cannot link this card as next because it would create a circular reference',
        ja: '循環参照となるため、この付箋を続きに設定できません',
      })
    }

    const nextTagIds =
      input.tagNames !== undefined
        ? await this.resolveTagIds(input.tagNames)
        : existing.tagIds

    const updated: StoredNote = {
      ...existing,
      content: input.content !== undefined ? input.content : existing.content,
      color: input.color !== undefined ? input.color : existing.color,
      is_pinned:
        input.is_pinned !== undefined ? input.is_pinned : existing.is_pinned,
      next_note_ids: nextIds,
      ...(input.image_id !== undefined
        ? { image_id: input.image_id }
        : existing.image_id
          ? { image_id: existing.image_id }
          : {}),
      updated_at: new Date().toISOString(),
      tagIds: nextTagIds,
    }

    storedNotes[index] = updated
    this.writeStoredNotes(storedNotes)
    this.cleanupUnusedTags(storedNotes)
    if (existing.image_id && existing.image_id !== updated.image_id) {
      await this.cleanupOrphanedImages([existing.image_id], storedNotes)
    }

    const allTags = await this.readTags()
    return this.hydrateNotes([updated], allTags)[0]
  }

  async deleteNote(id: string): Promise<void> {
    const storedNotes = await this.readStoredNotes()
    const targetImageId = storedNotes.find((n) => n.id === id)?.image_id
    const now = new Date().toISOString()
    const filtered = relinkNotesOnDelete(storedNotes, id, now)
    if (filtered === storedNotes) return

    this.writeStoredNotes(filtered)
    await this.cleanupUnusedTags(filtered)
    await this.cleanupOrphanedImages([targetImageId], filtered)
  }

  async bulkAddTag(noteIds: string[], tagName: string): Promise<void> {
    const targetIds = new Set(noteIds)
    const trimmed = tagName.trim()
    if (targetIds.size === 0 || !trimmed) return

    const [resolvedTagId] = await this.resolveTagIds([trimmed])
    if (!resolvedTagId) return

    const now = new Date().toISOString()
    const storedNotes = await this.readStoredNotes()
    const updated = storedNotes.map((n) => {
      if (!targetIds.has(n.id) || n.tagIds.includes(resolvedTagId)) return n
      return {
        ...n,
        tagIds: [...n.tagIds, resolvedTagId],
        updated_at: now,
      }
    })
    this.writeStoredNotes(updated)
  }

  async bulkRemoveTag(noteIds: string[], tagName: string): Promise<void> {
    const targetIds = new Set(noteIds)
    const key = tagName.trim().toLowerCase()
    if (targetIds.size === 0 || !key) return

    const targetTagIds = new Set(
      (await this.readTags())
        .filter((t) => t.name.trim().toLowerCase() === key)
        .map((t) => t.id),
    )
    if (targetTagIds.size === 0) return

    const now = new Date().toISOString()
    const storedNotes = await this.readStoredNotes()
    const updated = storedNotes.map((n) => {
      if (!targetIds.has(n.id)) return n
      const nextTagIds = n.tagIds.filter((tid) => !targetTagIds.has(tid))
      if (nextTagIds.length === n.tagIds.length) return n
      return {
        ...n,
        tagIds: nextTagIds,
        updated_at: now,
      }
    })
    this.writeStoredNotes(updated)
    await this.cleanupUnusedTags(updated)
  }

  async bulkUpdateColor(noteIds: string[], color: NoteColor): Promise<void> {
    const targetIds = new Set(noteIds)
    if (targetIds.size === 0) return

    const now = new Date().toISOString()
    const storedNotes = await this.readStoredNotes()
    const updated = storedNotes.map((n) =>
      targetIds.has(n.id) ? { ...n, color, updated_at: now } : n,
    )
    this.writeStoredNotes(updated)
  }

  async bulkUpdatePinned(noteIds: string[], isPinned: boolean): Promise<void> {
    const targetIds = new Set(noteIds)
    if (targetIds.size === 0) return

    const now = new Date().toISOString()
    const storedNotes = await this.readStoredNotes()
    const updated = storedNotes.map((n) =>
      targetIds.has(n.id) ? { ...n, is_pinned: isPinned, updated_at: now } : n,
    )
    this.writeStoredNotes(updated)
  }

  async bulkDeleteNotes(noteIds: string[]): Promise<void> {
    if (noteIds.length === 0) return
    const storedNotes = await this.readStoredNotes()
    const deletedSet = new Set(noteIds)
    const candidateImageIds = storedNotes
      .filter((n) => deletedSet.has(n.id))
      .map((n) => n.image_id)
    const now = new Date().toISOString()
    const cleaned = deleteNotesAndCleanLinks(storedNotes, noteIds, now)
    this.writeStoredNotes(cleaned)
    await this.cleanupUnusedTags(cleaned)
    await this.cleanupOrphanedImages(candidateImageIds, cleaned)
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
    const storedNotes = await this.readStoredNotes()
    const updated = storedNotes.map((n) => {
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
    })
    this.writeStoredNotes(updated)
  }

  async getImageBlob(imageId: string): Promise<Blob | null> {
    return this.imageStore.get(imageId)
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

    const tagMap = new Map<string, Tag>()
    const storedNotes: StoredNote[] = snapshot.notes.map((n) => {
      for (const t of n.tags) {
        if (!tagMap.has(t.id)) {
          tagMap.set(t.id, { ...t })
        }
      }
      return {
        id: n.id,
        user_id: n.user_id,
        next_note_ids: [...n.next_note_ids],
        content: n.content,
        color: n.color,
        is_pinned: n.is_pinned,
        ...(typeof n.sort_order === 'number'
          ? { sort_order: n.sort_order }
          : {}),
        ...(typeof n.pinned_sort_order === 'number'
          ? { pinned_sort_order: n.pinned_sort_order }
          : {}),
        ...(n.image_id ? { image_id: n.image_id } : {}),
        created_at: n.created_at,
        updated_at: n.updated_at,
        tagIds: n.tags.map((t) => t.id),
      }
    })

    this.writeTags(Array.from(tagMap.values()))
    this.writeStoredNotes(storedNotes)
    await this.saveTagConfigs(snapshot.tagConfigs)
    if (snapshot.decks !== undefined) {
      await this.saveDecks(snapshot.decks)
    }
  }
}
