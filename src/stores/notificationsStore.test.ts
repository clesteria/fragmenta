import { createRoot, flush, onSettled } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'
import { createNotificationsStore } from './notificationsStore'

describe('createNotificationsStore', () => {
  it('title/toastMessage が指定された場合はトーストに短い文面を表示し、ベル通知欄には詳細とアクションを保持する', () => {
    let disposeFn = () => {}
    try {
      const onResolve = vi.fn()

      const store = createRoot((dispose) => {
        disposeFn = dispose
        return createNotificationsStore()
      })

      store.pushPersistentNotification({
        key: 'sync-conflict',
        title: 'データが更新されています',
        message: '最新データを読み込むか、ローカルで上書きしてください。',
        variant: 'warning',
        dismissible: false,
        alsoToast: true,
        actions: [
          { label: 'Load latest', variant: 'secondary', onClick: onResolve },
        ],
      })
      flush()

      expect(store.toasts()).toHaveLength(1)
      expect(store.toasts()[0].message).toBe('データが更新されています')
      expect(store.notifications()).toHaveLength(1)
      expect(store.notifications()[0]).toMatchObject({
        key: 'sync-conflict',
        title: 'データが更新されています',
        message: '最新データを読み込むか、ローカルで上書きしてください。',
        dismissible: false,
      })
      expect(store.notifications()[0].actions).toHaveLength(1)

      store.pushPersistentNotification({
        key: 'custom-toast',
        title: 'タイトル',
        toastMessage: 'カスタムサマリ',
        message: '詳細本文',
        variant: 'error',
      })
      flush()
      expect(store.toasts()[1].message).toBe('カスタムサマリ')
    } finally {
      disposeFn?.()
    }
  })

  it('dismissible=false の通知は Dismiss / Clear all で消去されず、clearNotificationByKey で自動削除される', () => {
    let disposeFn = () => {}
    try {
      const store = createRoot((dispose) => {
        disposeFn = dispose
        return createNotificationsStore()
      })

      store.pushPersistentNotification({
        key: 'sync-conflict',
        title: '競合',
        message: '解消が必要です',
        variant: 'warning',
        dismissible: false,
        alsoToast: false,
      })
      store.pushPersistentNotification({
        key: 'normal-error',
        message: '通常のエラー',
        variant: 'error',
        alsoToast: false,
      })
      flush()

      const conflictId = store
        .notifications()
        .find((item) => item.key === 'sync-conflict')!.id

      // 個別 Dismiss では消去不可通知は残る
      store.dismissNotificationById(conflictId)
      flush()
      expect(store.notifications().map((n) => n.key)).toContain('sync-conflict')

      // Clear all でも消去可能通知のみ消え、消去不可通知は残る
      store.clearAllNotifications()
      flush()
      expect(store.notifications().map((n) => n.key)).toEqual(['sync-conflict'])

      // 状態解消時のキー指定クリアでは削除される
      store.clearNotificationByKey('sync-conflict')
      flush()
      expect(store.notifications()).toEqual([])
    } finally {
      disposeFn?.()
    }
  })

  it('createRoot 内の onSettled から pushPersistentNotification を呼んでも owned scope 書き込みエラーにならず通知・トーストへ反映される', () => {
    let disposeFn = () => {}
    try {
      const store = createRoot((dispose) => {
        disposeFn = dispose
        const created = createNotificationsStore()
        onSettled(() => {
          created.pushPersistentNotification({
            key: 'demo-environment',
            title: 'This is a demo environment',
            message: 'Demo notice message',
            variant: 'warning',
            alsoToast: true,
            dismissible: true,
          })
        })
        return created
      })
      flush()

      expect(store.notifications()).toHaveLength(1)
      expect(store.notifications()[0]).toMatchObject({
        key: 'demo-environment',
        title: 'This is a demo environment',
        message: 'Demo notice message',
        variant: 'warning',
      })
      expect(store.toasts()).toHaveLength(1)
      expect(store.toasts()[0]).toMatchObject({
        message: 'This is a demo environment',
        variant: 'warning',
      })
    } finally {
      disposeFn?.()
    }
  })
})
