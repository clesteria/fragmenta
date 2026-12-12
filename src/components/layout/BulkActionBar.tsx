import { createMemo, createSignal, For, onMount, Show } from 'solid-js'
import {
  BookOpen,
  BrushCleaning,
  CornerDownLeft,
  Minus,
  Palette,
  Pin,
  PinOff,
  Plus,
  Trash2,
  X,
} from 'lucide-solid'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { useDismissableLayer } from '../../hooks'
import type { Note, NoteColor, Tag } from '../../types'
import { ConfirmDialog } from '../modal/ConfirmDialog'
import { CARD_COLORS } from '../cardColors'
import { KeyHintBadge } from '../ui/KeyHintBadge'
import { SUB_FAB_CLASS, SingleCardActionFabs } from '../ui/SingleCardActionFabs'
import { TagIcon } from '../ui/TagIcon'

type ActivePopover = 'addTag' | 'removeTag' | 'color' | null

interface BulkActionBarProps {
  locale?: Locale
  selectedCount: number
  singleSelectedNote: Note | null
  allSelectedPinned: boolean
  allTags: Tag[]
  selectedNotesTags: Tag[]
  hasBottomToast?: boolean
  isExiting?: boolean
  onClearSelection: () => void
  onEditNote?: (note: Note) => void
  onOpenFocus?: (note: Note) => void
  onCreateLinkedNote?: (note: Note) => void
  onCopyNote?: (note: Note) => void
  onAddTag: (tagName: string) => Promise<void>
  onRemoveTag: (tagName: string) => Promise<void>
  onUpdateColor: (color: NoteColor) => Promise<void>
  onUpdatePinned: (isPinned: boolean) => Promise<void>
  onDeleteSelected: () => Promise<void>
  onHandleReady?: (handle: BulkActionBarHandle) => void
}

export interface BulkActionBarHandle {
  /** 表示中のアクションを上から 0 始まりインデックスで実行する */
  triggerActionByIndex: (index: number) => boolean
}

function OutlinedActionBadge(props: {
  mode: 'add' | 'remove'
  isActive?: boolean
}) {
  const outlineClass = () =>
    props.isActive
      ? 'text-th-accent'
      : 'text-th-surface transition-colors duration-150 group-hover:text-th-surface-hover'

  return (
    <span class="pointer-events-none absolute -right-1 -bottom-1 inline-flex h-3 w-3 items-center justify-center">
      {props.mode === 'add' ? (
        <>
          <Plus
            class={`absolute inset-0 h-3 w-3 stroke-[7] ${outlineClass()}`}
            aria-hidden="true"
          />
          <Plus class="relative h-3 w-3 stroke-[2.75]" aria-hidden="true" />
        </>
      ) : (
        <>
          <Minus
            class={`absolute inset-0 h-3 w-3 stroke-[7] ${outlineClass()}`}
            aria-hidden="true"
          />
          <Minus class="relative h-3 w-3 stroke-[2.75]" aria-hidden="true" />
        </>
      )}
    </span>
  )
}

function TagActionIcon(props: { mode: 'add' | 'remove'; isActive?: boolean }) {
  return (
    <span
      class="relative inline-flex h-5 w-5 items-center justify-center"
      aria-hidden="true"
    >
      <TagIcon class="h-4.5 w-4.5" />
      <OutlinedActionBadge mode={props.mode} isActive={props.isActive} />
    </span>
  )
}

/**
 * 付箋選択時に右下へ表示する丸アイコン FAB 群。
 */
export function BulkActionBar(props: BulkActionBarProps) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const [activePopover, setActivePopover] = createSignal<ActivePopover>(null)
  const [tagInput, setTagInput] = createSignal('')
  const [isConfirmingDelete, setIsConfirmingDelete] = createSignal(false)
  const [isSubmitting, setIsSubmitting] = createSignal(false)
  let popoverContainerEl: HTMLDivElement | undefined

  useDismissableLayer({
    isOpen: () => activePopover() !== null,
    onDismiss: () => setActivePopover(null),
    containerRef: () => popoverContainerEl,
  })

  const isSingleSelection = () =>
    props.selectedCount === 1 && props.singleSelectedNote !== null

  const togglePopover = (target: ActivePopover) => {
    setActivePopover((prev) => (prev === target ? null : target))
  }

  const handleTogglePinned = async () => {
    if (isSubmitting()) return
    setActivePopover(null)
    setIsSubmitting(true)
    try {
      await props.onUpdatePinned(!props.allSelectedPinned)
    } finally {
      setIsSubmitting(false)
    }
  }

  const singleActions = createMemo(() => {
    const actions: Array<'link' | 'copy' | 'pin' | 'delete'> = []
    const single = props.singleSelectedNote
    if (!single)
      return {
        actions,
        linkHint: undefined,
        copyHint: undefined,
        pinHint: '1',
        deleteHint: '2',
      }
    let linkHint: string | undefined
    if (props.onCreateLinkedNote) {
      actions.push('link')
      linkHint = String(actions.length)
    }
    let copyHint: string | undefined
    if (props.onCopyNote) {
      actions.push('copy')
      copyHint = String(actions.length)
    }
    actions.push('pin')
    const pinHint = String(actions.length)
    actions.push('delete')
    const deleteHint = String(actions.length)
    return { actions, linkHint, copyHint, pinHint, deleteHint }
  })

  const multiActions: Array<
    'addTag' | 'removeTag' | 'color' | 'pin' | 'delete'
  > = ['addTag', 'removeTag', 'color', 'pin', 'delete']

  const executeSingleAction = (action: 'link' | 'copy' | 'pin' | 'delete') => {
    const single = props.singleSelectedNote
    if (!single) return
    switch (action) {
      case 'link':
        setActivePopover(null)
        props.onCreateLinkedNote?.(single)
        break
      case 'copy':
        if (!single.content) return
        setActivePopover(null)
        props.onCopyNote?.(single)
        break
      case 'pin':
        void handleTogglePinned()
        break
      case 'delete':
        setActivePopover(null)
        setIsConfirmingDelete(true)
        break
    }
  }

  const executeMultiAction = (
    action: 'addTag' | 'removeTag' | 'color' | 'pin' | 'delete',
  ) => {
    switch (action) {
      case 'addTag':
      case 'removeTag':
      case 'color':
        togglePopover(action)
        break
      case 'pin':
        void handleTogglePinned()
        break
      case 'delete':
        setActivePopover(null)
        setIsConfirmingDelete(true)
        break
    }
  }

  onMount(() => {
    props.onHandleReady?.({
      triggerActionByIndex(index: number) {
        if (
          props.selectedCount === 0 ||
          isSubmitting() ||
          isConfirmingDelete() ||
          props.isExiting
        ) {
          return false
        }
        if (isSingleSelection()) {
          const action = singleActions().actions[index]
          if (!action) return false
          executeSingleAction(action)
          return true
        }
        const action = multiActions[index]
        if (!action) return false
        executeMultiAction(action)
        return true
      },
    })
  })

  const tagSuggestions = createMemo(() => {
    const normalizedQuery = tagInput().trim().toLowerCase()
    return normalizedQuery
      ? props.allTags
          .filter((t) => t.name.toLowerCase().includes(normalizedQuery))
          .slice(0, 8)
      : props.allTags.slice(0, 8)
  })

  const handleAddTagSubmit = async (name: string) => {
    const trimmed = name.trim()
    if (!trimmed || isSubmitting()) return
    setIsSubmitting(true)
    try {
      await props.onAddTag(trimmed)
      setTagInput('')
      setActivePopover(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRemoveTag = async (name: string) => {
    if (isSubmitting()) return
    setIsSubmitting(true)
    try {
      await props.onRemoveTag(name)
      setActivePopover(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSelectColor = async (color: NoteColor) => {
    if (isSubmitting()) return
    setIsSubmitting(true)
    try {
      await props.onUpdateColor(color)
      setActivePopover(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (isSubmitting()) return
    setIsSubmitting(true)
    try {
      await props.onDeleteSelected()
      setIsConfirmingDelete(false)
      setActivePopover(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Show when={props.selectedCount > 0}>
      <div
        ref={popoverContainerEl}
        class={`absolute right-6 z-30 flex flex-col items-end gap-2 transition-[bottom] duration-200 ${
          props.hasBottomToast ? 'bottom-20 md:bottom-6' : 'bottom-6'
        } ${
          props.isExiting
            ? 'animate-floating-exit pointer-events-none'
            : 'animate-floating-enter'
        }`}
      >
        {/* 単体選択時 */}
        <Show when={isSingleSelection() && props.singleSelectedNote}>
          {(single) => (
            <SingleCardActionFabs
              note={single()}
              isSubmitting={isSubmitting()}
              topSlot={
                <Show when={props.onOpenFocus}>
                  <button
                    type="button"
                    disabled={isSubmitting()}
                    onClick={() => {
                      setActivePopover(null)
                      props.onOpenFocus?.(single())
                    }}
                    title="Open focus (Enter)"
                    aria-label="Open focus"
                    class={SUB_FAB_CLASS}
                  >
                    <BookOpen class="h-4 w-4" aria-hidden="true" />
                    <KeyHintBadge
                      label={
                        <CornerDownLeft
                          class="h-2.5 w-2.5"
                          stroke-width={2.5}
                          aria-hidden="true"
                        />
                      }
                    />
                  </button>
                </Show>
              }
              hints={{
                link: singleActions().linkHint,
                copy: singleActions().copyHint,
                pin: singleActions().pinHint,
                delete: singleActions().deleteHint,
                edit: props.onEditNote ? 'e' : undefined,
              }}
              onBeforeAction={() => setActivePopover(null)}
              onCreateLinkedNote={props.onCreateLinkedNote}
              onCopyNote={props.onCopyNote}
              onTogglePin={() => void handleTogglePinned()}
              onRequestDelete={() => setIsConfirmingDelete(true)}
              onEditNote={props.onEditNote}
            />
          )}
        </Show>

        {/* 複数選択時 */}
        <Show when={!isSingleSelection()}>
          <span class="rounded-full bg-th-accent px-2.5 py-0.5 text-2xs font-semibold text-th-on-accent shadow-md">
            {props.selectedCount} selected
          </span>
          <button
            type="button"
            disabled={isSubmitting()}
            onClick={() => {
              setActivePopover(null)
              props.onClearSelection()
            }}
            title="Clear selection (Esc)"
            aria-label="Clear selection"
            class={SUB_FAB_CLASS}
          >
            <BrushCleaning class="h-4 w-4" aria-hidden="true" />
            <KeyHintBadge label="Esc" />
          </button>

          {/* タグ追加 */}
          <div class="relative">
            <button
              type="button"
              disabled={isSubmitting()}
              onClick={() => togglePopover('addTag')}
              title="Add tag (1)"
              aria-label="Add tag"
              aria-expanded={activePopover() === 'addTag'}
              class={
                activePopover() === 'addTag'
                  ? 'relative flex h-10 w-10 items-center justify-center rounded-full border border-th-accent bg-th-accent text-th-on-accent shadow-lg transition-transform duration-150 active:scale-95'
                  : SUB_FAB_CLASS
              }
            >
              <TagActionIcon
                mode="add"
                isActive={activePopover() === 'addTag'}
              />
              <KeyHintBadge label="1" />
            </button>

            <Show when={activePopover() === 'addTag'}>
              <div class="absolute right-full bottom-0 mr-2.5 w-64 max-w-[calc(100vw-5.5rem)] rounded-xl border border-th-border bg-th-surface p-3 shadow-2xl">
                <div class="mb-2 flex items-center justify-between">
                  <span class="text-xs font-semibold text-th-text">
                    Add tag
                  </span>
                  <button
                    type="button"
                    onClick={() => setActivePopover(null)}
                    title="Close"
                    aria-label="Close"
                    class="rounded p-0.5 text-th-text-muted hover:bg-th-hover-tint hover:text-th-text"
                  >
                    <X class="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    void handleAddTagSubmit(tagInput())
                  }}
                  class="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={tagInput()}
                    onInput={(e) => setTagInput(e.currentTarget.value)}
                    placeholder="Enter tag name..."
                    autofocus
                    disabled={isSubmitting()}
                    class="min-w-0 flex-1 rounded-lg border border-th-border bg-th-bg px-2.5 py-1 text-base text-th-text focus:border-th-accent focus:outline-none md:text-xs"
                  />
                  <button
                    type="submit"
                    disabled={!tagInput().trim() || isSubmitting()}
                    class="rounded-lg bg-th-accent px-2.5 py-1 text-xs font-semibold text-th-on-accent hover:bg-th-accent-hover disabled:opacity-45"
                  >
                    Add
                  </button>
                </form>
                <Show when={tagSuggestions().length > 0}>
                  <div class="mt-2 flex max-h-32 flex-wrap gap-1 overflow-y-auto">
                    <For each={tagSuggestions()}>
                      {(t) => (
                        <button
                          type="button"
                          disabled={isSubmitting()}
                          onClick={() => void handleAddTagSubmit(t.name)}
                          class="rounded-full bg-th-hover-tint px-2 py-0.5 text-2xs font-medium text-th-text hover:bg-th-accent-soft hover:text-th-accent-text"
                        >
                          {t.name}
                        </button>
                      )}
                    </For>
                  </div>
                </Show>
              </div>
            </Show>
          </div>

          {/* タグ解除 */}
          <div class="relative">
            <button
              type="button"
              disabled={isSubmitting()}
              onClick={() => togglePopover('removeTag')}
              title="Remove tag (2)"
              aria-label="Remove tag"
              aria-expanded={activePopover() === 'removeTag'}
              class={
                activePopover() === 'removeTag'
                  ? 'relative flex h-10 w-10 items-center justify-center rounded-full border border-th-accent bg-th-accent text-th-on-accent shadow-lg transition-transform duration-150 active:scale-95'
                  : SUB_FAB_CLASS
              }
            >
              <TagActionIcon
                mode="remove"
                isActive={activePopover() === 'removeTag'}
              />
              <KeyHintBadge label="2" />
            </button>

            <Show when={activePopover() === 'removeTag'}>
              <div class="absolute right-full bottom-0 mr-2.5 w-64 max-w-[calc(100vw-5.5rem)] rounded-xl border border-th-border bg-th-surface p-3 shadow-2xl">
                <div class="mb-2 flex items-center justify-between">
                  <span class="text-xs font-semibold text-th-text">
                    Select tag to remove
                  </span>
                  <button
                    type="button"
                    onClick={() => setActivePopover(null)}
                    title="Close"
                    aria-label="Close"
                    class="rounded p-0.5 text-th-text-muted hover:bg-th-hover-tint hover:text-th-text"
                  >
                    <X class="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <Show
                  when={props.selectedNotesTags.length > 0}
                  fallback={
                    <p class="text-xs text-th-text-muted">
                      No tags on selected cards.
                    </p>
                  }
                >
                  <div class="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                    <For each={props.selectedNotesTags}>
                      {(t) => (
                        <button
                          type="button"
                          disabled={isSubmitting()}
                          onClick={() => void handleRemoveTag(t.name)}
                          class="inline-flex items-center gap-1 rounded-full bg-th-hover-tint px-2.5 py-0.5 text-xs font-medium text-th-text hover:bg-th-danger-soft hover:text-th-danger-text"
                        >
                          <span>{t.name}</span>
                          <X class="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </For>
                  </div>
                </Show>
              </div>
            </Show>
          </div>

          {/* 色変更 */}
          <div class="relative">
            <button
              type="button"
              disabled={isSubmitting()}
              onClick={() => togglePopover('color')}
              title="Change color (3)"
              aria-label="Change color"
              aria-expanded={activePopover() === 'color'}
              class={
                activePopover() === 'color'
                  ? 'relative flex h-10 w-10 items-center justify-center rounded-full border border-th-accent bg-th-accent text-th-on-accent shadow-lg transition-transform duration-150 active:scale-95'
                  : SUB_FAB_CLASS
              }
            >
              <Palette class="h-4 w-4" aria-hidden="true" />
              <KeyHintBadge label="3" />
            </button>

            <Show when={activePopover() === 'color'}>
              <div class="absolute right-full bottom-0 mr-2.5 max-w-[calc(100vw-5.5rem)] rounded-xl border border-th-border bg-th-surface p-3 shadow-2xl">
                <div class="mb-2 flex items-center justify-between gap-4">
                  <span class="text-xs font-semibold text-th-text">
                    Change color
                  </span>
                  <button
                    type="button"
                    onClick={() => setActivePopover(null)}
                    title="Close"
                    aria-label="Close"
                    class="rounded p-0.5 text-th-text-muted hover:bg-th-hover-tint hover:text-th-text"
                  >
                    <X class="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <div class="flex items-center gap-2">
                  <For each={CARD_COLORS}>
                    {(c) => (
                      <button
                        type="button"
                        disabled={isSubmitting()}
                        onClick={() => void handleSelectColor(c.id)}
                        title={c.label}
                        aria-label={`Set card color to ${c.ariaLabel}`}
                        class={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${c.swatchClass}`}
                      />
                    )}
                  </For>
                </div>
              </div>
            </Show>
          </div>

          {/* ピン留め / 解除 */}
          <button
            type="button"
            disabled={isSubmitting()}
            onClick={() => void handleTogglePinned()}
            title={`${props.allSelectedPinned ? 'Unpin' : 'Pin'} (4)`}
            aria-label={
              props.allSelectedPinned
                ? 'Unpin selected cards'
                : 'Pin selected cards'
            }
            class={`${SUB_FAB_CLASS} text-th-warning!`}
          >
            {props.allSelectedPinned ? (
              <PinOff class="h-4 w-4" aria-hidden="true" />
            ) : (
              <Pin class="h-4 w-4" aria-hidden="true" />
            )}
            <KeyHintBadge label="4" />
          </button>

          {/* 一括削除 */}
          <button
            type="button"
            disabled={isSubmitting()}
            onClick={() => {
              setActivePopover(null)
              setIsConfirmingDelete(true)
            }}
            title="Delete selected (5)"
            aria-label="Delete selected cards"
            class={`${SUB_FAB_CLASS} text-th-danger! hover:border-th-danger hover:bg-th-danger-soft!`}
          >
            <Trash2 class="h-4 w-4" aria-hidden="true" />
            <KeyHintBadge label="5" />
          </button>
        </Show>
      </div>

      <Show when={isConfirmingDelete()}>
        <ConfirmDialog
          title={
            isSingleSelection()
              ? getLocalizedText(locale(), {
                  en: 'Delete selected Card?',
                  ja: '選択した Card を削除しますか？',
                })
              : getLocalizedText(locale(), {
                  en: `Delete ${props.selectedCount} selected Cards?`,
                  ja: `選択した ${props.selectedCount} 件の Card を削除しますか？`,
                })
          }
          description={getLocalizedText(locale(), {
            en: 'Any Chain links pointing to the deleted Cards will also be removed from remaining Cards. This action cannot be undone.',
            ja: '削除した Card への Chain リンクも残存 Card から自動的に解除されます。この操作は取り消せません。',
          })}
          isSubmitting={isSubmitting()}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => setIsConfirmingDelete(false)}
        />
      </Show>
    </Show>
  )
}
