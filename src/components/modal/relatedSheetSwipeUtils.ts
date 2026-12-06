export const SHEET_DISMISS_DISTANCE_PX = 100
export const SHEET_DISMISS_MIN_VELOCITY_DISTANCE_PX = 36
export const SHEET_DISMISS_VELOCITY_PX_PER_MS = 0.55
export const SHEET_BASE_BACKDROP_OPACITY = 0.45
export const SHEET_FLING_MIN_DURATION_MS = 90
export const SHEET_FLING_MAX_DURATION_MS = 220

/**
 * 関連ボトムシートの下スワイプ移動量をクランプする（上方向は 0 固定）。
 */
export function clampSheetDragOffsetY(dy: number): number {
  if (!Number.isFinite(dy) || dy <= 0) return 0
  return Math.round(dy)
}

/**
 * 下スワイプの移動量・経過時間からボトムシートを閉じるべきか判定する。
 */
export function shouldDismissRelatedSheetSwipe(
  dy: number,
  elapsedMs: number,
): boolean {
  if (!Number.isFinite(dy) || dy <= 0) return false
  if (dy >= SHEET_DISMISS_DISTANCE_PX) return true
  if (dy < SHEET_DISMISS_MIN_VELOCITY_DISTANCE_PX) return false
  const safeElapsed = Math.max(1, elapsedMs)
  return dy / safeElapsed >= SHEET_DISMISS_VELOCITY_PX_PER_MS
}

/**
 * ボトムシートの下スワイプ量に応じた背景オーバーレイ不透明度を算出する。
 */
export function computeRelatedSheetBackdropOpacity(
  dy: number,
  fadeDistancePx = 280,
  baseOpacity = SHEET_BASE_BACKDROP_OPACITY,
): number {
  const clamped = clampSheetDragOffsetY(dy)
  const safeFadeDistance = Math.max(1, fadeDistancePx)
  const ratio = Math.min(1, clamped / safeFadeDistance)
  return Math.max(0.1, Number((baseOpacity * (1 - ratio * 0.78)).toFixed(3)))
}

/**
 * 下スワイプの速度成分（dy / elapsedMs）に応じて残余距離をスライドアウトする時間を算出する。
 */
export function computeRelatedSheetFlingDurationMs(
  dy: number,
  elapsedMs: number,
  remainingPx: number,
): number {
  const safeRemaining = Math.max(0, remainingPx)
  if (safeRemaining === 0) return SHEET_FLING_MIN_DURATION_MS
  const safeDy = Math.max(1, dy)
  const safeElapsed = Math.max(1, elapsedMs)
  const velocityPxPerMs = safeDy / safeElapsed
  if (velocityPxPerMs <= 0.15) return SHEET_FLING_MAX_DURATION_MS
  const raw = Math.round(safeRemaining / velocityPxPerMs)
  return Math.min(
    SHEET_FLING_MAX_DURATION_MS,
    Math.max(SHEET_FLING_MIN_DURATION_MS, raw),
  )
}
