import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  type Accessor,
} from 'solid-js'
import type { ByosConfig } from '../byos'
import { DEFAULT_LOCALE, getLocalizedText, type Locale } from '../domain'
import type { TransactionResult } from '../repositories'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { Note, Tag, WorkspaceMeta } from '../types'
import type { PushPersistentNotificationOptions } from './notificationsStore'
import { collectPendingWorkspaceIds } from './workspacesStore'

const POLLING_INTERVAL_MS = 30_000

export interface SyncConflictState {
  remoteNotes: Note[]
  remoteTags: Tag[]
  remoteRevision: string | null
}

export interface CreateByosSyncStoreOptions {
  byosConfig: Accessor<ByosConfig>
  workspaces: Accessor<WorkspaceMeta[]>
  activeWorkspaceId: Accessor<string>
  snapshotStore: SnapshotStore
  isByos: Accessor<boolean>
  isAuthenticated: Accessor<boolean>
  isAnyModalOpen: Accessor<boolean>
  hasPendingChanges: Accessor<boolean>
  revision: Accessor<string | null>
  locale?: Accessor<Locale>
  syncFromRemote: (
    force?: boolean,
    options?: { silent?: boolean },
  ) => Promise<void>
  checkRemoteUpdate: () => Promise<boolean>
  pushPendingChanges: (options?: {
    forceOverwrite?: boolean
  }) => Promise<TransactionResult>
  acceptRemoteConflict: (
    remoteNotes: Note[],
    remoteTags: Tag[],
    remoteRevision: string | null,
  ) => Promise<void>
  pushPersistentNotification: (opts: PushPersistentNotificationOptions) => void
  clearNotificationByKey: (key: string) => void
  isNotificationDismissed: (key: string) => boolean
  resetDismissedNotification: (key: string) => void
}

/**
 * BYOS モードにおける定期ポーリング・未同期ワークスペース集計・ページ離脱警告・
 * コンフリクト状態と解決ハンドラを一元管理するストア。
 */
export function createByosSyncStore(options: CreateByosSyncStoreOptions) {
  const [syncConflict, setSyncConflict] =
    createSignal<SyncConflictState | null>(null)
  const [storedPendingWorkspaceIds, setStoredPendingWorkspaceIds] =
    createSignal<string[]>([])

  let prevWorkspaceId = options.activeWorkspaceId()
  createEffect(() => {
    const currentId = options.activeWorkspaceId()
    if (prevWorkspaceId !== currentId) {
      prevWorkspaceId = currentId
      setSyncConflict(null)
    }
  })

  // 全ワークスペースの未同期変更状態をバックグラウンド集計する
  createEffect(() => {
    const config = options.byosConfig()
    const wsList = options.workspaces()
    options.activeWorkspaceId()
    options.hasPendingChanges()
    options.revision()

    if (config.mode !== 'remote') {
      setStoredPendingWorkspaceIds([])
      return
    }
    let cancelled = false
    void collectPendingWorkspaceIds(wsList, config, options.snapshotStore).then(
      (ids) => {
        if (!cancelled) {
          setStoredPendingWorkspaceIds(ids)
        }
      },
    )
    onCleanup(() => {
      cancelled = true
    })
  })

  const pendingWorkspaceIds = createMemo(() => {
    if (options.byosConfig().mode !== 'remote') return []
    const set = new Set(storedPendingWorkspaceIds())
    if (options.hasPendingChanges()) {
      set.add(options.activeWorkspaceId())
    } else {
      set.delete(options.activeWorkspaceId())
    }
    return Array.from(set)
  })

  // BYOS モード有効時の軽量定期ポーリング
  createEffect(() => {
    if (
      !options.isByos() ||
      options.isAnyModalOpen() ||
      typeof window === 'undefined'
    ) {
      return
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      if (typeof navigator !== 'undefined' && !navigator.onLine) return
      if (options.hasPendingChanges()) {
        void options.checkRemoteUpdate().then((hasUpdate) => {
          if (!hasUpdate) return
          if (options.isNotificationDismissed('remote-update')) {
            return
          }
          options.pushPersistentNotification({
            key: 'remote-update',
            message: getLocalizedText(options.locale?.() ?? DEFAULT_LOCALE, {
              en: 'Remote has newer updates. Save or discard your local changes before checking the latest state.',
              ja: 'リモートに新しい更新があります。現在のローカル変更を保存または破棄してから最新状態を確認してください。',
            }),
            variant: 'warning',
          })
        })
        return
      }
      void options.syncFromRemote(false, { silent: true })
    }, POLLING_INTERVAL_MS)
    onCleanup(() => window.clearInterval(timer))
  })

  // 未同期変更が解消されたらリモート更新警告を自動で取り除く
  createEffect(() => {
    if (!options.isByos() || !options.hasPendingChanges()) {
      options.resetDismissedNotification('remote-update')
      options.clearNotificationByKey('remote-update')
    }
  })

  // 未同期変更がある状態でページを離脱しようとした場合の警告
  createEffect(() => {
    if (
      !options.isByos() ||
      !options.hasPendingChanges() ||
      typeof window === 'undefined'
    ) {
      return
    }
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    onCleanup(() =>
      window.removeEventListener('beforeunload', handleBeforeUnload),
    )
  })

  const runPushWithConflictHandling = async (pushOptions?: {
    forceOverwrite?: boolean
  }) => {
    try {
      const result = await options.pushPendingChanges(pushOptions)
      if (result.status === 'conflict') {
        setSyncConflict({
          remoteNotes: result.remoteNotes,
          remoteTags: result.remoteTags,
          remoteRevision: result.remoteRevision,
        })
      }
    } catch {
      // エラーメッセージは notesStore 側の error に設定される
    }
  }

  const handleSyncNow = async () => {
    if (!options.isByos()) return
    setSyncConflict(null)
    if (options.isAuthenticated() && options.hasPendingChanges()) {
      await runPushWithConflictHandling()
      return
    }
    await options.syncFromRemote(false)
  }

  const handleResolveSyncAcceptRemote = async () => {
    const conflict = syncConflict()
    if (!conflict) return
    await options.acceptRemoteConflict(
      conflict.remoteNotes,
      conflict.remoteTags,
      conflict.remoteRevision,
    )
    setSyncConflict(null)
  }

  const handleResolveSyncForceOverwrite = async () => {
    setSyncConflict(null)
    await runPushWithConflictHandling({ forceOverwrite: true })
  }

  return {
    syncConflict,
    pendingWorkspaceIds,
    handleSyncNow,
    handleResolveSyncAcceptRemote,
    handleResolveSyncForceOverwrite,
  }
}

export type ByosSyncStore = ReturnType<typeof createByosSyncStore>
