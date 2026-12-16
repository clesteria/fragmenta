import { createRoot, createSignal } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RemoteAuthError, type ByosConfig } from '../byos'
import type { TransactionResult } from '../repositories'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'
import {
  AUTO_PUSH_DEBOUNCE_MS,
  createByosSyncStore,
  POLLING_INTERVAL_MS,
  S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY,
  SYNC_CONFLICT_NOTIFICATION_KEY,
} from './byosSyncStore'

function makeS3WriteConfig(overrides: Partial<ByosConfig> = {}): ByosConfig {
  return {
    mode: 'remote',
    provider: 's3',
    gitlabUrl: 'https://gitlab.com',
    projectId: '',
    branch: 'main',
    filePath: 'data/notes.json',
    clientId: '',
    s3Endpoint: 'https://s3.example.com',
    s3Region: 'auto',
    s3Bucket: 'my-bucket',
    s3Prefix: 'fragmenta',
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
  let windowListeners: Map<string, Set<() => void>>

  beforeEach(() => {
    vi.useFakeTimers()
    mockNavigator = { onLine: true }
    windowListeners = new Map()
    vi.stubGlobal('document', { visibilityState: 'visible' })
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
      const [byosConfig] = createSignal(makeS3WriteConfig())
      const [workspaces] = createSignal<WorkspaceMeta[]>([])
      const [activeWorkspaceId] = createSignal('ws-1')
      const [hasPendingChanges, setHasPendingChanges] = createSignal(true)

      createByosSyncStore({
        byosConfig,
        workspaces,
        activeWorkspaceId,
        snapshotStore: dummySnapshotStore,
        isByos: () => true,
        isAuthenticated: () => true,
        isAnyModalOpen: () => false,
        isDeleteUndoActive: () => false,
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

    disposeFn()
  })

  it('公開 S3・GitLab・autoSync OFF・deleteUndo 中は自動 push されず、deleteUndo 解除後 5 秒で実行される', async () => {
    let disposeFn = () => {}
    const pushPendingChanges = vi.fn(async (): Promise<TransactionResult> => ({
      status: 'committed',
      notes: [],
      tags: [],
      revision: 'rev-2',
    }))
    const checkRemoteUpdate = vi.fn(async () => false)

    const [byosConfig, setByosConfig] = createSignal(
      makeS3WriteConfig({
        s3AccessKeyId: '',
        s3SecretAccessKey: '',
        s3PublicUrl: 'https://pub.example.com',
      }),
    )
    const [autoSyncEnabled, setAutoSyncEnabled] = createSignal(true)
    const [isDeleteUndoActive, setIsDeleteUndoActive] = createSignal(false)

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
        isDeleteUndoActive,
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

    // 4. S3 + autoSync ON だが deleteUndo 中は抑止される
    setAutoSyncEnabled(true)
    setIsDeleteUndoActive(true)
    await vi.advanceTimersByTimeAsync(POLLING_INTERVAL_MS)
    await flushMicrotasks()
    expect(pushPendingChanges).not.toHaveBeenCalled()

    // 5. deleteUndo 終了後 5 秒で自動 push 実行
    setIsDeleteUndoActive(false)
    await vi.advanceTimersByTimeAsync(AUTO_PUSH_DEBOUNCE_MS)
    await flushMicrotasks()
    expect(pushPendingChanges).toHaveBeenCalledTimes(1)

    disposeFn()
  })

  it('オフライン時はスキップしオンライン復帰で再開、一時エラーは 30 秒ポーリングで再試行し認証エラーは停止・警告・手動同期で復帰する', async () => {
    let disposeFn = () => {}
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
        isDeleteUndoActive: () => false,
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

    disposeFn()
  })

  it('同期競合発生時に消去不可の通知を登録し、解決操作またはワークスペース切替で自動クリアする', async () => {
    let disposeFn = () => {}
    let conflictOnPush = true
    const pushPendingChanges = vi.fn(async (): Promise<TransactionResult> => {
      if (conflictOnPush) {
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
        isDeleteUndoActive: () => false,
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

    // 2. Load latest アクション実行 → acceptRemoteConflict 後に通知クリア
    pushedOpts.actions[0].onClick()
    await flushMicrotasks()
    expect(acceptRemoteConflict).toHaveBeenCalledWith([], [], 'rev-remote')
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

    // 4. 再競合後、Overwrite with local アクションで forceOverwrite 実行・解決
    clearNotificationByKey.mockClear()
    await syncStore.handleSyncNow()
    await flushMicrotasks()
    const overwriteOpts = pushPersistentNotification.mock.calls.at(-1)?.[0]
    conflictOnPush = false
    overwriteOpts.actions[1].onClick()
    await flushMicrotasks()
    expect(pushPendingChanges).toHaveBeenLastCalledWith({
      forceOverwrite: true,
    })
    expect(syncStore.syncConflict()).toBeNull()
    expect(clearNotificationByKey).toHaveBeenCalledWith(
      SYNC_CONFLICT_NOTIFICATION_KEY,
    )

    disposeFn()
  })
})
