import { createEffect, createSignal, For, onCleanup, Show } from 'solid-js'
import {
  Ban,
  BrushCleaning,
  FolderX,
  Image as ImageIcon,
  ImageOff,
  Layers,
  Link2,
  Pin,
  Plus,
  Search,
  X,
} from 'lucide-solid'
import type { NoteColor } from '../../types'
import { useContextMenu } from '../../hooks'
import { CARD_COLORS } from '../cardColors'
import { ContextMenu, MenuItem } from '../ui/ContextMenu'
import { TagIcon } from '../ui/TagIcon'
import type { FilterConditionsInput } from './filterBreadcrumbUtils'

export interface FilterBreadcrumbBarProps extends FilterConditionsInput {
  onClearSearchQuery?: () => void
  variant?: 'inline' | 'vertical'
  onRemoveDeck: (deckId: string) => void
  onRemoveExcludedDeck: (deckId: string) => void
  onRemoveTag: (tagId: string) => void
  onRemoveExcludedTag: (tagId: string) => void
  onClearUntagged: () => void
  onClearExcludeUntagged: () => void
  onClearPinned: () => void
  onClearExcludePinned: () => void
  onClearChained: () => void
  onClearExcludeChained: () => void
  onClearMediaFilter: () => void
  onClearExcludedMediaFilter: () => void
  onRemoveColorFilter: (color: NoteColor) => void
  onRemoveExcludedColorFilter: (color: NoteColor) => void
  onClearAll: () => void
  onSaveCurrentAsDeck?: () => void
}

/**
 * 現在の検索・絞り込み条件を Deck として保存するボタン。
 * `SingleCardActionFabs.tsx` の `LinkCreateIcon` と同じフチ取り付き重ね手法を踏襲する。
 * `label` 指定時はモバイル向けのピル型（アイコン＋ラベル）、未指定時は PC 向けの真円アイコンボタンとして描画する。
 */
export function SaveDeckButton(props: {
  onClick: () => void
  label?: string
}) {
  return (
    <button
      type="button"
      onClick={() => props.onClick()}
      title="Save current filters as deck"
      aria-label="Save current filters as deck"
      class={`group inline-flex shrink-0 items-center justify-center rounded-full border border-th-border bg-th-surface text-th-text-muted transition-[background-color,color,transform] duration-150 hover:bg-th-sidebar hover:text-th-text active:scale-95 ${
        props.label
          ? 'gap-1.5 px-2.5 py-1 text-2xs font-medium'
          : 'h-6 w-6'
      }`}
    >
      <span
        class={`relative inline-flex items-center justify-center ${
          props.label ? 'h-3 w-3' : 'h-3.5 w-3.5'
        }`}
        aria-hidden="true"
      >
        <Layers class={props.label ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
        <span class="pointer-events-none absolute -right-1 -bottom-1 inline-flex h-2.5 w-2.5 items-center justify-center">
          <Plus
            class="absolute inset-0 h-2.5 w-2.5 stroke-[7] text-th-surface transition-colors duration-150 group-hover:text-th-sidebar"
            aria-hidden="true"
          />
          <Plus class="relative h-2.5 w-2.5 stroke-[2.75]" aria-hidden="true" />
        </span>
      </span>
      <Show when={props.label}>
        <span>{props.label}</span>
      </Show>
    </button>
  )
}

const CHIP_BASE_CLASS =
  'inline-flex shrink-0 cursor-pointer items-center rounded-md border px-2 py-0.5 text-xs font-medium transition-[opacity,transform] duration-150 hover:line-through hover:opacity-80 active:scale-95'

const VERTICAL_CHIP_BASE_CLASS =
  'inline-flex max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 text-xs font-medium'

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
    props.pinnedOnly ||
    props.excludePinned ||
    props.chainedOnly ||
    props.excludeChained ||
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
  const contextMenu = useContextMenu<true>()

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
    void props.pinnedOnly
    void props.excludePinned
    void props.chainedOnly
    void props.excludeChained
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
    void props.pinnedOnly
    void props.excludePinned
    void props.chainedOnly
    void props.excludeChained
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
            aria-label="Active filters"
            class="space-y-2 border-t border-th-border pt-2.5"
          >
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5">
                <span class="text-2xs font-semibold text-th-text-muted">
                  Active filters
                </span>
                <Show when={props.onSaveCurrentAsDeck}>
                  {(onSave) => (
                    <SaveDeckButton label="Add deck" onClick={onSave()} />
                  )}
                </Show>
              </div>
              <button
                type="button"
                onClick={() => props.onClearAll()}
                title="Clear all filters"
                aria-label="Clear all filters"
                class="inline-flex items-center gap-1 rounded-full border border-th-border bg-th-surface px-2.5 py-1 text-2xs font-medium text-th-text-muted transition-colors hover:bg-th-hover-tint hover:text-th-text"
              >
                <BrushCleaning class="h-3 w-3" aria-hidden="true" />
                <span>Clear all</span>
              </button>
            </div>
            <div class="flex max-h-48 flex-wrap items-center gap-1.5 overflow-y-auto">
              <Show when={hasSearchQuery()}>
                <button
                  type="button"
                  onClick={() => props.onClearSearchQuery?.()}
                  aria-label="Clear keyword search filter"
                  class={`${VERTICAL_CHIP_BASE_CLASS} border-th-accent/25 bg-th-accent-soft text-th-accent-text`}
                >
                  <Search class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span class="truncate">Search: {props.searchQuery}</span>
                  <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              </Show>
              <For each={props.selectedDecks}>
                {(deck) => (
                  <button
                    type="button"
                    onClick={() => props.onRemoveDeck(deck.id)}
                    aria-label={`Clear deck filter: ${deck.name}`}
                    class={`${VERTICAL_CHIP_BASE_CLASS} border-th-accent/25 bg-th-accent-soft text-th-accent-text`}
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
                    aria-label={`Clear excluded deck filter: ${deck.name}`}
                    class={`${VERTICAL_CHIP_BASE_CLASS} border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                  >
                    <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span class="truncate">Exclude: {deck.name}</span>
                    <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </For>
              <Show when={props.untaggedOnly}>
                <button
                  type="button"
                  onClick={() => props.onClearUntagged()}
                  aria-label="Clear untagged filter"
                  class={`${VERTICAL_CHIP_BASE_CLASS} border-th-warning-border bg-th-warning-soft text-th-warning-text`}
                >
                  <FolderX class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Untagged</span>
                  <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              </Show>
              <Show when={props.excludeUntagged}>
                <button
                  type="button"
                  onClick={() => props.onClearExcludeUntagged()}
                  aria-label="Clear excluded untagged filter"
                  class={`${VERTICAL_CHIP_BASE_CLASS} border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                >
                  <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Exclude: Untagged</span>
                  <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              </Show>
              <Show when={props.mediaFilter}>
                {(mf) => (
                  <button
                    type="button"
                    onClick={() => props.onClearMediaFilter()}
                    aria-label="Clear image filter"
                    class={`${VERTICAL_CHIP_BASE_CLASS} border-th-accent/25 bg-th-accent-soft text-th-accent-text`}
                  >
                    {mf() === 'without_image' ? (
                      <>
                        <ImageOff class="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>No image</span>
                      </>
                    ) : (
                      <>
                        <ImageIcon
                          class="h-3 w-3 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Image</span>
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
                    aria-label="Clear excluded image filter"
                    class={`${VERTICAL_CHIP_BASE_CLASS} border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                  >
                    <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>
                      {emf() === 'without_image'
                        ? 'Exclude: No image'
                        : 'Exclude: Image'}
                    </span>
                    <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </Show>
              <Show when={props.pinnedOnly}>
                <button
                  type="button"
                  onClick={() => props.onClearPinned()}
                  aria-label="Clear pinned filter"
                  class={`${VERTICAL_CHIP_BASE_CLASS} border-th-accent/25 bg-th-accent-soft text-th-accent-text`}
                >
                  <Pin class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Pinned</span>
                  <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              </Show>
              <Show when={props.excludePinned}>
                <button
                  type="button"
                  onClick={() => props.onClearExcludePinned()}
                  aria-label="Clear excluded pinned filter"
                  class={`${VERTICAL_CHIP_BASE_CLASS} border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                >
                  <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Exclude: Pinned</span>
                  <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              </Show>
              <Show when={props.chainedOnly}>
                <button
                  type="button"
                  onClick={() => props.onClearChained()}
                  aria-label="Clear chained filter"
                  class={`${VERTICAL_CHIP_BASE_CLASS} border-th-accent/25 bg-th-accent-soft text-th-accent-text`}
                >
                  <Link2 class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Chained</span>
                  <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              </Show>
              <Show when={props.excludeChained}>
                <button
                  type="button"
                  onClick={() => props.onClearExcludeChained()}
                  aria-label="Clear excluded chained filter"
                  class={`${VERTICAL_CHIP_BASE_CLASS} border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                >
                  <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Exclude: Chained</span>
                  <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              </Show>
              <For each={props.selectedColors}>
                {(colorId) => {
                  const colorOption = () =>
                    CARD_COLORS.find((c) => c.id === colorId) ?? CARD_COLORS[0]
                  return (
                    <button
                      type="button"
                      onClick={() => props.onRemoveColorFilter(colorId)}
                      aria-label={`Clear ${colorOption().ariaLabel} filter`}
                      class={`${VERTICAL_CHIP_BASE_CLASS} border-th-border bg-th-surface text-th-text`}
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
                    CARD_COLORS.find((c) => c.id === colorId) ?? CARD_COLORS[0]
                  return (
                    <button
                      type="button"
                      onClick={() => props.onRemoveExcludedColorFilter(colorId)}
                      aria-label={`Clear excluded ${colorOption().ariaLabel} filter`}
                      class={`${VERTICAL_CHIP_BASE_CLASS} border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                    >
                      <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span
                        aria-hidden="true"
                        class={`h-2.5 w-2.5 shrink-0 rounded-full border ${colorOption().swatchClass}`}
                      />
                      <span>Exclude: {colorOption().label}</span>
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
                    aria-label={`Clear tag filter: ${tag.name}`}
                    class={`${VERTICAL_CHIP_BASE_CLASS} border-th-accent/25 bg-th-accent-soft text-th-accent-text`}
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
                    aria-label={`Clear excluded tag filter: ${tag.name}`}
                    class={`${VERTICAL_CHIP_BASE_CLASS} border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                  >
                    <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span class="truncate">Exclude: {tag.name}</span>
                    <X class="h-3 w-3 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </For>
            </div>
          </nav>
        }
      >
        <nav
          aria-label="Active filters"
          class="flex min-w-0 flex-1 items-center gap-2"
        >
          <button
            type="button"
            onClick={() => props.onClearAll()}
            title="Clear all filters"
            aria-label="Clear all filters"
            class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-th-border bg-th-surface text-th-text-muted transition-[background-color,color,transform] duration-150 hover:bg-th-sidebar hover:text-th-text active:scale-95"
          >
            <BrushCleaning class="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <div class="relative min-w-0 flex-1 overflow-hidden">
            <div
              ref={scrollContainerEl}
              onScroll={updateScrollMasks}
              class="no-scrollbar flex items-center overflow-x-auto pr-2"
            >
              <div
                onContextMenu={(e) => {
                  if (!props.onSaveCurrentAsDeck) return
                  e.preventDefault()
                  e.stopPropagation()
                  contextMenu.openMenuAt(true, e.clientX, e.clientY)
                }}
                class="flex w-fit shrink-0 items-center gap-1.5"
              >
              <For each={props.selectedDecks}>
                {(deck) => (
                  <button
                    ref={(el) => registerChipEl(`deck-${deck.id}`, el)}
                    type="button"
                    onClick={() => props.onRemoveDeck(deck.id)}
                    title={`Click to clear deck "${deck.name}"`}
                    aria-label={`Clear deck filter: ${deck.name}`}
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
                    title={`Click to clear excluded deck "${deck.name}"`}
                    aria-label={`Clear excluded deck filter: ${deck.name}`}
                    class={`${CHIP_BASE_CLASS} gap-1 border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                  >
                    <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Exclude: {deck.name}</span>
                  </button>
                )}
              </For>

              <Show when={props.untaggedOnly}>
                <button
                  ref={(el) => registerChipEl('untagged', el)}
                  type="button"
                  onClick={() => props.onClearUntagged()}
                  title="Click to clear untagged filter"
                  aria-label="Clear untagged filter"
                  class={`${CHIP_BASE_CLASS} gap-1 border-th-warning-border bg-th-warning-soft text-th-warning-text`}
                >
                  <FolderX class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Untagged</span>
                </button>
              </Show>

              <Show when={props.excludeUntagged}>
                <button
                  ref={(el) => registerChipEl('ex-untagged', el)}
                  type="button"
                  onClick={() => props.onClearExcludeUntagged()}
                  title="Click to clear excluded untagged filter"
                  aria-label="Clear excluded untagged filter"
                  class={`${CHIP_BASE_CLASS} gap-1 border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                >
                  <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Exclude: Untagged</span>
                </button>
              </Show>

              <Show when={props.mediaFilter}>
                {(mf) => (
                  <button
                    ref={(el) => registerChipEl('media', el)}
                    type="button"
                    onClick={() => props.onClearMediaFilter()}
                    title="Click to clear image filter"
                    aria-label="Clear image filter"
                    class={`${CHIP_BASE_CLASS} gap-1 border-th-accent/25 bg-th-accent-soft text-th-accent-text`}
                  >
                    {mf() === 'without_image' ? (
                      <>
                        <ImageOff class="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>No image</span>
                      </>
                    ) : (
                      <>
                        <ImageIcon
                          class="h-3 w-3 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Image</span>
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
                    title="Click to clear excluded image filter"
                    aria-label="Clear excluded image filter"
                    class={`${CHIP_BASE_CLASS} gap-1 border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                  >
                    <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>
                      {emf() === 'without_image'
                        ? 'Exclude: No image'
                        : 'Exclude: Image'}
                    </span>
                  </button>
                )}
              </Show>

              <Show when={props.pinnedOnly}>
                <button
                  ref={(el) => registerChipEl('pinned', el)}
                  type="button"
                  onClick={() => props.onClearPinned()}
                  title="Click to clear pinned filter"
                  aria-label="Clear pinned filter"
                  class={`${CHIP_BASE_CLASS} gap-1 border-th-accent/25 bg-th-accent-soft text-th-accent-text`}
                >
                  <Pin class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Pinned</span>
                </button>
              </Show>

              <Show when={props.excludePinned}>
                <button
                  ref={(el) => registerChipEl('ex-pinned', el)}
                  type="button"
                  onClick={() => props.onClearExcludePinned()}
                  title="Click to clear excluded pinned filter"
                  aria-label="Clear excluded pinned filter"
                  class={`${CHIP_BASE_CLASS} gap-1 border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                >
                  <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Exclude: Pinned</span>
                </button>
              </Show>

              <Show when={props.chainedOnly}>
                <button
                  ref={(el) => registerChipEl('chained', el)}
                  type="button"
                  onClick={() => props.onClearChained()}
                  title="Click to clear chained filter"
                  aria-label="Clear chained filter"
                  class={`${CHIP_BASE_CLASS} gap-1 border-th-accent/25 bg-th-accent-soft text-th-accent-text`}
                >
                  <Link2 class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Chained</span>
                </button>
              </Show>

              <Show when={props.excludeChained}>
                <button
                  ref={(el) => registerChipEl('ex-chained', el)}
                  type="button"
                  onClick={() => props.onClearExcludeChained()}
                  title="Click to clear excluded chained filter"
                  aria-label="Clear excluded chained filter"
                  class={`${CHIP_BASE_CLASS} gap-1 border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                >
                  <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Exclude: Chained</span>
                </button>
              </Show>

              <For each={props.selectedColors}>
                {(colorId) => {
                  const colorOption = () =>
                    CARD_COLORS.find((c) => c.id === colorId) ?? CARD_COLORS[0]
                  return (
                    <button
                      ref={(el) => registerChipEl(`color-${colorId}`, el)}
                      type="button"
                      onClick={() => props.onRemoveColorFilter(colorId)}
                      title={`Click to clear ${colorOption().label} filter`}
                      aria-label={`Clear ${colorOption().ariaLabel} filter`}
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
                    CARD_COLORS.find((c) => c.id === colorId) ?? CARD_COLORS[0]
                  return (
                    <button
                      ref={(el) => registerChipEl(`ex-color-${colorId}`, el)}
                      type="button"
                      onClick={() => props.onRemoveExcludedColorFilter(colorId)}
                      title={`Click to clear excluded ${colorOption().label} filter`}
                      aria-label={`Clear excluded ${colorOption().ariaLabel} filter`}
                      class={`${CHIP_BASE_CLASS} gap-1.5 border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                    >
                      <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span
                        aria-hidden="true"
                        class={`h-2.5 w-2.5 rounded-full border ${colorOption().swatchClass}`}
                      />
                      <span>Exclude: {colorOption().label}</span>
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
                    title={`Click to clear "${tag.name}"`}
                    aria-label={`Clear tag filter: ${tag.name}`}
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
                    title={`Click to clear excluded "${tag.name}"`}
                    aria-label={`Clear excluded tag filter: ${tag.name}`}
                    class={`${CHIP_BASE_CLASS} gap-1 border-th-danger-border bg-th-danger-soft text-th-danger-text`}
                  >
                    <Ban class="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Exclude: {tag.name}</span>
                  </button>
                )}
              </For>
              </div>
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

        <Show
          when={
            variant() === 'inline' &&
            props.onSaveCurrentAsDeck &&
            contextMenu.menuState()
          }
        >
          {(state) => (
            <ContextMenu
              x={state().x}
              y={state().y}
              ariaLabel="Active filter actions"
              setMenuRef={contextMenu.setMenuRef}
              onClose={contextMenu.closeMenu}
            >
              <MenuItem
                icon={<Layers class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                onClick={() => {
                  contextMenu.closeMenu()
                  props.onSaveCurrentAsDeck?.()
                }}
              >
                Save current filters as deck
              </MenuItem>
            </ContextMenu>
          )}
        </Show>
      </Show>
    </Show>
  )
}
