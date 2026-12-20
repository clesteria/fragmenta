import { describe, expect, it } from 'vitest'
import {
  INITIAL_LOGICAL_FOCUS_STATE,
  findNextSpatialItem,
  findSectionEdgeSpatialItem,
  isLogicalFocusActionEnabled,
  reduceLogicalFocusState,
  resolveRegionRestoreItemId,
  switchLogicalFocusRegion,
  toggleMainSidebarRegion,
  type LogicalActionContext,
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
  const listItems: SpatialItem[] = [
    { id: 'p1', rect: { left: 0, top: 0, width: 200, height: 100 } },
    { id: 'p2', rect: { left: 216, top: 0, width: 200, height: 150 } },
    { id: 'n1', rect: { left: 0, top: 220, width: 200, height: 100 } },
    { id: 'n2', rect: { left: 216, top: 220, width: 200, height: 120 } },
    { id: 'n3', rect: { left: 0, top: 336, width: 200, height: 140 } },
    { id: 'n4', rect: { left: 216, top: 356, width: 200, height: 90 } },
  ]

  it('単一一覧全体の先頭（一番左上）・末尾（一番右下：右列優先）に移動する', () => {
    expect(findSectionEdgeSpatialItem(listItems, 'p2', 'start')).toBe('p1')
    expect(findSectionEdgeSpatialItem(listItems, 'p1', 'end')).toBe('n4')
    expect(findSectionEdgeSpatialItem(listItems, 'n2', 'start')).toBe('p1')
    expect(findSectionEdgeSpatialItem(listItems, 'n1', 'end')).toBe('n4')
  })

  it('End は右列が左列より少し上にあっても右側（最右列の最下段）を優先して選ぶ', () => {
    const slightlyShorterRightColumn: SpatialItem[] = [
      {
        id: 'left-bottom',
        rect: { left: 0, top: 0, width: 200, height: 160 },
      },
      {
        id: 'right-top',
        rect: { left: 216, top: 0, width: 200, height: 60 },
      },
      {
        id: 'right-bottom',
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
    expect(findSectionEdgeSpatialItem(listItems, 'p1', 'start')).toBe('p1')
    expect(findSectionEdgeSpatialItem(listItems, 'n4', 'end')).toBe('n4')
  })

  it('現在要素が見つからない場合や空配列では null を返す', () => {
    expect(findSectionEdgeSpatialItem([], 'n1', 'start')).toBeNull()
    expect(findSectionEdgeSpatialItem(listItems, 'missing', 'end')).toBeNull()
  })
})

describe('reduceLogicalFocusState', () => {
  it('region を維持したまま itemId と isVisible を更新・解除でき、直前 ID を保持する', () => {
    const clicked = reduceLogicalFocusState(
      INITIAL_LOGICAL_FOCUS_STATE,
      'n1',
      false,
    )
    expect(clicked).toEqual({
      region: 'main',
      itemId: 'n1',
      isVisible: false,
      lastItemIdsByRegion: { main: 'n1' },
    })

    const moved = reduceLogicalFocusState(clicked, 'n2', true)
    expect(moved).toEqual({
      region: 'main',
      itemId: 'n2',
      isVisible: true,
      lastItemIdsByRegion: { main: 'n2' },
    })

    const cleared = reduceLogicalFocusState(moved, null)
    expect(cleared).toEqual({
      region: 'main',
      itemId: null,
      isVisible: false,
      lastItemIdsByRegion: { main: 'n2' },
    })
  })
})

describe('領域遷移・カーソル位置記憶', () => {
  it('toggleMainSidebarRegion は main と sidebar を相互に切り替える', () => {
    expect(toggleMainSidebarRegion('main')).toBe('sidebar')
    expect(toggleMainSidebarRegion('sidebar')).toBe('main')
    expect(toggleMainSidebarRegion('topBar')).toBe('sidebar')
  })

  it('resolveRegionRestoreItemId は記憶 ID の存在確認とフォールバックを行う', () => {
    expect(resolveRegionRestoreItemId('b', ['a', 'b', 'c'])).toBe('b')
    expect(resolveRegionRestoreItemId('deleted', ['a', 'b', 'c'])).toBe('a')
    expect(resolveRegionRestoreItemId(null, ['a', 'b'])).toBe('a')
    expect(resolveRegionRestoreItemId(undefined, ['a', 'b'])).toBe('a')
    expect(resolveRegionRestoreItemId('a', [])).toBeNull()
  })

  it('switchLogicalFocusRegion は離脱元の itemId を記憶し、復帰時に復元する', () => {
    const onMain = reduceLogicalFocusState(
      INITIAL_LOGICAL_FOCUS_STATE,
      'card-2',
      true,
    )

    const toSidebar = switchLogicalFocusRegion(onMain, 'sidebar', [
      'filter-untagged',
      'tag-1',
      'tag-2',
    ])
    expect(toSidebar).toEqual({
      region: 'sidebar',
      itemId: 'filter-untagged',
      isVisible: true,
      lastItemIdsByRegion: { main: 'card-2' },
    })

    const movedSidebar = reduceLogicalFocusState(toSidebar, 'tag-2', true)
    const backToMain = switchLogicalFocusRegion(movedSidebar, 'main', [
      'card-1',
      'card-2',
      'card-3',
    ])
    expect(backToMain).toEqual({
      region: 'main',
      itemId: 'card-2',
      isVisible: true,
      lastItemIdsByRegion: { main: 'card-2', sidebar: 'tag-2' },
    })

    const backToSidebar = switchLogicalFocusRegion(backToMain, 'sidebar', [
      'filter-untagged',
      'tag-1',
      'tag-2',
    ])
    expect(backToSidebar.itemId).toBe('tag-2')
  })

  it('復帰先 ID が消失していた場合は先頭、候補空なら null / isVisible: false へフォールバックする', () => {
    const state = {
      region: 'sidebar' as const,
      itemId: 'tag-1',
      isVisible: true,
      lastItemIdsByRegion: { main: 'card-deleted', sidebar: 'tag-1' },
    }

    const fallbackFirst = switchLogicalFocusRegion(state, 'main', [
      'card-1',
      'card-2',
    ])
    expect(fallbackFirst.itemId).toBe('card-1')
    expect(fallbackFirst.isVisible).toBe(true)

    const fallbackNull = switchLogicalFocusRegion(state, 'main', [])
    expect(fallbackNull.itemId).toBeNull()
    expect(fallbackNull.isVisible).toBe(false)
  })
})

describe('isLogicalFocusActionEnabled', () => {
  const baseCtx: LogicalActionContext = {
    region: 'main',
    activeItemId: 'card-1',
    selectedCount: 0,
    isReadOnly: false,
    isTagManageMode: false,
    sidebarItemKind: null,
    workspacesEnabled: true,
    isSidebarOpen: true,
  }

  it('単体カーソル時は単体専用と共通操作のみ有効になり、複数選択専用は無効になる', () => {
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'createLinked' },
        baseCtx,
      ),
    ).toBe(true)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'copyBody' },
        baseCtx,
      ),
    ).toBe(true)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'togglePin' },
        baseCtx,
      ),
    ).toBe(true)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'delete' },
        baseCtx,
      ),
    ).toBe(true)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'addTags' },
        baseCtx,
      ),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'removeTags' },
        baseCtx,
      ),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'changeColor' },
        baseCtx,
      ),
    ).toBe(false)
  })

  it('複数選択時は複数専用と共通操作のみ有効になり、単体専用は無効になる', () => {
    const multiCtx: LogicalActionContext = {
      ...baseCtx,
      selectedCount: 2,
    }
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'createLinked' },
        multiCtx,
      ),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'copyBody' },
        multiCtx,
      ),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'togglePin' },
        multiCtx,
      ),
    ).toBe(true)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'delete' },
        multiCtx,
      ),
    ).toBe(true)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'addTags' },
        multiCtx,
      ),
    ).toBe(true)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'removeTags' },
        multiCtx,
      ),
    ).toBe(true)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'changeColor' },
        multiCtx,
      ),
    ).toBe(true)
  })

  it('Read-Only 時は本文コピーのみ有効で編集系・選択トグルは無効になる', () => {
    const roCtx: LogicalActionContext = {
      ...baseCtx,
      isReadOnly: true,
    }
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'copyBody' },
        roCtx,
      ),
    ).toBe(true)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'createLinked' },
        roCtx,
      ),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'togglePin' },
        roCtx,
      ),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'delete' },
        roCtx,
      ),
    ).toBe(false)
    expect(isLogicalFocusActionEnabled({ type: 'toggleSelect' }, roCtx)).toBe(
      false,
    )
  })

  it('タグ管理モード中はカード操作・選択トグル・サイドバー項目操作が無効になる', () => {
    const manageCtx: LogicalActionContext = {
      ...baseCtx,
      isTagManageMode: true,
    }
    expect(
      isLogicalFocusActionEnabled(
        { type: 'cardAction', action: 'copyBody' },
        manageCtx,
      ),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled({ type: 'toggleSelect' }, manageCtx),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'include' },
        { ...manageCtx, region: 'sidebar', sidebarItemKind: 'tag' },
      ),
    ).toBe(false)
  })

  it('上部バー開閉はワークスペースのみ複数 WS かつサイドバー開を要求する', () => {
    expect(
      isLogicalFocusActionEnabled(
        { type: 'toggleTopBarMenu', menu: 'workspace' },
        baseCtx,
      ),
    ).toBe(true)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'toggleTopBarMenu', menu: 'workspace' },
        { ...baseCtx, isSidebarOpen: false },
      ),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'toggleTopBarMenu', menu: 'workspace' },
        { ...baseCtx, workspacesEnabled: false },
      ),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'toggleTopBarMenu', menu: 'sort' },
        { ...baseCtx, isSidebarOpen: false, workspacesEnabled: false },
      ),
    ).toBe(true)
  })

  it('サイドバー項目種別ごとに操作可否が切り替わり、Read-Only では編集系が無効になる', () => {
    const builtinCtx: LogicalActionContext = {
      ...baseCtx,
      region: 'sidebar',
      activeItemId: 'filter-pinned',
      sidebarItemKind: 'builtinFilter',
    }
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'include' },
        builtinCtx,
      ),
    ).toBe(true)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'exclude' },
        builtinCtx,
      ),
    ).toBe(true)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'togglePin' },
        builtinCtx,
      ),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'delete' },
        builtinCtx,
      ),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'rename' },
        builtinCtx,
      ),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'editDeck' },
        builtinCtx,
      ),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'addDeck' },
        builtinCtx,
      ),
    ).toBe(true)

    const deckCtx: LogicalActionContext = {
      ...builtinCtx,
      activeItemId: 'deck-1',
      sidebarItemKind: 'deck',
    }
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'editDeck' },
        deckCtx,
      ),
    ).toBe(true)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'rename' },
        deckCtx,
      ),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'togglePin' },
        deckCtx,
      ),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'delete' },
        deckCtx,
      ),
    ).toBe(true)

    const tagCtx: LogicalActionContext = {
      ...builtinCtx,
      activeItemId: 'tag-1',
      sidebarItemKind: 'tag',
    }
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'rename' },
        tagCtx,
      ),
    ).toBe(true)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'editDeck' },
        tagCtx,
      ),
    ).toBe(false)

    const roTagCtx: LogicalActionContext = { ...tagCtx, isReadOnly: true }
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'include' },
        roTagCtx,
      ),
    ).toBe(true)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'rename' },
        roTagCtx,
      ),
    ).toBe(false)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'addDeck' },
        roTagCtx,
      ),
    ).toBe(false)

    const noItemCtx: LogicalActionContext = {
      ...builtinCtx,
      activeItemId: null,
      sidebarItemKind: null,
    }
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'addDeck' },
        noItemCtx,
      ),
    ).toBe(true)
    expect(
      isLogicalFocusActionEnabled(
        { type: 'sidebarAction', action: 'include' },
        noItemCtx,
      ),
    ).toBe(false)
  })
})
