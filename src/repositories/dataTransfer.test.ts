import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getDefaultByosConfig, type ByosConfig } from '../byos'
import { parseImportedWorkspaceJsonGz, type ImportedData } from '../domain'
import { InMemoryImageStore } from '../storage/imageStore'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'
import {
  exportAllWorkspacesJsonGz,
  pushImportedDataToRemote,
  restoreImportedDataToLocal,
} from './dataTransfer'
import { LocalNoteRepository } from './localNoteRepository'

const { mockPushWorkspaceBundlesToRemote } = vi.hoisted(() => ({
  mockPushWorkspaceBundlesToRemote: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('../byos/remoteMigration', () => ({
  pushWorkspaceBundlesToRemote: mockPushWorkspaceBundlesToRemote,
}))

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial))
  return {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(key: string) {
      return store.get(key) ?? null
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null
    },
    removeItem(key: string) {
      store.delete(key)
    },
    setItem(key: string, value: string) {
      store.set(key, value)
    },
  }
}

const wsA: WorkspaceMeta = {
  id: 'wsa',
  name: 'ワークスペースA',
  syncFilePath: 'data/wsa.json',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const wsB: WorkspaceMeta = {
  id: 'wsb',
  name: 'ワークスペースB',
  syncFilePath: 'data/wsb.json',
  updatedAt: '2026-01-02T00:00:00.000Z',
}

describe('dataTransfer', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('restoreImportedDataToLocal は単一ワークスペースを既存一覧へ upsert して復元する', async () => {
    const storage = createMemoryStorage({
      fragmenta_workspaces_v1: JSON.stringify([wsA]),
      fragmenta_active_workspace_v1: 'wsa',
    })
    vi.stubGlobal('localStorage', storage)

    const imageStore = new InMemoryImageStore()
    const blob = new Blob(['img-data'], { type: 'image/png' })

    const imported: ImportedData = {
      kind: 'workspace',
      workspace: {
        meta: wsB,
        notes: [
          {
            id: 'note-b1',
            user_id: 'u1',
            content: 'Bのメモ',
            color: null,
            tags: [{ id: 't1', user_id: 'u1', name: 'tag1' }],
            is_pinned: false,
            next_note_ids: [],
            created_at: '2026-01-02T00:00:00.000Z',
            updated_at: '2026-01-02T00:00:00.000Z',
            image_id: 'img-b1',
          },
        ],
        tagConfigs: [{ name: 'tag1', is_pinned: true }],
        decks: [],
        images: [{ id: 'img-b1', blob }],
      },
    }

    await restoreImportedDataToLocal({ data: imported, imageStore, storage })

    const savedWorkspaces = JSON.parse(
      storage.getItem('fragmenta_workspaces_v1') ?? '[]',
    ) as WorkspaceMeta[]
    expect(savedWorkspaces.map((w) => w.id)).toEqual(['wsa', 'wsb'])
    expect(storage.getItem('fragmenta_active_workspace_v1')).toBe('wsb')

    const repoB = new LocalNoteRepository('wsb', imageStore)
    const notesB = await repoB.getAllNotes()
    expect(notesB.map((n) => n.id)).toEqual(['note-b1'])
    expect(await repoB.getTagConfigs()).toEqual([
      { name: 'tag1', is_pinned: true, sort_order: 0 },
    ])
    expect(await repoB.getImageBlob('img-b1')).not.toBeNull()
  })

  it('exportAllWorkspacesJsonGz はアクティブおよび他ワークスペースのノート・画像を個別の .json.gz 化する', async () => {
    const imageStore = new InMemoryImageStore()
    await imageStore.save('img-a', new Blob(['a'], { type: 'image/png' }))
    await imageStore.save('img-b', new Blob(['b'], { type: 'image/png' }))

    const repoB = new LocalNoteRepository('wsb', imageStore)
    await repoB.restoreSnapshot({
      notes: [
        {
          id: 'note-b',
          user_id: 'u1',
          content: 'B content',
          color: null,
          tags: [],
          is_pinned: false,
          next_note_ids: [],
          created_at: '2026-01-02T00:00:00.000Z',
          updated_at: '2026-01-02T00:00:00.000Z',
          image_id: 'img-b',
        },
      ],
      tagConfigs: [],
      decks: [],
    })

    const files = await exportAllWorkspacesJsonGz({
      workspaces: [wsA, wsB],
      activeWorkspaceId: 'wsa',
      activeData: {
        notes: [
          {
            id: 'note-a',
            user_id: 'u1',
            content: 'A content',
            color: null,
            tags: [],
            is_pinned: false,
            next_note_ids: [],
            created_at: '2026-01-01T00:00:00.000Z',
            updated_at: '2026-01-01T00:00:00.000Z',
            image_id: 'img-a',
          },
        ],
        tagConfigs: [],
        decks: [],
      },
      getActiveImageBlob: (id) => imageStore.get(id),
      byosConfig: getDefaultByosConfig(),
      snapshotStore: new InMemorySnapshotStore(),
      imageStore,
      getValidToken: async () => null,
    })

    expect(files.map((f) => f.workspaceId)).toEqual(['wsa', 'wsb'])
    const parsedA = await parseImportedWorkspaceJsonGz(
      await files[0].blob.arrayBuffer(),
    )
    expect(parsedA.workspace.meta.id).toBe('wsa')
    expect(parsedA.workspace.notes.map((n) => n.id)).toEqual(['note-a'])
    expect(parsedA.workspace.images.map((i) => i.id)).toEqual(['img-a'])

    const parsedB = await parseImportedWorkspaceJsonGz(
      await files[1].blob.arrayBuffer(),
    )
    expect(parsedB.workspace.meta.id).toBe('wsb')
    expect(parsedB.workspace.notes.map((n) => n.id)).toEqual(['note-b'])
    expect(parsedB.workspace.images.map((i) => i.id)).toEqual(['img-b'])
  })

  it('pushImportedDataToRemote はリモート反映後に新しいワークスペースを byosConfig 付きで一覧へ登録する', async () => {
    mockPushWorkspaceBundlesToRemote.mockClear()
    const storage = createMemoryStorage({
      fragmenta_workspaces_v1: JSON.stringify([wsA]),
      fragmenta_active_workspace_v1: 'wsa',
    })
    const remoteConfig: ByosConfig = {
      ...getDefaultByosConfig(),
      mode: 'remote',
      provider: 's3',
      s3Endpoint: 'https://s3.example.com',
      s3Region: 'auto',
      s3Bucket: 'bucket-1',
      s3AccessKeyId: 'ak',
      s3SecretAccessKey: 'sk',
    }
    const imported: ImportedData = {
      kind: 'workspace',
      workspace: {
        meta: wsB,
        notes: [],
        tagConfigs: [],
        decks: [],
        images: [],
      },
    }

    const nextActiveId = await pushImportedDataToRemote({
      data: imported,
      byosConfig: remoteConfig,
      snapshotStore: new InMemorySnapshotStore(),
      imageStore: new InMemoryImageStore(),
      getValidToken: async () => 'token-123',
      storage,
    })

    expect(nextActiveId).toBe('wsb')
    expect(mockPushWorkspaceBundlesToRemote).toHaveBeenCalledTimes(1)
    expect(mockPushWorkspaceBundlesToRemote).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'upsert_single',
        token: 'token-123',
        config: remoteConfig,
        bundles: [imported.workspace],
      }),
    )
    const savedWorkspaces = JSON.parse(
      storage.getItem('fragmenta_workspaces_v1') ?? '[]',
    ) as WorkspaceMeta[]
    expect(savedWorkspaces.map((w) => w.id)).toEqual(['wsa', 'wsb'])
    const savedB = savedWorkspaces.find((w) => w.id === 'wsb')
    expect(savedB?.byosConfig?.mode).toBe('remote')
    expect(savedB?.byosConfig?.provider).toBe('s3')
    expect(savedB?.remoteMetaSynced).toBe(true)
    expect(storage.getItem('fragmenta_active_workspace_v1')).toBe('wsb')
  })
})
