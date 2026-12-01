import {
  useRef,
  type CSSProperties,
  type ReactNode,
  type TouchEventHandler,
} from 'react'
import { useBackdropScrollLock } from '../../hooks'

export type ModalOverlayVariant = 'default' | 'scrollable' | 'lightbox'

export interface ModalOverlayProps {
  children: ReactNode
  onClose?: () => void
  variant?: ModalOverlayVariant
  zIndexClassName?: string
  className?: string
  style?: CSSProperties
  ariaLabel?: string
  onTouchStart?: TouchEventHandler<HTMLDivElement>
  onTouchMove?: TouchEventHandler<HTMLDivElement>
  onTouchEnd?: TouchEventHandler<HTMLDivElement>
  onTouchCancel?: TouchEventHandler<HTMLDivElement>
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
export function ModalOverlay({
  children,
  onClose,
  variant = 'default',
  zIndexClassName = 'z-50',
  className = '',
  style,
  ariaLabel,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  onTouchCancel,
}: ModalOverlayProps) {
  const overlayRef = useRef<HTMLDivElement>(null)
  useBackdropScrollLock(overlayRef, { allowInnerScroll: true })

  return (
    <div
      ref={overlayRef}
      role={ariaLabel ? 'dialog' : undefined}
      aria-modal={ariaLabel ? true : undefined}
      aria-label={ariaLabel}
      style={style}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchCancel}
      className={`fixed inset-0 ${zIndexClassName} ${VARIANT_CLASSES[variant]} ${className}`.trim()}
      onClick={
        onClose
          ? (e) => {
              e.stopPropagation()
              onClose()
            }
          : undefined
      }
    >
      {children}
    </div>
  )
}
