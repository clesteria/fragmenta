import { describe, expect, it, vi } from 'vitest'
import {
  RemoteAuthError,
  RemoteConflictError,
  RemotePartialSyncError,
  type BatchCommitAction,
  type RemotePullRawResult,
  type RemotePullResult,
  type RemoteStorageProvider,
} from '../byos'
import { parseWorkspaceDataJson, type ExportedNote } from '../domain'
import { InMemoryImageStore } from '../storage/imageStore'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import type { Deck } from '../types'
import { ByosNoteRepository } from './byosNoteRepository'

class MockRemoteStorageProvider implements RemoteStorageProvider {
  readonly providerType = 'gitlab' as const
  notes: ExportedNote[]
  decks: Deck[] = []
  revision: string | null
  etag: string | null
  failNextPush = false
  pullCount = 0
  commitBatchCount = 0
  lastCommitActions: BatchCommitAction[] = []
  lastIfNoneMatch: string | null = null
  binaryFiles = new Map<string, Blob>()

  constructor(
    initialNotes: ExportedNote[] = [],
    revision: string | null = 'rev-1',
  ) {
    this.notes = structuredClone(initialNotes)
    this.revision = revision
    this.etag = revision
  }

  async pull(options?: {
    filePath?: string
    token?: string | null
    ifNoneMatch?: string | null
  }): Promise<RemotePullResult> {
    this.pullCount += 1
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
      decks: structuredClone(this.decks),
      revision: this.revision,
      etag: this.etag,
      notModified: false,
    }
  }

  async pullRawFile(_options: {
    filePath: string
    token?: string | null
    ifNoneMatch?: string | null
  }): Promise<RemotePullRawResult> {
    return {
      content: '',
      revision: this.revision,
      etag: this.etag,
      notModified: false,
      exists: false,
    }
  }

  async pullBinaryFile(options: {
    filePath: string
    token?: string | null
  }): Promise<Blob | null> {
    return this.binaryFiles.get(options.filePath) ?? null
  }

  async commitBatch(options: {
    token: string
    actions: BatchCommitAction[]
    commitMessage?: string
  }): Promise<{ revision: string | null; etag: string | null }> {
    if (this.failNextPush) {
      throw new Error('Network error')
    }
    this.commitBatchCount += 1
    this.lastCommitActions = options.actions
    const notesAction = options.actions.find(
      (a) => a.filePath === 'notes.json' || a.filePath.startsWith('data/'),
    )
    if (notesAction?.content) {
      this.notes = parseWorkspaceDataJson(notesAction.content).notes
    }
    for (const action of options.actions) {
      if (action.action === 'delete') {
        this.binaryFiles.delete(action.filePath)
      }
    }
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

describe('ByosNoteRepository (ローカル蓄積＋まとめ同期)', () => {
  it('初回同期でリモート JSON を取得して SnapshotStore に保存する', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    const notes = await repo.getAllNotes()
    expect(notes).toHaveLength(3)
    expect(repo.getRevision()).toBe('rev-1')
    expect(repo.hasPendingChanges()).toBe(false)

    const saved = await store.load('test')
    expect(saved?.revision).toBe('rev-1')
    expect(saved?.hasPendingChanges).toBe(false)
  })

  it('編集・作成・削除時はリモートへ push せず SnapshotStore に未同期変更を蓄積する', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    const pullBefore = remote.pullCount

    await repo.commitUpdateNote('n1', { content: 'ローカル更新1' })
    await repo.commitCreateNote({ content: 'ローカル新規2' })
    await repo.commitDeleteNote('n2')

    // リモート通信は一切発生せず、hasPendingChanges が true になっていること
    expect(remote.pullCount).toBe(pullBefore)
    expect(remote.commitBatchCount).toBe(0)
    expect(repo.hasPendingChanges()).toBe(true)

    const cached = await store.load('test')
    expect(cached?.hasPendingChanges).toBe(true)
    expect(cached?.baseRevision).toBe('rev-1')
    expect(cached?.notes.find((n) => n.id === 'n1')?.content).toBe(
      'ローカル更新1',
    )
    expect(cached?.notes.find((n) => n.id === 'n1')?.next_note_ids).toEqual([
      'n3',
    ])
    // リモートはまだ更新されていないこと
    expect(remote.notes[0].content).toBe('帝国の概要')
  })

  it('未同期変更がある間は syncFromRemote（ポーリング）がローカル変更を上書きしない', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    await repo.commitUpdateNote('n1', { content: 'ローカル未同期' })

    // リモートが更新されてもポーリングで上書きされないこと
    remote.notes[0].content = 'リモートの更新'
    remote.revision = 'rev-2'
    remote.etag = 'rev-2'

    const syncRes = await repo.syncFromRemote(false)
    expect(syncRes.updated).toBe(false)
    expect(syncRes.hasPendingChanges).toBe(true)
    expect(syncRes.notes.find((n) => n.id === 'n1')?.content).toBe(
      'ローカル未同期',
    )
  })

  it('pushPendingChanges で蓄積した変更を 1 コミットで反映し未同期状態をクリアする', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    await repo.commitUpdateNote('n1', { content: 'まとめ更新1' })
    await repo.commitCreateNote({ content: 'まとめ新規2' })

    const res = await repo.pushPendingChanges()
    expect(res.status).toBe('committed')
    expect(remote.commitBatchCount).toBe(1)
    expect(repo.hasPendingChanges()).toBe(false)
    expect(repo.getRevision()).toBe('rev-2')
    expect(remote.notes).toHaveLength(4)

    const cached = await store.load('test')
    expect(cached?.hasPendingChanges).toBe(false)
    expect(cached?.revision).toBe('rev-2')
  })

  it('pushPendingChanges 時にリモートが別更新されていた場合は conflict を返しローカル変更を保持する', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    await repo.commitUpdateNote('n1', { content: 'ローカル編集' })

    remote.notes[0].content = '他端末の更新'
    remote.revision = 'rev-2'
    remote.etag = 'rev-2'

    const res = await repo.pushPendingChanges()
    expect(res.status).toBe('conflict')
    if (res.status === 'conflict') {
      expect(res.remoteRevision).toBe('rev-2')
    }
    expect(repo.hasPendingChanges()).toBe(true)
    expect(remote.notes[0].content).toBe('他端末の更新')
  })

  it('forceOverwrite=true の場合は競合を無視して push する', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    await repo.commitUpdateNote('n1', { content: '強制上書き' })

    remote.revision = 'rev-2'
    remote.etag = 'rev-2'

    const res = await repo.pushPendingChanges({ forceOverwrite: true })
    expect(res.status).toBe('committed')
    expect(repo.hasPendingChanges()).toBe(false)
    expect(remote.notes.find((n) => n.id === 'n1')?.content).toBe('強制上書き')
  })

  it('push 失敗時は hasPendingChanges=true のままローカル変更を失わない', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    await repo.commitUpdateNote('n1', { content: '失敗する更新' })
    remote.failNextPush = true

    await expect(repo.pushPendingChanges()).rejects.toThrow('Network error')
    expect(repo.hasPendingChanges()).toBe(true)

    const cached = await store.load('test')
    expect(cached?.hasPendingChanges).toBe(true)
    expect(cached?.notes[0].content).toBe('失敗する更新')
  })

  it('deleteTags がローカル蓄積され push で同期される', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)

    await repo.deleteTags(['世界観'])
    const notesAfter = await repo.getAllNotes()
    expect(notesAfter[0].tags.map((t) => t.name)).not.toContain('世界観')

    const res = await repo.pushPendingChanges()
    expect(res.status).toBe('committed')
    expect(repo.hasPendingChanges()).toBe(false)
  })

  it('renameTag で大文字小文字変更・別タグへの重複統合がローカル蓄積され push で同期される', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    await repo.createNote({ content: '統合元', tagNames: ['Draft', '歴史'] })
    await repo.saveDecks([
      {
        id: 'd1',
        name: 'Deck',
        conditions: {
          includedTagNames: ['Draft', '歴史'],
          excludedTagNames: [],
          untaggedOnly: false,
          searchQuery: '',
        },
      },
    ])

    // 1. 同一タグの大文字・小文字変更
    await repo.renameTag('Draft', 'draft')
    let notes = await repo.getAllNotes()
    expect(notes.some((n) => n.tags.some((t) => t.name === 'draft'))).toBe(true)

    // 2. 別タグへの統合（draft -> 歴史）: ノート内・Deck 内タグも重複除去
    await repo.renameTag('draft', '歴史')
    notes = await repo.getAllNotes()
    const mergedNote = notes.find((n) => n.content === '統合元')!
    expect(mergedNote.tags.map((t) => t.name)).toEqual(['歴史'])
    const decks = await repo.getDecks()
    expect(decks[0].conditions.includedTagNames).toEqual(['歴史'])

    expect(repo.hasPendingChanges()).toBe(true)
    const res = await repo.pushPendingChanges()
    expect(res.status).toBe('committed')
    expect(repo.hasPendingChanges()).toBe(false)
  })

  it('一括編集（タグ追加/解除・色変更・一括削除）がローカル蓄積される', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    const created = await repo.createNote({ content: '追加ノート' })
    await repo.bulkAddTag(['n1', created.id], '共通')
    await repo.bulkUpdateColor(['n1', created.id], 'green')
    let notes = await repo.getAllNotes()
    expect(notes.find((n) => n.id === 'n1')?.color).toBe('green')
    const updatedAtBeforePin = notes.find((n) => n.id === 'n1')?.updated_at
    await repo.bulkUpdatePinned(['n1', created.id], true)
    notes = await repo.getAllNotes()
    expect(notes.find((n) => n.id === 'n1')?.is_pinned).toBe(true)
    expect(notes.find((n) => n.id === created.id)?.is_pinned).toBe(true)
    expect(notes.find((n) => n.id === 'n1')?.updated_at).toBe(
      updatedAtBeforePin,
    )

    await repo.bulkUpdatePinned(['n1'], false)
    notes = await repo.getAllNotes()
    expect(notes.find((n) => n.id === 'n1')?.is_pinned).toBe(false)
    expect(notes.find((n) => n.id === 'n1')?.updated_at).toBe(
      updatedAtBeforePin,
    )
    expect(
      notes.find((n) => n.id === created.id)?.tags.map((t) => t.name),
    ).toContain('共通')

    await repo.bulkRemoveTag([created.id], '共通')
    await repo.bulkDeleteNotes([created.id])
    notes = await repo.getAllNotes()
    expect(notes.map((n) => n.id)).not.toContain(created.id)
    expect(repo.hasPendingChanges()).toBe(true)
  })

  it('updateNoteOrders で sort_order と pinned_sort_order をローカル蓄積できる', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    await repo.updateNoteOrders([
      { id: 'n1', sort_order: 3, pinned_sort_order: 1 },
    ])
    const notes = await repo.getAllNotes()
    expect(notes.find((n) => n.id === 'n1')?.sort_order).toBe(3)
    expect(notes.find((n) => n.id === 'n1')?.pinned_sort_order).toBe(1)
    expect(repo.hasPendingChanges()).toBe(true)
  })

  it('未同期画像の削除では delete を送らず、同期済み画像の削除時のみリモート delete を送る', async () => {
    const store = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      snapshotKey: 'test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
      workspaceId: 'ws-1',
      imageStore,
    })

    await repo.syncFromRemote(true)

    // 未同期のまま追加して削除
    await imageStore.save(
      'img-unsynced',
      new Blob(['u'], { type: 'image/webp' }),
    )
    const temp = await repo.createNote({
      content: '一時',
      image_id: 'img-unsynced',
    })
    await repo.updateNote(temp.id, { image_id: null })
    expect(await imageStore.get('img-unsynced')).toBeNull()

    await repo.pushPendingChanges()
    expect(remote.lastCommitActions.some((a) => a.action === 'delete')).toBe(
      false,
    )

    // 同期済み画像の追加と後続削除
    await imageStore.save('img-synced', new Blob(['s'], { type: 'image/webp' }))
    await repo.updateNote(temp.id, { image_id: 'img-synced' })
    await repo.pushPendingChanges()
    expect(
      remote.lastCommitActions.some(
        (a) =>
          a.action === 'create' &&
          a.filePath === 'ws-1/images/img-synced.webp' &&
          a.encoding === 'base64',
      ),
    ).toBe(true)

    await repo.deleteNote(temp.id)
    await repo.pushPendingChanges()
    expect(
      remote.lastCommitActions.some(
        (a) =>
          a.action === 'delete' && a.filePath === 'ws-1/images/img-synced.webp',
      ),
    ).toBe(true)
  })

  it('discardPendingChanges で未同期変更を破棄してリモート最新へ巻き戻せる', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(
      [
        {
          id: 'n1',
          user_id: 'u1',
          content: 'リモート原本',
          color: null,
          is_pinned: false,
          next_note_ids: [],
          tags: [],
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
        },
      ],
      'rev-1',
    )

    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'discard-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    await repo.updateNote('n1', { content: '誤ったローカル編集' })
    expect(repo.hasPendingChanges()).toBe(true)

    // 通常の syncFromRemote は上書きを抑止する
    const blocked = await repo.syncFromRemote(false)
    expect(blocked.notes[0].content).toBe('誤ったローカル編集')
    expect(blocked.hasPendingChanges).toBe(true)

    // リモート取得が失敗した場合はローカル変更と pendingChanges を失わない
    const originalPull = remote.pull.bind(remote)
    remote.pull = async () => {
      throw new Error('network error')
    }
    await expect(repo.discardPendingChanges()).rejects.toThrow('network error')
    expect(repo.hasPendingChanges()).toBe(true)
    expect((await repo.getAllNotes())[0].content).toBe('誤ったローカル編集')

    // リモート取得成功時は最新状態へ上書きされ pendingChanges が false に戻る
    remote.pull = originalPull
    const discarded = await repo.discardPendingChanges()
    expect(discarded.hasPendingChanges).toBe(false)
    expect(discarded.notes[0].content).toBe('リモート原本')
    expect(repo.hasPendingChanges()).toBe(false)
    expect((await repo.getAllNotes())[0].content).toBe('リモート原本')
  })

  it('ローカル変更破棄時（acceptRemoteSnapshot / discardPendingChanges）に未同期画像がクリーンアップされる', async () => {
    const store = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const remote = new MockRemoteStorageProvider(
      [
        {
          id: 'n1',
          user_id: 'u1',
          content: 'リモート原本',
          color: null,
          is_pinned: false,
          image_id: 'img-remote',
          next_note_ids: [],
          tags: [],
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
        },
      ],
      'rev-1',
    )
    const repo = new ByosNoteRepository({
      snapshotKey: 'img-cleanup-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
      workspaceId: 'ws-1',
      imageStore,
    })

    await repo.syncFromRemote(true)
    await imageStore.save('img-remote', new Blob(['r'], { type: 'image/webp' }))
    await imageStore.save(
      'img-other-ws',
      new Blob(['o'], { type: 'image/webp' }),
    )

    // ローカルで未同期画像を作成して別ノートに添付
    await imageStore.save(
      'img-local-only',
      new Blob(['l'], { type: 'image/webp' }),
    )
    await repo.createNote({
      content: 'ローカル新規',
      image_id: 'img-local-only',
    })

    // 1. discardPendingChanges で破棄すると img-local-only だけ削除され、img-remote / img-other-ws は残る
    await repo.discardPendingChanges()
    expect(await imageStore.get('img-local-only')).toBeNull()
    expect(await imageStore.get('img-remote')).not.toBeNull()
    expect(await imageStore.get('img-other-ws')).not.toBeNull()

    // 2. コンフリクト解決の acceptRemoteSnapshot でも同様に未同期画像が削除される
    await imageStore.save(
      'img-conflict-local',
      new Blob(['c'], { type: 'image/webp' }),
    )
    await repo.createNote({
      content: '競合ローカル',
      image_id: 'img-conflict-local',
    })
    await repo.acceptRemoteSnapshot(
      [
        {
          id: 'n1',
          user_id: 'u1',
          content: 'リモート最新',
          color: null,
          is_pinned: false,
          image_id: 'img-remote',
          next_note_ids: [],
          tags: [],
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-02T00:00:00.000Z',
        },
      ],
      'rev-2',
    )
    expect(await imageStore.get('img-conflict-local')).toBeNull()
    expect(await imageStore.get('img-remote')).not.toBeNull()
    expect(await imageStore.get('img-other-ws')).not.toBeNull()
  })

  it('強制上書き時はリモート最新データの画像参照を基準に差分を計算し、削除済み画像の delete を送らない', async () => {
    const store = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const remote = new MockRemoteStorageProvider(
      [
        {
          id: 'n1',
          user_id: 'u1',
          content: '画像1付き',
          color: null,
          is_pinned: false,
          image_id: 'img-already-deleted-remotely',
          next_note_ids: [],
          tags: [],
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'n2',
          user_id: 'u1',
          content: '画像2付き',
          color: null,
          is_pinned: false,
          image_id: 'img-keep-local',
          next_note_ids: [],
          tags: [],
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
        },
      ],
      'rev-1',
    )
    const repo = new ByosNoteRepository({
      snapshotKey: 'force-img-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
      workspaceId: 'ws-1',
      imageStore,
    })

    await repo.syncFromRemote(true)
    await imageStore.save(
      'img-keep-local',
      new Blob(['k'], { type: 'image/webp' }),
    )

    // ローカルでは n1 の画像を削除（n2 の img-keep-local は維持）
    await repo.updateNote('n1', { image_id: null })

    // 一方リモートでは他端末が両方の画像を削除し、新しい img-remote-added を追加して rev-2 になっていたとする
    remote.revision = 'rev-2'
    remote.notes = [
      {
        id: 'n1',
        user_id: 'u1',
        content: '他端末更新',
        color: null,
        is_pinned: false,
        image_id: 'img-remote-added',
        next_note_ids: [],
        tags: [],
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-02T00:00:00.000Z',
      },
    ]

    const res = await repo.pushPendingChanges({ forceOverwrite: true })
    expect(res.status).toBe('committed')

    // すでにリモートから消えている img-already-deleted-remotely に対して delete は送られない
    expect(
      remote.lastCommitActions.some(
        (a) =>
          a.action === 'delete' &&
          a.filePath === 'ws-1/images/img-already-deleted-remotely.webp',
      ),
    ).toBe(false)

    // リモートで削除されていたがローカルで保持している img-keep-local は create で再アップロードされる
    expect(
      remote.lastCommitActions.some(
        (a) =>
          a.action === 'create' &&
          a.filePath === 'ws-1/images/img-keep-local.webp',
      ),
    ).toBe(true)

    // リモートのみに追加されていた img-remote-added は上書きにより delete される
    expect(
      remote.lastCommitActions.some(
        (a) =>
          a.action === 'delete' &&
          a.filePath === 'ws-1/images/img-remote-added.webp',
      ),
    ).toBe(true)
  })

  it('restoreSnapshot で削除前のノート・画像を復元できる', async () => {
    const store = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      snapshotKey: 'undo-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
      workspaceId: 'ws-1',
      imageStore,
    })

    await repo.syncFromRemote(true)
    await imageStore.save(
      'img-byos-undo',
      new Blob(['b'], { type: 'image/webp' }),
    )
    const created = await repo.createNote({
      content: '画像付き削除対象',
      tagNames: ['重要'],
      image_id: 'img-byos-undo',
    })

    const beforeNotes = await repo.getAllNotes()
    const savedBlob = await repo.getImageBlob('img-byos-undo')
    expect(savedBlob).not.toBeNull()

    await repo.deleteNote(created.id)
    expect((await repo.getAllNotes()).map((n) => n.id)).not.toContain(
      created.id,
    )
    expect(await imageStore.get('img-byos-undo')).toBeNull()

    await repo.restoreSnapshot({
      notes: beforeNotes,
      images: savedBlob ? [{ id: 'img-byos-undo', blob: savedBlob }] : [],
    })

    const restored = await repo.getAllNotes()
    expect(restored.map((n) => n.id)).toContain(created.id)
    expect(await imageStore.get('img-byos-undo')).not.toBeNull()
    expect(repo.hasPendingChanges()).toBe(true)
  })

  it('getImageBlob でリモート取得後に maxCacheBytes を超えると保護対象以外の古いキャッシュを LRU 退避し、必要時に再取得できる', async () => {
    const store = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    remote.binaryFiles.set(
      'ws-1/images/img-new.webp',
      new Blob(['123456'], { type: 'image/webp' }),
    )
    remote.binaryFiles.set(
      'ws-1/images/img-old-unprotected.webp',
      new Blob(['abcdef'], { type: 'image/webp' }),
    )

    // 保護対象（古い）と非保護（古い）をあらかじめキャッシュへ保存（各6バイト）
    await imageStore.save(
      'img-protected',
      new Blob(['pppppp'], { type: 'image/webp' }),
    )
    await imageStore.save(
      'img-old-unprotected',
      new Blob(['abcdef'], { type: 'image/webp' }),
    )

    const repo = new ByosNoteRepository({
      snapshotKey: 'lru-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
      workspaceId: 'ws-1',
      imageStore,
      maxCacheBytes: 12,
      getProtectedImageIds: async () => new Set(['img-protected']),
    })

    // img-new (6 bytes) を取得すると合計 18 bytes > 12 bytes になるため img-old-unprotected のみ退避される
    const fetched = await repo.getImageBlob('img-new')
    expect(fetched).not.toBeNull()
    expect(await imageStore.get('img-protected')).not.toBeNull()
    expect(await imageStore.get('img-new')).not.toBeNull()
    expect(await imageStore.get('img-old-unprotected')).toBeNull()

    // 退避された画像もリモートから再取得できる
    const refetched = await repo.getImageBlob('img-old-unprotected')
    expect(refetched).not.toBeNull()
    expect(await imageStore.get('img-old-unprotected')).not.toBeNull()
  })

  it('saveDecks / getDecks がローカル蓄積され push で data JSON に同期、discardPendingChanges で破棄される', async () => {
    const store = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      snapshotKey: 'decks-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
      workspaceId: 'ws-1',
      imageStore,
    })

    await repo.syncFromRemote(true)
    expect(await repo.getDecks()).toEqual([])

    const saved = await repo.saveDecks([
      {
        id: 'd1',
        name: '作業デッキ',
        sort_order: 0,
        conditions: {
          includedTagNames: ['設計', 'UI'],
          excludedTagNames: [],
          untaggedOnly: false,
          searchQuery: '',
        },
      },
    ])
    expect(saved).toHaveLength(1)
    expect(repo.hasPendingChanges()).toBe(true)

    const pushed = await repo.pushPendingChanges()
    expect(pushed.status).toBe('committed')
    expect(repo.hasPendingChanges()).toBe(false)

    const committedJson = JSON.parse(
      remote.lastCommitActions[0].content ?? '{}',
    ) as {
      decks?: Array<{ id: string; name: string }>
    }
    expect(committedJson.decks).toHaveLength(1)
    expect(committedJson.decks?.[0].id).toBe('d1')

    // 未同期の追加変更を discardPendingChanges で破棄すると空（リモート最新）に戻る
    await repo.saveDecks([
      ...saved,
      {
        id: 'd2',
        name: '未同期デッキ',
        conditions: {
          includedTagNames: [],
          excludedTagNames: [],
          untaggedOnly: true,
          searchQuery: '',
        },
      },
    ])
    expect(await repo.getDecks()).toHaveLength(2)

    const discarded = await repo.discardPendingChanges()
    expect(discarded.hasPendingChanges).toBe(false)
    expect(await repo.getDecks()).toEqual([])
  })

  it('checkRemoteUpdate はローカル状態を変更せずリモート更新のみ検知し、保存・破棄まで再ダウンロードを抑止する', async () => {
    const store = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      snapshotKey: 'check-remote-update-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
      workspaceId: 'ws-1',
      imageStore,
    })

    await repo.syncFromRemote(true)
    await repo.createNote({ content: 'ローカル未同期メモ' })
    expect(repo.hasPendingChanges()).toBe(true)
    expect(repo.getRevision()).toBe('rev-1')

    const pullCountBeforeCheck = remote.pullCount
    // リモート未更新なら false
    expect(await repo.checkRemoteUpdate()).toBe(false)
    expect(remote.lastIfNoneMatch).toBe('rev-1')
    expect(remote.pullCount).toBe(pullCountBeforeCheck + 1)

    // リモートが更新されると true を返すが、ローカルの未同期状態・revision・ノート内容は維持される
    remote.revision = 'rev-2'
    remote.etag = 'rev-2'
    expect(await repo.checkRemoteUpdate()).toBe(true)
    expect(remote.pullCount).toBe(pullCountBeforeCheck + 2)
    expect(repo.getRevision()).toBe('rev-1')
    expect(repo.hasPendingChanges()).toBe(true)
    const snapshot = await store.load('check-remote-update-test')
    expect(snapshot?.revision).toBe('rev-1')
    expect(snapshot?.hasPendingChanges).toBe(true)
    expect(
      snapshot?.notes.some((n) => n.content === 'ローカル未同期メモ'),
    ).toBe(true)

    // 2回目以降のチェックでは再ダウンロードを行わず true を返す
    expect(await repo.checkRemoteUpdate()).toBe(true)
    expect(remote.pullCount).toBe(pullCountBeforeCheck + 2)

    // 変更破棄後は検知状態がリセットされ、最新リビジョンに対して false に戻る
    await repo.discardPendingChanges()
    expect(repo.hasPendingChanges()).toBe(false)
    expect(repo.getRevision()).toBe('rev-2')
    expect(await repo.checkRemoteUpdate()).toBe(false)
    expect(remote.lastIfNoneMatch).toBe('rev-2')
  })

  it('スナップショット読込時に不正データ（色・存在しないリンク・循環参照・不正日付）を救済し警告を返す', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider()
    await store.save('rescue-snapshot-test', {
      notes: [
        {
          id: 'n1',
          user_id: 'byos-user',
          content: '循環と不正日付',
          color: 'unknown-color' as never,
          is_pinned: false,
          next_note_ids: ['n1', 'n2', 'missing-id'],
          tags: ['有効', '', '有効'],
          created_at: '2026-12-01T00:00:00Z',
          updated_at: 'broken-date',
        },
        {
          id: 'n2',
          user_id: 'byos-user',
          content: '子',
          color: 'blue',
          is_pinned: false,
          next_note_ids: ['n1'],
          tags: [],
          created_at: 'broken-1',
          updated_at: 'broken-2',
        },
      ],
      revision: 'rev-1',
      updatedAt: '2026-12-01T00:00:00Z',
    })

    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'rescue-snapshot-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    const notes = await repo.getAllNotes()
    expect(notes).toHaveLength(2)
    expect(notes[0].color).toBe('default')
    expect(notes[0].next_note_ids).toEqual(['n2'])
    expect(notes[0].updated_at).toBe('2026-12-01T00:00:00Z')
    expect(notes[1].next_note_ids).toEqual([])
    expect(Number.isNaN(Date.parse(notes[1].created_at))).toBe(false)

    const warnings = repo.consumeRepairWarnings()
    expect(warnings).toHaveLength(2)
    expect(repo.consumeRepairWarnings()).toEqual([])
  })

  it('JSON 保存後の画像同期部分失敗（RemotePartialSyncError）時は hasPendingChanges を維持して更新リビジョンを保持し再試行で収束する', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider([], 'rev-1')
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'partial-sync-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    await repo.createNote({ content: '部分失敗テスト' })

    const origCommitBatch = remote.commitBatch.bind(remote)
    let shouldFailPartial = true
    remote.commitBatch = async (opts) => {
      if (shouldFailPartial) {
        shouldFailPartial = false
        // JSON 自体は保存されて rev-2 になった想定
        remote.revision = 'rev-2'
        remote.etag = 'rev-2'
        throw new RemotePartialSyncError(
          'JSON 保存後の画像削除に失敗しました',
          'rev-2',
          'rev-2',
        )
      }
      return origCommitBatch(opts)
    }

    await expect(repo.pushPendingChanges()).rejects.toThrow(
      RemotePartialSyncError,
    )
    expect(repo.hasPendingChanges()).toBe(true)
    expect(repo.getRevision()).toBe('rev-2')
    const midSnap = await store.load('partial-sync-test')
    expect(midSnap?.hasPendingChanges).toBe(true)
    expect(midSnap?.baseRevision).toBe('rev-2')

    // 再試行で競合せずに収束する
    const retryResult = await repo.pushPendingChanges()
    expect(retryResult.status).toBe('committed')
    expect(repo.hasPendingChanges()).toBe(false)
  })

  it('画像アップロード後に競合が発生した場合、リモート優先時にローカル未同期画像を削除しリモート先行アップロード画像をロールバックする', async () => {
    const store = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const remote = new MockRemoteStorageProvider([], 'rev-1')
    const repo = new ByosNoteRepository({
      snapshotKey: 'conflict-image-rollback-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
      workspaceId: 'ws-img',
      imageStore,
    })

    await repo.syncFromRemote(true)
    await imageStore.save('img-unsynced', new Blob(['local-img']))
    await repo.createNote({
      content: 'ローカル画像付きメモ',
      image_id: 'img-unsynced',
    })

    // 1回目の push: 画像アップロード後に JSON が 409/412 競合した想定
    const origCommitBatch = remote.commitBatch.bind(remote)
    remote.commitBatch = async (opts) => {
      for (const action of opts.actions) {
        if (action.encoding === 'base64') {
          remote.binaryFiles.set(action.filePath, new Blob(['uploaded-img']))
        }
      }
      remote.revision = 'rev-2'
      remote.etag = 'rev-2'
      throw new RemoteConflictError()
    }

    const conflictResult = await repo.pushPendingChanges()
    expect(conflictResult.status).toBe('conflict')
    // 競合解消前はローカル画像もリモート先行画像も残っている
    expect(await imageStore.get('img-unsynced')).not.toBeNull()
    expect(remote.binaryFiles.has('ws-img/images/img-unsynced.webp')).toBe(true)

    // ロールバック用に通常の commitBatch へ戻す
    remote.commitBatch = origCommitBatch

    // リモート優先で解消するとローカル未同期画像は破棄され、リモート先行画像もロールバック削除される
    if (conflictResult.status === 'conflict') {
      await repo.acceptRemoteSnapshot(
        conflictResult.remoteNotes,
        conflictResult.remoteRevision,
      )
    }
    expect(await imageStore.get('img-unsynced')).toBeNull()
    expect(remote.binaryFiles.has('ws-img/images/img-unsynced.webp')).toBe(
      false,
    )
  })

  it('同期時に 401 認証エラー（RemoteAuthError）が発生しても未同期スナップショットと hasPendingChanges を保持する', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider([], 'rev-1')
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'auth-error-preserve-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'expired-token',
    })

    await repo.syncFromRemote(true)
    await repo.createNote({ content: '消えてはいけない未同期メモ' })
    expect(repo.hasPendingChanges()).toBe(true)

    remote.pull = async () => {
      throw new RemoteAuthError('認証エラー (401)')
    }

    await expect(repo.pushPendingChanges()).rejects.toThrow(RemoteAuthError)
    expect(repo.hasPendingChanges()).toBe(true)
    const snap = await store.load('auth-error-preserve-test')
    expect(snap?.hasPendingChanges).toBe(true)
    expect(
      snap?.notes.some((n) => n.content === '消えてはいけない未同期メモ'),
    ).toBe(true)
  })

  it('Push 通信中に新しいローカル変更が発生してもスナップショットと hasPendingChanges が保持され、次回 Push が競合しない', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider([], 'rev-1')
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'concurrent-local-mutation-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    await repo.createNote({ content: '1つ目の変更' })

    let releaseCommit!: () => void
    const commitGate = new Promise<void>((resolve) => {
      releaseCommit = resolve
    })
    let commitStarted!: () => void
    const commitStartedPromise = new Promise<void>((resolve) => {
      commitStarted = resolve
    })

    const origCommitBatch = remote.commitBatch.bind(remote)
    remote.commitBatch = async (opts) => {
      commitStarted()
      await commitGate
      return origCommitBatch(opts)
    }

    const pushPromise = repo.pushPendingChanges()
    await commitStartedPromise

    // 通信中に2つ目のローカル変更を追加
    await repo.createNote({ content: '通信中の2つ目の変更' })

    releaseCommit()
    const firstResult = await pushPromise
    expect(firstResult.status).toBe('committed')
    expect(repo.hasPendingChanges()).toBe(true)

    const midSnap = await store.load('concurrent-local-mutation-test')
    expect(midSnap?.hasPendingChanges).toBe(true)
    expect(midSnap?.baseRevision).toBe('rev-2')
    expect(midSnap?.notes.map((n) => n.content)).toEqual([
      '通信中の2つ目の変更',
      '1つ目の変更',
    ])

    // 2回目の Push が競合せずに完了する
    remote.commitBatch = origCommitBatch
    const secondResult = await repo.pushPendingChanges()
    expect(secondResult.status).toBe('committed')
    expect(repo.hasPendingChanges()).toBe(false)
    expect(remote.notes.map((n) => n.content)).toEqual([
      '通信中の2つ目の変更',
      '1つ目の変更',
    ])
  })

  it('pushPendingChanges の連続呼び出しは直列化され、並列実行による誤競合を起こさない', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider([], 'rev-1')
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'push-serialize-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    await repo.createNote({ content: '直列化テスト' })

    const [res1, res2] = await Promise.all([
      repo.pushPendingChanges(),
      repo.pushPendingChanges(),
    ])

    expect(res1.status).toBe('committed')
    expect(res2.status).toBe('committed')
    expect(remote.commitBatchCount).toBe(1)
    expect(repo.hasPendingChanges()).toBe(false)
  })

  it('S3 プロバイダ時は Weak ETag 正規化済み revision で比較しつつ、commitBatch の lastCommitId には生の etag を渡す', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider([], '"etag-1"')
    Object.defineProperty(remote, 'providerType', { value: 's3' })
    remote.revision = '"etag-1"'
    remote.etag = 'W/"etag-1"'

    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 's3-etag-conflict-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'sigv4',
    })

    await repo.syncFromRemote(true)
    await repo.createNote({ content: 'S3 メモ' })

    const res1 = await repo.pushPendingChanges()
    expect(res1.status).toBe('committed')
    const sentAction = remote.lastCommitActions.find(
      (a) => a.action === 'update',
    )
    expect(sentAction?.lastCommitId).toBe('W/"etag-1"')

    // 他端末が ETag を進めた場合は conflict になる
    await repo.createNote({ content: 'ローカル更新' })
    remote.revision = '"etag-remote-other"'
    remote.etag = 'W/"etag-remote-other"'
    const res2 = await repo.pushPendingChanges()
    expect(res2.status).toBe('conflict')
  })

  it('push 時に getWorkspaceMeta を version 3 で同梱し、pull 時に onRemoteWorkspaceMeta を呼び出す', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider([], 'rev-1')
    const remoteMeta = {
      id: 'ws-meta-test',
      name: 'Meta Workspace',
      icon: 'code',
      showNoteDate: true,
    }
    const onRemoteWorkspaceMeta = vi.fn()

    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'workspace-meta-sync-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
      filePath: 'ws-meta-test/notes.json',
      workspaceId: 'ws-meta-test',
      getWorkspaceMeta: () => remoteMeta,
      onRemoteWorkspaceMeta,
    })

    await repo.syncFromRemote(true)
    await repo.createNote({ content: 'メタ情報テスト' })
    const pushRes = await repo.pushPendingChanges()
    expect(pushRes.status).toBe('committed')

    const committedJsonAction = remote.lastCommitActions.find(
      (a) => a.filePath === 'ws-meta-test/notes.json',
    )
    expect(committedJsonAction?.content).toBeDefined()
    const committedData = parseWorkspaceDataJson(committedJsonAction!.content!)
    expect(committedData.version).toBe(3)
    expect(committedData.workspace).toEqual(remoteMeta)

    // pull 時に RemotePullResult.workspace が返れば onRemoteWorkspaceMeta が呼ばれる
    const origPull = remote.pull.bind(remote)
    remote.pull = async (opts) => {
      const base = await origPull(opts)
      return {
        ...base,
        notModified: false,
        revision: 'rev-remote-meta',
        workspace: {
          id: 'ws-meta-test',
          name: 'Updated From Remote',
          icon: 'sparkles',
        },
      }
    }
    await repo.syncFromRemote(true)
    expect(onRemoteWorkspaceMeta).toHaveBeenCalledWith({
      id: 'ws-meta-test',
      name: 'Updated From Remote',
      icon: 'sparkles',
    })
  })

  it('SnapshotRecord.workspace をキャッシュ復元・304・ローカル変更・push・acceptRemoteSnapshot を跨いで保持し通知する', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider([], 'rev-1')
    const remoteMeta = {
      id: 'ws-persist',
      name: 'Remote Persisted Name',
      icon: 'globe',
      showNoteDate: true,
    }

    const origPull = remote.pull.bind(remote)
    let returnNotModified = false
    remote.pull = async (opts) => {
      if (returnNotModified) {
        return {
          notModified: true,
          notes: [],
          decks: [],
          revision: 'rev-1',
          etag: 'etag-1',
        }
      }
      const base = await origPull(opts)
      return {
        ...base,
        notModified: false,
        etag: 'etag-1',
        workspace: remoteMeta,
      }
    }

    const onMeta1 = vi.fn()
    const repo1 = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'ws-persist-key',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => null,
      filePath: 'public/notes.json',
      workspaceId: 'ws-persist',
      onRemoteWorkspaceMeta: onMeta1,
    })

    // 初回 pull で SnapshotRecord.workspace が保存される
    await repo1.syncFromRemote(true)
    expect(onMeta1).toHaveBeenCalledWith(remoteMeta)
    const saved1 = await store.load('ws-persist-key')
    expect(saved1?.workspace).toEqual(remoteMeta)

    // 新しいインスタンスで loadFromLocalCache すると保存された workspace が通知される
    const onMeta2 = vi.fn()
    const repo2 = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'ws-persist-key',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
      filePath: 'public/notes.json',
      workspaceId: 'ws-persist',
      getWorkspaceMeta: () => remoteMeta,
      onRemoteWorkspaceMeta: onMeta2,
    })
    await repo2.loadFromLocalCache()
    expect(onMeta2).toHaveBeenCalledWith(remoteMeta)

    // 304 Not Modified でもキャッシュから workspace が通知される
    onMeta2.mockClear()
    returnNotModified = true
    await repo2.syncFromRemote(false)
    expect(onMeta2).toHaveBeenCalledWith(remoteMeta)

    // ローカル変更（savePendingSnapshot）でも workspace が保持される
    await repo2.createNote({ content: 'ローカル下書き' })
    const savedPending = await store.load('ws-persist-key')
    expect(savedPending?.hasPendingChanges).toBe(true)
    expect(savedPending?.workspace).toEqual(remoteMeta)

    // push 成功時にも workspace が保持される
    returnNotModified = false
    const pushRes = await repo2.pushPendingChanges()
    expect(pushRes.status).toBe('committed')
    const savedCommitted = await store.load('ws-persist-key')
    expect(savedCommitted?.workspace).toEqual(remoteMeta)

    // acceptRemoteSnapshot 時にも workspace が保持される
    await repo2.acceptRemoteSnapshot([], 'rev-accepted')
    const savedAccepted = await store.load('ws-persist-key')
    expect(savedAccepted?.workspace).toEqual(remoteMeta)
  })

  it('スナップショットに未同期のメタ変更がある場合は pull 時に古いリモート workspace で上書きせず、discardPendingChanges では上書きする', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider([], 'rev-1')
    const staleRemoteMeta = {
      id: 'ws-meta-pending',
      name: 'Pending Test',
      showNoteDate: true,
    }
    const localPendingMeta = {
      id: 'ws-meta-pending',
      name: 'Pending Test',
      showNoteDate: false,
    }

    await store.save('ws-meta-pending-key', {
      notes: [],
      decks: [],
      revision: 'rev-1',
      baseRevision: 'rev-1',
      hasPendingChanges: true,
      workspace: localPendingMeta,
      updatedAt: '2026-01-01T00:00:00.000Z',
    })

    const origPull = remote.pull.bind(remote)
    let returnNotModified = false
    remote.pull = async (opts) => {
      if (returnNotModified) {
        return {
          notModified: true,
          notes: [],
          decks: [],
          revision: 'rev-1',
          etag: 'etag-1',
          workspace: staleRemoteMeta,
        }
      }
      const base = await origPull(opts)
      return {
        ...base,
        notModified: false,
        revision: 'rev-2',
        etag: 'etag-2',
        workspace: staleRemoteMeta,
      }
    }

    const onRemoteWorkspaceMeta = vi.fn()
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'ws-meta-pending-key',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
      filePath: 'ws-meta-pending/notes.json',
      workspaceId: 'ws-meta-pending',
      onRemoteWorkspaceMeta,
    })

    // notModified 分岐で未同期ローカルメタを維持する
    returnNotModified = true
    const notModRes = await repo.syncFromRemote(false)
    expect(notModRes.hasPendingChanges).toBe(true)
    expect(onRemoteWorkspaceMeta).not.toHaveBeenCalledWith(staleRemoteMeta)

    // force pull（更新分岐）でも未同期メタを古いリモート値で上書きしない
    returnNotModified = false
    onRemoteWorkspaceMeta.mockClear()
    await repo.syncFromRemote(true)
    expect(onRemoteWorkspaceMeta).not.toHaveBeenCalledWith(staleRemoteMeta)
    const afterForcePull = await store.load('ws-meta-pending-key')
    expect(afterForcePull?.workspace).toEqual(localPendingMeta)

    // markPendingChanges() でメモリ上フラグも true になり syncFromRemote() が上書きを抑止する
    repo.markPendingChanges()
    expect(repo.hasPendingChanges()).toBe(true)

    // discardPendingChanges() ではリモート値で上書きする
    onRemoteWorkspaceMeta.mockClear()
    await repo.discardPendingChanges()
    expect(onRemoteWorkspaceMeta).toHaveBeenCalledWith(staleRemoteMeta)
    const afterDiscard = await store.load('ws-meta-pending-key')
    expect(afterDiscard?.workspace).toEqual(staleRemoteMeta)
    expect(afterDiscard?.hasPendingChanges).toBe(false)
  })

  it.each([
    {
      label: 'hasPending=false, pulled あり, record あり (diff)',
      hasPending: false,
      allowOverwrite: false,
      trigger: 'revisionMatch' as const,
      recordMeta: { id: 'ws-m', name: 'Local', accent: 'red' as const },
      pulledMeta: { id: 'ws-m', name: 'Remote', accent: 'blue' as const },
      expectedCalls: [{ id: 'ws-m', name: 'Remote', accent: 'blue' as const }],
      expectedSavedMeta: {
        id: 'ws-m',
        name: 'Remote',
        accent: 'blue' as const,
      },
      expectSaveCalled: true,
    },
    {
      label: 'hasPending=false, pulled あり, record あり (same)',
      hasPending: false,
      allowOverwrite: false,
      trigger: 'notModified' as const,
      recordMeta: { id: 'ws-m', name: 'Same', accent: 'blue' as const },
      pulledMeta: { id: 'ws-m', name: 'Same', accent: 'blue' as const },
      expectedCalls: [{ id: 'ws-m', name: 'Same', accent: 'blue' as const }],
      expectedSavedMeta: { id: 'ws-m', name: 'Same', accent: 'blue' as const },
      expectSaveCalled: false,
    },
    {
      label: 'hasPending=false, pulled あり, record なし',
      hasPending: false,
      allowOverwrite: false,
      trigger: 'notModified' as const,
      recordMeta: undefined,
      pulledMeta: { id: 'ws-m', name: 'Remote', accent: 'blue' as const },
      expectedCalls: [{ id: 'ws-m', name: 'Remote', accent: 'blue' as const }],
      expectedSavedMeta: {
        id: 'ws-m',
        name: 'Remote',
        accent: 'blue' as const,
      },
      expectSaveCalled: true,
    },
    {
      label: 'hasPending=false, pulled なし, record あり',
      hasPending: false,
      allowOverwrite: false,
      trigger: 'notModified' as const,
      recordMeta: { id: 'ws-m', name: 'Local', accent: 'red' as const },
      pulledMeta: undefined,
      expectedCalls: [{ id: 'ws-m', name: 'Local', accent: 'red' as const }],
      expectedSavedMeta: { id: 'ws-m', name: 'Local', accent: 'red' as const },
      expectSaveCalled: false,
    },
    {
      label: 'hasPending=false, pulled なし, record なし',
      hasPending: false,
      allowOverwrite: false,
      trigger: 'notModified' as const,
      recordMeta: undefined,
      pulledMeta: undefined,
      expectedCalls: [],
      expectedSavedMeta: undefined,
      expectSaveCalled: false,
    },
    {
      label: 'hasPending=true, allowOverwrite=true, pulled あり, record あり',
      hasPending: true,
      allowOverwrite: true,
      trigger: 'notModified' as const,
      recordMeta: { id: 'ws-m', name: 'Local', accent: 'red' as const },
      pulledMeta: { id: 'ws-m', name: 'Remote', accent: 'blue' as const },
      expectedCalls: [{ id: 'ws-m', name: 'Remote', accent: 'blue' as const }],
      expectedSavedMeta: {
        id: 'ws-m',
        name: 'Remote',
        accent: 'blue' as const,
      },
      expectSaveCalled: true,
    },
    {
      label: 'hasPending=true, allowOverwrite=true, pulled なし, record あり',
      hasPending: true,
      allowOverwrite: true,
      trigger: 'notModified' as const,
      recordMeta: { id: 'ws-m', name: 'Local', accent: 'red' as const },
      pulledMeta: undefined,
      expectedCalls: [{ id: 'ws-m', name: 'Local', accent: 'red' as const }],
      expectedSavedMeta: { id: 'ws-m', name: 'Local', accent: 'red' as const },
      expectSaveCalled: false,
    },
    {
      label: 'hasPending=true, allowOverwrite=true, pulled なし, record なし',
      hasPending: true,
      allowOverwrite: true,
      trigger: 'notModified' as const,
      recordMeta: undefined,
      pulledMeta: undefined,
      expectedCalls: [],
      expectedSavedMeta: undefined,
      expectSaveCalled: false,
    },
    {
      label: 'hasPending=true, allowOverwrite=false, pulled あり, record あり',
      hasPending: true,
      allowOverwrite: false,
      trigger: 'revisionMatch' as const,
      recordMeta: { id: 'ws-m', name: 'Local', accent: 'red' as const },
      pulledMeta: { id: 'ws-m', name: 'Remote', accent: 'blue' as const },
      expectedCalls: [{ id: 'ws-m', name: 'Local', accent: 'red' as const }],
      expectedSavedMeta: { id: 'ws-m', name: 'Local', accent: 'red' as const },
      expectSaveCalled: false,
    },
    {
      label: 'hasPending=true, allowOverwrite=false, pulled あり, record なし',
      hasPending: true,
      allowOverwrite: false,
      trigger: 'notModified' as const,
      recordMeta: undefined,
      pulledMeta: { id: 'ws-m', name: 'Remote', accent: 'blue' as const },
      expectedCalls: [],
      expectedSavedMeta: undefined,
      expectSaveCalled: false,
    },
  ])(
    'pullAndOverwriteSnapshot のリビジョン一致 / notModified 分岐マトリクス: $label',
    async ({
      hasPending,
      allowOverwrite,
      trigger,
      recordMeta,
      pulledMeta,
      expectedCalls,
      expectedSavedMeta,
      expectSaveCalled,
    }) => {
      const store = new InMemorySnapshotStore()
      const remote = new MockRemoteStorageProvider([], 'rev-1')
      await store.save('ws-matrix-key', {
        notes: [],
        decks: [],
        revision: 'rev-1',
        baseRevision: 'rev-1',
        hasPendingChanges: hasPending,
        workspace: recordMeta,
        updatedAt: '2026-01-01T00:00:00.000Z',
      })

      remote.pull = async () => ({
        notModified: trigger === 'notModified',
        notes: [],
        decks: [],
        revision: 'rev-1',
        etag: 'etag-1',
        workspace: pulledMeta,
      })

      const saveSpy = vi.spyOn(store, 'save')
      const onRemoteWorkspaceMeta = vi.fn()
      const repo = new ByosNoteRepository({
        imageStore: new InMemoryImageStore(),
        snapshotKey: 'ws-matrix-key',
        snapshotStore: store,
        remoteProvider: remote,
        getToken: async () => 'token-1',
        filePath: 'ws-m/notes.json',
        workspaceId: 'ws-m',
        onRemoteWorkspaceMeta,
      })

      // revisionMatch ケースでは事前に currentRevision を rev-1 に合わせる
      if (trigger === 'revisionMatch') {
        await repo.loadFromLocalCache()
        onRemoteWorkspaceMeta.mockClear()
        // メモリ上の pendingChanges を false に戻し、pullAndOverwriteSnapshot 内の分岐を直接検証する
        ;(repo as unknown as { pendingChanges: boolean }).pendingChanges = false
      }

      if (allowOverwrite) {
        await repo.discardPendingChanges()
      } else {
        await repo.syncFromRemote(false)
      }

      expect(onRemoteWorkspaceMeta.mock.calls.map(([arg]) => arg)).toEqual(
        expectedCalls,
      )
      expect(saveSpy).toHaveBeenCalledTimes(expectSaveCalled ? 1 : 0)
      const saved = await store.load('ws-matrix-key')
      expect(saved?.workspace).toEqual(expectedSavedMeta)
    },
  )

  it('競合検知時および RemoteConflictError 捕捉時に remoteDecks を返し、acceptRemoteSnapshot でリモート decks を保存する', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider([], 'rev-1')
    const emptyConditions = {
      excludedTagNames: [],
      includedTagNames: [],
      searchQuery: '',
      untaggedOnly: false,
    }
    const localDecks: Deck[] = [
      { id: 'deck-local', name: 'Local deck', conditions: emptyConditions },
    ]
    const remoteDecks: Deck[] = [
      { id: 'deck-remote', name: 'Remote deck', conditions: emptyConditions },
    ]
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'conflict-decks-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    await repo.syncFromRemote(true)
    await repo.saveDecks(localDecks)
    await repo.createNote({ content: 'ローカル変更' })

    // 1. baseRevision 不一致による conflict
    remote.revision = 'rev-2'
    remote.etag = 'rev-2'
    remote.decks = structuredClone(remoteDecks)

    const conflictResult = await repo.pushPendingChanges()
    expect(conflictResult.status).toBe('conflict')
    if (conflictResult.status !== 'conflict') return
    expect(conflictResult.remoteDecks).toEqual(remoteDecks)

    await repo.acceptRemoteSnapshot(
      conflictResult.remoteNotes,
      conflictResult.remoteRevision,
      conflictResult.remoteDecks,
    )
    const snapAfterAccept = await store.load('conflict-decks-test')
    expect(snapAfterAccept?.decks).toEqual(remoteDecks)
    expect(snapAfterAccept?.hasPendingChanges).toBe(false)

    // 2. RemoteConflictError 捕捉による conflict
    const remoteDecksV3: Deck[] = [
      {
        id: 'deck-remote-v3',
        name: 'Remote deck v3',
        conditions: emptyConditions,
      },
    ]
    await repo.saveDecks(localDecks)
    await repo.createNote({ content: '2回目のローカル変更' })
    const origCommitBatch = remote.commitBatch.bind(remote)
    remote.commitBatch = async () => {
      remote.revision = 'rev-3'
      remote.etag = 'rev-3'
      remote.decks = structuredClone(remoteDecksV3)
      throw new RemoteConflictError()
    }

    const raceConflict = await repo.pushPendingChanges()
    remote.commitBatch = origCommitBatch
    expect(raceConflict.status).toBe('conflict')
    if (raceConflict.status !== 'conflict') return
    expect(raceConflict.remoteDecks).toEqual(remoteDecksV3)

    await repo.acceptRemoteSnapshot(
      raceConflict.remoteNotes,
      raceConflict.remoteRevision,
      raceConflict.remoteDecks,
    )
    const snapAfterRaceAccept = await store.load('conflict-decks-test')
    expect(snapAfterRaceAccept?.decks).toEqual(remoteDecksV3)
  })

  it('画像削除を伴う RemotePartialSyncError 発生後の再試行で、削除に失敗した不要リモート画像の DELETE が再実行されて収束する', async () => {
    const store = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const remote = new MockRemoteStorageProvider([], 'rev-1')
    const repo = new ByosNoteRepository({
      snapshotKey: 'partial-sync-delete-retry-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
      workspaceId: 'ws-partial-del',
      imageStore,
    })

    // 初期状態: img-old を持つノートをリモートへ同期済み
    await repo.syncFromRemote(true)
    await imageStore.save('img-old', new Blob(['old-img']))
    remote.binaryFiles.set(
      'ws-partial-del/images/img-old.webp',
      new Blob(['old-img']),
    )
    const created = await repo.createNote({
      content: '古い画像付きメモ',
      image_id: 'img-old',
    })
    const initialPush = await repo.pushPendingChanges()
    expect(initialPush.status).toBe('committed')
    expect(remote.binaryFiles.has('ws-partial-del/images/img-old.webp')).toBe(
      true,
    )

    // 画像参照を外した状態で push するが、JSON 保存後に DELETE のみ失敗した想定
    await repo.updateNote(created.id, { image_id: null })

    const origCommitBatch = remote.commitBatch.bind(remote)
    let failDeleteOnce = true
    remote.commitBatch = async (opts) => {
      if (failDeleteOnce) {
        failDeleteOnce = false
        // JSON 保存だけ成功してリモートから img-old 参照が消え、DELETE は失敗した状態
        const jsonAction = opts.actions.find((a) => a.filePath === 'notes.json')
        if (jsonAction?.content) {
          remote.notes = parseWorkspaceDataJson(jsonAction.content).notes
        }
        remote.revision = 'rev-3'
        remote.etag = 'rev-3'
        throw new RemotePartialSyncError(
          'JSON 保存後の画像削除に失敗しました',
          'rev-3',
          'rev-3',
        )
      }
      return origCommitBatch(opts)
    }

    await expect(repo.pushPendingChanges()).rejects.toThrow(
      RemotePartialSyncError,
    )
    const midSnap = await store.load('partial-sync-delete-retry-test')
    expect(midSnap?.hasPendingChanges).toBe(true)
    expect(midSnap?.pendingRemoteDeleteImageIds).toEqual(['img-old'])
    // リモートにはまだ img-old が残っている
    expect(remote.binaryFiles.has('ws-partial-del/images/img-old.webp')).toBe(
      true,
    )

    // 再試行すると notes.json 上は既に img-old が無いにもかかわらず DELETE が再実行される
    const retryResult = await repo.pushPendingChanges()
    expect(retryResult.status).toBe('committed')
    expect(
      remote.lastCommitActions.some(
        (a) =>
          a.action === 'delete' &&
          a.filePath === 'ws-partial-del/images/img-old.webp',
      ),
    ).toBe(true)
    expect(remote.binaryFiles.has('ws-partial-del/images/img-old.webp')).toBe(
      false,
    )

    const finalSnap = await store.load('partial-sync-delete-retry-test')
    expect(finalSnap?.hasPendingChanges).toBe(false)
    expect(finalSnap?.pendingRemoteDeleteImageIds).toEqual([])
  })

  it('未キャッシュ時の getAllTags / getDecks フォールバック、markPendingChanges、早期 return 群が正しく動作する', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'fallback-early-return-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    // 未キャッシュで getAllTags / getDecks を呼ぶと syncFromRemote(true) が走る
    const tags = await repo.getAllTags()
    expect(tags.map((t) => t.name)).toContain('世界観')

    const store2 = new InMemorySnapshotStore()
    const repo2 = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'decks-fallback-test',
      snapshotStore: store2,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })
    const decks = await repo2.getDecks()
    expect(decks).toEqual([])

    // markPendingChanges で pending フラグが立つ
    repo2.markPendingChanges()
    expect(repo2.hasPendingChanges()).toBe(true)

    // 対象なし deleteTags / renameTag、空配列・空白タグの bulk 系 / updateNoteOrders は早期 return する
    await repo.deleteTags(['   '])
    await repo.renameTag('存在しないタグ', '新名')
    await repo.bulkAddTag([], 'tag')
    await repo.bulkAddTag(['n1'], '   ')
    await repo.bulkRemoveTag([], 'tag')
    await repo.bulkRemoveTag(['n1'], '   ')
    await repo.bulkUpdateColor([], 'red')
    await repo.bulkUpdatePinned([], true)
    await repo.bulkDeleteNotes([])
    await repo.updateNoteOrders([])
    expect(repo.hasPendingChanges()).toBe(false)
  })

  it('pushPendingChanges の未認証・未変更・初回 create・欠損画像スキップ・commitMessage 指定を処理する', async () => {
    const store = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const remote = new MockRemoteStorageProvider([], null)

    // 未認証エラー
    const unauthedRepo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'unauth-push-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => null,
    })
    await expect(unauthedRepo.pushPendingChanges()).rejects.toThrow(
      /Sign in is required/,
    )

    const repo = new ByosNoteRepository({
      snapshotKey: 'create-push-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
      workspaceId: 'ws-create',
      imageStore,
    })

    // 未変更時（キャッシュなし）の push は syncFromRemote(true) にフォールバックする
    const idleRes = await repo.pushPendingChanges()
    expect(idleRes.status).toBe('committed')

    // 初回 create（pulled.revision === null）+ 実体がない image_id はアップロードをスキップ
    await repo.createNote({
      content: '初回ノート',
      image_id: 'missing-blob-id',
    })
    const commitMessages: string[] = []
    const origCommitBatch = remote.commitBatch.bind(remote)
    remote.commitBatch = async (opts) => {
      if (opts.commitMessage) commitMessages.push(opts.commitMessage)
      return origCommitBatch(opts)
    }

    const createRes = await repo.pushPendingChanges({
      commitMessage: 'custom sync message',
    })
    expect(createRes.status).toBe('committed')
    expect(commitMessages).toEqual(['custom sync message'])
    expect(remote.lastCommitActions[0].action).toBe('create')
    expect(
      remote.lastCommitActions.some((a) =>
        a.filePath.includes('missing-blob-id'),
      ),
    ).toBe(false)
  })

  it('pull 時の破損データ警告・304 応答・notModified 時の etag 更新を処理する', async () => {
    const store = new InMemorySnapshotStore()
    const remote = new MockRemoteStorageProvider(
      [
        {
          id: 'broken-1',
          user_id: 'u1',
          content: '破損データ',
          color: 'unknown-color' as unknown as ExportedNote['color'],
          is_pinned: false,
          next_note_ids: ['missing-link'],
          tags: [],
          created_at: 'not-a-date',
          updated_at: '2026-01-01T00:00:00.000Z',
        },
      ],
      'rev-1',
    )
    const repo = new ByosNoteRepository({
      imageStore: new InMemoryImageStore(),
      snapshotKey: 'pull-repair-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
    })

    const synced = await repo.syncFromRemote(false)
    expect(synced.updated).toBe(true)
    const warnings = repo.consumeRepairWarnings()
    expect(warnings.length).toBeGreaterThan(0)
    expect(repo.consumeRepairWarnings()).toEqual([])

    // 同一 revision / 304 応答で updated: false
    const notMod = await repo.syncFromRemote(false)
    expect(notMod.updated).toBe(false)
  })

  it('RemotePartialSyncError 発生中に並行ローカル変更があっても最新スナップショットを維持する', async () => {
    const store = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    const repo = new ByosNoteRepository({
      snapshotKey: 'partial-concurrent-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => 'token-1',
      imageStore,
    })

    await repo.syncFromRemote(true)
    await repo.createNote({ content: '最初の変更' })

    const origCommitBatch = remote.commitBatch.bind(remote)
    remote.commitBatch = async () => {
      await repo.createNote({ content: '通信中の並行変更' })
      throw new RemotePartialSyncError('partial fail', 'rev-2', 'rev-2')
    }

    await expect(repo.pushPendingChanges()).rejects.toThrow(
      RemotePartialSyncError,
    )
    remote.commitBatch = origCommitBatch

    const saved = await store.load('partial-concurrent-test')
    expect(saved?.hasPendingChanges).toBe(true)
    expect(saved?.notes.some((n) => n.content === '通信中の並行変更')).toBe(
      true,
    )
  })

  it('acceptRemoteSnapshot の token 取得失敗・ロールバック失敗・保護画像維持、および commitCreateLinkedNote / getImageBlob / restoreSnapshot の境界条件を処理する', async () => {
    const store = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const remote = new MockRemoteStorageProvider(sampleExported, 'rev-1')
    let throwToken = false
    const repo = new ByosNoteRepository({
      snapshotKey: 'edge-cases-test',
      snapshotStore: store,
      remoteProvider: remote,
      getToken: async () => {
        if (throwToken) throw new Error('token fetch failed')
        return 'token-1'
      },
      workspaceId: 'ws-edge',
      imageStore,
      getProtectedImageIds: async () => new Set(['img-protected']),
    })

    await repo.syncFromRemote(true)
    await imageStore.save('img-protected', new Blob(['p']))

    // 1. commitCreateLinkedNote
    const linked = await repo.commitCreateLinkedNote('n1', {
      content: '連結子ノート',
      image_id: 'img-protected',
    })
    expect(linked.result.status).toBe('committed')

    // 2. acceptRemoteSnapshot で getToken が reject しても完了し、保護画像は削除されない
    throwToken = true
    await repo.acceptRemoteSnapshot([], 'rev-2', [
      {
        id: 'd-remote',
        name: 'Remote Deck',
        conditions: {
          includedTagNames: [],
          excludedTagNames: [],
          untaggedOnly: false,
          searchQuery: '',
        },
      },
    ])
    throwToken = false
    expect(await imageStore.get('img-protected')).not.toBeNull()
    expect((await repo.getDecks())[0]?.id).toBe('d-remote')

    // 3. stagedRemoteImageIds のロールバック commitBatch が失敗してもローカル破棄は継続される
    const rec = await store.load('edge-cases-test')
    await store.save('edge-cases-test', {
      ...rec!,
      stagedRemoteImageIds: ['img-staged-fail'],
    })
    const origCommitBatch = remote.commitBatch.bind(remote)
    remote.commitBatch = async () => {
      throw new Error('rollback failed')
    }
    await repo.acceptRemoteSnapshot([], 'rev-3')
    remote.commitBatch = origCommitBatch
    expect(repo.getRevision()).toBe('rev-3')

    // 4. getImageBlob: リモートに存在しない場合は null
    expect(await repo.getImageBlob('img-none')).toBeNull()

    // 5. getImageBlob: evictLru が例外を投げても画像取得自体は成功する
    remote.binaryFiles.set('ws-edge/images/img-evict-err.webp', new Blob(['x']))
    imageStore.evictLru = async () => {
      throw new Error('evict failed')
    }
    const blob = await repo.getImageBlob('img-evict-err')
    expect(blob).not.toBeNull()

    // 6. restoreSnapshot で decks を明示指定して復元
    await repo.restoreSnapshot({
      notes: [],
      decks: [
        {
          id: 'd-restored',
          name: 'Restored',
          conditions: {
            includedTagNames: [],
            excludedTagNames: [],
            untaggedOnly: false,
            searchQuery: '',
          },
        },
      ],
    })
    expect((await repo.getDecks())[0]?.id).toBe('d-restored')
  })
})
