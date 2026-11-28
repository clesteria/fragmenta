import { useCallback, useEffect, useRef, useState } from 'react'
import {
  hasExceededMoveThreshold,
  LONG_PRESS_DURATION_MS,
  type Point,
} from './menuUtils'
import { useDismissableLayer } from './useDismissableLayer'

export interface ContextMenuState<T> {
  target: T
  x: number
  y: number
}

export interface UseContextMenuOptions {
  /** true を返した場合、独自メニューを開かずブラウザ標準コンテキストメニューを優先する。 */
  shouldIgnoreContextMenu?: (e: React.MouseEvent) => boolean
}

export interface ContextMenuTriggerProps {
  onPointerDown: (e: React.PointerEvent) => void
  onPointerMove: (e: React.PointerEvent) => void
  onPointerUp: () => void
  onPointerCancel: () => void
  onContextMenu: (e: React.MouseEvent) => void
}

/**
 * 右クリック・長押しによるコンテキストメニューの開閉状態とポインタイベントハンドラを共通化するフック。
 */
export function useContextMenu<T>(options?: UseContextMenuOptions) {
  const [menuState, setMenuState] = useState<ContextMenuState<T> | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const longPressTimerRef = useRef<number | null>(null)
  const longPressOriginRef = useRef<Point | null>(null)
  const didLongPressRef = useRef(false)

  const shouldIgnoreRef = useRef(options?.shouldIgnoreContextMenu)
  shouldIgnoreRef.current = options?.shouldIgnoreContextMenu

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
    longPressOriginRef.current = null
  }, [])

  useEffect(() => clearLongPress, [clearLongPress])

  const closeMenu = useCallback(() => {
    setMenuState(null)
  }, [])

  const openMenuAt = useCallback(
    (target: T, x: number, y: number) => {
      clearLongPress()
      setMenuState({ target, x, y })
    },
    [clearLongPress],
  )

  useDismissableLayer({
    isOpen: menuState !== null,
    onDismiss: closeMenu,
    containerRef: menuRef,
    closeOnOutsideClick: false,
  })

  const consumeLongPressClick = useCallback(() => {
    if (!didLongPressRef.current) return false
    didLongPressRef.current = false
    return true
  }, [])

  const getTriggerProps = useCallback(
    (
      target: T,
      triggerOptions?: { disabled?: boolean; disableLongPress?: boolean },
    ): ContextMenuTriggerProps => {
      const disabled = triggerOptions?.disabled ?? false
      const disableLongPress = triggerOptions?.disableLongPress ?? false
      return {
        onPointerDown: (e: React.PointerEvent) => {
          if (disabled || disableLongPress || e.button !== 0) return
          clearLongPress()
          didLongPressRef.current = false
          const x = e.clientX
          const y = e.clientY
          longPressOriginRef.current = { x, y }
          longPressTimerRef.current = window.setTimeout(() => {
            didLongPressRef.current = true
            longPressTimerRef.current = null
            longPressOriginRef.current = null
            window.getSelection()?.removeAllRanges()
            setMenuState({ target, x, y })
          }, LONG_PRESS_DURATION_MS)
        },
        onPointerMove: (e: React.PointerEvent) => {
          const origin = longPressOriginRef.current
          if (!origin) return
          if (
            hasExceededMoveThreshold(origin, { x: e.clientX, y: e.clientY })
          ) {
            clearLongPress()
          }
        },
        onPointerUp: clearLongPress,
        onPointerCancel: clearLongPress,
        onContextMenu: (e: React.MouseEvent) => {
          if (shouldIgnoreRef.current?.(e)) {
            clearLongPress()
            return
          }
          e.preventDefault()
          clearLongPress()
          if (disabled) return
          setMenuState({ target, x: e.clientX, y: e.clientY })
        },
      }
    },
    [clearLongPress],
  )

  return {
    menuState,
    menuRef,
    openMenuAt,
    closeMenu,
    consumeLongPressClick,
    getTriggerProps,
  }
}
