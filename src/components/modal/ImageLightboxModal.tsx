import { useEffect, useRef, useState } from 'react'
import { ImageOff, RotateCcw, X } from 'lucide-react'
import { useModalEscape, useNoteImage } from '../../hooks'
import { ModalOverlay } from '../ui/ModalOverlay'
import {
  computeSwipeBackdropOpacity,
  computeSwipeFlingTarget,
  LIGHTBOX_BASE_BACKDROP_OPACITY,
  shouldDismissLightboxSwipe,
} from './lightboxSwipeUtils'

interface ImageLightboxModalProps {
  imageId: string
  loadImageBlob: (id: string) => Promise<Blob | null>
  onClose: () => void
}

const FLING_DURATION_MS = 180

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * 付箋の添付画像を拡大表示するライトボックスモーダル。
 * モバイルのタッチ入力時は全方向スワイプで指に追従し、閾値超過でそのまま送り出して閉じる。
 */
export function ImageLightboxModal({
  imageId,
  loadImageBlob,
  onClose,
}: ImageLightboxModalProps) {
  const { imageUrl, hasError, retry, onImageError } = useNoteImage(
    imageId,
    loadImageBlob,
  )

  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [isFlinging, setIsFlinging] = useState(false)
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(
    null,
  )
  const flingTimerRef = useRef<number | null>(null)

  useModalEscape({ onEscape: onClose })

  useEffect(() => {
    return () => {
      if (flingTimerRef.current !== null) {
        window.clearTimeout(flingTimerRef.current)
      }
    }
  }, [])

  const resetSwipe = () => {
    touchStartRef.current = null
    setIsDragging(false)
    setOffset({ x: 0, y: 0 })
  }

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isFlinging) return
    if (
      e.target instanceof Element &&
      e.target.closest('button') !== null
    ) {
      return
    }
    if (e.touches.length !== 1) {
      resetSwipe()
      return
    }
    const touch = e.touches[0]
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
    }
    setIsDragging(true)
  }

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current
    if (!start || isFlinging) return
    if (e.touches.length !== 1) {
      resetSwipe()
      return
    }
    const touch = e.touches[0]
    setOffset({
      x: touch.clientX - start.x,
      y: touch.clientY - start.y,
    })
  }

  const handleTouchEnd = () => {
    const start = touchStartRef.current
    if (!start || isFlinging) return
    touchStartRef.current = null
    setIsDragging(false)

    const elapsedMs = Date.now() - start.time
    if (!shouldDismissLightboxSwipe(offset.x, offset.y, elapsedMs)) {
      setOffset({ x: 0, y: 0 })
      return
    }

    if (prefersReducedMotion()) {
      onClose()
      return
    }

    const flingTarget = computeSwipeFlingTarget(
      offset.x,
      offset.y,
      window.innerWidth,
      window.innerHeight,
    )
    setIsFlinging(true)
    setOffset(flingTarget)
    flingTimerRef.current = window.setTimeout(() => {
      flingTimerRef.current = null
      onClose()
    }, FLING_DURATION_MS)
  }

  const backdropOpacity = isFlinging
    ? 0
    : isDragging
      ? computeSwipeBackdropOpacity(offset.x, offset.y)
      : LIGHTBOX_BASE_BACKDROP_OPACITY

  const contentTransition = isDragging
    ? 'none'
    : isFlinging
      ? `transform ${FLING_DURATION_MS}ms ease-out, opacity ${FLING_DURATION_MS}ms ease-out`
      : 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)'

  return (
    <ModalOverlay
      variant="lightbox"
      onClose={onClose}
      className="touch-none"
      style={{
        backgroundColor: `rgba(0, 0, 0, ${backdropOpacity})`,
        transition: isDragging
          ? 'none'
          : `background-color ${FLING_DURATION_MS}ms ease-out`,
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={resetSwipe}
    >
      <button
        type="button"
        onClick={onClose}
        title="閉じる"
        aria-label="拡大表示を閉じる"
        className="absolute top-4 right-4 z-10 rounded-full bg-black/50 p-2 text-white/90 transition-colors hover:bg-black/75 hover:text-white"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>

      <div
        className="max-h-[90dvh] max-w-[92vw] will-change-transform"
        style={{
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
          opacity: isFlinging ? 0 : 1,
          transition: contentTransition,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {hasError ? (
          <div className="flex flex-col items-center gap-3 rounded-xl bg-[#21252b] px-6 py-5 text-sm text-[#abb2bf] shadow-2xl">
            <ImageOff className="h-7 w-7 opacity-80" aria-hidden="true" />
            <span>画像を読み込めませんでした</span>
            <button
              type="button"
              onClick={retry}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              再試行
            </button>
          </div>
        ) : imageUrl ? (
          <img
            src={imageUrl}
            alt="添付画像の拡大表示"
            draggable={false}
            onError={onImageError}
            className="max-h-[90dvh] max-w-[92vw] rounded-xl object-contain shadow-2xl select-none"
          />
        ) : (
          <div className="rounded-xl bg-[#21252b] px-6 py-4 text-sm text-[#abb2bf]">
            画像を読み込み中...
          </div>
        )}
      </div>
    </ModalOverlay>
  )
}
