import { describe, expect, it, vi } from 'vitest'
import type { RemoteStorageProvider } from '../byos'
import { hydrateExportedNotes, type ExportedNote } from '../domain'
import type { SnapshotRecord, SnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceRemoteMeta } from '../types'
import {
  executeAcceptRemoteSnapshot,
  executePullAndOverwriteSnapshot,
  isSameWorkspaceRemoteMeta,
} from './byosPullSync'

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

function createWorkspaceMeta(
  overrides: Partial<WorkspaceRemoteMeta> = {},
): WorkspaceRemoteMeta {
  return {
    id: 'ws-1',
    name: 'Workspace',
    icon: 'folder',
    accent: 'blue',
    showNoteDate: true,
    noteDateFormat: 'iso',
    focusNoteDateFormat: 'iso',
    readOnlySortBy: 'custom',
    ...overrides,
  }
}

function createMemorySnapshotStore(initial: SnapshotRecord | null): {
  store: SnapshotStore
  saved: SnapshotRecord[]
  getCurrent: () => SnapshotRecord | null
} {
  let current = initial
  const saved: SnapshotRecord[] = []
  return {
    saved,
    getCurrent: () => current,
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

function createMockRemoteProvider(
  overrides: Partial<RemoteStorageProvider> = {},
): RemoteStorageProvider {
  return {
    providerType: 'gitlab',
    pull: vi.fn().mockResolvedValue({
      notes: [],
      decks: [],
      revision: 'r2',
      etag: 'e2',
      notModified: false,
    }),
    pullRawFile: vi.fn(),
    pullBinaryFile: vi.fn().mockResolvedValue(null),
    commitBatch: vi.fn().mockResolvedValue({ revision: 'r3', etag: 'e3' }),
    ...overrides,
  }
}

describe('byosPullSync', () => {
  describe('isSameWorkspaceRemoteMeta', () => {
    it('全フィールドが一致するとき true を返し、undefined や差分があるときは false を返す', () => {
      const base = createWorkspaceMeta()
      expect(isSameWorkspaceRemoteMeta(undefined, base)).toBe(false)
      expect(isSameWorkspaceRemoteMeta(base, { ...base })).toBe(true)

      const diffs: Array<Partial<WorkspaceRemoteMeta>> = [
        { id: 'ws-2' },
        { name: 'Other' },
        { icon: 'star' },
        { accent: 'red' },
        { showNoteDate: false },
        { noteDateFormat: 'us' },
        { focusNoteDateFormat: 'us' },
        { readOnlySortBy: 'created_at_desc' },
      ]
      for (const diff of diffs) {
        expect(isSameWorkspaceRemoteMeta(base, { ...base, ...diff })).toBe(
          false,
        )
      }
    })
  })

  describe('executePullAndOverwriteSnapshot - キャッシュ再利用分岐', () => {
    it('notModified 時に loadFromLocalCache({ notifyWorkspaceMeta: false }) を使い、pulled.workspace と同値なら save しない', async () => {
      const meta = createWorkspaceMeta()
      const initial: SnapshotRecord = {
        notes: [createNote('n1')],
        decks: [],
        revision: 'r-cached',
        baseRevision: 'r-cached',
        hasPendingChanges: false,
        workspace: meta,
        updatedAt: '2026-01-01T00:00:00.000Z',
      }
      const { store, saved } = createMemorySnapshotStore(initial)
      const hydrated = hydrateExportedNotes(initial.notes)
      const loadFromLocalCache = vi.fn(async () => ({
        notes: hydrated.notes,
        tags: hydrated.tags,
        revision: 'r-cached',
        hasPendingChanges: false,
      }))
      const onRemoteWorkspaceMeta = vi.fn()
      const remoteProvider = createMockRemoteProvider({
        pull: vi.fn().mockResolvedValue({
          notes: [],
          decks: [],
          revision: 'r-cached',
          etag: 'e-new',
          notModified: true,
          workspace: { ...meta },
        }),
      })

      const outcome = await executePullAndOverwriteSnapshot({
        snapshotKey: 'ws-1',
        snapshotStore: store,
        remoteProvider,
        getToken: async () => 'tok',
        filePath: 'notes.json',
        userId: 'u1',
        currentRevision: 'r-old',
        currentEtag: 'e-old',
        force: false,
        loadFromLocalCache,
        onRemoteWorkspaceMeta,
      })

      expect(loadFromLocalCache).toHaveBeenCalledWith({
        notifyWorkspaceMeta: false,
      })
      expect(saved).toHaveLength(0)
      expect(onRemoteWorkspaceMeta).toHaveBeenCalledTimes(1)
      expect(onRemoteWorkspaceMeta).toHaveBeenCalledWith(meta)
      expect(outcome.result.updated).toBe(false)
      expect(outcome.result.revision).toBe('r-cached')
      expect(outcome.stateUpdate).toEqual({
        etag: 'e-new',
        resetRemoteUpdateDetection: false,
      })
      expect(outcome.cleanupContext).toBeUndefined()
    })

    it('同一 revision かつ pulled.workspace が異なるときのみ save し、etag が falsy なら stateUpdate を返さない', async () => {
      const localMeta = createWorkspaceMeta({ accent: 'blue' })
      const remoteMeta = createWorkspaceMeta({ accent: 'red' })
      const initial: SnapshotRecord = {
        notes: [createNote('n1')],
        decks: [],
        revision: 'r1',
        baseRevision: 'r1',
        hasPendingChanges: false,
        workspace: localMeta,
        updatedAt: '2026-01-01T00:00:00.000Z',
      }
      const { store, saved } = createMemorySnapshotStore(initial)
      const hydrated = hydrateExportedNotes(initial.notes)
      const onRemoteWorkspaceMeta = vi.fn()
      const remoteProvider = createMockRemoteProvider({
        pull: vi.fn().mockResolvedValue({
          notes: [],
          decks: [],
          revision: 'r1',
          etag: null,
          notModified: false,
          workspace: remoteMeta,
        }),
      })

      const outcome = await executePullAndOverwriteSnapshot({
        snapshotKey: 'ws-1',
        snapshotStore: store,
        remoteProvider,
        getToken: async () => 'tok',
        filePath: 'notes.json',
        userId: 'u1',
        currentRevision: 'r1',
        currentEtag: 'e1',
        force: false,
        loadFromLocalCache: async () => ({
          notes: hydrated.notes,
          tags: hydrated.tags,
          revision: 'r1',
          hasPendingChanges: false,
        }),
        onRemoteWorkspaceMeta,
      })

      expect(saved).toHaveLength(1)
      expect(saved[0]?.workspace).toEqual(remoteMeta)
      expect(onRemoteWorkspaceMeta).toHaveBeenCalledTimes(1)
      expect(onRemoteWorkspaceMeta).toHaveBeenCalledWith(remoteMeta)
      expect(outcome.stateUpdate).toBeUndefined()
    })

    it('hasPendingChanges が true かつ allowWorkspaceMetaOverwrite が false のときは save せずローカルメタを通知する', async () => {
      const localMeta = createWorkspaceMeta({ accent: 'blue' })
      const remoteMeta = createWorkspaceMeta({ accent: 'red' })
      const initial: SnapshotRecord = {
        notes: [createNote('n1')],
        decks: [],
        revision: 'r1',
        baseRevision: 'r1',
        hasPendingChanges: true,
        workspace: localMeta,
        updatedAt: '2026-01-01T00:00:00.000Z',
      }
      const { store, saved } = createMemorySnapshotStore(initial)
      const hydrated = hydrateExportedNotes(initial.notes)
      const onRemoteWorkspaceMeta = vi.fn()
      const remoteProvider = createMockRemoteProvider({
        pull: vi.fn().mockResolvedValue({
          notes: [],
          decks: [],
          revision: 'r1',
          etag: 'e1',
          notModified: true,
          workspace: remoteMeta,
        }),
      })

      const outcome = await executePullAndOverwriteSnapshot({
        snapshotKey: 'ws-1',
        snapshotStore: store,
        remoteProvider,
        getToken: async () => 'tok',
        filePath: 'notes.json',
        userId: 'u1',
        currentRevision: 'r1',
        currentEtag: 'e1',
        force: false,
        allowWorkspaceMetaOverwrite: false,
        loadFromLocalCache: async () => ({
          notes: hydrated.notes,
          tags: hydrated.tags,
          revision: 'r1',
          hasPendingChanges: true,
        }),
        onRemoteWorkspaceMeta,
      })

      expect(saved).toHaveLength(0)
      expect(onRemoteWorkspaceMeta).toHaveBeenCalledTimes(1)
      expect(onRemoteWorkspaceMeta).toHaveBeenCalledWith(localMeta)
      expect(outcome.result.hasPendingChanges).toBe(true)
    })

    it('notModified でも loadFromLocalCache が null を返した場合は新規上書き分岐へフォールスルーする', async () => {
      const { store, saved } = createMemorySnapshotStore(null)
      const remoteNote = createNote('n-remote')
      const remoteProvider = createMockRemoteProvider({
        pull: vi.fn().mockResolvedValue({
          notes: [remoteNote],
          decks: [],
          revision: 'r2',
          etag: 'e2',
          notModified: true,
        }),
      })

      const outcome = await executePullAndOverwriteSnapshot({
        snapshotKey: 'ws-1',
        snapshotStore: store,
        remoteProvider,
        getToken: async () => 'tok',
        filePath: 'notes.json',
        userId: 'u1',
        currentRevision: 'r1',
        currentEtag: 'e1',
        force: false,
        loadFromLocalCache: async () => null,
      })

      expect(saved).toHaveLength(1)
      expect(saved[0]?.notes.map((n) => n.id)).toEqual(['n-remote'])
      expect(outcome.result.updated).toBe(true)
      expect(outcome.stateUpdate).toEqual({
        revision: 'r2',
        etag: 'e2',
        pendingChanges: false,
        resetRemoteUpdateDetection: true,
      })
      expect(outcome.cleanupContext?.token).toBe('tok')
    })
  })

  describe('executePullAndOverwriteSnapshot - 新規上書き分岐', () => {
    it('onRemoteWorkspaceMeta を snapshotStore.save より前に呼び、修復警告・stateUpdate・cleanupContext を返す', async () => {
      const callOrder: string[] = []
      const remoteMeta = createWorkspaceMeta({ accent: 'green' })
      const initial: SnapshotRecord = {
        notes: [createNote('n-old', 'img-old')],
        decks: [],
        revision: 'r1',
        baseRevision: 'r1',
        hasPendingChanges: false,
        updatedAt: '2026-01-01T00:00:00.000Z',
      }
      const { store } = createMemorySnapshotStore(initial)
      const baseSave = store.save
      store.save = vi.fn(async (key, record) => {
        callOrder.push('save')
        await baseSave(key, record)
      })
      const onRemoteWorkspaceMeta = vi.fn(() => {
        callOrder.push('notify')
      })
      const brokenNote = {
        ...createNote('n-new', 'img-new'),
        user_id: '',
      }
      const remoteProvider = createMockRemoteProvider({
        pull: vi.fn().mockResolvedValue({
          notes: [brokenNote],
          decks: [],
          revision: 'r2',
          etag: 'e2',
          notModified: false,
          workspace: remoteMeta,
        }),
      })

      const outcome = await executePullAndOverwriteSnapshot({
        snapshotKey: 'ws-1',
        snapshotStore: store,
        remoteProvider,
        getToken: async () => 'tok-new',
        filePath: 'notes.json',
        userId: 'fallback-user',
        currentRevision: 'r1',
        currentEtag: 'e1',
        force: false,
        loadFromLocalCache: async () => null,
        onRemoteWorkspaceMeta,
      })

      expect(callOrder).toEqual(['notify', 'save'])
      expect(outcome.result.updated).toBe(true)
      expect(outcome.result.revision).toBe('r2')
      expect(outcome.stateUpdate).toEqual({
        revision: 'r2',
        etag: 'e2',
        pendingChanges: false,
        resetRemoteUpdateDetection: true,
      })
      expect(outcome.cleanupContext?.previousRecord).toEqual(initial)
      expect(outcome.cleanupContext?.nextNotes.map((n) => n.id)).toEqual([
        'n-new',
      ])
      expect(outcome.cleanupContext?.token).toBe('tok-new')
    })

    it('hasPendingChanges が true かつ allowWorkspaceMetaOverwrite が false のときリモートメタで上書きせず、prev 未設定時のみフォールバック保存し非発火にする', async () => {
      const remoteMeta = createWorkspaceMeta({ accent: 'red' })
      const initial: SnapshotRecord = {
        notes: [createNote('n-old')],
        decks: [],
        revision: 'r1',
        baseRevision: 'r1',
        hasPendingChanges: true,
        workspace: undefined,
        updatedAt: '2026-01-01T00:00:00.000Z',
      }
      const { store, saved } = createMemorySnapshotStore(initial)
      const onRemoteWorkspaceMeta = vi.fn()
      const remoteProvider = createMockRemoteProvider({
        pull: vi.fn().mockResolvedValue({
          notes: [createNote('n-new')],
          decks: [],
          revision: 'r2',
          etag: 'e2',
          notModified: false,
          workspace: remoteMeta,
        }),
      })

      await executePullAndOverwriteSnapshot({
        snapshotKey: 'ws-1',
        snapshotStore: store,
        remoteProvider,
        getToken: async () => 'tok',
        filePath: 'notes.json',
        userId: 'u1',
        currentRevision: 'r1',
        currentEtag: 'e1',
        force: true,
        allowWorkspaceMetaOverwrite: false,
        loadFromLocalCache: async () => null,
        onRemoteWorkspaceMeta,
      })

      expect(onRemoteWorkspaceMeta).not.toHaveBeenCalled()
      expect(saved[0]?.workspace).toEqual(remoteMeta)
    })

    it('hasPendingChanges が true でも allowWorkspaceMetaOverwrite が true ならリモートメタで上書き通知する', async () => {
      const localMeta = createWorkspaceMeta({ accent: 'blue' })
      const remoteMeta = createWorkspaceMeta({ accent: 'red' })
      const initial: SnapshotRecord = {
        notes: [createNote('n-old')],
        decks: [],
        revision: 'r1',
        baseRevision: 'r1',
        hasPendingChanges: true,
        workspace: localMeta,
        updatedAt: '2026-01-01T00:00:00.000Z',
      }
      const { store, saved } = createMemorySnapshotStore(initial)
      const onRemoteWorkspaceMeta = vi.fn()
      const remoteProvider = createMockRemoteProvider({
        pull: vi.fn().mockResolvedValue({
          notes: [createNote('n-new')],
          decks: [],
          revision: 'r1',
          etag: 'e1',
          notModified: false,
          workspace: remoteMeta,
        }),
      })

      const outcome = await executePullAndOverwriteSnapshot({
        snapshotKey: 'ws-1',
        snapshotStore: store,
        remoteProvider,
        getToken: async () => 'tok',
        filePath: 'notes.json',
        userId: 'u1',
        currentRevision: 'r1',
        currentEtag: 'e1',
        force: true,
        allowWorkspaceMetaOverwrite: true,
        loadFromLocalCache: async () => null,
        onRemoteWorkspaceMeta,
      })

      expect(onRemoteWorkspaceMeta).toHaveBeenCalledTimes(1)
      expect(onRemoteWorkspaceMeta).toHaveBeenCalledWith(remoteMeta)
      expect(saved[0]?.workspace).toEqual(remoteMeta)
      expect(outcome.result.updated).toBe(true)
    })
  })

  describe('executeAcceptRemoteSnapshot', () => {
    it('既存 workspace メタを保持し、syncedImageIds を再計算して stateUpdate と cleanupContext を返す', async () => {
      const localMeta = createWorkspaceMeta({ accent: 'purple' })
      const initial: SnapshotRecord = {
        notes: [createNote('n-old', 'img-old')],
        decks: [],
        syncedImageIds: ['img-old'],
        stagedRemoteImageIds: ['img-staged'],
        pendingRemoteDeleteImageIds: ['img-del'],
        revision: 'r1',
        baseRevision: 'r1',
        hasPendingChanges: true,
        workspace: localMeta,
        updatedAt: '2026-01-01T00:00:00.000Z',
      }
      const { store, saved } = createMemorySnapshotStore(initial)
      const remoteHydrated = hydrateExportedNotes([
        createNote('n-remote', 'img-remote'),
      ])

      const outcome = await executeAcceptRemoteSnapshot({
        snapshotKey: 'ws-1',
        snapshotStore: store,
        remoteNotes: remoteHydrated.notes,
        remoteRevision: 'r5',
        remoteDecks: [],
      })

      expect(saved).toHaveLength(1)
      expect(saved[0]?.workspace).toEqual(localMeta)
      expect(saved[0]?.syncedImageIds).toEqual(['img-remote'])
      expect(saved[0]?.stagedRemoteImageIds).toEqual([])
      expect(saved[0]?.pendingRemoteDeleteImageIds).toEqual([])
      expect(saved[0]?.revision).toBe('r5')
      expect(saved[0]?.baseRevision).toBe('r5')
      expect(saved[0]?.hasPendingChanges).toBe(false)
      expect(outcome.stateUpdate).toEqual({
        revision: 'r5',
        etag: 'r5',
        pendingChanges: false,
        resetRemoteUpdateDetection: true,
      })
      expect(outcome.cleanupContext.previousRecord).toEqual(initial)
      expect(outcome.cleanupContext.nextNotes.map((n) => n.id)).toEqual([
        'n-remote',
      ])
    })
  })
})
