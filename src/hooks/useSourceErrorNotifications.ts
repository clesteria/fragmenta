import { useCallback, useEffect, useRef } from 'react'
import type { PersistentNotification } from './notificationUtils'
import type { PushPersistentNotificationOptions } from './useNotifications'

export interface ErrorNotificationSource {
  key: string
  message: string | null
  /** ユーザーが通知を手動で閉じた・全削除した際に呼ばれるコールバック */
  onDismiss?: () => void
}

export interface SyncSourceNotificationActions {
  pushPersistentNotification: (opts: PushPersistentNotificationOptions) => void
  clearNotificationByKey: (key: string) => void
}

/**
 * 単一のエラーソース状態を常駐通知および抑止レコードと同期する。
 * エラーが解消された場合は抑止レコードをリセットして通知を除去し、
 * 既にユーザーが閉じた同一メッセージは再通知を抑止する。
 */
export function syncSourceNotification(
  source: Pick<ErrorNotificationSource, 'key' | 'message'>,
  dismissedMessages: Record<string, string | null>,
  actions: SyncSourceNotificationActions,
): void {
  if (!source.message) {
    dismissedMessages[source.key] = null
    actions.clearNotificationByKey(source.key)
    return
  }
  if (dismissedMessages[source.key] === source.message) {
    return
  }
  actions.pushPersistentNotification({
    key: source.key,
    message: source.message,
    variant: 'error',
  })
}

/**
 * 指定 ID の通知を閉じ、同一メッセージの再表示抑止とソース側のクリア連携を実行する。
 */
export function dismissSingleNotification(
  id: string,
  notifications: readonly PersistentNotification[],
  dismissedMessages: Record<string, string | null>,
  sources: readonly ErrorNotificationSource[],
  dismissNotificationById: (id: string) => void,
): void {
  const target = notifications.find((item) => item.id === id)
  if (target) {
    dismissedMessages[target.key] = target.message
    const source = sources.find((s) => s.key === target.key)
    source?.onDismiss?.()
  }
  dismissNotificationById(id)
}

/**
 * 現在の常駐通知をすべて閉じ、各通知の再表示抑止とソース側のクリア連携を実行する。
 */
export function dismissAllNotifications(
  notifications: readonly PersistentNotification[],
  dismissedMessages: Record<string, string | null>,
  sources: readonly ErrorNotificationSource[],
  clearAllNotifications: () => void,
): void {
  for (const item of notifications) {
    dismissedMessages[item.key] = item.message
    const source = sources.find((s) => s.key === item.key)
    source?.onDismiss?.()
  }
  clearAllNotifications()
}

export interface UseSourceErrorNotificationsOptions {
  sources: readonly ErrorNotificationSource[]
  notifications: readonly PersistentNotification[]
  pushPersistentNotification: (opts: PushPersistentNotificationOptions) => void
  dismissNotificationById: (id: string) => void
  clearNotificationByKey: (key: string) => void
  clearAllNotifications: () => void
}

/**
 * 複数ソース（auth / workspace / sync 等）のエラー状態を常駐通知へ同期し、
 * 手動で閉じた同一メッセージの重複再通知抑止と解除連携を管理するフック。
 */
export function useSourceErrorNotifications({
  sources,
  notifications,
  pushPersistentNotification,
  dismissNotificationById,
  clearNotificationByKey,
  clearAllNotifications,
}: UseSourceErrorNotificationsOptions) {
  const dismissedMessagesRef = useRef<Record<string, string | null>>({})

  useEffect(() => {
    for (const source of sources) {
      syncSourceNotification(source, dismissedMessagesRef.current, {
        pushPersistentNotification,
        clearNotificationByKey,
      })
    }
  }, [sources, pushPersistentNotification, clearNotificationByKey])

  const handleDismissNotification = useCallback(
    (id: string) => {
      dismissSingleNotification(
        id,
        notifications,
        dismissedMessagesRef.current,
        sources,
        dismissNotificationById,
      )
    },
    [dismissNotificationById, notifications, sources],
  )

  const handleClearAllNotifications = useCallback(() => {
    dismissAllNotifications(
      notifications,
      dismissedMessagesRef.current,
      sources,
      clearAllNotifications,
    )
  }, [clearAllNotifications, notifications, sources])

  const isNotificationDismissed = useCallback((key: string): boolean => {
    const dismissed = dismissedMessagesRef.current[key]
    return dismissed !== null && dismissed !== undefined
  }, [])

  const resetDismissedNotification = useCallback((key: string) => {
    dismissedMessagesRef.current[key] = null
  }, [])

  return {
    handleDismissNotification,
    handleClearAllNotifications,
    isNotificationDismissed,
    resetDismissedNotification,
  }
}
