import { createSignal, For, onSettled, Show } from 'solid-js'
import {
  ArrowDownToLine,
  ArrowUpDown,
  ArrowUpToLine,
  BrushCleaning,
  Minus,
  Palette,
  Pin,
  PinOff,
  Plus,
  Trash2,
  X,
} from '@lucide/solid'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { useDismissableLayer } from '../../hooks'
import type { NoteColor, Tag } from '../../types'
import { BulkTagModal } from '../modal/BulkTagModal'
import { ConfirmDialog } from '../modal/ConfirmDialog'
import { CARD_COLORS } from '../cardColors'
import {
  ACTIVE_SUB_FAB_CLASS,
  ExpandableFabGroup,
} from '../ui/ExpandableFabGroup'
import { KeyHintBadge } from '../ui/KeyHintBadge'
import { SUB_FAB_CLASS } from '../ui/SingleCardActionFabs'
import { TagIcon } from '../ui/TagIcon'

type ActivePanel = 'tags' | 'move' | 'color' | null
type ActiveModal = 'addTag' | 'removeTag' | 'confirmDelete' | null

interface BulkActionBarProps {
  locale?: Locale
  selectedCount: number
  allSelectedPinned: boolean
  allTags: Tag[]
  selectedNotesTags: Tag[]
  canMove?: boolean
  hasBottomToast?: boolean
  isExiting?: boolean
  onClearSelection: () => void
  onAddTag: (tagName: string) => Promise<void>
  onRemoveTag: (tagName: string) => Promise<void>
  onMoveSelected?: (target: 'top' | 'bottom') => Promise<void>
  onUpdateColor: (color: NoteColor) => Promise<void>
  onUpdatePinned: (isPinned: boolean) => Promise<void>
  onDeleteSelected: () => Promise<void>
  onHandleReady?: (handle: BulkActionBarHandle) => void
}

export type BulkActionId = 'addTag' | 'removeTag' | 'color' | 'pin' | 'delete'

export interface BulkActionBarHandle {
  /** 指定した一括操作アクションを実行する */
  triggerAction: (action: BulkActionId) => boolean
}

function OutlinedActionBadge(props: { mode: 'add' | 'remove' }) {
  const outlineClass =
    'text-th-surface transition-colors duration-150 group-hover:text-th-surface-hover'

  return (
    <span class="pointer-events-none absolute -right-1 -bottom-1 inline-flex h-3 w-3 items-center justify-center">
      {props.mode === 'add' ? (
        <>
          <Plus
            class={`absolute inset-0 h-3 w-3 stroke-[7] ${outlineClass}`}
            aria-hidden="true"
          />
          <Plus class="relative h-3 w-3 stroke-[2.75]" aria-hidden="true" />
        </>
      ) : (
        <>
          <Minus
            class={`absolute inset-0 h-3 w-3 stroke-[7] ${outlineClass}`}
            aria-hidden="true"
          />
          <Minus class="relative h-3 w-3 stroke-[2.75]" aria-hidden="true" />
        </>
      )}
    </span>
  )
}

function TagActionIcon(props: { mode: 'add' | 'remove' }) {
  return (
    <span
      class="relative inline-flex h-5 w-5 items-center justify-center"
      aria-hidden="true"
    >
      <TagIcon class="h-4.5 w-4.5" />
      <OutlinedActionBadge mode={props.mode} />
    </span>
  )
}

/**
 * 付箋選択時に右下へ表示する丸アイコン FAB 群。
 */
export function BulkActionBar(props: BulkActionBarProps) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const [activePanel, setActivePanel] = createSignal<ActivePanel>(null)
  const [activeModal, setActiveModal] = createSignal<ActiveModal>(null)
  const [isSubmitting, setIsSubmitting] = createSignal(false)
  let panelContainerEl: HTMLDivElement | undefined

  useDismissableLayer({
    isOpen: () => activePanel() !== null,
    onDismiss: () => setActivePanel(null),
    containerRef: () => panelContainerEl,
  })

  const togglePanel = (target: Exclude<ActivePanel, null>) => {
    setActivePanel((prev) => (prev === target ? null : target))
  }

  const openModal = (target: Exclude<ActiveModal, null>) => {
    setActivePanel(null)
    setActiveModal(target)
  }

  const handleTogglePinned = async () => {
    if (isSubmitting()) return
    setActivePanel(null)
    setIsSubmitting(true)
    try {
      await props.onUpdatePinned(!props.allSelectedPinned)
    } finally {
      setIsSubmitting(false)
    }
  }

  const executeMultiAction = (action: BulkActionId) => {
    switch (action) {
      case 'addTag':
        openModal('addTag')
        break
      case 'removeTag':
        openModal('removeTag')
        break
      case 'color':
        togglePanel('color')
        break
      case 'pin':
        void handleTogglePinned()
        break
      case 'delete':
        openModal('confirmDelete')
        break
    }
  }

  onSettled(() => {
    props.onHandleReady?.({
      triggerAction(action: BulkActionId) {
        if (
          props.selectedCount === 0 ||
          isSubmitting() ||
          activeModal() !== null ||
          props.isExiting
        ) {
          return false
        }
        executeMultiAction(action)
        return true
      },
    })
  })

  const handleAddTagSubmit = async (name: string) => {
    const trimmed = name.trim()
    if (!trimmed || isSubmitting()) return
    setIsSubmitting(true)
    try {
      await props.onAddTag(trimmed)
      setActiveModal(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRemoveTag = async (name: string) => {
    if (isSubmitting()) return
    setIsSubmitting(true)
    try {
      await props.onRemoveTag(name)
      setActiveModal(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleMoveSelected = async (target: 'top' | 'bottom') => {
    if (isSubmitting() || !props.onMoveSelected) return
    setActivePanel(null)
    setIsSubmitting(true)
    try {
      await props.onMoveSelected(target)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSelectColor = async (color: NoteColor) => {
    if (isSubmitting()) return
    setIsSubmitting(true)
    try {
      await props.onUpdateColor(color)
      setActivePanel(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (isSubmitting()) return
    setIsSubmitting(true)
    try {
      await props.onDeleteSelected()
      setActiveModal(null)
      setActivePanel(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Show when={props.selectedCount > 0}>
      <div
        ref={panelContainerEl}
        class={`absolute right-6 z-30 flex-col items-end gap-2 transition-[bottom] duration-200 ${
          props.hasBottomToast ? 'hidden md:flex md:bottom-6' : 'flex bottom-6'
        } ${
          props.isExiting
            ? 'animate-floating-exit pointer-events-none'
            : 'animate-floating-enter'
        }`}
      >
        {/* 一括操作（1件選択時も共通） */}
        <span class="rounded-full bg-th-accent px-2.5 py-0.5 text-2xs font-semibold text-th-on-accent shadow-md">
          {props.selectedCount} selected
        </span>
        <button
          type="button"
          disabled={isSubmitting()}
          onClick={() => {
            setActivePanel(null)
            props.onClearSelection()
          }}
          title="Clear selection (Esc)"
          aria-label="Clear selection"
          class={SUB_FAB_CLASS}
        >
          <BrushCleaning class="h-4 w-4" aria-hidden="true" />
          <KeyHintBadge label="Esc" />
        </button>

        {/* タグ操作（横展開で Add / Remove を選択） */}
        <ExpandableFabGroup
          isOpen={activePanel() === 'tags'}
          onToggle={() => togglePanel('tags')}
          disabled={isSubmitting()}
          label="Tags"
          title="Manage tags"
          icon={<TagIcon class="h-4.5 w-4.5" aria-hidden="true" />}
        >
          <button
            type="button"
            disabled={isSubmitting()}
            onClick={() => openModal('addTag')}
            title="Add tag (g)"
            aria-label="Add tag"
            class={SUB_FAB_CLASS}
          >
            <TagActionIcon mode="add" />
            <KeyHintBadge label="g" />
          </button>

          <button
            type="button"
            disabled={isSubmitting()}
            onClick={() => openModal('removeTag')}
            title="Remove tag (Shift + G)"
            aria-label="Remove tag"
            class={SUB_FAB_CLASS}
          >
            <TagActionIcon mode="remove" />
            <KeyHintBadge label="⇧G" />
          </button>
        </ExpandableFabGroup>

        {/* 位置移動（custom ソートかつ全件表示時のみ） */}
        <Show when={props.canMove && props.onMoveSelected}>
          <ExpandableFabGroup
            isOpen={activePanel() === 'move'}
            onToggle={() => togglePanel('move')}
            disabled={isSubmitting()}
            label="Move"
            title="Move selected cards"
            icon={<ArrowUpDown class="h-4 w-4" aria-hidden="true" />}
          >
            <button
              type="button"
              disabled={isSubmitting()}
              onClick={() => void handleMoveSelected('top')}
              title="Move to top"
              aria-label="Move to top"
              class={SUB_FAB_CLASS}
            >
              <ArrowUpToLine class="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={isSubmitting()}
              onClick={() => void handleMoveSelected('bottom')}
              title="Move to bottom"
              aria-label="Move to bottom"
              class={SUB_FAB_CLASS}
            >
              <ArrowDownToLine class="h-4 w-4" aria-hidden="true" />
            </button>
          </ExpandableFabGroup>
        </Show>

        {/* 色変更 */}
        <div class="relative">
          <button
            type="button"
            disabled={isSubmitting()}
            onClick={() => togglePanel('color')}
            title="Change color (h)"
            aria-label="Change color"
            aria-expanded={activePanel() === 'color' ? 'true' : 'false'}
            class={
              activePanel() === 'color' ? ACTIVE_SUB_FAB_CLASS : SUB_FAB_CLASS
            }
          >
            <Palette class="h-4 w-4" aria-hidden="true" />
            <KeyHintBadge label="h" />
          </button>

          <Show when={activePanel() === 'color'}>
            <div class="absolute right-full bottom-0 mr-2.5 max-w-[calc(100vw-5.5rem)] rounded-xl border border-th-border bg-th-surface p-3 shadow-2xl">
              <div class="mb-2 flex items-center justify-between gap-4">
                <span class="text-xs font-semibold text-th-text">
                  Change color
                </span>
                <button
                  type="button"
                  onClick={() => setActivePanel(null)}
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
          title={`${props.allSelectedPinned ? 'Unpin' : 'Pin'} (p)`}
          aria-label={
            props.allSelectedPinned
              ? 'Unpin selected cards'
              : 'Pin selected cards'
          }
          class={SUB_FAB_CLASS}
        >
          {props.allSelectedPinned ? (
            <PinOff class="h-4 w-4" aria-hidden="true" />
          ) : (
            <Pin class="h-4 w-4" aria-hidden="true" />
          )}
          <KeyHintBadge label="p" />
        </button>

        {/* 一括削除 */}
        <button
          type="button"
          disabled={isSubmitting()}
          onClick={() => openModal('confirmDelete')}
          title="Delete selected (Delete / Backspace)"
          aria-label="Delete selected cards"
          class={`${SUB_FAB_CLASS} text-th-danger! hover:border-th-danger hover:bg-th-danger-soft!`}
        >
          <Trash2 class="h-4 w-4" aria-hidden="true" />
          <KeyHintBadge label="Del" />
        </button>
      </div>

      <Show when={activeModal() === 'addTag' || activeModal() === 'removeTag'}>
        <BulkTagModal
          mode={activeModal() === 'addTag' ? 'add' : 'remove'}
          selectedCount={props.selectedCount}
          allTags={props.allTags}
          selectedNotesTags={props.selectedNotesTags}
          isSubmitting={isSubmitting()}
          onAddTag={handleAddTagSubmit}
          onRemoveTag={handleRemoveTag}
          onClose={() => setActiveModal(null)}
        />
      </Show>

      <Show when={activeModal() === 'confirmDelete'}>
        <ConfirmDialog
          title={
            props.selectedCount === 1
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
          onCancel={() => setActiveModal(null)}
        />
      </Show>
    </Show>
  )
}
