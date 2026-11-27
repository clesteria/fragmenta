import { useEffect } from 'react'
import { ImageOff, RotateCcw, X } from 'lucide-react'
import { useNoteImage } from '../../hooks'

interface ImageLightboxModalProps {
  imageId: string
  loadImageBlob: (id: string) => Promise<Blob | null>
  onClose: () => void
}

/**
 * 付箋の添付画像を拡大表示するライトボックスモーダル。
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

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="拡大表示を閉じる"
        className="absolute top-4 right-4 rounded-full bg-black/50 p-2 text-white/90 transition-colors hover:bg-black/75 hover:text-white"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>

      <div
        className="max-h-[90dvh] max-w-[92vw]"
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
            onError={onImageError}
            className="max-h-[90dvh] max-w-[92vw] rounded-xl object-contain shadow-2xl"
          />
        ) : (
          <div className="rounded-xl bg-[#21252b] px-6 py-4 text-sm text-[#abb2bf]">
            画像を読み込み中...
          </div>
        )}
      </div>
    </div>
  )
}
