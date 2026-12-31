import { createRoot, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LOCALE_STORAGE_KEY } from '../domain/i18n'
import { createLocaleStore } from './localeStore'

function createMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(initial))
  return {
    getItem(key: string) {
      return data.get(key) ?? null
    },
    setItem(key: string, value: string) {
      data.set(key, value)
    },
  }
}

describe('createLocaleStore', () => {
  it('保存済み・環境変数・navigator.languageの優先順で初期ロケールを解決する', () => {
    createRoot((dispose) => {
      try {
        const storage = createMemoryStorage({ [LOCALE_STORAGE_KEY]: 'ja' })
        const store = createLocaleStore({
          storage,
          envDefaultLocale: 'en',
          navigatorLanguage: 'en-US',
        })
        expect(store.locale()).toBe('ja')
      } finally {
        dispose()
      }
    })

    createRoot((dispose) => {
      try {
        const storage = createMemoryStorage()
        const store = createLocaleStore({
          storage,
          envDefaultLocale: 'ja',
          navigatorLanguage: 'en-US',
        })
        expect(store.locale()).toBe('ja')
      } finally {
        dispose()
      }
    })

    createRoot((dispose) => {
      try {
        const storage = createMemoryStorage()
        const store = createLocaleStore({
          storage,
          envDefaultLocale: undefined,
          navigatorLanguage: 'ja-JP',
        })
        expect(store.locale()).toBe('ja')
      } finally {
        dispose()
      }
    })

    createRoot((dispose) => {
      try {
        const storage = createMemoryStorage()
        const store = createLocaleStore({
          storage,
          envDefaultLocale: undefined,
          navigatorLanguage: 'en-US',
        })
        expect(store.locale()).toBe('en')
      } finally {
        dispose()
      }
    })
  })

  it('setLocale で状態と localStorage を更新する', () => {
    let dispose!: () => void
    const storage = createMemoryStorage()
    const store = createRoot((d) => {
      dispose = d
      return createLocaleStore({
        storage,
        envDefaultLocale: 'en',
        navigatorLanguage: 'en-US',
      })
    })
    try {
      expect(store.locale()).toBe('en')

      store.setLocale('ja')
      flush()
      expect(store.locale()).toBe('ja')
      expect(storage.getItem(LOCALE_STORAGE_KEY)).toBe('ja')

      store.setLocale('en')
      flush()
      expect(store.locale()).toBe('en')
      expect(storage.getItem(LOCALE_STORAGE_KEY)).toBe('en')
    } finally {
      dispose()
    }
  })

  it('syncFromStorage で書き込みを伴わずに状態を再同期し、削除時はフォールバック解決する', () => {
    const data = new Map<string, string>()
    let setCalls = 0
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => {
        setCalls += 1
        data.set(key, value)
      },
    }
    let dispose!: () => void
    const store = createRoot((d) => {
      dispose = d
      return createLocaleStore({
        storage,
        envDefaultLocale: 'en',
        navigatorLanguage: 'en-US',
      })
    })
    try {
      expect(store.locale()).toBe('en')

      data.set(LOCALE_STORAGE_KEY, 'ja')
      store.syncFromStorage()
      flush()
      expect(store.locale()).toBe('ja')
      expect(setCalls).toBe(0)

      data.delete(LOCALE_STORAGE_KEY)
      store.syncFromStorage()
      flush()
      expect(store.locale()).toBe('en')
      expect(setCalls).toBe(0)
    } finally {
      dispose()
    }
  })

  it('既定ストレージ（kvStore）と document.documentElement.lang に反映される', () => {
    const storeMap = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storeMap.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storeMap.set(key, value)
      },
      removeItem: (key: string) => {
        storeMap.delete(key)
      },
    })
    const mockRoot = { lang: '' }
    vi.stubGlobal('document', { documentElement: mockRoot })

    let dispose!: () => void
    const store = createRoot((d) => {
      dispose = d
      return createLocaleStore({
        envDefaultLocale: 'en',
        navigatorLanguage: 'en-US',
      })
    })
    try {
      flush()
      expect(store.locale()).toBe('en')
      expect(mockRoot.lang).toBe('en')

      store.setLocale('ja')
      flush()
      expect(store.locale()).toBe('ja')
      expect(mockRoot.lang).toBe('ja')
      expect(storeMap.get(LOCALE_STORAGE_KEY)).toBe('ja')
    } finally {
      dispose()
    }
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})
