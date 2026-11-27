import { Check, Pin, RefreshCw, Trash2, X } from 'lucide-react'
import type { NoteColor } from '../../types'
import { NOTE_COLORS } from '../noteColors'

interface NoteDetailHeaderProps {
  isCreateMode: boolean
  isPinned: boolean
  color: NoteColor
  isSaving: boolean
  canSubmit: boolean
  onTogglePin: () => void
  onColorChange: (color: NoteColor) => void
  onDelete: () => void
  onSubmit: () => void
  onClose: () => void
}

/**
 * 付箋詳細モーダルの上部ヘッダー（ピン留め・背景色・削除/保存/閉じる操作）。
 */
export function NoteDetailHeader({
  isCreateMode,
  isPinned,
  color,
  isSaving,
  canSubmit,
  onTogglePin,
  onColorChange,
  onDelete,
  onSubmit,
  onClose,
}: NoteDetailHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 px-4 py-3 sm:px-5 dark:border-white/10">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onTogglePin}
          title={isPinned ? 'ピン留め解除' : 'ピン留め'}
          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
            isPinned
              ? 'bg-[var(--th-warning-soft)] text-[var(--th-warning-text)]'
              : 'text-[var(--th-text-muted)] hover:bg-black/6 dark:hover:bg-[var(--th-surface)]/10'
          }`}
        >
          <Pin
            className={`h-3.5 w-3.5 ${
              isPinned ? 'fill-[var(--th-warning)]' : ''
            }`}
            aria-hidden="true"
          />
          <span>{isPinned ? 'ピン留め中' : 'ピン留め'}</span>
        </button>

        {/* 背景色パレット */}
        <div className="ml-1 flex items-center gap-1.5 sm:ml-2">
          {NOTE_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onColorChange(c.id)}
              title={c.label}
              className={`h-5 w-5 rounded-full border transition-transform ${c.swatchClass} ${
                color === c.id ? 'scale-110 ring-2 ring-[var(--th-accent)]' : ''
              }`}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {isSaving && (
          <span className="inline-flex items-center gap-1 text-xs text-[var(--th-text-muted)]">
            <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
            同期中...
          </span>
        )}
        {!isCreateMode && (
          <button
            type="button"
            disabled={isSaving}
            onClick={onDelete}
            title="付箋を削除"
            aria-label="付箋を削除"
            className="rounded-lg p-1.5 text-[var(--th-text-muted)] transition-colors hover:bg-[var(--th-danger-soft)] hover:text-[var(--th-danger)] disabled:opacity-45"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          disabled={!canSubmit}
          onClick={onSubmit}
          title={isCreateMode ? '付箋を作成' : '変更を保存'}
          aria-label={isCreateMode ? '付箋を作成' : '変更を保存'}
          className={`rounded-lg p-1.5 transition-colors ${
            canSubmit
              ? 'bg-[var(--th-accent)] text-[var(--th-on-accent)] shadow-xs hover:bg-[var(--th-accent-hover)]'
              : 'cursor-not-allowed bg-black/6 text-[var(--th-text-subtle)] dark:bg-white/6'
          }`}
        >
          <Check className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          disabled={isSaving}
          onClick={onClose}
          title="破棄して閉じる"
          aria-label="閉じる"
          className="rounded-lg p-1.5 text-[var(--th-text-muted)] transition-colors hover:bg-black/8 hover:text-[var(--th-text)] disabled:opacity-45 dark:hover:bg-[var(--th-surface)]/10"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
