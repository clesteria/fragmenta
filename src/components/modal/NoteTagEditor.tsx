import { For, Show } from 'solid-js'
import { X } from 'lucide-solid'
import type { Tag } from '../../types'
import { TagIcon } from '../ui/TagIcon'

interface NoteTagEditorProps {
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
export function NoteTagEditor(props: NoteTagEditorProps) {
  return (
    <div>
      <div class="mb-1.5 text-xs font-semibold text-th-text-muted">タグ</div>
      <div class="space-y-2">
        <div class="relative w-full sm:w-56">
          <div class="flex items-center gap-1.5 rounded-lg border border-th-border bg-th-surface/80 px-2.5 py-1.5">
            <TagIcon
              class="h-3.5 w-3.5 shrink-0 text-th-text-subtle"
              aria-hidden="true"
            />
            <input
              type="text"
              value={props.tagInput}
              onInput={(e) => props.onTagInputChange(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.isComposing &&
                  e.keyCode !== 229
                ) {
                  e.preventDefault()
                  props.onAddTag(props.tagInput)
                }
              }}
              placeholder="タグを追加..."
              class="w-full bg-transparent text-base text-th-text placeholder:text-th-text-subtle focus:outline-none md:text-xs"
            />
          </div>
          <Show when={props.tagSuggestions.length > 0}>
            <div class="absolute top-full left-0 z-10 mt-1 max-h-40 w-full overflow-y-auto rounded-lg border border-th-border bg-th-surface py-1 shadow-lg">
              <For each={props.tagSuggestions}>
                {(s) => (
                  <button
                    type="button"
                    onClick={() => props.onAddTag(s.name)}
                    class="block w-full px-3 py-1 text-left text-xs text-th-text hover:bg-th-accent-soft"
                  >
                    {s.name}
                  </button>
                )}
              </For>
            </div>
          </Show>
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
                    aria-label={`${name}を削除`}
                    class="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-th-surface/10"
                  >
                    <X class="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              )}
            </For>
          </div>
        </Show>
      </div>
    </div>
  )
}
