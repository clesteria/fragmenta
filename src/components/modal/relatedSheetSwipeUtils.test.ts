import { describe, expect, it } from 'vitest'
import {
  SHEET_BASE_BACKDROP_OPACITY,
  SHEET_DISMISS_DISTANCE_PX,
  SHEET_FLING_MAX_DURATION_MS,
  SHEET_FLING_MIN_DURATION_MS,
  clampSheetDragOffsetY,
  computeRelatedSheetBackdropOpacity,
  computeRelatedSheetFlingDurationMs,
  shouldDismissRelatedSheetSwipe,
} from './relatedSheetSwipeUtils'

describe('relatedSheetSwipeUtils', () => {
  it('clampSheetDragOffsetY は上方向や不正値を 0 に丸め、下方向は整数化する', () => {
    expect(clampSheetDragOffsetY(-30)).toBe(0)
    expect(clampSheetDragOffsetY(0)).toBe(0)
    expect(clampSheetDragOffsetY(Number.NaN)).toBe(0)
    expect(clampSheetDragOffsetY(42.6)).toBe(43)
  })

  it('shouldDismissRelatedSheetSwipe は上方向や微小移動では閉じず、十分な下スワイプまたは高速スワイプで閉じる', () => {
    expect(shouldDismissRelatedSheetSwipe(-50, 100)).toBe(false)
    expect(shouldDismissRelatedSheetSwipe(20, 40)).toBe(false)
    expect(shouldDismissRelatedSheetSwipe(50, 300)).toBe(false)
    expect(shouldDismissRelatedSheetSwipe(SHEET_DISMISS_DISTANCE_PX, 500)).toBe(
      true,
    )
    expect(shouldDismissRelatedSheetSwipe(45, 60)).toBe(true)
  })

  it('computeRelatedSheetBackdropOpacity はドラッグ量に応じて背景不透明度を下げる', () => {
    expect(computeRelatedSheetBackdropOpacity(0)).toBe(
      SHEET_BASE_BACKDROP_OPACITY,
    )
    expect(computeRelatedSheetBackdropOpacity(-20)).toBe(
      SHEET_BASE_BACKDROP_OPACITY,
    )
    const half = computeRelatedSheetBackdropOpacity(140)
    expect(half).toBeLessThan(SHEET_BASE_BACKDROP_OPACITY)
    expect(half).toBeGreaterThan(0.1)
    expect(computeRelatedSheetBackdropOpacity(1000)).toBe(0.1)
  })

  it('computeRelatedSheetFlingDurationMs はスワイプ速度に応じてスライドアウト時間を上下限内で算出する', () => {
    expect(computeRelatedSheetFlingDurationMs(120, 40, 200)).toBe(
      SHEET_FLING_MIN_DURATION_MS,
    )
    expect(computeRelatedSheetFlingDurationMs(20, 400, 300)).toBe(
      SHEET_FLING_MAX_DURATION_MS,
    )
    const mid = computeRelatedSheetFlingDurationMs(120, 100, 180)
    expect(mid).toBe(150)
  })
})
