import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ByosConfig } from '../byos'
import type { TransactionResult } from '../repositories'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { Note, Tag, WorkspaceMeta } from '../types'
import type { PushPersistentNotificationOptions } from './useNotifications'
import { collectPendingWorkspaceIds } from './useWorkspaces'

const POLLING_INTERVAL_MS = 30_000

export interface SyncConflictState {
  remoteNotes: Note[]
  remoteTags: Tag[]
  remoteRevision: string | null
}

export interface UseByosSyncOptions {
  byosConfig: ByosConfig
  workspaces: WorkspaceMeta[]
  activeWorkspaceId: string
  snapshotStore: SnapshotStore
  isByos: boolean
  isAuthenticated: boolean
  isAnyModalOpen: boolean
  hasPendingChanges: boolean
  revision: string | null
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
 * コンフリクト状態と解決ハンドラを一元管理するフック。
 */
export function useByosSync({
  byosConfig,
  workspaces,
  activeWorkspaceId,
  snapshotStore,
  isByos,
  isAuthenticated,
  isAnyModalOpen,
  hasPendingChanges,
  revision,
  syncFromRemote,
  checkRemoteUpdate,
  pushPendingChanges,
  acceptRemoteConflict,
  pushPersistentNotification,
  clearNotificationByKey,
  isNotificationDismissed,
  resetDismissedNotification,
}: UseByosSyncOptions) {
  const [syncConflict, setSyncConflict] = useState<SyncConflictState | null>(
    null,
  )
  const [storedPendingWorkspaceIds, setStoredPendingWorkspaceIds] = useState<
    string[]
  >([])

  // ワークスペース切替時は前ワークスペースのコンフリクト状態をリセットする
  const prevWorkspaceIdRef = useRef(activeWorkspaceId)
  useEffect(() => {
    if (prevWorkspaceIdRef.current !== activeWorkspaceId) {
      prevWorkspaceIdRef.current = activeWorkspaceId
      setSyncConflict(null)
    }
  }, [activeWorkspaceId])

  // 全ワークスペースの未同期変更状態をバックグラウンド集計する
  useEffect(() => {
    if (byosConfig.mode !== 'remote') {
      setStoredPendingWorkspaceIds([])
      return
    }
    let cancelled = false
    void collectPendingWorkspaceIds(workspaces, byosConfig, snapshotStore).then(
      (ids) => {
        if (!cancelled) {
          setStoredPendingWorkspaceIds(ids)
        }
      },
    )
    return () => {
      cancelled = true
    }
  }, [
    workspaces,
    byosConfig,
    snapshotStore,
    activeWorkspaceId,
    hasPendingChanges,
    revision,
  ])

  const pendingWorkspaceIds = useMemo(() => {
    if (byosConfig.mode !== 'remote') return []
    const set = new Set(storedPendingWorkspaceIds)
    if (hasPendingChanges) {
      set.add(activeWorkspaceId)
    } else {
      set.delete(activeWorkspaceId)
    }
    return Array.from(set)
  }, [
    byosConfig.mode,
    storedPendingWorkspaceIds,
    hasPendingChanges,
    activeWorkspaceId,
  ])

  // BYOS モード有効時の軽量定期ポーリング（変更待ち時は読み取り専用チェックのみ実行）
  useEffect(() => {
    if (!isByos || isAnyModalOpen) return
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      if (typeof navigator !== 'undefined' && !navigator.onLine) return
      if (hasPendingChanges) {
        void checkRemoteUpdate().then((hasUpdate) => {
          if (!hasUpdate) return
          if (isNotificationDismissed('remote-update')) {
            return
          }
          pushPersistentNotification({
            key: 'remote-update',
            message:
              'リモートに新しい更新があります。現在のローカル変更を保存または破棄してから最新状態を確認してください。',
            variant: 'warning',
          })
        })
        return
      }
      void syncFromRemote(false, { silent: true })
    }, POLLING_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [
    isByos,
    hasPendingChanges,
    isAnyModalOpen,
    syncFromRemote,
    checkRemoteUpdate,
    pushPersistentNotification,
    isNotificationDismissed,
  ])

  // 未同期変更が解消されたらリモート更新警告を自動で取り除く
  useEffect(() => {
    if (!isByos || !hasPendingChanges) {
      resetDismissedNotification('remote-update')
      clearNotificationByKey('remote-update')
    }
  }, [
    isByos,
    hasPendingChanges,
    clearNotificationByKey,
    resetDismissedNotification,
  ])

  // 未同期変更がある状態でページを離脱しようとした場合の警告
  useEffect(() => {
    if (!isByos || !hasPendingChanges) return
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isByos, hasPendingChanges])

  const runPushWithConflictHandling = useCallback(
    async (options?: { forceOverwrite?: boolean }) => {
      try {
        const result = await pushPendingChanges(options)
        if (result.status === 'conflict') {
          setSyncConflict({
            remoteNotes: result.remoteNotes,
            remoteTags: result.remoteTags,
            remoteRevision: result.remoteRevision,
          })
        }
      } catch {
        // エラーメッセージは useNotes 側の error に設定される
      }
    },
    [pushPendingChanges],
  )

  const handleSyncNow = useCallback(async () => {
    if (!isByos) return
    setSyncConflict(null)
    if (isAuthenticated && hasPendingChanges) {
      await runPushWithConflictHandling()
      return
    }
    await syncFromRemote(false)
  }, [
    isByos,
    isAuthenticated,
    hasPendingChanges,
    runPushWithConflictHandling,
    syncFromRemote,
  ])

  const handleResolveSyncAcceptRemote = useCallback(async () => {
    if (!syncConflict) return
    await acceptRemoteConflict(
      syncConflict.remoteNotes,
      syncConflict.remoteTags,
      syncConflict.remoteRevision,
    )
    setSyncConflict(null)
  }, [acceptRemoteConflict, syncConflict])

  const handleResolveSyncForceOverwrite = useCallback(async () => {
    setSyncConflict(null)
    await runPushWithConflictHandling({ forceOverwrite: true })
  }, [runPushWithConflictHandling])

  return {
    syncConflict,
    pendingWorkspaceIds,
    handleSyncNow,
    handleResolveSyncAcceptRemote,
    handleResolveSyncForceOverwrite,
  }
}
