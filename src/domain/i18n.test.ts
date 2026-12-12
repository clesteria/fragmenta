import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  LOCALE_STORAGE_KEY,
  parseLocale,
  readStoredLocale,
  resolveInitialLocale,
  resolveNavigatorLocale,
} from './i18n'

describe('i18n domain helpers', () => {
  it('parseLocale は en / ja のみを受理し、不正値は null を返す', () => {
    expect(parseLocale('en')).toBe('en')
    expect(parseLocale('ja')).toBe('ja')
    expect(parseLocale(' JA ')).toBe('ja')
    expect(parseLocale('EN')).toBe('en')
    expect(parseLocale('fr')).toBeNull()
    expect(parseLocale('')).toBeNull()
    expect(parseLocale(undefined)).toBeNull()
    expect(parseLocale(123)).toBeNull()
  })

  it('resolveNavigatorLocale は ja / ja-* を ja、それ以外の非空言語タグを en と判定する', () => {
    expect(resolveNavigatorLocale('ja')).toBe('ja')
    expect(resolveNavigatorLocale('ja-JP')).toBe('ja')
    expect(resolveNavigatorLocale('JA-jp')).toBe('ja')
    expect(resolveNavigatorLocale('en-US')).toBe('en')
    expect(resolveNavigatorLocale('fr-FR')).toBe('en')
    expect(resolveNavigatorLocale('')).toBeNull()
    expect(resolveNavigatorLocale(undefined)).toBeNull()
  })

  it('resolveInitialLocale は localStorage → VITE_DEFAULT_LOCALE → navigator.language → en の順で解決する', () => {
    expect(
      resolveInitialLocale({
        storedLocale: 'ja',
        envDefaultLocale: 'en',
        navigatorLanguage: 'en-US',
      }),
    ).toBe('ja')

    expect(
      resolveInitialLocale({
        storedLocale: 'invalid',
        envDefaultLocale: 'ja',
        navigatorLanguage: 'en-US',
      }),
    ).toBe('ja')

    expect(
      resolveInitialLocale({
        storedLocale: null,
        envDefaultLocale: 'invalid',
        navigatorLanguage: 'ja-JP',
      }),
    ).toBe('ja')

    expect(
      resolveInitialLocale({
        storedLocale: null,
        envDefaultLocale: undefined,
        navigatorLanguage: 'en-GB',
      }),
    ).toBe('en')

    expect(resolveInitialLocale({})).toBe(DEFAULT_LOCALE)
  })

  it('readStoredLocale は storage から有効値のみ読み取る', () => {
    expect(
      readStoredLocale({
        getItem: (key) => (key === LOCALE_STORAGE_KEY ? 'ja' : null),
      }),
    ).toBe('ja')

    expect(
      readStoredLocale({
        getItem: () => 'fr',
      }),
    ).toBeNull()

    expect(
      readStoredLocale({
        getItem: () => {
          throw new Error('blocked')
        },
      }),
    ).toBeNull()
  })

  it('getLocalizedText は指定ロケールの文字列を返す', () => {
    const text = { en: 'Hello', ja: 'こんにちは' }
    expect(getLocalizedText('en', text)).toBe('Hello')
    expect(getLocalizedText('ja', text)).toBe('こんにちは')
  })
})
