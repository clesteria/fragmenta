export type ToastVariant = 'success' | 'warning' | 'error'

export interface ToastItem {
  id: string
  message: string
  variant: ToastVariant
  /** false の場合は自動消去タイマーを登録せず、手動閉じまたは上限押し出しまで残す（既定: true） */
  autoDismiss?: boolean
}

export interface ShowToastOptions {
  /** false の場合は自動消去せず、閉じるボタン押下まで表示する（既定: true） */
  autoDismiss?: boolean
}

export interface ToastPresentation {
  /** 自動消去タイマーを登録するか */
  autoDismiss: boolean
  /** 閉じるボタン（×）を表示し手動閉じを許可するか */
  dismissible: boolean
  /** 本体へ pointer-events-auto を付与するか */
  pointerEventsAuto: boolean
  /** 支援技術へ通知する ARIA role */
  role: 'alert' | 'status'
}

/**
 * トーストの種別と autoDismiss 指定から表示・操作仕様を導出する。
 */
export function getToastPresentation(
  toast: Pick<ToastItem, 'variant' | 'autoDismiss'>,
): ToastPresentation {
  const autoDismiss = toast.autoDismiss !== false
  const dismissible = toast.variant !== 'success' || !autoDismiss
  return {
    autoDismiss,
    dismissible,
    pointerEventsAuto: dismissible,
    role: toast.variant === 'error' ? 'alert' : 'status',
  }
}

export type PersistentNotificationVariant = 'warning' | 'error'

export interface NotificationAction {
  label: string
  variant?: 'primary' | 'secondary' | 'danger-soft' | 'warning'
  disabled?: boolean | (() => boolean)
  onClick: () => void
}

export interface PersistentNotification {
  id: string
  key: string
  /** 見出しまたはサマリ（省略時は message のみを表示） */
  title?: string
  message: string
  variant: PersistentNotificationVariant
  createdAt: number
  /** false の場合は個別 Dismiss および Clear all の対象外（既定: true） */
  dismissible?: boolean
  /** ベル通知欄内に表示する解決アクションボタン */
  actions?: NotificationAction[]
}

export const MAX_VISIBLE_TOASTS = 3

export const TOAST_DURATION_MS: Record<ToastVariant, number> = {
  success: 2200,
  warning: 5500,
  error: 5500,
}

/**
 * データ修復警告メッセージから内容ベースの決定論的な通知キーを生成する。
 * 同一メッセージは同一キーで重複排除し、異なるメッセージは別件として保持する。
 */
export function buildRepairWarningNotificationKey(message: string): string {
  // FNV-1a 32bit ハッシュで同期・依存なし・決定論的な識別子を生成する
  let hash = 0x811c9dc5
  for (let i = 0; i < message.length; i += 1) {
    hash ^= message.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return `repair-warning:${(hash >>> 0).toString(16).padStart(8, '0')}`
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

function areActionsEqual(
  a?: readonly NotificationAction[],
  b?: readonly NotificationAction[],
): boolean {
  const listA = a ?? []
  const listB = b ?? []
  if (listA.length !== listB.length) return false
  return listA.every(
    (item, idx) =>
      item.label === listB[idx].label &&
      (item.variant ?? 'secondary') === (listB[idx].variant ?? 'secondary'),
  )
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
    existing.title === next.title &&
    existing.message === next.message &&
    existing.variant === next.variant &&
    (existing.dismissible ?? true) === (next.dismissible ?? true) &&
    areActionsEqual(existing.actions, next.actions)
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
 * 指定 ID の通知を取り除く（dismissible === false の通知は除外しない）。
 */
export function removeNotificationById(
  current: PersistentNotification[],
  id: string,
): PersistentNotification[] {
  return current.filter((item) => item.id !== id || item.dismissible === false)
}

/**
 * 消去可能な通知のみをすべて取り除く（dismissible === false の通知は保持する）。
 */
export function clearDismissibleNotifications(
  current: PersistentNotification[],
): PersistentNotification[] {
  return current.filter((item) => item.dismissible === false)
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
