import { createRoot, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { THEME_STORAGE_KEY } from '../hooks/useTheme'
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
})
