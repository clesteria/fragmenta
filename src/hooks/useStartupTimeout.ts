import { createEffect, createSignal, type Accessor } from 'solid-js'

const DEFAULT_STARTUP_TIMEOUT_MS = 12_000

interface UseStartupTimeoutOptions {
  isLoading: Accessor<boolean>
  timeoutMs?: number
}

/**
 * 起動直後から初回ロード完了までを監視し、規定時間内に完了しない場合にタイムアウト状態を通知するフック。
 */
export function useStartupTimeout(options: UseStartupTimeoutOptions) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_STARTUP_TIMEOUT_MS
  const [hasCompletedInitialLoad, setHasCompletedInitialLoad] =
    createSignal(false)
  const [isTimedOut, setIsTimedOut] = createSignal(false)
  const [retryToken, setRetryToken] = createSignal(0)

  createEffect(
    () => {
      retryToken()
      if (hasCompletedInitialLoad()) return null
      return options.isLoading()
    },
    (loading) => {
      if (loading === null) return

      if (!loading) {
        setHasCompletedInitialLoad(true)
        setIsTimedOut(false)
        return
      }

      const timerId = globalThis.setTimeout(() => {
        if (!hasCompletedInitialLoad() && options.isLoading()) {
          setIsTimedOut(true)
        }
      }, timeoutMs)

      return () => {
        globalThis.clearTimeout(timerId)
      }
    },
  )

  const retryTimeout = () => {
    setIsTimedOut(false)
    setRetryToken((prev) => prev + 1)
  }

  return {
    isTimedOut,
    retryTimeout,
  }
}
