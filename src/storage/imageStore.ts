/**
 * 付箋添付画像（WebP Blob）を永続化するストアの抽象インターフェース。
 */
export interface ImageStore {
  get(imageId: string): Promise<Blob | null>
  save(imageId: string, blob: Blob): Promise<void>
  delete(imageId: string): Promise<void>
}

const DB_NAME = 'fragmenta_images_v1'
const DB_VERSION = 1
const STORE_NAME = 'images'

interface StoredImageRecord {
  id: string
  blob: Blob
  updatedAt: string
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
      reject(request.error ?? new Error('画像データベースを開けません'))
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
        const tx = db.transaction(STORE_NAME, 'readonly')
        const store = tx.objectStore(STORE_NAME)
        const req = store.get(imageId)
        req.onsuccess = () => {
          const rec = req.result as StoredImageRecord | undefined
          resolve(rec?.blob ?? null)
        }
        req.onerror = () => reject(req.error)
      })
    } finally {
      db.close()
    }
  }

  async save(imageId: string, blob: Blob): Promise<void> {
    const db = await openImageDatabase()
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        const store = tx.objectStore(STORE_NAME)
        store.put({
          id: imageId,
          blob,
          updatedAt: new Date().toISOString(),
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
}

/**
 * テスト用のインメモリ ImageStore 実装。
 */
export class InMemoryImageStore implements ImageStore {
  private readonly store = new Map<string, Blob>()

  async get(imageId: string): Promise<Blob | null> {
    return this.store.get(imageId) ?? null
  }

  async save(imageId: string, blob: Blob): Promise<void> {
    this.store.set(imageId, blob)
  }

  async delete(imageId: string): Promise<void> {
    this.store.delete(imageId)
  }
}
