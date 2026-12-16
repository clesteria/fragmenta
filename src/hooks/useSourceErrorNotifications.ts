import type { PushPersistentNotificationOptions } from '../stores/notificationsStore'
import type { PersistentNotification } from './notificationUtils'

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

export function dismissSingleNotification(
  id: string,
  notifications: readonly PersistentNotification[],
  dismissedMessages: Record<string, string | null>,
  sources: readonly ErrorNotificationSource[],
  dismissNotificationById: (id: string) => void,
): void {
  const target = notifications.find((item) => item.id === id)
  if (target) {
    if (target.dismissible === false) return
    dismissedMessages[target.key] = target.message
    const source = sources.find((s) => s.key === target.key)
    source?.onDismiss?.()
  }
  dismissNotificationById(id)
}

export function dismissAllNotifications(
  notifications: readonly PersistentNotification[],
  dismissedMessages: Record<string, string | null>,
  sources: readonly ErrorNotificationSource[],
  clearAllNotifications: () => void,
): void {
  for (const item of notifications) {
    if (item.dismissible === false) continue
    dismissedMessages[item.key] = item.message
    const source = sources.find((s) => s.key === item.key)
    source?.onDismiss?.()
  }
  clearAllNotifications()
}
