import { describe, expect, it } from 'vitest'
import {
  buildFontPickerCandidates,
  getInitialFontPickerIndex,
  getNextFontPickerIndex,
  isImeComposingKeyEvent,
  isStaleFontRequest,
  resolveFontPreviewValue,
  shouldResyncFontPickerHighlight,
  SYSTEM_DEFAULT_FONT_LABEL,
} from './fontPickerUtils'

describe('fontPickerUtils', () => {
  const sampleFamilies = ['BIZ UDPGothic', 'Inter', 'JetBrains Mono']

  describe('buildFontPickerCandidates', () => {
    it('検索語が空のときは先頭に System default を配置し全候補を返す', () => {
      const candidates = buildFontPickerCandidates(sampleFamilies, '')
      expect(candidates).toEqual([
        { value: null, label: SYSTEM_DEFAULT_FONT_LABEL },
        { value: 'BIZ UDPGothic', label: 'BIZ UDPGothic' },
        { value: 'Inter', label: 'Inter' },
        { value: 'JetBrains Mono', label: 'JetBrains Mono' },
      ])
    })

    it('空白のみの検索語は空検索として扱う', () => {
      const candidates = buildFontPickerCandidates(sampleFamilies, '   ')
      expect(candidates[0]).toEqual({
        value: null,
        label: SYSTEM_DEFAULT_FONT_LABEL,
      })
      expect(candidates).toHaveLength(4)
    })

    it('OS フォント一覧が空でも System default は先頭に含まれる', () => {
      expect(buildFontPickerCandidates([], '')).toEqual([
        { value: null, label: SYSTEM_DEFAULT_FONT_LABEL },
      ])
    })

    it('大文字・小文字を区別しない部分一致で絞り込み、System default も絞り込み対象になる', () => {
      expect(buildFontPickerCandidates(sampleFamilies, 'mono')).toEqual([
        { value: 'JetBrains Mono', label: 'JetBrains Mono' },
      ])
      expect(buildFontPickerCandidates(sampleFamilies, 'DEFAULT')).toEqual([
        { value: null, label: SYSTEM_DEFAULT_FONT_LABEL },
      ])
      expect(buildFontPickerCandidates(sampleFamilies, '  int  ')).toEqual([
        { value: 'Inter', label: 'Inter' },
      ])
    })

    it('一致しない検索語では空配列を返す', () => {
      expect(buildFontPickerCandidates(sampleFamilies, 'nonexistent')).toEqual(
        [],
      )
    })
  })

  describe('getInitialFontPickerIndex', () => {
    it('候補が空なら -1 を返す', () => {
      expect(getInitialFontPickerIndex([], null)).toBe(-1)
    })

    it('選択値に一致するインデックスを返す', () => {
      const candidates = buildFontPickerCandidates(sampleFamilies, '')
      expect(getInitialFontPickerIndex(candidates, null)).toBe(0)
      expect(getInitialFontPickerIndex(candidates, 'Inter')).toBe(2)
    })

    it('選択値が候補にない場合は先頭（0）を返す', () => {
      const candidates = buildFontPickerCandidates(sampleFamilies, '')
      expect(getInitialFontPickerIndex(candidates, 'Missing Font')).toBe(0)
    })
  })

  describe('getNextFontPickerIndex', () => {
    it('0 件時は null（no-op）を返す', () => {
      expect(getNextFontPickerIndex(0, 0, 'ArrowDown')).toBeNull()
      expect(getNextFontPickerIndex(0, 0, 'ArrowUp')).toBeNull()
    })

    it('対象外キーは null を返す', () => {
      expect(getNextFontPickerIndex(0, 3, 'Enter')).toBeNull()
    })

    it('ArrowDown / ArrowUp で先頭・末尾をループする', () => {
      expect(getNextFontPickerIndex(0, 3, 'ArrowDown')).toBe(1)
      expect(getNextFontPickerIndex(2, 3, 'ArrowDown')).toBe(0)
      expect(getNextFontPickerIndex(-1, 3, 'ArrowDown')).toBe(0)
      expect(getNextFontPickerIndex(2, 3, 'ArrowUp')).toBe(1)
      expect(getNextFontPickerIndex(0, 3, 'ArrowUp')).toBe(2)
      expect(getNextFontPickerIndex(-1, 3, 'ArrowUp')).toBe(2)
    })
  })

  describe('isImeComposingKeyEvent', () => {
    it('isComposing: true または keyCode: 229 のとき true を返す', () => {
      expect(isImeComposingKeyEvent({ isComposing: true, keyCode: 13 })).toBe(
        true,
      )
      expect(isImeComposingKeyEvent({ isComposing: false, keyCode: 229 })).toBe(
        true,
      )
      expect(isImeComposingKeyEvent({ isComposing: false, keyCode: 13 })).toBe(
        false,
      )
      expect(isImeComposingKeyEvent({})).toBe(false)
    })
  })

  describe('resolveFontPreviewValue', () => {
    it('カスタムフォント候補をハイライト中は区分既定フォールバック付き CSS 値を返す', () => {
      expect(resolveFontPreviewValue('ui', 'Inter')).toBe(
        "'Inter', var(--app-font-ui-default)",
      )
      expect(resolveFontPreviewValue('body', 'BIZ UDPGothic')).toBe(
        "'BIZ UDPGothic', var(--app-font-ui)",
      )
      expect(resolveFontPreviewValue('mono', 'JetBrains Mono')).toBe(
        "'JetBrains Mono', var(--app-font-mono-default)",
      )
    })

    it('System default（null）をハイライト中は区分既定フォールバック変数を返す', () => {
      expect(resolveFontPreviewValue('ui', null)).toBe(
        'var(--app-font-ui-default)',
      )
      expect(resolveFontPreviewValue('body', null)).toBe('var(--app-font-ui)')
      expect(resolveFontPreviewValue('mono', null)).toBe(
        'var(--app-font-mono-default)',
      )
    })

    it('ハイライトなし（undefined）は選択中区分の現在設定変数を返す', () => {
      expect(resolveFontPreviewValue('ui', undefined)).toBe(
        'var(--app-font-ui)',
      )
      expect(resolveFontPreviewValue('body', undefined)).toBe(
        'var(--app-font-body)',
      )
      expect(resolveFontPreviewValue('mono', undefined)).toBe(
        'var(--app-font-mono)',
      )
    })
  })

  describe('shouldResyncFontPickerHighlight', () => {
    it('ロード完了時かつ未操作のときのみ true を返す', () => {
      expect(shouldResyncFontPickerHighlight(true, false, false)).toBe(true)
      expect(shouldResyncFontPickerHighlight(true, false, true)).toBe(false)
      expect(shouldResyncFontPickerHighlight(false, false, false)).toBe(false)
      expect(shouldResyncFontPickerHighlight(true, true, false)).toBe(false)
      expect(shouldResyncFontPickerHighlight(undefined, false, false)).toBe(
        false,
      )
    })
  })

  describe('isStaleFontRequest', () => {
    it('キャンセル済みまたは古い requestId のとき true を返す', () => {
      expect(isStaleFontRequest(true, 2, 2)).toBe(true)
      expect(isStaleFontRequest(false, 1, 2)).toBe(true)
      expect(isStaleFontRequest(false, 2, 2)).toBe(false)
    })
  })
})
