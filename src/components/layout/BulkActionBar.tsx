import { useState } from 'react'
import { Palette, Plus, Tag as TagIcon, Trash2, X } from 'lucide-react'
import type { NoteColor, Tag } from '../../types'
import { NOTE_COLORS } from '../noteColors'

type ActivePopover = 'addTag' | 'removeTag' | 'color' | null

interface BulkActionBarProps {
  selectedCount: number
  allTags: Tag[]
  selectedNotesTags: Tag[]
  onAddTag: (tagName: string) => Promise<void>
  onRemoveTag: (tagName: string) => Promise<void>
  onUpdateColor: (color: NoteColor) => Promise<void>
  onDeleteSelected: () => Promise<void>
}

/**
 * 付箋複数選択時に画面下部に表示するフローティング一括操作バー。
 */
export function BulkActionBar({
  selectedCount,
  allTags,
  selectedNotesTags,
  onAddTag,
  onRemoveTag,
  onUpdateColor,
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
      <div className="fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-2xl border border-[#dbdbdc] bg-white/95 px-3.5 py-2 shadow-xl backdrop-blur-sm dark:border-[#3e4451] dark:bg-[#21252b]/95">
        {/* ポップオーバー */}
        {activePopover === 'addTag' && (
          <div className="absolute bottom-full left-1/2 mb-2 w-72 -translate-x-1/2 rounded-xl border border-[#dbdbdc] bg-white p-3 shadow-2xl dark:border-[#3e4451] dark:bg-[#21252b]">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#383a42] dark:text-[#d7dae0]">
                タグを追加
              </span>
              <button
                type="button"
                onClick={() => setActivePopover(null)}
                aria-label="閉じる"
                className="rounded p-0.5 text-[#696c77] hover:bg-black/5 dark:text-[#9da5b4]"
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
                className="min-w-0 flex-1 rounded-lg border border-[#dbdbdc] bg-[#fafafa] px-2.5 py-1 text-xs text-[#383a42] focus:border-[#4078f2] focus:outline-none dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#d7dae0] dark:focus:border-[#61afef]"
              />
              <button
                type="submit"
                disabled={!tagInput.trim() || isSubmitting}
                className="rounded-lg bg-[#4078f2] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#3265d6] disabled:opacity-45 dark:bg-[#61afef] dark:text-[#21252b]"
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
                    className="rounded-full bg-black/6 px-2 py-0.5 text-[11px] font-medium text-[#383a42] hover:bg-[#e2e8f8] hover:text-[#2850a7] dark:bg-white/8 dark:text-[#abb2bf] dark:hover:bg-[#3e4451] dark:hover:text-[#61afef]"
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {activePopover === 'removeTag' && (
          <div className="absolute bottom-full left-1/2 mb-2 w-72 -translate-x-1/2 rounded-xl border border-[#dbdbdc] bg-white p-3 shadow-2xl dark:border-[#3e4451] dark:bg-[#21252b]">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#383a42] dark:text-[#d7dae0]">
                解除するタグを選択
              </span>
              <button
                type="button"
                onClick={() => setActivePopover(null)}
                aria-label="閉じる"
                className="rounded p-0.5 text-[#696c77] hover:bg-black/5 dark:text-[#9da5b4]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            {selectedNotesTags.length === 0 ? (
              <p className="text-xs text-[#696c77] dark:text-[#7f848e]">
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
                    className="inline-flex items-center gap-1 rounded-full bg-black/6 px-2.5 py-0.5 text-xs font-medium text-[#383a42] hover:bg-rose-50 hover:text-rose-700 dark:bg-white/8 dark:text-[#abb2bf] dark:hover:bg-[#3f292e] dark:hover:text-[#e06c75]"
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
          <div className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-xl border border-[#dbdbdc] bg-white p-3 shadow-2xl dark:border-[#3e4451] dark:bg-[#21252b]">
            <div className="mb-2 flex items-center justify-between gap-4">
              <span className="text-xs font-semibold text-[#383a42] dark:text-[#d7dae0]">
                色を変更
              </span>
              <button
                type="button"
                onClick={() => setActivePopover(null)}
                aria-label="閉じる"
                className="rounded p-0.5 text-[#696c77] hover:bg-black/5 dark:text-[#9da5b4]"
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

        <span className="shrink-0 text-xs font-semibold text-[#383a42] dark:text-[#d7dae0]">
          {selectedCount}件選択
        </span>

        <div className="h-4 w-px bg-[#dbdbdc] dark:bg-[#3e4451]" />

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => togglePopover('addTag')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activePopover === 'addTag'
                ? 'bg-[#e2e8f8] text-[#2850a7] dark:bg-[#2c313c] dark:text-[#61afef]'
                : 'text-[#383a42] hover:bg-black/5 dark:text-[#abb2bf] dark:hover:bg-[#2c313c]'
            }`}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>タグを追加</span>
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => togglePopover('removeTag')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activePopover === 'removeTag'
                ? 'bg-[#e2e8f8] text-[#2850a7] dark:bg-[#2c313c] dark:text-[#61afef]'
                : 'text-[#383a42] hover:bg-black/5 dark:text-[#abb2bf] dark:hover:bg-[#2c313c]'
            }`}
          >
            <TagIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>タグを解除</span>
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => togglePopover('color')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activePopover === 'color'
                ? 'bg-[#e2e8f8] text-[#2850a7] dark:bg-[#2c313c] dark:text-[#61afef]'
                : 'text-[#383a42] hover:bg-black/5 dark:text-[#abb2bf] dark:hover:bg-[#2c313c]'
            }`}
          >
            <Palette className="h-3.5 w-3.5" aria-hidden="true" />
            <span>色を変更</span>
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              setActivePopover(null)
              setIsConfirmingDelete(true)
            }}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-[#e06c75] dark:hover:bg-[#3f292e]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>一括削除</span>
          </button>
        </div>
      </div>

      {/* 一括削除確認ダイアログ */}
      {isConfirmingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => !isSubmitting && setIsConfirmingDelete(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="一括削除の確認"
            className="w-full max-w-sm rounded-2xl border border-[#dbdbdc] bg-white p-5 shadow-2xl dark:border-[#3e4451] dark:bg-[#21252b]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-[#383a42] dark:text-[#d7dae0]">
              選択した {selectedCount} 件の付箋を削除しますか？
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#696c77] dark:text-[#9da5b4]">
              削除した付箋への連結リンクも残存付箋から自動的に解除されます。この操作は取り消せません。
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsConfirmingDelete(false)}
                className="rounded-lg border border-[#dbdbdc] px-3 py-1.5 text-xs font-medium text-[#383a42] hover:bg-black/5 disabled:opacity-50 dark:border-[#3e4451] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
              >
                キャンセル
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleConfirmDelete()}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                削除する
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
