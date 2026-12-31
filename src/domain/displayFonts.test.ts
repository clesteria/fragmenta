import { describe, expect, it } from 'vitest'
import {
  buildFontFamilyValue,
  DEFAULT_DISPLAY_FONT_SETTINGS,
  DISPLAY_FONT_CSS_VARS,
  normalizeDisplayFontSettings,
  normalizeFontFamily,
  parseDisplayFontSettings,
  quoteCssFontFamily,
  serializeDisplayFontSettings,
} from './displayFonts'

describe('displayFonts', () => {
  describe('normalizeFontFamily', () => {
    it('前後の空白と制御文字を除去する', () => {
      expect(normalizeFontFamily('  Inter\n\t  ')).toBe('Inter')
      expect(normalizeFontFamily('BIZ\u0000 UDPGothic\u007f')).toBe(
        'BIZ UDPGothic',
      )
    })

    it('空文字・空白のみ・非文字列は null を返す', () => {
      expect(normalizeFontFamily('')).toBeNull()
      expect(normalizeFontFamily('   \t\n  ')).toBeNull()
      expect(normalizeFontFamily('\u0000\u001f')).toBeNull()
      expect(normalizeFontFamily(null)).toBeNull()
      expect(normalizeFontFamily(undefined)).toBeNull()
      expect(normalizeFontFamily(123)).toBeNull()
    })
  })

  describe('normalizeDisplayFontSettings', () => {
    it('未知キーと不正型を除去し、有効な 3 区分のみ残す', () => {
      expect(
        normalizeDisplayFontSettings({
          ui: ' Inter ',
          body: '   ',
          mono: 42,
          extra: 'ignored',
        }),
      ).toEqual({
        ui: 'Inter',
        body: null,
        mono: null,
      })
    })

    it('非オブジェクト・配列・null は既定値を返す', () => {
      expect(normalizeDisplayFontSettings(null)).toEqual(
        DEFAULT_DISPLAY_FONT_SETTINGS,
      )
      expect(normalizeDisplayFontSettings(['Inter'])).toEqual(
        DEFAULT_DISPLAY_FONT_SETTINGS,
      )
      expect(normalizeDisplayFontSettings('Inter')).toEqual(
        DEFAULT_DISPLAY_FONT_SETTINGS,
      )
    })
  })

  describe('quoteCssFontFamily / buildFontFamilyValue', () => {
    it('シングルクォートとバックスラッシュをエスケープする', () => {
      expect(quoteCssFontFamily("Foo's \\Bar")).toBe("'Foo\\'s \\\\Bar'")
    })

    it('区分ごとのフォールバック CSS 変数を末尾に連結する', () => {
      expect(buildFontFamilyValue('ui', 'Inter')).toBe(
        "'Inter', var(--app-font-ui-default)",
      )
      expect(buildFontFamilyValue('body', 'Inter')).toBe(
        "'Inter', var(--app-font-ui)",
      )
      expect(buildFontFamilyValue('mono', 'Inter')).toBe(
        "'Inter', var(--app-font-mono-default)",
      )
    })

    it('未設定・空文字・空白のみの場合は null を返す', () => {
      expect(buildFontFamilyValue('ui', null)).toBeNull()
      expect(buildFontFamilyValue('body', '')).toBeNull()
      expect(buildFontFamilyValue('mono', '   ')).toBeNull()
    })

    it('CSS カスタムプロパティ名のマッピングを持つ', () => {
      expect(DISPLAY_FONT_CSS_VARS).toEqual({
        ui: '--app-font-ui',
        body: '--app-font-body',
        mono: '--app-font-mono',
      })
    })
  })

  describe('parseDisplayFontSettings / serializeDisplayFontSettings', () => {
    it('正常な JSON を往復できる', () => {
      const json = serializeDisplayFontSettings({
        ui: ' Inter ',
        body: 'Noto Serif JP',
        mono: '  JetBrains Mono ',
      })
      expect(parseDisplayFontSettings(json)).toEqual({
        ui: 'Inter',
        body: 'Noto Serif JP',
        mono: 'JetBrains Mono',
      })
    })

    it('破損 JSON・空文字・null・配列は例外を投げず既定値へフォールバックする', () => {
      expect(parseDisplayFontSettings('{broken')).toEqual(
        DEFAULT_DISPLAY_FONT_SETTINGS,
      )
      expect(parseDisplayFontSettings('')).toEqual(
        DEFAULT_DISPLAY_FONT_SETTINGS,
      )
      expect(parseDisplayFontSettings(null)).toEqual(
        DEFAULT_DISPLAY_FONT_SETTINGS,
      )
      expect(parseDisplayFontSettings('["Inter"]')).toEqual(
        DEFAULT_DISPLAY_FONT_SETTINGS,
      )
    })
  })
})
