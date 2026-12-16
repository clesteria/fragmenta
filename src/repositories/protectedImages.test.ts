import { describe, expect, it } from 'vitest'
import {
  getByosSnapshotKey,
  getDefaultByosConfig,
  type ByosConfig,
} from '../byos'
import type { ExportedNote } from '../domain'
import { InMemoryImageStore } from '../storage/imageStore'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'
import { getLocalWorkspaceStorageKeys } from './localNoteRepository'
import { collectOrphanedImages, getProtectedImageIds } from './protectedImages'

function createMemoryStorage(
  initial: Record<string, string> = {},
): Pick<Storage, 'getItem'> {
  const map = new Map<string, string>(Object.entries(initial))
  return {
    getItem(key: string) {
      return map.get(key) ?? null
    },
  }
}

function createExportedNote(id: string, imageId: string): ExportedNote {
  return {
    id,
    user_id: 'user-1',
    content: id,
    color: null,
    tags: [],
    is_pinned: false,
    next_note_ids: [],
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    image_id: imageId,
  }
}

const byosConfig: ByosConfig = {
  ...getDefaultByosConfig(),
  mode: 'remote',
  provider: 'gitlab',
  gitlabUrl: 'https://gitlab.com',
  projectId: 'user/repo',
  branch: 'main',
  clientId: 'client-1',
}

const workspaces: WorkspaceMeta[] = [
  {
    id: 'ws-active',
    name: 'アクティブ',
    syncFilePath: 'ws-active/notes.json',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'ws-pending',
    name: '未同期あり',
    syncFilePath: 'ws-pending/notes.json',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'ws-clean',
    name: '同期済み',
    syncFilePath: 'ws-clean/notes.json',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
]

describe('getProtectedImageIds', () => {
  it('ローカル全ワークスペースのノートに紐づく image_id を収集する', async () => {
    const storage = createMemoryStorage({
      fragmenta_workspaces_v1: JSON.stringify([
        { id: 'local-1' },
        { id: 'local-2' },
        { id: 123 },
      ]),
      [getLocalWorkspaceStorageKeys('local-1').notesKey]: JSON.stringify([
        { id: 'n1', image_id: 'img-local-1' },
        { id: 'n2', image_id: '' },
        { id: 'n3' },
      ]),
      [getLocalWorkspaceStorageKeys('local-2').notesKey]: JSON.stringify([
        { id: 'n4', image_id: 'img-local-2' },
      ]),
    })

    const result = await getProtectedImageIds({
      workspaces: [],
      activeWorkspaceId: 'local-1',
      byosConfig,
      snapshotStore: new InMemorySnapshotStore(),
      storage,
    })

    expect(Array.from(result).sort()).toEqual(['img-local-1', 'img-local-2'])
  })

  it('BYOS スナップショットはアクティブまたは hasPendingChanges=true のみ保護対象に含める', async () => {
    const snapshotStore = new InMemorySnapshotStore()
    await snapshotStore.save(
      getByosSnapshotKey(byosConfig, 'ws-active/notes.json'),
      {
        notes: [createExportedNote('n-active', 'img-active')],
        revision: 'rev-1',
        updatedAt: '2026-01-01T00:00:00.000Z',
        hasPendingChanges: false,
      },
    )
    await snapshotStore.save(
      getByosSnapshotKey(byosConfig, 'ws-pending/notes.json'),
      {
        notes: [createExportedNote('n-pending', 'img-pending')],
        revision: 'rev-2',
        updatedAt: '2026-01-01T00:00:00.000Z',
        hasPendingChanges: true,
      },
    )
    await snapshotStore.save(
      getByosSnapshotKey(byosConfig, 'ws-clean/notes.json'),
      {
        notes: [createExportedNote('n-clean', 'img-clean')],
        revision: 'rev-3',
        updatedAt: '2026-01-01T00:00:00.000Z',
        hasPendingChanges: false,
      },
    )

    const result = await getProtectedImageIds({
      workspaces,
      activeWorkspaceId: 'ws-active',
      byosConfig,
      snapshotStore,
      storage: createMemoryStorage(),
    })

    expect(Array.from(result).sort()).toEqual(['img-active', 'img-pending'])
    expect(result.has('img-clean')).toBe(false)
  })

  it('localStorage が破損・例外発生時でもスキップしてスナップショット収集を継続する', async () => {
    const snapshotStore = new InMemorySnapshotStore()
    await snapshotStore.save(
      getByosSnapshotKey(byosConfig, 'ws-active/notes.json'),
      {
        notes: [createExportedNote('n-active', 'img-active')],
        revision: 'rev-1',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    )

    const throwingStorage: Pick<Storage, 'getItem'> = {
      getItem() {
        throw new Error('storage error')
      },
    }

    const resultFromThrowing = await getProtectedImageIds({
      workspaces: [workspaces[0]],
      activeWorkspaceId: 'ws-active',
      byosConfig,
      snapshotStore,
      storage: throwingStorage,
    })
    expect(Array.from(resultFromThrowing)).toEqual(['img-active'])

    const brokenJsonStorage = createMemoryStorage({
      fragmenta_workspaces_v1: '{broken',
    })
    const resultFromBroken = await getProtectedImageIds({
      workspaces: [workspaces[0]],
      activeWorkspaceId: 'ws-active',
      byosConfig,
      snapshotStore,
      storage: brokenJsonStorage,
    })
    expect(Array.from(resultFromBroken)).toEqual(['img-active'])
  })

  it('collectOrphanedImages は保護対象に含まれない孤立画像 Blob のみを削除する', async () => {
    const byosConfig: ByosConfig = {
      ...getDefaultByosConfig(),
      mode: 'remote',
    }
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const ws: WorkspaceMeta = {
      id: 'ws-1',
      name: 'WS1',
      icon: 'lightbulb',
      syncFilePath: 'ws-1/notes.json',
      updatedAt: '2026-12-01T00:00:00Z',
    }

    await snapshotStore.save(getByosSnapshotKey(byosConfig, ws.syncFilePath), {
      notes: [createExportedNote('n1', 'img-keep')],
      revision: 'rev-1',
      updatedAt: '2026-12-01T00:00:00Z',
    })

    await imageStore.save('img-keep', new Blob(['keep']))
    await imageStore.save('img-orphan-1', new Blob(['orphan1']))
    await imageStore.save('img-orphan-2', new Blob(['orphan2']))

    const deleted = await collectOrphanedImages({
      imageStore,
      workspaces: [ws],
      activeWorkspaceId: 'ws-1',
      byosConfig,
      snapshotStore,
      storage: createMemoryStorage(),
    })

    expect(deleted.sort()).toEqual(['img-orphan-1', 'img-orphan-2'])
    expect(await imageStore.get('img-keep')).not.toBeNull()
    expect(await imageStore.get('img-orphan-1')).toBeNull()
    expect(await imageStore.get('img-orphan-2')).toBeNull()
  })
})
