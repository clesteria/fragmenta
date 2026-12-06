import { describe, expect, it } from 'vitest'
import type { Note } from '../../types'
import {
  buildFocusCursorEntries,
  dispatchFocusModalKey,
  moveFocusCursorIndex,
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

    // 中央フォーカス付箋時は数字キーと書き込み時 e が有効、Enter は無効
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
  })
})
