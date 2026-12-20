import { describe, expect, it } from 'vitest'
import type { Note } from '../../types'
import {
  buildFocusCursorEntries,
  dispatchFocusModalKey,
  moveFocusCursorIndex,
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

    // 連結付箋カーソル時は Enter のみ有効で、e / 数字キーは無効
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

    // 中央フォーカス付箋時は c / y / 1 と書き込み時 e が有効、2・3 や Enter は無効
    expect(
      dispatchFocusModalKey({
        key: '1',
        isRelatedOpen: false,
        isLinkedCursorActive: false,
        isReadOnly: true,
      }),
    ).toEqual({ type: 'fabAction', index: 0 })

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
})
