import type { JSX } from 'solid-js'
import { useBackdropScrollLock } from '../../hooks'

export type ModalOverlayVariant = 'default' | 'scrollable' | 'lightbox'

export interface ModalOverlayProps {
  children: JSX.Element
  onClose?: () => void
  variant?: ModalOverlayVariant
  zIndexClassName?: string
  className?: string
  style?: JSX.CSSProperties
  ariaLabel?: string
  onTouchStart?: JSX.EventHandler<HTMLDivElement, TouchEvent>
  onTouchMove?: JSX.EventHandler<HTMLDivElement, TouchEvent>
  onTouchEnd?: JSX.EventHandler<HTMLDivElement, TouchEvent>
  onTouchCancel?: JSX.EventHandler<HTMLDivElement, TouchEvent>
}

const VARIANT_CLASSES: Record<ModalOverlayVariant, string> = {
  default:
    'flex items-center justify-center overscroll-contain bg-black/50 p-4 backdrop-blur-[2px]',
  scrollable:
    'overflow-y-auto overscroll-contain bg-black/50 p-2 backdrop-blur-[2px] sm:p-6',
  lightbox:
    'flex items-center justify-center overscroll-contain bg-black/80 p-4 backdrop-blur-xs',
}

/**
 * モーダル・ダイアログ共通の背景オーバーレイラッパー。
 */
export function ModalOverlay(props: ModalOverlayProps) {
  let overlayEl: HTMLDivElement | undefined
  useBackdropScrollLock(() => overlayEl, { allowInnerScroll: true })

  const variant = () => props.variant ?? 'default'
  const zIndexClassName = () => props.zIndexClassName ?? 'z-50'

  return (
    <div
      ref={overlayEl}
      role={props.ariaLabel ? 'dialog' : undefined}
      aria-modal={props.ariaLabel ? true : undefined}
      aria-label={props.ariaLabel}
      style={props.style}
      onTouchStart={props.onTouchStart}
      onTouchMove={props.onTouchMove}
      onTouchEnd={props.onTouchEnd}
      onTouchCancel={props.onTouchCancel}
      class={`fixed inset-0 ${zIndexClassName()} ${VARIANT_CLASSES[variant()]} ${props.className ?? ''}`.trim()}
      onClick={(e) => {
        if (!props.onClose) return
        e.stopPropagation()
        props.onClose()
      }}
    >
      {props.children}
    </div>
  )
}
