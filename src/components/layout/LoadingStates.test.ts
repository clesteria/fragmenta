import { createRoot, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createDelayedFallbackVisible,
  MODAL_LOADING_FALLBACK_DELAY_MS,
  shouldShowNotesLoading,
} from './loadingStateUtils'

describe('shouldShowNotesLoading', () => {
  it('初期読込中（isLoading=true）は常に true を返す', () => {
    expect(shouldShowNotesLoading(true, false, false, 0)).toBe(true)
    expect(shouldShowNotesLoading(true, true, true, 10)).toBe(true)
  })

  it('キャッシュが0件かつ同期中またはワークスペース取得中のときは true を返す', () => {
    expect(shouldShowNotesLoading(false, true, false, 0)).toBe(true)
    expect(shouldShowNotesLoading(false, false, true, 0)).toBe(true)
    expect(shouldShowNotesLoading(false, true, true, 0)).toBe(true)
  })

  it('キャッシュが1件以上ある場合は同期中・ワークスペース取得中でも false を返す', () => {
    expect(shouldShowNotesLoading(false, true, false, 5)).toBe(false)
    expect(shouldShowNotesLoading(false, false, true, 5)).toBe(false)
  })

  it('読込・同期・ワークスペース取得が完了している場合は件数に関わらず false を返す', () => {
    expect(shouldShowNotesLoading(false, false, false, 0)).toBe(false)
    expect(shouldShowNotesLoading(false, false, false, 5)).toBe(false)
  })
})

describe('createDelayedFallbackVisible', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('遅延時間の経過前は false、経過後は true を返す', () => {
    let dispose!: () => void
    const isVisible = createRoot((d) => {
      dispose = d
      return createDelayedFallbackVisible()
    })
    try {
      expect(isVisible()).toBe(false)

      vi.advanceTimersByTime(MODAL_LOADING_FALLBACK_DELAY_MS - 1)
      flush()
      expect(isVisible()).toBe(false)

      vi.advanceTimersByTime(1)
      flush()
      expect(isVisible()).toBe(true)
    } finally {
      dispose()
    }
  })

  it('カスタム遅延時間でも境界どおりに切り替わる', () => {
    let dispose!: () => void
    const isVisible = createRoot((d) => {
      dispose = d
      return createDelayedFallbackVisible(200)
    })
    try {
      expect(isVisible()).toBe(false)

      vi.advanceTimersByTime(199)
      flush()
      expect(isVisible()).toBe(false)

      vi.advanceTimersByTime(1)
      flush()
      expect(isVisible()).toBe(true)
    } finally {
      dispose()
    }
  })

  it('遅延時間前に dispose されるとタイマーが解放され true にならない', () => {
    const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout')
    let isVisible!: () => boolean

    createRoot((dispose) => {
      try {
        isVisible = createDelayedFallbackVisible()
        vi.advanceTimersByTime(MODAL_LOADING_FALLBACK_DELAY_MS - 1)
      } finally {
        dispose()
      }
    })

    expect(clearTimeoutSpy).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1000)
    expect(isVisible()).toBe(false)
    clearTimeoutSpy.mockRestore()
  })
})
