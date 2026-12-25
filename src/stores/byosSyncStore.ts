import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  type Accessor,
} from 'solid-js'
import { isS3AutoSyncEligible, RemoteAuthError, type ByosConfig } from '../byos'
import { DEFAULT_LOCALE, getLocalizedText, type Locale } from '../domain'
import type { TransactionResult } from '../repositories'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { Deck, Note, Tag, WorkspaceMeta } from '../types'
import type { PushPersistentNotificationOptions } from './notificationsStore'
import { collectPendingWorkspaceIds } from './workspacesStore'

export const AUTO_PUSH_DEBOUNCE_MS = 5_000
export const POLLING_INTERVAL_MS = 30_000
export const S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY = 's3-auto-sync-auth-error'
export const S3_AUTO_SYNC_TRANSIENT_NOTIFICATION_KEY =
  's3-auto-sync-transient-error'
export const SYNC_CONFLICT_NOTIFICATION_KEY = 'sync-conflict'
const AUTO_PUSH_TRANSIENT_NOTIFY_THRESHOLD = 2

export interface SyncConflictState {
  remoteNotes: Note[]
  remoteTags: Tag[]
  remoteDecks?: Deck[]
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
  isSyncing?: Accessor<boolean>
  isDeleteUndoActive?: Accessor<boolean>
  autoSyncEnabled?: Accessor<boolean>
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
  discardPendingChanges?: () => Promise<void>
  acceptRemoteConflict: (
    remoteNotes: Note[],
    remoteTags: Tag[],
    remoteRevision: string | null,
    remoteDecks?: Deck[],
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
  const [isAutoSyncPausedByAuthError, setIsAutoSyncPausedByAuthError] =
    createSignal(false)
  const [transientFailureCount, setTransientFailureCount] = createSignal(0)
  const hasAutoPushTransientFailure = () => transientFailureCount() > 0
  const [isOnline, setIsOnline] = createSignal(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )
  const [isVisible, setIsVisible] = createSignal(
    typeof document !== 'undefined'
      ? document.visibilityState === 'visible'
      : true,
  )
  let isPushInFlight = false

  if (typeof window !== 'undefined') {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    onCleanup(() => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    })
  }

  if (
    typeof document !== 'undefined' &&
    typeof document.addEventListener === 'function'
  ) {
    const handleVisibilityChange = () => {
      setIsVisible(document.visibilityState === 'visible')
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    onCleanup(() => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    })
  }

  const resumeAutoSync = () => {
    setIsAutoSyncPausedByAuthError(false)
    setTransientFailureCount(0)
    options.clearNotificationByKey(S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY)
    options.clearNotificationByKey(S3_AUTO_SYNC_TRANSIENT_NOTIFICATION_KEY)
  }

  let prevByosConfig = options.byosConfig()
  createEffect(() => {
    const nextConfig = options.byosConfig()
    if (nextConfig !== prevByosConfig) {
      prevByosConfig = nextConfig
      resumeAutoSync()
    }
  })

  let prevAutoSyncEnabled = options.autoSyncEnabled?.() ?? true
  createEffect(() => {
    const nextEnabled = options.autoSyncEnabled?.() ?? true
    if (nextEnabled !== prevAutoSyncEnabled) {
      prevAutoSyncEnabled = nextEnabled
      if (nextEnabled) {
        setTransientFailureCount(0)
      }
    }
  })

  let prevWorkspaceId = options.activeWorkspaceId()
  createEffect(() => {
    const currentId = options.activeWorkspaceId()
    if (prevWorkspaceId !== currentId) {
      prevWorkspaceId = currentId
      setSyncConflict(null)
      setIsAutoSyncPausedByAuthError(false)
      setTransientFailureCount(0)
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
    void collectPendingWorkspaceIds(wsList, options.snapshotStore).then(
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

  // S3 書き込み可能設定かつオート Sync 有効時の 5 秒デバウンス自動 Push
  createEffect(() => {
    if (typeof window === 'undefined') return
    if (!options.isByos() || !options.hasPendingChanges()) return
    if (!isS3AutoSyncEligible(options.byosConfig())) return
    if (!(options.autoSyncEnabled?.() ?? true)) return
    if (isAutoSyncPausedByAuthError() || hasAutoPushTransientFailure()) return
    if (
      !isOnline() ||
      !isVisible() ||
      options.isSyncing?.() ||
      options.isDeleteUndoActive?.() ||
      options.isAnyModalOpen() ||
      syncConflict() !== null
    ) {
      return
    }

    const timer = window.setTimeout(() => {
      if (document.visibilityState !== 'visible') return
      if (!isOnline()) return
      if (isPushInFlight || options.isSyncing?.()) return
      if (
        options.isDeleteUndoActive?.() ||
        options.isAnyModalOpen() ||
        syncConflict() !== null
      ) {
        return
      }
      void runPushWithConflictHandling({ isAutoSync: true })
    }, AUTO_PUSH_DEBOUNCE_MS)

    onCleanup(() => window.clearTimeout(timer))
  })

  // BYOS モード有効時の軽量定期ポーリング（30 秒周期）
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
      if (!isOnline()) return
      if (isPushInFlight || options.isSyncing?.()) return
      if (options.hasPendingChanges()) {
        const canAutoPush =
          isS3AutoSyncEligible(options.byosConfig()) &&
          (options.autoSyncEnabled?.() ?? true) &&
          !isAutoSyncPausedByAuthError()

        if (canAutoPush) {
          // デバウンス発火時の取りこぼし救済と一時エラー後の再試行を兼ねて 30 秒ポーリングでも実行
          if (
            !options.isDeleteUndoActive?.() &&
            !options.isAnyModalOpen() &&
            syncConflict() === null
          ) {
            void runPushWithConflictHandling({ isAutoSync: true })
          }
          return
        }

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

  // 未同期変更が解消されたらリモート更新警告・自動同期失敗状態を自動で取り除く
  createEffect(() => {
    if (!options.isByos() || !options.hasPendingChanges()) {
      options.resetDismissedNotification('remote-update')
      options.clearNotificationByKey('remote-update')
      setIsAutoSyncPausedByAuthError(false)
      setTransientFailureCount(0)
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
    isAutoSync?: boolean
  }) => {
    if (isPushInFlight) return
    isPushInFlight = true
    try {
      const result = await options.pushPendingChanges(
        pushOptions?.forceOverwrite !== undefined
          ? { forceOverwrite: pushOptions.forceOverwrite }
          : undefined,
      )
      if (result.status === 'conflict') {
        setTransientFailureCount(0)
        setSyncConflict({
          remoteNotes: result.remoteNotes,
          remoteTags: result.remoteTags,
          remoteDecks: result.remoteDecks,
          remoteRevision: result.remoteRevision,
        })
        return
      }
      if (result.status === 'committed') {
        resumeAutoSync()
      }
    } catch (e) {
      if (pushOptions?.isAutoSync) {
        if (e instanceof RemoteAuthError) {
          setTransientFailureCount(0)
          setIsAutoSyncPausedByAuthError(true)
        } else {
          setTransientFailureCount((count) => count + 1)
        }
      }
      // その他のエラーメッセージは notesStore 側の error に設定される
    } finally {
      isPushInFlight = false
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
    resumeAutoSync()
  }

  const handleResolveSyncAcceptRemote = async () => {
    const conflict = syncConflict()
    if (!conflict) return
    await options.acceptRemoteConflict(
      conflict.remoteNotes,
      conflict.remoteTags,
      conflict.remoteRevision,
      conflict.remoteDecks,
    )
    setSyncConflict(null)
  }

  const handleResolveSyncForceOverwrite = async () => {
    setSyncConflict(null)
    await runPushWithConflictHandling({ forceOverwrite: true })
  }

  const handleDiscardPendingFromNotification = async () => {
    if (!options.discardPendingChanges) return
    await options.discardPendingChanges()
    if (!options.hasPendingChanges()) {
      resumeAutoSync()
    }
  }

  const buildAutoSyncFailureActions = () => {
    const actions: NonNullable<PushPersistentNotificationOptions['actions']> = [
      {
        label: 'Sync now',
        variant: 'secondary',
        disabled: () => Boolean(options.isSyncing?.()),
        onClick: () => {
          void handleSyncNow()
        },
      },
    ]
    if (options.discardPendingChanges) {
      actions.push({
        label: 'Discard local changes',
        variant: 'warning',
        disabled: () => Boolean(options.isSyncing?.()),
        onClick: () => {
          void handleDiscardPendingFromNotification()
        },
      })
    }
    return actions
  }

  // S3 自動同期の認証エラー停止をベル通知欄とトーストへ同期する
  let hadAuthError = false
  createEffect(() => {
    const paused = isAutoSyncPausedByAuthError()
    if (!paused) {
      if (hadAuthError) {
        hadAuthError = false
        options.clearNotificationByKey(S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY)
      }
      return
    }
    hadAuthError = true
    const locale = options.locale?.() ?? DEFAULT_LOCALE
    options.pushPersistentNotification({
      key: S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY,
      title: getLocalizedText(locale, {
        en: 'Auto-sync paused due to S3 authentication error',
        ja: 'S3 の認証・権限エラーにより自動同期を停止しました',
      }),
      message: getLocalizedText(locale, {
        en: 'Save Storage settings, sync manually to retry, or discard your unsynced local changes.',
        ja: 'Storage 設定の再保存、手動同期による再試行、または未同期のローカル変更の破棄を行ってください。',
      }),
      variant: 'warning',
      dismissible: false,
      alsoToast: true,
      actions: buildAutoSyncFailureActions(),
    })
  })

  // S3 自動同期の一時エラー 2 回連続失敗をベル通知欄とトーストへ同期する
  const shouldNotifyTransientFailure = createMemo(
    () => transientFailureCount() >= AUTO_PUSH_TRANSIENT_NOTIFY_THRESHOLD,
  )
  let hadTransientFailureNotification = false
  createEffect(() => {
    const shouldNotify = shouldNotifyTransientFailure()
    if (!shouldNotify) {
      if (hadTransientFailureNotification) {
        hadTransientFailureNotification = false
        options.clearNotificationByKey(S3_AUTO_SYNC_TRANSIENT_NOTIFICATION_KEY)
      }
      return
    }
    hadTransientFailureNotification = true
    const locale = options.locale?.() ?? DEFAULT_LOCALE
    options.pushPersistentNotification({
      key: S3_AUTO_SYNC_TRANSIENT_NOTIFICATION_KEY,
      title: getLocalizedText(locale, {
        en: 'Auto-sync failed repeatedly',
        ja: '自動同期が連続して失敗しました',
      }),
      message: getLocalizedText(locale, {
        en: 'Unsynced local changes have not been saved to S3. Check your connection and retry sync, or discard local changes.',
        ja: '未同期のローカル変更が S3 に保存されていません。接続状態を確認して再同期するか、ローカル変更を破棄してください。',
      }),
      variant: 'warning',
      dismissible: false,
      alsoToast: true,
      actions: buildAutoSyncFailureActions(),
    })
  })

  // 同期競合の発生・解消をベル通知欄とトーストへ同期する
  let hadSyncConflict = false
  createEffect(() => {
    const conflict = syncConflict()
    if (!conflict) {
      if (hadSyncConflict) {
        hadSyncConflict = false
        options.clearNotificationByKey(SYNC_CONFLICT_NOTIFICATION_KEY)
      }
      return
    }
    hadSyncConflict = true
    const locale = options.locale?.() ?? DEFAULT_LOCALE
    options.pushPersistentNotification({
      key: SYNC_CONFLICT_NOTIFICATION_KEY,
      title: getLocalizedText(locale, {
        en: 'Data has been updated on another device or browser',
        ja: '他の端末やブラウザでデータが更新されています',
      }),
      message: getLocalizedText(locale, {
        en: 'Load the latest remote data (discarding unsynced changes) or overwrite it with your local changes.',
        ja: '最新のデータを読み込んで未同期の変更を破棄するか、ローカルの変更で上書きするかを選択してください。',
      }),
      variant: 'warning',
      dismissible: false,
      alsoToast: true,
      actions: [
        {
          label: 'Load latest (discard local)',
          variant: 'secondary',
          disabled: () => Boolean(options.isSyncing?.()),
          onClick: () => {
            void handleResolveSyncAcceptRemote()
          },
        },
        {
          label: 'Overwrite with local',
          variant: 'warning',
          disabled: () => Boolean(options.isSyncing?.()),
          onClick: () => {
            void handleResolveSyncForceOverwrite()
          },
        },
      ],
    })
  })

  return {
    syncConflict,
    pendingWorkspaceIds,
    isAutoSyncPausedByAuthError,
    resumeAutoSync,
    handleSyncNow,
    handleResolveSyncAcceptRemote,
    handleResolveSyncForceOverwrite,
  }
}

export type ByosSyncStore = ReturnType<typeof createByosSyncStore>
