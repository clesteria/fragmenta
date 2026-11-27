import type { ClipboardEvent } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { MAX_NOTE_CONTENT_LENGTH } from '../../types'

interface NoteBodyEditorProps {
  content: string
  charCount: number
  isOverLimit: boolean
  isCreateMode: boolean
  pasteTruncatedNotice: boolean
  onContentChange: (value: string) => void
  onContentPaste: (e: ClipboardEvent<HTMLTextAreaElement>) => void
  onDismissPasteNotice: () => void
}

/**
 * 付箋詳細モーダルの本文エディタ（文字数カウント・ペースト切り捨て通知付き）。
 */
export function NoteBodyEditor({
  content,
  charCount,
  isOverLimit,
  isCreateMode,
  pasteTruncatedNotice,
  onContentChange,
  onContentPaste,
  onDismissPasteNotice,
}: NoteBodyEditorProps) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-2">
        <span className="text-xs font-medium text-[var(--th-text-muted)]">
          本文（Markdown）
        </span>
        <span
          className={`text-xs font-medium ${
            isOverLimit
              ? 'text-[var(--th-danger)]'
              : 'text-[var(--th-text-subtle)]'
          }`}
        >
          {charCount} / {MAX_NOTE_CONTENT_LENGTH}
        </span>
      </div>

      <textarea
        value={content}
        onChange={(e) => onContentChange(e.target.value)}
        onPaste={onContentPaste}
        rows={6}
        autoFocus={isCreateMode}
        placeholder="Markdown で本文を入力（200文字以内）..."
        className="w-full resize-y rounded-xl border border-[var(--th-border)] bg-[var(--th-surface)]/90 p-3 text-base leading-relaxed text-[var(--th-text)] placeholder:text-[var(--th-text-subtle)] focus:border-[var(--th-accent)] focus:ring-2 focus:ring-[var(--th-accent)]/20 focus:outline-none md:text-sm"
      />
      {pasteTruncatedNotice && (
        <div
          role="status"
          aria-live="polite"
          className="mt-2 flex items-start justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>
              200文字の上限を超えたため末尾が切り捨てられました（続きは次の付箋として連結作成できます）
            </span>
          </div>
          <button
            type="button"
            onClick={onDismissPasteNotice}
            aria-label="通知を閉じる"
            className="shrink-0 rounded p-0.5 hover:bg-amber-200/50 dark:hover:bg-[var(--th-surface)]/10"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
