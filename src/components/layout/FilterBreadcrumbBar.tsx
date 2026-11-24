import { FolderX, RotateCcw, Tag as TagIcon, X } from 'lucide-react'
import type { Tag } from '../../types'

interface FilterBreadcrumbBarProps {
  selectedTags: Tag[]
  untaggedOnly: boolean
  onRemoveTag: (tagId: string) => void
  onClearUntagged: () => void
  onClearAll: () => void
}

/**
 * 適用中の絞り込み条件（タグ・未分類等）を横スクロール可能な荷札／ピル型チップ列で表示するバー。
 * 絞り込み条件が存在しない場合は非表示になる。
 */
export function FilterBreadcrumbBar({
  selectedTags,
  untaggedOnly,
  onRemoveTag,
  onClearUntagged,
  onClearAll,
}: FilterBreadcrumbBarProps) {
  const hasFilters = untaggedOnly || selectedTags.length > 0
  if (!hasFilters) {
    return null
  }

  return (
    <nav
      aria-label="適用中の絞り込み条件"
      className="flex items-center gap-2 border-b border-[#dbdbdc] bg-[#f7f7f9] px-3 py-1.5 md:px-6 dark:border-[#3e4451] dark:bg-[#1e2227]"
    >
      <button
        type="button"
        onClick={onClearAll}
        title="絞り込みをすべて解除"
        aria-label="絞り込みをすべて解除"
        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#dbdbdc] bg-white px-2 py-0.5 text-[11px] font-medium text-[#696c77] transition-colors hover:bg-[#f0f0f2] hover:text-[#383a42] dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#9da5b4] dark:hover:bg-[#2c313c] dark:hover:text-[#d7dae0]"
      >
        <RotateCcw className="h-3 w-3" aria-hidden="true" />
        <span>解除</span>
      </button>

      <div className="relative min-w-0 flex-1 overflow-hidden">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pr-6">
          {untaggedOnly && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#e5c07b]/60 bg-[#fdf4df] px-2 py-0.5 text-xs font-medium text-[#986801] dark:border-[#6e5a33] dark:bg-[#3b3325] dark:text-[#e5c07b]">
              <FolderX className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>未分類</span>
              <button
                type="button"
                onClick={onClearUntagged}
                aria-label="未分類フィルタを解除"
                className="ml-0.5 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          )}

          {selectedTags.map((tag) => (
            <span
              key={tag.id}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#4078f2]/25 bg-[#e2e8f8] px-2 py-0.5 text-xs font-medium text-[#2850a7] dark:border-[#61afef]/30 dark:bg-[#2c313c] dark:text-[#61afef]"
            >
              <TagIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{tag.name}</span>
              <button
                type="button"
                onClick={() => onRemoveTag(tag.id)}
                aria-label={`${tag.name}を解除`}
                className="ml-0.5 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>

        {/* 右端フェードマスク */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 bottom-0 w-6 bg-gradient-to-l from-[#f7f7f9] to-transparent dark:from-[#1e2227]"
        />
      </div>
    </nav>
  )
}
