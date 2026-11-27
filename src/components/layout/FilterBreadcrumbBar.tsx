import {
  Ban,
  FolderX,
  Image as ImageIcon,
  ImageOff,
  Layers,
  RotateCcw,
  Tag as TagIcon,
  X,
} from 'lucide-react'
import type { MediaFilter } from '../../domain'
import type { Deck, NoteColor, Tag } from '../../types'
import { NOTE_COLORS } from '../noteColors'

interface FilterBreadcrumbBarProps {
  selectedDecks: Deck[]
  excludedDecks: Deck[]
  selectedTags: Tag[]
  excludedTags: Tag[]
  untaggedOnly: boolean
  mediaFilter: MediaFilter | null
  excludedMediaFilter: MediaFilter | null
  selectedColors: NoteColor[]
  excludedColors: NoteColor[]
  onRemoveDeck: (deckId: string) => void
  onRemoveExcludedDeck: (deckId: string) => void
  onRemoveTag: (tagId: string) => void
  onRemoveExcludedTag: (tagId: string) => void
  onClearUntagged: () => void
  onClearMediaFilter: () => void
  onClearExcludedMediaFilter: () => void
  onRemoveColorFilter: (color: NoteColor) => void
  onRemoveExcludedColorFilter: (color: NoteColor) => void
  onClearAll: () => void
}

/**
 * 適用中の絞り込み条件（含む・除外の双方）を横スクロール可能な荷札／ピル型チップ列で表示するバー。
 * 絞り込み条件が存在しない場合は非表示になる。
 */
export function FilterBreadcrumbBar({
  selectedDecks,
  excludedDecks,
  selectedTags,
  excludedTags,
  untaggedOnly,
  mediaFilter,
  excludedMediaFilter,
  selectedColors,
  excludedColors,
  onRemoveDeck,
  onRemoveExcludedDeck,
  onRemoveTag,
  onRemoveExcludedTag,
  onClearUntagged,
  onClearMediaFilter,
  onClearExcludedMediaFilter,
  onRemoveColorFilter,
  onRemoveExcludedColorFilter,
  onClearAll,
}: FilterBreadcrumbBarProps) {
  const hasFilters =
    selectedDecks.length > 0 ||
    excludedDecks.length > 0 ||
    untaggedOnly ||
    mediaFilter !== null ||
    excludedMediaFilter !== null ||
    selectedColors.length > 0 ||
    excludedColors.length > 0 ||
    selectedTags.length > 0 ||
    excludedTags.length > 0

  if (!hasFilters) {
    return null
  }

  return (
    <nav
      aria-label="適用中の絞り込み条件"
      className="flex items-center gap-2 border-b border-[var(--th-border)] bg-[var(--th-subbar)] px-3 py-1.5 md:px-6"
    >
      <button
        type="button"
        onClick={onClearAll}
        title="絞り込みをすべて解除"
        aria-label="絞り込みをすべて解除"
        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--th-border)] bg-[var(--th-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--th-text-muted)] transition-colors hover:bg-[var(--th-sidebar)] hover:text-[var(--th-text)]"
      >
        <RotateCcw className="h-3 w-3" aria-hidden="true" />
        <span>解除</span>
      </button>

      <div className="relative min-w-0 flex-1 overflow-hidden">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pr-6">
          {selectedDecks.map((deck) => (
            <span
              key={`deck-${deck.id}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--th-accent)]/25 bg-[var(--th-accent-soft)] px-2 py-0.5 text-xs font-medium text-[var(--th-accent-text)]"
            >
              <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{deck.name}</span>
              <button
                type="button"
                onClick={() => onRemoveDeck(deck.id)}
                aria-label={`デッキ「${deck.name}」を解除`}
                className="ml-0.5 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-[var(--th-surface)]/10"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}

          {excludedDecks.map((deck) => (
            <span
              key={`ex-deck-${deck.id}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-2 py-0.5 text-xs font-medium text-[var(--th-danger-text)]"
            >
              <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>除外: {deck.name}</span>
              <button
                type="button"
                onClick={() => onRemoveExcludedDeck(deck.id)}
                aria-label={`除外デッキ「${deck.name}」を解除`}
                className="ml-0.5 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-[var(--th-surface)]/10"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}

          {untaggedOnly && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--th-warning-border)] bg-[var(--th-warning-soft)] px-2 py-0.5 text-xs font-medium text-[var(--th-warning-text)]">
              <FolderX className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>未分類</span>
              <button
                type="button"
                onClick={onClearUntagged}
                aria-label="未分類フィルタを解除"
                className="ml-0.5 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-[var(--th-surface)]/10"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          )}

          {mediaFilter && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--th-accent)]/25 bg-[var(--th-accent-soft)] px-2 py-0.5 text-xs font-medium text-[var(--th-accent-text)]">
              {mediaFilter === 'with_image' ? (
                <>
                  <ImageIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>画像あり</span>
                </>
              ) : (
                <>
                  <ImageOff className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>画像なし</span>
                </>
              )}
              <button
                type="button"
                onClick={onClearMediaFilter}
                aria-label="画像フィルタを解除"
                className="ml-0.5 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-[var(--th-surface)]/10"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          )}

          {excludedMediaFilter && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-2 py-0.5 text-xs font-medium text-[var(--th-danger-text)]">
              <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                除外:{' '}
                {excludedMediaFilter === 'with_image' ? '画像あり' : '画像なし'}
              </span>
              <button
                type="button"
                onClick={onClearExcludedMediaFilter}
                aria-label="除外画像フィルタを解除"
                className="ml-0.5 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-[var(--th-surface)]/10"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          )}

          {selectedColors.map((colorId) => {
            const colorOption =
              NOTE_COLORS.find((c) => c.id === colorId) ?? NOTE_COLORS[0]
            return (
              <span
                key={`color-${colorId}`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--th-border)] bg-[var(--th-surface)] px-2 py-0.5 text-xs font-medium text-[var(--th-text)]"
              >
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full border ${colorOption.swatchClass}`}
                />
                <span>{colorOption.label}</span>
                <button
                  type="button"
                  onClick={() => onRemoveColorFilter(colorId)}
                  aria-label={`${colorOption.label}フィルタを解除`}
                  className="ml-0.5 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-[var(--th-surface)]/10"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            )
          })}

          {excludedColors.map((colorId) => {
            const colorOption =
              NOTE_COLORS.find((c) => c.id === colorId) ?? NOTE_COLORS[0]
            return (
              <span
                key={`ex-color-${colorId}`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-2 py-0.5 text-xs font-medium text-[var(--th-danger-text)]"
              >
                <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full border ${colorOption.swatchClass}`}
                />
                <span>除外: {colorOption.label}</span>
                <button
                  type="button"
                  onClick={() => onRemoveExcludedColorFilter(colorId)}
                  aria-label={`除外: ${colorOption.label}フィルタを解除`}
                  className="ml-0.5 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-[var(--th-surface)]/10"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            )
          })}

          {selectedTags.map((tag) => (
            <span
              key={tag.id}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--th-accent)]/25 bg-[var(--th-accent-soft)] px-2 py-0.5 text-xs font-medium text-[var(--th-accent-text)]"
            >
              <TagIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{tag.name}</span>
              <button
                type="button"
                onClick={() => onRemoveTag(tag.id)}
                aria-label={`${tag.name}を解除`}
                className="ml-0.5 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-[var(--th-surface)]/10"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}

          {excludedTags.map((tag) => (
            <span
              key={`ex-${tag.id}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-2 py-0.5 text-xs font-medium text-[var(--th-danger-text)]"
            >
              <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>除外: {tag.name}</span>
              <button
                type="button"
                onClick={() => onRemoveExcludedTag(tag.id)}
                aria-label={`除外: ${tag.name}を解除`}
                className="ml-0.5 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-[var(--th-surface)]/10"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>

        {/* 右端フェードマスク */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 bottom-0 w-6 bg-gradient-to-l from-[var(--th-subbar)] to-transparent"
        />
      </div>
    </nav>
  )
}
