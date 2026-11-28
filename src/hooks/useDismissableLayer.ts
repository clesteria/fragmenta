import { useEffect, useRef, type RefObject } from 'react'

export interface UseDismissableLayerOptions {
  isOpen: boolean
  onDismiss: () => void
  containerRef: RefObject<HTMLElement | null>
}

/**
 * ドロップダウンメニューやコンテキストメニューの外クリックおよび Escape キーでの閉じ制御を統一するフック。
 * Escape キーは window の capture フェーズで捕捉し、閉じた際に他レイヤーへ伝播しないよう消費する。
 */
export function useDismissableLayer({
  isOpen,
  onDismiss,
  containerRef,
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
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.stopImmediatePropagation()
        onDismissRef.current()
      }
    }

    document.addEventListener('mousedown', handleMouseDown)
    window.addEventListener('keydown', handleKeyDown, true)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      window.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [isOpen, containerRef])
}
