import { useCallback, useEffect, useState } from 'react'
import {
  BASE16_KEYS,
  getContrastForeground,
  isDarkHex,
  parseBase16Scheme,
  type Base16Palette,
} from '../domain'

export type ThemePreference = 'system' | 'light' | 'dark' | 'custom'
export type ResolvedTheme = 'light' | 'dark'

const THEME_STORAGE_KEY = 'fragmenta_theme_v1'
const CUSTOM_THEME_STORAGE_KEY = 'fragmenta_custom_theme_v1'
const CUSTOM_THEME_RAW_STORAGE_KEY = 'fragmenta_custom_theme_raw_v1'

function readStoredPreference(): ThemePreference {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY)
    if (
      raw === 'light' ||
      raw === 'dark' ||
      raw === 'system' ||
      raw === 'custom'
    ) {
      return raw
    }
  } catch {
    // localStorage が利用できない環境では system にフォールバック
  }
  return 'system'
}

function readStoredCustomTheme(): Base16Palette | null {
  try {
    const raw = localStorage.getItem(CUSTOM_THEME_STORAGE_KEY)
    if (!raw) return null
    return parseBase16Scheme(raw)
  } catch {
    return null
  }
}

function readStoredCustomThemeRaw(): string {
  try {
    return localStorage.getItem(CUSTOM_THEME_RAW_STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return 'light'
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

function applyCustomCssVariables(root: HTMLElement, palette: Base16Palette): void {
  for (const key of BASE16_KEYS) {
    root.style.setProperty(`--b16-${key.slice(4)}`, palette[key])
  }
  root.style.setProperty('--th-on-accent', getContrastForeground(palette.base0D))
  root.style.setProperty('--th-on-warning', getContrastForeground(palette.base0A))
  root.dataset.themeCustom = 'true'
}

function clearCustomCssVariables(root: HTMLElement): void {
  for (const key of BASE16_KEYS) {
    root.style.removeProperty(`--b16-${key.slice(4)}`)
  }
  root.style.removeProperty('--th-on-accent')
  root.style.removeProperty('--th-on-warning')
  delete root.dataset.themeCustom
}

/**
 * One Light / One Dark Pro 既定テーマと Base16 カスタムテーマの切替を管理するフック。
 */
export function useTheme() {
  const [preference, setPreferenceState] = useState<ThemePreference>(() =>
    readStoredPreference(),
  )
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() =>
    getSystemTheme(),
  )
  const [customTheme, setCustomTheme] = useState<Base16Palette | null>(() =>
    readStoredCustomTheme(),
  )
  const [customThemeRaw, setCustomThemeRaw] = useState<string>(() =>
    readStoredCustomThemeRaw(),
  )

  const resolvedTheme: ResolvedTheme =
    preference === 'custom' && customTheme
      ? isDarkHex(customTheme.base00)
        ? 'dark'
        : 'light'
      : preference === 'system' || preference === 'custom'
        ? systemTheme
        : preference

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light')
    }
    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    if (preference === 'custom' && customTheme) {
      applyCustomCssVariables(root, customTheme)
    } else {
      clearCustomCssVariables(root)
    }
    root.classList.toggle('dark', resolvedTheme === 'dark')
    root.dataset.theme = resolvedTheme
  }, [preference, customTheme, resolvedTheme])

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // ignore
    }
  }, [])

  const applyCustomTheme = useCallback(
    (rawInput: string): Base16Palette => {
      const palette = parseBase16Scheme(rawInput)
      setCustomTheme(palette)
      setCustomThemeRaw(rawInput)
      setPreferenceState('custom')
      try {
        localStorage.setItem(CUSTOM_THEME_STORAGE_KEY, JSON.stringify(palette))
        localStorage.setItem(CUSTOM_THEME_RAW_STORAGE_KEY, rawInput)
        localStorage.setItem(THEME_STORAGE_KEY, 'custom')
      } catch {
        // ignore
      }
      return palette
    },
    [],
  )

  const resetCustomTheme = useCallback(() => {
    setCustomTheme(null)
    setCustomThemeRaw('')
    setPreferenceState('system')
    try {
      localStorage.removeItem(CUSTOM_THEME_STORAGE_KEY)
      localStorage.removeItem(CUSTOM_THEME_RAW_STORAGE_KEY)
      localStorage.setItem(THEME_STORAGE_KEY, 'system')
    } catch {
      // ignore
    }
  }, [])

  return {
    preference,
    resolvedTheme,
    customTheme,
    customThemeRaw,
    setPreference,
    applyCustomTheme,
    resetCustomTheme,
  }
}
