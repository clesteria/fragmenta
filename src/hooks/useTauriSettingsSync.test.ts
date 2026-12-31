import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Locale } from '../domain/i18n'
import type {
  ExternalSettingsAppliedEvent,
  SettingsConflictChoice,
  SettingsWorkspaceConflict,
} from '../storage/settingsMerge'
import {
  useTauriSettingsSync,
  type SettingsSyncAdapter,
} from './useTauriSettingsSync'

function createMockEnv() {
  const windowListeners = new Map<string, Set<EventListener>>()
  const documentListeners = new Map<string, Set<EventListener>>()

  const mockWindow = {
    addEventListener: vi.fn((type: string, listener: EventListener) => {
      if (!windowListeners.has(type)) {
        windowListeners.set(type, new Set())
      }
      windowListeners.get(type)!.add(listener)
    }),
    removeEventListener: vi.fn((type: string, listener: EventListener) => {
      windowListeners.get(type)?.delete(listener)
    }),
    dispatch(type: string) {
      for (const listener of windowListeners.get(type) ?? []) {
        listener(new Event(type))
      }
    },
  }

  const mockDocument = {
    visibilityState: 'visible' as DocumentVisibilityState,
    addEventListener: vi.fn((type: string, listener: EventListener) => {
      if (!documentListeners.has(type)) {
        documentListeners.set(type, new Set())
      }
      documentListeners.get(type)!.add(listener)
    }),
    removeEventListener: vi.fn((type: string, listener: EventListener) => {
      documentListeners.get(type)?.delete(listener)
    }),
    dispatch(type: string) {
      for (const listener of documentListeners.get(type) ?? []) {
        listener(new Event(type))
      }
    },
  }

  return { mockWindow, mockDocument, windowListeners, documentListeners }
}

function createHarness(initialLocale: Locale = 'en', initialWsId = 'ws-1') {
  let corruptionListener: ((corrupted: boolean) => void) | null = null
  let externalListener: ((event: ExternalSettingsAppliedEvent) => void) | null =
    null
  let conflictResolver:
    | ((conflict: SettingsWorkspaceConflict) => Promise<SettingsConflictChoice>)
    | null = null

  const disposeCorruption = vi.fn()
  const disposeExternal = vi.fn()
  const reloadSettingsFromDisk = vi.fn(async () => {})
  const setSettingsConflictResolver = vi.fn(
    (
      resolver:
        | ((
            conflict: SettingsWorkspaceConflict,
          ) => Promise<SettingsConflictChoice>)
        | null,
    ) => {
      conflictResolver = resolver
    },
  )

  const adapter: SettingsSyncAdapter = {
    onSettingsCorruption: vi.fn((listener) => {
      corruptionListener = listener
      return disposeCorruption
    }),
    onExternalSettingsApplied: vi.fn((listener) => {
      externalListener = listener
      return disposeExternal
    }),
    reloadSettingsFromDisk,
    setSettingsConflictResolver,
  }

  const pushPersistentNotification = vi.fn()
  const clearNotificationByKey = vi.fn()
  const syncThemeFromStorage = vi.fn()
  const syncLocaleFromStorage = vi.fn()
  const reloadWorkspaces = vi.fn(async () => {})
  const reloadViewPrefsFromStorage = vi.fn()

  let dispose!: () => void
  const result = createRoot((d) => {
    dispose = d
    const [locale, setLocale] = createSignal<Locale>(initialLocale)
    const [activeWorkspaceId, setActiveWorkspaceId] =
      createSignal<string>(initialWsId)
    const hook = useTauriSettingsSync({
      locale,
      activeWorkspaceId,
      pushPersistentNotification,
      clearNotificationByKey,
      syncThemeFromStorage,
      syncLocaleFromStorage,
      reloadWorkspaces,
      reloadViewPrefsFromStorage,
      adapter,
    })
    return {
      hook,
      setLocale,
      setActiveWorkspaceId,
    }
  })
  flush()

  return {
    ...result,
    dispose,
    adapter,
    disposeCorruption,
    disposeExternal,
    reloadSettingsFromDisk,
    setSettingsConflictResolver,
    pushPersistentNotification,
    clearNotificationByKey,
    syncThemeFromStorage,
    syncLocaleFromStorage,
    reloadWorkspaces,
    reloadViewPrefsFromStorage,
    emitCorruption(corrupted: boolean) {
      corruptionListener?.(corrupted)
    },
    emitExternal(event: ExternalSettingsAppliedEvent) {
      externalListener?.(event)
    },
    getConflictResolver() {
      return conflictResolver
    },
  }
}

describe('useTauriSettingsSync', () => {
  let env: ReturnType<typeof createMockEnv>

  beforeEach(() => {
    env = createMockEnv()
    vi.stubGlobal('window', env.mockWindow)
    vi.stubGlobal('document', env.mockDocument)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('settings.json の破損通知と復旧クリアを locale に応じて処理する', () => {
    const h = createHarness('en')
    try {
      h.emitCorruption(true)
      expect(h.pushPersistentNotification).toHaveBeenCalledTimes(1)
      expect(h.pushPersistentNotification).toHaveBeenLastCalledWith({
        key: 'settings-json-corrupted',
        variant: 'error',
        message:
          'settings.json contains a syntax error. Automatic overwriting is paused until it is fixed.',
      })

      h.setLocale('ja')
      flush()
      h.emitCorruption(true)
      expect(h.pushPersistentNotification).toHaveBeenLastCalledWith({
        key: 'settings-json-corrupted',
        variant: 'error',
        message:
          'settings.json に構文エラーがあるため、修正されるまで自動上書きを停止しています。',
      })

      h.emitCorruption(false)
      expect(h.clearNotificationByKey).toHaveBeenCalledWith(
        'settings-json-corrupted',
      )
    } finally {
      h.dispose()
    }
  })

  it('外部変更イベントの各フィールドに応じて適切な同期コールバックを呼ぶ', () => {
    const h = createHarness('en', 'ws-active')
    try {
      h.emitExternal({
        workspacesChanged: false,
        changedPrefsWorkspaceIds: [],
      })
      expect(h.syncThemeFromStorage).not.toHaveBeenCalled()
      expect(h.syncLocaleFromStorage).not.toHaveBeenCalled()
      expect(h.reloadWorkspaces).not.toHaveBeenCalled()
      expect(h.reloadViewPrefsFromStorage).not.toHaveBeenCalled()

      h.emitExternal({
        theme: 'dark',
        locale: 'ja',
        workspacesChanged: true,
        changedPrefsWorkspaceIds: ['ws-other'],
      })
      expect(h.syncThemeFromStorage).toHaveBeenCalledTimes(1)
      expect(h.syncLocaleFromStorage).toHaveBeenCalledTimes(1)
      expect(h.reloadWorkspaces).toHaveBeenCalledTimes(1)
      expect(h.reloadViewPrefsFromStorage).not.toHaveBeenCalled()

      h.emitExternal({
        workspacesChanged: false,
        changedPrefsWorkspaceIds: ['ws-other', 'ws-active'],
      })
      expect(h.reloadViewPrefsFromStorage).toHaveBeenCalledTimes(1)
    } finally {
      h.dispose()
    }
  })

  it('window focus および document visibilityState === visible 時にディスクから再読込する', () => {
    const h = createHarness()
    try {
      env.mockWindow.dispatch('focus')
      expect(h.reloadSettingsFromDisk).toHaveBeenCalledTimes(1)

      env.mockDocument.visibilityState = 'hidden'
      env.mockDocument.dispatch('visibilitychange')
      expect(h.reloadSettingsFromDisk).toHaveBeenCalledTimes(1)

      env.mockDocument.visibilityState = 'visible'
      env.mockDocument.dispatch('visibilitychange')
      expect(h.reloadSettingsFromDisk).toHaveBeenCalledTimes(2)
    } finally {
      h.dispose()
    }
  })

  it('競合リゾルバの呼び出しと選択結果による Promise 解決・no-op を処理する', async () => {
    const h = createHarness()
    try {
      // 待機中競合なしでは no-op
      expect(() => h.hook.handleChooseSettingsConflict('cancel')).not.toThrow()
      expect(h.hook.pendingSettingsConflict()).toBeNull()

      const conflict: SettingsWorkspaceConflict = {
        workspaceId: 'ws-1',
        workspaceName: 'Work',
        changedFields: ['name'],
      }
      const resolver = h.getConflictResolver()
      expect(resolver).not.toBeNull()

      const choices: SettingsConflictChoice[] = [
        'use-file',
        'keep-app',
        'cancel',
      ]
      for (const choice of choices) {
        const promise = resolver!(conflict)
        flush()
        expect(h.hook.pendingSettingsConflict()?.conflict).toEqual(conflict)

        h.hook.handleChooseSettingsConflict(choice)
        flush()
        expect(h.hook.pendingSettingsConflict()).toBeNull()
        await expect(promise).resolves.toBe(choice)
      }
    } finally {
      h.dispose()
    }
  })

  it('スコープ破棄時に全購読・リスナー・競合リゾルバを確実に解除する', () => {
    const h = createHarness()
    expect(env.windowListeners.get('focus')?.size).toBe(1)
    expect(env.documentListeners.get('visibilitychange')?.size).toBe(1)
    expect(h.setSettingsConflictResolver).toHaveBeenCalledTimes(1)

    h.dispose()

    expect(h.disposeCorruption).toHaveBeenCalledTimes(1)
    expect(h.disposeExternal).toHaveBeenCalledTimes(1)
    expect(env.windowListeners.get('focus')?.size).toBe(0)
    expect(env.documentListeners.get('visibilitychange')?.size).toBe(0)
    expect(h.setSettingsConflictResolver).toHaveBeenLastCalledWith(null)
  })
})
