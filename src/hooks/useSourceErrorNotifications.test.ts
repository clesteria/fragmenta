import { describe, expect, it, vi } from 'vitest'
import type { PersistentNotification } from './notificationUtils'
import {
  dismissAllNotifications,
  dismissSingleNotification,
  syncSourceNotification,
  type ErrorNotificationSource,
} from './useSourceErrorNotifications'

function createNotification(
  id: string,
  key: string,
  message: string,
): PersistentNotification {
  return {
    id,
    key,
    message,
    variant: 'error',
    createdAt: 1000,
  }
}

describe('useSourceErrorNotifications helpers', () => {
  it('同一エラーメッセージが抑止中の場合は再通知せず、エラー解消時に抑止をリセットする', () => {
    const dismissedMessages: Record<string, string | null> = {}
    const pushPersistentNotification = vi.fn()
    const clearNotificationByKey = vi.fn()
    const actions = { pushPersistentNotification, clearNotificationByKey }

    // 初回エラーは通知される
    syncSourceNotification(
      { key: 'sync', message: '同期失敗' },
      dismissedMessages,
      actions,
    )
    expect(pushPersistentNotification).toHaveBeenCalledTimes(1)
    expect(pushPersistentNotification).toHaveBeenLastCalledWith({
      key: 'sync',
      message: '同期失敗',
      variant: 'error',
    })

    // ユーザーが閉じて同一メッセージが抑止されている間は再通知しない
    dismissedMessages.sync = '同期失敗'
    syncSourceNotification(
      { key: 'sync', message: '同期失敗' },
      dismissedMessages,
      actions,
    )
    expect(pushPersistentNotification).toHaveBeenCalledTimes(1)

    // 別のメッセージに変わったら再通知される
    syncSourceNotification(
      { key: 'sync', message: '別のエラー' },
      dismissedMessages,
      actions,
    )
    expect(pushPersistentNotification).toHaveBeenCalledTimes(2)

    // エラー解消時は通知クリアと抑止リセットが行われる
    syncSourceNotification(
      { key: 'sync', message: null },
      dismissedMessages,
      actions,
    )
    expect(clearNotificationByKey).toHaveBeenCalledWith('sync')
    expect(dismissedMessages.sync).toBeNull()

    // リセット後に同じエラーが再発したら再度通知される
    syncSourceNotification(
      { key: 'sync', message: '同期失敗' },
      dismissedMessages,
      actions,
    )
    expect(pushPersistentNotification).toHaveBeenCalledTimes(3)
  })

  it('手動削除時に該当キーを抑止登録し onDismiss コールバックを呼ぶ', () => {
    const dismissedMessages: Record<string, string | null> = {}
    const onAuthDismiss = vi.fn()
    const dismissNotificationById = vi.fn()
    const sources: ErrorNotificationSource[] = [
      { key: 'auth', message: '認証エラー', onDismiss: onAuthDismiss },
      { key: 'workspace', message: 'WSエラー' },
    ]
    const notifications = [
      createNotification('n1', 'auth', '認証エラー'),
      createNotification('n2', 'workspace', 'WSエラー'),
    ]

    dismissSingleNotification(
      'n1',
      notifications,
      dismissedMessages,
      sources,
      dismissNotificationById,
    )

    expect(dismissedMessages.auth).toBe('認証エラー')
    expect(onAuthDismiss).toHaveBeenCalledTimes(1)
    expect(dismissNotificationById).toHaveBeenCalledWith('n1')
    expect(dismissedMessages.workspace).toBeUndefined()
  })

  it('全削除時に全通知を抑止登録し各 onDismiss コールバックを呼ぶ', () => {
    const dismissedMessages: Record<string, string | null> = {}
    const onAuthDismiss = vi.fn()
    const clearAllNotifications = vi.fn()
    const sources: ErrorNotificationSource[] = [
      { key: 'auth', message: '認証エラー', onDismiss: onAuthDismiss },
      { key: 'sync', message: '同期エラー' },
    ]
    const notifications = [
      createNotification('n1', 'auth', '認証エラー'),
      createNotification('n2', 'sync', '同期エラー'),
    ]

    dismissAllNotifications(
      notifications,
      dismissedMessages,
      sources,
      clearAllNotifications,
    )

    expect(dismissedMessages).toEqual({
      auth: '認証エラー',
      sync: '同期エラー',
    })
    expect(onAuthDismiss).toHaveBeenCalledTimes(1)
    expect(clearAllNotifications).toHaveBeenCalledTimes(1)
  })

  it('dismissible=false の通知は個別・全削除いずれでも抑止登録されない', () => {
    const dismissedMessages: Record<string, string | null> = {}
    const dismissNotificationById = vi.fn()
    const clearAllNotifications = vi.fn()
    const locked: PersistentNotification = {
      ...createNotification('n-lock', 'sync-conflict', '競合中'),
      dismissible: false,
    }
    const normal = createNotification('n-norm', 'sync', '通常エラー')

    dismissSingleNotification(
      'n-lock',
      [locked, normal],
      dismissedMessages,
      [],
      dismissNotificationById,
    )
    expect(dismissedMessages['sync-conflict']).toBeUndefined()
    expect(dismissNotificationById).not.toHaveBeenCalled()

    dismissAllNotifications(
      [locked, normal],
      dismissedMessages,
      [],
      clearAllNotifications,
    )
    expect(dismissedMessages).toEqual({ sync: '通常エラー' })
    expect(clearAllNotifications).toHaveBeenCalledTimes(1)
  })
})
