import type { JSX } from '@solidjs/web'
import { createEffect, Show } from 'solid-js'
import { AlertTriangle, X } from '@lucide/solid'
import { MAX_NOTE_CONTENT_LENGTH, MAX_NOTE_RAW_LENGTH } from '../../types'
import { StatusBanner } from '../ui/StatusBanner'

interface CardBodyEditorProps {
  content: string
  charCount: number
  isOverLimit: boolean
  focusKey: string
  pasteTruncatedNotice: boolean
  onContentChange: (value: string, isComposing?: boolean) => string
  onContentPaste: JSX.EventHandler<HTMLTextAreaElement, ClipboardEvent>
  onDismissPasteNotice: () => void
}

/**
 * 付箋詳細モーダルの本文エディタ（文字数カウント・ペースト切り捨て通知付き）。
 */
export function CardBodyEditor(props: CardBodyEditorProps) {
  let textareaEl: HTMLTextAreaElement | undefined

  createEffect(
    () => props.focusKey,
    () => {
      const rafId = window.requestAnimationFrame(() => {
        textareaEl?.focus()
      })
      return () => window.cancelAnimationFrame(rafId)
    },
  )

  const progressPercent = () =>
    Math.min(
      100,
      Math.max(0, (props.charCount / MAX_NOTE_CONTENT_LENGTH) * 100),
    )

  const fillColorClass = () => {
    if (props.isOverLimit) return 'bg-th-danger/25'
    if (props.charCount >= MAX_NOTE_CONTENT_LENGTH * 0.8)
      return 'bg-th-warning/25'
    return 'bg-th-accent/25'
  }

  return (
    <div>
      <div class="mb-1.5 flex items-center justify-between gap-2">
        <span class="text-xs font-medium text-th-text-muted">
          Body (Markdown)
        </span>
        <Show when={props.isOverLimit}>
          <span class="text-xs font-medium text-th-danger-text">
            Exceeds {MAX_NOTE_CONTENT_LENGTH}-character visible limit
          </span>
        </Show>
      </div>

      {/* 可視文字数プログレスバーインジケータ + 本文入力欄（上下一体化） */}
      <div
        class={[
          'overflow-hidden rounded-xl border transition-colors focus-within:ring-2',
          props.isOverLimit
            ? 'border-th-danger-border focus-within:border-th-danger focus-within:ring-th-danger/20'
            : 'border-th-border focus-within:border-th-accent focus-within:ring-th-accent/20',
        ]}
      >
        <div
          role="progressbar"
          aria-label="Visible character count"
          aria-valuenow={props.charCount}
          aria-valuemin={0}
          aria-valuemax={MAX_NOTE_CONTENT_LENGTH}
          class={[
            'relative h-5 w-full border-b transition-colors',
            props.isOverLimit
              ? 'border-th-danger-border bg-th-danger-soft/60'
              : 'border-th-border bg-th-surface/70',
          ]}
        >
          <div
            class={[
              'absolute inset-y-0 left-0 transition-[width] duration-150 ease-out',
              fillColorClass(),
            ]}
            style={{ width: `${progressPercent()}%` }}
          />
          <span
            class={[
              'relative z-10 flex h-full w-full items-center justify-center text-2xs tabular-nums',
              props.isOverLimit
                ? 'font-semibold text-th-danger-text'
                : 'font-medium text-th-text',
            ]}
          >
            {props.charCount} / {MAX_NOTE_CONTENT_LENGTH}
          </span>
        </div>

        <textarea
          ref={textareaEl}
          value={props.content}
          onInput={(e) => {
            const applied = props.onContentChange(
              e.currentTarget.value,
              e.isComposing,
            )
            // IME 変換中は DOM の value を触らず、確定・通常入力で切り詰めが発生したときだけ同期する
            if (!e.isComposing && applied !== e.currentTarget.value) {
              e.currentTarget.value = applied
            }
          }}
          onCompositionEnd={(e) => {
            const applied = props.onContentChange(e.currentTarget.value, false)
            if (applied !== e.currentTarget.value) {
              e.currentTarget.value = applied
            }
          }}
          onPaste={(e) => props.onContentPaste?.(e)}
          rows={6}
          autofocus
          placeholder={`Enter body in Markdown (max ${MAX_NOTE_CONTENT_LENGTH} visible characters)...`}
          class="block w-full resize-y border-0 bg-th-surface/90 p-3 font-(family-name:--app-font-body) text-base leading-relaxed text-th-text placeholder:text-th-text-subtle focus:ring-0 focus:outline-none md:text-sm"
        />
      </div>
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
              Truncated after exceeding the {MAX_NOTE_RAW_LENGTH}-character raw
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
