import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  type Accessor,
} from 'solid-js'
import {
  ACCENT_STORAGE_KEY,
  applyThemeToDocument,
  DEFAULT_ACCENT_COLOR,
  THEME_STORAGE_KEY,
  type AccentColor,
  type ResolvedTheme,
  type ThemePreference,
} from '../hooks/useTheme'

import { kvStore } from '../storage/kvStore'

function readStoredPreference(): ThemePreference {
  try {
    const raw = kvStore.getItem(THEME_STORAGE_KEY)
    if (raw === 'light' || raw === 'dark' || raw === 'system') {
      return raw
    }
  } catch {
    // ストレージが利用できない環境では system を返す
  }
  return 'system'
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return 'light'
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

/**
 * One Light / One Dark Pro 既定テーマの切替を管理するストア。
 * アクセントカラーはワークスペース単位設定から受け取り、DOM 反映と FOUC 防止ミラー同期のみ行う。
 */
export function createThemeStore(options?: {
  accentColor?: Accessor<AccentColor>
}) {
  const [preference, setPreferenceState] = createSignal<ThemePreference>(
    readStoredPreference(),
  )
  const [systemTheme, setSystemTheme] =
    createSignal<ResolvedTheme>(getSystemTheme())

  const accentColor = () => options?.accentColor?.() ?? DEFAULT_ACCENT_COLOR

  if (typeof window !== 'undefined' && window.matchMedia) {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light')
    }
    media.addEventListener('change', onChange)
    onCleanup(() => media.removeEventListener('change', onChange))
  }

  const resolvedTheme = createMemo<ResolvedTheme>(() => {
    const pref = preference()
    return pref === 'system' ? systemTheme() : pref
  })

  createEffect(
    () => ({ theme: resolvedTheme(), accent: accentColor() }),
    ({ theme, accent }) => {
      if (typeof document !== 'undefined') {
        applyThemeToDocument(document.documentElement, theme, accent)
      }
      // public/theme-init.js が次回起動時に同期参照するための書き込み専用ミラー
      // Tauri 版で state.json の extraKeys へ書き出されないよう localStorage へ直接書く
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(ACCENT_STORAGE_KEY, accent)
        }
      } catch {
        // ストレージ書き込み不可時は無視する
      }
    },
  )

  const setPreference = (next: ThemePreference) => {
    setPreferenceState(next)
    try {
      kvStore.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // ストレージ書き込み不可時は状態のみ更新する
    }
  }

  const syncFromStorage = () => {
    setPreferenceState(readStoredPreference())
  }

  const cycleTheme = () => {
    const order: ThemePreference[] = ['system', 'light', 'dark']
    const next = order[(order.indexOf(preference()) + 1) % order.length]
    setPreference(next)
  }

  return {
    preference,
    resolvedTheme,
    accentColor,
    setPreference,
    syncFromStorage,
    cycleTheme,
  }
}

export type ThemeStore = ReturnType<typeof createThemeStore>
