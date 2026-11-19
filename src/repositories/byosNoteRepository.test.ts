import { describe, expect, it } from 'vitest'
import {
  decodeUtf8Base64,
  encodeUtf8Base64,
  type RemotePullResult,
  type RemoteStorageProvider,
} from '../byos'
import type { ExportedNote } from '../domain'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import { ByosNoteRepository } from './byosNoteRepository'

class MockRemoteStorageProvider implements RemoteStorageProvider {
  notes: ExportedNote[]
  revision: string | null
  etag: string | null
  failNextPush = false
  lastIfNoneMatch: string | null = null

  constructor(
    initialNotes: ExportedNote[] = [],
    revision: string | null = 'rev-1',
  ) {
    this.notes = structuredClone(initialNotes)
    this.revision = revision
    this.etag = revision
  }

  async pull(options?: {
    token?: string | null
    ifNoneMatch?: string | null
  }): Promise<RemotePullResult> {
    this.lastIfNoneMatch = options?.ifNoneMatch ?? null
    if (options?.ifNoneMatch && options.ifNoneMatch === this.etag) {
      return {
        notes: [],
        revision: null,
        etag: this.etag,
        notModified: true,
      }
    }
    return {
      notes: structuredClone(this.notes),
      revision: this.revision,
      etag: this.etag,
      notModified: false,
    }
  }

  async push(options: {
    token: string
    notes: ExportedNote[]
    expectedRevision: string | null
    commitMessage?: string
  }): Promise<{ revision: string | null; etag: string | null }> {
    if (this.failNextPush) {
      throw new Error('Network error')
    }
    this.notes = structuredClone(options.notes)
    const nextRevNum = this.revision
      ? Number(this.revision.replace('rev-', '')) + 1
      : 1
    this.revision = `rev-${nextRevNum}`
    this.etag = this.revision
    return { revision: this.revision, etag: this.etag }
  }
}

const sampleExported: ExportedNote[] = [
  {
    id: 'n1',
    user_id: 'u1',
    content: '帝国の概要',
    color: 'blue',
    is_pinned: true,
    next_note_ids: ['n2'],
    tags: ['世界観', '国家'],
    created_at: '2026-11-18T00:00:00Z',
    updated_at: '2026-11-18T00:00:00Z',
  },
  {
    id: 'n2',
    user_id: 'u1',
    content: '軍事組織',
    color: 'default',
    is_pinned: false,
    next_note_ids: ['n3'],
    tags: ['国家', '軍事'],
    created_at: '2026-11-18T00:00:00Z',
    updated_at: '2026-11-18T00:00:00Z',
  },
  {
    id: 'n3',
    user_id: 'u1',
    content: '帝都',
    color: 'default',
    is_pinned: false,
    next_note_ids: [],
    tags: ['世界観'],
    created_at: '2026-11-18T00:00:00Z',
    updated_at: '2026-11-18T00:00:00Z',
  },
]

describe('ByosNoteRepository', () => {
  it('初回同期でリモート JSON を取得して SnapshotStore に保存する', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    const notes = await repo.getAllNotes()
    expect(notes).toHaveLength(3)
    expect(notes[0].tags.map((t) => t.name)).toEqual(['世界観', '国家'])
    expect(repo.getRevision()).toBe('rev-1')

    const saved = await store.load('test')
    expect(saved?.revision).toBe('rev-1')
    expect(saved?.notes).toHaveLength(3)
  })

  it('If-None-Match により 304 Not Modified の場合は再保存せず updated=false を返す', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    const second = await repo.syncFromRemote(false)
    expect(remote.lastIfNoneMatch).toBe('rev-1')
    expect(second.updated).toBe(false)
    expect(second.notes).toHaveLength(3)
  })

  it('競合なしの場合は push 成功後に SnapshotStore を更新する', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    const result = await repo.commitUpdateNote(
      'n1',
      { content: '新帝国の概要', tagNames: ['世界観', '歴史'] },
      'rev-1',
    )

    expect(result.status).toBe('committed')
    if (result.status === 'committed') {
      expect(result.revision).toBe('rev-2')
      expect(result.notes.find((n) => n.id === 'n1')?.content).toBe(
        '新帝国の概要',
      )
    }
    expect(remote.notes.find((n) => n.id === 'n1')?.content).toBe(
      '新帝国の概要',
    )
    const cached = await store.load('test')
    expect(cached?.revision).toBe('rev-2')
  })

  it('baseRevision とリモート最新リビジョンが異なる場合は conflict を返し上書きしない', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)

    remote.notes[0].content = '他端末の更新'
    remote.revision = 'rev-2'
    remote.etag = 'rev-2'

    const result = await repo.commitUpdateNote(
      'n1',
      { content: '自分の更新' },
      'rev-1',
    )

    expect(result.status).toBe('conflict')
    if (result.status === 'conflict') {
      expect(result.remoteRevision).toBe('rev-2')
      expect(result.remoteNotes.find((n) => n.id === 'n1')?.content).toBe(
        '他端末の更新',
      )
    }
    expect(remote.notes[0].content).toBe('他端末の更新')
    const cached = await store.load('test')
    expect(cached?.revision).toBe('rev-1')
  })

  it('forceOverwrite=true の場合は競合を無視して push する', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-2')
    const repo = new ByosNoteRepository({
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    const result = await repo.commitUpdateNote(
      'n1',
      { content: '強制上書き' },
      'rev-1',
      { forceOverwrite: true },
    )

    expect(result.status).toBe('committed')
    expect(remote.notes.find((n) => n.id === 'n1')?.content).toBe('強制上書き')
  })

  it('中間付箋削除時に next_note_ids を自動繋ぎ直しする', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    const result = await repo.commitDeleteNote('n2', 'rev-1')

    expect(result.status).toBe('committed')
    if (result.status === 'committed') {
      expect(result.notes.map((n) => n.id)).toEqual(['n1', 'n3'])
      expect(result.notes.find((n) => n.id === 'n1')?.next_note_ids).toEqual([
        'n3',
      ])
    }
  })

  it('commitCreateLinkedNote で新規作成と親ノートの next_note_ids 更新を1トランザクションで実行する', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    const { result, createdId } = await repo.commitCreateLinkedNote(
      'n1',
      { content: '分岐ノート', tagNames: ['世界観', '国家'] },
      'rev-1',
    )

    expect(result.status).toBe('committed')
    if (result.status === 'committed') {
      const parent = result.notes.find((n) => n.id === 'n1')
      expect(parent?.next_note_ids).toEqual(['n2', createdId])
      expect(result.notes.some((n) => n.id === createdId)).toBe(true)
    }
  })

  it('push 失敗時は SnapshotStore を更新しない', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    remote.failNextPush = true

    await expect(
      repo.commitUpdateNote('n1', { content: '失敗する更新' }, 'rev-1'),
    ).rejects.toThrow('Network error')

    const cached = await store.load('test')
    expect(cached?.revision).toBe('rev-1')
    expect(cached?.notes[0].content).toBe('帝国の概要')
  })

  it('UTF-8 Base64 エンコード・デコードがマルチバイト文字を保持する', () => {
    const original = JSON.stringify({ title: '創作設定🌟', body: '日本語テスト' })
    const encoded = encodeUtf8Base64(original)
    expect(decodeUtf8Base64(encoded)).toBe(original)
  })
})
