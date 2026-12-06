import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { ArrowUpDown, Check, ChevronDown, ChevronRight, Pin } from 'lucide-react'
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
import { NoteChainUnit } from './NoteChainUnit'

interface MasonryGridProps {
  pinnedChains: NoteChain[]
  normalChains: NoteChain[]
  layoutMode: LayoutMode
  pinnedSortBy: NoteSortBy
  normalSortBy: NoteSortBy
  onPinnedSortByChange: (sort: NoteSortBy) => void
  onNormalSortByChange: (sort: NoteSortBy) => void
  onOpenSortModal: (group: 'pinned' | 'normal') => void
  onNoteClick: (note: Note) => void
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
}

const SORT_OPTIONS: Array<{ value: NoteSortBy; label: string }> = [
  { value: 'custom', label: '任意' },
  { value: 'updated_at_desc', label: '更新日時（新しい順）' },
  { value: 'updated_at_asc', label: '更新日時（古い順）' },
  { value: 'created_at_desc', label: '作成日時（新しい順）' },
  { value: 'created_at_asc', label: '作成日時（古い順）' },
]

interface SortSelectMenuProps {
  label: string
  value: NoteSortBy
  onChange: (sort: NoteSortBy) => void
}

function SortSelectMenu({ label, value, onChange }: SortSelectMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useDismissableLayer({
    isOpen,
    onDismiss: () => setIsOpen(false),
    containerRef,
  })

  const currentOption =
    SORT_OPTIONS.find((opt) => opt.value === value) ?? SORT_OPTIONS[1]

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={label}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1 text-xs font-medium text-[var(--th-text)] transition-colors hover:bg-[var(--th-surface-hover)]"
      >
        <span>{currentOption.label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--th-text-muted)] transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label={label}
          className={`absolute top-full right-0 z-30 mt-1.5 w-48 ${MENU_SURFACE_CLASS} p-1.5`}
        >
          <div className="space-y-0.5">
            {SORT_OPTIONS.map((opt) => {
              const isSelected = opt.value === value
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => {
                    onChange(opt.value)
                    setIsOpen(false)
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                    isSelected
                      ? 'bg-[var(--th-accent-soft)] font-semibold text-[var(--th-accent-text)]'
                      : 'text-[var(--th-text)] hover:bg-[var(--th-surface-hover)]'
                  }`}
                >
                  <span>{opt.label}</span>
                  {isSelected && (
                    <Check
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function getColumnCount(width: number): number {
  if (width >= 1280) return 4
  if (width >= 920) return 3
  if (width >= 580) return 2
  return 1
}

export interface MasonryGridHandle {
  getSpatialItems: () => SpatialItem[]
  scrollItemIntoView: (noteId: string) => void
  prefetchMoreNormal: () => boolean
}

export const MasonryGrid = forwardRef<MasonryGridHandle, MasonryGridProps>(
  function MasonryGrid(
    {
      pinnedChains,
      normalChains,
      layoutMode,
      pinnedSortBy,
      normalSortBy,
      onPinnedSortByChange,
      onNormalSortByChange,
      onOpenSortModal,
      onNoteClick,
      onTagClick,
      loadImageBlob,
      onImageClick,
      isReadOnly = false,
      selectedNoteIds,
      focusedNoteId = null,
      linkedNoteIds,
      listResetKey,
      showNoteDate,
      noteDateFormat,
    },
    ref,
  ) {
  const containerRef = useRef<HTMLDivElement>(null)
  const loadMoreSentinelRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const itemRefCallbacksRef = useRef<
    Map<string, (el: HTMLDivElement | null) => void>
  >(new Map())
  const elToIdRef = useRef<WeakMap<Element, string>>(new WeakMap())
  const itemResizeObserverRef = useRef<ResizeObserver | null>(null)
  const prevRectsRef = useRef<Map<string, { left: number; top: number }>>(
    new Map(),
  )
  const hasRenderedOnceRef = useRef(false)
  const skipNextFlipRef = useRef(false)
  const isAppendingRef = useRef(false)
  const initialColumns =
    typeof window !== 'undefined' ? getColumnCount(window.innerWidth) : 3
  const initialColumnsRef = useRef(initialColumns)
  const isColumnConfirmedRef = useRef(false)
  const [responsiveColumns, setResponsiveColumns] = useState(initialColumns)
  const [itemHeights, setItemHeights] = useState<Map<string, number>>(
    () => new Map(),
  )
  const itemHeightsRef = useRef(itemHeights)
  itemHeightsRef.current = itemHeights
  const pinnedChainIdsRef = useRef<Set<string>>(new Set())
  pinnedChainIdsRef.current = useMemo(
    () => new Set(pinnedChains.map((chain) => chain[0].id)),
    [pinnedChains],
  )
  const [isPinnedCollapsed, setIsPinnedCollapsed] = useState(false)
  const [isNormalCollapsed, setIsNormalCollapsed] = useState(false)

  const columnCount = layoutMode === 'single' ? 1 : responsiveColumns
  const [visibleNormalCount, setVisibleNormalCount] = useState(() =>
    getInitialVisibleCount(columnCount),
  )

  useEffect(() => {
    isAppendingRef.current = false
    setVisibleNormalCount(getInitialVisibleCount(columnCount))
    // listResetKey または並び順が変わった時のみ初期件数へリセットする
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listResetKey, normalSortBy])

  useEffect(() => {
    const minVisible = getInitialVisibleCount(columnCount)
    setVisibleNormalCount((prev) => (prev < minVisible ? minVisible : prev))
  }, [columnCount])

  const visibleNormalChains = useMemo(
    () => normalChains.slice(0, visibleNormalCount),
    [normalChains, visibleNormalCount],
  )
  const hasMoreNormal = visibleNormalCount < normalChains.length

  const appendNextNormalBatch = useCallback(() => {
    if (!hasMoreNormal || (pinnedChains.length > 0 && isNormalCollapsed)) {
      return false
    }
    isAppendingRef.current = true
    setVisibleNormalCount((prev) =>
      getNextVisibleCount(prev, normalChains.length, columnCount),
    )
    return true
  }, [
    hasMoreNormal,
    pinnedChains.length,
    isNormalCollapsed,
    normalChains.length,
    columnCount,
  ])

  useImperativeHandle(
    ref,
    () => ({
      getSpatialItems() {
        const items: SpatialItem[] = []
        for (const [id, el] of itemRefs.current.entries()) {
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
            section: pinnedChainIdsRef.current.has(id) ? 'pinned' : 'normal',
          })
        }
        return items
      },
      scrollItemIntoView(noteId: string) {
        const el = itemRefs.current.get(noteId)
        if (!el) return
        const scrollContainer =
          containerRef.current?.closest('.notes-scroll-container') ?? null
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
    }),
    [appendNextNormalBatch],
  )
  const remainingNormalCount = Math.max(
    0,
    normalChains.length - visibleNormalChains.length,
  )

  const allChains = useMemo(
    () => [...pinnedChains, ...visibleNormalChains],
    [pinnedChains, visibleNormalChains],
  )
  const pinnedColumns = useMemo(
    () => distributeChainsToColumns(pinnedChains, columnCount, itemHeights),
    [pinnedChains, columnCount, itemHeights],
  )
  const normalColumns = useMemo(
    () =>
      distributeChainsToColumns(visibleNormalChains, columnCount, itemHeights),
    [visibleNormalChains, columnCount, itemHeights],
  )

  useEffect(() => {
    if (!hasMoreNormal || (pinnedChains.length > 0 && isNormalCollapsed)) {
      return
    }
    const sentinel = loadMoreSentinelRef.current
    if (!sentinel) return

    if (typeof IntersectionObserver === 'undefined') {
      setVisibleNormalCount(normalChains.length)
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
    return () => observer.disconnect()
  }, [
    hasMoreNormal,
    visibleNormalCount,
    normalChains.length,
    columnCount,
    pinnedChains.length,
    isNormalCollapsed,
    appendNextNormalBatch,
  ])

  useEffect(() => {
    if (
      !focusedNoteId ||
      !shouldPrefetchNextBatch(
        visibleNormalChains,
        normalChains.length,
        columnCount,
        focusedNoteId,
      )
    ) {
      return
    }
    appendNextNormalBatch()
  }, [
    focusedNoteId,
    visibleNormalChains,
    normalChains.length,
    columnCount,
    appendNextNormalBatch,
  ])

  useLayoutEffect(() => {
    const el = containerRef.current
    if (!el) return

    const updateColumns = (width: number) => {
      setResponsiveColumns(getColumnCount(width))
    }

    const initialMeasured = getColumnCount(el.clientWidth)
    if (initialMeasured === initialColumnsRef.current) {
      isColumnConfirmedRef.current = true
    } else {
      setResponsiveColumns(initialMeasured)
    }

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateColumns(entry.contentRect.width)
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // 画像読み込みや列幅変化に伴うカード高さの変更を監視し、列配置を再計算する
  useLayoutEffect(() => {
    const observer = new ResizeObserver((entries) => {
      let changed = false
      const next = new Map(itemHeightsRef.current)

      for (const entry of entries) {
        const id = elToIdRef.current.get(entry.target)
        if (!id) continue
        const nextHeight =
          entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height
        if (nextHeight <= 0) continue
        const prevHeight = next.get(id)
        if (prevHeight === undefined || Math.abs(prevHeight - nextHeight) >= 1) {
          next.set(id, nextHeight)
          changed = true
        }
      }

      if (changed) {
        setItemHeights(next)
      }
    })

    itemResizeObserverRef.current = observer
    for (const el of itemRefs.current.values()) {
      observer.observe(el)
    }

    return () => {
      observer.disconnect()
      itemResizeObserverRef.current = null
    }
  }, [])

  const prevColumnCountRef = useRef(columnCount)

  // 描画後に未計測アイテムの実測高さを読み取り、初回や新規表示時の概算配置を補正する
  // 列数変更時はカード幅が変わるため全件を再計測する
  useLayoutEffect(() => {
    if (columnCount <= 1) {
      prevColumnCountRef.current = columnCount
      return
    }

    const columnsChanged = prevColumnCountRef.current !== columnCount
    prevColumnCountRef.current = columnCount

    let changed = false
    const next = new Map(itemHeightsRef.current)

    for (const [id, el] of itemRefs.current.entries()) {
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
      skipNextFlipRef.current = true
      setItemHeights(next)
    }
  }, [allChains, columnCount, layoutMode, isPinnedCollapsed, isNormalCollapsed])

  // 絞り込みや列数変更時の位置移動・出現をささやかにアニメーションする（FLIP）
  useLayoutEffect(() => {
    const shouldSkipFlip = skipNextFlipRef.current
    skipNextFlipRef.current = false

    const containerRect = containerRef.current?.getBoundingClientRect()
    const originLeft = containerRect?.left ?? 0
    const originTop = containerRect?.top ?? 0

    const captureRects = () => {
      const rects = new Map<string, { left: number; top: number }>()
      for (const [id, el] of itemRefs.current.entries()) {
        const rect = el.getBoundingClientRect()
        rects.set(id, {
          left: rect.left - originLeft,
          top: rect.top - originTop,
        })
      }
      return rects
    }

    if (layoutMode !== 'single' && !isColumnConfirmedRef.current) {
      isColumnConfirmedRef.current = true
      prevRectsRef.current = captureRects()
      return
    }

    if (shouldSkipFlip) {
      prevRectsRef.current = captureRects()
      return
    }

    const isAppending = isAppendingRef.current
    isAppendingRef.current = false

    const nextRects = captureRects()

    if (
      isAppending ||
      prefersReducedMotion() ||
      !hasRenderedOnceRef.current
    ) {
      prevRectsRef.current = nextRects
      hasRenderedOnceRef.current = true
      return
    }

    const prevRects = prevRectsRef.current
    for (const [id, el] of itemRefs.current.entries()) {
      const rect = nextRects.get(id)
      if (!rect) continue

      const prev = prevRects.get(id)
      if (prev) {
        const dx = prev.left - rect.left
        const dy = prev.top - rect.top
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          el.animate(
            [
              { transform: `translate(${dx}px, ${dy}px)` },
              { transform: 'translate(0, 0)' },
            ],
            {
              duration: 220,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            },
          )
        }
      } else {
        el.animate(
          [
            { opacity: 0, transform: 'translateY(6px) scale(0.985)' },
            { opacity: 1, transform: 'translateY(0) scale(1)' },
          ],
          {
            duration: 200,
            easing: 'ease-out',
          },
        )
      }
    }

    prevRectsRef.current = nextRects
    hasRenderedOnceRef.current = true
  }, [pinnedColumns, normalColumns, layoutMode, isPinnedCollapsed, isNormalCollapsed])

  const setItemRef = useCallback((id: string) => {
    let cb = itemRefCallbacksRef.current.get(id)
    if (!cb) {
      cb = (el: HTMLDivElement | null) => {
        const prevEl = itemRefs.current.get(id)
        if (prevEl && prevEl !== el) {
          itemResizeObserverRef.current?.unobserve(prevEl)
          elToIdRef.current.delete(prevEl)
        }
        if (el) {
          itemRefs.current.set(id, el)
          elToIdRef.current.set(el, id)
          itemResizeObserverRef.current?.observe(el)
        } else {
          itemRefs.current.delete(id)
        }
      }
      itemRefCallbacksRef.current.set(id, cb)
    }
    return cb
  }, [])

  if (pinnedChains.length === 0 && normalChains.length === 0) {
    return (
      <div ref={containerRef} className="px-6 py-16 text-center">
        <p className="text-sm text-[var(--th-text-muted)]">
          条件に一致する付箋がありません。
        </p>
      </div>
    )
  }

  const renderChainGrid = (columns: NoteChain[][]) => {
    return (
      <div
        className={`grid gap-3 md:gap-4 ${
          layoutMode === 'single' ? 'mx-auto max-w-3xl' : ''
        }`}
        style={{
          gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
        }}
      >
        {columns.map((colChains, colIndex) => (
          <div key={colIndex} className="flex flex-col gap-3 md:gap-4">
            {colChains.map((chain) => {
              const id = chain[0].id
              return (
                <div key={id} ref={setItemRef(id)}>
                  <NoteChainUnit
                    chain={chain}
                    onNoteClick={onNoteClick}
                    onTagClick={onTagClick}
                    loadImageBlob={loadImageBlob}
                    onImageClick={onImageClick}
                    isReadOnly={isReadOnly}
                    isSelected={selectedNoteIds?.has(id) ?? false}
                    isFocused={focusedNoteId === id}
                    linkedNoteIds={linkedNoteIds}
                    showNoteDate={showNoteDate}
                    noteDateFormat={noteDateFormat}
                  />
                </div>
              )
            })}
          </div>
        ))}
      </div>
    )
  }

  const renderGroupControls = (
    group: 'pinned' | 'normal',
    sortBy: NoteSortBy,
    onSortChange: (sort: NoteSortBy) => void,
    count: number,
  ) => {
    if (isReadOnly) return null

    return (
      <div className="flex items-center gap-1.5">
        <SortSelectMenu
          label={
            group === 'pinned' ? 'ピン留め付箋の並び順' : '通常付箋の並び順'
          }
          value={sortBy}
          onChange={onSortChange}
        />

        <button
          type="button"
          disabled={count <= 1}
          onClick={() => onOpenSortModal(group)}
          title="並び順を編集"
          aria-label="並び順を編集"
          className="inline-flex items-center justify-center rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] p-1.5 text-[var(--th-text-muted)] transition-colors hover:bg-[var(--th-surface-hover)] hover:text-[var(--th-text)] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    )
  }

  const hasPinned = pinnedChains.length > 0

  return (
    <div
      ref={containerRef}
      className="space-y-6 px-3 pt-3 pb-24 md:px-4 md:pt-5 md:pb-24"
    >
      {/* ピン留めグループ（1件以上ある場合のみ上側に表示） */}
      {hasPinned && (
        <section aria-label="ピン留めされた付箋">
          <div
            className={`mb-3 flex flex-wrap items-center justify-between gap-2 ${
              layoutMode === 'single' ? 'mx-auto max-w-3xl' : ''
            }`}
          >
            <button
              type="button"
              onClick={() => setIsPinnedCollapsed((v) => !v)}
              aria-expanded={!isPinnedCollapsed}
              className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs font-semibold tracking-wider text-[var(--th-warning-text)] uppercase transition-colors hover:bg-black/5 dark:hover:bg-[var(--th-surface)]/5"
            >
              {isPinnedCollapsed ? (
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <Pin
                className="h-3.5 w-3.5 fill-[var(--th-warning)] text-[var(--th-warning)]"
                aria-hidden="true"
              />
              <span>ピン留め（{pinnedChains.length}）</span>
            </button>

            {renderGroupControls(
              'pinned',
              pinnedSortBy,
              onPinnedSortByChange,
              pinnedChains.length,
            )}
          </div>

          {!isPinnedCollapsed && renderChainGrid(pinnedColumns)}
        </section>
      )}

      {/* 通常グループ */}
      {normalChains.length > 0 && (
        <section
          aria-label="通常の付箋"
          className={
            hasPinned ? 'border-t border-[var(--th-border)]/80 pt-5' : ''
          }
        >
          <div
            className={`mb-3 flex flex-wrap items-center justify-between gap-2 ${
              layoutMode === 'single' ? 'mx-auto max-w-3xl' : ''
            }`}
          >
            {hasPinned ? (
              <button
                type="button"
                onClick={() => setIsNormalCollapsed((v) => !v)}
                aria-expanded={!isNormalCollapsed}
                className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs font-semibold tracking-wider text-[var(--th-text-muted)] uppercase transition-colors hover:bg-black/5 dark:hover:bg-[var(--th-surface)]/5"
              >
                {isNormalCollapsed ? (
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>その他（{normalChains.length}）</span>
              </button>
            ) : (
              <span className="px-1 text-xs font-medium text-[var(--th-text-muted)]">
                {normalChains.length}件の付箋
              </span>
            )}

            {renderGroupControls(
              'normal',
              normalSortBy,
              onNormalSortByChange,
              normalChains.length,
            )}
          </div>

          {(!hasPinned || !isNormalCollapsed) && (
            <>
              {renderChainGrid(normalColumns)}
              {hasMoreNormal && (
                <div
                  ref={loadMoreSentinelRef}
                  className="mt-4 flex justify-center py-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      isAppendingRef.current = true
                      setVisibleNormalCount((prev) =>
                        getNextVisibleCount(
                          prev,
                          normalChains.length,
                          columnCount,
                        ),
                      )
                    }}
                    className="rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-3 py-1.5 text-xs font-medium text-[var(--th-text-muted)] transition-colors hover:bg-[var(--th-surface-hover)] hover:text-[var(--th-text)]"
                  >
                    さらに表示（残り {remainingNormalCount} 件）
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  )
})
