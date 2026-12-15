import { createEffect, on, onCleanup, Show, type JSX } from 'solid-js'
import { AlertTriangle, X } from 'lucide-solid'
import { MAX_NOTE_CONTENT_LENGTH } from '../../types'
import { StatusBanner } from '../ui/StatusBanner'

interface CardBodyEditorProps {
  content: string
  charCount: number
  isOverLimit: boolean
  focusKey: string
  pasteTruncatedNotice: boolean
  onContentChange: (value: string) => void
  onContentPaste: JSX.EventHandler<HTMLTextAreaElement, ClipboardEvent>
  onDismissPasteNotice: () => void
}

/**
 * 付箋詳細モーダルの本文エディタ（文字数カウント・ペースト切り捨て通知付き）。
 */
export function CardBodyEditor(props: CardBodyEditorProps) {
  let textareaEl: HTMLTextAreaElement | undefined

  createEffect(
    on(
      () => props.focusKey,
      () => {
        const rafId = window.requestAnimationFrame(() => {
          textareaEl?.focus()
        })
        onCleanup(() => window.cancelAnimationFrame(rafId))
      },
    ),
  )

  return (
    <div>
      <div class="mb-1.5 flex items-center gap-2">
        <span class="text-xs font-medium text-th-text-muted">
          Body (Markdown)
        </span>
        <span
          class={`text-xs font-medium ${
            props.isOverLimit ? 'text-th-danger' : 'text-th-text-subtle'
          }`}
        >
          {props.charCount} / {MAX_NOTE_CONTENT_LENGTH}
        </span>
      </div>

      <textarea
        ref={textareaEl}
        value={props.content}
        onInput={(e) => props.onContentChange(e.currentTarget.value)}
        onPaste={(e) => props.onContentPaste?.(e)}
        rows={6}
        autofocus
        placeholder={`Enter body in Markdown (max ${MAX_NOTE_CONTENT_LENGTH} characters)...`}
        class="w-full resize-y rounded-xl border border-th-border bg-th-surface/90 p-3 text-base leading-relaxed text-th-text placeholder:text-th-text-subtle focus:border-th-accent focus:ring-2 focus:ring-th-accent/20 focus:outline-none md:text-sm"
      />
      <Show when={props.pasteTruncatedNotice}>
        <StatusBanner
          variant="warning"
          role="status"
          class="mt-2 flex items-start justify-between gap-2"
        >
          <div class="flex items-start gap-2">
            <AlertTriangle
              class="mt-0.5 h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>
              Truncated after exceeding the {MAX_NOTE_CONTENT_LENGTH}-character
              limit
            </span>
          </div>
          <button
            type="button"
            onClick={() => props.onDismissPasteNotice()}
            aria-label="Close notification"
            class="shrink-0 rounded p-0.5 hover:bg-th-hover-tint"
          >
            <X class="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </StatusBanner>
      </Show>
    </div>
  )
}
