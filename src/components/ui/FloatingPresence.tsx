import {
  createEffect,
  createSignal,
  onCleanup,
  Show,
  untrack,
  type JSX,
} from 'solid-js'

interface FloatingPresenceProps {
  isOpen: boolean
  exitDurationMs?: number
  children: (state: { isExiting: boolean }) => JSX.Element
}

/**
 * 下部フローティングバーやトーストの退場アニメーション完了までマウントを維持するラッパー。
 */
export function FloatingPresence(props: FloatingPresenceProps) {
  const [shouldRender, setShouldRender] = createSignal(
    untrack(() => props.isOpen),
  )
  const [isExiting, setIsExiting] = createSignal(false)
  let timer: number | null = null

  const clearTimer = () => {
    if (timer !== null) {
      window.clearTimeout(timer)
      timer = null
    }
  }

  onCleanup(clearTimer)

  createEffect(() => {
    const open = props.isOpen
    const duration = props.exitDurationMs ?? 160
    clearTimer()

    if (open) {
      setShouldRender(true)
      setIsExiting(false)
      return
    }

    if (!shouldRender()) return

    setIsExiting(true)
    timer = window.setTimeout(() => {
      timer = null
      setIsExiting(false)
      setShouldRender(false)
    }, duration)
  })

  return (
    <Show when={shouldRender()}>
      {props.children({ isExiting: isExiting() })}
    </Show>
  )
}
