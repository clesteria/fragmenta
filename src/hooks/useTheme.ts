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
    swatchClass: 'bg-th-note-red border-th-note-red-border',
  },
  {
    id: 'amber',
    label: 'アンバー',
    swatchClass: 'bg-th-note-amber border-th-note-amber-border',
  },
  {
    id: 'green',
    label: 'グリーン',
    swatchClass: 'bg-th-note-green border-th-note-green-border',
  },
  {
    id: 'blue',
    label: 'ブルー',
    swatchClass: 'bg-th-note-blue border-th-note-blue-border',
  },
  {
    id: 'purple',
    label: 'パープル',
    swatchClass: 'bg-th-note-purple border-th-note-purple-border',
  },
  {
    id: 'gray',
    label: 'グレー',
    swatchClass: 'bg-th-note-gray border-th-note-gray-border',
  },
]

export const THEME_STORAGE_KEY = 'fragmenta_theme_v1'
export const ACCENT_STORAGE_KEY = 'fragmenta_accent_v1'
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
