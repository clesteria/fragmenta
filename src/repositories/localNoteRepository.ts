import { wouldCreateCycle } from '../domain'
import type { CreateNoteInput, Note, Tag, UpdateNoteInput } from '../types'
import type { NoteRepository } from './noteRepository'
import { SAMPLE_NOTES, SAMPLE_TAGS } from './sampleData'

const STORAGE_KEY_NOTES = 'knowledge_husen_notes_v1'
const STORAGE_KEY_TAGS = 'knowledge_husen_tags_v1'
const LOCAL_USER_ID = 'local-user'

interface StoredNote {
  id: string
  user_id: string
  next_note_id: string | null
  title: string
  content: string
  color: Note['color']
  is_pinned: boolean
  created_at: string
  updated_at: string
  tagIds: string[]
}

/**
 * ブラウザの localStorage を永続化先とする NoteRepository 実装。
 */
export class LocalNoteRepository implements NoteRepository {
  private ensureInitialized(): void {
    if (localStorage.getItem(STORAGE_KEY_NOTES) === null) {
      const initialTags: Tag[] = SAMPLE_TAGS.map((t) => ({ ...t }))
      const initialNotes: StoredNote[] = SAMPLE_NOTES.map((n) => ({
        id: n.id,
        user_id: n.user_id,
        next_note_id: n.next_note_id,
        title: n.title,
        content: n.content,
        color: n.color,
        is_pinned: n.is_pinned,
        created_at: n.created_at,
        updated_at: n.updated_at,
        tagIds: n.tags.map((t) => t.id),
      }))
      localStorage.setItem(STORAGE_KEY_TAGS, JSON.stringify(initialTags))
      localStorage.setItem(STORAGE_KEY_NOTES, JSON.stringify(initialNotes))
    }
  }

  private readTags(): Tag[] {
    this.ensureInitialized()
    const raw = localStorage.getItem(STORAGE_KEY_TAGS)
    if (!raw) return []
    return JSON.parse(raw) as Tag[]
  }

  private writeTags(tags: Tag[]): void {
    localStorage.setItem(STORAGE_KEY_TAGS, JSON.stringify(tags))
  }

  private readStoredNotes(): StoredNote[] {
    this.ensureInitialized()
    const raw = localStorage.getItem(STORAGE_KEY_NOTES)
    if (!raw) return []
    return JSON.parse(raw) as StoredNote[]
  }

  private writeStoredNotes(notes: StoredNote[]): void {
    localStorage.setItem(STORAGE_KEY_NOTES, JSON.stringify(notes))
  }

  private resolveTagIds(tagNames: string[] | undefined): string[] {
    if (!tagNames) return []
    const allTags = this.readTags()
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
      next_note_id: sn.next_note_id,
      title: sn.title,
      content: sn.content,
      color: sn.color,
      is_pinned: sn.is_pinned,
      created_at: sn.created_at,
      updated_at: sn.updated_at,
      tags: sn.tagIds
        .map((id) => tagMap.get(id))
        .filter((t): t is Tag => t !== undefined),
    }))
  }

  private cleanupUnusedTags(storedNotes: StoredNote[]): void {
    const usedTagIds = new Set<string>()
    for (const note of storedNotes) {
      for (const tid of note.tagIds) {
        usedTagIds.add(tid)
      }
    }
    const allTags = this.readTags()
    const remaining = allTags.filter((t) => usedTagIds.has(t.id))
    if (remaining.length !== allTags.length) {
      this.writeTags(remaining)
    }
  }

  async getAllNotes(): Promise<Note[]> {
    const storedNotes = this.readStoredNotes()
    const allTags = this.readTags()
    return this.hydrateNotes(storedNotes, allTags)
  }

  async getAllTags(): Promise<Tag[]> {
    return this.readTags()
  }

  async createNote(input: CreateNoteInput): Promise<Note> {
    const now = new Date().toISOString()
    const tagIds = this.resolveTagIds(input.tagNames)
    const storedNotes = this.readStoredNotes()

    const newNote: StoredNote = {
      id: crypto.randomUUID(),
      user_id: LOCAL_USER_ID,
      next_note_id: input.next_note_id ?? null,
      title: input.title ?? '',
      content: input.content,
      color: input.color ?? 'default',
      is_pinned: input.is_pinned ?? false,
      created_at: now,
      updated_at: now,
      tagIds,
    }

    storedNotes.unshift(newNote)
    this.writeStoredNotes(storedNotes)

    const allTags = this.readTags()
    return this.hydrateNotes([newNote], allTags)[0]
  }

  async updateNote(id: string, input: UpdateNoteInput): Promise<Note> {
    const storedNotes = this.readStoredNotes()
    const index = storedNotes.findIndex((n) => n.id === id)
    if (index === -1) {
      throw new Error(`Note not found: ${id}`)
    }

    const existing = storedNotes[index]
    if (
      input.next_note_id !== undefined &&
      wouldCreateCycle(id, input.next_note_id, storedNotes)
    ) {
      throw new Error('循環参照となるため、この付箋を続きに設定できません')
    }

    const nextTagIds =
      input.tagNames !== undefined
        ? this.resolveTagIds(input.tagNames)
        : existing.tagIds

    const updated: StoredNote = {
      ...existing,
      title: input.title !== undefined ? input.title : existing.title,
      content: input.content !== undefined ? input.content : existing.content,
      color: input.color !== undefined ? input.color : existing.color,
      is_pinned:
        input.is_pinned !== undefined ? input.is_pinned : existing.is_pinned,
      next_note_id:
        input.next_note_id !== undefined
          ? input.next_note_id
          : existing.next_note_id,
      updated_at: new Date().toISOString(),
      tagIds: nextTagIds,
    }

    storedNotes[index] = updated
    this.writeStoredNotes(storedNotes)
    this.cleanupUnusedTags(storedNotes)

    const allTags = this.readTags()
    return this.hydrateNotes([updated], allTags)[0]
  }

  async deleteNote(id: string): Promise<void> {
    const storedNotes = this.readStoredNotes()
    const target = storedNotes.find((n) => n.id === id)
    if (!target) return

    const nextAfterTarget = target.next_note_id ?? null
    const now = new Date().toISOString()

    // 中間付箋の削除時、参照元 A の next_note_id を削除対象 B の next_note_id（C または null）へ繋ぎ直す
    const filtered = storedNotes
      .filter((n) => n.id !== id)
      .map((n) => {
        if (n.next_note_id !== id) return n
        return {
          ...n,
          next_note_id: nextAfterTarget === n.id ? null : nextAfterTarget,
          updated_at: now,
        }
      })

    this.writeStoredNotes(filtered)
    this.cleanupUnusedTags(filtered)
  }
}
