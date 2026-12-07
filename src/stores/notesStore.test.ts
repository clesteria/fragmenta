import { createRoot, createSignal } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'
import type { NoteRepository } from '../repositories'
import type {
  CreateNoteInput,
  Deck,
  Note,
  Tag,
  TagConfig,
  UpdateNoteInput,
} from '../types'
import { createNotesStore } from './notesStore'

function createMockRepository(initialNotes: Note[]): NoteRepository {
  let notes = structuredClone(initialNotes)
  let tags: Tag[] = Array.from(
    new Map(initialNotes.flatMap((n) => n.tags.map((t) => [t.id, t]))).values(),
  )
  let tagConfigs: TagConfig[] = []
  let decks: Deck[] = []
  let seq = 1

  return {
    getAllNotes: vi.fn(async () => structuredClone(notes)),
    getAllTags: vi.fn(async () => structuredClone(tags)),
    getTagConfigs: vi.fn(async () => structuredClone(tagConfigs)),
    saveTagConfigs: vi.fn(async (next: TagConfig[]) => {
      tagConfigs = structuredClone(next)
      return structuredClone(tagConfigs)
    }),
    getDecks: vi.fn(async () => structuredClone(decks)),
    saveDecks: vi.fn(async (next: Deck[]) => {
      decks = structuredClone(next)
      return structuredClone(decks)
    }),
    createNote: vi.fn(async (input: CreateNoteInput) => {
      const created: Note = {
        id: `created-${seq++}`,
        user_id: 'u1',
        next_note_ids: input.next_note_ids ?? [],
        content: input.content,
        color: input.color ?? 'default',
        is_pinned: input.is_pinned ?? false,
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-01T00:00:00.000Z',
        tags: [],
      }
      notes = [created, ...notes]
      return structuredClone(created)
    }),
    updateNote: vi.fn(async (id: string, input: UpdateNoteInput) => {
      notes = notes.map((n) =>
        n.id === id
          ? {
              ...n,
              ...(input.content !== undefined
                ? { content: input.content }
                : {}),
              ...(input.is_pinned !== undefined
                ? { is_pinned: input.is_pinned }
                : {}),
            }
          : n,
      )
      return structuredClone(notes.find((n) => n.id === id)!)
    }),
    deleteNote: vi.fn(async (id: string) => {
      notes = notes.filter((n) => n.id !== id)
    }),
    deleteTags: vi.fn(async (tagNames: string[]) => {
      const drop = new Set(tagNames)
      tags = tags.filter((t) => !drop.has(t.name))
    }),
    bulkAddTag: vi.fn(async () => undefined),
    bulkRemoveTag: vi.fn(async () => undefined),
    bulkUpdateColor: vi.fn(async () => undefined),
    bulkUpdatePinned: vi.fn(async () => undefined),
    bulkDeleteNotes: vi.fn(async (ids: string[]) => {
      const drop = new Set(ids)
      notes = notes.filter((n) => !drop.has(n.id))
    }),
    updateNoteOrders: vi.fn(async () => undefined),
    getImageBlob: vi.fn(async () => null),
    restoreSnapshot: vi.fn(async (snapshot) => {
      notes = structuredClone(snapshot.notes)
      tagConfigs = structuredClone(snapshot.tagConfigs)
      if (snapshot.decks) decks = structuredClone(snapshot.decks)
    }),
  }
}

describe('createNotesStore', () => {
  it('reconcile により既存ノートのオブジェクト参照を維持したまま対象ノートのみ更新・削除・Undo 復元できる', async () => {
    await new Promise<void>((resolve, reject) => {
      createRoot((dispose) => {
        const repo = createMockRepository([
          {
            id: 'n1',
            user_id: 'u1',
            next_note_ids: [],
            content: 'note 1',
            color: 'default',
            is_pinned: false,
            created_at: '2026-12-01T00:00:00.000Z',
            updated_at: '2026-12-01T00:00:00.000Z',
            tags: [],
          },
          {
            id: 'n2',
            user_id: 'u1',
            next_note_ids: [],
            content: 'note 2',
            color: 'default',
            is_pinned: false,
            created_at: '2026-12-01T00:00:00.000Z',
            updated_at: '2026-12-01T00:00:00.000Z',
            tags: [],
          },
        ])
        const [repoSignal] = createSignal(repo)
        const store = createNotesStore({ repository: repoSignal })

        void (async () => {
          try {
            await store.reload()
            expect(store.notes().map((n) => n.id)).toEqual(['n1', 'n2'])
            const n2RefBefore = store.notes()[1]

            await store.commitUpdateNote(
              'n1',
              { content: 'updated 1', is_pinned: true },
              null,
            )
            expect(store.notes()[0].content).toBe('updated 1')
            expect(store.notes()[0].is_pinned).toBe(true)
            // reconcile({ key: 'id' }) により未変更ノートは同一 Proxy 参照が保たれる
            expect(store.notes()[1]).toBe(n2RefBefore)

            await store.commitDeleteNote('n1', null)
            expect(store.notes().map((n) => n.id)).toEqual(['n2'])
            expect(store.deleteUndo()).not.toBeNull()

            await store.undoDelete()
            expect(store.notes().map((n) => n.id)).toEqual(['n1', 'n2'])

            dispose()
            resolve()
          } catch (err) {
            dispose()
            reject(err)
          }
        })()
      })
    })
  })
})
