import { afterEach, describe, expect, it, vi } from 'vitest'
import { isAllowedExternalHttpUrl } from './externalLink'
import { IndexedDbImageStore } from './imageStore'
import { IndexedDbSnapshotStore, type SnapshotRecord } from './snapshotStore'
import { createAppStores } from './storeFactory'
import type { TauriInvoker } from './runtime'
import { TauriImageStore } from './tauriImageStore'
import { TauriSnapshotStore } from './tauriSnapshotStore'

function createSampleSnapshot(): SnapshotRecord {
  return {
    notes: [],
    decks: [],
    revision: null,
    updatedAt: '2026-12-30T00:00:00.000Z',
  }
}

describe('TauriSnapshotStore', () => {
  it('save / load / clear を invoke 経由で実行する', async () => {
    const storeMap = new Map<string, string>()
    const invoker = vi.fn(
      async <T>(cmd: string, args?: Record<string, unknown>): Promise<T> => {
        const key = args?.key as string
        if (cmd === 'snapshot_save') {
          storeMap.set(key, args?.content as string)
          return undefined as T
        }
        if (cmd === 'snapshot_load') {
          return (storeMap.get(key) ?? null) as T
        }
        if (cmd === 'snapshot_clear') {
          storeMap.delete(key)
          return undefined as T
        }
        throw new Error(`Unexpected command: ${cmd}`)
      },
    )

    const store = new TauriSnapshotStore(invoker as unknown as TauriInvoker)
    const snap = createSampleSnapshot()
    await store.save('local:ws-1', snap)
    expect(await store.load('local:ws-1')).toEqual(snap)
    await store.clear('local:ws-1')
    expect(await store.load('local:ws-1')).toBeNull()
  })

  it('パストラバーサルを含むキーを拒否する', async () => {
    const invoker = vi.fn(async <T>() => null as T)
    const store = new TauriSnapshotStore(invoker as unknown as TauriInvoker)
    await expect(store.load('local:../secret')).rejects.toThrow()
    await expect(
      store.save('local:a/b', createSampleSnapshot()),
    ).rejects.toThrow()
    await expect(store.clear('local:a\\b')).rejects.toThrow()
    expect(invoker).not.toHaveBeenCalled()
  })
})

describe('TauriImageStore', () => {
  it('save / get / listIds / delete を Base64 経由で実行する', async () => {
    const dataMap = new Map<string, { dataBase64: string; mimeType: string }>()
    const invoker = vi.fn(
      async <T>(cmd: string, args?: Record<string, unknown>): Promise<T> => {
        if (cmd === 'image_save') {
          dataMap.set(args?.imageId as string, {
            dataBase64: args?.dataBase64 as string,
            mimeType: args?.mimeType as string,
          })
          return undefined as T
        }
        if (cmd === 'image_get') {
          return (dataMap.get(args?.imageId as string) ?? null) as T
        }
        if (cmd === 'image_delete') {
          dataMap.delete(args?.imageId as string)
          return undefined as T
        }
        if (cmd === 'image_list_ids') {
          return Array.from(dataMap.keys()) as T
        }
        if (cmd === 'image_get_meta') {
          return [
            {
              id: 'img-1',
              mimeType: 'image/webp',
              sizeBytes: 100,
              lastAccessedAt: 1,
            },
            {
              id: 'img-2',
              mimeType: 'image/webp',
              sizeBytes: 100,
              lastAccessedAt: 2,
            },
          ] as T
        }
        throw new Error(`Unexpected command: ${cmd}`)
      },
    )

    const store = new TauriImageStore(invoker as unknown as TauriInvoker)
    const blob = new Blob([new Uint8Array([1, 2, 3, 4])], {
      type: 'image/webp',
    })
    await store.save('img-1', blob)
    const loaded = await store.get('img-1')
    expect(loaded).not.toBeNull()
    expect(loaded?.type).toBe('image/webp')
    expect(new Uint8Array(await loaded!.arrayBuffer())).toEqual(
      new Uint8Array([1, 2, 3, 4]),
    )
    expect(await store.listIds()).toEqual(['img-1'])

    // 既定（上限緩和）では evictLru で退避しない
    expect(await store.evictLru()).toEqual([])

    // 明示的に maxBytes を指定した場合は契約通り LRU 退避する
    expect(await store.evictLru({ maxBytes: 100 })).toEqual(['img-1'])
    expect(await store.listIds()).toEqual([])
  })

  it('不正な imageId を拒否する', async () => {
    const invoker = vi.fn(async <T>() => null as T)
    const store = new TauriImageStore(invoker as unknown as TauriInvoker)
    await expect(store.get('../evil')).rejects.toThrow()
    await expect(store.delete('a/b')).rejects.toThrow()
    expect(invoker).not.toHaveBeenCalled()
  })
})

describe('createAppStores and externalLink', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('実行環境フラグに応じてストア実装を切り替える', () => {
    const web = createAppStores()
    expect(web.snapshotStore).toBeInstanceOf(IndexedDbSnapshotStore)
    expect(web.imageStore).toBeInstanceOf(IndexedDbImageStore)

    vi.stubEnv('VITE_TAURI', 'true')
    const tauri = createAppStores()
    expect(tauri.snapshotStore).toBeInstanceOf(TauriSnapshotStore)
    expect(tauri.imageStore).toBeInstanceOf(TauriImageStore)
  })

  it('isAllowedExternalHttpUrl は http/https のみ許可する', () => {
    expect(
      isAllowedExternalHttpUrl('https://github.com/clesteria/fragmenta'),
    ).toBe(true)
    expect(isAllowedExternalHttpUrl('http://127.0.0.1:49371/callback')).toBe(
      true,
    )
    expect(isAllowedExternalHttpUrl('javascript:alert(1)')).toBe(false)
    expect(isAllowedExternalHttpUrl('file:///etc/passwd')).toBe(false)
  })
})
