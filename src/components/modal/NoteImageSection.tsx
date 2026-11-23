import { useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'

interface NoteImageSectionProps {
  imageId: string | null
  previewUrl: string | null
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
        <span className="text-xs font-semibold text-[#696c77] dark:text-[#9da5b4]">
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
        <div className="mb-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs text-rose-700 dark:border-[#6e424a] dark:bg-[#3f292e] dark:text-[#e06c75]">
          {imageError}
        </div>
      )}

      {imageId ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <div className="relative h-36 w-full overflow-hidden rounded-xl border border-[#dbdbdc] bg-black/5 sm:w-56 dark:border-[#3e4451] dark:bg-black/20">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="添付画像プレビュー"
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-[#696c77] dark:text-[#7f848e]">
                読み込み中...
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={isProcessingImage || isSaving}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#dbdbdc] bg-white/80 px-2.5 py-1.5 text-xs font-medium text-[#383a42] hover:bg-black/5 disabled:opacity-50 dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>差し替え</span>
            </button>
            <button
              type="button"
              disabled={isProcessingImage || isSaving}
              onClick={onRemoveImage}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-[#6e424a] dark:bg-[#3f292e] dark:text-[#e06c75]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>画像を削除</span>
            </button>
          </div>
        </div>
      ) : (
        <div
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
          className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-4 text-center transition-colors ${
            isDraggingImage
              ? 'border-[#4078f2] bg-[#4078f2]/8 dark:border-[#61afef] dark:bg-[#61afef]/10'
              : 'border-[#c8c8cc] bg-white/50 dark:border-[#3e4451] dark:bg-[#21252b]/50'
          }`}
        >
          <button
            type="button"
            disabled={isProcessingImage || isSaving}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#dbdbdc] bg-white px-3 py-1.5 text-xs font-medium text-[#383a42] shadow-2xs hover:bg-black/5 disabled:opacity-50 dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
          >
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isProcessingImage ? '画像を最適化中...' : '画像を選択'}
            </span>
          </button>
          <p className="text-[11px] text-[#696c77] dark:text-[#7f848e]">
            ドラッグ＆ドロップ、またはペースト（JPEG / PNG / WebP / GIF）
          </p>
        </div>
      )}
    </div>
  )
}
