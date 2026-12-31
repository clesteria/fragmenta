import { createEffect, createSignal } from 'solid-js'
import {
  LOCALE_STORAGE_KEY,
  resolveRuntimeLocale,
  type Locale,
} from '../domain/i18n'

import { kvStore } from '../storage/kvStore'

export interface CreateLocaleStoreOptions {
  storage?: Pick<Storage, 'getItem' | 'setItem'>
  envDefaultLocale?: unknown
  navigatorLanguage?: unknown
}

function getDefaultStorage(): Pick<Storage, 'getItem' | 'setItem'> | undefined {
  return kvStore
}

/**
 * 表示言語（en / ja）の保持・切替を管理するストア。
 */
export function createLocaleStore(options: CreateLocaleStoreOptions = {}) {
  const storage = options.storage ?? getDefaultStorage()
  const initialLocale = resolveRuntimeLocale({
    storage,
    envDefaultLocale: options.envDefaultLocale,
    navigatorLanguage: options.navigatorLanguage,
  })

  const [locale, setLocaleState] = createSignal<Locale>(initialLocale)

  createEffect(locale, (currentLocale) => {
    if (typeof document === 'undefined') return
    document.documentElement.lang = currentLocale
  })

  const setLocale = (next: Locale) => {
    setLocaleState(next)
    try {
      storage?.setItem(LOCALE_STORAGE_KEY, next)
    } catch {
      // ストレージ書き込み不可時は状態のみ更新する
    }
  }

  const syncFromStorage = () => {
    setLocaleState(
      resolveRuntimeLocale({
        storage,
        envDefaultLocale: options.envDefaultLocale,
        navigatorLanguage: options.navigatorLanguage,
      }),
    )
  }

  return {
    locale,
    setLocale,
    syncFromStorage,
  }
}
