import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RemoteAuthError, type ByosConfig } from '../byos'
import type { TransactionResult } from '../repositories'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'
import {
  AUTO_PUSH_DEBOUNCE_MS,
  createByosSyncStore,
  PENDING_SYNC_NOTIFICATION_KEY,
  POLLING_INTERVAL_MS,
  S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY,
  S3_AUTO_SYNC_TRANSIENT_NOTIFICATION_KEY,
  SYNC_CONFLICT_NOTIFICATION_KEY,
} from './byosSyncStore'

function makeS3WriteConfig(overrides: Partial<ByosConfig> = {}): ByosConfig {
  return {
    mode: 'remote',
    provider: 's3',
    gitlabUrl: 'https://gitlab.com',
    projectId: '',
    branch: 'main',
    clientId: '',
    s3Endpoint: 'https://s3.example.com',
    s3Region: 'auto',
    s3Bucket: 'my-bucket',
    s3AccessKeyId: 'AKIAEXAMPLE',
    s3SecretAccessKey: 'secret-key',
    s3ForcePathStyle: true,
    s3PublicUrl: '',
    ...overrides,
  }
}

const dummySnapshotStore: SnapshotStore = {
  load: vi.fn(async () => null),
  save: vi.fn(async () => undefined),
  clear: vi.fn(async () => undefined),
}

const flushMicrotasks = async () => {
  await Promise.resolve()
  await Promise.resolve()
}

describe('createByosSyncStore (S3 auto sync)', () => {
  let mockNavigator: { onLine: boolean }
  let mockDocument: {
    visibilityState: DocumentVisibilityState
    addEventListener: ReturnType<typeof vi.fn>
    removeEventListener: ReturnType<typeof vi.fn>
  }
  let windowListeners: Map<string, Set<() => void>>
  let documentListeners: Map<string, Set<() => void>>

  beforeEach(() => {
    vi.useFakeTimers()
    mockNavigator = { onLine: true }
    windowListeners = new Map()
    documentListeners = new Map()
    mockDocument = {
      visibilityState: 'visible',
      addEventListener: vi.fn((type: string, fn: () => void) => {
        const set = documentListeners.get(type) ?? new Set()
        set.add(fn)
        documentListeners.set(type, set)
      }),
      removeEventListener: vi.fn((type: string, fn: () => void) => {
        documentListeners.get(type)?.delete(fn)
      }),
    }
    vi.stubGlobal('document', mockDocument)
    vi.stubGlobal('window', {
      setInterval: globalThis.setInterval.bind(globalThis),
      clearInterval: globalThis.clearInterval.bind(globalThis),
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      addEventListener: vi.fn((type: string, fn: () => void) => {
        const set = windowListeners.get(type) ?? new Set()
        set.add(fn)
        windowListeners.set(type, set)
      }),
      removeEventListener: vi.fn((type: string, fn: () => void) => {
        windowListeners.get(type)?.delete(fn)
      }),
    })
    vi.stubGlobal('navigator', mockNavigator)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('S3 書き込み可能かつ autoSync ON のとき非抑止から 5 秒後に未同期変更を自動 push する', async () => {
    let disposeFn = () => {}
    try {
      const pushPendingChanges = vi.fn(
        async (_opts?: {
          forceOverwrite?: boolean
        }): Promise<TransactionResult> => ({
          status: 'committed',
          notes: [],
          tags: [],
          revision: 'rev-2',
        }),
      )
      const checkRemoteUpdate = vi.fn(async () => false)
      const syncFromRemote = vi.fn(async () => undefined)

      createRoot((dispose) => {
        disposeFn = dispose
        const byosConfig = () => makeS3WriteConfig()
        const workspaces = () => [] as WorkspaceMeta[]
        const activeWorkspaceId = () => 'ws-1'
        const [hasPendingChanges, setHasPendingChanges] = createSignal(true)

        createByosSyncStore({
          byosConfig,
          workspaces,
          activeWorkspaceId,
          snapshotStore: dummySnapshotStore,
          isByos: () => true,
          isAuthenticated: () => true,
          isAnyModalOpen: () => false,
          autoSyncEnabled: () => true,
          hasPendingChanges,
          revision: () => 'rev-1',
          syncFromRemote,
          checkRemoteUpdate,
          pushPendingChanges: async (opts) => {
            const res = await pushPendingChanges(opts)
            setHasPendingChanges(false)
            return res
          },
          acceptRemoteConflict: vi.fn(async () => undefined),
          pushPersistentNotification: vi.fn(),
          clearNotificationByKey: vi.fn(),
          isNotificationDismissed: () => false,
          resetDismissedNotification: vi.fn(),
        })
      })

      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS - 100)
      await flushMicrotasks()
      expect(pushPendingChanges).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(100)
      await flushMicrotasks()
      expect(pushPendingChanges).toHaveBeenCalledTimes(1)
      expect(checkRemoteUpdate).not.toHaveBeenCalled()
      expect(syncFromRemote).not.toHaveBeenCalled()
    } finally {
      disposeFn?.()
    }
  })

  it('公開 S3・GitLab・autoSync OFF は自動 push されず、有効条件では 5 秒で実行される', async () => {
    let disposeFn = () => {}
    try {
      const pushPendingChanges = vi.fn(
        async (): Promise<TransactionResult> => ({
          status: 'committed',
          notes: [],
          tags: [],
          revision: 'rev-2',
        }),
      )
      const checkRemoteUpdate = vi.fn(async () => false)

      const [byosConfig, setByosConfig] = createSignal(
        makeS3WriteConfig({
          s3AccessKeyId: '',
          s3SecretAccessKey: '',
          s3PublicUrl: 'https://pub.example.com',
        }),
      )
      const [autoSyncEnabled, setAutoSyncEnabled] = createSignal(true)

      createRoot((dispose) => {
        disposeFn = dispose
        createByosSyncStore({
          byosConfig,
          workspaces: () => [],
          activeWorkspaceId: () => 'ws-1',
          snapshotStore: dummySnapshotStore,
          isByos: () => true,
          isAuthenticated: () => true,
          isAnyModalOpen: () => false,
          autoSyncEnabled,
          hasPendingChanges: () => true,
          revision: () => 'rev-1',
          syncFromRemote: vi.fn(async () => undefined),
          checkRemoteUpdate,
          pushPendingChanges,
          acceptRemoteConflict: vi.fn(async () => undefined),
          pushPersistentNotification: vi.fn(),
          clearNotificationByKey: vi.fn(),
          isNotificationDismissed: () => false,
          resetDismissedNotification: vi.fn(),
        })
      })

      // 1. 公開 S3（認証情報なし）
      await vi.advanceTimersByTimeAsync(POLLING_INTERVAL_MS)
      await flushMicrotasks()
      expect(pushPendingChanges).not.toHaveBeenCalled()
      expect(checkRemoteUpdate).toHaveBeenCalledTimes(1)

      // 2. GitLab プロバイダ
      setByosConfig(makeS3WriteConfig({ provider: 'gitlab' }))
      await vi.advanceTimersByTimeAsync(POLLING_INTERVAL_MS)
      await flushMicrotasks()
      expect(pushPendingChanges).not.toHaveBeenCalled()
      expect(checkRemoteUpdate).toHaveBeenCalledTimes(2)

      // 3. S3 + autoSync OFF
      setByosConfig(makeS3WriteConfig())
      setAutoSyncEnabled(false)
      await vi.advanceTimersByTimeAsync(POLLING_INTERVAL_MS)
      await flushMicrotasks()
      expect(pushPendingChanges).not.toHaveBeenCalled()
      expect(checkRemoteUpdate).toHaveBeenCalledTimes(3)

      // 4. S3 + autoSync ON で 5 秒後に自動 push 実行
      setAutoSyncEnabled(true)
      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()
      expect(pushPendingChanges).toHaveBeenCalledTimes(1)
    } finally {
      disposeFn?.()
    }
  })

  it('オフライン時はスキップしオンライン復帰で再開、一時エラーは 30 秒ポーリングで再試行し認証エラーは停止・警告・手動同期で復帰する', async () => {
    let disposeFn = () => {}
    try {
      let nextBehavior: 'transient' | 'auth' | 'ok' = 'transient'
      const pushPendingChanges = vi.fn(async (): Promise<TransactionResult> => {
        if (nextBehavior === 'transient') {
          throw new Error('Network timeout')
        }
        if (nextBehavior === 'auth') {
          throw new RemoteAuthError('Invalid S3 credentials')
        }
        return {
          status: 'committed',
          notes: [],
          tags: [],
          revision: 'rev-2',
        }
      })
      const pushPersistentNotification = vi.fn()
      const clearNotificationByKey = vi.fn()

      let syncStore!: ReturnType<typeof createByosSyncStore>

      mockNavigator.onLine = false
      createRoot((dispose) => {
        disposeFn = dispose
        syncStore = createByosSyncStore({
          byosConfig: () => makeS3WriteConfig(),
          workspaces: () => [],
          activeWorkspaceId: () => 'ws-1',
          snapshotStore: dummySnapshotStore,
          isByos: () => true,
          isAuthenticated: () => true,
          isAnyModalOpen: () => false,
          autoSyncEnabled: () => true,
          hasPendingChanges: () => true,
          revision: () => 'rev-1',
          syncFromRemote: vi.fn(async () => undefined),
          checkRemoteUpdate: vi.fn(async () => false),
          pushPendingChanges,
          acceptRemoteConflict: vi.fn(async () => undefined),
          pushPersistentNotification,
          clearNotificationByKey,
          isNotificationDismissed: () => false,
          resetDismissedNotification: vi.fn(),
        })
      })

      // オフライン中は 5 秒・30 秒経過してもスキップ
      await vi.advanceTimersByTimeAsync(POLLING_INTERVAL_MS)
      await flushMicrotasks()
      expect(pushPendingChanges).not.toHaveBeenCalled()

      // オンライン復帰 → 5 秒後に初回 push が走り一時エラー（停止しない）
      mockNavigator.onLine = true
      windowListeners.get('online')?.forEach((fn) => fn())
      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()
      expect(pushPendingChanges).toHaveBeenCalledTimes(1)
      expect(syncStore.isAutoSyncPausedByAuthError()).toBe(false)

      // 一時エラー後は 5 秒では連打せず、30 秒ポーリングで再試行される
      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()
      expect(pushPendingChanges).toHaveBeenCalledTimes(1)

      nextBehavior = 'auth'
      await vi.advanceTimersByTimeAsync(
        POLLING_INTERVAL_MS - AUTO_PUSH_DEBOUNCE_MS,
      )
      await flushMicrotasks()
      expect(pushPendingChanges).toHaveBeenCalledTimes(2)
      expect(syncStore.isAutoSyncPausedByAuthError()).toBe(true)
      expect(pushPersistentNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          key: S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY,
          variant: 'warning',
        }),
      )

      // 停止中は自動 push されない
      nextBehavior = 'ok'
      await vi.advanceTimersByTimeAsync(POLLING_INTERVAL_MS)
      await flushMicrotasks()
      expect(pushPendingChanges).toHaveBeenCalledTimes(2)

      // 手動同期成功で自動同期が再開し、警告がクリアされる
      await syncStore.handleSyncNow()
      expect(pushPendingChanges).toHaveBeenCalledTimes(3)
      expect(syncStore.isAutoSyncPausedByAuthError()).toBe(false)
      expect(clearNotificationByKey).toHaveBeenCalledWith(
        S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY,
      )
    } finally {
      disposeFn?.()
    }
  })

  it('同期競合発生時に消去不可の通知を登録し、解決操作またはワークスペース切替で自動クリアする', async () => {
    let disposeFn = () => {}
    try {
      let conflictOnPush = true
      const pushPendingChanges = vi.fn(async (): Promise<TransactionResult> => {
        if (conflictOnPush) {
          return {
            status: 'conflict',
            remoteNotes: [],
            remoteTags: [],
            remoteDecks: [
              {
                id: 'deck-remote',
                name: 'Remote deck',
                conditions: {
                  includedTagNames: [],
                  excludedTagNames: [],
                  untaggedOnly: false,
                  searchQuery: '',
                },
              },
            ],
            remoteRevision: 'rev-remote',
          }
        }
        return {
          status: 'committed',
          notes: [],
          tags: [],
          revision: 'rev-local-win',
        }
      })
      const acceptRemoteConflict = vi.fn(async () => undefined)
      const pushPersistentNotification = vi.fn()
      const clearNotificationByKey = vi.fn()
      const [activeWorkspaceId, setActiveWorkspaceId] = createSignal('ws-1')

      let syncStore!: ReturnType<typeof createByosSyncStore>

      createRoot((dispose) => {
        disposeFn = dispose
        syncStore = createByosSyncStore({
          byosConfig: () => makeS3WriteConfig(),
          workspaces: () => [],
          activeWorkspaceId,
          snapshotStore: dummySnapshotStore,
          isByos: () => true,
          isAuthenticated: () => true,
          isAnyModalOpen: () => false,
          autoSyncEnabled: () => false,
          hasPendingChanges: () => true,
          revision: () => 'rev-1',
          syncFromRemote: vi.fn(async () => undefined),
          checkRemoteUpdate: vi.fn(async () => false),
          pushPendingChanges,
          acceptRemoteConflict,
          pushPersistentNotification,
          clearNotificationByKey,
          isNotificationDismissed: () => false,
          resetDismissedNotification: vi.fn(),
        })
      })

      // 1. 競合発生 → 消去不可通知＋2つの解決アクションが登録される
      await syncStore.handleSyncNow()
      await flushMicrotasks()
      expect(syncStore.syncConflict()).not.toBeNull()
      expect(pushPersistentNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          key: SYNC_CONFLICT_NOTIFICATION_KEY,
          variant: 'warning',
          dismissible: false,
          alsoToast: true,
        }),
      )
      const pushedOpts = pushPersistentNotification.mock.calls.at(-1)?.[0]
      expect(pushedOpts.actions).toHaveLength(2)
      expect(pushedOpts.actions[0].label).toBe('Save to remote')
      expect(pushedOpts.actions[0].variant).toBe('primary')
      expect(pushedOpts.actions[1].label).toBe('Discard local')
      expect(pushedOpts.actions[1].variant).toBe('danger-soft')

      // 2. Discard local（リモート優先）アクション実行 → acceptRemoteConflict 後に通知クリア
      pushedOpts.actions[1].onClick()
      await flushMicrotasks()
      expect(acceptRemoteConflict).toHaveBeenCalledWith([], [], 'rev-remote', [
        {
          id: 'deck-remote',
          name: 'Remote deck',
          conditions: {
            includedTagNames: [],
            excludedTagNames: [],
            untaggedOnly: false,
            searchQuery: '',
          },
        },
      ])
      expect(syncStore.syncConflict()).toBeNull()
      expect(clearNotificationByKey).toHaveBeenCalledWith(
        SYNC_CONFLICT_NOTIFICATION_KEY,
      )

      // 3. 再度競合を発生させ、ワークスペース切替で自動クリアされることを確認
      pushPersistentNotification.mockClear()
      clearNotificationByKey.mockClear()
      await syncStore.handleSyncNow()
      await flushMicrotasks()
      expect(syncStore.syncConflict()).not.toBeNull()
      expect(pushPersistentNotification).toHaveBeenCalledTimes(1)

      setActiveWorkspaceId('ws-2')
      await flushMicrotasks()
      expect(syncStore.syncConflict()).toBeNull()
      expect(clearNotificationByKey).toHaveBeenCalledWith(
        SYNC_CONFLICT_NOTIFICATION_KEY,
      )

      // 4. 再競合後、Save to remote（ローカル優先）アクションで forceOverwrite 実行・解決
      clearNotificationByKey.mockClear()
      await syncStore.handleSyncNow()
      await flushMicrotasks()
      const overwriteOpts = pushPersistentNotification.mock.calls.at(-1)?.[0]
      conflictOnPush = false
      overwriteOpts.actions[0].onClick()
      await flushMicrotasks()
      expect(pushPendingChanges).toHaveBeenLastCalledWith({
        forceOverwrite: true,
      })
      expect(syncStore.syncConflict()).toBeNull()
      expect(clearNotificationByKey).toHaveBeenCalledWith(
        SYNC_CONFLICT_NOTIFICATION_KEY,
      )
    } finally {
      disposeFn?.()
    }
  })

  it('visibilitychange と isSyncing 解除で再スケジュールされ、イベントなしの早期スキップも 30 秒ポーリングで救済する', async () => {
    let disposeFn = () => {}
    try {
      const pushPendingChanges = vi.fn(
        async (): Promise<TransactionResult> => ({
          status: 'committed',
          notes: [],
          tags: [],
          revision: 'rev-2',
        }),
      )
      const [isSyncing, setIsSyncing] = createSignal(true)

      // 1. 初期は isSyncing = true でスキップされ、解除後 5 秒で再スケジュールされる
      createRoot((dispose) => {
        disposeFn = dispose
        createByosSyncStore({
          byosConfig: () => makeS3WriteConfig(),
          workspaces: () => [],
          activeWorkspaceId: () => 'ws-1',
          snapshotStore: dummySnapshotStore,
          isByos: () => true,
          isAuthenticated: () => true,
          isAnyModalOpen: () => false,
          isSyncing,
          autoSyncEnabled: () => true,
          hasPendingChanges: () => true,
          revision: () => 'rev-1',
          syncFromRemote: vi.fn(async () => undefined),
          checkRemoteUpdate: vi.fn(async () => false),
          pushPendingChanges,
          acceptRemoteConflict: vi.fn(async () => undefined),
          pushPersistentNotification: vi.fn(),
          clearNotificationByKey: vi.fn(),
          isNotificationDismissed: () => false,
          resetDismissedNotification: vi.fn(),
        })
      })

      await vi.advanceTimersByTimeAsync(POLLING_INTERVAL_MS)
      await flushMicrotasks()
      expect(pushPendingChanges).not.toHaveBeenCalled()

      setIsSyncing(false)
      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()
      expect(pushPendingChanges).toHaveBeenCalledTimes(1)

      // 2. 非可視化で抑止され、visibilitychange 復帰後 5 秒で再スケジュールされる
      mockDocument.visibilityState = 'hidden'
      documentListeners.get('visibilitychange')?.forEach((fn) => fn())
      await vi.advanceTimersByTimeAsync(POLLING_INTERVAL_MS)
      await flushMicrotasks()
      expect(pushPendingChanges).toHaveBeenCalledTimes(1)

      mockDocument.visibilityState = 'visible'
      documentListeners.get('visibilitychange')?.forEach((fn) => fn())
      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()
      expect(pushPendingChanges).toHaveBeenCalledTimes(2)
    } finally {
      disposeFn?.()
    }
    expect(mockDocument.removeEventListener).toHaveBeenCalledWith(
      'visibilitychange',
      expect.any(Function),
    )

    // 3. デバウンス発火時に早期 return（visibilityState のみ hidden → イベントなしで visible 復帰）しても 30 秒ポーリングで救済
    const pushForFallback = vi.fn(async (): Promise<TransactionResult> => ({
      status: 'committed',
      notes: [],
      tags: [],
      revision: 'rev-3',
    }))
    mockDocument.visibilityState = 'visible'
    createRoot((dispose) => {
      disposeFn = dispose
      createByosSyncStore({
        byosConfig: () => makeS3WriteConfig(),
        workspaces: () => [],
        activeWorkspaceId: () => 'ws-1',
        snapshotStore: dummySnapshotStore,
        isByos: () => true,
        isAuthenticated: () => true,
        isAnyModalOpen: () => false,
        isSyncing: () => false,
        autoSyncEnabled: () => true,
        hasPendingChanges: () => true,
        revision: () => 'rev-1',
        syncFromRemote: vi.fn(async () => undefined),
        checkRemoteUpdate: vi.fn(async () => false),
        pushPendingChanges: pushForFallback,
        acceptRemoteConflict: vi.fn(async () => undefined),
        pushPersistentNotification: vi.fn(),
        clearNotificationByKey: vi.fn(),
        isNotificationDismissed: () => false,
        resetDismissedNotification: vi.fn(),
      })
    })

    // タイマー発火直前に hidden へ変えて早期 return を再現（visibilitychange イベントは飛ばさない）
    await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS - 100)
    mockDocument.visibilityState = 'hidden'
    await vi.advanceTimersByTimeAsync(100)
    await flushMicrotasks()
    expect(pushForFallback).not.toHaveBeenCalled()

    // イベントなしで visible になっても 30 秒ポーリングで救済される
    mockDocument.visibilityState = 'visible'
    await vi.advanceTimersByTimeAsync(
      POLLING_INTERVAL_MS - AUTO_PUSH_DEBOUNCE_MS,
    )
    await flushMicrotasks()
    expect(pushForFallback).toHaveBeenCalledTimes(1)

    disposeFn()
  })

  it('一時エラーは 2 回連続失敗で消去不可・アクション付きベル通知を出し、同期成功または破棄でクリアする', async () => {
    let disposeFn = () => {}
    try {
      let shouldFail = true
      const [hasPendingChanges, setHasPendingChanges] = createSignal(true)
      const pushPendingChanges = vi.fn(async (): Promise<TransactionResult> => {
        if (shouldFail) {
          throw new Error('Network error')
        }
        setHasPendingChanges(false)
        return {
          status: 'committed',
          notes: [],
          tags: [],
          revision: 'rev-2',
        }
      })
      const discardPendingChanges = vi.fn(async () => {
        setHasPendingChanges(false)
      })
      const pushPersistentNotification = vi.fn()
      const clearNotificationByKey = vi.fn()

      createRoot((dispose) => {
        disposeFn = dispose
        createByosSyncStore({
          byosConfig: () => makeS3WriteConfig(),
          workspaces: () => [],
          activeWorkspaceId: () => 'ws-1',
          snapshotStore: dummySnapshotStore,
          isByos: () => true,
          isAuthenticated: () => true,
          isAnyModalOpen: () => false,
          isSyncing: () => false,
          autoSyncEnabled: () => true,
          hasPendingChanges,
          revision: () => 'rev-1',
          syncFromRemote: vi.fn(async () => undefined),
          checkRemoteUpdate: vi.fn(async () => false),
          pushPendingChanges,
          discardPendingChanges,
          acceptRemoteConflict: vi.fn(async () => undefined),
          pushPersistentNotification,
          clearNotificationByKey,
          isNotificationDismissed: () => false,
          resetDismissedNotification: vi.fn(),
        })
      })

      // 1 回目の失敗では通知を出さない
      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()
      expect(pushPendingChanges).toHaveBeenCalledTimes(1)
      expect(pushPersistentNotification).not.toHaveBeenCalled()

      // 2 回目連続失敗で消去不可・トースト・アクション付きのベル通知を出す
      await vi.advanceTimersByTimeAsync(
        POLLING_INTERVAL_MS - AUTO_PUSH_DEBOUNCE_MS,
      )
      await flushMicrotasks()
      expect(pushPendingChanges).toHaveBeenCalledTimes(2)
      expect(pushPersistentNotification).toHaveBeenCalledTimes(1)
      expect(pushPersistentNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          key: S3_AUTO_SYNC_TRANSIENT_NOTIFICATION_KEY,
          variant: 'warning',
          dismissible: false,
          alsoToast: true,
        }),
      )
      const transientOpts = pushPersistentNotification.mock.calls.at(-1)?.[0]
      expect(transientOpts.actions).toHaveLength(2)
      expect(transientOpts.actions[0].label).toBe('Save to remote')
      expect(transientOpts.actions[0].variant).toBe('primary')
      expect(transientOpts.actions[1].label).toBe('Discard local')
      expect(transientOpts.actions[1].variant).toBe('danger-soft')

      // 3 回目の失敗では通知を連打しない
      await vi.advanceTimersByTimeAsync(POLLING_INTERVAL_MS)
      await flushMicrotasks()
      expect(pushPendingChanges).toHaveBeenCalledTimes(3)
      expect(pushPersistentNotification).toHaveBeenCalledTimes(1)

      // 同期アクション成功で通知クリア
      shouldFail = false
      transientOpts.actions[0].onClick()
      await flushMicrotasks()
      expect(clearNotificationByKey).toHaveBeenCalledWith(
        S3_AUTO_SYNC_TRANSIENT_NOTIFICATION_KEY,
      )

      // 再び 2 回連続失敗させ、破棄アクションでクリアされることを確認
      shouldFail = true
      setHasPendingChanges(true)
      pushPersistentNotification.mockClear()
      clearNotificationByKey.mockClear()

      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()
      expect(pushPersistentNotification).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(
        POLLING_INTERVAL_MS - AUTO_PUSH_DEBOUNCE_MS,
      )
      await flushMicrotasks()
      expect(pushPersistentNotification).toHaveBeenCalledTimes(1)

      const retryOpts = pushPersistentNotification.mock.calls.at(-1)?.[0]
      retryOpts.actions[1].onClick()
      await flushMicrotasks()
      expect(discardPendingChanges).toHaveBeenCalledTimes(1)
      expect(clearNotificationByKey).toHaveBeenCalledWith(
        S3_AUTO_SYNC_TRANSIENT_NOTIFICATION_KEY,
      )
    } finally {
      disposeFn?.()
    }
  })

  it('認証エラー停止時に消去不可・アクション付きベル通知を出し、破棄アクションで解除・クリアする', async () => {
    let disposeFn = () => {}
    try {
      const [hasPendingChanges, setHasPendingChanges] = createSignal(true)
      const discardPendingChanges = vi.fn(async () => {
        setHasPendingChanges(false)
      })
      const pushPersistentNotification = vi.fn()
      const clearNotificationByKey = vi.fn()
      let syncStore!: ReturnType<typeof createByosSyncStore>

      createRoot((dispose) => {
        disposeFn = dispose
        syncStore = createByosSyncStore({
          byosConfig: () => makeS3WriteConfig(),
          workspaces: () => [],
          activeWorkspaceId: () => 'ws-1',
          snapshotStore: dummySnapshotStore,
          isByos: () => true,
          isAuthenticated: () => true,
          isAnyModalOpen: () => false,
          isSyncing: () => false,
          autoSyncEnabled: () => true,
          hasPendingChanges,
          revision: () => 'rev-1',
          syncFromRemote: vi.fn(async () => undefined),
          checkRemoteUpdate: vi.fn(async () => false),
          pushPendingChanges: vi.fn(async () => {
            throw new RemoteAuthError('Access denied')
          }),
          discardPendingChanges,
          acceptRemoteConflict: vi.fn(async () => undefined),
          pushPersistentNotification,
          clearNotificationByKey,
          isNotificationDismissed: () => false,
          resetDismissedNotification: vi.fn(),
        })
      })

      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()

      expect(syncStore.isAutoSyncPausedByAuthError()).toBe(true)
      expect(pushPersistentNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          key: S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY,
          variant: 'warning',
          dismissible: false,
          alsoToast: true,
        }),
      )
      const authOpts = pushPersistentNotification.mock.calls.at(-1)?.[0]
      expect(authOpts.actions).toHaveLength(2)
      expect(authOpts.actions[0].label).toBe('Save to remote')
      expect(authOpts.actions[0].variant).toBe('primary')
      expect(authOpts.actions[1].label).toBe('Discard local')
      expect(authOpts.actions[1].variant).toBe('danger-soft')

      authOpts.actions[1].onClick()
      await flushMicrotasks()
      expect(discardPendingChanges).toHaveBeenCalledTimes(1)
      expect(syncStore.isAutoSyncPausedByAuthError()).toBe(false)
      expect(clearNotificationByKey).toHaveBeenCalledWith(
        S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY,
      )
    } finally {
      disposeFn?.()
    }
  })

  it('autoSyncEnabled 有効化時は transientFailure のみリセットし、pausedAuth と conflict は維持する', async () => {
    let disposeFn = () => {}
    try {
      let behavior: 'transient' | 'auth' | 'conflict' | 'ok' = 'transient'
      const [autoSyncEnabled, setAutoSyncEnabled] = createSignal(true)
      const pushPendingChanges = vi.fn(async (): Promise<TransactionResult> => {
        if (behavior === 'transient') {
          throw new Error('Transient network failure')
        }
        if (behavior === 'auth') {
          throw new RemoteAuthError('Invalid credentials')
        }
        if (behavior === 'conflict') {
          return {
            status: 'conflict',
            remoteNotes: [],
            remoteTags: [],
            remoteRevision: 'rev-remote',
          }
        }
        return {
          status: 'committed',
          notes: [],
          tags: [],
          revision: 'rev-2',
        }
      })
      const pushPersistentNotification = vi.fn()
      const clearNotificationByKey = vi.fn()
      let syncStore!: ReturnType<typeof createByosSyncStore>

      createRoot((dispose) => {
        disposeFn = dispose
        syncStore = createByosSyncStore({
          byosConfig: () => makeS3WriteConfig(),
          workspaces: () => [],
          activeWorkspaceId: () => 'ws-1',
          snapshotStore: dummySnapshotStore,
          isByos: () => true,
          isAuthenticated: () => true,
          isAnyModalOpen: () => false,
          isSyncing: () => false,
          autoSyncEnabled,
          hasPendingChanges: () => true,
          revision: () => 'rev-1',
          syncFromRemote: vi.fn(async () => undefined),
          checkRemoteUpdate: vi.fn(async () => false),
          pushPendingChanges,
          acceptRemoteConflict: vi.fn(async () => undefined),
          pushPersistentNotification,
          clearNotificationByKey,
          isNotificationDismissed: () => false,
          resetDismissedNotification: vi.fn(),
        })
      })

      // 1. transientFailure（2 回連続失敗で通知表示）→ autoSync OFF → ON でリセットされ 5 秒デバウンスが再開する
      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()
      await vi.advanceTimersByTimeAsync(
        POLLING_INTERVAL_MS - AUTO_PUSH_DEBOUNCE_MS,
      )
      await flushMicrotasks()
      expect(pushPendingChanges).toHaveBeenCalledTimes(2)
      expect(pushPersistentNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          key: S3_AUTO_SYNC_TRANSIENT_NOTIFICATION_KEY,
        }),
      )

      setAutoSyncEnabled(false)
      await flushMicrotasks()
      clearNotificationByKey.mockClear()
      behavior = 'ok'
      setAutoSyncEnabled(true)
      await flushMicrotasks()
      expect(clearNotificationByKey).toHaveBeenCalledWith(
        S3_AUTO_SYNC_TRANSIENT_NOTIFICATION_KEY,
      )
      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()
      expect(pushPendingChanges).toHaveBeenCalledTimes(3)

      // 2. pausedAuth は autoSync OFF → ON では解除されない
      behavior = 'auth'
      setAutoSyncEnabled(false)
      await flushMicrotasks()
      setAutoSyncEnabled(true)
      await flushMicrotasks()
      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()
      expect(syncStore.isAutoSyncPausedByAuthError()).toBe(true)

      setAutoSyncEnabled(false)
      await flushMicrotasks()
      setAutoSyncEnabled(true)
      await flushMicrotasks()
      expect(syncStore.isAutoSyncPausedByAuthError()).toBe(true)

      // 3. conflict も autoSync OFF → ON では解除されない
      behavior = 'conflict'
      await syncStore.handleSyncNow()
      await flushMicrotasks()
      expect(syncStore.syncConflict()).not.toBeNull()

      setAutoSyncEnabled(false)
      await flushMicrotasks()
      setAutoSyncEnabled(true)
      await flushMicrotasks()
      expect(syncStore.syncConflict()).not.toBeNull()
    } finally {
      disposeFn?.()
    }
  })

  it('byosConfig 変更および hasPendingChanges=false 時は pausedAuth/transientFailure を解除しつつ conflict は維持する', async () => {
    let disposeFn = () => {}
    try {
      let behavior: 'transient' | 'auth' | 'conflict' = 'auth'
      const [byosConfig, setByosConfig] = createSignal(makeS3WriteConfig())
      const [hasPendingChanges, setHasPendingChanges] = createSignal(true)
      const pushPendingChanges = vi.fn(async (): Promise<TransactionResult> => {
        if (behavior === 'auth') {
          throw new RemoteAuthError('Access denied')
        }
        if (behavior === 'transient') {
          throw new Error('Network error')
        }
        return {
          status: 'conflict',
          remoteNotes: [],
          remoteTags: [],
          remoteRevision: 'rev-remote',
        }
      })
      const clearNotificationByKey = vi.fn()
      let syncStore!: ReturnType<typeof createByosSyncStore>

      createRoot((dispose) => {
        disposeFn = dispose
        syncStore = createByosSyncStore({
          byosConfig,
          workspaces: () => [],
          activeWorkspaceId: () => 'ws-1',
          snapshotStore: dummySnapshotStore,
          isByos: () => true,
          isAuthenticated: () => true,
          isAnyModalOpen: () => false,
          isSyncing: () => false,
          autoSyncEnabled: () => true,
          hasPendingChanges,
          revision: () => 'rev-1',
          syncFromRemote: vi.fn(async () => undefined),
          checkRemoteUpdate: vi.fn(async () => false),
          pushPendingChanges,
          acceptRemoteConflict: vi.fn(async () => undefined),
          pushPersistentNotification: vi.fn(),
          clearNotificationByKey,
          isNotificationDismissed: () => false,
          resetDismissedNotification: vi.fn(),
        })
      })

      // 1. byosConfig 変更で pausedAuth が解除・通知クリアされる
      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()
      expect(syncStore.isAutoSyncPausedByAuthError()).toBe(true)

      clearNotificationByKey.mockClear()
      setByosConfig(makeS3WriteConfig({ s3Region: 'us-east-1' }))
      await flushMicrotasks()
      expect(syncStore.isAutoSyncPausedByAuthError()).toBe(false)
      expect(clearNotificationByKey).toHaveBeenCalledWith(
        S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY,
      )

      // 2. hasPendingChanges=false で transientFailure 通知がクリアされる
      behavior = 'transient'
      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()
      await vi.advanceTimersByTimeAsync(
        POLLING_INTERVAL_MS - AUTO_PUSH_DEBOUNCE_MS,
      )
      await flushMicrotasks()
      clearNotificationByKey.mockClear()
      setHasPendingChanges(false)
      await flushMicrotasks()
      expect(clearNotificationByKey).toHaveBeenCalledWith(
        S3_AUTO_SYNC_TRANSIENT_NOTIFICATION_KEY,
      )

      // 3. conflict は byosConfig 変更・hasPendingChanges=false でも維持される
      setHasPendingChanges(true)
      await flushMicrotasks()
      behavior = 'conflict'
      await syncStore.handleSyncNow()
      await flushMicrotasks()
      expect(syncStore.syncConflict()).not.toBeNull()

      setByosConfig(makeS3WriteConfig({ s3Region: 'ap-northeast-1' }))
      await flushMicrotasks()
      expect(syncStore.syncConflict()).not.toBeNull()

      setHasPendingChanges(false)
      await flushMicrotasks()
      expect(syncStore.syncConflict()).not.toBeNull()
    } finally {
      disposeFn?.()
    }
  })

  it('pending-sync 通知の表示・自動解除マトリクス、アクション配線、disabled 連動、locale 追従を検証する', async () => {
    let disposeFn = () => {}
    try {
      const [isAuthenticated, setIsAuthenticated] = createSignal(true)
      const [hasPendingChanges, setHasPendingChanges] = createSignal(true)
      const [autoSyncEnabled, setAutoSyncEnabled] = createSignal(false)
      const [isSyncing, setIsSyncing] = createSignal(false)
      const [locale, setLocale] = createSignal<'en' | 'ja'>('en')
      let pushBehavior: 'ok' | 'conflict' | 'auth' | 'transient' = 'ok'
      const pushPendingChanges = vi.fn(async (): Promise<TransactionResult> => {
        if (pushBehavior === 'conflict') {
          return {
            status: 'conflict',
            remoteNotes: [],
            remoteTags: [],
            remoteRevision: 'rev-remote',
          }
        }
        if (pushBehavior === 'auth') {
          throw new RemoteAuthError('Invalid credentials')
        }
        if (pushBehavior === 'transient') {
          throw new Error('Network timeout')
        }
        return {
          status: 'committed',
          notes: [],
          tags: [],
          revision: 'rev-2',
        }
      })
      const onRequestDiscardPendingChanges = vi.fn()
      const pushPersistentNotification = vi.fn()
      const clearNotificationByKey = vi.fn()
      let syncStore!: ReturnType<typeof createByosSyncStore>

      createRoot((dispose) => {
        disposeFn = dispose
        syncStore = createByosSyncStore({
          byosConfig: () => makeS3WriteConfig(),
          workspaces: () => [],
          activeWorkspaceId: () => 'ws-1',
          snapshotStore: dummySnapshotStore,
          isByos: () => true,
          isAuthenticated,
          isAnyModalOpen: () => false,
          isSyncing,
          autoSyncEnabled,
          hasPendingChanges,
          revision: () => 'rev-1',
          locale,
          syncFromRemote: vi.fn(async () => undefined),
          checkRemoteUpdate: vi.fn(async () => false),
          pushPendingChanges,
          onRequestDiscardPendingChanges,
          acceptRemoteConflict: vi.fn(async () => undefined),
          pushPersistentNotification,
          clearNotificationByKey,
          isNotificationDismissed: () => false,
          resetDismissedNotification: vi.fn(),
        })
      })

      // マトリクス行5: 認証済 + 未同期あり + 自動同期OFF + 異常通知なし → pending-sync 表示
      await flushMicrotasks()
      expect(pushPersistentNotification).toHaveBeenCalledTimes(1)
      const initialOpts = pushPersistentNotification.mock.calls[0][0]
      expect(initialOpts).toMatchObject({
        key: PENDING_SYNC_NOTIFICATION_KEY,
        variant: 'warning',
        dismissible: false,
        alsoToast: false,
        title: 'Unsynced changes',
      })
      expect(initialOpts.actions).toHaveLength(2)
      expect(initialOpts.actions[0].label).toBe('Save to remote')
      expect(initialOpts.actions[0].variant).toBe('primary')
      expect(initialOpts.actions[1].label).toBe('Discard local')
      expect(initialOpts.actions[1].variant).toBe('danger-soft')

      // isSyncing 連動
      expect(initialOpts.actions[0].disabled()).toBe(false)
      expect(initialOpts.actions[1].disabled()).toBe(false)
      setIsSyncing(true)
      flush()
      expect(initialOpts.actions[0].disabled()).toBe(true)
      expect(initialOpts.actions[1].disabled()).toBe(true)
      setIsSyncing(false)
      flush()

      // Save / Discard の onClick 実行先
      initialOpts.actions[0].onClick()
      await flushMicrotasks()
      expect(pushPendingChanges).toHaveBeenCalledTimes(1)
      initialOpts.actions[1].onClick()
      expect(onRequestDiscardPendingChanges).toHaveBeenCalledTimes(1)

      // locale 切替時に再発行されて日本語文言へ更新される
      pushPersistentNotification.mockClear()
      setLocale('ja')
      await flushMicrotasks()
      expect(pushPersistentNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          key: PENDING_SYNC_NOTIFICATION_KEY,
          title: '未同期の変更があります',
          variant: 'warning',
          dismissible: false,
          alsoToast: false,
        }),
      )

      // マトリクス行1: 未認証 → clearNotificationByKey で解除
      clearNotificationByKey.mockClear()
      setIsAuthenticated(false)
      await flushMicrotasks()
      expect(clearNotificationByKey).toHaveBeenCalledWith(
        PENDING_SYNC_NOTIFICATION_KEY,
      )
      setIsAuthenticated(true)
      await flushMicrotasks()

      // マトリクス行2: hasPendingChanges=false → clearNotificationByKey で解除
      clearNotificationByKey.mockClear()
      setHasPendingChanges(false)
      await flushMicrotasks()
      expect(clearNotificationByKey).toHaveBeenCalledWith(
        PENDING_SYNC_NOTIFICATION_KEY,
      )
      setHasPendingChanges(true)
      await flushMicrotasks()

      // マトリクス行3: isS3AutoSyncActive=true → clearNotificationByKey で解除
      clearNotificationByKey.mockClear()
      setAutoSyncEnabled(true)
      await flushMicrotasks()
      expect(clearNotificationByKey).toHaveBeenCalledWith(
        PENDING_SYNC_NOTIFICATION_KEY,
      )

      // マトリクス行4a: sync-conflict との排他
      setAutoSyncEnabled(false)
      await flushMicrotasks()
      clearNotificationByKey.mockClear()
      pushPersistentNotification.mockClear()
      pushBehavior = 'conflict'
      await syncStore.handleSyncNow()
      await flushMicrotasks()
      expect(clearNotificationByKey).toHaveBeenCalledWith(
        PENDING_SYNC_NOTIFICATION_KEY,
      )
      expect(pushPersistentNotification).toHaveBeenCalledWith(
        expect.objectContaining({ key: SYNC_CONFLICT_NOTIFICATION_KEY }),
      )

      // マトリクス行4b: s3-auto-sync-auth-error との排他
      await syncStore.handleResolveSyncAcceptRemote()
      await flushMicrotasks()
      clearNotificationByKey.mockClear()
      pushPersistentNotification.mockClear()
      pushBehavior = 'auth'
      setAutoSyncEnabled(true)
      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()
      expect(clearNotificationByKey).toHaveBeenCalledWith(
        PENDING_SYNC_NOTIFICATION_KEY,
      )
      expect(pushPersistentNotification).toHaveBeenCalledWith(
        expect.objectContaining({ key: S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY }),
      )

      // マトリクス行4c: s3-auto-sync-transient-error との排他
      syncStore.resumeAutoSync()
      setAutoSyncEnabled(false)
      await flushMicrotasks()
      clearNotificationByKey.mockClear()
      pushPersistentNotification.mockClear()
      pushBehavior = 'transient'
      setAutoSyncEnabled(true)
      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()
      await vi.advanceTimersByTimeAsync(
        POLLING_INTERVAL_MS - AUTO_PUSH_DEBOUNCE_MS,
      )
      await flushMicrotasks()
      expect(clearNotificationByKey).toHaveBeenCalledWith(
        PENDING_SYNC_NOTIFICATION_KEY,
      )
      expect(pushPersistentNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          key: S3_AUTO_SYNC_TRANSIENT_NOTIFICATION_KEY,
        }),
      )
    } finally {
      disposeFn?.()
    }
  })

  it('discardPendingChanges 未指定時は認証・一時エラー通知のアクションが Save to remote の 1 件のみになる', async () => {
    let disposeFn = () => {}
    try {
      let behavior: 'transient' | 'auth' = 'auth'
      const [isSyncing, setIsSyncing] = createSignal(false)
      const [byosConfig, setByosConfig] = createSignal(makeS3WriteConfig())
      const pushPersistentNotification = vi.fn()

      createRoot((dispose) => {
        disposeFn = dispose
        createByosSyncStore({
          byosConfig,
          workspaces: () => [],
          activeWorkspaceId: () => 'ws-1',
          snapshotStore: dummySnapshotStore,
          isByos: () => true,
          isAuthenticated: () => true,
          isAnyModalOpen: () => false,
          isSyncing,
          autoSyncEnabled: () => true,
          hasPendingChanges: () => true,
          revision: () => 'rev-1',
          syncFromRemote: vi.fn(async () => undefined),
          checkRemoteUpdate: vi.fn(async () => false),
          pushPendingChanges: vi.fn(async () => {
            if (behavior === 'auth') {
              throw new RemoteAuthError('Access denied')
            }
            throw new Error('Network timeout')
          }),
          acceptRemoteConflict: vi.fn(async () => undefined),
          pushPersistentNotification,
          clearNotificationByKey: vi.fn(),
          isNotificationDismissed: () => false,
          resetDismissedNotification: vi.fn(),
        })
      })

      // 1. 認証エラー通知: 1 件のみ・isSyncing 連動
      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()
      const authOpts = pushPersistentNotification.mock.calls.at(-1)?.[0]
      expect(authOpts.key).toBe(S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY)
      expect(authOpts.actions).toHaveLength(1)
      expect(authOpts.actions[0].label).toBe('Save to remote')
      expect(authOpts.actions[0].variant).toBe('primary')
      expect(authOpts.actions[0].disabled()).toBe(false)
      setIsSyncing(true)
      flush()
      expect(authOpts.actions[0].disabled()).toBe(true)
      setIsSyncing(false)
      flush()

      // 2. 一時エラー通知: 1 件のみ
      behavior = 'transient'
      pushPersistentNotification.mockClear()
      setByosConfig(makeS3WriteConfig({ s3Region: 'us-west-2' }))
      await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
      await flushMicrotasks()
      await vi.advanceTimersByTimeAsync(
        POLLING_INTERVAL_MS - AUTO_PUSH_DEBOUNCE_MS,
      )
      await flushMicrotasks()
      const transientOpts = pushPersistentNotification.mock.calls.at(-1)?.[0]
      expect(transientOpts.key).toBe(S3_AUTO_SYNC_TRANSIENT_NOTIFICATION_KEY)
      expect(transientOpts.actions).toHaveLength(1)
      expect(transientOpts.actions[0].label).toBe('Save to remote')
      expect(transientOpts.actions[0].variant).toBe('primary')
    } finally {
      disposeFn?.()
    }
  })

  it('sync-conflict 通知のアクションも isSyncing 連動で disabled になる', async () => {
    let disposeFn = () => {}
    try {
      const [isSyncing, setIsSyncing] = createSignal(false)
      const pushPersistentNotification = vi.fn()
      let syncStore!: ReturnType<typeof createByosSyncStore>

      createRoot((dispose) => {
        disposeFn = dispose
        syncStore = createByosSyncStore({
          byosConfig: () => makeS3WriteConfig(),
          workspaces: () => [],
          activeWorkspaceId: () => 'ws-1',
          snapshotStore: dummySnapshotStore,
          isByos: () => true,
          isAuthenticated: () => true,
          isAnyModalOpen: () => false,
          isSyncing,
          autoSyncEnabled: () => false,
          hasPendingChanges: () => true,
          revision: () => 'rev-1',
          syncFromRemote: vi.fn(async () => undefined),
          checkRemoteUpdate: vi.fn(async () => false),
          pushPendingChanges: vi.fn(async (): Promise<TransactionResult> => ({
            status: 'conflict',
            remoteNotes: [],
            remoteTags: [],
            remoteRevision: 'rev-remote',
          })),
          acceptRemoteConflict: vi.fn(async () => undefined),
          pushPersistentNotification,
          clearNotificationByKey: vi.fn(),
          isNotificationDismissed: () => false,
          resetDismissedNotification: vi.fn(),
        })
      })

      await syncStore.handleSyncNow()
      await flushMicrotasks()
      const conflictOpts = pushPersistentNotification.mock.calls.at(-1)?.[0]
      expect(conflictOpts.key).toBe(SYNC_CONFLICT_NOTIFICATION_KEY)
      expect(conflictOpts.actions[0].disabled()).toBe(false)
      expect(conflictOpts.actions[1].disabled()).toBe(false)
      setIsSyncing(true)
      flush()
      expect(conflictOpts.actions[0].disabled()).toBe(true)
      expect(conflictOpts.actions[1].disabled()).toBe(true)
    } finally {
      disposeFn?.()
    }
  })
})
