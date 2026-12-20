import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  on,
  onCleanup,
  onMount,
} from 'solid-js'
import { Pin } from 'lucide-solid'
import { useInfiniteScroll } from '../../hooks'
import type { Note, NoteChain, RelatedNote } from '../../types'
import { MarkdownRenderer } from '../MarkdownRenderer'
import { getCardColorClass } from '../cardColors'
import {
  distributeChainsToColumns,
  sameStringArray,
} from '../masonry/masonryLayout'

export const RELATED_INITIAL_VISIBLE_COUNT = 12
export const RELATED_LOAD_MORE_COUNT = 12
const RELATED_ROOT_MARGIN = '240px 0px'
const SM_BREAKPOINT_QUERY = '(min-width: 640px)'
const RELATED_COLUMN_GAP_PX = 10

interface CardRelatedSectionProps {
  relatedNotes: RelatedNote[]
  /** フォーカス対象カード切替時に表示件数とスクロール位置を初期化するためのキー */
  resetKey?: string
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

  onMount(() => {
    const media = window.matchMedia?.(SM_BREAKPOINT_QUERY)
    if (!media) return
    setIsTwoColumn(media.matches)
    const handleChange = (e: MediaQueryListEvent) => {
      setIsTwoColumn(e.matches)
    }
    media.addEventListener('change', handleChange)
    onCleanup(() => media.removeEventListener('change', handleChange))
  })

  // フォーカス対象カードが切り替わったら表示件数とスクロール位置を初期化
  createEffect(
    on(
      () => props.resetKey,
      () => {
        setVisibleCount(RELATED_INITIAL_VISIBLE_COUNT)
        const container = scrollContainerEl()
        if (container) {
          container.scrollTop = 0
        }
      },
      { defer: true },
    ),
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
                undefined,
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
                                new Set(
                                  resolved().sharedTags.map((t) => t.id),
                                ),
                            )
                            return (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  props.onSelectNote(resolved().note)
                                }}
                                class={`flex flex-col items-stretch justify-start rounded-sm border p-2.5 text-left shadow-lg transition-all hover:shadow-xl hover:ring-1 hover:ring-th-accent/70 hover:brightness-[0.98] dark:hover:brightness-110 ${getCardColorClass(
                                  resolved().note.color,
                                )}`}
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
                                          class={`rounded-full border px-2 py-0.5 text-2xs ${
                                            sharedIdSet().has(t.id)
                                              ? 'border-th-border bg-th-subbar font-medium text-th-text'
                                              : 'border-dashed border-th-border bg-transparent font-normal text-th-text-muted'
                                          }`}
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
