import { createEffect, type Accessor } from 'solid-js'
import {
  shouldPreventBackdropTouchMove,
  shouldPreventBackdropWheel,
  type ComputedOverflowLike,
} from './scrollLockUtils'

export interface UseBackdropScrollLockOptions {
  /** ロックを有効にするか（既定: true） */
  enabled?: Accessor<boolean> | boolean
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
 * 背後のメインカラム等へ伝播してスクロールするのを防ぐ。
 */
export function useBackdropScrollLock(
  getContainer: () => HTMLElement | null | undefined,
  options: UseBackdropScrollLockOptions = {},
): void {
  const allowInnerScroll = options.allowInnerScroll ?? false

  createEffect(
    () => {
      const enabled =
        typeof options.enabled === 'function'
          ? options.enabled()
          : (options.enabled ?? true)
      const container = getContainer()
      return enabled ? container : null
    },
    (container) => {
      if (!container) return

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
      container.addEventListener('touchmove', handleTouchMove, {
        passive: false,
      })

      return () => {
        container.removeEventListener('wheel', handleWheel)
        container.removeEventListener('touchmove', handleTouchMove)
      }
    },
  )
}
