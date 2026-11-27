import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  IndexedDbSnapshotStore,
  InMemorySnapshotStore,
  type SnapshotRecord,
} from './snapshotStore'

function createSampleRecord(
  overrides: Partial<SnapshotRecord> = {},
): SnapshotRecord {
  return {
    notes: [
      {
        id: 'note-1',
        user_id: 'user-1',
        content: '本文テスト',
        color: null,
        is_pinned: false,
        next_note_ids: [],
        tags: ['tag1'],
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
    ],
    revision: 'rev-1',
    updatedAt: '2026-01-01T00:00:00.000Z',
    tagConfigs: [{ name: 'tag1', is_pinned: true }],
    decks: [
      {
        id: 'deck-1',
        name: 'デッキ1',
        conditions: {
          includedTagNames: ['tag1'],
          excludedTagNames: [],
          untaggedOnly: false,
          searchQuery: '',
        },
      },
    ],
    syncedImageIds: ['img-1'],
    baseRevision: 'rev-0',
    hasPendingChanges: false,
    ...overrides,
  }
}

describe('IndexedDbSnapshotStore', () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory())
  })

  it('未保存キーの load は null を返す', async () => {
    const store = new IndexedDbSnapshotStore()
    expect(await store.load('missing-key')).toBeNull()
  })

  it('save / load / clear で保存・上書き保存・削除ができる', async () => {
    const store = new IndexedDbSnapshotStore()
    const key = 'workspace-1'
    const first = createSampleRecord({ revision: 'rev-1' })
    const second = createSampleRecord({
      revision: 'rev-2',
      hasPendingChanges: true,
    })

    await store.save(key, first)
    expect(await store.load(key)).toEqual(first)

    // 上書き保存
    await store.save(key, second)
    expect(await store.load(key)).toEqual(second)

    // 削除後は null を返す
    await store.clear(key)
    expect(await store.load(key)).toBeNull()
  })
})

describe('InMemorySnapshotStore', () => {
  it('save 時に structuredClone で参照を分離し、元オブジェクトの変更が影響しない', async () => {
    const store = new InMemorySnapshotStore()
    const record = createSampleRecord()

    await store.save('ws-1', record)

    // 保存後に元のオブジェクトを破壊的に変更する
    record.revision = 'mutated-rev'
    record.notes[0].content = '変更後本文'
    record.tagConfigs![0].is_pinned = false

    const loaded = await store.load('ws-1')
    expect(loaded).not.toBeNull()
    expect(loaded!.revision).toBe('rev-1')
    expect(loaded!.notes[0].content).toBe('本文テスト')
    expect(loaded!.tagConfigs![0].is_pinned).toBe(true)
  })

  it('load 時に structuredClone で参照を分離し、返却値の変更がストア内に影響しない', async () => {
    const store = new InMemorySnapshotStore()
    await store.save('ws-1', createSampleRecord())

    const firstLoad = await store.load('ws-1')
    expect(firstLoad).not.toBeNull()
    firstLoad!.revision = 'mutated-rev'
    firstLoad!.notes[0].content = '書き換え'

    const secondLoad = await store.load('ws-1')
    expect(secondLoad).not.toBeNull()
    expect(secondLoad!.revision).toBe('rev-1')
    expect(secondLoad!.notes[0].content).toBe('本文テスト')
  })

  it('未保存キーは null を返し、clear で削除できる', async () => {
    const store = new InMemorySnapshotStore()
    expect(await store.load('none')).toBeNull()

    await store.save('ws-1', createSampleRecord())
    expect(await store.load('ws-1')).not.toBeNull()

    await store.clear('ws-1')
    expect(await store.load('ws-1')).toBeNull()
  })
})
