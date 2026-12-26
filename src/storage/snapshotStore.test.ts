import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LocalizedError } from '../domain'
import {
  getLocalSnapshotKey,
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

  it('getLocalSnapshotKey は local: プレフィックス付きキーを返す', () => {
    expect(getLocalSnapshotKey('ws-1')).toBe('local:ws-1')
    expect(getLocalSnapshotKey('')).toBe('local:')
  })

  it('空の notes 配列を持つレコードを保存・読み込みできる', async () => {
    const store = new IndexedDbSnapshotStore()
    const emptyRecord = createSampleRecord({
      notes: [],
      revision: null,
      decks: undefined,
      syncedImageIds: [],
    })
    await store.save('empty-ws', emptyRecord)
    expect(await store.load('empty-ws')).toEqual(emptyRecord)
  })

  it('破損レコードが保存されている場合、load は null を返す', async () => {
    const store = new IndexedDbSnapshotStore()
    const corruptValues: unknown[] = [
      'not-an-object',
      123,
      { notes: 'not-an-array' },
      { revision: 'rev-1' },
      null,
    ]

    for (const [index, value] of corruptValues.entries()) {
      const key = `corrupt-${index}`
      await new Promise<void>((resolve, reject) => {
        const openReq = indexedDB.open('fragmenta_snapshots_v1', 1)
        openReq.onupgradeneeded = () => {
          const db = openReq.result
          if (!db.objectStoreNames.contains('snapshots')) {
            db.createObjectStore('snapshots')
          }
        }
        openReq.onsuccess = () => {
          const db = openReq.result
          const tx = db.transaction('snapshots', 'readwrite')
          tx.objectStore('snapshots').put(value, key)
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onerror = () => {
            db.close()
            reject(tx.error)
          }
        }
        openReq.onerror = () => reject(openReq.error)
      })

      expect(await store.load(key)).toBeNull()
    }
  })

  it('openDatabase の onerror で error あり／null それぞれのエラーを reject する', async () => {
    const store = new IndexedDbSnapshotStore()
    const explicitError = new Error('open failed')

    vi.stubGlobal('indexedDB', {
      open: () => {
        const req = {
          error: explicitError,
          result: null,
          onupgradeneeded: null as (() => void) | null,
          onsuccess: null as (() => void) | null,
          onerror: null as (() => void) | null,
        }
        queueMicrotask(() => req.onerror?.())
        return req
      },
    })
    await expect(store.load('ws-1')).rejects.toBe(explicitError)

    vi.stubGlobal('indexedDB', {
      open: () => {
        const req = {
          error: null,
          result: null,
          onupgradeneeded: null as (() => void) | null,
          onsuccess: null as (() => void) | null,
          onerror: null as (() => void) | null,
        }
        queueMicrotask(() => req.onerror?.())
        return req
      },
    })
    await expect(store.load('ws-1')).rejects.toBeInstanceOf(LocalizedError)
  })

  it('load / save / clear の onerror で error あり／null それぞれのエラーを reject して db を閉じる', async () => {
    const store = new IndexedDbSnapshotStore()
    const record = createSampleRecord()

    const mockOperationError = (
      method: 'get' | 'put' | 'delete',
      reqError: Error | null,
    ) => {
      const close = vi.fn()
      const objectStore = {
        [method]: () => {
          const req = {
            error: reqError,
            result: undefined,
            onsuccess: null as (() => void) | null,
            onerror: null as (() => void) | null,
          }
          queueMicrotask(() => req.onerror?.())
          return req
        },
      }
      const db = {
        objectStoreNames: { contains: () => true },
        createObjectStore: vi.fn(),
        transaction: () => ({ objectStore: () => objectStore }),
        close,
      }
      vi.stubGlobal('indexedDB', {
        open: () => {
          const req = {
            error: null,
            result: db,
            onupgradeneeded: null as (() => void) | null,
            onsuccess: null as (() => void) | null,
            onerror: null as (() => void) | null,
          }
          queueMicrotask(() => req.onsuccess?.())
          return req
        },
      })
      return close
    }

    const readErr = new Error('read failed')
    let close = mockOperationError('get', readErr)
    await expect(store.load('ws-1')).rejects.toBe(readErr)
    expect(close).toHaveBeenCalledOnce()

    close = mockOperationError('get', null)
    await expect(store.load('ws-1')).rejects.toBeInstanceOf(LocalizedError)
    expect(close).toHaveBeenCalledOnce()

    const saveErr = new Error('save failed')
    close = mockOperationError('put', saveErr)
    await expect(store.save('ws-1', record)).rejects.toBe(saveErr)
    expect(close).toHaveBeenCalledOnce()

    close = mockOperationError('put', null)
    await expect(store.save('ws-1', record)).rejects.toBeInstanceOf(
      LocalizedError,
    )
    expect(close).toHaveBeenCalledOnce()

    const deleteErr = new Error('delete failed')
    close = mockOperationError('delete', deleteErr)
    await expect(store.clear('ws-1')).rejects.toBe(deleteErr)
    expect(close).toHaveBeenCalledOnce()

    close = mockOperationError('delete', null)
    await expect(store.clear('ws-1')).rejects.toBeInstanceOf(LocalizedError)
    expect(close).toHaveBeenCalledOnce()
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

    const loaded = await store.load('ws-1')
    expect(loaded).not.toBeNull()
    expect(loaded!.revision).toBe('rev-1')
    expect(loaded!.notes[0].content).toBe('本文テスト')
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
