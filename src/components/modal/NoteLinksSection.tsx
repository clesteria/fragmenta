import { For, Show } from 'solid-js'
import { ArrowLeft, ArrowRight, Link2, Plus, Search, X } from 'lucide-solid'
import { getNoteSummary } from '../../domain'
import type { Note } from '../../types'
import { getNoteColorClass } from '../noteColors'

interface NoteLinksSectionProps {
  prevNotes: Note[]
  nextNotes: Note[]
  nextCandidates: Note[]
  nextSearch: string
  isSaving: boolean
  onNextSearchChange: (value: string) => void
  onSelectNote: (note: Note) => void
  onCreateNextNote: () => void
  onAddNextNote: (nextId: string) => void
  onRemoveNextNote: (nextId: string) => void
}

/**
 * 付箋作成・編集モーダル枠内の「つながる付箋」操作・一覧エリア。
 */
export function NoteLinksSection(props: NoteLinksSectionProps) {
  return (
    <div>
      <div class="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-th-text-muted">
        <Link2 class="h-3.5 w-3.5 text-th-accent" aria-hidden="true" />
        <span>連結</span>
      </div>

      <Show when={props.prevNotes.length > 0 || props.nextNotes.length > 0}>
        <div class="mb-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <For each={props.prevNotes}>
            {(prev) => (
              <button
                type="button"
                title="前の付箋へ移動"
                onClick={() => props.onSelectNote(prev)}
                class={`flex items-start gap-2 rounded-sm border p-2.5 text-left text-xs shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-sm ${getNoteColorClass(
                  prev.color,
                )}`}
              >
                <span class="mt-0.5 inline-flex shrink-0 items-center rounded-md bg-black/8 px-1.5 py-0.5 text-3xs font-semibold text-th-text-muted dark:bg-th-surface/10">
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
                class={`flex items-start gap-2 rounded-sm border p-2.5 text-xs shadow-xs ${getNoteColorClass(
                  next.color,
                )}`}
              >
                <span class="mt-0.5 inline-flex shrink-0 items-center rounded-md bg-th-warning-soft px-1.5 py-0.5 text-3xs font-semibold text-th-warning-text">
                  <ArrowRight class="h-3 w-3" aria-hidden="true" />
                </span>
                <button
                  type="button"
                  title="次の付箋へ移動"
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
                  title="連結を解除"
                  aria-label="連結を解除"
                  class="shrink-0 rounded p-0.5 text-th-text-muted hover:bg-black/10 hover:text-th-text dark:hover:bg-th-surface/10"
                >
                  <X class="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </For>
        </div>
      </Show>

      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <button
          type="button"
          disabled={props.isSaving}
          onClick={() => props.onCreateNextNote()}
          class="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-th-accent px-3 py-1.5 text-xs font-semibold text-th-on-accent shadow-xs transition-colors hover:bg-th-accent-hover disabled:opacity-45"
        >
          <Plus class="h-3.5 w-3.5" aria-hidden="true" />
          <span>連結先作成</span>
        </button>

        <span
          aria-hidden="true"
          class="hidden h-5 w-px shrink-0 bg-black/10 sm:block dark:bg-th-surface/10"
        />

        <div class="relative min-w-0 flex-1">
          <div class="flex items-center gap-1.5 rounded-lg border border-th-border bg-th-surface/80 px-2.5 py-1.5">
            <Search
              class="h-3.5 w-3.5 shrink-0 text-th-text-subtle"
              aria-hidden="true"
            />
            <input
              type="text"
              value={props.nextSearch}
              onInput={(e) => props.onNextSearchChange(e.currentTarget.value)}
              placeholder="既存の付箋を検索して連結..."
              class="w-full bg-transparent text-base text-th-text placeholder:text-th-text-subtle focus:outline-none md:text-xs"
            />
            <Show when={props.nextSearch}>
              <button
                type="button"
                onClick={() => props.onNextSearchChange('')}
                aria-label="検索をクリア"
                class="rounded p-0.5 text-th-text-subtle hover:text-th-text"
              >
                <X class="h-3 w-3" aria-hidden="true" />
              </button>
            </Show>
          </div>

          <Show when={props.nextSearch.trim().length > 0}>
            <div class="absolute right-0 bottom-full left-0 z-20 mb-1 max-h-48 overflow-y-auto rounded-xl border border-th-border bg-th-surface py-1 shadow-xl">
              <Show
                when={props.nextCandidates.length > 0}
                fallback={
                  <div class="px-3 py-2 text-xs text-th-text-subtle">
                    該当する付箋はありません
                  </div>
                }
              >
                <For each={props.nextCandidates.slice(0, 8)}>
                  {(c) => (
                    <button
                      type="button"
                      onClick={() => {
                        props.onAddNextNote(c.id)
                        props.onNextSearchChange('')
                      }}
                      class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-th-text hover:bg-th-accent-soft"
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
    </div>
  )
}
