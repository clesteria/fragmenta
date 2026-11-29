import { useCallback, useEffect, useRef, useState } from 'react'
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
} from './notificationUtils'

export interface PushPersistentNotificationOptions {
  key: string
  message: string
  variant: PersistentNotificationVariant
  /** 通知スタックへの新規追加・更新時にトーストも表示するか（既定: true） */
  alsoToast?: boolean
}

/**
 * 一時トースト（最大 3 件）と通知ベル用常駐スタックを一元管理するフック。
 */
export function useNotifications() {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [notifications, setNotifications] = useState<PersistentNotification[]>([])
  const notificationsRef = useRef<PersistentNotification[]>([])
  const toastTimersRef = useRef<Map<string, number>>(new Map())
  const sequenceRef = useRef(0)

  const nextId = useCallback((prefix: string) => {
    sequenceRef.current += 1
    return `${prefix}-${Date.now()}-${sequenceRef.current}`
  }, [])

  const clearToastTimer = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id)
    if (timer !== undefined) {
      window.clearTimeout(timer)
      toastTimersRef.current.delete(id)
    }
  }, [])

  useEffect(() => {
    const timers = toastTimersRef.current
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer)
      }
      timers.clear()
    }
  }, [])

  const dismissToastById = useCallback(
    (id: string) => {
      clearToastTimer(id)
      setToasts((prev) => dismissToast(prev, id))
    },
    [clearToastTimer],
  )

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'success') => {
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

      const timer = window.setTimeout(() => {
        toastTimersRef.current.delete(id)
        setToasts((prev) => dismissToast(prev, id))
      }, TOAST_DURATION_MS[variant])
      toastTimersRef.current.set(id, timer)
    },
    [clearToastTimer, nextId],
  )

  const pushPersistentNotification = useCallback(
    ({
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
      const { notifications: next, changed } = upsertNotification(
        notificationsRef.current,
        candidate,
      )
      if (!changed) return
      notificationsRef.current = next
      setNotifications(next)
      if (alsoToast) {
        showToast(message, variant)
      }
    },
    [nextId, showToast],
  )

  const dismissNotificationById = useCallback((id: string) => {
    const next = removeNotificationById(notificationsRef.current, id)
    if (next.length === notificationsRef.current.length) return
    notificationsRef.current = next
    setNotifications(next)
  }, [])

  const clearNotificationByKey = useCallback((key: string) => {
    const next = removeNotificationByKey(notificationsRef.current, key)
    if (next.length === notificationsRef.current.length) return
    notificationsRef.current = next
    setNotifications(next)
  }, [])

  const clearAllNotifications = useCallback(() => {
    if (notificationsRef.current.length === 0) return
    notificationsRef.current = []
    setNotifications([])
  }, [])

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
