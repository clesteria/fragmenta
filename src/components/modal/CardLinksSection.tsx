import { createMemo, For, Show } from 'solid-js'
import { ArrowLeft, ArrowRight, Plus, Search, X } from '@lucide/solid'
import { getNoteSummary } from '../../domain'
import { useSuggestionNavigation } from '../../hooks'
import type { Note } from '../../types'
import { getCardColorClass } from '../cardColors'

interface CardLinksSectionProps {
  prevNotes: Note[]
  nextNotes: Note[]
  nextCandidates: Note[]
  nextSearch: string
  onNextSearchChange: (value: string) => void
  onSelectNote: (note: Note) => void
  onAddNextNote: (nextId: string) => void
  onRemoveNextNote: (nextId: string) => void
}

/**
 * 付箋作成・編集モーダル枠内の「つながる付箋」操作・一覧エリア。
 */
export function CardLinksSection(props: CardLinksSectionProps) {
  const visibleCandidates = createMemo(() =>
    props.nextSearch.trim().length > 0 ? props.nextCandidates.slice(0, 8) : [],
  )

  const handleSelectCandidate = (candidate: Note) => {
    props.onAddNextNote(candidate.id)
    props.onNextSearchChange('')
  }

  const { activeIndex, resetHighlight, setItemRef, handleKeyDown } =
    useSuggestionNavigation({
      items: visibleCandidates,
      onSelect: handleSelectCandidate,
    })

  return (
    <div class="space-y-2.5">
      <div class="flex items-center gap-2.5">
        <span class="w-7 shrink-0 text-xs font-semibold text-th-text-muted">
          Chain
        </span>
        <div class="relative min-w-0 flex-1">
          <div class="flex items-center gap-1.5 rounded-lg border border-th-border bg-th-surface/80 px-2.5 py-1.5">
            <Search
              class="h-3.5 w-3.5 shrink-0 text-th-text-subtle"
              aria-hidden="true"
            />
            <input
              type="text"
              value={props.nextSearch}
              onInput={(e) => {
                resetHighlight()
                props.onNextSearchChange(e.currentTarget.value)
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search existing cards to link..."
              class="min-w-0 flex-1 bg-transparent text-base text-th-text placeholder:text-th-text-subtle focus:outline-none md:text-xs"
            />
            <Show when={props.nextSearch}>
              <button
                type="button"
                onClick={() => props.onNextSearchChange('')}
                aria-label="Clear search"
                class="rounded p-0.5 text-th-text-subtle hover:text-th-text"
              >
                <X class="h-3 w-3" aria-hidden="true" />
              </button>
            </Show>
          </div>

          <Show when={props.nextSearch.trim().length > 0}>
            <div class="absolute right-0 bottom-full left-0 z-20 mb-1 max-h-48 overflow-y-auto rounded-xl border border-th-border bg-th-surface py-1 shadow-xl">
              <Show
                when={visibleCandidates().length > 0}
                fallback={
                  <div class="px-3 py-2 text-xs text-th-text-subtle">
                    No matching cards
                  </div>
                }
              >
                <For each={visibleCandidates()}>
                  {(c, index) => (
                    <button
                      ref={(el) => setItemRef(index(), el)}
                      type="button"
                      onClick={() => handleSelectCandidate(c)}
                      class={[
                        'flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors hover:bg-th-accent-soft',
                        activeIndex() === index()
                          ? 'bg-th-accent-soft font-medium text-th-accent-text'
                          : 'text-th-text',
                      ]}
                    >
                      <Plus
                        class="h-3 w-3 shrink-0 text-th-accent"
                        aria-hidden="true"
                      />
                      <span class="truncate">
                        {getNoteSummary(c.content, 48) || c.id}
                      </span>
                    </button>
                  )}
                </For>
              </Show>
            </div>
          </Show>
        </div>
      </div>

      <Show when={props.prevNotes.length > 0 || props.nextNotes.length > 0}>
        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <For each={props.prevNotes}>
            {(prev) => (
              <button
                type="button"
                title="Go to previous card"
                onClick={() => props.onSelectNote(prev)}
                class={[
                  'flex items-start gap-2 rounded-sm border p-2.5 text-left text-xs shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-sm',
                  getCardColorClass(prev.color),
                ]}
              >
                <span class="mt-0.5 inline-flex shrink-0 items-center rounded-md bg-th-hover-tint px-1.5 py-0.5 text-3xs font-semibold text-th-text-muted">
                  <ArrowLeft class="h-3 w-3" aria-hidden="true" />
                </span>
                <p class="line-clamp-2 min-w-0 flex-1 text-th-text">
                  {getNoteSummary(prev.content, 60) || prev.id}
                </p>
              </button>
            )}
          </For>

          <For each={props.nextNotes}>
            {(next) => (
              <div
                class={[
                  'flex items-start gap-2 rounded-sm border p-2.5 text-xs shadow-xs',
                  getCardColorClass(next.color),
                ]}
              >
                <span class="mt-0.5 inline-flex shrink-0 items-center rounded-md bg-th-warning-soft px-1.5 py-0.5 text-3xs font-semibold text-th-warning-text">
                  <ArrowRight class="h-3 w-3" aria-hidden="true" />
                </span>
                <button
                  type="button"
                  title="Go to next card"
                  onClick={() => props.onSelectNote(next)}
                  class="min-w-0 flex-1 text-left hover:underline"
                >
                  <p class="line-clamp-2 text-th-text">
                    {getNoteSummary(next.content, 60) || next.id}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => props.onRemoveNextNote(next.id)}
                  title="Unlink chain"
                  aria-label="Unlink chain"
                  class="shrink-0 rounded p-0.5 text-th-text-muted hover:bg-th-hover-tint hover:text-th-text"
                >
                  <X class="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  )
}
