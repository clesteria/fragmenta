import { describe, expect, it } from 'vitest'
import {
  computeSwipeBackdropOpacity,
  computeSwipeFlingTarget,
  LIGHTBOX_BASE_BACKDROP_OPACITY,
  shouldDismissLightboxSwipe,
} from './lightboxSwipeUtils'

describe('lightboxSwipeUtils', () => {
  it('移動距離が閾値以上なら速度に関わらず解除判定する', () => {
    expect(shouldDismissLightboxSwipe(180, 0, 1000)).toBe(true)
    expect(shouldDismissLightboxSwipe(0, -190, 1000)).toBe(true)
    expect(shouldDismissLightboxSwipe(-130, 130, 1000)).toBe(true)
  })

  it('移動距離が短くても十分なスワイプ速度があれば解除判定する', () => {
    expect(shouldDismissLightboxSwipe(0, 60, 50)).toBe(true)
    expect(shouldDismissLightboxSwipe(-50, 0, 50)).toBe(true)
  })

  it('移動距離が短い場合や低速ドラッグでは解除しない', () => {
    expect(shouldDismissLightboxSwipe(20, 0, 5)).toBe(false)
    expect(shouldDismissLightboxSwipe(96, 0, 1000)).toBe(false)
    expect(shouldDismissLightboxSwipe(100, 50, 400)).toBe(false)
  })

  it('スワイプ距離に応じて背景不透明度が低下し下限 0.15 を下回らない', () => {
    expect(computeSwipeBackdropOpacity(0, 0)).toBe(
      LIGHTBOX_BASE_BACKDROP_OPACITY,
    )
    expect(computeSwipeBackdropOpacity(130, 0)).toBeLessThan(
      LIGHTBOX_BASE_BACKDROP_OPACITY,
    )
    expect(computeSwipeBackdropOpacity(1000, 1000)).toBe(0.16)
  })

  it('スワイプ方向の単位ベクトルに沿って送り出し先座標を算出する', () => {
    const right = computeSwipeFlingTarget(50, 0, 400, 800)
    expect(right.x).toBeGreaterThan(400)
    expect(right.y).toBe(0)

    const diagonal = computeSwipeFlingTarget(-30, 40, 400, 800)
    expect(diagonal.x).toBeLessThan(0)
    expect(diagonal.y).toBeGreaterThan(0)
  })
})
