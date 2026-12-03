import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getDefaultByosConfig } from '../byos'
import { parseImportedRepositoryZip, type ImportedData } from '../domain'
import { InMemoryImageStore } from '../storage/imageStore'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'
import {
  exportRepositoryZipBlob,
  restoreImportedDataToLocal,
} from './dataTransfer'
import {
  LocalNoteRepository,
  getLocalWorkspaceStorageKeys,
} from './localNoteRepository'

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
  id: 'ws-a',
  name: 'ワークスペースA',
  syncFilePath: 'data/ws-a.json',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const wsB: WorkspaceMeta = {
  id: 'ws-b',
  name: 'ワークスペースB',
  syncFilePath: 'data/ws-b.json',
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
      fragmenta_active_workspace_v1: 'ws-a',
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
    expect(savedWorkspaces.map((w) => w.id)).toEqual(['ws-a', 'ws-b'])
    expect(storage.getItem('fragmenta_active_workspace_v1')).toBe('ws-b')

    const repoB = new LocalNoteRepository('ws-b', imageStore)
    const notesB = await repoB.getAllNotes()
    expect(notesB.map((n) => n.id)).toEqual(['note-b1'])
    expect(await repoB.getTagConfigs()).toEqual([
      { name: 'tag1', is_pinned: true, sort_order: 0 },
    ])
    expect(await repoB.getImageBlob('img-b1')).not.toBeNull()
  })

  it('restoreImportedDataToLocal はリポジトリ全体のインポート時に既存ローカルキーを削除して置換する', async () => {
    const oldKeys = getLocalWorkspaceStorageKeys('old-ws')
    const storage = createMemoryStorage({
      fragmenta_workspaces_v1: JSON.stringify([
        {
          id: 'old-ws',
          name: '旧WS',
          syncFilePath: 'data/old.json',
          updatedAt: '2025-12-01T00:00:00.000Z',
        },
      ]),
      [oldKeys.notesKey]: JSON.stringify([{ id: 'old-note' }]),
      [oldKeys.tagsKey]: JSON.stringify(['old-tag']),
    })
    vi.stubGlobal('localStorage', storage)

    const imageStore = new InMemoryImageStore()

    const imported: ImportedData = {
      kind: 'repository',
      workspaces: [
        {
          meta: wsA,
          notes: [
            {
              id: 'note-a1',
              user_id: 'u1',
              content: 'Aのメモ',
              color: null,
              tags: [],
              is_pinned: false,
              next_note_ids: [],
              created_at: '2026-01-01T00:00:00.000Z',
              updated_at: '2026-01-01T00:00:00.000Z',
            },
          ],
          tagConfigs: [],
          decks: [],
          images: [],
        },
      ],
    }

    await restoreImportedDataToLocal({ data: imported, imageStore, storage })

    expect(storage.getItem(oldKeys.notesKey)).toBeNull()
    expect(storage.getItem(oldKeys.tagsKey)).toBeNull()
    expect(storage.getItem('fragmenta_active_workspace_v1')).toBe('ws-a')
    const repoA = new LocalNoteRepository('ws-a', imageStore)
    expect((await repoA.getAllNotes()).map((n) => n.id)).toEqual(['note-a1'])
  })

  it('exportRepositoryZipBlob はアクティブおよび他ワークスペースのノート・画像を ZIP 化する', async () => {
    const imageStore = new InMemoryImageStore()
    await imageStore.save('img-a', new Blob(['a'], { type: 'image/png' }))
    await imageStore.save('img-b', new Blob(['b'], { type: 'image/png' }))

    const repoB = new LocalNoteRepository('ws-b', imageStore)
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

    const zipBlob = await exportRepositoryZipBlob({
      workspaces: [wsA, wsB],
      activeWorkspaceId: 'ws-a',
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

    const parsed = await parseImportedRepositoryZip(await zipBlob.arrayBuffer())
    expect(parsed.kind).toBe('repository')
    if (parsed.kind === 'repository') {
      expect(parsed.workspaces.map((w) => w.meta.id)).toEqual(['ws-a', 'ws-b'])
      expect(parsed.workspaces[0].notes.map((n) => n.id)).toEqual(['note-a'])
      expect(parsed.workspaces[0].images.map((i) => i.id)).toEqual(['img-a'])
      expect(parsed.workspaces[1].notes.map((n) => n.id)).toEqual(['note-b'])
      expect(parsed.workspaces[1].images.map((i) => i.id)).toEqual(['img-b'])
    }
  })
})
