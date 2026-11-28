export interface Point {
  x: number
  y: number
}

export const LONG_PRESS_DURATION_MS = 450
export const LONG_PRESS_MOVE_THRESHOLD_PX = 8
export const CONTEXT_MENU_VIEWPORT_PADDING_PX = 8

/**
 * 長押し開始位置からのポインタ移動量が閾値を超えているかを判定する。
 */
export function hasExceededMoveThreshold(
  origin: Point,
  current: Point,
  threshold = LONG_PRESS_MOVE_THRESHOLD_PX,
): boolean {
  return Math.hypot(current.x - origin.x, current.y - origin.y) > threshold
}

/**
 * コンテキストメニューの座標をビューポート内に収まるよう上下左右でクランプする。
 */
export function clampMenuPosition(
  x: number,
  y: number,
  menuWidth: number,
  menuHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  padding = CONTEXT_MENU_VIEWPORT_PADDING_PX,
): Point {
  const maxX = viewportWidth - menuWidth - padding
  const maxY = viewportHeight - menuHeight - padding

  return {
    x: Math.max(padding, Math.min(x, maxX)),
    y: Math.max(padding, Math.min(y, maxY)),
  }
}
