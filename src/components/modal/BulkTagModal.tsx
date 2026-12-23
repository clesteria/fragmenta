import {
  createMemo,
  createSignal,
  For,
  onCleanup,
  onMount,
  Show,
} from 'solid-js'
import { X } from 'lucide-solid'
import { useModalEscape } from '../../hooks'
import type { Tag } from '../../types'
import { ActionButton } from '../ui/ActionButton'
import { DialogShell } from '../ui/DialogShell'
import { FieldInput } from '../ui/FieldInput'
import { ModalHeader } from '../ui/ModalHeader'
import { ModalOverlay } from '../ui/ModalOverlay'

export type BulkTagModalMode = 'add' | 'remove'

interface BulkTagModalProps {
  mode: BulkTagModalMode
  selectedCount: number
  allTags: Tag[]
  selectedNotesTags: Tag[]
  isSubmitting?: boolean
  onAddTag: (tagName: string) => Promise<void>
  onRemoveTag: (tagName: string) => Promise<void>
  onClose: () => void
}

/**
 * 選択した Card に対する一括タグ追加・解除を行うモーダルダイアログ。
 */
export function BulkTagModal(props: BulkTagModalProps) {
  const [tagInput, setTagInput] = createSignal('')
  let inputEl: HTMLInputElement | undefined

  const isSubmitting = () => props.isSubmitting ?? false
  const title = () => (props.mode === 'add' ? 'Add tag' : 'Remove tag')
  const subtitle = () =>
    props.selectedCount === 1
      ? '1 card selected'
      : `${props.selectedCount} cards selected`

  useModalEscape({
    onEscape: () => {
      if (!isSubmitting()) {
        props.onClose()
      }
    },
  })

  onMount(() => {
    const previousFocusedEl =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    if (props.mode === 'add') {
      inputEl?.focus()
    }
    onCleanup(() => {
      if (previousFocusedEl?.isConnected) {
        previousFocusedEl.focus()
      }
    })
  })

  const tagSuggestions = createMemo(() => {
    const normalizedQuery = tagInput().trim().toLowerCase()
    return normalizedQuery
      ? props.allTags.filter((t) =>
          t.name.toLowerCase().includes(normalizedQuery),
        )
      : props.allTags
  })

  const handleAddSubmit = async (name: string) => {
    const trimmed = name.trim()
    if (!trimmed || isSubmitting()) return
    await props.onAddTag(trimmed)
  }

  return (
    <ModalOverlay
      onClose={() => (!isSubmitting() ? props.onClose() : undefined)}
    >
      <DialogShell ariaLabel={title()} size="sm" surface="surface" scrollable>
        <ModalHeader
          title={title()}
          subtitle={subtitle()}
          onClose={() => props.onClose()}
          closeDisabled={isSubmitting()}
        />

        <div class="overflow-y-auto px-5 py-4">
          <Show
            when={props.mode === 'add'}
            fallback={
              <Show
                when={props.selectedNotesTags.length > 0}
                fallback={
                  <p class="text-xs text-th-text-muted">
                    No tags on selected cards.
                  </p>
                }
              >
                <div class="flex max-h-60 flex-wrap gap-1.5 overflow-y-auto">
                  <For each={props.selectedNotesTags}>
                    {(t) => (
                      <button
                        type="button"
                        disabled={isSubmitting()}
                        onClick={() => void props.onRemoveTag(t.name)}
                        class="inline-flex items-center gap-1 rounded-full bg-th-hover-tint px-2.5 py-1 text-xs font-medium text-th-text transition-colors hover:bg-th-danger-soft hover:text-th-danger-text disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <span>{t.name}</span>
                        <X class="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}
                  </For>
                </div>
              </Show>
            }
          >
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void handleAddSubmit(tagInput())
              }}
              class="flex gap-2"
            >
              <FieldInput
                ref={(el) => {
                  inputEl = el
                }}
                type="text"
                value={tagInput()}
                onInput={(e) => setTagInput(e.currentTarget.value)}
                placeholder="Enter tag name..."
                disabled={isSubmitting()}
                class="min-w-0 flex-1 bg-th-bg"
              />
              <ActionButton
                type="submit"
                variant="primary"
                disabled={!tagInput().trim() || isSubmitting()}
              >
                Add
              </ActionButton>
            </form>

            <Show when={tagSuggestions().length > 0}>
              <div class="mt-3 flex max-h-56 flex-wrap gap-1.5 overflow-y-auto">
                <For each={tagSuggestions()}>
                  {(t) => (
                    <button
                      type="button"
                      disabled={isSubmitting()}
                      onClick={() => void handleAddSubmit(t.name)}
                      class="rounded-full bg-th-hover-tint px-2.5 py-1 text-xs font-medium text-th-text transition-colors hover:bg-th-accent-soft hover:text-th-accent-text disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {t.name}
                    </button>
                  )}
                </For>
              </div>
            </Show>
          </Show>
        </div>

        <div class="flex shrink-0 justify-end border-t border-th-border px-5 py-3">
          <ActionButton
            variant="secondary"
            disabled={isSubmitting()}
            onClick={() => props.onClose()}
          >
            Cancel
          </ActionButton>
        </div>
      </DialogShell>
    </ModalOverlay>
  )
}
