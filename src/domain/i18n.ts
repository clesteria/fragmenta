export type Locale = 'en' | 'ja'

export type LocalizedText = Record<Locale, string>

export const LOCALE_STORAGE_KEY = 'fragmenta_locale_v1'
export const DEFAULT_LOCALE: Locale = 'en'

export interface ResolveInitialLocaleOptions {
  storedLocale?: unknown
  envDefaultLocale?: unknown
  navigatorLanguage?: unknown
}

/**
 * 任意の値を対応ロケール（'en' | 'ja'）へ正規化する。
 */
export function parseLocale(value: unknown): Locale | null {
  if (typeof value !== 'string') return null
  const normalized = value.trim().toLowerCase()
  if (normalized === 'en' || normalized === 'ja') {
    return normalized
  }
  return null
}

/**
 * navigator.language 等の言語タグからロケールを推定する。
 */
export function resolveNavigatorLocale(
  navigatorLanguage: unknown,
): Locale | null {
  if (typeof navigatorLanguage !== 'string') return null
  const normalized = navigatorLanguage.trim().toLowerCase()
  if (!normalized) return null
  if (normalized === 'ja' || normalized.startsWith('ja-')) {
    return 'ja'
  }
  return 'en'
}

/**
 * ストレージに保存されたロケールを読み取る。
 */
export function readStoredLocale(
  storage: Pick<Storage, 'getItem'> | undefined = typeof localStorage !==
  'undefined'
    ? localStorage
    : undefined,
): Locale | null {
  try {
    return parseLocale(storage?.getItem(LOCALE_STORAGE_KEY))
  } catch {
    // localStorage が利用できない環境では未設定扱いとする
    return null
  }
}

/**
 * 初期ロケールを「保存値 → VITE_DEFAULT_LOCALE → navigator.language → 'en'」の優先順で解決する。
 */
export function resolveInitialLocale(
  options: ResolveInitialLocaleOptions = {},
): Locale {
  return (
    parseLocale(options.storedLocale) ??
    parseLocale(options.envDefaultLocale) ??
    resolveNavigatorLocale(options.navigatorLanguage) ??
    DEFAULT_LOCALE
  )
}

/**
 * 実行環境（localStorage / VITE_DEFAULT_LOCALE / navigator.language）から初期ロケールを解決する。
 */
export function resolveRuntimeLocale(
  options: ResolveInitialLocaleOptions & {
    storage?: Pick<Storage, 'getItem'>
  } = {},
): Locale {
  const storage =
    options.storage ??
    (typeof localStorage !== 'undefined' ? localStorage : undefined)
  const storedLocale =
    options.storedLocale !== undefined
      ? options.storedLocale
      : readStoredLocale(storage)
  const envDefaultLocale =
    options.envDefaultLocale !== undefined
      ? options.envDefaultLocale
      : import.meta.env?.VITE_DEFAULT_LOCALE
  const navigatorLanguage =
    options.navigatorLanguage !== undefined
      ? options.navigatorLanguage
      : typeof navigator !== 'undefined'
        ? navigator.language
        : undefined

  return resolveInitialLocale({
    storedLocale,
    envDefaultLocale,
    navigatorLanguage,
  })
}

/**
 * 指定ロケールに対応する文言を返す。
 */
export function getLocalizedText(locale: Locale, text: LocalizedText): string {
  return text[locale]
}
