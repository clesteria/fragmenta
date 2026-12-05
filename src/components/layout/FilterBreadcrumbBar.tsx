import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  Ban,
  BrushCleaning,
  FolderX,
  Image as ImageIcon,
  ImageOff,
  Layers,
} from 'lucide-react'
import type { MediaFilter } from '../../domain'
import { prefersReducedMotion } from '../../hooks'
import type { Deck, NoteColor, Tag } from '../../types'
import { NOTE_COLORS } from '../noteColors'
import { TagIcon } from '../ui/TagIcon'

interface FilterBreadcrumbBarProps {
  selectedDecks: Deck[]
  excludedDecks: Deck[]
  selectedTags: Tag[]
  excludedTags: Tag[]
  untaggedOnly: boolean
  excludeUntagged: boolean
  mediaFilter: MediaFilter | null
  excludedMediaFilter: MediaFilter | null
  selectedColors: NoteColor[]
  excludedColors: NoteColor[]
  onRemoveDeck: (deckId: string) => void
  onRemoveExcludedDeck: (deckId: string) => void
  onRemoveTag: (tagId: string) => void
  onRemoveExcludedTag: (tagId: string) => void
  onClearUntagged: () => void
  onClearExcludeUntagged: () => void
  onClearMediaFilter: () => void
  onClearExcludedMediaFilter: () => void
  onRemoveColorFilter: (color: NoteColor) => void
  onRemoveExcludedColorFilter: (color: NoteColor) => void
  onClearAll: () => void
}

const CHIP_BASE_CLASS =
  'inline-flex shrink-0 cursor-pointer items-center rounded-md border px-2 py-0.5 text-xs font-medium transition-[opacity,transform] duration-150 hover:line-through hover:opacity-80 active:scale-95 motion-reduce:transition-none'

const CHIP_SLIDE_TRANSITION =
  'transform 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease-out'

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
  excludeUntagged,
  mediaFilter,
  excludedMediaFilter,
  selectedColors,
  excludedColors,
  onRemoveDeck,
  onRemoveExcludedDeck,
  onRemoveTag,
  onRemoveExcludedTag,
  onClearUntagged,
  onClearExcludeUntagged,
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
    excludeUntagged ||
    mediaFilter !== null ||
    excludedMediaFilter !== null ||
    selectedColors.length > 0 ||
    excludedColors.length > 0 ||
    selectedTags.length > 0 ||
    excludedTags.length > 0

  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const chipRefs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const prevChipRectsRef = useRef<Map<string, DOMRect>>(new Map())
  const wasHasFiltersRef = useRef(false)
  const cleanupTimerRef = useRef<number | null>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const setChipRef = useCallback(
    (key: string) => (el: HTMLButtonElement | null) => {
      if (el) {
        chipRefs.current.set(key, el)
      } else {
        chipRefs.current.delete(key)
      }
    },
    [],
  )

  const updateScrollMasks = useCallback(() => {
    const el = scrollContainerRef.current
    if (!el) {
      setCanScrollLeft(false)
      setCanScrollRight(false)
      return
    }
    setCanScrollLeft(el.scrollLeft > 2)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2)
  }, [])

  // スクロール端のフェードマスク表示状態をリサイズや条件変更に追従させる
  useEffect(() => {
    if (!hasFilters) {
      setCanScrollLeft(false)
      setCanScrollRight(false)
      return
    }
    const el = scrollContainerRef.current
    if (!el) return

    updateScrollMasks()

    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      updateScrollMasks()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [
    hasFilters,
    updateScrollMasks,
    selectedDecks,
    excludedDecks,
    untaggedOnly,
    excludeUntagged,
    mediaFilter,
    excludedMediaFilter,
    selectedColors,
    excludedColors,
    selectedTags,
    excludedTags,
  ])

  // チップ増減時の横スライドアニメーション（0<->1件のバー出現・消滅時は行わない）
  useLayoutEffect(() => {
    if (!hasFilters) {
      prevChipRectsRef.current.clear()
      wasHasFiltersRef.current = false
      return
    }

    const nextRects = new Map<string, DOMRect>()
    for (const [key, el] of chipRefs.current.entries()) {
      nextRects.set(key, el.getBoundingClientRect())
    }

    if (wasHasFiltersRef.current && !prefersReducedMotion()) {
      const animatingElements: HTMLButtonElement[] = []

      for (const [key, el] of chipRefs.current.entries()) {
        const nextRect = nextRects.get(key)
        if (!nextRect) continue
        const prevRect = prevChipRectsRef.current.get(key)

        if (prevRect) {
          const dx = prevRect.left - nextRect.left
          if (Math.abs(dx) > 0.5) {
            el.style.transition = 'none'
            el.style.transform = `translateX(${dx}px)`
            animatingElements.push(el)
          }
        } else {
          // 新規追加チップは軽いフェード＋スライドイン
          el.style.transition = 'none'
          el.style.opacity = '0'
          el.style.transform = 'translateX(8px)'
          animatingElements.push(el)
        }
      }

      if (animatingElements.length > 0) {
        if (cleanupTimerRef.current !== null) {
          window.clearTimeout(cleanupTimerRef.current)
        }
        // レイアウトを確定させてから目標位置へ遷移させる
        void document.body.offsetHeight
        window.requestAnimationFrame(() => {
          for (const el of animatingElements) {
            el.style.transition = CHIP_SLIDE_TRANSITION
            el.style.transform = ''
            el.style.opacity = ''
          }
          cleanupTimerRef.current = window.setTimeout(() => {
            for (const el of animatingElements) {
              el.style.transition = ''
            }
            cleanupTimerRef.current = null
          }, 200)
        })
      }
    }

    prevChipRectsRef.current = nextRects
    wasHasFiltersRef.current = true
  }, [
    hasFilters,
    selectedDecks,
    excludedDecks,
    untaggedOnly,
    excludeUntagged,
    mediaFilter,
    excludedMediaFilter,
    selectedColors,
    excludedColors,
    selectedTags,
    excludedTags,
  ])

  if (!hasFilters) {
    return null
  }

  return (
    <nav
      aria-label="適用中の絞り込み条件"
      className="flex items-center gap-2 bg-[var(--th-header-bg)] px-3 py-1.5 md:px-6"
    >
      <button
        type="button"
        onClick={onClearAll}
        title="絞り込みをすべて解除"
        aria-label="絞り込みをすべて解除"
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--th-border)] bg-[var(--th-surface)] text-[var(--th-text-muted)] transition-[background-color,color,transform] duration-150 hover:bg-[var(--th-sidebar)] hover:text-[var(--th-text)] active:scale-95"
      >
        <BrushCleaning className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      <div className="relative min-w-0 flex-1 overflow-hidden">
        <div
          ref={scrollContainerRef}
          onScroll={updateScrollMasks}
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pr-2"
        >
          {selectedDecks.map((deck) => {
            const key = `deck-${deck.id}`
            return (
              <button
                key={key}
                ref={setChipRef(key)}
                type="button"
                onClick={() => onRemoveDeck(deck.id)}
                title={`クリックでデッキ「${deck.name}」を解除`}
                aria-label={`デッキ「${deck.name}」を解除`}
                className={`${CHIP_BASE_CLASS} gap-1 border-[var(--th-accent)]/25 bg-[var(--th-accent-soft)] text-[var(--th-accent-text)]`}
              >
                <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{deck.name}</span>
              </button>
            )
          })}

          {excludedDecks.map((deck) => {
            const key = `ex-deck-${deck.id}`
            return (
              <button
                key={key}
                ref={setChipRef(key)}
                type="button"
                onClick={() => onRemoveExcludedDeck(deck.id)}
                title={`クリックで除外デッキ「${deck.name}」を解除`}
                aria-label={`除外デッキ「${deck.name}」を解除`}
                className={`${CHIP_BASE_CLASS} gap-1 border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] text-[var(--th-danger-text)]`}
              >
                <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>除外: {deck.name}</span>
              </button>
            )
          })}

          {untaggedOnly && (
            <button
              key="untagged"
              ref={setChipRef('untagged')}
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

          {excludeUntagged && (
            <button
              key="ex-untagged"
              ref={setChipRef('ex-untagged')}
              type="button"
              onClick={onClearExcludeUntagged}
              title="クリックで未分類除外フィルタを解除"
              aria-label="未分類除外フィルタを解除"
              className={`${CHIP_BASE_CLASS} gap-1 border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] text-[var(--th-danger-text)]`}
            >
              <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>除外: 未分類</span>
            </button>
          )}

          {mediaFilter && (
            <button
              key="media"
              ref={setChipRef('media')}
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
              key="ex-media"
              ref={setChipRef('ex-media')}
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
            const key = `color-${colorId}`
            const colorOption =
              NOTE_COLORS.find((c) => c.id === colorId) ?? NOTE_COLORS[0]
            return (
              <button
                key={key}
                ref={setChipRef(key)}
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
            const key = `ex-color-${colorId}`
            const colorOption =
              NOTE_COLORS.find((c) => c.id === colorId) ?? NOTE_COLORS[0]
            return (
              <button
                key={key}
                ref={setChipRef(key)}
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

          {selectedTags.map((tag) => {
            const key = `tag-${tag.id}`
            return (
              <button
                key={key}
                ref={setChipRef(key)}
                type="button"
                onClick={() => onRemoveTag(tag.id)}
                title={`クリックで「${tag.name}」を解除`}
                aria-label={`${tag.name}を解除`}
                className={`${CHIP_BASE_CLASS} gap-1 border-[var(--th-accent)]/25 bg-[var(--th-accent-soft)] text-[var(--th-accent-text)]`}
              >
                <TagIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{tag.name}</span>
              </button>
            )
          })}

          {excludedTags.map((tag) => {
            const key = `ex-tag-${tag.id}`
            return (
              <button
                key={key}
                ref={setChipRef(key)}
                type="button"
                onClick={() => onRemoveExcludedTag(tag.id)}
                title={`クリックで除外: 「${tag.name}」を解除`}
                aria-label={`除外: ${tag.name}を解除`}
                className={`${CHIP_BASE_CLASS} gap-1 border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] text-[var(--th-danger-text)]`}
              >
                <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>除外: {tag.name}</span>
              </button>
            )
          })}
        </div>

        {/* 左端フェードマスク（左スクロール可能な場合のみ表示） */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 bottom-0 left-0 w-6 bg-gradient-to-r from-[var(--th-header-bg)] to-transparent transition-opacity duration-150 motion-reduce:transition-none ${
            canScrollLeft ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* 右端フェードマスク（右スクロール可能な場合のみ表示） */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 right-0 bottom-0 w-6 bg-gradient-to-l from-[var(--th-header-bg)] to-transparent transition-opacity duration-150 motion-reduce:transition-none ${
            canScrollRight ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>
    </nav>
  )
}
