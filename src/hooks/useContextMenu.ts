import { createSignal, onCleanup, type Accessor } from 'solid-js'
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
  shouldIgnoreContextMenu?: (e: MouseEvent) => boolean
}

export interface ContextMenuTriggerProps {
  onPointerDown: (e: PointerEvent) => void
  onPointerMove: (e: PointerEvent) => void
  onPointerUp: () => void
  onPointerCancel: () => void
  onContextMenu: (e: MouseEvent) => void
}

/**
 * 右クリック・長押しによるコンテキストメニューの開閉状態とポインタイベントハンドラを共通化する。
 */
export function useContextMenu<T>(options?: UseContextMenuOptions) {
  const [menuState, setMenuState] = createSignal<ContextMenuState<T> | null>(
    null,
  )
  let menuEl: HTMLDivElement | undefined
  let longPressTimer: number | null = null
  let longPressOrigin: Point | null = null
  let didLongPress = false

  const setMenuRef = (el: HTMLDivElement | undefined) => {
    menuEl = el
  }

  const clearLongPress = () => {
    if (longPressTimer !== null) {
      window.clearTimeout(longPressTimer)
      longPressTimer = null
    }
    longPressOrigin = null
  }

  onCleanup(clearLongPress)

  const closeMenu = () => {
    setMenuState(null)
  }

  const openMenuAt = (target: T, x: number, y: number) => {
    clearLongPress()
    setMenuState({ target, x, y })
  }

  useDismissableLayer({
    isOpen: () => menuState() !== null,
    onDismiss: closeMenu,
    containerRef: () => menuEl,
    closeOnOutsideClick: false,
  })

  const consumeLongPressClick = () => {
    if (!didLongPress) return false
    didLongPress = false
    return true
  }

  const getTriggerProps = (
    target: T,
    triggerOptions?: { disabled?: boolean; disableLongPress?: boolean },
  ): ContextMenuTriggerProps => {
    const disabled = triggerOptions?.disabled ?? false
    const disableLongPress = triggerOptions?.disableLongPress ?? false
    return {
      onPointerDown: (e: PointerEvent) => {
        if (disabled || disableLongPress || e.button !== 0) return
        clearLongPress()
        didLongPress = false
        const x = e.clientX
        const y = e.clientY
        longPressOrigin = { x, y }
        longPressTimer = window.setTimeout(() => {
          didLongPress = true
          longPressTimer = null
          longPressOrigin = null
          window.getSelection()?.removeAllRanges()
          setMenuState({ target, x, y })
        }, LONG_PRESS_DURATION_MS)
      },
      onPointerMove: (e: PointerEvent) => {
        if (!longPressOrigin) return
        if (
          hasExceededMoveThreshold(longPressOrigin, {
            x: e.clientX,
            y: e.clientY,
          })
        ) {
          clearLongPress()
        }
      },
      onPointerUp: clearLongPress,
      onPointerCancel: clearLongPress,
      onContextMenu: (e: MouseEvent) => {
        if (options?.shouldIgnoreContextMenu?.(e)) {
          clearLongPress()
          return
        }
        e.preventDefault()
        clearLongPress()
        if (disabled) return
        setMenuState({ target, x: e.clientX, y: e.clientY })
      },
    }
  }

  return {
    menuState: menuState as Accessor<ContextMenuState<T> | null>,
    setMenuRef,
    openMenuAt,
    closeMenu,
    consumeLongPressClick,
    getTriggerProps,
  }
}
