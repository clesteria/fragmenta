import { createSignal, onCleanup } from 'solid-js'
import {
  clearDismissibleNotifications,
  dismissToast,
  enqueueToast,
  getToastPresentation,
  MAX_VISIBLE_TOASTS,
  removeNotificationById,
  removeNotificationByKey,
  TOAST_DURATION_MS,
  upsertNotification,
  type NotificationAction,
  type PersistentNotification,
  type PersistentNotificationVariant,
  type ShowToastOptions,
  type ToastItem,
  type ToastVariant,
} from '../hooks/notificationUtils'

export interface PushPersistentNotificationOptions {
  key: string
  /** 見出しまたはサマリ（省略時は message のみを表示） */
  title?: string
  message: string
  variant: PersistentNotificationVariant
  /** 通知スタックへの新規追加・更新時にトーストも表示するか（既定: true） */
  alsoToast?: boolean
  /** トーストに表示する短い文面（省略時は title ?? message） */
  toastMessage?: string
  /** 同一キー・同一内容の再通知（changed === false）でもトーストを再表示するか（既定: false） */
  repeatToastOnUnchanged?: boolean
  /** false の場合は個別 Dismiss および Clear all で消去不可（既定: true） */
  dismissible?: boolean
  /** ベル通知欄内に表示する解決アクションボタン */
  actions?: NotificationAction[]
}

/**
 * 一時トースト（最大 3 件）と通知ベル用常駐スタックを一元管理するストア。
 */
export function createNotificationsStore() {
  const [toasts, setToasts] = createSignal<ToastItem[]>([])
  const [notifications, setNotifications] = createSignal<
    PersistentNotification[]
  >([])
  const toastTimers = new Map<string, number>()
  let sequence = 0

  const nextId = (prefix: string) => {
    sequence += 1
    return `${prefix}-${Date.now()}-${sequence}`
  }

  const clearToastTimer = (id: string) => {
    const timer = toastTimers.get(id)
    if (timer !== undefined) {
      window.clearTimeout(timer)
      toastTimers.delete(id)
    }
  }

  onCleanup(() => {
    for (const timer of toastTimers.values()) {
      window.clearTimeout(timer)
    }
    toastTimers.clear()
  })

  const dismissToastById = (id: string) => {
    clearToastTimer(id)
    setToasts((prev) => dismissToast(prev, id))
  }

  const showToast = (
    message: string,
    variant: ToastVariant = 'success',
    options?: ShowToastOptions,
  ) => {
    const id = nextId('toast')
    const item: ToastItem = {
      id,
      message,
      variant,
      ...(options?.autoDismiss === false ? { autoDismiss: false } : {}),
    }
    const { autoDismiss } = getToastPresentation(item)
    setToasts((prev) => {
      const next = enqueueToast(prev, item, MAX_VISIBLE_TOASTS)
      const activeIds = new Set(next.map((t) => t.id))
      for (const old of prev) {
        if (!activeIds.has(old.id)) {
          clearToastTimer(old.id)
        }
      }
      return next
    })

    if (typeof window !== 'undefined' && autoDismiss) {
      const timer = window.setTimeout(() => {
        toastTimers.delete(id)
        setToasts((prev) => dismissToast(prev, id))
      }, TOAST_DURATION_MS[variant])
      toastTimers.set(id, timer)
    }
  }

  const pushPersistentNotification = ({
    key,
    title,
    message,
    variant,
    alsoToast = true,
    toastMessage,
    repeatToastOnUnchanged = false,
    dismissible = true,
    actions,
  }: PushPersistentNotificationOptions) => {
    const candidate: PersistentNotification = {
      id: nextId('notif'),
      key,
      ...(title !== undefined ? { title } : {}),
      message,
      variant,
      createdAt: Date.now(),
      ...(dismissible ? {} : { dismissible: false }),
      ...(actions && actions.length > 0 ? { actions } : {}),
    }
    let didChange = false
    setNotifications((current) => {
      const { notifications: next, changed } = upsertNotification(
        current,
        candidate,
      )
      if (!changed) return current
      didChange = true
      return next
    })
    if ((didChange || repeatToastOnUnchanged) && alsoToast) {
      showToast(toastMessage ?? title ?? message, variant)
    }
  }

  const dismissNotificationById = (id: string) => {
    setNotifications((current) => {
      const next = removeNotificationById(current, id)
      return next.length === current.length ? current : next
    })
  }

  const clearNotificationByKey = (key: string) => {
    setNotifications((current) => {
      const next = removeNotificationByKey(current, key)
      return next.length === current.length ? current : next
    })
  }

  const clearAllNotifications = () => {
    setNotifications((current) => {
      if (current.length === 0) return current
      const next = clearDismissibleNotifications(current)
      return next.length === current.length ? current : next
    })
  }

  return {
    toasts,
    notifications,
    showToast,
    dismissToastById,
    pushPersistentNotification,
    dismissNotificationById,
    clearNotificationByKey,
    clearAllNotifications,
  }
}

export type NotificationsStore = ReturnType<typeof createNotificationsStore>
