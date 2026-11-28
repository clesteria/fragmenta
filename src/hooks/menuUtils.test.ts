import { describe, expect, it } from 'vitest'
import {
  clampMenuPosition,
  hasExceededMoveThreshold,
  hasTextSelectionWithin,
  LONG_PRESS_MOVE_THRESHOLD_PX,
  shouldIgnoreNoteContextMenu,
} from './menuUtils'

describe('hasExceededMoveThreshold', () => {
  it('移動距離が閾値以下の場合は false を返す', () => {
    expect(hasExceededMoveThreshold({ x: 100, y: 100 }, { x: 100, y: 100 })).toBe(
      false,
    )
    expect(
      hasExceededMoveThreshold(
        { x: 100, y: 100 },
        { x: 100 + LONG_PRESS_MOVE_THRESHOLD_PX, y: 100 },
      ),
    ).toBe(false)
  })

  it('移動距離が閾値を超えた場合は true を返す', () => {
    expect(hasExceededMoveThreshold({ x: 100, y: 100 }, { x: 106, y: 106 })).toBe(
      true,
    )
    expect(hasExceededMoveThreshold({ x: 0, y: 0 }, { x: 0, y: 9 })).toBe(true)
  })
})

describe('clampMenuPosition', () => {
  it('ビューポート内に収まる座標はそのまま返す', () => {
    expect(clampMenuPosition(200, 150, 160, 100, 1280, 720)).toEqual({
      x: 200,
      y: 150,
    })
  })

  it('右端および下端をはみ出る場合は余白を残して内側にクランプする', () => {
    expect(clampMenuPosition(1200, 680, 160, 100, 1280, 720)).toEqual({
      x: 1112,
      y: 612,
    })
  })

  it('負の座標や左端・上端の余白未満の座標はパディング位置に補正する', () => {
    expect(clampMenuPosition(-20, 2, 160, 100, 1280, 720)).toEqual({
      x: 8,
      y: 8,
    })
  })

  it('ビューポートがメニューサイズより小さい場合でも最小パディング位置を下回らない', () => {
    expect(clampMenuPosition(100, 100, 300, 200, 240, 180)).toEqual({
      x: 8,
      y: 8,
    })
  })
})

describe('shouldIgnoreNoteContextMenu', () => {
  it('テキスト選択中またはリンク上の場合は標準メニューを優先して true を返す', () => {
    expect(
      shouldIgnoreNoteContextMenu({ hasSelection: true, isAnchorTarget: false }),
    ).toBe(true)
    expect(
      shouldIgnoreNoteContextMenu({ hasSelection: false, isAnchorTarget: true }),
    ).toBe(true)
    expect(
      shouldIgnoreNoteContextMenu({ hasSelection: true, isAnchorTarget: true }),
    ).toBe(true)
  })

  it('未選択かつリンク外の場合は独自メニューを表示するため false を返す', () => {
    expect(
      shouldIgnoreNoteContextMenu({
        hasSelection: false,
        isAnchorTarget: false,
      }),
    ).toBe(false)
  })
})

describe('hasTextSelectionWithin', () => {
  it('選択文字列が空の場合は false を返す', () => {
    const insideNode = {} as Node
    const container = { contains: (n: Node | null) => n === insideNode }
    expect(
      hasTextSelectionWithin(
        { toString: () => '', anchorNode: insideNode, focusNode: insideNode },
        container,
      ),
    ).toBe(false)
    expect(hasTextSelectionWithin(null, container)).toBe(false)
  })

  it('コンテナ内のノードでテキストが選択されている場合は true を返す', () => {
    const insideNode = {} as Node
    const outsideNode = {} as Node
    const container = { contains: (n: Node | null) => n === insideNode }
    expect(
      hasTextSelectionWithin(
        {
          toString: () => '選択テキスト',
          anchorNode: insideNode,
          focusNode: outsideNode,
        },
        container,
      ),
    ).toBe(true)
  })

  it('コンテナ外のノードのみで選択されている場合は false を返す', () => {
    const outsideNode = {} as Node
    const container = { contains: () => false }
    expect(
      hasTextSelectionWithin(
        {
          toString: () => '別の付箋のテキスト',
          anchorNode: outsideNode,
          focusNode: outsideNode,
        },
        container,
      ),
    ).toBe(false)
  })
})
