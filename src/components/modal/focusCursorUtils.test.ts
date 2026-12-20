import { describe, expect, it } from 'vitest'
import type { Note } from '../../types'
import {
  buildFocusCursorEntries,
  dispatchFocusModalKey,
  dispatchRelatedCardsKey,
  moveFocusCursorIndex,
  moveRelatedCursorId,
  moveThreeColumnFocusCursorIndex,
} from './focusCursorUtils'

function makeNote(id: string): Note {
  return {
    id,
    user_id: 'u1',
    content: `note ${id}`,
    color: 'default',
    is_pinned: false,
    tags: [],
    next_note_ids: [],
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  }
}

describe('focusCursorUtils', () => {
  it('buildFocusCursorEntries は上流・中央・下流の順でエントリを構築する', () => {
    const prev = [makeNote('p1'), makeNote('p2')]
    const center = makeNote('c1')
    const next = [makeNote('n1')]

    const entries = buildFocusCursorEntries(prev, center, next)
    expect(entries.map((e) => `${e.kind}:${e.note.id}`)).toEqual([
      'prev:p1',
      'prev:p2',
      'center:c1',
      'next:n1',
    ])
  })

  it('moveFocusCursorIndex は非表示時に中央を開始点として上下へ移動し、端を超えない', () => {
    // 配列: [p1(0), p2(1), c1(2), n1(3)]
    expect(
      moveFocusCursorIndex({
        currentIndex: 2,
        isVisible: false,
        totalCount: 4,
        centerIndex: 2,
        direction: 'up',
      }),
    ).toEqual({ nextIndex: 1, isVisible: true })

    expect(
      moveFocusCursorIndex({
        currentIndex: 2,
        isVisible: false,
        totalCount: 4,
        centerIndex: 2,
        direction: 'down',
      }),
    ).toEqual({ nextIndex: 3, isVisible: true })

    // 既に先頭・末尾にいる場合は留まる
    expect(
      moveFocusCursorIndex({
        currentIndex: 0,
        isVisible: true,
        totalCount: 4,
        centerIndex: 2,
        direction: 'up',
      }),
    ).toEqual({ nextIndex: 0, isVisible: true })

    expect(
      moveFocusCursorIndex({
        currentIndex: 3,
        isVisible: true,
        totalCount: 4,
        centerIndex: 2,
        direction: 'down',
      }),
    ).toEqual({ nextIndex: 3, isVisible: true })
  })

  it('dispatchFocusModalKey は状態に応じてカーソル・遷移・FABショートカットを振り分ける', () => {
    // 上下キーは閲覧専用でも有効、関連シート表示中は無効
    expect(
      dispatchFocusModalKey({
        key: 'ArrowUp',
        isRelatedOpen: false,
        isLinkedCursorActive: false,
        isReadOnly: true,
      }),
    ).toEqual({ type: 'moveCursor', direction: 'up' })

    expect(
      dispatchFocusModalKey({
        key: 'ArrowDown',
        isRelatedOpen: true,
        isLinkedCursorActive: false,
        isReadOnly: false,
      }),
    ).toBeNull()

    // 連結付箋カーソル時は Enter のみ有効で、e / r / 数字キーは無効
    expect(
      dispatchFocusModalKey({
        key: 'Enter',
        isRelatedOpen: false,
        isLinkedCursorActive: true,
        isReadOnly: true,
      }),
    ).toEqual({ type: 'confirmLinked' })

    expect(
      dispatchFocusModalKey({
        key: 'r',
        isRelatedOpen: false,
        isLinkedCursorActive: true,
        isReadOnly: false,
      }),
    ).toBeNull()

    expect(
      dispatchFocusModalKey({
        key: '1',
        isRelatedOpen: false,
        isLinkedCursorActive: true,
        isReadOnly: false,
      }),
    ).toBeNull()

    expect(
      dispatchFocusModalKey({
        key: 'e',
        isRelatedOpen: false,
        isLinkedCursorActive: true,
        isReadOnly: false,
      }),
    ).toBeNull()

    // 中央フォーカス付箋時は c / y / r と書き込み時 e が有効、1・2・3 や Enter は無効
    expect(
      dispatchFocusModalKey({
        key: 'r',
        isRelatedOpen: false,
        isLinkedCursorActive: false,
        isReadOnly: true,
      }),
    ).toEqual({ type: 'openRelated' })

    expect(
      dispatchFocusModalKey({
        key: 'r',
        isRelatedOpen: true,
        isLinkedCursorActive: false,
        isReadOnly: false,
      }),
    ).toBeNull()

    expect(
      dispatchFocusModalKey({
        key: '1',
        isRelatedOpen: false,
        isLinkedCursorActive: false,
        isReadOnly: true,
      }),
    ).toBeNull()

    expect(
      dispatchFocusModalKey({
        key: '2',
        isRelatedOpen: false,
        isLinkedCursorActive: false,
        isReadOnly: false,
      }),
    ).toBeNull()

    expect(
      dispatchFocusModalKey({
        key: '3',
        isRelatedOpen: false,
        isLinkedCursorActive: false,
        isReadOnly: false,
      }),
    ).toBeNull()

    expect(
      dispatchFocusModalKey({
        key: 'c',
        isRelatedOpen: false,
        isLinkedCursorActive: false,
        isReadOnly: false,
      }),
    ).toEqual({ type: 'createLinked' })

    expect(
      dispatchFocusModalKey({
        key: 'c',
        isRelatedOpen: false,
        isLinkedCursorActive: false,
        isReadOnly: true,
      }),
    ).toBeNull()

    expect(
      dispatchFocusModalKey({
        key: 'y',
        isRelatedOpen: false,
        isLinkedCursorActive: false,
        isReadOnly: true,
      }),
    ).toEqual({ type: 'copyBody' })

    expect(
      dispatchFocusModalKey({
        key: 'e',
        isRelatedOpen: false,
        isLinkedCursorActive: false,
        isReadOnly: false,
      }),
    ).toEqual({ type: 'edit' })

    expect(
      dispatchFocusModalKey({
        key: 'e',
        isRelatedOpen: false,
        isLinkedCursorActive: false,
        isReadOnly: true,
      }),
    ).toBeNull()

    expect(
      dispatchFocusModalKey({
        key: 's',
        isRelatedOpen: false,
        isLinkedCursorActive: false,
        isReadOnly: true,
      }),
    ).toEqual({ type: 'share' })

    expect(
      dispatchFocusModalKey({
        key: 's',
        isRelatedOpen: false,
        isLinkedCursorActive: true,
        isReadOnly: false,
      }),
    ).toBeNull()

    expect(
      dispatchFocusModalKey({
        key: 'Enter',
        isRelatedOpen: false,
        isLinkedCursorActive: false,
        isReadOnly: false,
      }),
    ).toBeNull()

    // PC 3カラム時のみ ArrowLeft / ArrowRight が有効
    expect(
      dispatchFocusModalKey({
        key: 'ArrowLeft',
        isRelatedOpen: false,
        isLinkedCursorActive: false,
        isReadOnly: true,
        isThreeColumn: false,
      }),
    ).toBeNull()

    expect(
      dispatchFocusModalKey({
        key: 'ArrowLeft',
        isRelatedOpen: false,
        isLinkedCursorActive: false,
        isReadOnly: true,
        isThreeColumn: true,
      }),
    ).toEqual({ type: 'moveCursor', direction: 'left' })

    expect(
      dispatchFocusModalKey({
        key: 'ArrowRight',
        isRelatedOpen: false,
        isLinkedCursorActive: false,
        isReadOnly: true,
        isThreeColumn: true,
      }),
    ).toEqual({ type: 'moveCursor', direction: 'right' })
  })

  it('moveThreeColumnFocusCursorIndex は3列間で左右移動（先頭へ）し、上下で列内移動する', () => {
    // [p1(0), p2(1), c1(2), n1(3), n2(4)] -> prevCount=2, nextCount=2
    // 非表示から右移動 -> next の先頭(3)
    expect(
      moveThreeColumnFocusCursorIndex({
        currentIndex: 2,
        isVisible: false,
        prevCount: 2,
        nextCount: 2,
        direction: 'right',
      }),
    ).toEqual({ nextIndex: 3, isVisible: true })

    // next 先頭(3) から下移動 -> next 2番目(4)、さらに下でも(4)に留まる
    expect(
      moveThreeColumnFocusCursorIndex({
        currentIndex: 3,
        isVisible: true,
        prevCount: 2,
        nextCount: 2,
        direction: 'down',
      }),
    ).toEqual({ nextIndex: 4, isVisible: true })

    expect(
      moveThreeColumnFocusCursorIndex({
        currentIndex: 4,
        isVisible: true,
        prevCount: 2,
        nextCount: 2,
        direction: 'down',
      }),
    ).toEqual({ nextIndex: 4, isVisible: true })

    // next 2番目(4) から左移動 -> center(2)
    expect(
      moveThreeColumnFocusCursorIndex({
        currentIndex: 4,
        isVisible: true,
        prevCount: 2,
        nextCount: 2,
        direction: 'left',
      }),
    ).toEqual({ nextIndex: 2, isVisible: true })

    // center(2) から左移動 -> prev 先頭(0)
    expect(
      moveThreeColumnFocusCursorIndex({
        currentIndex: 2,
        isVisible: true,
        prevCount: 2,
        nextCount: 2,
        direction: 'left',
      }),
    ).toEqual({ nextIndex: 0, isVisible: true })

    // 0件側へは移動しない（prevCount=0 で center から左移動）
    expect(
      moveThreeColumnFocusCursorIndex({
        currentIndex: 0,
        isVisible: false,
        prevCount: 0,
        nextCount: 2,
        direction: 'left',
      }),
    ).toEqual({ nextIndex: 0, isVisible: false })

    // nextCount=0 で center から右移動しない
    expect(
      moveThreeColumnFocusCursorIndex({
        currentIndex: 2,
        isVisible: true,
        prevCount: 2,
        nextCount: 0,
        direction: 'right',
      }),
    ).toEqual({ nextIndex: 2, isVisible: true })
  })

  it('moveRelatedCursorId は2列・1列メイソンリー上で矢印移動・端クランプ・フォールバックを行う', () => {
    const twoCols = [
      ['a1', 'a2', 'a3'],
      ['b1', 'b2'],
    ]

    expect(moveRelatedCursorId([], null, 'down')).toBeNull()
    expect(moveRelatedCursorId([[], []], 'a1', 'down')).toBeNull()

    // 未選択・未知IDは先頭を返す
    expect(moveRelatedCursorId(twoCols, null, 'down')).toBe('a1')
    expect(moveRelatedCursorId(twoCols, 'missing', 'right')).toBe('a1')

    // 同一列の上下移動・端クランプ
    expect(moveRelatedCursorId(twoCols, 'a1', 'up')).toBe('a1')
    expect(moveRelatedCursorId(twoCols, 'a1', 'down')).toBe('a2')
    expect(moveRelatedCursorId(twoCols, 'a3', 'down')).toBe('a3')

    // 2列間の左右移動（短い列の末尾にクランプ）
    expect(moveRelatedCursorId(twoCols, 'a1', 'right')).toBe('b1')
    expect(moveRelatedCursorId(twoCols, 'a3', 'right')).toBe('b2')
    expect(moveRelatedCursorId(twoCols, 'b2', 'left')).toBe('a2')
    expect(moveRelatedCursorId(twoCols, 'b1', 'right')).toBe('b1')
    expect(moveRelatedCursorId(twoCols, 'a1', 'left')).toBe('a1')

    // 1列時は上下のみ移動し左右は留まる
    const oneCol = [['c1', 'c2']]
    expect(moveRelatedCursorId(oneCol, 'c1', 'down')).toBe('c2')
    expect(moveRelatedCursorId(oneCol, 'c1', 'right')).toBe('c1')
    expect(moveRelatedCursorId(oneCol, 'c2', 'left')).toBe('c2')

    // 追加描画後も既存位置を保ちつつ新要素へ移動できる
    const extendedCols = [
      ['a1', 'a2', 'a3', 'a4'],
      ['b1', 'b2', 'b3'],
    ]
    expect(moveRelatedCursorId(extendedCols, 'a3', 'down')).toBe('a4')
    expect(moveRelatedCursorId(extendedCols, 'b2', 'down')).toBe('b3')
  })

  it('dispatchRelatedCardsKey は矢印キーと Enter を判定し、修飾・編集・インタラクティブ要素を抑止する', () => {
    expect(dispatchRelatedCardsKey({ key: 'ArrowUp' })).toEqual({
      type: 'moveCursor',
      direction: 'up',
    })
    expect(dispatchRelatedCardsKey({ key: 'ArrowDown' })).toEqual({
      type: 'moveCursor',
      direction: 'down',
    })
    expect(dispatchRelatedCardsKey({ key: 'ArrowLeft' })).toEqual({
      type: 'moveCursor',
      direction: 'left',
    })
    expect(dispatchRelatedCardsKey({ key: 'ArrowRight' })).toEqual({
      type: 'moveCursor',
      direction: 'right',
    })
    expect(dispatchRelatedCardsKey({ key: 'Enter' })).toEqual({
      type: 'confirm',
    })
    expect(
      dispatchRelatedCardsKey({ key: 'Enter', isInteractiveTarget: true }),
    ).toBeNull()
    expect(
      dispatchRelatedCardsKey({ key: 'ArrowDown', isEditableTarget: true }),
    ).toBeNull()
    expect(
      dispatchRelatedCardsKey({ key: 'ArrowDown', isComposing: true }),
    ).toBeNull()
    expect(
      dispatchRelatedCardsKey({ key: 'ArrowDown', ctrlKey: true }),
    ).toBeNull()
    expect(dispatchRelatedCardsKey({ key: 'r' })).toBeNull()
    expect(dispatchRelatedCardsKey({ key: 'Escape' })).toBeNull()
  })
})
