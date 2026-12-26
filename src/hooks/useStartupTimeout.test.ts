import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useStartupTimeout } from './useStartupTimeout'

describe('useStartupTimeout', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('規定時間内にロードが完了しない場合 isTimedOut が true になる', async () => {
    let dispose!: () => void
    const { isTimedOut } = createRoot((d) => {
      dispose = d
      const [isLoading] = createSignal(true)
      return useStartupTimeout({
        isLoading,
        timeoutMs: 5000,
      })
    })
    try {
      flush()
      expect(isTimedOut()).toBe(false)
      vi.advanceTimersByTime(4999)
      flush()
      expect(isTimedOut()).toBe(false)

      vi.advanceTimersByTime(1)
      flush()
      expect(isTimedOut()).toBe(true)
    } finally {
      dispose()
    }
  })

  it('規定時間内にロードが完了した場合はタイムアウトせず、以降のロード再発でも発火しない', async () => {
    let dispose!: () => void
    const { isTimedOut, setIsLoading } = createRoot((d) => {
      dispose = d
      const [isLoading, setIsLoading] = createSignal(true)
      const res = useStartupTimeout({
        isLoading,
        timeoutMs: 5000,
      })
      return { ...res, setIsLoading }
    })
    try {
      flush()
      vi.advanceTimersByTime(2000)
      setIsLoading(false)
      flush()
      expect(isTimedOut()).toBe(false)

      // 初回ロード完了後は再度ロード中になっても起動タイムアウトは発火しない
      setIsLoading(true)
      flush()
      vi.advanceTimersByTime(10000)
      flush()
      expect(isTimedOut()).toBe(false)
    } finally {
      dispose()
    }
  })

  it('retryTimeout を呼ぶとタイムアウト状態がリセットされ再度計測される', async () => {
    let dispose!: () => void
    const { isTimedOut, retryTimeout, setIsLoading } = createRoot((d) => {
      dispose = d
      const [isLoading, setIsLoading] = createSignal(true)
      const res = useStartupTimeout({
        isLoading,
        timeoutMs: 5000,
      })
      return { ...res, setIsLoading }
    })
    try {
      flush()
      vi.advanceTimersByTime(5000)
      flush()
      expect(isTimedOut()).toBe(true)

      retryTimeout()
      flush()
      expect(isTimedOut()).toBe(false)

      vi.advanceTimersByTime(4999)
      flush()
      expect(isTimedOut()).toBe(false)

      vi.advanceTimersByTime(1)
      flush()
      expect(isTimedOut()).toBe(true)

      setIsLoading(false)
      flush()
      expect(isTimedOut()).toBe(false)
    } finally {
      dispose()
    }
  })
})
