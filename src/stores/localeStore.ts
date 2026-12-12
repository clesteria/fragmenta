import { createEffect, createSignal } from 'solid-js'
import {
  LOCALE_STORAGE_KEY,
  readStoredLocale,
  resolveInitialLocale,
  type Locale,
} from '../domain/i18n'

export interface CreateLocaleStoreOptions {
  storage?: Pick<Storage, 'getItem' | 'setItem'>
  envDefaultLocale?: unknown
  navigatorLanguage?: unknown
}

function getDefaultStorage(): Pick<Storage, 'getItem' | 'setItem'> | undefined {
  return typeof localStorage !== 'undefined' ? localStorage : undefined
}

function getDefaultNavigatorLanguage(): string | undefined {
  return typeof navigator !== 'undefined' ? navigator.language : undefined
}

/**
 * 表示言語（en / ja）の保持・切替を管理するストア。
 */
export function createLocaleStore(options: CreateLocaleStoreOptions = {}) {
  const storage = options.storage ?? getDefaultStorage()
  const envDefaultLocale =
    options.envDefaultLocale !== undefined
      ? options.envDefaultLocale
      : import.meta.env.VITE_DEFAULT_LOCALE
  const navigatorLanguage =
    options.navigatorLanguage !== undefined
      ? options.navigatorLanguage
      : getDefaultNavigatorLanguage()

  const initialLocale = resolveInitialLocale({
    storedLocale: readStoredLocale(storage),
    envDefaultLocale,
    navigatorLanguage,
  })

  const [locale, setLocaleState] = createSignal<Locale>(initialLocale)

  createEffect(() => {
    if (typeof document === 'undefined') return
    document.documentElement.lang = locale()
  })

  const setLocale = (next: Locale) => {
    setLocaleState(next)
    try {
      storage?.setItem(LOCALE_STORAGE_KEY, next)
    } catch {
      // ストレージ書き込み不可時は状態のみ更新する
    }
  }

  return {
    locale,
    setLocale,
  }
}
