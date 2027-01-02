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
export const PENDING_SYNC_NOTIFICATION_KEY = 'pending-sync'
const AUTO_PUSH_TRANSIENT_NOTIFY_THRESHOLD = 2

export interface SyncConflictState {
  remoteNotes: Note[]
  remoteTags: Tag[]
  remoteDecks?: Deck[]
  remoteRevision: string | null
}

type ByosSyncIssue =
  | { kind: 'idle' }
  | { kind: 'conflict'; conflict: SyncConflictState }
  | { kind: 'pausedAuth' }
  | { kind: 'transientFailure'; count: number }

type SyncIssueResetScope = 'transientOnly' | 'authAndTransient' | 'all'

type ActiveIssueNotificationKey =
  | typeof SYNC_CONFLICT_NOTIFICATION_KEY
  | typeof S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY
  | typeof S3_AUTO_SYNC_TRANSIENT_NOTIFICATION_KEY
  | typeof PENDING_SYNC_NOTIFICATION_KEY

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
  onRequestDiscardPendingChanges?: () => void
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
  const [syncIssue, setSyncIssue] = createSignal<ByosSyncIssue>({
    kind: 'idle',
  })
  const syncConflict = createMemo<SyncConflictState | null>(() => {
    const issue = syncIssue()
    return issue.kind === 'conflict' ? issue.conflict : null
  })
  const isAutoSyncPausedByAuthError = createMemo(
    () => syncIssue().kind === 'pausedAuth',
  )
  const [storedPendingWorkspaceIds, setStoredPendingWorkspaceIds] =
    createSignal<string[]>([])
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

  const resetSyncIssue = (scope: SyncIssueResetScope) => {
    setSyncIssue((prev) => {
      if (prev.kind === 'idle') return prev
      if (scope === 'all') return { kind: 'idle' }
      if (scope === 'authAndTransient') {
        return prev.kind === 'pausedAuth' || prev.kind === 'transientFailure'
          ? { kind: 'idle' }
          : prev
      }
      return prev.kind === 'transientFailure' ? { kind: 'idle' } : prev
    })
  }

  const clearSyncConflict = () => {
    setSyncIssue((prev) => (prev.kind === 'conflict' ? { kind: 'idle' } : prev))
  }

  const resumeAutoSync = () => {
    resetSyncIssue('authAndTransient')
  }

  let prevByosConfig = options.byosConfig()
  createEffect(options.byosConfig, (nextConfig) => {
    if (nextConfig !== prevByosConfig) {
      prevByosConfig = nextConfig
      resetSyncIssue('authAndTransient')
    }
  })

  let prevAutoSyncEnabled = options.autoSyncEnabled?.() ?? true
  createEffect(
    () => options.autoSyncEnabled?.() ?? true,
    (nextEnabled) => {
      if (nextEnabled !== prevAutoSyncEnabled) {
        prevAutoSyncEnabled = nextEnabled
        if (nextEnabled) {
          resetSyncIssue('transientOnly')
        }
      }
    },
  )

  let prevWorkspaceId = options.activeWorkspaceId()
  createEffect(options.activeWorkspaceId, (currentId) => {
    if (prevWorkspaceId !== currentId) {
      prevWorkspaceId = currentId
      resetSyncIssue('all')
    }
  })

  // 全ワークスペースの未同期変更状態をバックグラウンド集計する
  createEffect(
    () => {
      const config = options.byosConfig()
      const wsList = options.workspaces()
      options.activeWorkspaceId()
      options.hasPendingChanges()
      options.revision()
      return { config, wsList }
    },
    ({ config, wsList }) => {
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
      return () => {
        cancelled = true
      }
    },
  )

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

  const isAutoSyncPolicyEligible = (
    allowTransientFailure: boolean,
  ): boolean => {
    if (!options.isByos() || !options.hasPendingChanges()) return false
    if (!isS3AutoSyncEligible(options.byosConfig())) return false
    if (!(options.autoSyncEnabled?.() ?? true)) return false
    const issue = syncIssue()
    if (issue.kind === 'pausedAuth' || issue.kind === 'conflict') return false
    if (!allowTransientFailure && issue.kind === 'transientFailure') {
      return false
    }
    return true
  }

  const canExecuteAutoPushNow = (guardOptions: {
    allowTransientFailure: boolean
    useLiveVisibility: boolean
    checkInFlight: boolean
  }): boolean => {
    if (!isAutoSyncPolicyEligible(guardOptions.allowTransientFailure)) {
      return false
    }
    const visible = guardOptions.useLiveVisibility
      ? document.visibilityState === 'visible'
      : isVisible()
    if (!visible || !isOnline()) return false
    if (guardOptions.checkInFlight && isPushInFlight) return false
    if (options.isSyncing?.()) return false
    if (options.isDeleteUndoActive?.() || options.isAnyModalOpen()) return false
    return true
  }

  // S3 書き込み可能設定かつオート Sync 有効時の 5 秒デバウンス自動 Push
  createEffect(
    () =>
      typeof window !== 'undefined' &&
      canExecuteAutoPushNow({
        allowTransientFailure: false,
        useLiveVisibility: false,
        checkInFlight: false,
      }),
    (eligible) => {
      if (!eligible) return

      const timer = window.setTimeout(() => {
        if (
          !canExecuteAutoPushNow({
            allowTransientFailure: false,
            useLiveVisibility: true,
            checkInFlight: true,
          })
        ) {
          return
        }
        void runPushWithConflictHandling({ isAutoSync: true })
      }, AUTO_PUSH_DEBOUNCE_MS)

      return () => window.clearTimeout(timer)
    },
  )

  // BYOS モード有効時の軽量定期ポーリング（30 秒周期）
  createEffect(
    () =>
      options.isByos() &&
      !options.isAnyModalOpen() &&
      typeof window !== 'undefined',
    (active) => {
      if (!active) return
      const timer = window.setInterval(() => {
        if (document.visibilityState !== 'visible') return
        if (!isOnline()) return
        if (isPushInFlight || options.isSyncing?.()) return
        if (options.hasPendingChanges()) {
          const canAutoPush =
            isS3AutoSyncEligible(options.byosConfig()) &&
            (options.autoSyncEnabled?.() ?? true) &&
            syncIssue().kind !== 'pausedAuth'

          if (canAutoPush) {
            // デバウンス発火時の取りこぼし救済と一時エラー後の再試行を兼ねて 30 秒ポーリングでも実行
            if (
              canExecuteAutoPushNow({
                allowTransientFailure: true,
                useLiveVisibility: true,
                checkInFlight: true,
              })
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
      return () => window.clearInterval(timer)
    },
  )

  // 未同期変更が解消されたらリモート更新警告・自動同期失敗状態を自動で取り除く
  createEffect(
    () => !options.isByos() || !options.hasPendingChanges(),
    (cleared) => {
      if (cleared) {
        options.resetDismissedNotification('remote-update')
        options.clearNotificationByKey('remote-update')
        resetSyncIssue('authAndTransient')
      }
    },
  )

  // 未同期変更がある状態でページを離脱しようとした場合の警告
  createEffect(
    () =>
      options.isByos() &&
      options.hasPendingChanges() &&
      typeof window !== 'undefined',
    (active) => {
      if (!active) return
      const handleBeforeUnload = (e: BeforeUnloadEvent) => {
        e.preventDefault()
        e.returnValue = ''
      }
      window.addEventListener('beforeunload', handleBeforeUnload)
      return () =>
        window.removeEventListener('beforeunload', handleBeforeUnload)
    },
  )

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
        setSyncIssue({
          kind: 'conflict',
          conflict: {
            remoteNotes: result.remoteNotes,
            remoteTags: result.remoteTags,
            remoteDecks: result.remoteDecks,
            remoteRevision: result.remoteRevision,
          },
        })
        return
      }
      if (result.status === 'committed') {
        resumeAutoSync()
      }
    } catch (e) {
      if (pushOptions?.isAutoSync) {
        if (e instanceof RemoteAuthError) {
          setSyncIssue({ kind: 'pausedAuth' })
        } else {
          setSyncIssue((prev) => ({
            kind: 'transientFailure',
            count: prev.kind === 'transientFailure' ? prev.count + 1 : 1,
          }))
        }
      }
      // その他のエラーメッセージは notesStore 側の error に設定される
    } finally {
      isPushInFlight = false
    }
  }

  const handleSyncNow = async () => {
    if (!options.isByos()) return
    clearSyncConflict()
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
    clearSyncConflict()
  }

  const handleResolveSyncForceOverwrite = async () => {
    clearSyncConflict()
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

  const isS3AutoSyncActive = createMemo(
    () =>
      isS3AutoSyncEligible(options.byosConfig()) &&
      (options.autoSyncEnabled?.() ?? true) &&
      !isAutoSyncPausedByAuthError(),
  )

  const activeIssueNotificationKey =
    createMemo<ActiveIssueNotificationKey | null>(() => {
      const issue = syncIssue()
      switch (issue.kind) {
        case 'conflict':
          return SYNC_CONFLICT_NOTIFICATION_KEY
        case 'pausedAuth':
          return S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY
        case 'transientFailure':
          if (issue.count >= AUTO_PUSH_TRANSIENT_NOTIFY_THRESHOLD) {
            return S3_AUTO_SYNC_TRANSIENT_NOTIFICATION_KEY
          }
          break
        case 'idle':
          break
      }
      if (
        options.isAuthenticated() &&
        options.hasPendingChanges() &&
        !isS3AutoSyncActive()
      ) {
        return PENDING_SYNC_NOTIFICATION_KEY
      }
      return null
    })

  // 同期異常状態（認証停止・一時エラー連続失敗・競合）および未同期変更をベル通知欄へ単一経路で同期する
  let displayedNotificationKey: ActiveIssueNotificationKey | null = null
  createEffect(
    () => {
      const nextKey = activeIssueNotificationKey()
      const locale = nextKey ? (options.locale?.() ?? DEFAULT_LOCALE) : null
      return { nextKey, locale }
    },
    ({ nextKey, locale }) => {
      if (displayedNotificationKey && displayedNotificationKey !== nextKey) {
        options.clearNotificationByKey(displayedNotificationKey)
      }
      displayedNotificationKey = nextKey
      if (!nextKey || !locale) return
      if (nextKey === PENDING_SYNC_NOTIFICATION_KEY) {
        options.pushPersistentNotification({
          key: PENDING_SYNC_NOTIFICATION_KEY,
          title: getLocalizedText(locale, {
            en: 'Unsynced changes',
            ja: '未同期の変更があります',
          }),
          message: getLocalizedText(locale, {
            en: 'Save your changes to remote storage or discard them.',
            ja: '変更をリモートストレージへ保存するか、破棄してください。',
          }),
          variant: 'warning',
          dismissible: false,
          alsoToast: false,
          actions: [
            {
              label: 'Save',
              variant: 'secondary',
              disabled: () => Boolean(options.isSyncing?.()),
              onClick: () => {
                void handleSyncNow()
              },
            },
            {
              label: 'Discard',
              variant: 'warning',
              disabled: () => Boolean(options.isSyncing?.()),
              onClick: () => {
                options.onRequestDiscardPendingChanges?.()
              },
            },
          ],
        })
        return
      }

      if (nextKey === S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY) {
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
        return
      }

      if (nextKey === S3_AUTO_SYNC_TRANSIENT_NOTIFICATION_KEY) {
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
        return
      }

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
    },
  )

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
