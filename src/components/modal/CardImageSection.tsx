import { createSignal, Show } from 'solid-js'
import { ImageOff, ImagePlus, RotateCcw, Trash2 } from '@lucide/solid'
import { StatusBanner } from '../ui/StatusBanner'

interface CardImageSectionProps {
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
export function CardImageSection(props: CardImageSectionProps) {
  const [isDraggingImage, setIsDraggingImage] = createSignal(false)
  let fileInputEl: HTMLInputElement | undefined

  return (
    <div>
      <div class="mb-1.5 flex items-center justify-between">
        <span class="text-xs font-semibold text-th-text-muted">
          Attachment (up to 1)
        </span>
        <input
          ref={fileInputEl}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          class="hidden"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0]
            if (file) {
              void props.onAttachFile(file)
            }
            e.currentTarget.value = ''
          }}
        />
      </div>

      <Show when={props.imageError}>
        {(err) => (
          <StatusBanner variant="danger" role="alert" class="mb-2 py-1.5">
            {err()}
          </StatusBanner>
        )}
      </Show>

      <Show
        when={props.imageId}
        fallback={
          <button
            type="button"
            disabled={props.isProcessingImage || props.isSaving}
            onClick={() => fileInputEl?.click()}
            onDragOver={(e) => {
              e.preventDefault()
              setIsDraggingImage(true)
            }}
            onDragLeave={() => setIsDraggingImage(false)}
            onDrop={(e) => {
              e.preventDefault()
              setIsDraggingImage(false)
              const file = e.dataTransfer?.files?.[0]
              if (file) {
                void props.onAttachFile(file)
              }
            }}
            class={[
              'group flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-4 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-th-accent disabled:cursor-not-allowed disabled:opacity-50',
              isDraggingImage()
                ? 'border-th-accent bg-th-accent/8'
                : 'border-th-border-strong bg-th-surface/50 hover:border-th-accent/60 hover:bg-th-surface/80',
            ]}
          >
            <span class="inline-flex items-center gap-1.5 rounded-lg border border-th-border bg-th-surface px-3 py-1.5 text-xs font-medium text-th-text shadow-2xs transition-colors group-hover:bg-th-surface-hover">
              <ImagePlus class="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {props.isProcessingImage
                  ? 'Optimizing image...'
                  : 'Select image'}
              </span>
            </span>
            <span class="block text-2xs text-th-text-muted">
              Drag and drop or paste (JPEG / PNG / WebP / GIF)
            </span>
          </button>
        }
      >
        <div class="flex flex-col gap-2 sm:flex-row sm:items-start">
          <div class="relative h-36 w-full overflow-hidden rounded-xl border border-th-border bg-th-subbar sm:w-56">
            <Show
              when={!props.previewError}
              fallback={
                <div class="flex h-full flex-col items-center justify-center gap-1.5 px-3 text-center text-xs text-th-text-muted">
                  <ImageOff class="h-5 w-5 opacity-70" aria-hidden="true" />
                  <span>Failed to load image</span>
                  <Show when={props.onRetryPreview}>
                    <button
                      type="button"
                      onClick={() => props.onRetryPreview?.()}
                      class="inline-flex items-center gap-1 rounded-md border border-th-border bg-th-surface px-2 py-1 text-2xs font-medium text-th-accent-text transition-colors hover:border-th-accent/50"
                    >
                      <RotateCcw class="h-3 w-3" aria-hidden="true" />
                      Retry
                    </button>
                  </Show>
                </div>
              }
            >
              <Show
                when={props.previewUrl}
                fallback={
                  <div class="flex h-full items-center justify-center text-xs text-th-text-muted">
                    Loading...
                  </div>
                }
              >
                {(url) => (
                  <img
                    src={url()}
                    alt="Attachment preview"
                    onError={() => props.onPreviewImageError?.()}
                    class="h-full w-full object-contain"
                  />
                )}
              </Show>
            </Show>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={props.isProcessingImage || props.isSaving}
              onClick={() => fileInputEl?.click()}
              class="inline-flex items-center gap-1 rounded-lg border border-th-border bg-th-surface/80 px-2.5 py-1.5 text-xs font-medium text-th-text hover:bg-th-surface-hover disabled:opacity-50"
            >
              <ImagePlus class="h-3.5 w-3.5" aria-hidden="true" />
              <span>Replace</span>
            </button>
            <button
              type="button"
              disabled={props.isProcessingImage || props.isSaving}
              onClick={() => props.onRemoveImage()}
              class="inline-flex items-center gap-1 rounded-lg border border-th-danger-border bg-th-danger-soft px-2.5 py-1.5 text-xs font-medium text-th-danger-text hover:opacity-85 disabled:opacity-50"
            >
              <Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
              <span>Remove image</span>
            </button>
          </div>
        </div>
      </Show>
    </div>
  )
}
