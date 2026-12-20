export type FocusRegion = 'main' | 'sidebar' | 'topBar' | 'bulkBar'

export type FocusDirection = 'up' | 'down' | 'left' | 'right'

export type FocusEdge = 'start' | 'end'

export type LastRegionItemIds = Partial<Record<FocusRegion, string | null>>

export type CardLogicalAction =
  | 'createLinked'
  | 'copyBody'
  | 'togglePin'
  | 'delete'
  | 'addTags'
  | 'removeTags'
  | 'changeColor'

export type TopBarMenuId = 'workspace' | 'appMenu' | 'sort' | 'notifications'

export type SidebarLogicalAction =
  | 'include'
  | 'exclude'
  | 'togglePin'
  | 'delete'
  | 'rename'
  | 'editDeck'
  | 'addDeck'

export type SidebarFocusItemKind = 'builtinFilter' | 'deck' | 'tag'

export interface LogicalFocusState {
  region: FocusRegion
  itemId: string | null
  isVisible: boolean
  lastItemIdsByRegion: LastRegionItemIds
}

export type LogicalFocusAction =
  | { type: 'move'; direction: FocusDirection }
  | { type: 'moveToEdge'; edge: FocusEdge }
  | { type: 'confirm' }
  | { type: 'cancel' }
  | { type: 'toggleSelect' }
  | { type: 'moveRegion'; region?: FocusRegion }
  | { type: 'cardAction'; action: CardLogicalAction }
  | { type: 'toggleTopBarMenu'; menu: TopBarMenuId }
  | { type: 'sidebarAction'; action: SidebarLogicalAction }

export interface LogicalActionContext {
  region: FocusRegion
  /** 現在フォーカスまたは対象となっている項目 ID（未選択時は null） */
  activeItemId: string | null
  /** メインカラムの複数選択件数（単体カーソル時は 0） */
  selectedCount: number
  /** Read-Only モードかどうか */
  isReadOnly: boolean
  /** タグ管理モード中かどうか */
  isTagManageMode: boolean
  /** サイドバーでアクティブな項目の種別（非該当時は null） */
  sidebarItemKind: SidebarFocusItemKind | null
  /** 複数ワークスペース機能が有効かどうか */
  workspacesEnabled: boolean
  /** サイドバーが開いているかどうか */
  isSidebarOpen: boolean
}

export interface SpatialRect {
  left: number
  top: number
  width: number
  height: number
}

export interface SpatialItem {
  id: string
  rect: SpatialRect
}

export const INITIAL_LOGICAL_FOCUS_STATE: LogicalFocusState = {
  region: 'main',
  itemId: null,
  isVisible: false,
  lastItemIdsByRegion: {},
}

function getRectCenter(rect: SpatialRect): { x: number; y: number } {
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  }
}

function rangesOverlap(
  aStart: number,
  aSize: number,
  bStart: number,
  bSize: number,
): boolean {
  const aEnd = aStart + aSize
  const bEnd = bStart + bSize
  return aStart < bEnd && bStart < aEnd
}

/**
 * 空間座標ベースで指定方向にある最も近い隣接要素 ID を探索する。
 * 現在フォーカス中の要素がない場合（currentId === null）は、最上段・最左端の要素を返す。
 */
export function findNextSpatialItem(
  items: readonly SpatialItem[],
  currentId: string | null,
  direction: FocusDirection,
): string | null {
  if (items.length === 0) return null

  const sortedTopLeft = [...items].sort((a, b) => {
    const dy = a.rect.top - b.rect.top
    if (Math.abs(dy) > 4) return dy
    return a.rect.left - b.rect.left
  })

  if (currentId === null) {
    return sortedTopLeft[0].id
  }

  const currentItem = items.find((item) => item.id === currentId)
  if (!currentItem) {
    return sortedTopLeft[0].id
  }

  const currentCenter = getRectCenter(currentItem.rect)
  const isVertical = direction === 'up' || direction === 'down'

  let bestId: string | null = null
  let bestScore = Number.POSITIVE_INFINITY

  for (const candidate of items) {
    if (candidate.id === currentId) continue
    const candidateCenter = getRectCenter(candidate.rect)

    let primaryDelta: number
    if (direction === 'up') {
      primaryDelta = currentCenter.y - candidateCenter.y
    } else if (direction === 'down') {
      primaryDelta = candidateCenter.y - currentCenter.y
    } else if (direction === 'left') {
      primaryDelta = currentCenter.x - candidateCenter.x
    } else {
      primaryDelta = candidateCenter.x - currentCenter.x
    }

    if (primaryDelta <= 1) continue

    const secondaryDelta = isVertical
      ? Math.abs(candidateCenter.x - currentCenter.x)
      : Math.abs(candidateCenter.y - currentCenter.y)

    const hasAxisOverlap = isVertical
      ? rangesOverlap(
          currentItem.rect.left,
          currentItem.rect.width,
          candidate.rect.left,
          candidate.rect.width,
        )
      : rangesOverlap(
          currentItem.rect.top,
          currentItem.rect.height,
          candidate.rect.top,
          candidate.rect.height,
        )

    // 上下移動は同列（水平方向が重なる要素）に限定し、左右移動は同行帯を優先しつつ別行帯へもフォールバックする
    if (isVertical && !hasAxisOverlap) continue

    const score = hasAxisOverlap
      ? primaryDelta + secondaryDelta * 0.5
      : primaryDelta + secondaryDelta * 3 + 10_000

    if (score < bestScore) {
      bestScore = score
      bestId = candidate.id
    }
  }

  return bestId
}

/**
 * 表示中のカード一覧における先頭（一番左上）または末尾（一番右下：右側優先）の要素 ID を返す。
 * 対象要素が見つからない場合は null を返す。
 */
export function findSectionEdgeSpatialItem(
  items: readonly SpatialItem[],
  currentId: string,
  edge: FocusEdge,
): string | null {
  if (items.length === 0) return null
  const currentItem = items.find((item) => item.id === currentId)
  if (!currentItem) return null

  const sorted = [...items].sort((a, b) => {
    if (edge === 'start') {
      const dy = a.rect.top - b.rect.top
      if (Math.abs(dy) > 4) return dy
      return a.rect.left - b.rect.left
    }
    const aRight = a.rect.left + a.rect.width
    const bRight = b.rect.left + b.rect.width
    const dRight = bRight - aRight
    if (Math.abs(dRight) > 4) return dRight
    return b.rect.top + b.rect.height - (a.rect.top + a.rect.height)
  })

  return sorted[0].id
}

/**
 * 論理フォーカス状態を更新する純粋リデューサ。
 * 非 null の itemId へ更新した場合は現在領域の直前 ID としても記憶する。
 */
export function reduceLogicalFocusState(
  state: LogicalFocusState,
  nextItemId: string | null,
  isVisible = nextItemId !== null,
): LogicalFocusState {
  const nextLastItemIds =
    nextItemId !== null
      ? { ...state.lastItemIdsByRegion, [state.region]: nextItemId }
      : state.lastItemIdsByRegion
  return {
    ...state,
    itemId: nextItemId,
    isVisible: nextItemId !== null ? isVisible : false,
    lastItemIdsByRegion: nextLastItemIds,
  }
}

/**
 * 領域をまたぐトグル（main ↔ sidebar）先の領域を返す。
 */
export function toggleMainSidebarRegion(region: FocusRegion): FocusRegion {
  return region === 'sidebar' ? 'main' : 'sidebar'
}

/**
 * 記憶していた直前 ID を現在表示中の候補リストへ照合して復帰先 ID を解決する。
 * 候補が空なら null、消失時は先頭要素へフォールバックする。
 */
export function resolveRegionRestoreItemId(
  lastItemId: string | null | undefined,
  availableIds: readonly string[],
): string | null {
  if (availableIds.length === 0) return null
  if (lastItemId && availableIds.includes(lastItemId)) {
    return lastItemId
  }
  return availableIds[0]
}

/**
 * 領域遷移時に離脱元の itemId を記憶し、遷移先領域の直前 ID へ復帰する純粋関数。
 * 復帰先 ID が候補リストから消えている場合は先頭または null へフォールバックする。
 */
export function switchLogicalFocusRegion(
  state: LogicalFocusState,
  nextRegion: FocusRegion,
  nextRegionAvailableIds: readonly string[],
  isVisible = true,
): LogicalFocusState {
  const savedLastItemIds: LastRegionItemIds = {
    ...state.lastItemIdsByRegion,
    [state.region]: state.itemId,
  }

  const candidateId =
    nextRegion === state.region
      ? state.itemId
      : savedLastItemIds[nextRegion]
  const restoredItemId = resolveRegionRestoreItemId(
    candidateId,
    nextRegionAvailableIds,
  )

  return {
    region: nextRegion,
    itemId: restoredItemId,
    isVisible: restoredItemId !== null ? isVisible : false,
    lastItemIdsByRegion: savedLastItemIds,
  }
}

/**
 * 抽象アクションが現在の UI 状態において有効かどうかを一元判定する純粋関数。
 * FAB 等の活性表示とキーボード／ゲームパッド等の入力ディスパッチ双方で共有する。
 */
export function isLogicalFocusActionEnabled(
  action: LogicalFocusAction,
  ctx: LogicalActionContext,
): boolean {
  switch (action.type) {
    case 'move':
    case 'moveToEdge':
    case 'confirm':
    case 'cancel':
    case 'moveRegion':
      return true

    case 'toggleSelect':
      return (
        ctx.region === 'main' &&
        !ctx.isReadOnly &&
        !ctx.isTagManageMode &&
        ctx.activeItemId !== null
      )

    case 'cardAction': {
      if (ctx.region !== 'main' || ctx.isTagManageMode) {
        return false
      }
      const isSingleCursor =
        ctx.selectedCount === 0 && ctx.activeItemId !== null
      const isMultiSelect = ctx.selectedCount > 0
      if (!isSingleCursor && !isMultiSelect) {
        return false
      }
      switch (action.action) {
        case 'copyBody':
          return isSingleCursor
        case 'createLinked':
          return !ctx.isReadOnly && isSingleCursor
        case 'togglePin':
        case 'delete':
          return !ctx.isReadOnly
        case 'addTags':
        case 'removeTags':
        case 'changeColor':
          return !ctx.isReadOnly && isMultiSelect
        default:
          return false
      }
    }

    case 'toggleTopBarMenu': {
      switch (action.menu) {
        case 'workspace':
          return ctx.workspacesEnabled && ctx.isSidebarOpen
        case 'appMenu':
        case 'sort':
        case 'notifications':
          return true
        default:
          return false
      }
    }

    case 'sidebarAction': {
      if (ctx.region !== 'sidebar' || ctx.isTagManageMode) {
        return false
      }
      if (action.action === 'addDeck') {
        return !ctx.isReadOnly
      }
      if (ctx.sidebarItemKind === null || ctx.activeItemId === null) {
        return false
      }
      switch (action.action) {
        case 'include':
        case 'exclude':
          return true
        case 'togglePin':
          return !ctx.isReadOnly && ctx.sidebarItemKind === 'tag'
        case 'delete':
          return (
            !ctx.isReadOnly &&
            (ctx.sidebarItemKind === 'deck' || ctx.sidebarItemKind === 'tag')
          )
        case 'rename':
          return !ctx.isReadOnly && ctx.sidebarItemKind === 'tag'
        case 'editDeck':
          return !ctx.isReadOnly && ctx.sidebarItemKind === 'deck'
      }
    }
  }
}
