import { IndexedDbImageStore, type ImageStore } from './imageStore'
import { IndexedDbSnapshotStore, type SnapshotStore } from './snapshotStore'
import { TauriImageStore } from './tauriImageStore'
import { TauriSnapshotStore } from './tauriSnapshotStore'

export interface AppStores {
  snapshotStore: SnapshotStore
  imageStore: ImageStore
}

/**
 * 実行環境に応じて SnapshotStore / ImageStore 実装を一箇所で生成するファクトリ。
 * Tauri 実行時はローカルファイル実装、Web 実行時は IndexedDB 実装を返す。
 */
export function createAppStores(): AppStores {
  if (import.meta.env.VITE_TAURI === 'true') {
    return {
      snapshotStore: new TauriSnapshotStore(),
      imageStore: new TauriImageStore(),
    }
  }
  return {
    snapshotStore: new IndexedDbSnapshotStore(),
    imageStore: new IndexedDbImageStore(),
  }
}
