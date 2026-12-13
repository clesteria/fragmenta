import { createLocalizedError } from '../domain'

/**
 * デフォルトの IndexedDB 画像キャッシュ上限（50MB）。
 */
export const DEFAULT_IMAGE_CACHE_MAX_BYTES = 50 * 1024 * 1024

export interface ImageCacheEntryMeta {
  id: string
  sizeBytes: number
  lastAccessedAt: number
}

export interface ImageCacheEvictionOptions {
  maxBytes?: number
  protectedImageIds?: ReadonlySet<string>
}

/**
 * 付箋添付画像（WebP Blob）を永続化するストアの抽象インターフェース。
 */
export interface ImageStore {
  get(imageId: string): Promise<Blob | null>
  save(imageId: string, blob: Blob): Promise<void>
  delete(imageId: string): Promise<void>
  listIds?(): Promise<string[]>
  evictLru?(options?: ImageCacheEvictionOptions): Promise<string[]>
}

/**
 * 総容量上限を超過したキャッシュから、保護対象を除いて LRU（最終アクセス日時が古い順）で退避対象 ID を選定する。
 */
export function selectLruEvictionIds(
  entries: ImageCacheEntryMeta[],
  maxBytes: number = DEFAULT_IMAGE_CACHE_MAX_BYTES,
  protectedImageIds: ReadonlySet<string> = new Set(),
): string[] {
  let totalBytes = 0
  for (const entry of entries) {
    totalBytes += entry.sizeBytes
  }
  if (totalBytes <= maxBytes) {
    return []
  }

  const candidates = entries
    .filter((entry) => !protectedImageIds.has(entry.id))
    .sort((a, b) => a.lastAccessedAt - b.lastAccessedAt)

  const evictedIds: string[] = []
  for (const candidate of candidates) {
    if (totalBytes <= maxBytes) break
    totalBytes -= candidate.sizeBytes
    evictedIds.push(candidate.id)
  }
  return evictedIds
}

const DB_NAME = 'fragmenta_images_v1'
const DB_VERSION = 1
const STORE_NAME = 'images'

interface StoredImageRecord {
  id: string
  /** 新形式: 純粋なバイナリ配列（iOS WebKit の Blob 参照無効化を回避） */
  buffer?: ArrayBuffer
  mimeType?: string
  /** 旧形式との後方互換用フィールド */
  blob?: Blob
  updatedAt: string
  /** 最終アクセス時刻（UNIX ミリ秒）。既存レコードで未設定時は 0（最古）扱い */
  lastAccessedAt?: number
  /** 画像サイズ（バイト）。未設定時は buffer.byteLength / blob.size を参照 */
  sizeBytes?: number
}

function openImageDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () =>
      reject(
        request.error ??
          createLocalizedError({
            en: 'Failed to open image database',
            ja: '画像データベースを開けません',
          }),
      )
  })
}

/**
 * IndexedDB をバックエンドとする ImageStore 実装。
 */
export class IndexedDbImageStore implements ImageStore {
  async get(imageId: string): Promise<Blob | null> {
    const db = await openImageDatabase()
    try {
      return await new Promise<Blob | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        const store = tx.objectStore(STORE_NAME)
        const req = store.get(imageId)
        let resultBlob: Blob | null = null
        req.onsuccess = () => {
          const rec = req.result as StoredImageRecord | undefined
          if (!rec) {
            resultBlob = null
            return
          }
          if (rec.buffer) {
            resultBlob = new Blob([rec.buffer], {
              type: rec.mimeType || 'image/webp',
            })
            store.put({
              ...rec,
              lastAccessedAt: Date.now(),
              sizeBytes: rec.sizeBytes ?? rec.buffer.byteLength,
            } satisfies StoredImageRecord)
            return
          }
          // 旧形式 (rec.blob) は iOS WebKit で put 書き戻しによる参照破損を防ぐため書き戻さない
          resultBlob = rec.blob ?? null
        }
        tx.oncomplete = () => resolve(resultBlob)
        tx.onerror = () => reject(tx.error)
      })
    } finally {
      db.close()
    }
  }

  async save(imageId: string, blob: Blob): Promise<void> {
    // トランザクション開始前に非同期の arrayBuffer() 変換を完了させる
    const buffer = await blob.arrayBuffer()
    const mimeType = blob.type || 'image/webp'
    const db = await openImageDatabase()
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        const store = tx.objectStore(STORE_NAME)
        store.put({
          id: imageId,
          buffer,
          mimeType,
          updatedAt: new Date().toISOString(),
          lastAccessedAt: Date.now(),
          sizeBytes: buffer.byteLength,
        } satisfies StoredImageRecord)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
      })
    } finally {
      db.close()
    }
  }

  async delete(imageId: string): Promise<void> {
    const db = await openImageDatabase()
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        const store = tx.objectStore(STORE_NAME)
        store.delete(imageId)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
      })
    } finally {
      db.close()
    }
  }

  async listIds(): Promise<string[]> {
    const db = await openImageDatabase()
    try {
      return await new Promise<string[]>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly')
        const store = tx.objectStore(STORE_NAME)
        const req = store.getAllKeys()
        req.onsuccess = () => {
          const keys = (req.result as unknown[] | undefined) ?? []
          resolve(keys.filter((k): k is string => typeof k === 'string'))
        }
        req.onerror = () => reject(req.error)
      })
    } finally {
      db.close()
    }
  }

  async evictLru(options: ImageCacheEvictionOptions = {}): Promise<string[]> {
    const {
      maxBytes = DEFAULT_IMAGE_CACHE_MAX_BYTES,
      protectedImageIds = new Set<string>(),
    } = options
    const db = await openImageDatabase()
    try {
      return await new Promise<string[]>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        const store = tx.objectStore(STORE_NAME)
        const req = store.getAll()
        let evictedIds: string[] = []
        req.onsuccess = () => {
          const records = (req.result as StoredImageRecord[] | undefined) ?? []
          const entries: ImageCacheEntryMeta[] = records.map((rec) => ({
            id: rec.id,
            sizeBytes:
              rec.sizeBytes ?? rec.buffer?.byteLength ?? rec.blob?.size ?? 0,
            lastAccessedAt: rec.lastAccessedAt ?? 0,
          }))
          evictedIds = selectLruEvictionIds(
            entries,
            maxBytes,
            protectedImageIds,
          )
          for (const id of evictedIds) {
            store.delete(id)
          }
        }
        tx.oncomplete = () => resolve(evictedIds)
        tx.onerror = () => reject(tx.error)
      })
    } finally {
      db.close()
    }
  }
}

/**
 * テスト用のインメモリ ImageStore 実装。
 */
export class InMemoryImageStore implements ImageStore {
  private readonly store = new Map<
    string,
    { blob: Blob; lastAccessedAt: number; sizeBytes: number }
  >()
  private accessSeq = 0

  async get(imageId: string): Promise<Blob | null> {
    const entry = this.store.get(imageId)
    if (!entry) return null
    entry.lastAccessedAt = ++this.accessSeq
    return entry.blob
  }

  async save(imageId: string, blob: Blob): Promise<void> {
    this.store.set(imageId, {
      blob,
      lastAccessedAt: ++this.accessSeq,
      sizeBytes: blob.size,
    })
  }

  async delete(imageId: string): Promise<void> {
    this.store.delete(imageId)
  }

  async listIds(): Promise<string[]> {
    return Array.from(this.store.keys())
  }

  async evictLru(options: ImageCacheEvictionOptions = {}): Promise<string[]> {
    const {
      maxBytes = DEFAULT_IMAGE_CACHE_MAX_BYTES,
      protectedImageIds = new Set<string>(),
    } = options
    const entries: ImageCacheEntryMeta[] = Array.from(
      this.store.entries(),
      ([id, entry]) => ({
        id,
        sizeBytes: entry.sizeBytes,
        lastAccessedAt: entry.lastAccessedAt,
      }),
    )
    const evictedIds = selectLruEvictionIds(
      entries,
      maxBytes,
      protectedImageIds,
    )
    for (const id of evictedIds) {
      this.store.delete(id)
    }
    return evictedIds
  }
}
