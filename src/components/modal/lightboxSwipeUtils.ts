export const SWIPE_DISMISS_DISTANCE_PX = 180
export const SWIPE_DISMISS_MIN_VELOCITY_DISTANCE_PX = 48
export const SWIPE_DISMISS_VELOCITY_PX_PER_MS = 0.75
export const SWIPE_BACKDROP_FADE_DISTANCE_PX = 320
export const LIGHTBOX_BASE_BACKDROP_OPACITY = 0.8

/**
 * スワイプ移動量・速度からライトボックスを閉じるべきか判定する。
 */
export function shouldDismissLightboxSwipe(
  dx: number,
  dy: number,
  elapsedMs: number,
): boolean {
  const distance = Math.hypot(dx, dy)
  if (distance >= SWIPE_DISMISS_DISTANCE_PX) return true
  if (distance < SWIPE_DISMISS_MIN_VELOCITY_DISTANCE_PX) return false
  const safeElapsed = Math.max(1, elapsedMs)
  const velocity = distance / safeElapsed
  return velocity >= SWIPE_DISMISS_VELOCITY_PX_PER_MS
}

/**
 * スワイプ移動距離に応じた背景オーバーレイの不透明度を算出する。
 */
export function computeSwipeBackdropOpacity(
  dx: number,
  dy: number,
  baseOpacity = LIGHTBOX_BASE_BACKDROP_OPACITY,
): number {
  const distance = Math.hypot(dx, dy)
  const ratio = Math.min(1, distance / SWIPE_BACKDROP_FADE_DISTANCE_PX)
  return Math.max(0.15, Number((baseOpacity * (1 - ratio * 0.8)).toFixed(3)))
}

/**
 * スワイプ解除時の送り出し先座標をスワイプ方向ベクトルから算出する。
 */
export function computeSwipeFlingTarget(
  dx: number,
  dy: number,
  viewportWidth: number,
  viewportHeight: number,
): { x: number; y: number } {
  const distance = Math.hypot(dx, dy)
  const travel = Math.max(viewportWidth, viewportHeight, 480) * 0.7
  if (distance < 1) {
    return { x: 0, y: travel }
  }
  return {
    x: Math.round((dx / distance) * travel),
    y: Math.round((dy / distance) * travel),
  }
}
