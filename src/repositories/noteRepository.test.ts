import { describe, expect, it, vi } from 'vitest'
import type { RemoteStorageProvider } from '../byos'
import { InMemoryImageStore } from '../storage/imageStore'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import { ByosNoteRepository } from './byosNoteRepository'
import { LocalNoteRepository } from './localNoteRepository'
import {
  hasCreateLinkedNote,
  isSyncableNoteRepository,
  type NoteRepository,
  type SyncableNoteRepository,
} from './noteRepository'

function createBaseMockRepository(): NoteRepository {
  return {
    getAllNotes: vi.fn(async () => []),
    getAllTags: vi.fn(async () => []),
    getDecks: vi.fn(async () => []),
    saveDecks: vi.fn(async (decks) => decks),
    deleteTags: vi.fn(async () => undefined),
    renameTag: vi.fn(async () => undefined),
    createNote: vi.fn(),
    updateNote: vi.fn(),
    deleteNote: vi.fn(async () => undefined),
    bulkAddTag: vi.fn(async () => undefined),
    bulkRemoveTag: vi.fn(async () => undefined),
    bulkUpdateColor: vi.fn(async () => undefined),
    bulkUpdatePinned: vi.fn(async () => undefined),
    bulkDeleteNotes: vi.fn(async () => undefined),
    updateNoteOrders: vi.fn(async () => undefined),
    getImageBlob: vi.fn(async () => null),
    restoreSnapshot: vi.fn(async () => undefined),
  }
}

function createSyncableMockRepository(): SyncableNoteRepository {
  return {
    ...createBaseMockRepository(),
    getRevision: vi.fn(() => 'rev-1'),
    hasPendingChanges: vi.fn(() => false),
    markPendingChanges: vi.fn(),
    syncFromRemote: vi.fn(async () => ({
      updated: false,
      notes: [],
      tags: [],
      revision: 'rev-1',
      hasPendingChanges: false,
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
    commitCreateNote: vi.fn(),
    commitCreateLinkedNote: vi.fn(),
    commitUpdateNote: vi.fn(),
    commitDeleteNote: vi.fn(),
  }
}

describe('NoteRepository capability type guards', () => {
  it('ByosNoteRepository は isSyncableNoteRepository が true、hasCreateLinkedNote が false になる', () => {
    const remote: RemoteStorageProvider = {
      providerType: 's3',
      pull: async () => ({
        notes: [],
        content: '',
        revision: null,
        etag: null,
        notModified: true,
        exists: true,
      }),
      pullRawFile: async () => ({
        content: '',
        revision: null,
        etag: null,
        notModified: true,
        exists: true,
      }),
      pullBinaryFile: async () => null,
      commitBatch: async () => ({ revision: null, etag: null }),
    }
    const repo = new ByosNoteRepository({
      snapshotKey: 'capability-guard-test',
      snapshotStore: new InMemorySnapshotStore(),
      imageStore: new InMemoryImageStore(),
      remoteProvider: remote,
      getToken: async () => 'token',
    })

    expect(isSyncableNoteRepository(repo)).toBe(true)
    expect(hasCreateLinkedNote(repo)).toBe(false)
  })

  it('LocalNoteRepository は isSyncableNoteRepository が false、hasCreateLinkedNote が true になる', () => {
    const repo = new LocalNoteRepository(
      'capability-guard-test',
      new InMemoryImageStore(),
      { snapshotStore: new InMemorySnapshotStore() },
    )

    expect(isSyncableNoteRepository(repo)).toBe(false)
    expect(hasCreateLinkedNote(repo)).toBe(true)
  })

  it('基本 NoteRepository モックは両方の型ガードが false になる', () => {
    const repo = createBaseMockRepository()

    expect(isSyncableNoteRepository(repo)).toBe(false)
    expect(hasCreateLinkedNote(repo)).toBe(false)
  })

  it('同期契約のメソッドが欠落したオブジェクトは isSyncableNoteRepository が false になる', () => {
    const full = createSyncableMockRepository()
    expect(isSyncableNoteRepository(full)).toBe(true)

    const partial = {
      ...full,
      commitDeleteNote: undefined,
    } as unknown as NoteRepository
    expect(isSyncableNoteRepository(partial)).toBe(false)
  })
})
