import { createSignal, onCleanup } from 'solid-js'
import {
  dismissToast,
  enqueueToast,
  MAX_VISIBLE_TOASTS,
  removeNotificationById,
  removeNotificationByKey,
  TOAST_DURATION_MS,
  upsertNotification,
  type PersistentNotification,
  type PersistentNotificationVariant,
  type ToastItem,
  type ToastVariant,
} from '../hooks/notificationUtils'

export interface PushPersistentNotificationOptions {
  key: string
  message: string
  variant: PersistentNotificationVariant
  /** 通知スタックへの新規追加・更新時にトーストも表示するか（既定: true） */
  alsoToast?: boolean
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

  const showToast = (message: string, variant: ToastVariant = 'success') => {
    const id = nextId('toast')
    const item: ToastItem = { id, message, variant }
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

    if (typeof window !== 'undefined') {
      const timer = window.setTimeout(() => {
        toastTimers.delete(id)
        setToasts((prev) => dismissToast(prev, id))
      }, TOAST_DURATION_MS[variant])
      toastTimers.set(id, timer)
    }
  }

  const pushPersistentNotification = ({
    key,
    message,
    variant,
    alsoToast = true,
  }: PushPersistentNotificationOptions) => {
    const candidate: PersistentNotification = {
      id: nextId('notif'),
      key,
      message,
      variant,
      createdAt: Date.now(),
    }
    const current = notifications()
    const { notifications: next, changed } = upsertNotification(
      current,
      candidate,
    )
    if (!changed) return
    setNotifications(next)
    if (alsoToast) {
      showToast(message, variant)
    }
  }

  const dismissNotificationById = (id: string) => {
    const current = notifications()
    const next = removeNotificationById(current, id)
    if (next.length === current.length) return
    setNotifications(next)
  }

  const clearNotificationByKey = (key: string) => {
    const current = notifications()
    const next = removeNotificationByKey(current, key)
    if (next.length === current.length) return
    setNotifications(next)
  }

  const clearAllNotifications = () => {
    if (notifications().length === 0) return
    setNotifications([])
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
