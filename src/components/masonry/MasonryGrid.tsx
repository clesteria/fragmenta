import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onCleanup,
  onMount,
  Show,
  untrack,
} from 'solid-js'
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronRight,
  Pin,
} from 'lucide-solid'
import {
  prefersReducedMotion,
  useDismissableLayer,
  type SpatialItem,
} from '../../hooks'
import type { LayoutMode, Note, NoteChain, NoteSortBy } from '../../types'
import { MENU_SURFACE_CLASS } from '../ui/ContextMenu'
import {
  computeScrollTopWithMargin,
  distributeChainsToColumns,
  getInitialVisibleCount,
  getNextVisibleCount,
  shouldPrefetchNextBatch,
} from './masonryLayout'
import { CardChainUnit } from './CardChainUnit'

export interface MasonryGridHandle {
  getSpatialItems: () => SpatialItem[]
  scrollItemIntoView: (noteId: string) => void
  prefetchMoreNormal: () => boolean
}

interface MasonryGridProps {
  pinnedChains: NoteChain[]
  normalChains: NoteChain[]
  layoutMode: LayoutMode
  pinnedSortBy: NoteSortBy
  normalSortBy: NoteSortBy
  onPinnedSortByChange: (sort: NoteSortBy) => void
  onNormalSortByChange: (sort: NoteSortBy) => void
  onOpenSortModal: (group: 'pinned' | 'normal') => void
  onNoteClick: (
    note: Note,
    modifiers?: { metaKey?: boolean; ctrlKey?: boolean },
  ) => void
  onNoteLongPress?: (note: Note) => void
  onTagClick?: (tagId: string) => void
  loadImageBlob?: (imageId: string) => Promise<Blob | null>
  onImageClick?: (imageId: string) => void
  isReadOnly?: boolean
  selectedNoteIds?: Set<string>
  focusedNoteId?: string | null
  linkedNoteIds?: ReadonlySet<string>
  /** 検索・絞り込み・ワークスペース・ソート条件が変わった際に段階表示件数をリセットするためのキー */
  listResetKey?: string
  showNoteDate?: boolean
  noteDateFormat?: string
  onHandleReady?: (handle: MasonryGridHandle) => void
}

const SORT_OPTIONS: Array<{ value: NoteSortBy; label: string }> = [
  { value: 'custom', label: 'Custom' },
  { value: 'updated_at_desc', label: 'Updated (newest)' },
  { value: 'updated_at_asc', label: 'Updated (oldest)' },
  { value: 'created_at_desc', label: 'Created (newest)' },
  { value: 'created_at_asc', label: 'Created (oldest)' },
]

interface SortSelectMenuProps {
  label: string
  value: NoteSortBy
  onChange: (sort: NoteSortBy) => void
}

function SortSelectMenu(props: SortSelectMenuProps) {
  const [isOpen, setIsOpen] = createSignal(false)
  let containerEl: HTMLDivElement | undefined

  useDismissableLayer({
    isOpen,
    onDismiss: () => setIsOpen(false),
    containerRef: () => containerEl,
  })

  const currentOption = () =>
    SORT_OPTIONS.find((opt) => opt.value === props.value) ?? SORT_OPTIONS[1]

  return (
    <div ref={containerEl} class="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={isOpen()}
        aria-label={props.label}
        class="inline-flex items-center gap-1.5 rounded-lg border border-th-border bg-th-surface px-2.5 py-1 text-xs font-medium text-th-text transition-colors hover:bg-th-surface-hover"
      >
        <span>{currentOption().label}</span>
        <ChevronDown
          class={`h-3.5 w-3.5 shrink-0 text-th-text-muted transition-transform duration-150 ${
            isOpen() ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      <Show when={isOpen()}>
        <div
          role="menu"
          aria-label={props.label}
          class={`absolute top-full right-0 z-30 mt-1.5 w-48 ${MENU_SURFACE_CLASS} p-1.5`}
        >
          <div class="space-y-0.5">
            <For each={SORT_OPTIONS}>
              {(opt) => {
                const isSelected = () => opt.value === props.value
                return (
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected()}
                    onClick={() => {
                      props.onChange(opt.value)
                      setIsOpen(false)
                    }}
                    class={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                      isSelected()
                        ? 'bg-th-accent-soft font-semibold text-th-accent-text'
                        : 'text-th-text hover:bg-th-surface-hover'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <Show when={isSelected()}>
                      <Check class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </Show>
                  </button>
                )
              }}
            </For>
          </div>
        </div>
      </Show>
    </div>
  )
}

function sameStringArray(a: string[] | undefined, b: string[]): boolean {
  if (!a || a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false
  }
  return true
}

function getColumnCount(width: number): number {
  if (width >= 1280) return 4
  if (width >= 920) return 3
  if (width >= 580) return 2
  return 1
}

export function MasonryGrid(props: MasonryGridProps) {
  let containerEl: HTMLDivElement | undefined
  let loadMoreSentinelEl: HTMLDivElement | undefined
  const itemEls = new Map<string, HTMLDivElement>()
  const elToId = new WeakMap<Element, string>()
  const activeAnimations = new Map<HTMLDivElement, Animation>()
  let itemResizeObserver: ResizeObserver | null = null
  let resizeRafId: number | null = null
  const pendingResizeTargets = new Map<Element, number>()
  let prevRects = new Map<string, { left: number; top: number }>()
  let hasRenderedOnce = false
  let skipNextFlip = false
  let isAppending = false

  const initialColumns =
    typeof window !== 'undefined' ? getColumnCount(window.innerWidth) : 3
  let isColumnConfirmed = false
  const [responsiveColumns, setResponsiveColumns] = createSignal(initialColumns)
  const [itemHeights, setItemHeights] = createSignal<Map<string, number>>(
    new Map(),
  )
  const [isPinnedCollapsed, setIsPinnedCollapsed] = createSignal(false)
  const [isNormalCollapsed, setIsNormalCollapsed] = createSignal(false)

  const columnCount = createMemo(() =>
    props.layoutMode === 'single' ? 1 : responsiveColumns(),
  )

  const [visibleNormalCount, setVisibleNormalCount] = createSignal(
    getInitialVisibleCount(columnCount()),
  )

  const pinnedChainIds = createMemo(
    () => new Set(props.pinnedChains.map((chain) => chain[0].id)),
  )

  // listResetKey または並び順が変わった時のみ初期件数へリセット
  let prevResetKey = untrack(() => props.listResetKey)
  let prevNormalSort = untrack(() => props.normalSortBy)
  createEffect(() => {
    const rk = props.listResetKey
    const ns = props.normalSortBy
    if (rk !== prevResetKey || ns !== prevNormalSort) {
      prevResetKey = rk
      prevNormalSort = ns
      isAppending = false
      setVisibleNormalCount(getInitialVisibleCount(columnCount()))
    }
  })

  createEffect(() => {
    const minVisible = getInitialVisibleCount(columnCount())
    setVisibleNormalCount((prev) => (prev < minVisible ? minVisible : prev))
  })

  const visibleNormalChains = createMemo(() =>
    props.normalChains.slice(0, visibleNormalCount()),
  )
  const hasMoreNormal = createMemo(
    () => visibleNormalCount() < props.normalChains.length,
  )

  const appendNextNormalBatch = (): boolean => {
    if (
      !hasMoreNormal() ||
      (props.pinnedChains.length > 0 && isNormalCollapsed())
    ) {
      return false
    }
    isAppending = true
    setVisibleNormalCount((prev) =>
      getNextVisibleCount(prev, props.normalChains.length, columnCount()),
    )
    return true
  }

  onMount(() => {
    props.onHandleReady?.({
      getSpatialItems() {
        const items: SpatialItem[] = []
        const pinnedIds = pinnedChainIds()
        for (const [id, el] of itemEls.entries()) {
          const rect = el.getBoundingClientRect()
          if (rect.width <= 0 || rect.height <= 0) continue
          items.push({
            id,
            rect: {
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
            },
            section: pinnedIds.has(id) ? 'pinned' : 'normal',
          })
        }
        return items
      },
      scrollItemIntoView(noteId: string) {
        const el = itemEls.get(noteId)
        if (!el) return
        const scrollContainer =
          containerEl?.closest('.notes-scroll-container') ?? null
        if (scrollContainer) {
          const itemRect = el.getBoundingClientRect()
          const containerRect = scrollContainer.getBoundingClientRect()
          const nextTop = computeScrollTopWithMargin(
            itemRect.top,
            itemRect.height,
            containerRect.top,
            scrollContainer.clientHeight,
            scrollContainer.scrollTop,
            scrollContainer.scrollHeight,
          )
          if (nextTop !== null) {
            scrollContainer.scrollTop = nextTop
          }
          return
        }
        el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
      },
      prefetchMoreNormal: appendNextNormalBatch,
    })
  })

  const remainingNormalCount = createMemo(() =>
    Math.max(0, props.normalChains.length - visibleNormalChains().length),
  )

  const allChains = createMemo(() => [
    ...props.pinnedChains,
    ...visibleNormalChains(),
  ])
  const pinnedColumns = createMemo(() =>
    distributeChainsToColumns(props.pinnedChains, columnCount(), itemHeights()),
  )
  const normalColumns = createMemo(() =>
    distributeChainsToColumns(
      visibleNormalChains(),
      columnCount(),
      itemHeights(),
    ),
  )

  // 無限スクロール監視
  createEffect(() => {
    const more = hasMoreNormal()
    const collapsed = props.pinnedChains.length > 0 && isNormalCollapsed()
    visibleNormalCount()
    columnCount()
    if (!more || collapsed) return

    const sentinel = loadMoreSentinelEl
    if (!sentinel) return

    if (typeof IntersectionObserver === 'undefined') {
      setVisibleNormalCount(props.normalChains.length)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          appendNextNormalBatch()
        }
      },
      { rootMargin: '800px 0px' },
    )
    observer.observe(sentinel)
    onCleanup(() => observer.disconnect())
  })

  // フォーカスカーソル移動に伴う先読み
  createEffect(() => {
    const focused = props.focusedNoteId ?? null
    if (
      !focused ||
      !shouldPrefetchNextBatch(
        visibleNormalChains(),
        props.normalChains.length,
        columnCount(),
        focused,
      )
    ) {
      return
    }
    appendNextNormalBatch()
  })

  // コンテナ幅の監視による列数更新
  onMount(() => {
    if (!containerEl) return

    const initialWidth = containerEl.clientWidth
    if (initialWidth > 0) {
      const initialMeasured = getColumnCount(initialWidth)
      if (initialMeasured === initialColumns) {
        isColumnConfirmed = true
      } else {
        setResponsiveColumns(initialMeasured)
      }
    }

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width <= 0) continue
        setResponsiveColumns(getColumnCount(entry.contentRect.width))
      }
    })
    observer.observe(containerEl)
    onCleanup(() => observer.disconnect())
  })

  // カード高さ変化を監視し列配置を再計算（1フレーム単位でバッチ化）
  onMount(() => {
    const flushPendingHeights = () => {
      resizeRafId = null
      if (pendingResizeTargets.size === 0) return

      let changed = false
      const next = new Map(itemHeights())

      for (const [target, nextHeight] of pendingResizeTargets.entries()) {
        const id = elToId.get(target)
        if (!id || nextHeight <= 0) continue
        const prevHeight = next.get(id)
        if (
          prevHeight === undefined ||
          Math.abs(prevHeight - nextHeight) >= 1
        ) {
          next.set(id, nextHeight)
          changed = true
        }
      }
      pendingResizeTargets.clear()

      if (changed) {
        setItemHeights(next)
      }
    }

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nextHeight =
          entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height
        if (nextHeight > 0) {
          pendingResizeTargets.set(entry.target, nextHeight)
        }
      }
      if (pendingResizeTargets.size > 0 && resizeRafId === null) {
        resizeRafId = requestAnimationFrame(flushPendingHeights)
      }
    })

    itemResizeObserver = observer
    for (const el of itemEls.values()) {
      observer.observe(el)
    }

    onCleanup(() => {
      if (resizeRafId !== null) {
        cancelAnimationFrame(resizeRafId)
        resizeRafId = null
      }
      pendingResizeTargets.clear()
      observer.disconnect()
      itemResizeObserver = null
    })
  })

  let prevColumnCount = untrack(() => columnCount())
  let prevListResetKey = untrack(() => props.listResetKey)
  let prevChainIds = new Set<string>(
    untrack(() => allChains().map((chain) => chain[0].id)),
  )

  // 描画後の未計測高さ読み取り
  createEffect(() => {
    const chains = allChains()
    const cols = columnCount()
    const resetKey = props.listResetKey
    void props.layoutMode
    isPinnedCollapsed()
    isNormalCollapsed()

    const currentChainIds = new Set(chains.map((chain) => chain[0].id))
    const listResetKeyChanged = prevListResetKey !== resetKey
    const chainIdsChanged =
      prevChainIds.size !== currentChainIds.size ||
      chains.some((chain) => !prevChainIds.has(chain[0].id))
    prevListResetKey = resetKey
    prevChainIds = currentChainIds

    if (cols <= 1) {
      prevColumnCount = cols
      return
    }

    const columnsChanged = prevColumnCount !== cols
    prevColumnCount = cols

    let changed = false
    const next = new Map(itemHeights())

    for (const [id, el] of itemEls.entries()) {
      if (!columnsChanged && next.has(id)) continue
      const nextHeight = el.getBoundingClientRect().height
      if (nextHeight <= 0) continue
      const prevHeight = next.get(id)
      if (prevHeight === undefined || Math.abs(prevHeight - nextHeight) >= 1) {
        next.set(id, nextHeight)
        changed = true
      }
    }

    if (changed) {
      // 列数・条件・カード集合がいずれも変わらない純粋な高さ補正リフローのみ FLIP を抑止
      if (!columnsChanged && !listResetKeyChanged && !chainIdsChanged) {
        skipNextFlip = true
      }
      setItemHeights(next)
    }
  })

  // FLIP アニメーション
  createEffect(() => {
    pinnedColumns()
    normalColumns()
    const mode = props.layoutMode
    isPinnedCollapsed()
    isNormalCollapsed()

    const shouldSkip = skipNextFlip
    skipNextFlip = false

    const containerRect = containerEl?.getBoundingClientRect()
    const originLeft = containerRect?.left ?? 0
    const originTop = containerRect?.top ?? 0

    const captureRects = () => {
      const rects = new Map<string, { left: number; top: number }>()
      for (const [id, el] of itemEls.entries()) {
        const rect = el.getBoundingClientRect()
        rects.set(id, {
          left: rect.left - originLeft,
          top: rect.top - originTop,
        })
      }
      return rects
    }

    // 進行中アニメーションの視覚的現在位置を控えてからキャンセルし、純粋なレイアウト座標を測る
    const visualOriginRects = new Map<string, { left: number; top: number }>()
    for (const [id, el] of itemEls.entries()) {
      if (activeAnimations.has(el)) {
        const rect = el.getBoundingClientRect()
        visualOriginRects.set(id, {
          left: rect.left - originLeft,
          top: rect.top - originTop,
        })
      }
    }
    for (const anim of activeAnimations.values()) {
      anim.cancel()
    }
    activeAnimations.clear()

    if (mode !== 'single' && !isColumnConfirmed) {
      isColumnConfirmed = true
      prevRects = captureRects()
      return
    }

    if (shouldSkip) {
      prevRects = captureRects()
      return
    }

    const appending = isAppending
    isAppending = false

    const nextRects = captureRects()

    if (appending || prefersReducedMotion() || !hasRenderedOnce) {
      prevRects = nextRects
      hasRenderedOnce = true
      return
    }

    const trackAnimation = (el: HTMLDivElement, anim: Animation) => {
      activeAnimations.set(el, anim)
      const clearAnim = () => {
        if (activeAnimations.get(el) === anim) {
          activeAnimations.delete(el)
        }
      }
      anim.onfinish = clearAnim
      anim.oncancel = clearAnim
    }

    const prevMap = prevRects
    for (const [id, el] of itemEls.entries()) {
      const rect = nextRects.get(id)
      if (!rect) continue

      const prev = visualOriginRects.get(id) ?? prevMap.get(id)
      if (prev) {
        const dx = prev.left - rect.left
        const dy = prev.top - rect.top
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          trackAnimation(
            el,
            el.animate(
              [
                { transform: `translate(${dx}px, ${dy}px)` },
                { transform: 'translate(0, 0)' },
              ],
              {
                duration: 220,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              },
            ),
          )
        }
      } else {
        trackAnimation(
          el,
          el.animate(
            [
              { opacity: 0, transform: 'translateY(6px) scale(0.985)' },
              { opacity: 1, transform: 'translateY(0) scale(1)' },
            ],
            {
              duration: 200,
              easing: 'ease-out',
            },
          ),
        )
      }
    }

    prevRects = nextRects
    hasRenderedOnce = true
  })

  const registerItemEl = (id: string, el: HTMLDivElement) => {
    itemEls.set(id, el)
    elToId.set(el, id)
    itemResizeObserver?.observe(el)
    onCleanup(() => {
      const anim = activeAnimations.get(el)
      if (anim) {
        anim.cancel()
        activeAnimations.delete(el)
      }
      pendingResizeTargets.delete(el)
      itemResizeObserver?.unobserve(el)
      elToId.delete(el)
      if (itemEls.get(id) === el) {
        itemEls.delete(id)
      }
    })
  }

  const columnIndices = createMemo(() =>
    Array.from({ length: columnCount() }, (_, i) => i),
  )

  const renderChainGrid = (
    columns: () => NoteChain[][],
    chainsSource: () => NoteChain[],
  ) => {
    const chainById = createMemo(() => {
      const map = new Map<string, NoteChain>()
      for (const chain of chainsSource()) {
        map.set(chain[0].id, chain)
      }
      return map
    })

    return (
      <div
        class={`grid gap-3 md:gap-4 ${
          props.layoutMode === 'single' ? 'mx-auto max-w-3xl' : ''
        }`}
        style={{
          'grid-template-columns': `repeat(${columnCount()}, minmax(0, 1fr))`,
        }}
      >
        <For each={columnIndices()}>
          {(colIdx) => {
            const colIds = createMemo(
              () => (columns()[colIdx] ?? []).map((c) => c[0].id),
              undefined,
              { equals: sameStringArray },
            )
            return (
              <div
                data-testid="masonry-column"
                class="flex flex-col gap-3 md:gap-4"
              >
                <For each={colIds()}>
                  {(id) => {
                    const chain = createMemo(() => chainById().get(id))
                    return (
                      <Show when={chain()}>
                        {(resolvedChain) => (
                          <div ref={(el) => registerItemEl(id, el)}>
                            <CardChainUnit
                              chain={resolvedChain()}
                              onNoteClick={props.onNoteClick}
                              onNoteLongPress={props.onNoteLongPress}
                              onTagClick={props.onTagClick}
                              loadImageBlob={props.loadImageBlob}
                              onImageClick={props.onImageClick}
                              isReadOnly={props.isReadOnly}
                              isSelected={
                                props.selectedNoteIds?.has(id) ?? false
                              }
                              isFocused={props.focusedNoteId === id}
                              linkedNoteIds={props.linkedNoteIds}
                              showNoteDate={props.showNoteDate}
                              noteDateFormat={props.noteDateFormat}
                            />
                          </div>
                        )}
                      </Show>
                    )
                  }}
                </For>
              </div>
            )
          }}
        </For>
      </div>
    )
  }

  const renderGroupControls = (
    group: 'pinned' | 'normal',
    sortBy: () => NoteSortBy,
    onSortChange: (sort: NoteSortBy) => void,
    count: () => number,
  ) => (
    <Show when={!props.isReadOnly}>
      <div class="flex items-center gap-1.5">
        <SortSelectMenu
          label={
            group === 'pinned'
              ? 'Pinned cards sort order'
              : 'Normal cards sort order'
          }
          value={sortBy()}
          onChange={onSortChange}
        />

        <button
          type="button"
          disabled={count() <= 1}
          onClick={() => props.onOpenSortModal(group)}
          title="Edit sort order"
          aria-label="Edit sort order"
          class="inline-flex items-center justify-center rounded-lg border border-th-border bg-th-surface p-1.5 text-th-text-muted transition-colors hover:bg-th-surface-hover hover:text-th-text disabled:cursor-not-allowed disabled:opacity-45"
        >
          <ArrowUpDown class="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </Show>
  )

  const hasPinned = () => props.pinnedChains.length > 0
  const isEmpty = () =>
    props.pinnedChains.length === 0 && props.normalChains.length === 0

  return (
    <div ref={containerEl}>
      <Show
        when={!isEmpty()}
        fallback={
          <div class="px-6 py-16 text-center">
            <p class="text-sm text-th-text-muted">
              No cards match the current filter.
            </p>
          </div>
        }
      >
        <div class="space-y-6 px-3 pt-3 pb-24 md:px-4 md:pt-5 md:pb-24">
          <Show when={hasPinned()}>
            <section aria-label="Pinned cards">
              <div
                class={`mb-3 flex flex-wrap items-center justify-between gap-2 ${
                  props.layoutMode === 'single' ? 'mx-auto max-w-3xl' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => setIsPinnedCollapsed((v) => !v)}
                  aria-expanded={!isPinnedCollapsed()}
                  class="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs font-semibold tracking-wider text-th-warning-text uppercase transition-colors hover:bg-th-hover-tint"
                >
                  {isPinnedCollapsed() ? (
                    <ChevronRight class="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown class="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <Pin
                    class="h-3.5 w-3.5 fill-th-warning text-th-warning"
                    aria-hidden="true"
                  />
                  <span>Pinned ({props.pinnedChains.length})</span>
                </button>

                {renderGroupControls(
                  'pinned',
                  () => props.pinnedSortBy,
                  props.onPinnedSortByChange,
                  () => props.pinnedChains.length,
                )}
              </div>

              <Show when={!isPinnedCollapsed()}>
                {renderChainGrid(pinnedColumns, () => props.pinnedChains)}
              </Show>
            </section>
          </Show>

          <Show when={props.normalChains.length > 0}>
            <section
              aria-label="Normal cards"
              class={hasPinned() ? 'border-t border-th-border/80 pt-5' : ''}
            >
              <div
                class={`mb-3 flex flex-wrap items-center justify-between gap-2 ${
                  props.layoutMode === 'single' ? 'mx-auto max-w-3xl' : ''
                }`}
              >
                <Show
                  when={hasPinned()}
                  fallback={
                    <span class="px-1 text-xs font-medium text-th-text-muted">
                      {props.normalChains.length === 1
                        ? '1 card'
                        : `${props.normalChains.length} cards`}
                    </span>
                  }
                >
                  <button
                    type="button"
                    onClick={() => setIsNormalCollapsed((v) => !v)}
                    aria-expanded={!isNormalCollapsed()}
                    class="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs font-semibold tracking-wider text-th-text-muted uppercase transition-colors hover:bg-th-hover-tint"
                  >
                    {isNormalCollapsed() ? (
                      <ChevronRight class="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown class="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Other ({props.normalChains.length})</span>
                  </button>
                </Show>

                {renderGroupControls(
                  'normal',
                  () => props.normalSortBy,
                  props.onNormalSortByChange,
                  () => props.normalChains.length,
                )}
              </div>

              <Show when={!hasPinned() || !isNormalCollapsed()}>
                {renderChainGrid(normalColumns, visibleNormalChains)}
                <Show when={hasMoreNormal()}>
                  <div
                    ref={loadMoreSentinelEl}
                    class="mt-4 flex justify-center py-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        isAppending = true
                        setVisibleNormalCount((prev) =>
                          getNextVisibleCount(
                            prev,
                            props.normalChains.length,
                            columnCount(),
                          ),
                        )
                      }}
                      class="rounded-lg border border-th-border bg-th-surface px-3 py-1.5 text-xs font-medium text-th-text-muted transition-colors hover:bg-th-surface-hover hover:text-th-text"
                    >
                      Show more ({remainingNormalCount()} remaining)
                    </button>
                  </div>
                </Show>
              </Show>
            </section>
          </Show>
        </div>
      </Show>
    </div>
  )
}
