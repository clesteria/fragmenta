import { useCallback, useEffect, useState } from 'react'

export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'
export type AccentColor =
  | 'red'
  | 'amber'
  | 'green'
  | 'blue'
  | 'purple'
  | 'gray'

export interface AccentColorOption {
  id: AccentColor
  label: string
  swatchClass: string
}

export const ACCENT_COLOR_OPTIONS: AccentColorOption[] = [
  {
    id: 'red',
    label: 'レッド',
    swatchClass: 'bg-[var(--th-note-red)] border-[var(--th-note-red-border)]',
  },
  {
    id: 'amber',
    label: 'アンバー',
    swatchClass:
      'bg-[var(--th-note-amber)] border-[var(--th-note-amber-border)]',
  },
  {
    id: 'green',
    label: 'グリーン',
    swatchClass:
      'bg-[var(--th-note-green)] border-[var(--th-note-green-border)]',
  },
  {
    id: 'blue',
    label: 'ブルー',
    swatchClass: 'bg-[var(--th-note-blue)] border-[var(--th-note-blue-border)]',
  },
  {
    id: 'purple',
    label: 'パープル',
    swatchClass:
      'bg-[var(--th-note-purple)] border-[var(--th-note-purple-border)]',
  },
  {
    id: 'gray',
    label: 'グレー',
    swatchClass: 'bg-[var(--th-note-gray)] border-[var(--th-note-gray-border)]',
  },
]

const THEME_STORAGE_KEY = 'fragmenta_theme_v1'
const ACCENT_STORAGE_KEY = 'fragmenta_accent_v1'
export const DEFAULT_ACCENT_COLOR: AccentColor = 'red'

const VALID_ACCENT_COLORS = new Set<string>(
  ACCENT_COLOR_OPTIONS.map((option) => option.id),
)

export function isValidAccentColor(value: unknown): value is AccentColor {
  return typeof value === 'string' && VALID_ACCENT_COLORS.has(value)
}

export function readStoredAccentColor(
  storage: Pick<Storage, 'getItem'> | undefined = typeof localStorage !==
  'undefined'
    ? localStorage
    : undefined,
): AccentColor {
  try {
    const raw = storage?.getItem(ACCENT_STORAGE_KEY)
    if (isValidAccentColor(raw)) {
      return raw
    }
  } catch {
    // localStorage が利用できない環境では既定色を返す
  }
  return DEFAULT_ACCENT_COLOR
}

export function applyThemeToDocument(
  root: HTMLElement,
  resolvedTheme: ResolvedTheme,
  accentColor: AccentColor,
): void {
  root.classList.toggle('dark', resolvedTheme === 'dark')
  root.dataset.theme = resolvedTheme
  root.dataset.accent = accentColor
}

function readStoredPreference(): ThemePreference {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY)
    if (raw === 'light' || raw === 'dark' || raw === 'system') {
      return raw
    }
  } catch {
    // localStorage が利用できない環境では system を返す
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
 * One Light / One Dark Pro 既定テーマの切替を管理するフック。
 */
export function useTheme() {
  const [preference, setPreferenceState] = useState<ThemePreference>(() =>
    readStoredPreference(),
  )
  const [accentColor, setAccentColorState] = useState<AccentColor>(() =>
    readStoredAccentColor(),
  )
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() =>
    getSystemTheme(),
  )

  const resolvedTheme: ResolvedTheme =
    preference === 'system' ? systemTheme : preference

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light')
    }
    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [])

  useEffect(() => {
    applyThemeToDocument(document.documentElement, resolvedTheme, accentColor)
  }, [resolvedTheme, accentColor])

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // ignore
    }
  }, [])

  const setAccentColor = useCallback((next: AccentColor) => {
    setAccentColorState(next)
    try {
      localStorage.setItem(ACCENT_STORAGE_KEY, next)
    } catch {
      // ignore
    }
  }, [])

  return {
    preference,
    resolvedTheme,
    accentColor,
    setPreference,
    setAccentColor,
  }
}
