import { createRoot, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'
import {
  ByosNoteRepository,
  type LinkedNoteCreatableRepository,
  type NoteRepository,
  type SyncableNoteRepository,
} from '../repositories'
import type { RemoteStorageProvider } from '../byos'
import { InMemoryImageStore } from '../storage/imageStore'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import type {
  CreateNoteInput,
  Deck,
  Note,
  Tag,
  UpdateNoteInput,
} from '../types'
import { createNotesStore } from './notesStore'

function createMockRepository(initialNotes: Note[]): NoteRepository {
  let notes = structuredClone(initialNotes)
  let tags: Tag[] = Array.from(
    new Map(initialNotes.flatMap((n) => n.tags.map((t) => [t.id, t]))).values(),
  )
  let decks: Deck[] = []
  let seq = 1

  return {
    getAllNotes: vi.fn(async () => structuredClone(notes)),
    getAllTags: vi.fn(async () => structuredClone(tags)),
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
        const repoSignal = () => repo
        const store = createNotesStore({ repository: repoSignal })

        void (async () => {
          try {
            await store.reload()
            expect(store.notes().map((n) => n.id)).toEqual(['n1', 'n2'])
            const n2RefBefore = store.notes()[1]

            await store.commitUpdateNote('n1', {
              content: 'updated 1',
              is_pinned: true,
            })
            expect(store.notes()[0].content).toBe('updated 1')
            expect(store.notes()[0].is_pinned).toBe(true)
            // reconcile({ key: 'id' }) により未変更ノートは同一 Proxy 参照が保たれる
            expect(store.notes()[1]).toBe(n2RefBefore)

            await store.commitDeleteNote('n1')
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
        const repoSignal = () => repo
        const store = createNotesStore({ repository: repoSignal })

        void (async () => {
          try {
            await store.reload()

            // 選択フィルタ中のタグが全ノートから除去された場合
            store.selectTag('t1')
            flush()
            expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1'])
            await store.bulkRemoveTag(['n1'], 'old')
            flush()
            expect(store.selectedTagIds()).toEqual([])
            expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1', 'n2'])

            // 除外フィルタ中のタグが全ノートから除去された場合
            store.excludeTag('t2')
            flush()
            expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1'])
            await store.bulkRemoveTag(['n2'], 'keep')
            flush()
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
        const repoSignal = () => repo
        const store = createNotesStore({ repository: repoSignal })

        void (async () => {
          try {
            await store.reload()

            // t1 と t2 の両方を Include 中に t1 -> t2 へ統合すると、t2 のみに重複除去される
            store.selectTag('t1')
            flush()
            store.selectTag('t2')
            flush()
            expect(store.selectedTagIds()).toEqual(['t1', 't2'])

            await store.renameTag('old', 'target')
            flush()
            expect(store.selectedTagIds()).toEqual(['t2'])
            expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1', 'n2'])

            // 除外フィルタ中のタグをリネームしたときも維持される
            store.clearFilters()
            flush()
            store.excludeTag('t2')
            flush()
            await store.renameTag('target', 'TargetRenamed')
            flush()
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
          imageStore: new InMemoryImageStore(),
          remoteProvider: remote,
          getToken: async () => 'sigv4',
        })
        const repoSignal = () => repo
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

  it('SyncableNoteRepository 契約のみを満たすオブジェクトでも同期対応ストアとして動作する', async () => {
    const base = createMockRepository([])
    const commitCreateNote = vi.fn(async (input: CreateNoteInput) => {
      const created: Note = {
        id: 'sync-created-1',
        user_id: 'u1',
        next_note_ids: [],
        content: input.content,
        color: input.color ?? 'default',
        is_pinned: input.is_pinned ?? false,
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-01T00:00:00.000Z',
        tags: [],
      }
      return {
        createdId: created.id,
        result: {
          status: 'committed' as const,
          notes: [created],
          tags: [],
          revision: 'rev-2',
        },
      }
    })
    const markPendingChanges = vi.fn()
    const syncableRepo: SyncableNoteRepository = {
      ...base,
      getRevision: vi.fn(() => 'rev-1'),
      hasPendingChanges: vi.fn(() => true),
      markPendingChanges,
      syncFromRemote: vi.fn(async () => ({
        updated: false,
        notes: [],
        tags: [],
        revision: 'rev-1',
        hasPendingChanges: true,
      })),
      checkRemoteUpdate: vi.fn(async () => false),
      discardPendingChanges: vi.fn(async () => ({
        updated: true,
        notes: [],
        tags: [],
        revision: 'rev-1',
        hasPendingChanges: false,
      })),
      pushPendingChanges: vi.fn(async () => ({
        status: 'committed' as const,
        notes: [],
        tags: [],
        revision: 'rev-2',
      })),
      acceptRemoteSnapshot: vi.fn(async () => undefined),
      commitCreateNote,
      commitCreateLinkedNote: vi.fn(),
      commitUpdateNote: vi.fn(),
      commitDeleteNote: vi.fn(),
    }

    await new Promise<void>((resolve, reject) => {
      createRoot((dispose) => {
        const repoSignal = () => syncableRepo
        const store = createNotesStore({ repository: repoSignal })

        void (async () => {
          try {
            await store.reload()
            expect(store.isByos()).toBe(true)
            expect(store.revision()).toBe('rev-1')
            expect(store.hasPendingChanges()).toBe(true)

            const res = await store.commitCreateNote({ content: 'hello' })
            expect(res.status).toBe('committed')
            expect(commitCreateNote).toHaveBeenCalledTimes(1)
            expect(store.notes().map((n) => n.id)).toEqual(['sync-created-1'])
            expect(store.revision()).toBe('rev-2')

            store.markPendingChanges()
            expect(markPendingChanges).toHaveBeenCalledTimes(1)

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

  it('commitCreateLinkedNote は createLinkedNote 契約の有無に応じて呼び分ける', async () => {
    const parentNote: Note = {
      id: 'parent-1',
      user_id: 'u1',
      next_note_ids: [],
      content: 'parent',
      color: 'default',
      is_pinned: false,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
      tags: [],
    }

    // createLinkedNote 対応モック
    const baseWithLinked = createMockRepository([parentNote])
    const createLinkedNote = vi.fn(
      async (_parentId: string, input: CreateNoteInput): Promise<Note> => ({
        id: 'linked-1',
        user_id: 'u1',
        next_note_ids: [],
        content: input.content,
        color: input.color ?? 'default',
        is_pinned: false,
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-01T00:00:00.000Z',
        tags: [],
      }),
    )
    const creatableRepo: LinkedNoteCreatableRepository = {
      ...baseWithLinked,
      createLinkedNote,
    }

    await new Promise<void>((resolve, reject) => {
      createRoot((dispose) => {
        const repoSignal = () => creatableRepo
        const store = createNotesStore({ repository: repoSignal })

        void (async () => {
          try {
            await store.reload()
            await store.commitCreateLinkedNote('parent-1', {
              content: 'child via createLinkedNote',
            })
            expect(createLinkedNote).toHaveBeenCalledTimes(1)
            expect(baseWithLinked.createNote).not.toHaveBeenCalled()
            dispose()
            resolve()
          } catch (err) {
            dispose()
            reject(err)
          }
        })()
      })
    })

    // createLinkedNote 非対応モック（createNote + updateNote へフォールバック）
    const fallbackRepo = createMockRepository([parentNote])
    await new Promise<void>((resolve, reject) => {
      createRoot((dispose) => {
        const repoSignal = () => fallbackRepo
        const store = createNotesStore({ repository: repoSignal })

        void (async () => {
          try {
            await store.reload()
            await store.commitCreateLinkedNote('parent-1', {
              content: 'child via fallback',
            })
            expect(fallbackRepo.createNote).toHaveBeenCalledTimes(1)
            expect(fallbackRepo.updateNote).toHaveBeenCalledWith('parent-1', {
              next_note_ids: ['created-1'],
            })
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

  it('consumeRepairWarnings が複数件返る場合、全件が onWarning へ順番に通知される', async () => {
    const repo = createMockRepository([])
    const warnings = [
      '修復警告 1: 破損カードを復旧しました',
      '修復警告 2: 孤立リンクを解除しました',
    ]
    repo.consumeRepairWarnings = vi.fn().mockReturnValueOnce(warnings)
    const onWarning = vi.fn()

    await new Promise<void>((resolve, reject) => {
      createRoot((dispose) => {
        const store = createNotesStore({
          repository: () => repo,
          onWarning,
        })

        void (async () => {
          try {
            await store.reload()
            expect(onWarning).toHaveBeenCalledTimes(2)
            expect(onWarning).toHaveBeenNthCalledWith(1, warnings[0])
            expect(onWarning).toHaveBeenNthCalledWith(2, warnings[1])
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
