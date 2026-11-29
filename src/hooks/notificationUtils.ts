export type ToastVariant = 'success' | 'warning' | 'error'

export interface ToastItem {
  id: string
  message: string
  variant: ToastVariant
}

export type PersistentNotificationVariant = 'warning' | 'error'

export interface PersistentNotification {
  id: string
  key: string
  message: string
  variant: PersistentNotificationVariant
  createdAt: number
}

export const MAX_VISIBLE_TOASTS = 3

export const TOAST_DURATION_MS: Record<ToastVariant, number> = {
  success: 2200,
  warning: 5500,
  error: 5500,
}

/**
 * 新しいトーストを末尾に追加し、同時表示上限を超える場合は古いものから取り除く。
 */
export function enqueueToast(
  current: ToastItem[],
  next: ToastItem,
  maxVisible: number = MAX_VISIBLE_TOASTS,
): ToastItem[] {
  const updated = [...current, next]
  if (updated.length <= maxVisible) {
    return updated
  }
  return updated.slice(updated.length - maxVisible)
}

/**
 * 指定 ID のトーストを取り除く。
 */
export function dismissToast(current: ToastItem[], id: string): ToastItem[] {
  return current.filter((item) => item.id !== id)
}

export interface UpsertNotificationResult {
  notifications: PersistentNotification[]
  /** 新規追加または内容が変化した場合 true（トースト連動のトリガー判定に利用） */
  changed: boolean
}

/**
 * 同一キーの通知があれば内容変更時のみ更新し、なければ先頭（新しい順）に追加する。
 */
export function upsertNotification(
  current: PersistentNotification[],
  next: PersistentNotification,
): UpsertNotificationResult {
  const existingIndex = current.findIndex((item) => item.key === next.key)
  if (existingIndex === -1) {
    return {
      notifications: [next, ...current],
      changed: true,
    }
  }

  const existing = current[existingIndex]
  if (
    existing.message === next.message &&
    existing.variant === next.variant
  ) {
    return {
      notifications: current,
      changed: false,
    }
  }

  const rest = current.filter((_, index) => index !== existingIndex)
  return {
    notifications: [next, ...rest],
    changed: true,
  }
}

/**
 * 指定 ID の通知を取り除く。
 */
export function removeNotificationById(
  current: PersistentNotification[],
  id: string,
): PersistentNotification[] {
  return current.filter((item) => item.id !== id)
}

/**
 * 指定キーに一致する通知を取り除く（原因の自動解消時に使用）。
 */
export function removeNotificationByKey(
  current: PersistentNotification[],
  key: string,
): PersistentNotification[] {
  return current.filter((item) => item.key !== key)
}
