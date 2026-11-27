import { beforeEach, describe, expect, it, vi } from 'vitest'
import { InMemoryImageStore } from '../storage/imageStore'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import type { Note } from '../types'
import {
  getByosSnapshotKey,
  getDefaultByosConfig,
  type ByosConfig,
} from './config'
import {
  checkRemoteManifestExists,
  pushWorkspaceBundlesToRemote,
} from './remoteMigration'
import type { BatchCommitAction, RemoteStorageProvider } from './remoteStorage'

const byosConfig: ByosConfig = {
  ...getDefaultByosConfig(),
  mode: 'remote',
  provider: 's3',
  s3Endpoint: 'https://r2.example.com',
  s3Bucket: 'bucket',
  s3AccessKeyId: 'AKIA',
  s3SecretAccessKey: 'SECRET',
}

function createSampleNote(id: string, content: string, imageId?: string): Note {
  return {
    id,
    user_id: 'local-user',
    next_note_ids: [],
    content,
    color: 'default',
    is_pinned: false,
    ...(imageId ? { image_id: imageId } : {}),
    created_at: '2026-11-25T00:00:00.000Z',
    updated_at: '2026-11-25T00:00:00.000Z',
    tags: [{ id: 't1', user_id: 'local-user', name: 'タグ' }],
  }
}

describe('remoteMigration', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('checkRemoteManifestExists は workspaces.json の有無を正しく判定する', async () => {
    const emptyProvider: Partial<RemoteStorageProvider> = {
      pullRawFile: vi.fn().mockResolvedValue({
        content: '',
        revision: null,
        etag: null,
        notModified: false,
        exists: false,
      }),
    }
    expect(
      await checkRemoteManifestExists(
        emptyProvider as RemoteStorageProvider,
        'tok',
      ),
    ).toEqual({ exists: false, revision: null })

    const populatedProvider: Partial<RemoteStorageProvider> = {
      pullRawFile: vi.fn().mockResolvedValue({
        content: JSON.stringify({
          workspaces: [
            {
              id: 'ws-1',
              name: '既存',
              syncFilePath: 'data/ws-1.json',
              updatedAt: '2026-11-25T00:00:00.000Z',
            },
          ],
        }),
        revision: 'rev-1',
        etag: 'rev-1',
        notModified: false,
        exists: true,
      }),
    }
    expect(
      await checkRemoteManifestExists(
        populatedProvider as RemoteStorageProvider,
        'tok',
      ),
    ).toEqual({ exists: true, revision: 'rev-1' })
  })

  it('pushWorkspaceBundlesToRemote (replace_all) で画像・JSON・旧ワークスペース削除・スナップショットを更新する', async () => {
    let committedActions: BatchCommitAction[] = []
    const provider: RemoteStorageProvider = {
      providerType: 's3',
      pullRawFile: vi.fn(async ({ filePath }) => {
        if (filePath === 'workspaces.json') {
          return {
            content: JSON.stringify({
              workspaces: [
                {
                  id: 'ws-old',
                  name: '古いワークスペース',
                  syncFilePath: 'data/ws-old.json',
                  updatedAt: '2026-11-24T00:00:00.000Z',
                },
              ],
            }),
            revision: 'rev-manifest-0',
            etag: 'rev-manifest-0',
            notModified: false,
            exists: true,
          }
        }
        return {
          content: '',
          revision: null,
          etag: null,
          notModified: false,
          exists: false,
        }
      }),
      pull: vi.fn(async () => ({
        notes: [
          {
            id: 'old-n',
            user_id: 'local-user',
            next_note_ids: [],
            content: 'old',
            color: 'default' as const,
            is_pinned: false,
            image_id: 'old-img',
            created_at: '2026-11-24T00:00:00.000Z',
            updated_at: '2026-11-24T00:00:00.000Z',
            tags: [],
          },
        ],
        tagConfigs: [],
        revision: 'rev-old',
        etag: 'rev-old',
        notModified: false,
      })),
      pullBinaryFile: vi.fn().mockResolvedValue(null),
      commitBatch: vi.fn(async ({ actions }) => {
        committedActions = actions
        return { revision: 'rev-new', etag: 'rev-new' }
      }),
    }

    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const imgBlob = new Blob(['webp-bytes'], { type: 'image/webp' })

    const result = await pushWorkspaceBundlesToRemote({
      provider,
      token: 'tok',
      config: byosConfig,
      snapshotStore,
      imageStore,
      mode: 'replace_all',
      bundles: [
        {
          meta: {
            id: 'ws-new',
            name: '新規ワークスペース',
            syncFilePath: 'data/ws-new.json',
            updatedAt: '2026-11-25T00:00:00.000Z',
          },
          notes: [createSampleNote('n1', '移行メモ', 'img-1')],
          tagConfigs: [{ name: 'タグ', is_pinned: true, sort_order: 0 }],
          images: [{ id: 'img-1', blob: imgBlob }],
        },
      ],
    })

    expect(result.activeWorkspaceId).toBe('ws-new')
    expect(committedActions.map((a) => `${a.action}:${a.filePath}`)).toEqual([
      'create:images/ws-new/img-1.webp',
      'create:data/ws-new.json',
      'delete:images/ws-old/old-img.webp',
      'delete:data/ws-old.json',
      'update:workspaces.json',
    ])

    const savedSnap = await snapshotStore.load(
      getByosSnapshotKey(byosConfig, 'data/ws-new.json'),
    )
    expect(savedSnap?.revision).toBe('rev-new')
    expect(savedSnap?.hasPendingChanges).toBe(false)
    expect(savedSnap?.syncedImageIds).toEqual(['img-1'])
    expect(await imageStore.get('img-1')).not.toBeNull()
  })

  it('pushWorkspaceBundlesToRemote (upsert_single) は既存他ワークスペースを保持して対象を追加する', async () => {
    let committedActions: BatchCommitAction[] = []
    const provider: RemoteStorageProvider = {
      providerType: 's3',
      pullRawFile: vi.fn(async ({ filePath }) => {
        if (filePath === 'workspaces.json') {
          return {
            content: JSON.stringify({
              workspaces: [
                {
                  id: 'ws-existing',
                  name: '既存',
                  syncFilePath: 'data/ws-existing.json',
                  updatedAt: '2026-11-24T00:00:00.000Z',
                },
              ],
            }),
            revision: 'rev-m',
            etag: 'rev-m',
            notModified: false,
            exists: true,
          }
        }
        return {
          content: '',
          revision: null,
          etag: null,
          notModified: false,
          exists: false,
        }
      }),
      pull: vi.fn(),
      pullBinaryFile: vi.fn(),
      commitBatch: vi.fn(async ({ actions }) => {
        committedActions = actions
        return { revision: 'rev-2', etag: 'rev-2' }
      }),
    }

    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()

    await pushWorkspaceBundlesToRemote({
      provider,
      token: 'tok',
      config: byosConfig,
      snapshotStore,
      imageStore,
      mode: 'upsert_single',
      bundles: [
        {
          meta: {
            id: 'ws-imported',
            name: 'インポート',
            syncFilePath: 'data/ws-imported.json',
            updatedAt: '2026-11-25T00:00:00.000Z',
          },
          notes: [createSampleNote('n2', '追加メモ')],
          tagConfigs: [],
          images: [],
        },
      ],
    })

    const manifestAction = committedActions.find(
      (a) => a.filePath === 'workspaces.json',
    )
    const parsedManifest = JSON.parse(manifestAction!.content!) as {
      workspaces: Array<{ id: string }>
    }
    expect(parsedManifest.workspaces.map((w) => w.id)).toEqual([
      'ws-existing',
      'ws-imported',
    ])
  })
})
