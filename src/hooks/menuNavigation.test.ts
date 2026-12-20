import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DOUBLE_KEY_TIMEOUT_MS,
  createDoubleKeySequence,
} from './menuNavigation'

describe('createDoubleKeySequence', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('タイムアウト内の 2 回押しで triggered を返す', () => {
    vi.useFakeTimers()
    const seq = createDoubleKeySequence()

    expect(seq.isPending()).toBe(false)
    expect(seq.handleTargetKey()).toBe('pending')
    expect(seq.isPending()).toBe(true)

    vi.advanceTimersByTime(DOUBLE_KEY_TIMEOUT_MS - 1)
    expect(seq.handleTargetKey()).toBe('triggered')
    expect(seq.isPending()).toBe(false)
  })

  it('タイムアウト経過後は待機状態がリセットされる', () => {
    vi.useFakeTimers()
    const seq = createDoubleKeySequence()

    expect(seq.handleTargetKey()).toBe('pending')
    vi.advanceTimersByTime(DOUBLE_KEY_TIMEOUT_MS)
    expect(seq.isPending()).toBe(false)
    expect(seq.handleTargetKey()).toBe('pending')
  })

  it('reset 呼び出しで待機状態とタイマーを破棄する', () => {
    vi.useFakeTimers()
    const seq = createDoubleKeySequence()

    expect(seq.handleTargetKey()).toBe('pending')
    seq.reset()
    expect(seq.isPending()).toBe(false)
    expect(seq.handleTargetKey()).toBe('pending')
  })
})
