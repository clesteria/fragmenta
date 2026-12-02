import { useRef, useState } from 'react'
import { ImageOff, ImagePlus, RotateCcw, Trash2 } from 'lucide-react'

interface NoteImageSectionProps {
  imageId: string | null
  previewUrl: string | null
  previewError?: boolean
  onRetryPreview?: () => void
  onPreviewImageError?: () => void
  isProcessingImage: boolean
  isSaving: boolean
  imageError: string | null
  onAttachFile: (file: File) => Promise<void>
  onRemoveImage: () => void
}

/**
 * 付箋詳細・作成モーダル内の画像添付・プレビュー・差し替え・削除エリア。
 */
export function NoteImageSection({
  imageId,
  previewUrl,
  previewError = false,
  onRetryPreview,
  onPreviewImageError,
  isProcessingImage,
  isSaving,
  imageError,
  onAttachFile,
  onRemoveImage,
}: NoteImageSectionProps) {
  const [isDraggingImage, setIsDraggingImage] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-xs font-semibold text-[var(--th-text-muted)]">
          添付画像（1枚まで）
        </span>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) {
              void onAttachFile(file)
            }
            e.target.value = ''
          }}
        />
      </div>

      {imageError && (
        <div className="mb-2 rounded-lg border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-3 py-1.5 text-xs text-[var(--th-danger-text)]">
          {imageError}
        </div>
      )}

      {imageId ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <div className="relative h-36 w-full overflow-hidden rounded-xl border border-[var(--th-border)] bg-black/5 sm:w-56 dark:bg-black/20">
            {previewError ? (
              <div className="flex h-full flex-col items-center justify-center gap-1.5 px-3 text-center text-xs text-[var(--th-text-muted)]">
                <ImageOff className="h-5 w-5 opacity-70" aria-hidden="true" />
                <span>画像を読み込めません</span>
                {onRetryPreview && (
                  <button
                    type="button"
                    onClick={onRetryPreview}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--th-border)] bg-[var(--th-surface)] px-2 py-1 text-[11px] font-medium text-[var(--th-accent-text)] transition-colors hover:border-[var(--th-accent)]/50"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    再試行
                  </button>
                )}
              </div>
            ) : previewUrl ? (
              <img
                src={previewUrl}
                alt="添付画像プレビュー"
                onError={onPreviewImageError}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-[var(--th-text-muted)]">
                読み込み中...
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={isProcessingImage || isSaving}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)]/80 px-2.5 py-1.5 text-xs font-medium text-[var(--th-text)] hover:bg-black/5 disabled:opacity-50"
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>差し替え</span>
            </button>
            <button
              type="button"
              disabled={isProcessingImage || isSaving}
              onClick={onRemoveImage}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-2.5 py-1.5 text-xs font-medium text-[var(--th-danger-text)] hover:bg-rose-100 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>画像を削除</span>
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={isProcessingImage || isSaving}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setIsDraggingImage(true)
          }}
          onDragLeave={() => setIsDraggingImage(false)}
          onDrop={(e) => {
            e.preventDefault()
            setIsDraggingImage(false)
            const file = e.dataTransfer.files?.[0]
            if (file) {
              void onAttachFile(file)
            }
          }}
          className={`group flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-4 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--th-accent)] disabled:cursor-not-allowed disabled:opacity-50 ${
            isDraggingImage
              ? 'border-[var(--th-accent)] bg-[var(--th-accent)]/8'
              : 'border-[var(--th-border-strong)] bg-[var(--th-surface)]/50 hover:border-[var(--th-accent)]/60 hover:bg-[var(--th-surface)]/80'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-3 py-1.5 text-xs font-medium text-[var(--th-text)] shadow-2xs transition-colors group-hover:bg-black/5">
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isProcessingImage ? '画像を最適化中...' : '画像を選択'}
            </span>
          </span>
          <span className="block text-[11px] text-[var(--th-text-muted)]">
            ドラッグ＆ドロップ、またはペースト（JPEG / PNG / WebP / GIF）
          </span>
        </button>
      )}
    </div>
  )
}
