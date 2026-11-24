import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Check, GripVertical, X } from 'lucide-react'
import { getNoteSummary } from '../../domain'
import type { Note } from '../../types'
import { ConfirmDialog } from './ConfirmDialog'

interface NoteSortOrderModalProps {
  title: string
  notes: Note[]
  onSave: (orderedIds: string[]) => Promise<void>
  onClose: () => void
}

/**
 * 対象グループ内の付箋を 1 列リストでドラッグ＆ドロップ／上下ボタンで並び替えるモーダル。
 */
export function NoteSortOrderModal({
  title,
  notes,
  onSave,
  onClose,
}: NoteSortOrderModalProps) {
  const [orderedNotes, setOrderedNotes] = useState<Note[]>(() => [...notes])
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false)

  const isDirty = useMemo(
    () => orderedNotes.some((n, index) => n.id !== notes[index]?.id),
    [orderedNotes, notes],
  )
  const canSubmit = isDirty && !isSubmitting

  const attemptClose = useCallback(() => {
    if (isSubmitting) return
    if (!isDirty) {
      onClose()
      return
    }
    setIsConfirmingDiscard(true)
  }, [isSubmitting, isDirty, onClose])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || isConfirmingDiscard) return
      attemptClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [attemptClose, isConfirmingDiscard])

  const moveItem = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      toIndex < 0 ||
      toIndex >= orderedNotes.length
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
    if (!canSubmit) return
    setIsSubmitting(true)
    try {
      await onSave(orderedNotes.map((n) => n.id))
      onClose()
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={attemptClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--th-border)] bg-[var(--th-bg)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-[var(--th-border)] px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[var(--th-text)]">
              {title}
            </h2>
            <p className="mt-0.5 text-[11px] text-[var(--th-text-muted)]">
              ドラッグまたは上下ボタンで表示順を変更できます
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => void handleSave()}
              title="並び順を保存"
              aria-label="並び順を保存"
              className={`rounded-lg p-1.5 transition-colors ${
                canSubmit
                  ? 'bg-[var(--th-accent)] text-[var(--th-on-accent)] shadow-xs hover:bg-[var(--th-accent-hover)]'
                  : 'cursor-not-allowed bg-black/6 text-[var(--th-text-subtle)] dark:bg-white/6'
              }`}
            >
              <Check className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={attemptClose}
              title="破棄して閉じる"
              aria-label="閉じる"
              className="rounded-lg p-1.5 text-[var(--th-text-muted)] hover:bg-black/5 hover:text-[var(--th-text)] disabled:opacity-45"
            >
              <X className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto p-4">
          {orderedNotes.map((note, index) => {
            const firstLine =
              note.content.split(/\r?\n/).find((l) => l.trim().length > 0) ?? ''
            const preview =
              getNoteSummary(firstLine, 60) ||
              getNoteSummary(note.content, 60) ||
              note.id
            const isDragging = dragIndex === index
            const isDragOver = dragOverIndex === index && dragIndex !== index

            return (
              <div
                key={note.id}
                draggable={!isSubmitting}
                onDragStart={(e) => {
                  setDragIndex(index)
                  e.dataTransfer.effectAllowed = 'move'
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  if (dragOverIndex !== index) {
                    setDragOverIndex(index)
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  if (dragIndex !== null) {
                    moveItem(dragIndex, index)
                  }
                  setDragIndex(null)
                  setDragOverIndex(null)
                }}
                onDragEnd={() => {
                  setDragIndex(null)
                  setDragOverIndex(null)
                }}
                className={`flex items-center gap-2 rounded-xl border bg-[var(--th-surface)] px-3 py-2 text-xs transition-all ${
                  isDragging
                    ? 'opacity-50'
                    : isDragOver
                      ? 'border-[var(--th-accent)] ring-2 ring-[var(--th-accent)]/30'
                      : 'border-[var(--th-border)]'
                }`}
              >
                <span
                  className="cursor-grab text-[var(--th-text-subtle)] active:cursor-grabbing"
                  aria-hidden="true"
                >
                  <GripVertical className="h-4 w-4" />
                </span>
                <span className="w-5 shrink-0 text-right font-mono text-[11px] text-[var(--th-text-subtle)]">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium text-[var(--th-text)]">
                  {preview}
                </span>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    disabled={index === 0 || isSubmitting}
                    onClick={() => moveItem(index, index - 1)}
                    title="上へ移動"
                    aria-label={`${preview} を上へ移動`}
                    className="rounded p-1 text-[var(--th-text-muted)] hover:bg-black/6 hover:text-[var(--th-text)] disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={index === orderedNotes.length - 1 || isSubmitting}
                    onClick={() => moveItem(index, index + 1)}
                    title="下へ移動"
                    aria-label={`${preview} を下へ移動`}
                    className="rounded p-1 text-[var(--th-text-muted)] hover:bg-black/6 hover:text-[var(--th-text)] disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {isConfirmingDiscard && (
        <ConfirmDialog
          title="変更を破棄しますか？"
          description="保存されていない並び順の変更があります。このまま閉じると変更内容は失われます。"
          confirmLabel="破棄して閉じる"
          cancelLabel="編集に戻る"
          onConfirm={() => {
            setIsConfirmingDiscard(false)
            onClose()
          }}
          onCancel={() => setIsConfirmingDiscard(false)}
        />
      )}
    </div>
  )
}
