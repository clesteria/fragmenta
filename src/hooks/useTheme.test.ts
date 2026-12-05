import { describe, expect, it } from 'vitest'
import {
  ACCENT_COLOR_OPTIONS,
  DEFAULT_ACCENT_COLOR,
  applyThemeToDocument,
  isValidAccentColor,
  readStoredAccentColor,
} from './useTheme'

describe('useTheme accent color helpers', () => {
  it('付箋カラーの default を除く 6 色のみ有効なアクセントカラーとして判定する', () => {
    expect(ACCENT_COLOR_OPTIONS.map((o) => o.id)).toEqual([
      'red',
      'amber',
      'green',
      'blue',
      'purple',
      'gray',
    ])
    expect(isValidAccentColor('red')).toBe(true)
    expect(isValidAccentColor('purple')).toBe(true)
    expect(isValidAccentColor('default')).toBe(false)
    expect(isValidAccentColor('invalid')).toBe(false)
    expect(isValidAccentColor(null)).toBe(false)
  })

  it('readStoredAccentColor は保存済みカラーを読み込み、不正値・例外時は既定値 red を返す', () => {
    expect(readStoredAccentColor({ getItem: () => 'green' })).toBe('green')
    expect(readStoredAccentColor({ getItem: () => 'default' })).toBe(
      DEFAULT_ACCENT_COLOR,
    )
    expect(readStoredAccentColor({ getItem: () => 'unknown' })).toBe(
      DEFAULT_ACCENT_COLOR,
    )
    expect(readStoredAccentColor({ getItem: () => null })).toBe(
      DEFAULT_ACCENT_COLOR,
    )
    expect(
      readStoredAccentColor({
        getItem: () => {
          throw new Error('storage disabled')
        },
      }),
    ).toBe(DEFAULT_ACCENT_COLOR)
  })

  it('applyThemeToDocument は dark クラス・data-theme・data-accent を DOM へ反映する', () => {
    const classListSet = new Set<string>()
    const mockRoot = {
      classList: {
        toggle(token: string, force?: boolean) {
          if (force) {
            classListSet.add(token)
          } else {
            classListSet.delete(token)
          }
          return classListSet.has(token)
        },
      },
      dataset: {} as DOMStringMap,
    } as unknown as HTMLElement

    applyThemeToDocument(mockRoot, 'dark', 'amber')
    expect(classListSet.has('dark')).toBe(true)
    expect(mockRoot.dataset.theme).toBe('dark')
    expect(mockRoot.dataset.accent).toBe('amber')

    applyThemeToDocument(mockRoot, 'light', 'purple')
    expect(classListSet.has('dark')).toBe(false)
    expect(mockRoot.dataset.theme).toBe('light')
    expect(mockRoot.dataset.accent).toBe('purple')
  })
})
