import { createRoot, createSignal } from 'solid-js'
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
    await createRoot(async (dispose) => {
      try {
        const [isLoading] = createSignal(true)
        const { isTimedOut } = useStartupTimeout({
          isLoading,
          timeoutMs: 5000,
        })

        await Promise.resolve()
        expect(isTimedOut()).toBe(false)
        vi.advanceTimersByTime(4999)
        expect(isTimedOut()).toBe(false)

        vi.advanceTimersByTime(1)
        expect(isTimedOut()).toBe(true)
      } finally {
        dispose()
      }
    })
  })

  it('規定時間内にロードが完了した場合はタイムアウトせず、以降のロード再発でも発火しない', async () => {
    await createRoot(async (dispose) => {
      try {
        const [isLoading, setIsLoading] = createSignal(true)
        const { isTimedOut } = useStartupTimeout({
          isLoading,
          timeoutMs: 5000,
        })

        await Promise.resolve()
        vi.advanceTimersByTime(2000)
        setIsLoading(false)
        await Promise.resolve()
        expect(isTimedOut()).toBe(false)

        // 初回ロード完了後は再度ロード中になっても起動タイムアウトは発火しない
        setIsLoading(true)
        await Promise.resolve()
        vi.advanceTimersByTime(10000)
        expect(isTimedOut()).toBe(false)
      } finally {
        dispose()
      }
    })
  })

  it('retryTimeout を呼ぶとタイムアウト状態がリセットされ再度計測される', async () => {
    await createRoot(async (dispose) => {
      try {
        const [isLoading, setIsLoading] = createSignal(true)
        const { isTimedOut, retryTimeout } = useStartupTimeout({
          isLoading,
          timeoutMs: 5000,
        })

        await Promise.resolve()
        vi.advanceTimersByTime(5000)
        expect(isTimedOut()).toBe(true)

        retryTimeout()
        await Promise.resolve()
        expect(isTimedOut()).toBe(false)

        vi.advanceTimersByTime(4999)
        expect(isTimedOut()).toBe(false)

        vi.advanceTimersByTime(1)
        expect(isTimedOut()).toBe(true)

        setIsLoading(false)
        await Promise.resolve()
        expect(isTimedOut()).toBe(false)
      } finally {
        dispose()
      }
    })
  })
})
