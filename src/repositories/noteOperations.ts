import {
  cleanupTagFromDecks,
  createLocalizedError,
  deduplicateIds,
  deleteNotesAndCleanLinks,
  getNextMinSortOrder,
  hydrateExportedNotes,
  relinkNotesOnDelete,
  replaceTagInDecks,
  rescueStoredNotes,
  toExportedNotes,
  validateNoteContent,
  wouldCreateCycle,
  type ExportedNote,
  type Locale,
} from '../domain'
import type {
  CreateNoteInput,
  Deck,
  Note,
  NoteColor,
  Tag,
  UpdateNoteInput,
} from '../types'

/**
 * 既存の修復警告リストへ未登録のメッセージのみを重複なく追記する。
 */
export function appendUniqueWarnings(
  target: string[],
  incoming: string[],
): void {
  for (const msg of incoming) {
    if (!target.includes(msg)) {
      target.push(msg)
    }
  }
}

/**
 * ExportedNote 配列に対して破損・欠損データの救済処理を実行する。
 */
export function rescueSnapshotNotes(
  rawNotes: unknown[],
  options: { defaultUserId: string; locale?: Locale },
): { notes: ExportedNote[]; repaired: boolean; warnings: string[] } {
  return rescueStoredNotes<ExportedNote>(rawNotes, {
    defaultUserId: options.defaultUserId,
    mode: 'exported',
    locale: options.locale,
  })
}

/**
 * タグ名配列を既存タグまたは新規 Tag オブジェクト配列へ解決する。
 */
export function buildTagsForNote(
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

/**
 * ノート配列が参照している一意な image_id 一覧を返す。
 */
export function collectReferencedImageIds(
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

/**
 * 更新前のノート配列でのみ参照され、更新後には参照されなくなった image_id 一覧を返す。
 */
export function findOrphanedImageIds(
  previousNotes: Array<{ image_id?: string | null }>,
  nextNotes: Array<{ image_id?: string | null }>,
): string[] {
  const prevIds = collectReferencedImageIds(previousNotes)
  if (prevIds.length === 0) return []
  const nextSet = new Set(collectReferencedImageIds(nextNotes))
  return prevIds.filter((id) => !nextSet.has(id))
}

/**
 * 新規ノートを作成し、先頭に追加した Note 配列を返す。
 */
export function applyCreateNote(
  currentNotes: Note[],
  currentTags: Tag[],
  input: CreateNoteInput,
  options: {
    userId: string
    createdId: string
    now: string
    validateLinkTargets?: boolean
  },
): Note[] {
  validateNoteContent(input.content)
  const nextIds = deduplicateIds(input.next_note_ids ?? [])

  if (options.validateLinkTargets) {
    for (const nextId of nextIds) {
      if (!currentNotes.some((n) => n.id === nextId)) {
        throw createLocalizedError({
          en: 'Specified target card does not exist',
          ja: '指定されたリンク先の Card が存在しません',
        })
      }
    }
  }

  const newNote: Note = {
    id: options.createdId,
    user_id: options.userId,
    next_note_ids: nextIds,
    content: input.content,
    color: input.color ?? 'default',
    is_pinned: input.is_pinned ?? false,
    sort_order: getNextMinSortOrder(currentNotes),
    ...(input.image_id ? { image_id: input.image_id } : {}),
    created_at: options.now,
    updated_at: options.now,
    tags: buildTagsForNote(input.tagNames, currentTags, options.userId),
  }
  return [newNote, ...currentNotes]
}

/**
 * 親ノート parentId の next_note_ids へ新規ノート ID を追加しつつ新規ノートを作成する。
 */
export function applyCreateLinkedNote(
  currentNotes: Note[],
  currentTags: Tag[],
  parentId: string,
  input: CreateNoteInput,
  options: {
    userId: string
    createdId: string
    now: string
  },
): Note[] {
  validateNoteContent(input.content)
  const parentExists = currentNotes.some((n) => n.id === parentId)
  if (!parentExists) {
    throw createLocalizedError({
      en: `Parent card not found: ${parentId}`,
      ja: `親 Card が見つかりません: ${parentId}`,
    })
  }

  const newNote: Note = {
    id: options.createdId,
    user_id: options.userId,
    next_note_ids: deduplicateIds(input.next_note_ids ?? []),
    content: input.content,
    color: input.color ?? 'default',
    is_pinned: input.is_pinned ?? false,
    sort_order: getNextMinSortOrder(currentNotes),
    ...(input.image_id ? { image_id: input.image_id } : {}),
    created_at: options.now,
    updated_at: options.now,
    tags: buildTagsForNote(input.tagNames, currentTags, options.userId),
  }

  const updatedNotes = currentNotes.map((n) =>
    n.id === parentId
      ? {
          ...n,
          next_note_ids: deduplicateIds([
            ...n.next_note_ids,
            options.createdId,
          ]),
          updated_at: options.now,
        }
      : n,
  )
  return [newNote, ...updatedNotes]
}

/**
 * 指定 ID のノートを更新し、新しい Note 配列を返す。
 */
export function applyUpdateNote(
  currentNotes: Note[],
  currentTags: Tag[],
  id: string,
  input: UpdateNoteInput,
  options: {
    userId: string
    now: string
    validateLinkTargets?: boolean
  },
): Note[] {
  if (input.content !== undefined) {
    validateNoteContent(input.content)
  }

  const target = currentNotes.find((n) => n.id === id)
  if (!target) {
    throw createLocalizedError({
      en: `Card not found: ${id}`,
      ja: `Card が見つかりません: ${id}`,
    })
  }

  const nextIds =
    input.next_note_ids !== undefined
      ? deduplicateIds(input.next_note_ids)
      : target.next_note_ids

  if (input.next_note_ids !== undefined) {
    if (options.validateLinkTargets) {
      for (const nextId of nextIds) {
        if (!currentNotes.some((n) => n.id === nextId)) {
          throw createLocalizedError({
            en: 'Specified target card does not exist',
            ja: '指定されたリンク先の Card が存在しません',
          })
        }
      }
    }
    if (wouldCreateCycle(id, nextIds, currentNotes)) {
      throw createLocalizedError({
        en: 'Cannot link this card as next because it would create a circular reference',
        ja: '循環参照となるため、この Card を続きに設定できません',
      })
    }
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
    updated_at: options.now,
    tags:
      input.tagNames !== undefined
        ? buildTagsForNote(input.tagNames, currentTags, options.userId)
        : target.tags,
  }

  return currentNotes.map((n) => (n.id === id ? updated : n))
}

/**
 * 指定 ID のノートを削除し、連結リンクを張り直した Note 配列を返す。
 */
export function applyDeleteNote(
  currentNotes: Note[],
  id: string,
  now: string,
): Note[] {
  return relinkNotesOnDelete(currentNotes, id, now)
}

/**
 * 複数ノートへ指定タグを一括追加する。
 */
export function applyBulkAddTag(
  currentNotes: Note[],
  currentTags: Tag[],
  noteIds: string[],
  tagName: string,
  options: { userId: string; now: string },
): Note[] {
  const targetIds = new Set(noteIds)
  const trimmed = tagName.trim()
  if (targetIds.size === 0 || !trimmed) return currentNotes

  const [tagToAdd] = buildTagsForNote([trimmed], currentTags, options.userId)
  if (!tagToAdd) return currentNotes
  const key = tagToAdd.name.trim().toLowerCase()
  return currentNotes.map((n) => {
    if (!targetIds.has(n.id)) return n
    if (n.tags.some((t) => t.name.trim().toLowerCase() === key)) return n
    return {
      ...n,
      tags: [...n.tags, tagToAdd],
      updated_at: options.now,
    }
  })
}

/**
 * 複数ノートから指定タグを一括削除する。
 */
export function applyBulkRemoveTag(
  currentNotes: Note[],
  noteIds: string[],
  tagName: string,
  now: string,
): Note[] {
  const targetIds = new Set(noteIds)
  const key = tagName.trim().toLowerCase()
  if (targetIds.size === 0 || !key) return currentNotes

  return currentNotes.map((n) => {
    if (!targetIds.has(n.id)) return n
    const nextTags = n.tags.filter((t) => t.name.trim().toLowerCase() !== key)
    if (nextTags.length === n.tags.length) return n
    return {
      ...n,
      tags: nextTags,
      updated_at: now,
    }
  })
}

/**
 * 複数ノートのカラーを一括更新する。
 */
export function applyBulkUpdateColor(
  currentNotes: Note[],
  noteIds: string[],
  color: NoteColor,
  now: string,
): Note[] {
  const targetIds = new Set(noteIds)
  if (targetIds.size === 0) return currentNotes

  return currentNotes.map((n) =>
    targetIds.has(n.id) ? { ...n, color, updated_at: now } : n,
  )
}

/**
 * 複数ノートのピン留め状態を一括更新する。
 */
export function applyBulkUpdatePinned(
  currentNotes: Note[],
  noteIds: string[],
  isPinned: boolean,
): Note[] {
  const targetIds = new Set(noteIds)
  if (targetIds.size === 0) return currentNotes

  return currentNotes.map((n) =>
    targetIds.has(n.id) ? { ...n, is_pinned: isPinned } : n,
  )
}

/**
 * 複数ノートを一括削除し、削除対象へのリンクを除去した Note 配列を返す。
 */
export function applyBulkDeleteNotes(
  currentNotes: Note[],
  noteIds: string[],
  now: string,
): Note[] {
  if (noteIds.length === 0) return currentNotes
  return deleteNotesAndCleanLinks(currentNotes, noteIds, now)
}

/**
 * ノートの並び順（sort_order / pinned_sort_order）を一括更新する。
 */
export function applyUpdateNoteOrders(
  currentNotes: Note[],
  updates: Array<{
    id: string
    sort_order?: number
    pinned_sort_order?: number
  }>,
): Note[] {
  if (updates.length === 0) return currentNotes
  const updateMap = new Map(updates.map((u) => [u.id, u]))
  return currentNotes.map((n) => {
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
}

/**
 * ExportedNote 配列および Deck 配列から指定タグ群を削除する。
 * 対象タグが空の場合は null を返す。
 */
export function applyDeleteTags(
  notes: ExportedNote[],
  decks: Deck[],
  tagNames: string[],
): { notes: ExportedNote[]; decks: Deck[] } | null {
  const targetKeys = new Set(
    tagNames.map((n) => n.trim().toLowerCase()).filter(Boolean),
  )
  if (targetKeys.size === 0) return null

  const currentHydrated = hydrateExportedNotes(notes)
  const nextNotes = currentHydrated.notes.map((n) => ({
    ...n,
    tags: n.tags.filter((t) => !targetKeys.has(t.name.trim().toLowerCase())),
  }))
  const nextDecks = cleanupTagFromDecks(decks, tagNames)
  return {
    notes: toExportedNotes(nextNotes),
    decks: nextDecks,
  }
}

/**
 * ExportedNote 配列および Deck 配列内の指定タグを改名する。
 * 変更不要または元タグが存在しない場合は null を返す。
 */
export function applyRenameTag(
  notes: ExportedNote[],
  decks: Deck[],
  oldName: string,
  newName: string,
): { notes: ExportedNote[]; decks: Deck[] } | null {
  const trimmedOld = oldName.trim()
  const trimmedNew = newName.trim()
  if (!trimmedOld || !trimmedNew || trimmedOld === trimmedNew) return null

  const oldKey = trimmedOld.toLowerCase()
  const newKey = trimmedNew.toLowerCase()
  const currentHydrated = hydrateExportedNotes(notes)
  const sourceTag = currentHydrated.tags.find(
    (t) => t.name.trim().toLowerCase() === oldKey,
  )
  if (!sourceTag) return null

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

  const nextDecks = replaceTagInDecks(decks, sourceTag.name, resolvedNewName)
  return {
    notes: toExportedNotes(nextNotes),
    decks: nextDecks,
  }
}
