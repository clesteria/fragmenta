export type FocusRegion = 'main' | 'sidebar' | 'topBar' | 'bulkBar'

export type FocusDirection = 'up' | 'down' | 'left' | 'right'

export type FocusEdge = 'start' | 'end'

export type SpatialSection = 'pinned' | 'normal'

export interface LogicalFocusState {
  region: FocusRegion
  itemId: string | null
  isVisible: boolean
}

export type LogicalFocusAction =
  | { type: 'move'; direction: FocusDirection }
  | { type: 'moveToEdge'; edge: FocusEdge }
  | { type: 'confirm' }
  | { type: 'cancel' }
  | { type: 'toggleSelect' }

export interface SpatialRect {
  left: number
  top: number
  width: number
  height: number
}

export interface SpatialItem {
  id: string
  rect: SpatialRect
  section?: SpatialSection
}

export const INITIAL_LOGICAL_FOCUS_STATE: LogicalFocusState = {
  region: 'main',
  itemId: null,
  isVisible: false,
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
 * 現在カーソルがあるセクション内の先頭（一番左上）または表示中範囲の末尾（一番右下：右側優先）の要素 ID を返す。
 * ピン留めセクションと通常セクションを跨がず、対象要素が見つからない場合は null を返す。
 */
export function findSectionEdgeSpatialItem(
  items: readonly SpatialItem[],
  currentId: string,
  edge: FocusEdge,
): string | null {
  if (items.length === 0) return null
  const currentItem = items.find((item) => item.id === currentId)
  if (!currentItem) return null

  const sectionItems = items.filter(
    (item) => item.section === currentItem.section,
  )
  if (sectionItems.length === 0) return null

  const sorted = [...sectionItems].sort((a, b) => {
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
 */
export function reduceLogicalFocusState(
  state: LogicalFocusState,
  nextItemId: string | null,
  isVisible = nextItemId !== null,
): LogicalFocusState {
  return {
    ...state,
    itemId: nextItemId,
    isVisible: nextItemId !== null ? isVisible : false,
  }
}
