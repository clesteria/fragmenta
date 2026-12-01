import { useEffect, type RefObject } from 'react'
import {
  shouldPreventBackdropTouchMove,
  shouldPreventBackdropWheel,
  type ComputedOverflowLike,
} from './scrollLockUtils'

export interface UseBackdropScrollLockOptions {
  /** ロックを有効にするか（既定: true） */
  enabled?: boolean
  /** 内部の overflow-y-auto 等でのスクロールを許可するか（既定: false） */
  allowInnerScroll?: boolean
}

function resolveTargetElement(target: EventTarget | null): Element | null {
  if (target instanceof Element) return target
  if (target instanceof Node) return target.parentElement
  return null
}

function getElementOverflow(el: Element): ComputedOverflowLike {
  const style = window.getComputedStyle(el)
  return {
    overflowY: style.overflowY,
    overflowX: style.overflowX,
  }
}

/**
 * オーバーレイ／バックドロップ要素上で発生する wheel / touchmove が
 * 背後のメインカラム等へ伝播してスクロールするのを防ぐ共通フック。
 */
export function useBackdropScrollLock(
  ref: RefObject<HTMLElement | null>,
  { enabled = true, allowInnerScroll = false }: UseBackdropScrollLockOptions = {},
): void {
  useEffect(() => {
    const container = ref.current
    if (!enabled || !container) return

    const handleWheel = (e: WheelEvent) => {
      const target = resolveTargetElement(e.target)
      if (
        shouldPreventBackdropWheel({
          target,
          container,
          deltaX: e.deltaX,
          deltaY: e.deltaY,
          allowInnerScroll,
          getOverflow: getElementOverflow,
        })
      ) {
        e.preventDefault()
      }
    }

    const handleTouchMove = (e: TouchEvent) => {
      const target = resolveTargetElement(e.target)
      if (
        shouldPreventBackdropTouchMove({
          target,
          container,
          allowInnerScroll,
          getOverflow: getElementOverflow,
        })
      ) {
        e.preventDefault()
      }
    }

    container.addEventListener('wheel', handleWheel, { passive: false })
    container.addEventListener('touchmove', handleTouchMove, { passive: false })

    return () => {
      container.removeEventListener('wheel', handleWheel)
      container.removeEventListener('touchmove', handleTouchMove)
    }
  }, [ref, enabled, allowInnerScroll])
}
