import { describe, expect, it, vi } from 'vitest'
import {
  RemoteConflictError,
  RemotePartialSyncError,
  type RemoteStorageProvider,
} from '../byos'
import type { ExportedNote } from '../domain'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotRecord, SnapshotStore } from '../storage/snapshotStore'
import {
  buildDeleteCandidateImageIds,
  buildPartialSyncRecoverySnapshot,
  executePushPendingChanges,
} from './byosPushSync'

function createNote(id: string, imageId?: string): ExportedNote {
  return {
    id,
    content: `note-${id}`,
    color: 'default',
    is_pinned: false,
    sort_order: 0,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    user_id: 'u1',
    tags: [],
    next_note_ids: [],
    ...(imageId ? { image_id: imageId } : {}),
  }
}

function createMemorySnapshotStore(initial: SnapshotRecord | null): {
  store: SnapshotStore
  saved: SnapshotRecord[]
} {
  let current = initial
  const saved: SnapshotRecord[] = []
  return {
    saved,
    store: {
      load: vi.fn(async () => current),
      save: vi.fn(async (_key, record) => {
        current = record
        saved.push(record)
      }),
      clear: vi.fn(async () => {
        current = null
      }),
    },
  }
}

function createMockImageStore(blobs: Record<string, Blob> = {}): ImageStore {
  return {
    get: vi.fn(async (id: string) => blobs[id] ?? null),
    save: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
    listIds: vi.fn().mockResolvedValue(Object.keys(blobs)),
  }
}

function createMockRemoteProvider(
  overrides: Partial<RemoteStorageProvider> = {},
): RemoteStorageProvider {
  return {
    providerType: 'gitlab',
    pull: vi.fn().mockResolvedValue({
      notes: [],
      decks: [],
      revision: 'r1',
      etag: 'e1',
      notModified: false,
    }),
    pullRawFile: vi.fn(),
    pullBinaryFile: vi.fn().mockResolvedValue(null),
    commitBatch: vi.fn().mockResolvedValue({ revision: 'r2', etag: 'e2' }),
    ...overrides,
  }
}

describe('byosPushSync', () => {
  describe('buildDeleteCandidateImageIds', () => {
    it('リモートにのみ残っている画像と pendingRemoteDeleteImageIds を重複排除して返す', () => {
      const result = buildDeleteCandidateImageIds(
        new Set(['img-shared', 'img-remote-only']),
        new Set(['img-shared', 'img-local-only']),
        ['img-pending', 'img-remote-only', 'img-local-only'],
      )

      expect(result).toEqual(['img-remote-only', 'img-pending'])
    })
  })

  describe('buildPartialSyncRecoverySnapshot', () => {
    it('stagedRemoteImageIds を空にし、pendingRemoteDeleteImageIds をマージして hasPendingChanges を true にする', () => {
      const latestRecord: SnapshotRecord = {
        notes: [createNote('n1')],
        decks: [],
        syncedImageIds: ['img-synced'],
        stagedRemoteImageIds: ['img-staged'],
        pendingRemoteDeleteImageIds: ['img-old-del'],
        revision: 'r1',
        baseRevision: 'r1',
        hasPendingChanges: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      }

      const snapshot = buildPartialSyncRecoverySnapshot(
        latestRecord,
        ['img-new-del', 'img-old-del'],
        'r2',
        '2026-01-02T00:00:00.000Z',
      )

      expect(snapshot.stagedRemoteImageIds).toEqual([])
      expect(snapshot.pendingRemoteDeleteImageIds).toEqual([
        'img-old-del',
        'img-new-del',
      ])
      expect(snapshot.revision).toBe('r2')
      expect(snapshot.baseRevision).toBe('r2')
      expect(snapshot.hasPendingChanges).toBe(true)
      expect(snapshot.updatedAt).toBe('2026-01-02T00:00:00.000Z')
    })
  })

  describe('executePushPendingChanges', () => {
    it('未認証時はローカライズエラーを送出し、リモート通信しない', async () => {
      const { store } = createMemorySnapshotStore(null)
      const pull = vi.fn()
      const remoteProvider = createMockRemoteProvider({ pull })

      await expect(
        executePushPendingChanges({
          snapshotKey: 'ws-1',
          snapshotStore: store,
          remoteProvider,
          getToken: async () => null,
          filePath: 'notes.json',
          workspaceId: 'ws-1',
          imageStore: createMockImageStore(),
          getLocalMutationGeneration: () => 0,
          syncFromRemote: vi.fn(),
        }),
      ).rejects.toThrow(/Sign in is required|ログインが必要/)
      expect(pull).not.toHaveBeenCalled()
    })

    it('commitBatch 前に stagedRemoteImageIds を保存し、欠損画像をスキップして push する', async () => {
      const callOrder: string[] = []
      const initial: SnapshotRecord = {
        notes: [
          createNote('n1', 'img-exists'),
          createNote('n2', 'img-missing'),
        ],
        decks: [],
        stagedRemoteImageIds: ['img-prev-staged'],
        revision: 'r1',
        baseRevision: 'r1',
        hasPendingChanges: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      }
      const { store, saved } = createMemorySnapshotStore(initial)
      const baseSave = store.save
      store.save = vi.fn(async (key, record) => {
        callOrder.push(`save:${(record.stagedRemoteImageIds ?? []).join(',')}`)
        await baseSave(key, record)
      })

      const commitBatch = vi.fn<RemoteStorageProvider['commitBatch']>(
        async () => {
          callOrder.push('commitBatch')
          return { revision: 'r2', etag: 'e2' }
        },
      )
      const remoteProvider = createMockRemoteProvider({
        pull: vi.fn().mockResolvedValue({
          notes: [createNote('n0', 'img-removed')],
          decks: [],
          revision: 'r1',
          etag: 'e1',
          notModified: false,
        }),
        commitBatch,
      })

      const outcome = await executePushPendingChanges({
        snapshotKey: 'ws-1',
        snapshotStore: store,
        remoteProvider,
        getToken: async () => 'tok',
        filePath: 'notes.json',
        workspaceId: 'ws-1',
        imageStore: createMockImageStore({
          'img-exists': new Blob(['data'], { type: 'image/png' }),
        }),
        getLocalMutationGeneration: () => 1,
        syncFromRemote: vi.fn(),
        options: { commitMessage: 'sync test' },
      })

      expect(callOrder).toEqual([
        'save:img-prev-staged,img-exists',
        'commitBatch',
        'save:',
      ])
      expect(saved[0]?.stagedRemoteImageIds).toEqual([
        'img-prev-staged',
        'img-exists',
      ])
      expect(commitBatch).toHaveBeenCalledTimes(1)
      const actions = commitBatch.mock.calls[0]?.[0]?.actions
      expect(actions?.map((a) => `${a.action}:${a.filePath}`)).toEqual([
        'update:notes.json',
        'create:ws-1/images/img-exists.webp',
        'delete:ws-1/images/img-removed.webp',
      ])
      expect(outcome.result.status).toBe('committed')
      expect(outcome.stateUpdate).toEqual({
        revision: 'r2',
        etag: 'e2',
        pendingChanges: false,
        resetRemoteUpdateDetection: true,
      })
    })

    it('RemotePartialSyncError 時は pendingRemoteDeleteImageIds をマージ保存して再送出する', async () => {
      const initial: SnapshotRecord = {
        notes: [createNote('n1')],
        decks: [],
        pendingRemoteDeleteImageIds: ['img-old-del'],
        stagedRemoteImageIds: ['img-staged'],
        revision: 'r1',
        baseRevision: 'r1',
        hasPendingChanges: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      }
      const { store, saved } = createMemorySnapshotStore(initial)
      const partialError = new RemotePartialSyncError('partial', 'r2', 'e2')
      const remoteProvider = createMockRemoteProvider({
        pull: vi.fn().mockResolvedValue({
          notes: [createNote('n0', 'img-remote-del')],
          decks: [],
          revision: 'r1',
          etag: 'e1',
          notModified: false,
        }),
        commitBatch: vi.fn().mockRejectedValue(partialError),
      })

      await expect(
        executePushPendingChanges({
          snapshotKey: 'ws-1',
          snapshotStore: store,
          remoteProvider,
          getToken: async () => 'tok',
          filePath: 'notes.json',
          workspaceId: 'ws-1',
          imageStore: createMockImageStore(),
          getLocalMutationGeneration: () => 1,
          syncFromRemote: vi.fn(),
        }),
      ).rejects.toBe(partialError)

      expect(saved).toHaveLength(1)
      expect(saved[0]?.stagedRemoteImageIds).toEqual([])
      expect(saved[0]?.pendingRemoteDeleteImageIds).toEqual([
        'img-old-del',
        'img-remote-del',
      ])
      expect(saved[0]?.revision).toBe('r2')
      expect(saved[0]?.baseRevision).toBe('r2')
      expect(saved[0]?.hasPendingChanges).toBe(true)
    })

    it('push 中にローカル変更が発生していた場合は hasPendingChanges を true のまま返す', async () => {
      let generation = 1
      const initial: SnapshotRecord = {
        notes: [createNote('n1')],
        decks: [],
        revision: 'r1',
        baseRevision: 'r1',
        hasPendingChanges: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      }
      const { store, saved } = createMemorySnapshotStore(initial)
      const remoteProvider = createMockRemoteProvider({
        commitBatch: vi.fn(async () => {
          generation += 1
          return { revision: 'r2', etag: 'e2' }
        }),
      })

      const outcome = await executePushPendingChanges({
        snapshotKey: 'ws-1',
        snapshotStore: store,
        remoteProvider,
        getToken: async () => 'tok',
        filePath: 'notes.json',
        workspaceId: 'ws-1',
        imageStore: createMockImageStore(),
        getLocalMutationGeneration: () => generation,
        syncFromRemote: vi.fn(),
      })

      expect(outcome.stateUpdate?.pendingChanges).toBe(true)
      expect(saved[0]?.hasPendingChanges).toBe(true)
    })

    it('RemoteConflictError 時は最新リモートデータを取得し conflict を返す', async () => {
      const initial: SnapshotRecord = {
        notes: [createNote('n1')],
        decks: [],
        revision: 'r1',
        baseRevision: 'r1',
        hasPendingChanges: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      }
      const { store } = createMemorySnapshotStore(initial)
      const pull = vi
        .fn()
        .mockResolvedValueOnce({
          notes: [],
          decks: [],
          revision: 'r1',
          etag: 'e1',
          notModified: false,
        })
        .mockResolvedValueOnce({
          notes: [createNote('remote')],
          decks: [],
          revision: 'r3',
          etag: 'e3',
          notModified: false,
        })
      const remoteProvider = createMockRemoteProvider({
        pull,
        commitBatch: vi.fn().mockRejectedValue(new RemoteConflictError()),
      })

      const outcome = await executePushPendingChanges({
        snapshotKey: 'ws-1',
        snapshotStore: store,
        remoteProvider,
        getToken: async () => 'tok',
        filePath: 'notes.json',
        workspaceId: 'ws-1',
        imageStore: createMockImageStore(),
        getLocalMutationGeneration: () => 0,
        syncFromRemote: vi.fn(),
      })

      expect(outcome.result.status).toBe('conflict')
      if (outcome.result.status === 'conflict') {
        expect(outcome.result.remoteRevision).toBe('r3')
        expect(outcome.result.remoteNotes.map((n) => n.id)).toEqual(['remote'])
      }
      expect(outcome.stateUpdate).toBeUndefined()
    })
  })
})
