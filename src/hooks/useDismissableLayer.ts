import { createEffect, onCleanup, type Accessor } from 'solid-js'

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
  isOpen: Accessor<boolean> | boolean
  onDismiss: () => void
  containerRef: () => HTMLElement | null | undefined
  /** false の場合、外側クリック（mousedown）による自動閉じを無効化し Escape キーのみ処理する。 */
  closeOnOutsideClick?: boolean
}

/**
 * ドロップダウンメニューやコンテキストメニューの外クリックおよび Escape キーでの閉じ制御を統一する。
 */
export function useDismissableLayer(options: UseDismissableLayerOptions): void {
  const closeOnOutsideClick = options.closeOnOutsideClick ?? true

  createEffect(() => {
    const open =
      typeof options.isOpen === 'function' ? options.isOpen() : options.isOpen
    if (!open) return

    const handleMouseDown = (e: MouseEvent) => {
      const el = options.containerRef()
      if (el && !el.contains(e.target as Node)) {
        options.onDismiss()
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      handleDismissableEscapeKeyDown(e, options.onDismiss)
    }

    if (closeOnOutsideClick) {
      document.addEventListener('mousedown', handleMouseDown)
    }
    window.addEventListener('keydown', handleKeyDown, true)
    activeDismissableLayerCount += 1

    onCleanup(() => {
      activeDismissableLayerCount = Math.max(0, activeDismissableLayerCount - 1)
      if (closeOnOutsideClick) {
        document.removeEventListener('mousedown', handleMouseDown)
      }
      window.removeEventListener('keydown', handleKeyDown, true)
    })
  })
}
