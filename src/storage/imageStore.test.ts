import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  IndexedDbImageStore,
  InMemoryImageStore,
  selectLruEvictionIds,
} from './imageStore'

describe('selectLruEvictionIds', () => {
  it('総容量が上限以下の場合は退避対象を返さない', () => {
    const evicted = selectLruEvictionIds(
      [
        { id: 'img-1', sizeBytes: 40, lastAccessedAt: 10 },
        { id: 'img-2', sizeBytes: 60, lastAccessedAt: 20 },
      ],
      100,
    )
    expect(evicted).toEqual([])
  })

  it('上限超過時にアクセス日時が古い順から退避し、保護対象を除外する', () => {
    const evicted = selectLruEvictionIds(
      [
        { id: 'img-protected-old', sizeBytes: 50, lastAccessedAt: 1 },
        { id: 'img-old', sizeBytes: 40, lastAccessedAt: 2 },
        { id: 'img-mid', sizeBytes: 40, lastAccessedAt: 3 },
        { id: 'img-new', sizeBytes: 40, lastAccessedAt: 4 },
      ],
      100,
      new Set(['img-protected-old']),
    )
    // 合計 170 -> 上限 100 以下にするため img-old (40) と img-mid (40) を退避し 90 にする
    expect(evicted).toEqual(['img-old', 'img-mid'])
  })

  it('保護対象のみで上限を超えている場合も保護対象は削除しない', () => {
    const evicted = selectLruEvictionIds(
      [
        { id: 'img-p1', sizeBytes: 80, lastAccessedAt: 1 },
        { id: 'img-p2', sizeBytes: 80, lastAccessedAt: 2 },
      ],
      100,
      new Set(['img-p1', 'img-p2']),
    )
    expect(evicted).toEqual([])
  })
})

describe('InMemoryImageStore.evictLru', () => {
  it('get で再アクセスされた画像は残し、未アクセスの古い画像を退避する', async () => {
    const store = new InMemoryImageStore()
    await store.save('img-1', new Blob(['123456'])) // 6 bytes
    await store.save('img-2', new Blob(['123456'])) // 6 bytes
    await store.save('img-3', new Blob(['123456'])) // 6 bytes

    // img-1 にアクセスして最新化する
    expect(await store.get('img-1')).not.toBeNull()

    const evicted = await store.evictLru({ maxBytes: 12 })
    expect(evicted).toEqual(['img-2'])
    expect(await store.get('img-2')).toBeNull()
    expect(await store.get('img-1')).not.toBeNull()
    expect(await store.get('img-3')).not.toBeNull()
  })
})

describe('IndexedDbImageStore', () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory())
  })

  it('save / get / delete で画像の保存・取得・削除ができる', async () => {
    const store = new IndexedDbImageStore()
    const payload = new Blob(['webp-binary-data'], { type: 'image/webp' })

    expect(await store.get('missing')).toBeNull()

    await store.save('img-1', payload)
    const loaded = await store.get('img-1')
    expect(loaded).not.toBeNull()
    expect(await loaded!.text()).toBe('webp-binary-data')

    await store.delete('img-1')
    expect(await store.get('img-1')).toBeNull()
  })

  it('evictLru で古い画像を退避し、再アクセス画像と保護対象画像を残す', async () => {
    const store = new IndexedDbImageStore()
    await store.save('img-1', new Blob(['123456']))
    await new Promise((r) => setTimeout(r, 5))
    await store.save('img-2', new Blob(['123456']))
    await new Promise((r) => setTimeout(r, 5))
    await store.save('img-3', new Blob(['123456']))
    await new Promise((r) => setTimeout(r, 5))

    // img-1 に再アクセスして lastAccessedAt を最新化する
    expect(await store.get('img-1')).not.toBeNull()
    // img-2 は保護対象に指定する
    const evicted = await store.evictLru({
      maxBytes: 12,
      protectedImageIds: new Set(['img-2']),
    })

    expect(evicted).toEqual(['img-3'])
    expect(await store.get('img-3')).toBeNull()
    expect(await store.get('img-1')).not.toBeNull()
    expect(await store.get('img-2')).not.toBeNull()
  })

  it('lastAccessedAt や sizeBytes が未設定の既存レコードも最古扱いで LRU 退避できる', async () => {
    // 旧スキーマレコードを直接投入する
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('fragmenta_images_v1', 1)
      req.onupgradeneeded = () => {
        const database = req.result
        if (!database.objectStoreNames.contains('images')) {
          database.createObjectStore('images', { keyPath: 'id' })
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('images', 'readwrite')
      tx.objectStore('images').put({
        id: 'legacy-img',
        blob: new Blob(['12345678']),
        updatedAt: '2026-01-01T00:00:00.000Z',
      })
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()

    const store = new IndexedDbImageStore()
    await store.save('new-img', new Blob(['12345678']))

    const evicted = await store.evictLru({ maxBytes: 8 })
    expect(evicted).toEqual(['legacy-img'])
    expect(await store.get('legacy-img')).toBeNull()
    expect(await store.get('new-img')).not.toBeNull()
  })

  it('ArrayBuffer 形式で保存・mimeType 復元し、旧 blob 形式も書き戻さず読み出せる', async () => {
    const store = new IndexedDbImageStore()
    await store.save(
      'buf-img',
      new Blob(['hello-webp'], { type: 'image/webp' }),
    )

    const loadedBuf = await store.get('buf-img')
    expect(loadedBuf).not.toBeNull()
    expect(loadedBuf!.type).toBe('image/webp')
    expect(await loadedBuf!.text()).toBe('hello-webp')

    // 旧形式レコードを直接投入し、get() 後も buffer 化・書き戻しされずそのまま読み出せることを確認
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('fragmenta_images_v1', 1)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('images', 'readwrite')
      tx.objectStore('images').put({
        id: 'old-blob-img',
        blob: new Blob(['legacy-data'], { type: 'image/png' }),
        updatedAt: '2026-01-01T00:00:00.000Z',
      })
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()

    const loadedLegacy = await store.get('old-blob-img')
    expect(loadedLegacy).not.toBeNull()
    expect(await loadedLegacy!.text()).toBe('legacy-data')

    // 保存形式自体が buffer に書き換わっていない（store.put していない）ことを確認
    const dbAfter = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('fragmenta_images_v1', 1)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    const rawRecord = await new Promise<Record<string, unknown>>(
      (resolve, reject) => {
        const tx = dbAfter.transaction('images', 'readonly')
        const req = tx.objectStore('images').get('old-blob-img')
        req.onsuccess = () => resolve(req.result as Record<string, unknown>)
        req.onerror = () => reject(req.error)
      },
    )
    dbAfter.close()

    expect(rawRecord.lastAccessedAt).toBeUndefined()
    expect(rawRecord.buffer).toBeUndefined()
  })
})
