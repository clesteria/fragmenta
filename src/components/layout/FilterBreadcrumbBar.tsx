import { createEffect, createSignal, For, onCleanup, Show } from 'solid-js'
import {
  Ban,
  BrushCleaning,
  FolderX,
  Image as ImageIcon,
  ImageOff,
  Layers,
  Search,
  X,
} from 'lucide-solid'
import type { MediaFilter } from '../../domain'
import type { Deck, NoteColor, Tag } from '../../types'
import { NOTE_COLORS } from '../noteColors'
import { TagIcon } from '../ui/TagIcon'

export interface FilterBreadcrumbBarProps {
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
  searchQuery?: string
  onClearSearchQuery?: () => void
  variant?: 'inline' | 'vertical'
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

/**
 * 適用中の検索・絞り込み条件数を集計する（バッジ表示用）。
 */
export function countActiveFilterConditions(
  conditions: Pick<
    FilterBreadcrumbBarProps,
    | 'selectedDecks'
    | 'excludedDecks'
    | 'selectedTags'
    | 'excludedTags'
    | 'untaggedOnly'
    | 'excludeUntagged'
    | 'mediaFilter'
    | 'excludedMediaFilter'
    | 'selectedColors'
    | 'excludedColors'
    | 'searchQuery'
  >,
): number {
  return (
    conditions.selectedDecks.length +
    conditions.excludedDecks.length +
    conditions.selectedTags.length +
    conditions.excludedTags.length +
    (conditions.untaggedOnly ? 1 : 0) +
    (conditions.excludeUntagged ? 1 : 0) +
    (conditions.mediaFilter !== null ? 1 : 0) +
    (conditions.excludedMediaFilter !== null ? 1 : 0) +
    conditions.selectedColors.length +
    conditions.excludedColors.length +
    (conditions.searchQuery && conditions.searchQuery.trim().length > 0 ? 1 : 0)
  )
}

const CHIP_BASE_CLASS =
  'inline-flex shrink-0 cursor-pointer items-center rounded-md border px-2 py-0.5 text-xs font-medium transition-[opacity,transform] duration-150 hover:line-through hover:opacity-80 active:scale-95'

const CHIP_SLIDE_TRANSITION =
  'transform 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease-out'

/**
 * 適用中の絞り込み条件（含む・除外の双方）を横スクロール可能な荷札／ピル型チップ列で表示するバー。
 */
export function FilterBreadcrumbBar(props: FilterBreadcrumbBarProps) {
  const variant = () => props.variant ?? 'inline'
  const hasSearchQuery = () =>
    variant() === 'vertical' && (props.searchQuery?.trim().length ?? 0) > 0
  const hasFilters = () =>
    hasSearchQuery() ||
    props.selectedDecks.length > 0 ||
    props.excludedDecks.length > 0 ||
    props.untaggedOnly ||
    props.excludeUntagged ||
    props.mediaFilter !== null ||
    props.excludedMediaFilter !== null ||
    props.selectedColors.length > 0 ||
    props.excludedColors.length > 0 ||
    props.selectedTags.length > 0 ||
    props.excludedTags.length > 0

  let scrollContainerEl: HTMLDivElement | undefined
  const chipEls = new Map<string, HTMLButtonElement>()
  let prevChipRects = new Map<string, DOMRect>()
  let wasHasFilters = false
  let cleanupTimer: number | null = null
  const [canScrollLeft, setCanScrollLeft] = createSignal(false)
  const [canScrollRight, setCanScrollRight] = createSignal(false)

  onCleanup(() => {
    if (cleanupTimer !== null) {
      window.clearTimeout(cleanupTimer)
      cleanupTimer = null
    }
  })

  const registerChipEl = (key: string, el: HTMLButtonElement) => {
    chipEls.set(key, el)
    onCleanup(() => {
      if (chipEls.get(key) === el) {
        chipEls.delete(key)
      }
    })
  }

  const updateScrollMasks = () => {
    const el = scrollContainerEl
    if (!el) {
      setCanScrollLeft(false)
      setCanScrollRight(false)
      return
    }
    setCanScrollLeft(el.scrollLeft > 2)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2)
  }

  createEffect(() => {
    const active = variant() === 'inline' && hasFilters()
    void props.selectedDecks
    void props.excludedDecks
    void props.untaggedOnly
    void props.excludeUntagged
    void props.mediaFilter
    void props.excludedMediaFilter
    void props.selectedColors
    void props.excludedColors
    void props.selectedTags
    void props.excludedTags

    if (!active) {
      setCanScrollLeft(false)
      setCanScrollRight(false)
      return
    }
    const el = scrollContainerEl
    if (!el) return

    updateScrollMasks()

    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      updateScrollMasks()
    })
    observer.observe(el)
    onCleanup(() => observer.disconnect())
  })

  createEffect(() => {
    const active = variant() === 'inline' && hasFilters()
    void props.selectedDecks
    void props.excludedDecks
    void props.untaggedOnly
    void props.excludeUntagged
    void props.mediaFilter
    void props.excludedMediaFilter
    void props.selectedColors
    void props.excludedColors
    void props.selectedTags
    void props.excludedTags

    if (!active) {
      prevChipRects.clear()
      wasHasFilters = false
      return
    }

    const nextRects = new Map<string, DOMRect>()
    for (const [key, el] of chipEls.entries()) {
      nextRects.set(key, el.getBoundingClientRect())
    }

    if (wasHasFilters) {
      const animatingElements: HTMLButtonElement[] = []

      for (const [key, el] of chipEls.entries()) {
        const nextRect = nextRects.get(key)
        if (!nextRect) continue
        const prevRect = prevChipRects.get(key)

        if (prevRect) {
          const dx = prevRect.left - nextRect.left
          if (Math.abs(dx) > 0.5) {
            el.style.transition = 'none'
            el.style.transform = `translateX(${dx}px)`
            animatingElements.push(el)
          }
        } else {
          el.style.transition = 'none'
          el.style.opacity = '0'
          el.style.transform = 'translateX(8px)'
          animatingElements.push(el)
        }
      }

      if (animatingElements.length > 0) {
        if (cleanupTimer !== null) {
          window.clearTimeout(cleanupTimer)
        }
        void document.body.offsetHeight
        window.requestAnimationFrame(() => {
          for (const el of animatingElements) {
            el.style.transition = CHIP_SLIDE_TRANSITION
            el.style.transform = ''
            el.style.opacity = ''
          }
          cleanupTimer = window.setTimeout(() => {
            for (const el of animatingElements) {
              el.style.transition = ''
            }
            cleanupTimer = null
          }, 200)
        })
      }
    }

    prevChipRects = nextRects
    wasHasFilters = true
  })

  return (
    <Show when={hasFilters()}>
      <Show
        when={variant() === 'inline'}
        fallback={
          <nav
            aria-label="適用中の絞り込み条件"
            class="space-y-2 border-t border-th-border pt-2.5"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-2xs font-semibold text-th-text-muted">
                適用中の条件
              </span>
              <button
                type="button"
                onClick={() => {
                  props.onClearAll()
                  props.onClearSearchQuery?.()
                }}
                title="絞り込みをすべて解除"
                aria-label="絞り込みをすべて解除"
                class="inline-flex items-center gap-1 rounded-md border border-th-border bg-th-surface px-2 py-1 text-2xs font-medium text-th-text-muted transition-colors hover:bg-th-hover-tint hover:text-th-text"
              >
                <BrushCleaning class="h-3 w-3" aria-hidden="true" />
                <span>すべて解除</span>
              </button>
            </div>
            <div class="flex max-h-48 flex-wrap items-center gap-1.5 overflow-y-auto">
              <Show when={hasSearchQuery()}>
                <button
                  type="button"
                  onClick={() => props.onClearSearchQuery?.()}
                  aria-label="キーワード検索条件を解除"
                  class="inline-flex max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-th-accent/25 bg-th-accent-soft px-2 py-1 text-xs font-medium text-th-accent-text"
                >
                  <Search class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span class="truncate">検索: {props.searchQuery}</span>
                  <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              </Show>
              <For each={props.selectedDecks}>
                {(deck) => (
                  <button
                    type="button"
                    onClick={() => props.onRemoveDeck(deck.id)}
                    aria-label={`デッキ「${deck.name}」を解除`}
                    class="inline-flex max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-th-accent/25 bg-th-accent-soft px-2 py-1 text-xs font-medium text-th-accent-text"
                  >
                    <Layers class="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span class="truncate">{deck.name}</span>
                    <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </For>
              <For each={props.excludedDecks}>
                {(deck) => (
                  <button
                    type="button"
                    onClick={() => props.onRemoveExcludedDeck(deck.id)}
                    aria-label={`除外デッキ「${deck.name}」を解除`}
                    class="inline-flex max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-th-danger-border bg-th-danger-soft px-2 py-1 text-xs font-medium text-th-danger-text"
                  >
                    <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span class="truncate">除外: {deck.name}</span>
                    <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </For>
              <Show when={props.untaggedOnly}>
                <button
                  type="button"
                  onClick={() => props.onClearUntagged()}
                  aria-label="未分類フィルタを解除"
                  class="inline-flex max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-th-warning-border bg-th-warning-soft px-2 py-1 text-xs font-medium text-th-warning-text"
                >
                  <FolderX class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>未分類</span>
                  <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              </Show>
              <Show when={props.excludeUntagged}>
                <button
                  type="button"
                  onClick={() => props.onClearExcludeUntagged()}
                  aria-label="未分類除外フィルタを解除"
                  class="inline-flex max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-th-danger-border bg-th-danger-soft px-2 py-1 text-xs font-medium text-th-danger-text"
                >
                  <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>除外: 未分類</span>
                  <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              </Show>
              <Show when={props.mediaFilter}>
                {(mf) => (
                  <button
                    type="button"
                    onClick={() => props.onClearMediaFilter()}
                    aria-label="画像フィルタを解除"
                    class="inline-flex max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-th-accent/25 bg-th-accent-soft px-2 py-1 text-xs font-medium text-th-accent-text"
                  >
                    {mf() === 'with_image' ? (
                      <>
                        <ImageIcon class="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>画像あり</span>
                      </>
                    ) : (
                      <>
                        <ImageOff class="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>画像なし</span>
                      </>
                    )}
                    <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </Show>
              <Show when={props.excludedMediaFilter}>
                {(emf) => (
                  <button
                    type="button"
                    onClick={() => props.onClearExcludedMediaFilter()}
                    aria-label="除外画像フィルタを解除"
                    class="inline-flex max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-th-danger-border bg-th-danger-soft px-2 py-1 text-xs font-medium text-th-danger-text"
                  >
                    <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>
                      除外: {emf() === 'with_image' ? '画像あり' : '画像なし'}
                    </span>
                    <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </Show>
              <For each={props.selectedColors}>
                {(colorId) => {
                  const colorOption = () =>
                    NOTE_COLORS.find((c) => c.id === colorId) ?? NOTE_COLORS[0]
                  return (
                    <button
                      type="button"
                      onClick={() => props.onRemoveColorFilter(colorId)}
                      aria-label={`${colorOption().label}フィルタを解除`}
                      class="inline-flex max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-th-border bg-th-surface px-2 py-1 text-xs font-medium text-th-text"
                    >
                      <span
                        aria-hidden="true"
                        class={`h-2.5 w-2.5 shrink-0 rounded-full border ${colorOption().swatchClass}`}
                      />
                      <span>{colorOption().label}</span>
                      <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                    </button>
                  )
                }}
              </For>
              <For each={props.excludedColors}>
                {(colorId) => {
                  const colorOption = () =>
                    NOTE_COLORS.find((c) => c.id === colorId) ?? NOTE_COLORS[0]
                  return (
                    <button
                      type="button"
                      onClick={() => props.onRemoveExcludedColorFilter(colorId)}
                      aria-label={`除外: ${colorOption().label}フィルタを解除`}
                      class="inline-flex max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-th-danger-border bg-th-danger-soft px-2 py-1 text-xs font-medium text-th-danger-text"
                    >
                      <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span
                        aria-hidden="true"
                        class={`h-2.5 w-2.5 shrink-0 rounded-full border ${colorOption().swatchClass}`}
                      />
                      <span>除外: {colorOption().label}</span>
                      <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                    </button>
                  )
                }}
              </For>
              <For each={props.selectedTags}>
                {(tag) => (
                  <button
                    type="button"
                    onClick={() => props.onRemoveTag(tag.id)}
                    aria-label={`${tag.name}を解除`}
                    class="inline-flex max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-th-accent/25 bg-th-accent-soft px-2 py-1 text-xs font-medium text-th-accent-text"
                  >
                    <TagIcon class="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span class="truncate">{tag.name}</span>
                    <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </For>
              <For each={props.excludedTags}>
                {(tag) => (
                  <button
                    type="button"
                    onClick={() => props.onRemoveExcludedTag(tag.id)}
                    aria-label={`除外: ${tag.name}を解除`}
                    class="inline-flex max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-th-danger-border bg-th-danger-soft px-2 py-1 text-xs font-medium text-th-danger-text"
                  >
                    <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span class="truncate">除外: {tag.name}</span>
                    <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </For>
            </div>
          </nav>
        }
      >
        <nav
          aria-label="適用中の絞り込み条件"
          class="flex min-w-0 flex-1 items-center gap-2"
        >
        <button
          type="button"
          onClick={() => props.onClearAll()}
          title="絞り込みをすべて解除"
          aria-label="絞り込みをすべて解除"
          class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-th-border bg-th-surface text-th-text-muted transition-[background-color,color,transform] duration-150 hover:bg-th-sidebar hover:text-th-text active:scale-95"
        >
          <BrushCleaning class="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div class="relative min-w-0 flex-1 overflow-hidden">
          <div
            ref={scrollContainerEl}
            onScroll={updateScrollMasks}
            class="no-scrollbar flex items-center gap-1.5 overflow-x-auto pr-2"
          >
            <For each={props.selectedDecks}>
              {(deck) => (
                <button
                  ref={(el) => registerChipEl(`deck-${deck.id}`, el)}
                  type="button"
                  onClick={() => props.onRemoveDeck(deck.id)}
                  title={`クリックでデッキ「${deck.name}」を解除`}
                  aria-label={`デッキ「${deck.name}」を解除`}
                  class={`${CHIP_BASE_CLASS} gap-1 border-th-accent/25 bg-th-accent-soft text-th-accent-text`}
                >
                  <Layers class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{deck.name}</span>
                </button>
              )}
            </For>

            <For each={props.excludedDecks}>
              {(deck) => (
                <button
                  ref={(el) => registerChipEl(`ex-deck-${deck.id}`, el)}
                  type="button"
                  onClick={() => props.onRemoveExcludedDeck(deck.id)}
                  title={`クリックで除外デッキ「${deck.name}」を解除`}
                  aria-label={`除外デッキ「${deck.name}」を解除`}
                  class={`${CHIP_BASE_CLASS} gap-1 border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                >
                  <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>除外: {deck.name}</span>
                </button>
              )}
            </For>

            <Show when={props.untaggedOnly}>
              <button
                ref={(el) => registerChipEl('untagged', el)}
                type="button"
                onClick={() => props.onClearUntagged()}
                title="クリックで未分類フィルタを解除"
                aria-label="未分類フィルタを解除"
                class={`${CHIP_BASE_CLASS} gap-1 border-th-warning-border bg-th-warning-soft text-th-warning-text`}
              >
                <FolderX class="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>未分類</span>
              </button>
            </Show>

            <Show when={props.excludeUntagged}>
              <button
                ref={(el) => registerChipEl('ex-untagged', el)}
                type="button"
                onClick={() => props.onClearExcludeUntagged()}
                title="クリックで未分類除外フィルタを解除"
                aria-label="未分類除外フィルタを解除"
                class={`${CHIP_BASE_CLASS} gap-1 border-th-danger-border bg-th-danger-soft text-th-danger-text`}
              >
                <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>除外: 未分類</span>
              </button>
            </Show>

            <Show when={props.mediaFilter}>
              {(mf) => (
                <button
                  ref={(el) => registerChipEl('media', el)}
                  type="button"
                  onClick={() => props.onClearMediaFilter()}
                  title="クリックで画像フィルタを解除"
                  aria-label="画像フィルタを解除"
                  class={`${CHIP_BASE_CLASS} gap-1 border-th-accent/25 bg-th-accent-soft text-th-accent-text`}
                >
                  {mf() === 'with_image' ? (
                    <>
                      <ImageIcon class="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>画像あり</span>
                    </>
                  ) : (
                    <>
                      <ImageOff class="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>画像なし</span>
                    </>
                  )}
                </button>
              )}
            </Show>

            <Show when={props.excludedMediaFilter}>
              {(emf) => (
                <button
                  ref={(el) => registerChipEl('ex-media', el)}
                  type="button"
                  onClick={() => props.onClearExcludedMediaFilter()}
                  title="クリックで除外画像フィルタを解除"
                  aria-label="除外画像フィルタを解除"
                  class={`${CHIP_BASE_CLASS} gap-1 border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                >
                  <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>
                    除外: {emf() === 'with_image' ? '画像あり' : '画像なし'}
                  </span>
                </button>
              )}
            </Show>

            <For each={props.selectedColors}>
              {(colorId) => {
                const colorOption = () =>
                  NOTE_COLORS.find((c) => c.id === colorId) ?? NOTE_COLORS[0]
                return (
                  <button
                    ref={(el) => registerChipEl(`color-${colorId}`, el)}
                    type="button"
                    onClick={() => props.onRemoveColorFilter(colorId)}
                    title={`クリックで${colorOption().label}フィルタを解除`}
                    aria-label={`${colorOption().label}フィルタを解除`}
                    class={`${CHIP_BASE_CLASS} gap-1.5 border-th-border bg-th-surface text-th-text`}
                  >
                    <span
                      aria-hidden="true"
                      class={`h-2.5 w-2.5 rounded-full border ${colorOption().swatchClass}`}
                    />
                    <span>{colorOption().label}</span>
                  </button>
                )
              }}
            </For>

            <For each={props.excludedColors}>
              {(colorId) => {
                const colorOption = () =>
                  NOTE_COLORS.find((c) => c.id === colorId) ?? NOTE_COLORS[0]
                return (
                  <button
                    ref={(el) => registerChipEl(`ex-color-${colorId}`, el)}
                    type="button"
                    onClick={() => props.onRemoveExcludedColorFilter(colorId)}
                    title={`クリックで除外: ${colorOption().label}フィルタを解除`}
                    aria-label={`除外: ${colorOption().label}フィルタを解除`}
                    class={`${CHIP_BASE_CLASS} gap-1.5 border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                  >
                    <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span
                      aria-hidden="true"
                      class={`h-2.5 w-2.5 rounded-full border ${colorOption().swatchClass}`}
                    />
                    <span>除外: {colorOption().label}</span>
                  </button>
                )
              }}
            </For>

            <For each={props.selectedTags}>
              {(tag) => (
                <button
                  ref={(el) => registerChipEl(`tag-${tag.id}`, el)}
                  type="button"
                  onClick={() => props.onRemoveTag(tag.id)}
                  title={`クリックで「${tag.name}」を解除`}
                  aria-label={`${tag.name}を解除`}
                  class={`${CHIP_BASE_CLASS} gap-1 border-th-accent/25 bg-th-accent-soft text-th-accent-text`}
                >
                  <TagIcon class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{tag.name}</span>
                </button>
              )}
            </For>

            <For each={props.excludedTags}>
              {(tag) => (
                <button
                  ref={(el) => registerChipEl(`ex-tag-${tag.id}`, el)}
                  type="button"
                  onClick={() => props.onRemoveExcludedTag(tag.id)}
                  title={`クリックで除外: 「${tag.name}」を解除`}
                  aria-label={`除外: ${tag.name}を解除`}
                  class={`${CHIP_BASE_CLASS} gap-1 border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                >
                  <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>除外: {tag.name}</span>
                </button>
              )}
            </For>
          </div>

          {/* 左端フェードマスク */}
          <div
            aria-hidden="true"
            class={`pointer-events-none absolute top-0 bottom-0 left-0 w-6 bg-gradient-to-r from-th-header-bg to-transparent transition-opacity duration-150 ${
              canScrollLeft() ? 'opacity-100' : 'opacity-0'
            }`}
          />

          {/* 右端フェードマスク */}
          <div
            aria-hidden="true"
            class={`pointer-events-none absolute top-0 right-0 bottom-0 w-6 bg-gradient-to-l from-th-header-bg to-transparent transition-opacity duration-150 ${
              canScrollRight() ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>
      </nav>
      </Show>
    </Show>
  )
}
