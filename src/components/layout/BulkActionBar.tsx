import { useState } from 'react'
import {
  Palette,
  Pin,
  PinOff,
  Plus,
  Tag as TagIcon,
  Trash2,
  X,
} from 'lucide-react'
import type { NoteColor, Tag } from '../../types'
import { ConfirmDialog } from '../modal/ConfirmDialog'
import { NOTE_COLORS } from '../noteColors'

type ActivePopover = 'addTag' | 'removeTag' | 'color' | null

interface BulkActionBarProps {
  selectedCount: number
  allSelectedPinned: boolean
  allTags: Tag[]
  selectedNotesTags: Tag[]
  onAddTag: (tagName: string) => Promise<void>
  onRemoveTag: (tagName: string) => Promise<void>
  onUpdateColor: (color: NoteColor) => Promise<void>
  onUpdatePinned: (isPinned: boolean) => Promise<void>
  onDeleteSelected: () => Promise<void>
}

/**
 * 付箋複数選択時に画面下部に表示するフローティング一括操作バー。
 */
export function BulkActionBar({
  selectedCount,
  allSelectedPinned,
  allTags,
  selectedNotesTags,
  onAddTag,
  onRemoveTag,
  onUpdateColor,
  onUpdatePinned,
  onDeleteSelected,
}: BulkActionBarProps) {
  const [activePopover, setActivePopover] = useState<ActivePopover>(null)
  const [tagInput, setTagInput] = useState('')
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (selectedCount === 0) return null

  const normalizedQuery = tagInput.trim().toLowerCase()
  const tagSuggestions = normalizedQuery
    ? allTags
        .filter((t) => t.name.toLowerCase().includes(normalizedQuery))
        .slice(0, 8)
    : allTags.slice(0, 8)

  const togglePopover = (target: ActivePopover) => {
    setActivePopover((prev) => (prev === target ? null : target))
  }

  const handleAddTagSubmit = async (name: string) => {
    const trimmed = name.trim()
    if (!trimmed || isSubmitting) return
    setIsSubmitting(true)
    try {
      await onAddTag(trimmed)
      setTagInput('')
      setActivePopover(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRemoveTag = async (name: string) => {
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      await onRemoveTag(name)
      setActivePopover(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSelectColor = async (color: NoteColor) => {
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      await onUpdateColor(color)
      setActivePopover(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleTogglePinned = async () => {
    if (isSubmitting) return
    setActivePopover(null)
    setIsSubmitting(true)
    try {
      await onUpdatePinned(!allSelectedPinned)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      await onDeleteSelected()
      setIsConfirmingDelete(false)
      setActivePopover(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <div className="fixed bottom-4 left-1/2 z-40 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[var(--th-accent)]/70 bg-[var(--th-dock-bg)] px-3 py-2 text-xs text-[var(--th-dock-text)] shadow-2xl ring-1 ring-black/15 backdrop-blur-md sm:gap-2 sm:px-3.5 md:gap-2.5 md:px-4.5 md:py-2.5 md:text-sm dark:ring-white/10">
        {/* ポップオーバー */}
        {activePopover === 'addTag' && (
          <div className="absolute bottom-full left-1/2 mb-2 w-72 -translate-x-1/2 rounded-xl border border-[var(--th-border)] bg-[var(--th-surface)] p-3 shadow-2xl">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--th-text)]">
                タグを追加
              </span>
              <button
                type="button"
                onClick={() => setActivePopover(null)}
                title="閉じる"
                aria-label="閉じる"
                className="rounded p-0.5 text-[var(--th-text-muted)] hover:bg-black/6 hover:text-[var(--th-text)] dark:hover:bg-[var(--th-surface)]/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void handleAddTagSubmit(tagInput)
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                placeholder="タグ名を入力..."
                autoFocus
                disabled={isSubmitting}
                className="min-w-0 flex-1 rounded-lg border border-[var(--th-border)] bg-[var(--th-bg)] px-2.5 py-1 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
              />
              <button
                type="submit"
                disabled={!tagInput.trim() || isSubmitting}
                className="rounded-lg bg-[var(--th-accent)] px-2.5 py-1 text-xs font-semibold text-[var(--th-on-accent)] hover:bg-[var(--th-accent-hover)] disabled:opacity-45"
              >
                追加
              </button>
            </form>
            {tagSuggestions.length > 0 && (
              <div className="mt-2 flex max-h-32 flex-wrap gap-1 overflow-y-auto">
                {tagSuggestions.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleAddTagSubmit(t.name)}
                    className="rounded-full bg-black/6 px-2 py-0.5 text-[11px] font-medium text-[var(--th-text)] hover:bg-[var(--th-accent-soft)] hover:text-[var(--th-accent-text)] dark:bg-[var(--th-surface)]/8"
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {activePopover === 'removeTag' && (
          <div className="absolute bottom-full left-1/2 mb-2 w-72 -translate-x-1/2 rounded-xl border border-[var(--th-border)] bg-[var(--th-surface)] p-3 shadow-2xl">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--th-text)]">
                解除するタグを選択
              </span>
              <button
                type="button"
                onClick={() => setActivePopover(null)}
                title="閉じる"
                aria-label="閉じる"
                className="rounded p-0.5 text-[var(--th-text-muted)] hover:bg-black/6 hover:text-[var(--th-text)] dark:hover:bg-[var(--th-surface)]/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            {selectedNotesTags.length === 0 ? (
              <p className="text-xs text-[var(--th-text-muted)]">
                選択中の付箋に付与されているタグはありません。
              </p>
            ) : (
              <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                {selectedNotesTags.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleRemoveTag(t.name)}
                    className="inline-flex items-center gap-1 rounded-full bg-black/6 px-2.5 py-0.5 text-xs font-medium text-[var(--th-text)] hover:bg-[var(--th-danger-soft)] hover:text-[var(--th-danger-text)] dark:bg-[var(--th-surface)]/8"
                  >
                    <span>{t.name}</span>
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {activePopover === 'color' && (
          <div className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-xl border border-[var(--th-border)] bg-[var(--th-surface)] p-3 shadow-2xl">
            <div className="mb-2 flex items-center justify-between gap-4">
              <span className="text-xs font-semibold text-[var(--th-text)]">
                色を変更
              </span>
              <button
                type="button"
                onClick={() => setActivePopover(null)}
                title="閉じる"
                aria-label="閉じる"
                className="rounded p-0.5 text-[var(--th-text-muted)] hover:bg-black/6 hover:text-[var(--th-text)] dark:hover:bg-[var(--th-surface)]/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              {NOTE_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleSelectColor(c.id)}
                  title={c.label}
                  aria-label={c.label}
                  className={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${c.swatchClass}`}
                />
              ))}
            </div>
          </div>
        )}

        <span className="shrink-0 rounded-full bg-[var(--th-accent)] px-2.5 py-0.5 text-xs font-semibold text-[var(--th-on-accent)] md:px-3 md:py-1 md:text-[13px]">
          {selectedCount}件選択
        </span>

        <div className="hidden h-4 w-px bg-[var(--th-surface)]/15 sm:block md:h-5" />

        <div className="flex flex-wrap items-center justify-center gap-1 md:gap-1.5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => togglePopover('addTag')}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors sm:px-2.5 sm:py-1.5 md:gap-1.5 md:px-3 md:text-[13px] ${
              activePopover === 'addTag'
                ? 'bg-[var(--th-accent)] text-[var(--th-on-accent)]'
                : 'text-[var(--th-dock-text)] hover:bg-[var(--th-surface)]/10 hover:text-white'
            }`}
          >
            <Plus className="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
            <span>タグを追加</span>
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => togglePopover('removeTag')}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors sm:px-2.5 sm:py-1.5 md:gap-1.5 md:px-3 md:text-[13px] ${
              activePopover === 'removeTag'
                ? 'bg-[var(--th-accent)] text-[var(--th-on-accent)]'
                : 'text-[var(--th-dock-text)] hover:bg-[var(--th-surface)]/10 hover:text-white'
            }`}
          >
            <TagIcon
              className="h-3.5 w-3.5 md:h-4 md:w-4"
              aria-hidden="true"
            />
            <span>タグを解除</span>
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void handleTogglePinned()}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--th-warning)] transition-colors hover:bg-[var(--th-surface)]/10 sm:px-2.5 sm:py-1.5 md:gap-1.5 md:px-3 md:text-[13px]"
          >
            {allSelectedPinned ? (
              <>
                <PinOff
                  className="h-3.5 w-3.5 md:h-4 md:w-4"
                  aria-hidden="true"
                />
                <span>ピン解除</span>
              </>
            ) : (
              <>
                <Pin
                  className="h-3.5 w-3.5 md:h-4 md:w-4"
                  aria-hidden="true"
                />
                <span>ピン留め</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => togglePopover('color')}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors sm:px-2.5 sm:py-1.5 md:gap-1.5 md:px-3 md:text-[13px] ${
              activePopover === 'color'
                ? 'bg-[var(--th-accent)] text-[var(--th-on-accent)]'
                : 'text-[var(--th-dock-text)] hover:bg-[var(--th-surface)]/10 hover:text-white'
            }`}
          >
            <Palette
              className="h-3.5 w-3.5 md:h-4 md:w-4"
              aria-hidden="true"
            />
            <span>色を変更</span>
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              setActivePopover(null)
              setIsConfirmingDelete(true)
            }}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--th-danger)] transition-colors hover:bg-[var(--th-danger)]/20 sm:px-2.5 sm:py-1.5 md:gap-1.5 md:px-3 md:text-[13px]"
          >
            <Trash2 className="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
            <span>一括削除</span>
          </button>
        </div>
      </div>

      {/* 一括削除確認ダイアログ */}
      {isConfirmingDelete && (
        <ConfirmDialog
          title={`選択した ${selectedCount} 件の付箋を削除しますか？`}
          description="削除した付箋への連結リンクも残存付箋から自動的に解除されます。この操作は取り消せません。"
          isSubmitting={isSubmitting}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => setIsConfirmingDelete(false)}
        />
      )}
    </>
  )
}
