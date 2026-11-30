import {
  Ban,
  FolderX,
  Image as ImageIcon,
  ImageOff,
  Layers,
  RotateCcw,
  Tag as TagIcon,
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

const CHIP_BASE_CLASS =
  'inline-flex shrink-0 cursor-pointer items-center rounded-md border px-2 py-0.5 text-xs font-medium transition-colors hover:line-through hover:opacity-80'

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
            <button
              key={`deck-${deck.id}`}
              type="button"
              onClick={() => onRemoveDeck(deck.id)}
              title={`クリックでデッキ「${deck.name}」を解除`}
              aria-label={`デッキ「${deck.name}」を解除`}
              className={`${CHIP_BASE_CLASS} gap-1 border-[var(--th-accent)]/25 bg-[var(--th-accent-soft)] text-[var(--th-accent-text)]`}
            >
              <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{deck.name}</span>
            </button>
          ))}

          {excludedDecks.map((deck) => (
            <button
              key={`ex-deck-${deck.id}`}
              type="button"
              onClick={() => onRemoveExcludedDeck(deck.id)}
              title={`クリックで除外デッキ「${deck.name}」を解除`}
              aria-label={`除外デッキ「${deck.name}」を解除`}
              className={`${CHIP_BASE_CLASS} gap-1 border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] text-[var(--th-danger-text)]`}
            >
              <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>除外: {deck.name}</span>
            </button>
          ))}

          {untaggedOnly && (
            <button
              type="button"
              onClick={onClearUntagged}
              title="クリックで未分類フィルタを解除"
              aria-label="未分類フィルタを解除"
              className={`${CHIP_BASE_CLASS} gap-1 border-[var(--th-warning-border)] bg-[var(--th-warning-soft)] text-[var(--th-warning-text)]`}
            >
              <FolderX className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>未分類</span>
            </button>
          )}

          {mediaFilter && (
            <button
              type="button"
              onClick={onClearMediaFilter}
              title="クリックで画像フィルタを解除"
              aria-label="画像フィルタを解除"
              className={`${CHIP_BASE_CLASS} gap-1 border-[var(--th-accent)]/25 bg-[var(--th-accent-soft)] text-[var(--th-accent-text)]`}
            >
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
            </button>
          )}

          {excludedMediaFilter && (
            <button
              type="button"
              onClick={onClearExcludedMediaFilter}
              title="クリックで除外画像フィルタを解除"
              aria-label="除外画像フィルタを解除"
              className={`${CHIP_BASE_CLASS} gap-1 border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] text-[var(--th-danger-text)]`}
            >
              <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                除外:{' '}
                {excludedMediaFilter === 'with_image' ? '画像あり' : '画像なし'}
              </span>
            </button>
          )}

          {selectedColors.map((colorId) => {
            const colorOption =
              NOTE_COLORS.find((c) => c.id === colorId) ?? NOTE_COLORS[0]
            return (
              <button
                key={`color-${colorId}`}
                type="button"
                onClick={() => onRemoveColorFilter(colorId)}
                title={`クリックで${colorOption.label}フィルタを解除`}
                aria-label={`${colorOption.label}フィルタを解除`}
                className={`${CHIP_BASE_CLASS} gap-1.5 border-[var(--th-border)] bg-[var(--th-surface)] text-[var(--th-text)]`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full border ${colorOption.swatchClass}`}
                />
                <span>{colorOption.label}</span>
              </button>
            )
          })}

          {excludedColors.map((colorId) => {
            const colorOption =
              NOTE_COLORS.find((c) => c.id === colorId) ?? NOTE_COLORS[0]
            return (
              <button
                key={`ex-color-${colorId}`}
                type="button"
                onClick={() => onRemoveExcludedColorFilter(colorId)}
                title={`クリックで除外: ${colorOption.label}フィルタを解除`}
                aria-label={`除外: ${colorOption.label}フィルタを解除`}
                className={`${CHIP_BASE_CLASS} gap-1.5 border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] text-[var(--th-danger-text)]`}
              >
                <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full border ${colorOption.swatchClass}`}
                />
                <span>除外: {colorOption.label}</span>
              </button>
            )
          })}

          {selectedTags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              onClick={() => onRemoveTag(tag.id)}
              title={`クリックで「${tag.name}」を解除`}
              aria-label={`${tag.name}を解除`}
              className={`${CHIP_BASE_CLASS} gap-1 border-[var(--th-accent)]/25 bg-[var(--th-accent-soft)] text-[var(--th-accent-text)]`}
            >
              <TagIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{tag.name}</span>
            </button>
          ))}

          {excludedTags.map((tag) => (
            <button
              key={`ex-${tag.id}`}
              type="button"
              onClick={() => onRemoveExcludedTag(tag.id)}
              title={`クリックで除外: 「${tag.name}」を解除`}
              aria-label={`除外: ${tag.name}を解除`}
              className={`${CHIP_BASE_CLASS} gap-1 border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] text-[var(--th-danger-text)]`}
            >
              <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>除外: {tag.name}</span>
            </button>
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
