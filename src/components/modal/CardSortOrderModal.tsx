import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { ArrowDown, ArrowUp, Check, GripVertical } from 'lucide-solid'
import { getNoteSummary } from '../../domain'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { useModalEscape, useModalSubmitShortcut } from '../../hooks'
import type { Note } from '../../types'
import { DialogShell } from '../ui/DialogShell'
import { IconButton } from '../ui/IconButton'
import { ModalHeader } from '../ui/ModalHeader'
import { ModalOverlay } from '../ui/ModalOverlay'
import { ConfirmDialog } from './ConfirmDialog'

interface CardSortOrderModalProps {
  locale?: Locale
  title: string
  ariaLabel?: string
  notes: Note[]
  onSave: (orderedIds: string[], isDirty: boolean) => Promise<void>
  onClose: () => void
}

/**
 * 対象グループ内の付箋を 1 列リストでドラッグ＆ドロップ／上下ボタンで並び替えるモーダル。
 */
export function CardSortOrderModal(props: CardSortOrderModalProps) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const [orderedNotes, setOrderedNotes] = createSignal<Note[]>(
    untrack(() => [...props.notes]),
  )
  const [dragIndex, setDragIndex] = createSignal<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = createSignal<number | null>(null)
  const [isSubmitting, setIsSubmitting] = createSignal(false)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = createSignal(false)

  const isDirty = createMemo(() =>
    orderedNotes().some((n, index) => n.id !== props.notes[index]?.id),
  )
  const canSubmit = () => !isSubmitting()

  const attemptClose = () => {
    if (isSubmitting()) return
    if (!isDirty()) {
      props.onClose()
      return
    }
    setIsConfirmingDiscard(true)
  }

  useModalEscape({ onEscape: attemptClose })

  const moveItem = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      toIndex < 0 ||
      toIndex >= orderedNotes().length
    ) {
      return
    }
    setOrderedNotes((prev) => {
      const next = [...prev]
      const [moved] = next.splice(fromIndex, 1)
      next.splice(toIndex, 0, moved)
      return next
    })
  }

  const handleSave = async () => {
    if (!canSubmit()) return
    setIsSubmitting(true)
    try {
      await props.onSave(
        orderedNotes().map((n) => n.id),
        isDirty(),
      )
      props.onClose()
    } finally {
      setIsSubmitting(false)
    }
  }

  useModalSubmitShortcut({
    enabled: () => canSubmit() && !isConfirmingDiscard(),
    onSubmit: () => void handleSave(),
  })

  return (
    <ModalOverlay onClose={attemptClose}>
      <DialogShell
        ariaLabel={props.ariaLabel ?? props.title}
        size="lg"
        surface="bg"
        scrollable
        class="max-h-[85dvh]"
      >
        <ModalHeader
          title={props.title}
          subtitle="Drag or use arrow buttons to reorder"
          actions={
            <IconButton
              variant="primary"
              disabled={!canSubmit()}
              active={canSubmit()}
              onClick={() => void handleSave()}
              label="Save sort order"
              icon={<Check class="h-4.5 w-4.5" aria-hidden="true" />}
            />
          }
          onClose={attemptClose}
          closeDisabled={isSubmitting()}
          closeTitle="Discard and close"
        />

        <div class="flex-1 space-y-1.5 overflow-y-auto p-4">
          <For each={orderedNotes()}>
            {(note, index) => {
              const preview = () => {
                const firstLine =
                  note.content
                    .split(/\r?\n/)
                    .find((l) => l.trim().length > 0) ?? ''
                return (
                  getNoteSummary(firstLine, 60) ||
                  getNoteSummary(note.content, 60) ||
                  note.id
                )
              }
              const isDragging = () => dragIndex() === index()
              const isDragOver = () =>
                dragOverIndex() === index() && dragIndex() !== index()

              return (
                <div
                  draggable={!isSubmitting()}
                  onDragStart={(e) => {
                    setDragIndex(index())
                    if (e.dataTransfer) {
                      e.dataTransfer.effectAllowed = 'move'
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault()
                    if (dragOverIndex() !== index()) {
                      setDragOverIndex(index())
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    const from = dragIndex()
                    if (from !== null) {
                      moveItem(from, index())
                    }
                    setDragIndex(null)
                    setDragOverIndex(null)
                  }}
                  onDragEnd={() => {
                    setDragIndex(null)
                    setDragOverIndex(null)
                  }}
                  class={`flex items-center gap-2 rounded-xl border bg-th-surface px-3 py-2 text-xs transition-all ${
                    isDragging()
                      ? 'opacity-50'
                      : isDragOver()
                        ? 'border-th-accent ring-2 ring-th-accent/30'
                        : 'border-th-border'
                  }`}
                >
                  <span
                    class="cursor-grab text-th-text-subtle active:cursor-grabbing"
                    aria-hidden="true"
                  >
                    <GripVertical class="h-4 w-4" />
                  </span>
                  <span class="w-5 shrink-0 text-right font-mono text-2xs text-th-text-subtle">
                    {index() + 1}
                  </span>
                  <span class="min-w-0 flex-1 truncate font-medium text-th-text">
                    {preview()}
                  </span>
                  <div class="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      disabled={index() === 0 || isSubmitting()}
                      onClick={() => moveItem(index(), index() - 1)}
                      title="Move up"
                      aria-label={`Move ${preview()} up`}
                      class="rounded p-1 text-th-text-muted hover:bg-th-hover-tint hover:text-th-text disabled:opacity-30"
                    >
                      <ArrowUp class="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={
                        index() === orderedNotes().length - 1 || isSubmitting()
                      }
                      onClick={() => moveItem(index(), index() + 1)}
                      title="Move down"
                      aria-label={`Move ${preview()} down`}
                      class="rounded p-1 text-th-text-muted hover:bg-th-hover-tint hover:text-th-text disabled:opacity-30"
                    >
                      <ArrowDown class="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )
            }}
          </For>
        </div>
      </DialogShell>

      <Show when={isConfirmingDiscard()}>
        <ConfirmDialog
          title={getLocalizedText(locale(), {
            en: 'Discard changes?',
            ja: '変更を破棄しますか？',
          })}
          description={getLocalizedText(locale(), {
            en: 'You have unsaved sort order changes. Closing now will discard them.',
            ja: '保存されていない並び順の変更があります。このまま閉じると変更内容は失われます。',
          })}
          confirmLabel="Discard and close"
          cancelLabel="Back to editing"
          onConfirm={() => {
            setIsConfirmingDiscard(false)
            props.onClose()
          }}
          onCancel={() => setIsConfirmingDiscard(false)}
        />
      </Show>
    </ModalOverlay>
  )
}
