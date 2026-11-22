import { useEffect } from 'react'
import { X } from 'lucide-react'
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
  const imageUrl = useNoteImage(imageId, loadImageBlob)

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
        {imageUrl ? (
          <img
            src={imageUrl}
            alt="添付画像の拡大表示"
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
