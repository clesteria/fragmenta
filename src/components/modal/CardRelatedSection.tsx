import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onSettled,
} from 'solid-js'
import { Pin } from '@lucide/solid'
import {
  isEditableTarget,
  isInteractiveElementTarget,
  useInfiniteScroll,
} from '../../hooks'
import { defaultModalStack } from '../../hooks/modalStack'
import type { Note, NoteChain, RelatedNote } from '../../types'
import { MarkdownRenderer } from '../MarkdownRenderer'
import { getCardColorClass } from '../cardColors'
import {
  computeScrollTopWithMargin,
  distributeChainsToColumns,
  sameStringArray,
} from '../masonry/masonryLayout'
import {
  dispatchRelatedCardsKey,
  moveRelatedCursorId,
} from './focusCursorUtils'

const RELATED_INITIAL_VISIBLE_COUNT = 12
const RELATED_LOAD_MORE_COUNT = 12
const RELATED_ROOT_MARGIN = '240px 0px'
const SM_BREAKPOINT_QUERY = '(min-width: 640px)'
const RELATED_COLUMN_GAP_PX = 10

interface CardRelatedSectionProps {
  relatedNotes: RelatedNote[]
  /** フォーカス対象カード切替時に表示件数とスクロール位置を初期化するためのキー */
  resetKey?: string
  /** ドロワーが操作可能な状態か（false時はキー操作を受け付けずカーソルを初期化する） */
  isActive?: boolean
  onSelectNote: (note: Note) => void
}

/**
 * フォーカスビューの引き出しモーダル内に表示する「関連する付箋（2ホップ関連）」一覧。
 * 2列メイソンリー（狭幅1列）＋内部スクロールコンテナ基準の段階読み込みで描画する。
 */
export function CardRelatedSection(props: CardRelatedSectionProps) {
  const [scrollContainerEl, setScrollContainerEl] = createSignal<
    HTMLDivElement | undefined
  >(undefined)
  const [sentinelEl, setSentinelEl] = createSignal<HTMLDivElement | undefined>(
    undefined,
  )
  const [isTwoColumn, setIsTwoColumn] = createSignal(
    typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.(SM_BREAKPOINT_QUERY).matches),
  )
  const [visibleCount, setVisibleCount] = createSignal(
    RELATED_INITIAL_VISIBLE_COUNT,
  )
  const [cursorId, setCursorId] = createSignal<string | null>(null)
  const itemEls = new Map<string, HTMLElement>()

  onSettled(() => {
    const media = window.matchMedia?.(SM_BREAKPOINT_QUERY)
    if (!media) return
    setIsTwoColumn(media.matches)
    const handleChange = (e: MediaQueryListEvent) => {
      setIsTwoColumn(e.matches)
    }
    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  })

  // フォーカス対象カードが切り替わったら表示件数・スクロール位置・カーソルを初期化
  let hasPrevResetKey = false
  let prevResetKey: string | undefined
  createEffect(
    () => props.resetKey,
    (nextKey) => {
      if (!hasPrevResetKey) {
        hasPrevResetKey = true
        prevResetKey = nextKey
        return
      }
      if (nextKey === prevResetKey) return
      prevResetKey = nextKey
      setVisibleCount(RELATED_INITIAL_VISIBLE_COUNT)
      setCursorId(null)
      const container = scrollContainerEl()
      if (container) {
        container.scrollTop = 0
      }
    },
  )

  // ドロワーが閉じた／非アクティブになった際や関連0件時はカーソルを初期化
  createEffect(
    () => props.isActive === false || props.relatedNotes.length === 0,
    (shouldClear) => {
      if (shouldClear) {
        setCursorId(null)
      }
    },
  )

  const columnCount = createMemo(() => (isTwoColumn() ? 2 : 1))
  const visibleItems = createMemo(() =>
    props.relatedNotes.slice(0, visibleCount()),
  )
  const hasMore = createMemo(() => visibleCount() < props.relatedNotes.length)
  const remainingCount = createMemo(() =>
    Math.max(0, props.relatedNotes.length - visibleItems().length),
  )

  const appendNextBatch = () => {
    if (!hasMore()) return
    setVisibleCount((prev) =>
      Math.min(props.relatedNotes.length, prev + RELATED_LOAD_MORE_COUNT),
    )
  }

  useInfiniteScroll({
    hasMore,
    onLoadMore: appendNextBatch,
    sentinel: sentinelEl,
    root: scrollContainerEl,
    rootMargin: RELATED_ROOT_MARGIN,
    onFallbackLoadAll: () => setVisibleCount(props.relatedNotes.length),
    version: () => `${visibleCount()}:${columnCount()}`,
  })

  const emptyHeights = new Map<string, number>()

  const columns = createMemo(() => {
    const chains: NoteChain[] = visibleItems().map((item) => [item.note])
    return distributeChainsToColumns(
      chains,
      columnCount(),
      emptyHeights,
      RELATED_COLUMN_GAP_PX,
    )
  })

  const columnIndices = createMemo(() =>
    Array.from({ length: columnCount() }, (_, i) => i),
  )

  const relatedById = createMemo(() => {
    const map = new Map<string, RelatedNote>()
    for (const item of visibleItems()) {
      map.set(item.note.id, item)
    }
    return map
  })

  const scrollCursorItemIntoView = (id: string) => {
    const container = scrollContainerEl()
    const el = itemEls.get(id)
    if (!container || !el) return

    const containerRect = container.getBoundingClientRect()
    const elRect = el.getBoundingClientRect()
    const nextTop = computeScrollTopWithMargin(
      elRect.top,
      elRect.height,
      containerRect.top,
      container.clientHeight,
      container.scrollTop,
      container.scrollHeight,
    )
    if (nextTop !== null) {
      container.scrollTop = nextTop
    }
  }

  onSettled(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (props.isActive === false) return
      if (props.relatedNotes.length === 0) return
      if (defaultModalStack.size() > 1) return

      const cmd = dispatchRelatedCardsKey({
        key: e.key,
        isComposing: e.isComposing,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        isEditableTarget: isEditableTarget(e.target),
        isInteractiveTarget: isInteractiveElementTarget(e.target),
      })
      if (!cmd) return

      if (cmd.type === 'moveCursor') {
        const colIds = columns().map((col) => col.map((chain) => chain[0].id))
        const nextId = moveRelatedCursorId(colIds, cursorId(), cmd.direction)
        if (!nextId) return
        e.preventDefault()
        setCursorId(nextId)
        requestAnimationFrame(() => scrollCursorItemIntoView(nextId))
        return
      }

      if (cmd.type === 'confirm') {
        const activeId = cursorId()
        if (!activeId) return
        const target = relatedById().get(activeId)
        if (!target) return
        e.preventDefault()
        props.onSelectNote(target.note)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  })

  return (
    <Show when={props.relatedNotes.length > 0}>
      <div
        ref={setScrollContainerEl}
        data-testid="related-cards-scroll"
        class="min-h-0 flex-1 overflow-y-auto overscroll-contain pt-1 pr-1 pb-1 sm:max-h-[60vh]"
      >
        <div
          class="grid items-start gap-2.5"
          style={{
            'grid-template-columns': `repeat(${columnCount()}, minmax(0, 1fr))`,
          }}
        >
          <For each={columnIndices()}>
            {(colIdx) => {
              const colIds = createMemo(
                () => (columns()[colIdx] ?? []).map((c) => c[0].id),
                { equals: sameStringArray },
              )
              return (
                <div
                  data-testid="related-masonry-column"
                  class="flex flex-col gap-2.5"
                >
                  <For each={colIds()}>
                    {(id) => {
                      const item = createMemo(() => relatedById().get(id))
                      return (
                        <Show when={item()}>
                          {(resolved) => {
                            const sharedIdSet = createMemo(
                              () =>
                                new Set(resolved().sharedTags.map((t) => t.id)),
                            )
                            const isFocused = createMemo(
                              () => cursorId() === id,
                            )
                            let registeredEl: HTMLElement | null = null
                            onCleanup(() => {
                              if (
                                registeredEl !== null &&
                                itemEls.get(id) === registeredEl
                              ) {
                                itemEls.delete(id)
                              }
                            })
                            return (
                              <div
                                ref={(el) => {
                                  registeredEl = el
                                  itemEls.set(id, el)
                                }}
                                class="relative flex"
                              >
                                <Show when={isFocused()}>
                                  <span
                                    aria-hidden="true"
                                    class="note-cursor-beam pointer-events-none absolute -inset-0.5 rounded-sm"
                                  />
                                </Show>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    props.onSelectNote(resolved().note)
                                  }}
                                  class={[
                                    'relative z-10 flex w-full flex-col items-stretch justify-start rounded-sm border p-2.5 text-left shadow-lg transition-all hover:shadow-xl hover:ring-1 hover:ring-th-accent/70 hover:brightness-[0.98] dark:hover:brightness-110',
                                    getCardColorClass(resolved().note.color),
                                  ]}
                                >
                                  <Show
                                    when={
                                      resolved().note.is_pinned ||
                                      resolved().note.tags.length > 0
                                    }
                                  >
                                    <div class="flex flex-wrap items-center gap-1 px-1 pb-2">
                                      <Show when={resolved().note.is_pinned}>
                                        <span class="mr-0.5 inline-flex shrink-0 items-center">
                                          <Pin
                                            class="h-3.5 w-3.5 fill-th-warning text-th-warning"
                                            aria-hidden="true"
                                          />
                                        </span>
                                      </Show>
                                      <For each={resolved().note.tags}>
                                        {(t) => (
                                          <span
                                            class={[
                                              'rounded-full border px-2 py-0.5 text-2xs',
                                              sharedIdSet().has(t.id)
                                                ? 'border-th-border bg-th-subbar font-medium text-th-text'
                                                : 'border-dashed border-th-border bg-transparent font-normal text-th-text-muted',
                                            ]}
                                          >
                                            {t.name}
                                          </span>
                                        )}
                                      </For>
                                    </div>
                                  </Show>

                                  <Show when={resolved().note.content}>
                                    <div class="markdown-body line-clamp-6 px-1 py-0.5 text-th-text">
                                      <MarkdownRenderer
                                        content={resolved().note.content}
                                        disableLinkTabFocus={true}
                                      />
                                    </div>
                                  </Show>
                                </button>
                              </div>
                            )
                          }}
                        </Show>
                      )
                    }}
                  </For>
                </div>
              )
            }}
          </For>
        </div>

        <Show when={hasMore()}>
          <div ref={setSentinelEl} class="mt-3 flex justify-center py-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                appendNextBatch()
              }}
              class="rounded-lg border border-th-border bg-th-surface px-3 py-1.5 text-xs font-medium text-th-text-muted transition-colors hover:bg-th-surface-hover hover:text-th-text"
            >
              Show more ({remainingCount()} remaining)
            </button>
          </div>
        </Show>
      </div>
    </Show>
  )
}
