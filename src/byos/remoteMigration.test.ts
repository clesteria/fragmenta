import { beforeEach, describe, expect, it, vi } from 'vitest'
import { InMemoryImageStore } from '../storage/imageStore'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import type { Note } from '../types'
import {
  getByosSnapshotKey,
  getDefaultByosConfig,
  type ByosConfig,
} from './config'
import { pushWorkspaceBundlesToRemote } from './remoteMigration'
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

  it('pushWorkspaceBundlesToRemote で固定パス (<ws_id>/notes.json, <ws_id>/images/<id>.webp) へ画像・v3 JSON・スナップショットを反映する', async () => {
    let committedActions: BatchCommitAction[] = []
    const provider: RemoteStorageProvider = {
      providerType: 's3',
      pullRawFile: vi.fn(async ({ filePath }) => {
        if (filePath === 'ws-new/notes.json') {
          return {
            content: JSON.stringify({
              version: 3,
              notes: [],
            }),
            revision: 'rev-existing',
            etag: 'rev-existing',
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
        revision: 'rev-existing',
        etag: 'rev-existing',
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
            syncFilePath: 'ws-new/notes.json',
            updatedAt: '2026-11-25T00:00:00.000Z',
          },
          notes: [createSampleNote('n1', '移行メモ', 'img-1')],
          images: [{ id: 'img-1', blob: imgBlob }],
        },
      ],
    })

    expect(result.activeWorkspaceId).toBe('ws-new')
    expect(committedActions.map((a) => `${a.action}:${a.filePath}`)).toEqual([
      'create:ws-new/images/img-1.webp',
      'delete:ws-new/images/old-img.webp',
      'update:ws-new/notes.json',
    ])

    const notesAction = committedActions.find(
      (a) => a.filePath === 'ws-new/notes.json',
    )
    const parsedNotes = JSON.parse(notesAction!.content!) as {
      version: number
      workspace?: { id: string; name: string; byosConfig?: unknown }
    }
    expect(parsedNotes.version).toBe(3)
    expect(parsedNotes.workspace).toEqual({
      id: 'ws-new',
      name: '新規ワークスペース',
    })
    expect(parsedNotes.workspace?.byosConfig).toBeUndefined()

    const savedSnap = await snapshotStore.load(
      getByosSnapshotKey(byosConfig, 'ws-new/notes.json'),
    )
    expect(savedSnap?.revision).toBe('rev-new')
    expect(savedSnap?.hasPendingChanges).toBe(false)
    expect(savedSnap?.syncedImageIds).toEqual(['img-1'])
    expect(savedSnap?.workspace).toEqual({
      id: 'ws-new',
      name: '新規ワークスペース',
    })
    expect(await imageStore.get('img-1')).not.toBeNull()
  })

  it('pushWorkspaceBundlesToRemote (upsert_single) は新規ワークスペースを固定パスへ作成する', async () => {
    let committedActions: BatchCommitAction[] = []
    const provider: RemoteStorageProvider = {
      providerType: 's3',
      pullRawFile: vi.fn(async () => ({
        content: '',
        revision: null,
        etag: null,
        notModified: false,
        exists: false,
      })),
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
            syncFilePath: 'ws-imported/notes.json',
            updatedAt: '2026-11-25T00:00:00.000Z',
          },
          notes: [createSampleNote('n2', '追加メモ')],
          images: [],
        },
      ],
    })

    expect(committedActions.map((a) => `${a.action}:${a.filePath}`)).toEqual([
      'create:ws-imported/notes.json',
    ])
  })

  it('スナップショット保存時に workspace の任意フィールドを保持し、ローカル専用フィールドを除外する', async () => {
    const provider: RemoteStorageProvider = {
      providerType: 's3',
      pullRawFile: vi.fn(async () => ({
        content: '',
        revision: null,
        etag: null,
        notModified: false,
        exists: false,
      })),
      pull: vi.fn(),
      pullBinaryFile: vi.fn(),
      commitBatch: vi.fn(async () => ({
        revision: 'rev-meta',
        etag: 'rev-meta',
      })),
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
            id: 'ws-meta',
            name: 'メタ検証',
            icon: 'folder',
            showNoteDate: true,
            noteDateFormat: 'yyyy-MM-dd',
            focusNoteDateFormat: 'yyyy-MM-dd HH:mm',
            readOnlySortBy: 'updated_at_desc',
            syncFilePath: 'ws-meta/notes.json',
            updatedAt: '2026-11-25T00:00:00.000Z',
            byosConfig,
          },
          notes: [createSampleNote('n3', 'メタ検証メモ')],
          images: [],
        },
      ],
    })

    const savedSnap = await snapshotStore.load(
      getByosSnapshotKey(byosConfig, 'ws-meta/notes.json'),
    )
    expect(savedSnap?.workspace).toEqual({
      id: 'ws-meta',
      name: 'メタ検証',
      icon: 'folder',
      showNoteDate: true,
      noteDateFormat: 'yyyy-MM-dd',
      focusNoteDateFormat: 'yyyy-MM-dd HH:mm',
      readOnlySortBy: 'updated_at_desc',
    })
    expect(savedSnap?.workspace).not.toHaveProperty('byosConfig')
    expect(savedSnap?.workspace).not.toHaveProperty('updatedAt')
    expect(savedSnap?.workspace).not.toHaveProperty('syncFilePath')
  })

  it('空バンドルの場合はローカライズ済みエラーを投げる', async () => {
    const provider: RemoteStorageProvider = {
      providerType: 's3',
      pullRawFile: vi.fn(),
      pull: vi.fn(),
      pullBinaryFile: vi.fn(),
      commitBatch: vi.fn(),
    }

    await expect(
      pushWorkspaceBundlesToRemote({
        provider,
        token: 'tok',
        config: byosConfig,
        snapshotStore: new InMemorySnapshotStore(),
        imageStore: new InMemoryImageStore(),
        mode: 'replace_all',
        bundles: [],
      }),
    ).rejects.toThrow(
      /No workspaces available to migrate|移行対象の Workspace がありません/,
    )
  })

  it('既存データ破損時は新規上書き扱いとし、既存画像ID一致時は update / 新規は create / 欠落は delete で送る', async () => {
    let brokenActions: BatchCommitAction[] = []
    const brokenProvider: RemoteStorageProvider = {
      providerType: 's3',
      pullRawFile: vi.fn(async () => ({
        content: '{broken-json',
        revision: 'rev-broken',
        etag: 'rev-broken',
        notModified: false,
        exists: true,
      })),
      pull: vi.fn(async () => {
        throw new Error('corrupted')
      }),
      pullBinaryFile: vi.fn(),
      commitBatch: vi.fn(async ({ actions }) => {
        brokenActions = actions
        return { revision: 'rev-fixed', etag: 'rev-fixed' }
      }),
    }

    await pushWorkspaceBundlesToRemote({
      provider: brokenProvider,
      token: 'tok',
      config: byosConfig,
      snapshotStore: new InMemorySnapshotStore(),
      imageStore: new InMemoryImageStore(),
      mode: 'upsert_single',
      bundles: [
        {
          meta: {
            id: 'ws-broken',
            name: '破損リカバリ',
            syncFilePath: 'ws-broken/notes.json',
            updatedAt: '2026-11-25T00:00:00.000Z',
          },
          notes: [createSampleNote('n1', '上書きメモ', 'img-new')],
          images: [{ id: 'img-new', blob: new Blob(['new']) }],
        },
      ],
    })

    expect(brokenActions.map((a) => `${a.action}:${a.filePath}`)).toEqual([
      'create:ws-broken/images/img-new.webp',
      'update:ws-broken/notes.json',
    ])

    let diffActions: BatchCommitAction[] = []
    const diffProvider: RemoteStorageProvider = {
      providerType: 's3',
      pullRawFile: vi.fn(async () => ({
        content: JSON.stringify({ version: 3, notes: [] }),
        revision: 'rev-1',
        etag: 'rev-1',
        notModified: false,
        exists: true,
      })),
      pull: vi.fn(async () => ({
        notes: [
          { ...createSampleNote('old-1', 'keep image', 'img-keep'), tags: [] },
          {
            ...createSampleNote('old-2', 'remove image', 'img-remove'),
            tags: [],
          },
        ],
        revision: 'rev-1',
        etag: 'rev-1',
        notModified: false,
      })),
      pullBinaryFile: vi.fn(),
      commitBatch: vi.fn(async ({ actions }) => {
        diffActions = actions
        return { revision: 'rev-2', etag: 'rev-2' }
      }),
    }

    await pushWorkspaceBundlesToRemote({
      provider: diffProvider,
      token: 'tok',
      config: byosConfig,
      snapshotStore: new InMemorySnapshotStore(),
      imageStore: new InMemoryImageStore(),
      mode: 'replace_all',
      bundles: [
        {
          meta: {
            id: 'ws-diff',
            name: '差分検証',
            syncFilePath: 'ws-diff/notes.json',
            updatedAt: '2026-11-25T00:00:00.000Z',
          },
          notes: [
            createSampleNote('n1', 'keep', 'img-keep'),
            createSampleNote('n2', 'add', 'img-add'),
          ],
          images: [
            { id: 'img-keep', blob: new Blob(['keep']) },
            { id: 'img-add', blob: new Blob(['add']) },
          ],
        },
      ],
    })

    expect(diffActions.map((a) => `${a.action}:${a.filePath}`)).toEqual([
      'update:ws-diff/images/img-keep.webp',
      'create:ws-diff/images/img-add.webp',
      'delete:ws-diff/images/img-remove.webp',
      'update:ws-diff/notes.json',
    ])
  })
})
