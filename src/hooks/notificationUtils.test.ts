import { describe, expect, it, vi } from 'vitest'
import {
  buildRepairWarningNotificationKey,
  clearDismissibleNotifications,
  dismissToast,
  enqueueToast,
  getToastPresentation,
  removeNotificationById,
  removeNotificationByKey,
  upsertNotification,
  type PersistentNotification,
  type ToastItem,
  type ToastVariant,
} from './notificationUtils'

describe('notificationUtils', () => {
  describe('enqueueToast', () => {
    it('上限以内の場合は末尾へ順に追加する', () => {
      const t1: ToastItem = { id: '1', message: '1件目', variant: 'success' }
      const t2: ToastItem = { id: '2', message: '2件目', variant: 'warning' }

      const result = enqueueToast([t1], t2, 3)
      expect(result).toEqual([t1, t2])
    })

    it('同時表示上限を超えた場合は古いトーストから押し出す', () => {
      const t1: ToastItem = { id: '1', message: '1件目', variant: 'success' }
      const t2: ToastItem = { id: '2', message: '2件目', variant: 'warning' }
      const t3: ToastItem = { id: '3', message: '3件目', variant: 'error' }
      const t4: ToastItem = { id: '4', message: '4件目', variant: 'success' }

      const result = enqueueToast([t1, t2, t3], t4, 3)
      expect(result).toEqual([t2, t3, t4])
    })
  })

  describe('dismissToast', () => {
    it('指定 ID のトーストだけを取り除く', () => {
      const t1: ToastItem = { id: '1', message: 'A', variant: 'success' }
      const t2: ToastItem = { id: '2', message: 'B', variant: 'error' }

      expect(dismissToast([t1, t2], '1')).toEqual([t2])
    })
  })

  describe('getToastPresentation', () => {
    it.each<{
      variant: ToastVariant
      autoDismiss: boolean | undefined
      expected: {
        autoDismiss: boolean
        dismissible: boolean
        pointerEventsAuto: boolean
        role: 'alert' | 'status'
      }
    }>([
      {
        variant: 'success',
        autoDismiss: undefined,
        expected: {
          autoDismiss: true,
          dismissible: false,
          pointerEventsAuto: false,
          role: 'status',
        },
      },
      {
        variant: 'success',
        autoDismiss: true,
        expected: {
          autoDismiss: true,
          dismissible: false,
          pointerEventsAuto: false,
          role: 'status',
        },
      },
      {
        variant: 'success',
        autoDismiss: false,
        expected: {
          autoDismiss: false,
          dismissible: true,
          pointerEventsAuto: true,
          role: 'status',
        },
      },
      {
        variant: 'warning',
        autoDismiss: undefined,
        expected: {
          autoDismiss: true,
          dismissible: true,
          pointerEventsAuto: true,
          role: 'status',
        },
      },
      {
        variant: 'warning',
        autoDismiss: true,
        expected: {
          autoDismiss: true,
          dismissible: true,
          pointerEventsAuto: true,
          role: 'status',
        },
      },
      {
        variant: 'warning',
        autoDismiss: false,
        expected: {
          autoDismiss: false,
          dismissible: true,
          pointerEventsAuto: true,
          role: 'status',
        },
      },
      {
        variant: 'error',
        autoDismiss: undefined,
        expected: {
          autoDismiss: true,
          dismissible: true,
          pointerEventsAuto: true,
          role: 'alert',
        },
      },
      {
        variant: 'error',
        autoDismiss: true,
        expected: {
          autoDismiss: true,
          dismissible: true,
          pointerEventsAuto: true,
          role: 'alert',
        },
      },
      {
        variant: 'error',
        autoDismiss: false,
        expected: {
          autoDismiss: false,
          dismissible: true,
          pointerEventsAuto: true,
          role: 'alert',
        },
      },
    ])(
      'variant=$variant, autoDismiss=$autoDismiss の表示・操作仕様を正しく導出する',
      ({ variant, autoDismiss, expected }) => {
        expect(getToastPresentation({ variant, autoDismiss })).toEqual(expected)
      },
    )
  })

  describe('upsertNotification', () => {
    const base: PersistentNotification = {
      id: 'n1',
      key: 'sync',
      message: '同期に失敗しました',
      variant: 'error',
      createdAt: 100,
    }

    it('新しいキーの場合は先頭に追加し changed=true を返す', () => {
      const next: PersistentNotification = {
        id: 'n2',
        key: 'auth',
        message: '再認証が必要です',
        variant: 'error',
        createdAt: 200,
      }

      const res = upsertNotification([base], next)
      expect(res.changed).toBe(true)
      expect(res.notifications).toEqual([next, base])
    })

    it('同一キーでメッセージとバリアントが同じ場合は変更しない', () => {
      const same: PersistentNotification = {
        ...base,
        id: 'n1-dup',
        createdAt: 300,
      }

      const res = upsertNotification([base], same)
      expect(res.changed).toBe(false)
      expect(res.notifications).toEqual([base])
    })

    it('同一キーでもメッセージが変化した場合は更新して先頭に移動する', () => {
      const other: PersistentNotification = {
        id: 'n2',
        key: 'auth',
        message: '認証切れ',
        variant: 'error',
        createdAt: 150,
      }
      const updatedSync: PersistentNotification = {
        id: 'n3',
        key: 'sync',
        message: 'ネットワークに接続できません',
        variant: 'warning',
        createdAt: 300,
      }

      const res = upsertNotification([other, base], updatedSync)
      expect(res.changed).toBe(true)
      expect(res.notifications).toEqual([updatedSync, other])
    })

    it('同一キーで title/message/dismissible/actions のラベル構成が同じ場合は関数参照が異なっても changed=false', () => {
      const withActions: PersistentNotification = {
        ...base,
        title: '競合あり',
        dismissible: false,
        actions: [{ label: 'Load', variant: 'secondary', onClick: vi.fn() }],
      }
      const sameStructure: PersistentNotification = {
        ...base,
        id: 'n1-next',
        title: '競合あり',
        dismissible: false,
        actions: [{ label: 'Load', variant: 'secondary', onClick: vi.fn() }],
      }

      const res = upsertNotification([withActions], sameStructure)
      expect(res.changed).toBe(false)
    })
  })

  describe('removeNotificationById / removeNotificationByKey / clearDismissibleNotifications', () => {
    const n1: PersistentNotification = {
      id: 'n1',
      key: 'sync',
      message: '同期エラー',
      variant: 'error',
      createdAt: 100,
    }
    const n2: PersistentNotification = {
      id: 'n2',
      key: 'remote-update',
      message: 'リモート更新あり',
      variant: 'warning',
      createdAt: 200,
    }
    const locked: PersistentNotification = {
      id: 'n3',
      key: 'sync-conflict',
      message: '競合発生',
      variant: 'warning',
      dismissible: false,
      createdAt: 300,
    }

    it('ID 指定で該当通知のみ削除する', () => {
      expect(removeNotificationById([n1, n2], 'n1')).toEqual([n2])
    })

    it('dismissible=false の通知は ID 指定でも削除されない', () => {
      expect(removeNotificationById([n1, locked], 'n3')).toEqual([n1, locked])
    })

    it('キー指定で該当通知のみ削除する（dismissible=false も自動解消対象）', () => {
      expect(
        removeNotificationByKey([n1, n2, locked], 'remote-update'),
      ).toEqual([n1, locked])
      expect(removeNotificationByKey([n1, locked], 'sync-conflict')).toEqual([
        n1,
      ])
    })

    it('clearDismissibleNotifications は dismissible=false の通知だけを残す', () => {
      expect(clearDismissibleNotifications([n1, locked, n2])).toEqual([locked])
    })
  })

  describe('buildRepairWarningNotificationKey', () => {
    it('固定プレフィックス repair-warning: を持つ決定論的なキーを返し、異なる警告は全件保持・同一警告は重複排除される', () => {
      const msg1 = '破損したカードを修復しました (id: a)'
      const msg2 = '孤立したリンクを解除しました (id: b)'

      const key1a = buildRepairWarningNotificationKey(msg1)
      const key1b = buildRepairWarningNotificationKey(msg1)
      const key2 = buildRepairWarningNotificationKey(msg2)

      expect(key1a).toMatch(/^repair-warning:[0-9a-f]{8}$/)
      expect(key1a).toBe(key1b)
      expect(key1a).not.toBe(key2)

      let list: PersistentNotification[] = []
      const r1 = upsertNotification(list, {
        id: 'w1',
        key: key1a,
        message: msg1,
        variant: 'warning',
        createdAt: 1,
      })
      list = r1.notifications
      const r2 = upsertNotification(list, {
        id: 'w2',
        key: key2,
        message: msg2,
        variant: 'warning',
        createdAt: 2,
      })
      list = r2.notifications
      const r3 = upsertNotification(list, {
        id: 'w3',
        key: key1b,
        message: msg1,
        variant: 'warning',
        createdAt: 3,
      })
      list = r3.notifications

      expect(r1.changed).toBe(true)
      expect(r2.changed).toBe(true)
      expect(r3.changed).toBe(false)
      expect(list.map((item) => item.message)).toEqual([msg2, msg1])
    })
  })
})
