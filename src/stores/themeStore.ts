import { createEffect, createMemo, createSignal, onCleanup } from 'solid-js'
import {
  ACCENT_STORAGE_KEY,
  applyThemeToDocument,
  DEFAULT_ACCENT_COLOR,
  readStoredAccentColor,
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
 */
export function createThemeStore() {
  const [preference, setPreferenceState] = createSignal<ThemePreference>(
    readStoredPreference(),
  )
  const [systemTheme, setSystemTheme] =
    createSignal<ResolvedTheme>(getSystemTheme())
  const [accentColor, setAccentColorState] = createSignal<AccentColor>(
    readStoredAccentColor() ?? DEFAULT_ACCENT_COLOR,
  )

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
      if (typeof document === 'undefined') return
      applyThemeToDocument(document.documentElement, theme, accent)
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

  const setAccentColor = (next: AccentColor) => {
    setAccentColorState(next)
    try {
      kvStore.setItem(ACCENT_STORAGE_KEY, next)
    } catch {
      // ストレージ書き込み不可時は状態のみ更新する
    }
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
    setAccentColor,
    cycleTheme,
  }
}

export type ThemeStore = ReturnType<typeof createThemeStore>
