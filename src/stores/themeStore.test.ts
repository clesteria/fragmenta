import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ACCENT_STORAGE_KEY, THEME_STORAGE_KEY } from '../hooks/useTheme'
import { createThemeStore } from './themeStore'

function createMemoryStorage(): Storage {
  const store = new Map<string, string>()
  return {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(key: string) {
      return store.get(key) ?? null
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null
    },
    removeItem(key: string) {
      store.delete(key)
    },
    setItem(key: string, value: string) {
      store.set(key, value)
    },
  }
}

describe('createThemeStore', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('syncFromStorage でテーマキーへの書き戻しなしに状態を再同期し、削除時は system へ戻す', () => {
    const setItemSpy = vi.spyOn(localStorage, 'setItem')
    let dispose!: () => void
    const store = createRoot((d) => {
      dispose = d
      return createThemeStore()
    })

    try {
      expect(store.preference()).toBe('system')

      localStorage.setItem(THEME_STORAGE_KEY, 'dark')
      setItemSpy.mockClear()

      store.syncFromStorage()
      flush()
      expect(store.preference()).toBe('dark')
      expect(setItemSpy).not.toHaveBeenCalledWith(
        THEME_STORAGE_KEY,
        expect.anything(),
      )

      localStorage.removeItem(THEME_STORAGE_KEY)
      setItemSpy.mockClear()

      store.syncFromStorage()
      flush()
      expect(store.preference()).toBe('system')
      expect(setItemSpy).not.toHaveBeenCalledWith(
        THEME_STORAGE_KEY,
        expect.anything(),
      )
    } finally {
      dispose()
    }
  })

  it('setPreference / cycleTheme / matchMedia 変化 / document 反映が連動する', () => {
    const mediaListeners: Array<(event: MediaQueryListEvent) => void> = []
    const removeEventListener = vi.fn()
    const addEventListener = vi.fn(
      (_type: string, cb: (event: MediaQueryListEvent) => void) => {
        mediaListeners.push(cb)
      },
    )
    vi.stubGlobal('window', {
      matchMedia: () => ({
        matches: false,
        addEventListener,
        removeEventListener,
      }),
    })
    const mockRoot = { dataset: {} as DOMStringMap }
    vi.stubGlobal('document', { documentElement: mockRoot })

    const [accent, setAccent] = createSignal<'red' | 'blue' | 'amber'>('blue')
    let dispose!: () => void
    const store = createRoot((d) => {
      dispose = d
      return createThemeStore({ accentColor: accent })
    })

    try {
      flush()
      expect(store.preference()).toBe('system')
      expect(store.resolvedTheme()).toBe('light')
      expect(mockRoot.dataset.theme).toBe('light')
      expect(mockRoot.dataset.accent).toBe('blue')
      expect(localStorage.getItem(ACCENT_STORAGE_KEY)).toBe('blue')

      // matchMedia 変化で system テーマが追従する
      for (const listener of mediaListeners) {
        listener({ matches: true } as MediaQueryListEvent)
      }
      flush()
      expect(store.resolvedTheme()).toBe('dark')
      expect(mockRoot.dataset.theme).toBe('dark')

      // accent 変化で DOM とミラーが更新される
      setAccent('amber')
      flush()
      expect(mockRoot.dataset.accent).toBe('amber')
      expect(localStorage.getItem(ACCENT_STORAGE_KEY)).toBe('amber')

      // cycleTheme: system -> light -> dark -> system
      store.cycleTheme()
      flush()
      expect(store.preference()).toBe('light')
      expect(store.resolvedTheme()).toBe('light')
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')

      store.cycleTheme()
      flush()
      expect(store.preference()).toBe('dark')
      expect(store.resolvedTheme()).toBe('dark')
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')

      store.cycleTheme()
      flush()
      expect(store.preference()).toBe('system')
      expect(store.resolvedTheme()).toBe('dark')
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('system')

      // setPreference の直接指定
      store.setPreference('light')
      flush()
      expect(store.preference()).toBe('light')
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    } finally {
      dispose()
    }

    expect(removeEventListener).toHaveBeenCalledTimes(1)
  })
})
