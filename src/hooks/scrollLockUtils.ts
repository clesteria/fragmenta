export interface ScrollableElementLike {
  scrollTop: number
  scrollLeft: number
  scrollHeight: number
  clientHeight: number
  scrollWidth: number
  clientWidth: number
  parentElement: ScrollableElementLike | null
}

export interface ComputedOverflowLike {
  overflowY: string
  overflowX: string
}

export type GetComputedOverflow<T extends ScrollableElementLike> = (
  element: T,
) => ComputedOverflowLike

const SCROLLABLE_OVERFLOW_VALUES = new Set(['auto', 'scroll', 'overlay'])
const SCROLL_EDGE_TOLERANCE_PX = 0.5

/**
 * overflow スタイル値がスクロール可能指定かどうかを判定する。
 */
export function isScrollableOverflow(overflow: string): boolean {
  return SCROLLABLE_OVERFLOW_VALUES.has(overflow)
}

/**
 * 要素自体が縦または横にスクロール可能な状態かを判定する。
 */
export function canElementScroll<T extends ScrollableElementLike>(
  element: T,
  getOverflow: GetComputedOverflow<T>,
): boolean {
  const { overflowY, overflowX } = getOverflow(element)
  if (
    isScrollableOverflow(overflowY) &&
    element.scrollHeight > element.clientHeight
  ) {
    return true
  }
  if (
    isScrollableOverflow(overflowX) &&
    element.scrollWidth > element.clientWidth
  ) {
    return true
  }
  return false
}

/**
 * 要素が指定されたホイール移動量（deltaX / deltaY）の方向にまだスクロールできるかを判定する。
 */
export function canElementScrollInDirection<T extends ScrollableElementLike>(
  element: T,
  deltaX: number,
  deltaY: number,
  getOverflow: GetComputedOverflow<T>,
): boolean {
  const { overflowY, overflowX } = getOverflow(element)

  if (
    deltaY !== 0 &&
    isScrollableOverflow(overflowY) &&
    element.scrollHeight > element.clientHeight
  ) {
    if (deltaY < 0 && element.scrollTop > SCROLL_EDGE_TOLERANCE_PX) {
      return true
    }
    if (
      deltaY > 0 &&
      element.scrollTop + element.clientHeight <
        element.scrollHeight - SCROLL_EDGE_TOLERANCE_PX
    ) {
      return true
    }
  }

  if (
    deltaX !== 0 &&
    isScrollableOverflow(overflowX) &&
    element.scrollWidth > element.clientWidth
  ) {
    if (deltaX < 0 && element.scrollLeft > SCROLL_EDGE_TOLERANCE_PX) {
      return true
    }
    if (
      deltaX > 0 &&
      element.scrollLeft + element.clientWidth <
        element.scrollWidth - SCROLL_EDGE_TOLERANCE_PX
    ) {
      return true
    }
  }

  return false
}

export interface ShouldPreventWheelOptions<T extends ScrollableElementLike> {
  target: T | null
  container: T
  deltaX: number
  deltaY: number
  allowInnerScroll: boolean
  getOverflow: GetComputedOverflow<T>
}

/**
 * バックドロップ／オーバーレイ上の wheel イベントを抑止（preventDefault）すべきか判定する。
 */
export function shouldPreventBackdropWheel<T extends ScrollableElementLike>({
  target,
  container,
  deltaX,
  deltaY,
  allowInnerScroll,
  getOverflow,
}: ShouldPreventWheelOptions<T>): boolean {
  if (deltaX === 0 && deltaY === 0) return false
  if (!allowInnerScroll) return true
  if (!target) return true

  let current: T | null = target
  while (current) {
    if (canElementScrollInDirection(current, deltaX, deltaY, getOverflow)) {
      return false
    }
    if (current === container) break
    current = current.parentElement as T | null
  }

  return true
}

export interface ShouldPreventTouchMoveOptions<
  T extends ScrollableElementLike,
> {
  target: T | null
  container: T
  allowInnerScroll: boolean
  getOverflow: GetComputedOverflow<T>
}

/**
 * バックドロップ／オーバーレイ上の touchmove イベントを抑止（preventDefault）すべきか判定する。
 */
export function shouldPreventBackdropTouchMove<
  T extends ScrollableElementLike,
>({
  target,
  container,
  allowInnerScroll,
  getOverflow,
}: ShouldPreventTouchMoveOptions<T>): boolean {
  if (!allowInnerScroll) return true
  if (!target) return true

  let current: T | null = target
  while (current) {
    if (canElementScroll(current, getOverflow)) {
      return false
    }
    if (current === container) break
    current = current.parentElement as T | null
  }

  return true
}
