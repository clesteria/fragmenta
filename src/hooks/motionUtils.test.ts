import { afterEach, describe, expect, it, vi } from 'vitest'
import { prefersReducedMotion } from './motionUtils'

describe('motionUtils', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('matchMedia の prefers-reduced-motion 結果を返す', () => {
    vi.stubGlobal('window', {
      matchMedia: vi.fn().mockReturnValue({ matches: true }),
    })
    expect(prefersReducedMotion()).toBe(true)

    vi.stubGlobal('window', {
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
    })
    expect(prefersReducedMotion()).toBe(false)
  })

  it('window や matchMedia が未定義の場合は false を返す', () => {
    vi.stubGlobal('window', undefined)
    expect(prefersReducedMotion()).toBe(false)

    vi.stubGlobal('window', {})
    expect(prefersReducedMotion()).toBe(false)
  })
})
