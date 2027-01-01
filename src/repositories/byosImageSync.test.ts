import { describe, expect, it, vi } from 'vitest'
import type { RemoteStorageProvider } from '../byos'
import type { ExportedNote } from '../domain'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotRecord } from '../storage/snapshotStore'
import {
  cleanupOrphanedLocalImages,
  fetchImageBlobWithCache,
  rollbackStagedRemoteImages,
} from './byosImageSync'

function createNote(id: string, imageId?: string): ExportedNote {
  return {
    id,
    content: 'note',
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

function createMockRemoteProvider(
  overrides: Partial<RemoteStorageProvider> = {},
): RemoteStorageProvider {
  return {
    providerType: 'gitlab',
    pull: vi.fn(),
    pullRawFile: vi.fn(),
    pullBinaryFile: vi.fn().mockResolvedValue(null),
    commitBatch: vi.fn().mockResolvedValue({ revision: 'r2', etag: 'e2' }),
    ...overrides,
  }
}

function createMockImageStore(overrides: Partial<ImageStore> = {}): ImageStore {
  return {
    get: vi.fn().mockResolvedValue(null),
    save: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
    listIds: vi.fn().mockResolvedValue([]),
    ...overrides,
  }
}

describe('byosImageSync', () => {
  describe('rollbackStagedRemoteImages', () => {
    it('未参照の stagedRemoteImageIds のみ削除し、参照中の画像は残す', async () => {
      const commitBatch = vi
        .fn()
        .mockResolvedValue({ revision: 'r2', etag: null })
      const remoteProvider = createMockRemoteProvider({ commitBatch })
      const previousRecord: SnapshotRecord = {
        notes: [],
        stagedRemoteImageIds: ['img-keep', 'img-drop'],
        revision: 'r1',
        hasPendingChanges: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      }

      await rollbackStagedRemoteImages({
        remoteProvider,
        workspaceId: 'ws-1',
        previousRecord,
        nextNotes: [createNote('n1', 'img-keep')],
        token: 'tok',
      })

      expect(commitBatch).toHaveBeenCalledTimes(1)
      expect(commitBatch).toHaveBeenCalledWith({
        token: 'tok',
        actions: [{ action: 'delete', filePath: 'ws-1/images/img-drop.webp' }],
        commitMessage: 'fragmenta: rollback staged images on conflict/discard',
      })
    })

    it('stagedRemoteImageIds が空またはトークンなしなら通信しない', async () => {
      const commitBatch = vi.fn()
      const remoteProvider = createMockRemoteProvider({ commitBatch })

      await rollbackStagedRemoteImages({
        remoteProvider,
        workspaceId: 'ws-1',
        previousRecord: {
          notes: [],
          stagedRemoteImageIds: [],
          revision: 'r1',
          hasPendingChanges: false,
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        nextNotes: [],
        token: 'tok',
      })
      await rollbackStagedRemoteImages({
        remoteProvider,
        workspaceId: 'ws-1',
        previousRecord: {
          notes: [],
          stagedRemoteImageIds: ['img-1'],
          revision: 'r1',
          hasPendingChanges: true,
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        nextNotes: [],
        token: null,
      })

      expect(commitBatch).not.toHaveBeenCalled()
    })

    it('リモートロールバック失敗時も例外を伝播しない', async () => {
      const remoteProvider = createMockRemoteProvider({
        commitBatch: vi.fn().mockRejectedValue(new Error('network down')),
      })

      await expect(
        rollbackStagedRemoteImages({
          remoteProvider,
          workspaceId: 'ws-1',
          previousRecord: {
            notes: [],
            stagedRemoteImageIds: ['img-drop'],
            revision: 'r1',
            hasPendingChanges: true,
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          nextNotes: [],
          token: 'tok',
        }),
      ).resolves.toBeUndefined()
    })
  })

  describe('cleanupOrphanedLocalImages', () => {
    it('保護対象以外の孤立画像だけを削除する', async () => {
      const deleteFn = vi.fn().mockResolvedValue(undefined)
      const imageStore = createMockImageStore({ delete: deleteFn })

      await cleanupOrphanedLocalImages({
        imageStore,
        previousNotes: [
          createNote('n1', 'img-stay'),
          createNote('n2', 'img-protected'),
          createNote('n3', 'img-del'),
        ],
        nextNotes: [createNote('n1', 'img-stay')],
        getProtectedImageIds: async () => new Set(['img-protected']),
      })

      expect(deleteFn).toHaveBeenCalledTimes(1)
      expect(deleteFn).toHaveBeenCalledWith('img-del')
    })

    it('孤立画像がない場合は getProtectedImageIds も delete も呼ばない', async () => {
      const deleteFn = vi.fn()
      const getProtectedImageIds = vi.fn()
      const imageStore = createMockImageStore({ delete: deleteFn })

      await cleanupOrphanedLocalImages({
        imageStore,
        previousNotes: [createNote('n1', 'img-1')],
        nextNotes: [createNote('n1', 'img-1'), createNote('n2', 'img-2')],
        getProtectedImageIds,
      })

      expect(getProtectedImageIds).not.toHaveBeenCalled()
      expect(deleteFn).not.toHaveBeenCalled()
    })
  })

  describe('fetchImageBlobWithCache', () => {
    it('ローカルキャッシュヒット時はリモート通信せず返却する', async () => {
      const cached = new Blob(['local'], { type: 'image/png' })
      const pullBinaryFile = vi.fn()
      const imageStore = createMockImageStore({
        get: vi.fn().mockResolvedValue(cached),
      })
      const remoteProvider = createMockRemoteProvider({ pullBinaryFile })

      const result = await fetchImageBlobWithCache({
        imageId: 'img-1',
        imageStore,
        remoteProvider,
        getToken: async () => 'tok',
        workspaceId: 'ws-1',
        maxCacheBytes: 1024,
      })

      expect(result).toBe(cached)
      expect(pullBinaryFile).not.toHaveBeenCalled()
    })

    it('リモート取得後にローカル保存し、取得画像と保護画像を含めて LRU 退避する', async () => {
      const remoteBlob = new Blob(['remote'], { type: 'image/png' })
      const callOrder: string[] = []
      const saveFn = vi.fn(async () => {
        callOrder.push('save')
      })
      const evictLru = vi.fn(async () => {
        callOrder.push('evict')
        return []
      })
      const imageStore = createMockImageStore({ save: saveFn, evictLru })
      const remoteProvider = createMockRemoteProvider({
        pullBinaryFile: vi.fn().mockResolvedValue(remoteBlob),
      })

      const result = await fetchImageBlobWithCache({
        imageId: 'img-new',
        imageStore,
        remoteProvider,
        getToken: async () => 'tok',
        workspaceId: 'ws-1',
        maxCacheBytes: 2048,
        getProtectedImageIds: async () => new Set(['img-other']),
      })

      expect(result).toBe(remoteBlob)
      expect(callOrder).toEqual(['save', 'evict'])
      expect(evictLru).toHaveBeenCalledWith({
        maxBytes: 2048,
        protectedImageIds: new Set(['img-other', 'img-new']),
      })
    })

    it('LRU 退避失敗時は例外を伝播せず取得画像を返す', async () => {
      const remoteBlob = new Blob(['remote'], { type: 'image/png' })
      const imageStore = createMockImageStore({
        evictLru: vi.fn().mockRejectedValue(new Error('evict failed')),
      })
      const remoteProvider = createMockRemoteProvider({
        pullBinaryFile: vi.fn().mockResolvedValue(remoteBlob),
      })

      const result = await fetchImageBlobWithCache({
        imageId: 'img-new',
        imageStore,
        remoteProvider,
        getToken: async () => 'tok',
        workspaceId: 'ws-1',
        maxCacheBytes: 1024,
      })

      expect(result).toBe(remoteBlob)
    })
  })
})
