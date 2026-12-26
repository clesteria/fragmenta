import { For, Show } from 'solid-js'
import { X } from '@lucide/solid'
import { useSuggestionNavigation } from '../../hooks'
import type { Tag } from '../../types'
import { TagIcon } from '../ui/TagIcon'

interface CardTagEditorProps {
  tagInput: string
  tagSuggestions: Tag[]
  tagNames: string[]
  onTagInputChange: (value: string) => void
  onAddTag: (rawName: string) => void
  onRemoveTag: (name: string) => void
}

/**
 * 付箋詳細モーダルのタグ編集セクション（入力補完・確定済みタグ一覧）。
 */
export function CardTagEditor(props: CardTagEditorProps) {
  const { activeIndex, resetHighlight, setItemRef, handleKeyDown } =
    useSuggestionNavigation({
      items: () => props.tagSuggestions,
      onSelect: (tag) => props.onAddTag(tag.name),
      onSubmitInput: () => props.onAddTag(props.tagInput),
    })

  return (
    <div class="space-y-2">
      <div class="flex items-center gap-2.5">
        <span class="w-7 shrink-0 text-xs font-semibold text-th-text-muted">
          Tags
        </span>
        <div class="relative min-w-0 flex-1 sm:max-w-xs">
          <div class="flex items-center gap-1.5 rounded-lg border border-th-border bg-th-surface/80 px-2.5 py-1.5">
            <TagIcon
              class="h-3.5 w-3.5 shrink-0 text-th-text-subtle"
              aria-hidden="true"
            />
            <input
              type="text"
              value={props.tagInput}
              onInput={(e) => {
                resetHighlight()
                props.onTagInputChange(e.currentTarget.value)
              }}
              onKeyDown={handleKeyDown}
              placeholder="Add tag..."
              class="min-w-0 flex-1 bg-transparent text-base text-th-text placeholder:text-th-text-subtle focus:outline-none md:text-xs"
            />
          </div>
          <Show when={props.tagSuggestions.length > 0}>
            <div class="absolute top-full left-0 z-10 mt-1 max-h-40 w-full overflow-y-auto rounded-lg border border-th-border bg-th-surface py-1 shadow-lg">
              <For each={props.tagSuggestions}>
                {(s, index) => (
                  <button
                    ref={(el) => setItemRef(index(), el)}
                    type="button"
                    onClick={() => props.onAddTag(s.name)}
                    class={[
                      'block w-full px-3 py-1 text-left text-xs transition-colors hover:bg-th-accent-soft',
                      activeIndex() === index()
                        ? 'bg-th-accent-soft font-medium text-th-accent-text'
                        : 'text-th-text',
                    ]}
                  >
                    {s.name}
                  </button>
                )}
              </For>
            </div>
          </Show>
        </div>
      </div>

      <Show when={props.tagNames.length > 0}>
        <div class="flex flex-wrap items-center gap-1.5">
          <For each={props.tagNames}>
            {(name) => (
              <span class="inline-flex items-center gap-1 rounded-full border border-th-border bg-th-subbar px-2.5 py-0.5 text-xs font-medium text-th-text">
                {name}
                <button
                  type="button"
                  onClick={() => props.onRemoveTag(name)}
                  aria-label={`Remove ${name}`}
                  class="rounded-full p-0.5 hover:bg-th-hover-tint"
                >
                  <X class="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            )}
          </For>
        </div>
      </Show>
    </div>
  )
}
