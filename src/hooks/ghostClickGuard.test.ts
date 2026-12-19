import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  installGhostClickGuard,
  type GhostClickGuardTarget,
} from './ghostClickGuard'

function createMockTarget() {
  const listeners = new Map<string, Set<(e: Event) => void>>()
  const target: GhostClickGuardTarget = {
    addEventListener(type, listener) {
      const set = listeners.get(type) ?? new Set()
      set.add(listener as (e: Event) => void)
      listeners.set(type, set)
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener as (e: Event) => void)
    },
    setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms) as unknown as number,
    clearTimeout: (id) => globalThis.clearTimeout(id),
  }

  const dispatch = (type: string) => {
    const event = {
      type,
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
      stopImmediatePropagation: vi.fn(),
    } as unknown as Event & {
      preventDefault: ReturnType<typeof vi.fn>
      stopPropagation: ReturnType<typeof vi.fn>
      stopImmediatePropagation: ReturnType<typeof vi.fn>
    }
    for (const fn of [...(listeners.get(type) ?? [])]) {
      fn(event)
    }
    return event
  }

  return { target, dispatch }
}

describe('installGhostClickGuard', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('直後の合成 click と遅延 contextmenu を抑止する', () => {
    const { target, dispatch } = createMockTarget()
    installGhostClickGuard(target, 400)

    const contextMenuEvent = dispatch('contextmenu')
    expect(contextMenuEvent.preventDefault).toHaveBeenCalledTimes(1)
    expect(contextMenuEvent.stopPropagation).toHaveBeenCalledTimes(1)
    expect(contextMenuEvent.stopImmediatePropagation).toHaveBeenCalledTimes(1)

    const clickEvent = dispatch('click')
    expect(clickEvent.preventDefault).toHaveBeenCalledTimes(1)
    expect(clickEvent.stopPropagation).toHaveBeenCalledTimes(1)
    expect(clickEvent.stopImmediatePropagation).toHaveBeenCalledTimes(1)
  })

  it('次の pointerdown や keydown が来たら即座に解除される', () => {
    const { target, dispatch } = createMockTarget()
    installGhostClickGuard(target, 400)

    dispatch('pointerdown')
    const clickAfterPointerDown = dispatch('click')
    const menuAfterPointerDown = dispatch('contextmenu')
    expect(clickAfterPointerDown.preventDefault).not.toHaveBeenCalled()
    expect(menuAfterPointerDown.preventDefault).not.toHaveBeenCalled()

    installGhostClickGuard(target, 400)
    dispatch('keydown')
    const clickAfterKeyDown = dispatch('click')
    expect(clickAfterKeyDown.preventDefault).not.toHaveBeenCalled()
  })

  it('指定時間経過後に自動解除される', () => {
    const { target, dispatch } = createMockTarget()
    installGhostClickGuard(target, 400)

    vi.advanceTimersByTime(400)

    const clickAfterTimeout = dispatch('click')
    const menuAfterTimeout = dispatch('contextmenu')
    expect(clickAfterTimeout.preventDefault).not.toHaveBeenCalled()
    expect(menuAfterTimeout.preventDefault).not.toHaveBeenCalled()
  })
})
