import { For, Show } from 'solid-js'
import { Pin } from 'lucide-solid'
import type { Note, RelatedNote } from '../../types'
import { MarkdownRenderer } from '../MarkdownRenderer'
import { getCardColorClass } from '../cardColors'

interface CardRelatedSectionProps {
  relatedNotes: RelatedNote[]
  onSelectNote: (note: Note) => void
}

/**
 * フォーカスビューの引き出しモーダル内に表示する「関連する付箋（2ホップ関連）」一覧。
 */
export function CardRelatedSection(props: CardRelatedSectionProps) {
  return (
    <Show when={props.relatedNotes.length > 0}>
      <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain pt-1 pr-1 pb-1 sm:max-h-[60vh]">
        <div class="grid grid-cols-1 items-start gap-2.5 sm:grid-cols-2">
          <For each={props.relatedNotes}>
            {(item) => {
              const sharedIdSet = () =>
                new Set(item.sharedTags.map((t) => t.id))
              return (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    props.onSelectNote(item.note)
                  }}
                  class={`flex flex-col items-stretch justify-start rounded-sm border p-2.5 text-left shadow-lg transition-all hover:shadow-xl hover:ring-1 hover:ring-th-accent/70 hover:brightness-[0.98] dark:hover:brightness-110 ${getCardColorClass(
                    item.note.color,
                  )}`}
                >
                  <Show when={item.note.is_pinned || item.note.tags.length > 0}>
                    <div class="flex flex-wrap items-center gap-1 px-1 pb-2">
                      <Show when={item.note.is_pinned}>
                        <span class="mr-0.5 inline-flex shrink-0 items-center">
                          <Pin
                            class="h-3.5 w-3.5 fill-th-warning text-th-warning"
                            aria-hidden="true"
                          />
                        </span>
                      </Show>
                      <For each={item.note.tags}>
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

                  <Show when={item.note.content}>
                    <div class="markdown-body line-clamp-6 px-1 py-0.5 text-th-text">
                      <MarkdownRenderer
                        content={item.note.content}
                        disableLinkTabFocus={true}
                      />
                    </div>
                  </Show>
                </button>
              )
            }}
          </For>
        </div>
      </div>
    </Show>
  )
}
