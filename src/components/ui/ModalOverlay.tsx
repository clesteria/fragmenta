import type { JSX } from '@solidjs/web'
import { useBackdropScrollLock } from '../../hooks'

export type ModalOverlayVariant = 'default' | 'scrollable' | 'lightbox'

export interface ModalOverlayProps {
  children: JSX.Element
  onClose?: () => void
  variant?: ModalOverlayVariant
  zIndexClassName?: string
  class?: string
  style?: JSX.CSSProperties
  ariaLabel?: string
  onTouchStart?: JSX.EventHandler<HTMLDivElement, TouchEvent>
  onTouchMove?: JSX.EventHandler<HTMLDivElement, TouchEvent>
  onTouchEnd?: JSX.EventHandler<HTMLDivElement, TouchEvent>
  onTouchCancel?: JSX.EventHandler<HTMLDivElement, TouchEvent>
}

const VARIANT_CLASSES: Record<ModalOverlayVariant, string> = {
  default:
    'flex items-center justify-center overscroll-contain bg-black/50 p-4 backdrop-blur-[1px]',
  scrollable:
    'overflow-y-auto overscroll-contain bg-black/50 p-2 backdrop-blur-[1px] sm:p-6',
  lightbox:
    'flex items-center justify-center overscroll-contain bg-black/80 p-4 backdrop-blur-xs',
}

/**
 * モーダル・ダイアログ共通の背景オーバーレイラッパー。
 */
export function ModalOverlay(props: ModalOverlayProps) {
  let overlayEl: HTMLDivElement | undefined
  let pointerDownReachedOverlay = false
  useBackdropScrollLock(() => overlayEl, { allowInnerScroll: true })

  const variant = () => props.variant ?? 'default'
  const zIndexClassName = () => props.zIndexClassName ?? 'z-50'

  return (
    <div
      ref={overlayEl}
      role={props.ariaLabel ? 'dialog' : undefined}
      aria-modal={props.ariaLabel ? 'true' : undefined}
      aria-label={props.ariaLabel}
      style={props.style}
      onTouchStart={(e) => props.onTouchStart?.(e)}
      onTouchMove={(e) => props.onTouchMove?.(e)}
      onTouchEnd={(e) => props.onTouchEnd?.(e)}
      onTouchCancel={(e) => props.onTouchCancel?.(e)}
      class={`fixed inset-0 ${zIndexClassName()} ${VARIANT_CLASSES[variant()]} ${props.class ?? ''}`.trim()}
      onPointerDown={(e) => {
        pointerDownReachedOverlay = e.button === 0
      }}
      onPointerCancel={() => {
        pointerDownReachedOverlay = false
      }}
      onClick={(e) => {
        if (!props.onClose) return
        e.stopPropagation()
        if (!pointerDownReachedOverlay) return
        pointerDownReachedOverlay = false
        props.onClose()
      }}
    >
      {props.children}
    </div>
  )
}
