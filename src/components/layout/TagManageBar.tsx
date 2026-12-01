import { useState } from 'react'
import { CheckSquare, Pin, PinOff, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '../modal/ConfirmDialog'

interface TagManageBarProps {
  selectedCount: number
  totalCount: number
  selectedTagNames: string[]
  allSelectedPinned: boolean
  isExiting?: boolean
  onToggleSelectAll: () => void
  onBulkPin: (pinned: boolean) => Promise<void>
  onBulkDelete: (tagNames: string[]) => Promise<void>
}

/**
 * タグ整理モード中に画面下部へ表示するフローティング操作バー。
 * モバイルでサイドバードロワーが開いた状態でも操作できるよう z-50 で最前面に表示する。
 */
export function TagManageBar({
  selectedCount,
  totalCount,
  selectedTagNames,
  allSelectedPinned,
  isExiting = false,
  onToggleSelectAll,
  onBulkPin,
  onBulkDelete,
}: TagManageBarProps) {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const allSelected = totalCount > 0 && selectedCount === totalCount

  const handleTogglePin = async () => {
    if (selectedCount === 0 || isSubmitting) return
    setIsSubmitting(true)
    try {
      await onBulkPin(!allSelectedPinned)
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
        className={`fixed bottom-4 left-1/2 z-50 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center justify-center gap-1 rounded-2xl border border-[var(--th-accent)]/70 bg-[var(--th-dock-bg)] px-2.5 py-2 text-xs text-[var(--th-dock-text)] shadow-2xl ring-1 ring-black/15 backdrop-blur-md sm:gap-2 sm:px-3.5 md:gap-2.5 md:px-4.5 md:py-2.5 md:text-sm dark:ring-white/10 ${
          isExiting
            ? 'animate-floating-exit pointer-events-none'
            : 'animate-floating-enter'
        }`}
      >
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
          onClick={() => void handleTogglePin()}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--th-warning)] transition-[background-color,transform] duration-150 hover:bg-[var(--th-surface)]/10 enabled:active:scale-95 disabled:opacity-45 motion-reduce:transition-none sm:px-2.5 sm:py-1.5 md:gap-1.5 md:px-3 md:text-[13px]"
        >
          {allSelectedPinned ? (
            <>
              <PinOff
                className="h-3.5 w-3.5 md:h-4 md:w-4"
                aria-hidden="true"
              />
              <span>ピン解除</span>
            </>
          ) : (
            <>
              <Pin className="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
              <span>ピン留め</span>
            </>
          )}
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
