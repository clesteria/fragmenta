import { createEffect, type Accessor } from 'solid-js'
import type { PersistentNotification } from '../hooks/notificationUtils'
import {
  dismissAllNotifications,
  dismissSingleNotification,
  syncSourceNotification,
  type ErrorNotificationSource,
} from '../hooks/useSourceErrorNotifications'
import type { PushPersistentNotificationOptions } from './notificationsStore'

export interface CreateSourceErrorNotificationsOptions {
  sources: Accessor<readonly ErrorNotificationSource[]>
  notifications: Accessor<readonly PersistentNotification[]>
  pushPersistentNotification: (opts: PushPersistentNotificationOptions) => void
  dismissNotificationById: (id: string) => void
  clearNotificationByKey: (key: string) => void
  clearAllNotifications: () => void
}

/**
 * 複数ソースのエラー状態を常駐通知へ同期し、手動で閉じた同一メッセージの重複再通知抑止と解除連携を管理する。
 */
export function createSourceErrorNotifications(
  options: CreateSourceErrorNotificationsOptions,
) {
  const dismissedMessages: Record<string, string | null> = {}

  createEffect(options.sources, (sources) => {
    const actions = {
      pushPersistentNotification: options.pushPersistentNotification,
      clearNotificationByKey: options.clearNotificationByKey,
    }
    for (const source of sources) {
      syncSourceNotification(source, dismissedMessages, actions)
    }
  })

  const handleDismissNotification = (id: string) => {
    dismissSingleNotification(
      id,
      options.notifications(),
      dismissedMessages,
      options.sources(),
      options.dismissNotificationById,
    )
  }

  const handleClearAllNotifications = () => {
    dismissAllNotifications(
      options.notifications(),
      dismissedMessages,
      options.sources(),
      options.clearAllNotifications,
    )
  }

  const isNotificationDismissed = (key: string): boolean => {
    return Boolean(dismissedMessages[key])
  }

  const resetDismissedNotification = (key: string) => {
    dismissedMessages[key] = null
  }

  return {
    handleDismissNotification,
    handleClearAllNotifications,
    isNotificationDismissed,
    resetDismissedNotification,
  }
}
