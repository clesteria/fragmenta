import { describe, expect, it } from 'vitest'
import {
  dismissToast,
  enqueueToast,
  removeNotificationById,
  removeNotificationByKey,
  upsertNotification,
  type PersistentNotification,
  type ToastItem,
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
  })

  describe('removeNotificationById / removeNotificationByKey', () => {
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

    it('ID 指定で該当通知のみ削除する', () => {
      expect(removeNotificationById([n1, n2], 'n1')).toEqual([n2])
    })

    it('キー指定で該当通知のみ削除する', () => {
      expect(removeNotificationByKey([n1, n2], 'remote-update')).toEqual([n1])
    })
  })
})
