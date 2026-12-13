import { describe, expect, it } from 'vitest'
import {
  LocalizedError,
  createLocalizedError,
  hasLocalizedText,
  resolveLocalizedErrorMessage,
} from './localizedError'

describe('localizedError domain', () => {
  it('LocalizedError は en を Error.message とし、localizedText に en/ja を保持する', () => {
    const err = createLocalizedError({
      en: 'Invalid URL format',
      ja: 'URL の形式が不正です',
    })

    expect(err).toBeInstanceOf(Error)
    expect(err).toBeInstanceOf(LocalizedError)
    expect(err.message).toBe('Invalid URL format')
    expect(hasLocalizedText(err)).toBe(true)
    expect(resolveLocalizedErrorMessage(err, 'en')).toBe('Invalid URL format')
    expect(resolveLocalizedErrorMessage(err, 'ja')).toBe(
      'URL の形式が不正です',
    )
  })

  it('localizedText を持たない通常の Error は message を返し、非 Error は fallback を返す', () => {
    const plainErr = new Error('Network failure')
    expect(hasLocalizedText(plainErr)).toBe(false)
    expect(resolveLocalizedErrorMessage(plainErr, 'ja')).toBe('Network failure')

    const fallback = {
      en: 'Failed to import data',
      ja: 'データのインポートに失敗しました',
    }
    expect(resolveLocalizedErrorMessage('unknown', 'en', fallback)).toBe(
      'Failed to import data',
    )
    expect(resolveLocalizedErrorMessage(null, 'ja', fallback)).toBe(
      'データのインポートに失敗しました',
    )
    expect(resolveLocalizedErrorMessage(undefined, 'ja')).toBe(
      'エラーが発生しました',
    )
    expect(resolveLocalizedErrorMessage(undefined, 'en')).toBe(
      'An error occurred',
    )
  })
})
