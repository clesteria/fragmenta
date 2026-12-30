import { invokeTauri } from './runtime'
import type { SnapshotRecord, SnapshotStore } from './snapshotStore'

function validateSnapshotKey(key: string): void {
  if (
    !key.trim() ||
    key.includes('..') ||
    key.includes('\\') ||
    key.includes('\0')
  ) {
    throw new Error('Invalid snapshot key')
  }
  if (key.startsWith('local:')) {
    const wsId = key.slice('local:'.length)
    if (
      !wsId.trim() ||
      wsId.includes('/') ||
      wsId.includes('\\') ||
      wsId.includes('..')
    ) {
      throw new Error('Invalid local workspace id in snapshot key')
    }
  }
}

export interface TauriSnapshotInvoker {
  <T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T>
}

/**
 * Tauri デスクトップ向けのローカル JSON ファイルベース SnapshotStore 実装。
 */
export class TauriSnapshotStore implements SnapshotStore {
  private readonly invoke: TauriSnapshotInvoker

  constructor(invoke: TauriSnapshotInvoker = invokeTauri) {
    this.invoke = invoke
  }

  async load(key: string): Promise<SnapshotRecord | null> {
    validateSnapshotKey(key)
    const raw = await this.invoke<string | null>('snapshot_load', { key })
    if (!raw) return null
    try {
      const parsed: unknown = JSON.parse(raw)
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !Array.isArray((parsed as SnapshotRecord).notes)
      ) {
        return null
      }
      return parsed as SnapshotRecord
    } catch {
      return null
    }
  }

  async save(key: string, record: SnapshotRecord): Promise<void> {
    validateSnapshotKey(key)
    const content = JSON.stringify(record)
    await this.invoke<void>('snapshot_save', { key, content })
  }

  async clear(key: string): Promise<void> {
    validateSnapshotKey(key)
    await this.invoke<void>('snapshot_clear', { key })
  }
}
