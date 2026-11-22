import { useState } from 'react'
import { ArrowDown, ArrowUp, GripVertical, X } from 'lucide-react'
import { getNoteSummary } from '../../domain'
import type { Note } from '../../types'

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
    if (isSubmitting) return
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
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#e5e5e6] bg-[#fafafa] shadow-2xl dark:border-[#181a1f] dark:bg-[#21252b]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#e5e5e6] px-5 py-3.5 dark:border-[#181a1f]">
          <div>
            <h2 className="text-sm font-bold text-[#383a42] dark:text-[#d7dae0]">
              {title}
            </h2>
            <p className="mt-0.5 text-[11px] text-[#696c77] dark:text-[#7f848e]">
              ドラッグまたは上下ボタンで表示順を変更できます
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="閉じる"
            className="rounded-lg p-1.5 text-[#696c77] hover:bg-black/5 hover:text-[#383a42] dark:text-[#9da5b4] dark:hover:bg-[#2c313c] dark:hover:text-[#d7dae0]"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto p-4">
          {orderedNotes.map((note, index) => {
            const firstLine =
              note.content.split(/\r?\n/).find((l) => l.trim().length > 0) ?? ''
            const preview =
              getNoteSummary(firstLine, 60) || getNoteSummary(note.content, 60) || note.id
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
                className={`flex items-center gap-2 rounded-xl border bg-white px-3 py-2 text-xs transition-all dark:bg-[#282c34] ${
                  isDragging
                    ? 'opacity-50'
                    : isDragOver
                      ? 'border-[#4078f2] ring-2 ring-[#4078f2]/30 dark:border-[#61afef] dark:ring-[#61afef]/30'
                      : 'border-[#dbdbdc] dark:border-[#3e4451]'
                }`}
              >
                <span
                  className="cursor-grab text-[#a0a1a7] active:cursor-grabbing dark:text-[#5c6370]"
                  aria-hidden="true"
                >
                  <GripVertical className="h-4 w-4" />
                </span>
                <span className="w-5 shrink-0 text-right font-mono text-[11px] text-[#a0a1a7] dark:text-[#5c6370]">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium text-[#383a42] dark:text-[#d7dae0]">
                  {preview}
                </span>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    disabled={index === 0 || isSubmitting}
                    onClick={() => moveItem(index, index - 1)}
                    title="上へ移動"
                    aria-label={`${preview} を上へ移動`}
                    className="rounded p-1 text-[#696c77] hover:bg-black/6 hover:text-[#383a42] disabled:opacity-30 dark:text-[#9da5b4] dark:hover:bg-[#2c313c] dark:hover:text-[#d7dae0]"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={index === orderedNotes.length - 1 || isSubmitting}
                    onClick={() => moveItem(index, index + 1)}
                    title="下へ移動"
                    aria-label={`${preview} を下へ移動`}
                    className="rounded p-1 text-[#696c77] hover:bg-black/6 hover:text-[#383a42] disabled:opacity-30 dark:text-[#9da5b4] dark:hover:bg-[#2c313c] dark:hover:text-[#d7dae0]"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        <div className="flex justify-end gap-2 border-t border-[#e5e5e6] px-5 py-3 dark:border-[#181a1f]">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-lg border border-[#dbdbdc] px-3 py-1.5 text-xs font-medium text-[#383a42] hover:bg-black/5 disabled:opacity-50 dark:border-[#3e4451] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
          >
            キャンセル
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void handleSave()}
            className="rounded-lg bg-[#4078f2] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#3265d6] disabled:opacity-50 dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
          >
            保存
          </button>
        </div>
      </div>
    </div>
  )
}
