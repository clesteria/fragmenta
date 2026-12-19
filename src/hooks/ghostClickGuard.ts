export interface GhostClickGuardTarget {
  addEventListener(
    type: string,
    listener: (e: Event) => void,
    options?: boolean | AddEventListenerOptions,
  ): void
  removeEventListener(
    type: string,
    listener: (e: Event) => void,
    options?: boolean | EventListenerOptions,
  ): void
  setTimeout(handler: () => void, timeout?: number): number
  clearTimeout(id?: number): void
}

/**
 * 長押し成立直後の指離し等で発生する合成 click および遅延 contextmenu を抑止する。
 * 次の pointerdown / touchstart / keydown が発火した場合、または durationMs 経過時に自動解除される。
 */
export function installGhostClickGuard(
  target: GhostClickGuardTarget,
  durationMs = 400,
): () => void {
  let active = true
  let timerId: number | null = null

  const cleanup = () => {
    if (!active) return
    active = false
    if (timerId !== null) {
      target.clearTimeout(timerId)
      timerId = null
    }
    target.removeEventListener('click', handleSuppressedEvent, {
      capture: true,
    })
    target.removeEventListener('contextmenu', handleSuppressedEvent, {
      capture: true,
    })
    target.removeEventListener('pointerdown', cleanup, { capture: true })
    target.removeEventListener('touchstart', cleanup, { capture: true })
    target.removeEventListener('keydown', cleanup, { capture: true })
  }

  const handleSuppressedEvent = (e: Event) => {
    if (!active) return
    e.preventDefault()
    e.stopPropagation()
    if (
      'stopImmediatePropagation' in e &&
      typeof e.stopImmediatePropagation === 'function'
    ) {
      e.stopImmediatePropagation()
    }
  }

  target.addEventListener('click', handleSuppressedEvent, { capture: true })
  target.addEventListener('contextmenu', handleSuppressedEvent, {
    capture: true,
  })
  target.addEventListener('pointerdown', cleanup, { capture: true })
  target.addEventListener('touchstart', cleanup, { capture: true })
  target.addEventListener('keydown', cleanup, { capture: true })
  timerId = target.setTimeout(cleanup, durationMs)

  return cleanup
}
