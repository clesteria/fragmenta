import { useState } from 'react'
import { CheckSquare, Pin, PinOff, Trash2, X } from 'lucide-react'
import { ConfirmDialog } from '../modal/ConfirmDialog'

interface TagManageBarProps {
  selectedCount: number
  totalCount: number
  selectedTagNames: string[]
  isExiting?: boolean
  onToggleSelectAll: () => void
  onBulkPin: (pinned: boolean) => Promise<void>
  onBulkDelete: (tagNames: string[]) => Promise<void>
  onExitManageMode: () => void
}

/**
 * タグ整理モード中に画面下部へ表示するフローティング操作バー（BulkActionBar と同系統 UI）。
 * モバイルでサイドバードロワーが開いた状態でも操作できるよう z-50 で最前面に表示する。
 */
export function TagManageBar({
  selectedCount,
  totalCount,
  selectedTagNames,
  isExiting = false,
  onToggleSelectAll,
  onBulkPin,
  onBulkDelete,
  onExitManageMode,
}: TagManageBarProps) {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const allSelected = totalCount > 0 && selectedCount === totalCount

  const handleBulkPin = async (pinned: boolean) => {
    if (selectedCount === 0 || isSubmitting) return
    setIsSubmitting(true)
    try {
      await onBulkPin(pinned)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (selectedCount === 0 || isSubmitting) return
    setIsSubmitting(true)
    try {
      await onBulkDelete(selectedTagNames)
      setIsConfirmingDelete(false)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <div
        className={`fixed bottom-4 left-1/2 z-50 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[var(--th-accent)]/70 bg-[var(--th-dock-bg)] px-3 py-2 text-xs text-[var(--th-dock-text)] shadow-2xl ring-1 ring-black/15 backdrop-blur-md sm:gap-2 sm:px-3.5 md:gap-2.5 md:px-4.5 md:py-2.5 md:text-sm dark:ring-white/10 ${
          isExiting
            ? 'animate-floating-exit pointer-events-none'
            : 'animate-floating-enter'
        }`}
      >
        <span className="shrink-0 rounded-full bg-[var(--th-accent)] px-2.5 py-0.5 text-xs font-semibold text-[var(--th-on-accent)] md:px-3 md:py-1 md:text-[13px]">
          {selectedCount}件選択
        </span>

        <div className="hidden h-4 w-px bg-[var(--th-surface)]/15 sm:block md:h-5" />

        <div className="flex flex-wrap items-center justify-center gap-1 md:gap-1.5">
          <button
            type="button"
            disabled={isSubmitting || totalCount === 0}
            onClick={onToggleSelectAll}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--th-dock-text)] transition-[background-color,color,transform] duration-150 hover:bg-[var(--th-surface)]/10 hover:text-white enabled:active:scale-95 disabled:opacity-45 motion-reduce:transition-none sm:px-2.5 sm:py-1.5 md:gap-1.5 md:px-3 md:text-[13px]"
          >
            <CheckSquare
              className="h-3.5 w-3.5 md:h-4 md:w-4"
              aria-hidden="true"
            />
            <span>{allSelected ? '全解除' : '全選択'}</span>
          </button>

          <button
            type="button"
            disabled={selectedCount === 0 || isSubmitting}
            onClick={() => void handleBulkPin(true)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--th-warning)] transition-[background-color,transform] duration-150 hover:bg-[var(--th-surface)]/10 enabled:active:scale-95 disabled:opacity-45 motion-reduce:transition-none sm:px-2.5 sm:py-1.5 md:gap-1.5 md:px-3 md:text-[13px]"
          >
            <Pin className="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
            <span>ピン留め</span>
          </button>

          <button
            type="button"
            disabled={selectedCount === 0 || isSubmitting}
            onClick={() => void handleBulkPin(false)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--th-dock-text)] transition-[background-color,color,transform] duration-150 hover:bg-[var(--th-surface)]/10 hover:text-white enabled:active:scale-95 disabled:opacity-45 motion-reduce:transition-none sm:px-2.5 sm:py-1.5 md:gap-1.5 md:px-3 md:text-[13px]"
          >
            <PinOff className="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
            <span>ピン解除</span>
          </button>

          <button
            type="button"
            disabled={selectedCount === 0 || isSubmitting}
            onClick={() => setIsConfirmingDelete(true)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--th-danger)] transition-[background-color,transform] duration-150 hover:bg-[var(--th-danger)]/20 enabled:active:scale-95 disabled:opacity-45 motion-reduce:transition-none sm:px-2.5 sm:py-1.5 md:gap-1.5 md:px-3 md:text-[13px]"
          >
            <Trash2 className="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
            <span>削除</span>
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onExitManageMode}
            title="タグ整理を終了"
            aria-label="タグ整理を終了"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#9da5b4] transition-[background-color,color,transform] duration-150 hover:bg-[var(--th-surface)]/10 hover:text-white enabled:active:scale-95 disabled:opacity-45 motion-reduce:transition-none sm:py-1.5 md:px-2.5 md:text-[13px]"
          >
            <X className="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {isConfirmingDelete && (
        <ConfirmDialog
          title={
            selectedCount === 1
              ? `タグ「${selectedTagNames[0]}」を削除しますか？`
              : `選択した ${selectedCount} 件のタグを削除しますか？`
          }
          description="すべての付箋から対象タグが除去されます（付箋本体は削除されません）。"
          isSubmitting={isSubmitting}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => setIsConfirmingDelete(false)}
        />
      )}
    </>
  )
}
