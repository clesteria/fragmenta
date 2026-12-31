import {
  DEFAULT_ACCENT_COLOR,
  isValidAccentColor,
} from '../domain/workspaceData'
import type { AccentColor } from '../types'

export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'
export { DEFAULT_ACCENT_COLOR, isValidAccentColor, type AccentColor }

export interface AccentColorOption {
  id: AccentColor
  label: string
  swatchClass: string
}

export const ACCENT_COLOR_OPTIONS: AccentColorOption[] = [
  {
    id: 'red',
    label: 'Red',
    swatchClass: 'bg-th-note-red border-th-note-red-border',
  },
  {
    id: 'amber',
    label: 'Amber',
    swatchClass: 'bg-th-note-amber border-th-note-amber-border',
  },
  {
    id: 'green',
    label: 'Green',
    swatchClass: 'bg-th-note-green border-th-note-green-border',
  },
  {
    id: 'blue',
    label: 'Blue',
    swatchClass: 'bg-th-note-blue border-th-note-blue-border',
  },
  {
    id: 'purple',
    label: 'Purple',
    swatchClass: 'bg-th-note-purple border-th-note-purple-border',
  },
  {
    id: 'gray',
    label: 'Gray',
    swatchClass: 'bg-th-note-gray border-th-note-gray-border',
  },
]

export const THEME_STORAGE_KEY = 'fragmenta_theme_v1'
export const ACCENT_STORAGE_KEY = 'fragmenta_accent_v1'

export function applyThemeToDocument(
  root: HTMLElement,
  resolvedTheme: ResolvedTheme,
  accentColor: AccentColor,
): void {
  root.dataset.theme = resolvedTheme
  root.dataset.accent = accentColor
}
