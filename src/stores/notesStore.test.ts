import { createRoot, createSignal } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'
import { ByosNoteRepository, type NoteRepository } from '../repositories'
import type { RemoteStorageProvider } from '../byos'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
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
    renameTag: vi.fn(async (oldName: string, newName: string) => {
      const oldKey = oldName.trim().toLowerCase()
      const newKey = newName.trim().toLowerCase()
      const source = tags.find((t) => t.name.trim().toLowerCase() === oldKey)
      if (!source) return
      const target = tags.find(
        (t) => t.name.trim().toLowerCase() === newKey && t.id !== source.id,
      )
      if (!target) {
        tags = tags.map((t) =>
          t.id === source.id ? { ...t, name: newName.trim() } : t,
        )
        notes = notes.map((n) => ({
          ...n,
          tags: n.tags.map((t) =>
            t.id === source.id ? { ...t, name: newName.trim() } : t,
          ),
        }))
        return
      }
      tags = tags.filter((t) => t.id !== source.id)
      notes = notes.map((n) => {
        if (!n.tags.some((t) => t.id === source.id)) return n
        const seen = new Set<string>()
        const nextTags: Tag[] = []
        for (const t of n.tags) {
          const next = t.id === source.id ? target : t
          if (!seen.has(next.id)) {
            seen.add(next.id)
            nextTags.push(next)
          }
        }
        return { ...n, tags: nextTags }
      })
    }),
    bulkAddTag: vi.fn(async () => undefined),
    bulkRemoveTag: vi.fn(async (noteIds: string[], tagName: string) => {
      const targetIds = new Set(noteIds)
      notes = notes.map((n) =>
        targetIds.has(n.id)
          ? { ...n, tags: n.tags.filter((t) => t.name !== tagName) }
          : n,
      )
      tags = Array.from(
        new Map(notes.flatMap((n) => n.tags.map((t) => [t.id, t]))).values(),
      )
    }),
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

  it('bulkRemoveTag により全ノートから消滅したタグの選択・除外フィルタを自動除去する', async () => {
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
            tags: [{ id: 't1', name: 'old', user_id: 'u1' }],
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
            tags: [{ id: 't2', name: 'keep', user_id: 'u1' }],
          },
        ])
        const [repoSignal] = createSignal(repo)
        const store = createNotesStore({ repository: repoSignal })

        void (async () => {
          try {
            await store.reload()

            // 選択フィルタ中のタグが全ノートから除去された場合
            store.selectTag('t1')
            expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1'])
            await store.bulkRemoveTag(['n1'], 'old')
            expect(store.selectedTagIds()).toEqual([])
            expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1', 'n2'])

            // 除外フィルタ中のタグが全ノートから除去された場合
            store.excludeTag('t2')
            expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1'])
            await store.bulkRemoveTag(['n2'], 'keep')
            expect(store.excludedTagIds()).toEqual([])
            expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1', 'n2'])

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

  it('renameTag でタグ統合したとき適用中フィルタの旧タグ ID を統合先 ID へ付け替えて重複除去する', async () => {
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
            tags: [
              { id: 't1', name: 'old', user_id: 'u1' },
              { id: 't2', name: 'target', user_id: 'u1' },
            ],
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
            tags: [{ id: 't2', name: 'target', user_id: 'u1' }],
          },
        ])
        const [repoSignal] = createSignal(repo)
        const store = createNotesStore({ repository: repoSignal })

        void (async () => {
          try {
            await store.reload()

            // t1 と t2 の両方を Include 中に t1 -> t2 へ統合すると、t2 のみに重複除去される
            store.selectTag('t1')
            store.selectTag('t2')
            expect(store.selectedTagIds()).toEqual(['t1', 't2'])

            await store.renameTag('old', 'target')
            expect(store.selectedTagIds()).toEqual(['t2'])
            expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1', 'n2'])

            // 除外フィルタ中のタグをリネームしたときも維持される
            store.clearFilters()
            store.excludeTag('t2')
            await store.renameTag('target', 'TargetRenamed')
            expect(store.excludedTagIds()).toEqual(['t2'])
            expect(store.filteredNotes()).toEqual([])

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

  it('syncFromRemote の進行中に重ねて呼ばれた非強制同期は重複実行せず合流し、非 silent 側へエラーも伝播する', async () => {
    const snapshotStore = new InMemorySnapshotStore()
    await snapshotStore.save('notes-store-dedup-test', {
      notes: [],
      tagConfigs: [],
      decks: [],
      revision: '"etag-1"',
      baseRevision: '"etag-1"',
      hasPendingChanges: false,
      updatedAt: '2026-12-01T00:00:00.000Z',
    })

    await new Promise<void>((resolve, reject) => {
      createRoot((dispose) => {
        let releasePull!: () => void
        const pullGate = new Promise<void>((r) => {
          releasePull = r
        })
        let pullCount = 0

        const remote: RemoteStorageProvider = {
          providerType: 's3',
          pull: async () => {
            pullCount += 1
            await pullGate
            throw new TypeError('Failed to fetch')
          },
          pullRawFile: async () => ({
            content: '',
            revision: null,
            etag: null,
            notModified: false,
            exists: false,
          }),
          pullBinaryFile: async () => null,
          commitBatch: async () => ({ revision: null, etag: null }),
        }

        const repo = new ByosNoteRepository({
          snapshotKey: 'notes-store-dedup-test',
          snapshotStore,
          remoteProvider: remote,
          getToken: async () => 'sigv4',
        })
        const [repoSignal] = createSignal<NoteRepository>(repo)
        const store = createNotesStore({ repository: repoSignal })

        void (async () => {
          try {
            // init() の silent 同期が始まるのを待ってから手動の非 silent 同期を重ねる
            await new Promise((r) => setTimeout(r, 10))
            const manualSync = store.syncFromRemote(false)
            releasePull()
            await manualSync

            expect(pullCount).toBe(1)
            expect(store.error()).toContain('Failed to fetch')
            expect(store.isSyncing()).toBe(false)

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
