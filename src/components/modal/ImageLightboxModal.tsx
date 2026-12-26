import { createSignal, onCleanup, Show } from 'solid-js'
import { ImageOff, RotateCcw, X } from '@lucide/solid'
import { prefersReducedMotion, useModalEscape, useNoteImage } from '../../hooks'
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

/**
 * 付箋の添付画像を拡大表示するライトボックスモーダル。
 */
export function ImageLightboxModal(props: ImageLightboxModalProps) {
  const { imageUrl, hasError, retry, onImageError } = useNoteImage(
    () => props.imageId,
    (id) => props.loadImageBlob(id),
  )

  const [offset, setOffset] = createSignal({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = createSignal(false)
  const [isFlinging, setIsFlinging] = createSignal(false)
  let touchStart: { x: number; y: number; time: number } | null = null
  let flingTimer: number | null = null

  useModalEscape({ onEscape: () => props.onClose() })

  onCleanup(() => {
    if (flingTimer !== null) {
      window.clearTimeout(flingTimer)
    }
  })

  const resetSwipe = () => {
    touchStart = null
    setIsDragging(false)
    setOffset({ x: 0, y: 0 })
  }

  const handleTouchStart = (e: TouchEvent) => {
    if (isFlinging()) return
    if (e.target instanceof Element && e.target.closest('button') !== null) {
      return
    }
    if (e.touches.length !== 1) {
      resetSwipe()
      return
    }
    const touch = e.touches[0]
    touchStart = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
    }
    setIsDragging(true)
  }

  const handleTouchMove = (e: TouchEvent) => {
    if (!touchStart || isFlinging()) return
    if (e.touches.length !== 1) {
      resetSwipe()
      return
    }
    const touch = e.touches[0]
    setOffset({
      x: touch.clientX - touchStart.x,
      y: touch.clientY - touchStart.y,
    })
  }

  const handleTouchEnd = () => {
    if (!touchStart || isFlinging()) return
    const start = touchStart
    touchStart = null
    setIsDragging(false)

    const currentOffset = offset()
    const elapsedMs = Date.now() - start.time
    if (
      !shouldDismissLightboxSwipe(currentOffset.x, currentOffset.y, elapsedMs)
    ) {
      setOffset({ x: 0, y: 0 })
      return
    }

    if (prefersReducedMotion()) {
      props.onClose()
      return
    }

    const flingTarget = computeSwipeFlingTarget(
      currentOffset.x,
      currentOffset.y,
      window.innerWidth,
      window.innerHeight,
    )
    setIsFlinging(true)
    setOffset(flingTarget)
    flingTimer = window.setTimeout(() => {
      flingTimer = null
      props.onClose()
    }, FLING_DURATION_MS)
  }

  const backdropOpacity = () =>
    isFlinging()
      ? 0
      : isDragging()
        ? computeSwipeBackdropOpacity(offset().x, offset().y)
        : LIGHTBOX_BASE_BACKDROP_OPACITY

  const contentTransition = () =>
    isDragging()
      ? 'none'
      : isFlinging()
        ? `transform ${FLING_DURATION_MS}ms ease-out, opacity ${FLING_DURATION_MS}ms ease-out`
        : 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)'

  return (
    <ModalOverlay
      variant="lightbox"
      onClose={() => props.onClose()}
      class="touch-none"
      style={{
        'background-color': `rgba(0, 0, 0, ${backdropOpacity()})`,
        transition: isDragging()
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
        onClick={() => props.onClose()}
        title="Close"
        aria-label="Close image lightbox"
        class="absolute top-4 right-4 z-10 rounded-full bg-black/50 p-2 text-th-dock-text transition-colors hover:bg-black/80"
      >
        <X class="h-5 w-5" aria-hidden="true" />
      </button>

      <div
        class="max-h-[90dvh] max-w-[92vw] will-change-transform"
        style={{
          transform: `translate3d(${offset().x}px, ${offset().y}px, 0)`,
          opacity: isFlinging() ? 0 : 1,
          transition: contentTransition(),
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <Show
          when={!hasError()}
          fallback={
            <div class="flex flex-col items-center gap-3 rounded-xl bg-th-dock-bg px-6 py-5 text-sm text-th-dock-text shadow-2xl">
              <ImageOff class="h-7 w-7 opacity-80" aria-hidden="true" />
              <span>Failed to load image</span>
              <button
                type="button"
                onClick={retry}
                class="inline-flex items-center gap-1.5 rounded-lg border border-th-dock-border bg-th-dock-hover px-3 py-1.5 text-xs font-medium text-th-dock-text transition-colors hover:border-th-dock-muted"
              >
                <RotateCcw class="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          }
        >
          <Show
            when={imageUrl()}
            fallback={
              <div class="rounded-xl bg-th-dock-bg px-6 py-4 text-sm text-th-dock-text">
                Loading image...
              </div>
            }
          >
            {(url) => (
              <img
                src={url()}
                alt="Expanded attachment"
                draggable="false"
                onError={onImageError}
                class="max-h-[90dvh] max-w-[92vw] rounded-xl object-contain shadow-2xl select-none"
              />
            )}
          </Show>
        </Show>
      </div>
    </ModalOverlay>
  )
}
