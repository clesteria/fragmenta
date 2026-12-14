import { describe, expect, it } from 'vitest'
import {
  moveSuggestionIndex,
  resolveSuggestionKeyAction,
} from './suggestionNavigationUtils'

describe('suggestionNavigationUtils', () => {
  describe('moveSuggestionIndex', () => {
    it('候補が0件のときは常に -1 を返す', () => {
      expect(moveSuggestionIndex(-1, 0, 'down')).toBe(-1)
      expect(moveSuggestionIndex(0, 0, 'up')).toBe(-1)
    })

    it('未選択状態 (-1) からは下キーで先頭、上キーで末尾へ移動する', () => {
      expect(moveSuggestionIndex(-1, 3, 'down')).toBe(0)
      expect(moveSuggestionIndex(-1, 3, 'up')).toBe(2)
    })

    it('候補範囲内では上下方向に循環移動する', () => {
      expect(moveSuggestionIndex(0, 3, 'down')).toBe(1)
      expect(moveSuggestionIndex(2, 3, 'down')).toBe(0)
      expect(moveSuggestionIndex(0, 3, 'up')).toBe(2)
      expect(moveSuggestionIndex(2, 3, 'up')).toBe(1)
    })
  })

  describe('resolveSuggestionKeyAction', () => {
    it('IME 変換中は Enter・方向キー・Escape をすべて無視する', () => {
      expect(
        resolveSuggestionKeyAction({
          key: 'Enter',
          isComposing: true,
          activeIndex: 0,
          totalCount: 3,
        }),
      ).toEqual({ type: 'ignore' })

      expect(
        resolveSuggestionKeyAction({
          key: 'ArrowDown',
          keyCode: 229,
          activeIndex: -1,
          totalCount: 3,
        }),
      ).toEqual({ type: 'ignore' })
    })

    it('候補選択中の Enter は select、未選択時の Enter は submitInput を返す', () => {
      expect(
        resolveSuggestionKeyAction({
          key: 'Enter',
          activeIndex: 1,
          totalCount: 3,
        }),
      ).toEqual({ type: 'select', index: 1 })

      expect(
        resolveSuggestionKeyAction({
          key: 'Enter',
          activeIndex: -1,
          totalCount: 3,
        }),
      ).toEqual({ type: 'submitInput' })

      expect(
        resolveSuggestionKeyAction({
          key: 'Enter',
          activeIndex: -1,
          totalCount: 0,
        }),
      ).toEqual({ type: 'submitInput' })
    })

    it('候補があるときは ArrowUp / ArrowDown で move を返す', () => {
      expect(
        resolveSuggestionKeyAction({
          key: 'ArrowDown',
          activeIndex: -1,
          totalCount: 2,
        }),
      ).toEqual({ type: 'move', nextIndex: 0 })

      expect(
        resolveSuggestionKeyAction({
          key: 'ArrowUp',
          activeIndex: 0,
          totalCount: 2,
        }),
      ).toEqual({ type: 'move', nextIndex: 1 })
    })

    it('候補選択中の Escape は clearHighlight、未選択時の Escape は ignore を返す', () => {
      expect(
        resolveSuggestionKeyAction({
          key: 'Escape',
          activeIndex: 0,
          totalCount: 2,
        }),
      ).toEqual({ type: 'clearHighlight' })

      expect(
        resolveSuggestionKeyAction({
          key: 'Escape',
          activeIndex: -1,
          totalCount: 2,
        }),
      ).toEqual({ type: 'ignore' })
    })
  })
})
