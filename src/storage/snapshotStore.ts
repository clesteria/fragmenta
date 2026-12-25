import { createLocalizedError, type ExportedNote } from '../domain'
import type { Deck, WorkspaceRemoteMeta } from '../types'

/**
 * IndexedDB / メモリに保存するスナップショット構造（ローカル／BYOS 共用）。
 */
export interface SnapshotRecord {
  notes: ExportedNote[]
  revision: string | null
  updatedAt: string
  /** ワークスペース JSON 内の decks */
  decks?: Deck[]
  /** 最後にリモート同期した時点でリモートに存在していた image_id 一覧 */
  syncedImageIds?: string[]
  /** 部分失敗や競合時にリモートへ先行アップロードされた可能性のある未確定画像 ID 一覧 */
  stagedRemoteImageIds?: string[]
  /** 部分失敗（RemotePartialSyncError）により再試行で DELETE が必要な不要リモート画像 ID 一覧 */
  pendingRemoteDeleteImageIds?: string[]
  /** 未同期変更がある場合に、編集開始時点のリモートリビジョンを保持する */
  baseRevision?: string | null
  /** ローカルに未同期の編集・作成・削除があるか */
  hasPendingChanges?: boolean
  /** 最後に取得・同期したリモートワークスペースのメタ情報 */
  workspace?: WorkspaceRemoteMeta
}

/**
 * スナップショット永続化ストアの抽象インターフェース。
 */
export interface SnapshotStore {
  load(key: string): Promise<SnapshotRecord | null>
  save(key: string, record: SnapshotRecord): Promise<void>
  clear(key: string): Promise<void>
}

const DB_NAME = 'fragmenta_snapshots_v1'
const DB_VERSION = 1
const STORE_NAME = 'snapshots'

/**
 * ローカルワークスペース用のスナップショットキーを生成する。
 * BYOS 側のプロバイダプレフィックス（`gitlab:...` / `s3:...` 等）と衝突しないよう `local:` に固定する。
 */
export function getLocalSnapshotKey(workspaceId: string): string {
  return `local:${workspaceId}`
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () =>
      reject(
        request.error ??
          createLocalizedError({
            en: 'Failed to open IndexedDB',
            ja: 'IndexedDB のオープンに失敗しました',
          }),
      )
  })
}

/**
 * ブラウザの IndexedDB を用いたスナップショット永続化ストア。
 */
export class IndexedDbSnapshotStore implements SnapshotStore {
  async load(key: string): Promise<SnapshotRecord | null> {
    const db = await openDatabase()
    try {
      return await new Promise<SnapshotRecord | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly')
        const store = tx.objectStore(STORE_NAME)
        const req = store.get(key)
        req.onsuccess = () => {
          const raw = req.result as unknown
          if (
            !raw ||
            typeof raw !== 'object' ||
            !Array.isArray((raw as SnapshotRecord).notes)
          ) {
            resolve(null)
            return
          }
          resolve(raw as SnapshotRecord)
        }
        req.onerror = () =>
          reject(
            req.error ??
              createLocalizedError({
                en: 'Failed to read from IndexedDB',
                ja: 'IndexedDB の読み込みに失敗しました',
              }),
          )
      })
    } finally {
      db.close()
    }
  }

  async save(key: string, record: SnapshotRecord): Promise<void> {
    const db = await openDatabase()
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        const store = tx.objectStore(STORE_NAME)
        const req = store.put(record, key)
        req.onsuccess = () => resolve()
        req.onerror = () =>
          reject(
            req.error ??
              createLocalizedError({
                en: 'Failed to save to IndexedDB',
                ja: 'IndexedDB への保存に失敗しました',
              }),
          )
      })
    } finally {
      db.close()
    }
  }

  async clear(key: string): Promise<void> {
    const db = await openDatabase()
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        const store = tx.objectStore(STORE_NAME)
        const req = store.delete(key)
        req.onsuccess = () => resolve()
        req.onerror = () =>
          reject(
            req.error ??
              createLocalizedError({
                en: 'Failed to delete from IndexedDB',
                ja: 'IndexedDB の削除に失敗しました',
              }),
          )
      })
    } finally {
      db.close()
    }
  }
}

/**
 * 単体テスト用のインメモリスナップショットストア。
 */
export class InMemorySnapshotStore implements SnapshotStore {
  private readonly records = new Map<string, SnapshotRecord>()

  async load(key: string): Promise<SnapshotRecord | null> {
    const found = this.records.get(key)
    return found ? structuredClone(found) : null
  }

  async save(key: string, record: SnapshotRecord): Promise<void> {
    this.records.set(key, structuredClone(record))
  }

  async clear(key: string): Promise<void> {
    this.records.delete(key)
  }
}
