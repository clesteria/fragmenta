import { describe, expect, it } from 'vitest'
import { InMemoryImageStore, selectLruEvictionIds } from './imageStore'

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
