import { createEffect, type Accessor } from 'solid-js'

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
  onEscape?: () => void
  containerRef: () => HTMLElement | null | undefined
  /** 外側クリック判定から除外する追加要素（トリガーボタン等）。 */
  ignoreRefs?: () => Array<HTMLElement | null | undefined>
  /** false の場合、外側クリック（mousedown）による自動閉じを無効化し Escape キーのみ処理する。 */
  closeOnOutsideClick?: boolean
}

/**
 * ドロップダウンメニューやコンテキストメニューの外クリックおよび Escape キーでの閉じ制御を統一する。
 */
export function useDismissableLayer(options: UseDismissableLayerOptions): void {
  const closeOnOutsideClick = options.closeOnOutsideClick ?? true

  createEffect(
    () =>
      typeof options.isOpen === 'function' ? options.isOpen() : options.isOpen,
    (open) => {
      if (!open) return

      const handleMouseDown = (e: MouseEvent) => {
        const target = e.target as Node
        const el = options.containerRef()
        if (el && el.contains(target)) return
        const ignored = options.ignoreRefs?.() ?? []
        if (ignored.some((refEl) => refEl && refEl.contains(target))) return
        if (el) {
          options.onDismiss()
        }
      }

      const handleKeyDown = (e: KeyboardEvent) => {
        handleDismissableEscapeKeyDown(e, options.onEscape ?? options.onDismiss)
      }

      if (closeOnOutsideClick) {
        document.addEventListener('mousedown', handleMouseDown)
      }
      window.addEventListener('keydown', handleKeyDown, true)
      activeDismissableLayerCount += 1

      return () => {
        activeDismissableLayerCount = Math.max(
          0,
          activeDismissableLayerCount - 1,
        )
        if (closeOnOutsideClick) {
          document.removeEventListener('mousedown', handleMouseDown)
        }
        window.removeEventListener('keydown', handleKeyDown, true)
      }
    },
  )
}
