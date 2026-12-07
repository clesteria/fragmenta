import { describe, expect, it } from 'vitest'
import {
  INITIAL_LOGICAL_FOCUS_STATE,
  findNextSpatialItem,
  findSectionEdgeSpatialItem,
  reduceLogicalFocusState,
  type SpatialItem,
} from './logicalFocus'

const MASONRY_ITEMS: SpatialItem[] = [
  // 列1（left: 0, width: 200）
  { id: 'c1-1', rect: { left: 0, top: 0, width: 200, height: 100 } },
  { id: 'c1-2', rect: { left: 0, top: 116, width: 200, height: 140 } },
  // 列2（left: 216, width: 200）: 段差あり
  { id: 'c2-1', rect: { left: 216, top: 0, width: 200, height: 180 } },
  { id: 'c2-2', rect: { left: 216, top: 196, width: 200, height: 90 } },
  // 列3（left: 432, width: 200）
  { id: 'c3-1', rect: { left: 432, top: 0, width: 200, height: 110 } },
]

describe('findNextSpatialItem', () => {
  it('要素が空の場合は null を返す', () => {
    expect(findNextSpatialItem([], null, 'down')).toBeNull()
  })

  it('未フォーカス状態（currentId === null）では最上段・最左端の要素を返す', () => {
    expect(findNextSpatialItem(MASONRY_ITEMS, null, 'down')).toBe('c1-1')
    expect(findNextSpatialItem(MASONRY_ITEMS, null, 'right')).toBe('c1-1')
  })

  it('同列内の上下移動を優先し、列内の端を超えると null を返す', () => {
    expect(findNextSpatialItem(MASONRY_ITEMS, 'c1-1', 'down')).toBe('c1-2')
    expect(findNextSpatialItem(MASONRY_ITEMS, 'c1-2', 'up')).toBe('c1-1')
    expect(findNextSpatialItem(MASONRY_ITEMS, 'c1-1', 'up')).toBeNull()
    expect(findNextSpatialItem(MASONRY_ITEMS, 'c1-2', 'down')).toBeNull()
  })

  it('段差のあるメイソンリー列間で左右に自然な隣接要素を選択する', () => {
    expect(findNextSpatialItem(MASONRY_ITEMS, 'c1-1', 'right')).toBe('c2-1')
    expect(findNextSpatialItem(MASONRY_ITEMS, 'c2-1', 'right')).toBe('c3-1')
    expect(findNextSpatialItem(MASONRY_ITEMS, 'c1-2', 'right')).toBe('c2-2')
    expect(findNextSpatialItem(MASONRY_ITEMS, 'c2-2', 'left')).toBe('c1-2')
  })

  it('単一カラム配置では左右移動で移動しない（null を返す）', () => {
    const singleColumn: SpatialItem[] = [
      { id: 's1', rect: { left: 0, top: 0, width: 400, height: 100 } },
      { id: 's2', rect: { left: 0, top: 116, width: 400, height: 100 } },
    ]
    expect(findNextSpatialItem(singleColumn, 's1', 'left')).toBeNull()
    expect(findNextSpatialItem(singleColumn, 's1', 'right')).toBeNull()
    expect(findNextSpatialItem(singleColumn, 's1', 'down')).toBe('s2')
  })
})

describe('findSectionEdgeSpatialItem', () => {
  const sectionedItems: SpatialItem[] = [
    // ピン留めセクション
    {
      id: 'p1',
      section: 'pinned',
      rect: { left: 0, top: 0, width: 200, height: 100 },
    },
    {
      id: 'p2',
      section: 'pinned',
      rect: { left: 216, top: 0, width: 200, height: 150 },
    },
    // 通常セクション
    {
      id: 'n1',
      section: 'normal',
      rect: { left: 0, top: 220, width: 200, height: 100 },
    },
    {
      id: 'n2',
      section: 'normal',
      rect: { left: 216, top: 220, width: 200, height: 120 },
    },
    {
      id: 'n3',
      section: 'normal',
      rect: { left: 0, top: 336, width: 200, height: 140 },
    },
    {
      id: 'n4',
      section: 'normal',
      rect: { left: 216, top: 356, width: 200, height: 90 },
    },
  ]

  it('同じセクション内の先頭（一番左上）・末尾（一番右下：右列優先）に移動し、セクション境界を跨がない', () => {
    expect(findSectionEdgeSpatialItem(sectionedItems, 'p2', 'start')).toBe('p1')
    expect(findSectionEdgeSpatialItem(sectionedItems, 'p1', 'end')).toBe('p2')
    expect(findSectionEdgeSpatialItem(sectionedItems, 'n2', 'start')).toBe('n1')
    expect(findSectionEdgeSpatialItem(sectionedItems, 'n1', 'end')).toBe('n4')
  })

  it('End は右列が左列より少し上にあっても右側（最右列の最下段）を優先して選ぶ', () => {
    const slightlyShorterRightColumn: SpatialItem[] = [
      {
        id: 'left-bottom',
        section: 'normal',
        rect: { left: 0, top: 0, width: 200, height: 160 },
      },
      {
        id: 'right-top',
        section: 'normal',
        rect: { left: 216, top: 0, width: 200, height: 60 },
      },
      {
        id: 'right-bottom',
        section: 'normal',
        rect: { left: 216, top: 76, width: 200, height: 60 },
      },
    ]
    expect(
      findSectionEdgeSpatialItem(
        slightlyShorterRightColumn,
        'left-bottom',
        'end',
      ),
    ).toBe('right-bottom')
  })

  it('既に先頭・末尾にいる場合は自身の ID を返す', () => {
    expect(findSectionEdgeSpatialItem(sectionedItems, 'p1', 'start')).toBe('p1')
    expect(findSectionEdgeSpatialItem(sectionedItems, 'n4', 'end')).toBe('n4')
  })

  it('現在要素が見つからない場合や空配列では null を返す', () => {
    expect(findSectionEdgeSpatialItem([], 'n1', 'start')).toBeNull()
    expect(
      findSectionEdgeSpatialItem(sectionedItems, 'missing', 'end'),
    ).toBeNull()
  })
})

describe('reduceLogicalFocusState', () => {
  it('region を維持したまま itemId と isVisible を更新・解除できる', () => {
    const clicked = reduceLogicalFocusState(
      INITIAL_LOGICAL_FOCUS_STATE,
      'n1',
      false,
    )
    expect(clicked).toEqual({ region: 'main', itemId: 'n1', isVisible: false })

    const moved = reduceLogicalFocusState(clicked, 'n2', true)
    expect(moved).toEqual({ region: 'main', itemId: 'n2', isVisible: true })

    const cleared = reduceLogicalFocusState(moved, null)
    expect(cleared).toEqual({ region: 'main', itemId: null, isVisible: false })
  })
})
