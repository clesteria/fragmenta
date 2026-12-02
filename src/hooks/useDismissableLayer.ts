import { useEffect, useRef, type RefObject } from 'react'

let activeDismissableLayerCount = 0

/**
 * ドロップダウンやコンテキストメニュー等の閉じ可能レイヤーが現在開いているかを返す。
 */
export function hasOpenDismissableLayer(): boolean {
  return activeDismissableLayerCount > 0
}

/**
 * Escape キー押下時に閉じ処理を実行し、既定動作と他レイヤーへの伝播を抑止する。
 */
export function handleDismissableEscapeKeyDown(
  e: Pick<
    KeyboardEvent,
    'key' | 'preventDefault' | 'stopPropagation' | 'stopImmediatePropagation'
  >,
  onDismiss: () => void,
): boolean {
  if (e.key !== 'Escape') return false
  e.preventDefault()
  e.stopPropagation()
  e.stopImmediatePropagation()
  onDismiss()
  return true
}

export interface UseDismissableLayerOptions {
  isOpen: boolean
  onDismiss: () => void
  containerRef: RefObject<HTMLElement | null>
  /** false の場合、外側クリック（mousedown）による自動閉じを無効化し Escape キーのみ処理する。 */
  closeOnOutsideClick?: boolean
}

/**
 * ドロップダウンメニューやコンテキストメニューの外クリックおよび Escape キーでの閉じ制御を統一するフック。
 * Escape キーは window の capture フェーズで捕捉し、閉じた際に他レイヤーへ伝播しないよう消費する。
 */
export function useDismissableLayer({
  isOpen,
  onDismiss,
  containerRef,
  closeOnOutsideClick = true,
}: UseDismissableLayerOptions): void {
  const onDismissRef = useRef(onDismiss)
  onDismissRef.current = onDismiss

  useEffect(() => {
    if (!isOpen) return

    const handleMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        onDismissRef.current()
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      handleDismissableEscapeKeyDown(e, onDismissRef.current)
    }

    if (closeOnOutsideClick) {
      document.addEventListener('mousedown', handleMouseDown)
    }
    window.addEventListener('keydown', handleKeyDown, true)
    activeDismissableLayerCount += 1
    return () => {
      activeDismissableLayerCount = Math.max(0, activeDismissableLayerCount - 1)
      if (closeOnOutsideClick) {
        document.removeEventListener('mousedown', handleMouseDown)
      }
      window.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [isOpen, containerRef, closeOnOutsideClick])
}
