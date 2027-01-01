import { createRoot, flush, onSettled } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TOAST_DURATION_MS } from '../hooks/notificationUtils'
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

  it('repeatToastOnUnchanged: true の場合は同一キー・同一内容の再通知でベル通知を増やさずトーストのみ再表示し、既定(false)では再表示しない', () => {
    let disposeFn = () => {}
    try {
      const store = createRoot((dispose) => {
        disposeFn = dispose
        return createNotificationsStore()
      })

      // 既定（repeatToastOnUnchanged: false）
      store.pushPersistentNotification({
        key: 'sync-error',
        message: '同期失敗',
        variant: 'error',
      })
      flush()
      expect(store.notifications()).toHaveLength(1)
      expect(store.toasts()).toHaveLength(1)

      store.dismissToastById(store.toasts()[0].id)
      store.pushPersistentNotification({
        key: 'sync-error',
        message: '同期失敗',
        variant: 'error',
      })
      flush()
      expect(store.notifications()).toHaveLength(1)
      expect(store.toasts()).toHaveLength(0)

      // repeatToastOnUnchanged: true
      store.pushPersistentNotification({
        key: 'import-error',
        message: 'インポート失敗',
        variant: 'error',
        dismissible: true,
        repeatToastOnUnchanged: true,
      })
      flush()
      expect(store.notifications()).toHaveLength(2)
      expect(store.toasts()).toHaveLength(1)

      store.dismissToastById(store.toasts()[0].id)
      store.pushPersistentNotification({
        key: 'import-error',
        message: 'インポート失敗',
        variant: 'error',
        dismissible: true,
        repeatToastOnUnchanged: true,
      })
      flush()
      expect(store.notifications()).toHaveLength(2)
      expect(store.toasts()).toHaveLength(1)
      expect(store.toasts()[0]).toMatchObject({
        message: 'インポート失敗',
        variant: 'error',
      })
    } finally {
      disposeFn?.()
    }
  })

  describe('showToast の自動消去・手動閉じ・上限押し出し', () => {
    let setTimeoutSpy: ReturnType<typeof vi.fn>
    let clearTimeoutSpy: ReturnType<typeof vi.fn>

    beforeEach(() => {
      vi.useFakeTimers()
      setTimeoutSpy = vi.fn((cb: () => void, ms?: number) =>
        globalThis.setTimeout(cb, ms),
      )
      clearTimeoutSpy = vi.fn((id: number) => globalThis.clearTimeout(id))
      vi.stubGlobal('window', {
        setTimeout: setTimeoutSpy,
        clearTimeout: clearTimeoutSpy,
      })
    })

    afterEach(() => {
      vi.unstubAllGlobals()
      vi.useRealTimers()
    })

    it.each(['success', 'warning', 'error'] as const)(
      'autoDismiss: false (%s) は setTimeout を登録せず時間経過でも消えないが、dismissToastById で即座に消える',
      (variant) => {
        let disposeFn = () => {}
        try {
          const store = createRoot((dispose) => {
            disposeFn = dispose
            return createNotificationsStore()
          })

          store.showToast('手動閉じトースト', variant, { autoDismiss: false })
          flush()

          expect(setTimeoutSpy).not.toHaveBeenCalled()
          expect(store.toasts()).toHaveLength(1)
          expect(store.toasts()[0]).toMatchObject({
            message: '手動閉じトースト',
            variant,
            autoDismiss: false,
          })

          vi.advanceTimersByTime(TOAST_DURATION_MS[variant] + 1000)
          flush()
          expect(store.toasts()).toHaveLength(1)

          store.dismissToastById(store.toasts()[0].id)
          flush()
          expect(store.toasts()).toEqual([])
        } finally {
          disposeFn?.()
        }
      },
    )

    it('autoDismiss 省略のトーストは従来通り TOAST_DURATION_MS 経過で消える', () => {
      let disposeFn = () => {}
      try {
        const store = createRoot((dispose) => {
          disposeFn = dispose
          return createNotificationsStore()
        })

        store.showToast('成功通知', 'success')
        flush()

        expect(setTimeoutSpy).toHaveBeenCalledTimes(1)
        expect(setTimeoutSpy).toHaveBeenCalledWith(
          expect.any(Function),
          TOAST_DURATION_MS.success,
        )
        expect(store.toasts()).toHaveLength(1)

        vi.advanceTimersByTime(TOAST_DURATION_MS.success - 1)
        flush()
        expect(store.toasts()).toHaveLength(1)

        vi.advanceTimersByTime(1)
        flush()
        expect(store.toasts()).toEqual([])
      } finally {
        disposeFn?.()
      }
    })

    it('上限（3 件）超過時は古いトーストから押し出され、押し出された自動消去トーストのタイマーがクリアされる', () => {
      let disposeFn = () => {}
      try {
        const store = createRoot((dispose) => {
          disposeFn = dispose
          return createNotificationsStore()
        })

        store.showToast('1件目(自動)', 'warning')
        store.showToast('2件目(手動)', 'error', { autoDismiss: false })
        store.showToast('3件目(自動)', 'success')
        flush()

        expect(setTimeoutSpy).toHaveBeenCalledTimes(2)
        const firstTimerId = setTimeoutSpy.mock.results[0].value

        // 4 件目で 1 件目（自動消去）が押し出され、タイマーがクリアされる
        store.showToast('4件目(手動)', 'success', { autoDismiss: false })
        flush()

        expect(store.toasts().map((t) => t.message)).toEqual([
          '2件目(手動)',
          '3件目(自動)',
          '4件目(手動)',
        ])
        expect(clearTimeoutSpy).toHaveBeenCalledWith(firstTimerId)

        // 5 件目で 2 件目（手動閉じ・タイマーなし）が押し出される
        clearTimeoutSpy.mockClear()
        store.showToast('5件目(手動)', 'warning', { autoDismiss: false })
        flush()

        expect(store.toasts().map((t) => t.message)).toEqual([
          '3件目(自動)',
          '4件目(手動)',
          '5件目(手動)',
        ])
        expect(clearTimeoutSpy).not.toHaveBeenCalled()

        // 残っている 3 件目（自動）はタイマー経過で消え、手動閉じの 2 件は残る
        vi.advanceTimersByTime(TOAST_DURATION_MS.success)
        flush()
        expect(store.toasts().map((t) => t.message)).toEqual([
          '4件目(手動)',
          '5件目(手動)',
        ])
      } finally {
        disposeFn?.()
      }
    })
  })
})
