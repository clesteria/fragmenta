import { ChevronRight, X } from 'lucide-react'
import type { Tag } from '../../types'

interface BreadcrumbBarProps {
  selectedTags: Tag[]
  untaggedOnly: boolean
  onNavigateBreadcrumb: (index: number) => void
  onRemoveTag: (tagId: string) => void
  onClearUntagged: () => void
}

export function BreadcrumbBar({
  selectedTags,
  untaggedOnly,
  onNavigateBreadcrumb,
  onRemoveTag,
  onClearUntagged,
}: BreadcrumbBarProps) {
  return (
    <div className="flex flex-wrap items-center border-b border-[#dbdbdc] bg-white px-6 py-3 dark:border-[#3e4451] dark:bg-[#21252b]">
      <nav aria-label="パンくずリスト" className="flex flex-wrap items-center gap-1.5 text-sm">
        <button
          type="button"
          onClick={() => onNavigateBreadcrumb(-1)}
          className={`rounded-md px-2 py-1 font-medium transition-colors ${
            selectedTags.length === 0 && !untaggedOnly
              ? 'bg-[#f0f0f2] text-[#383a42] dark:bg-[#2c313c] dark:text-[#d7dae0]'
              : 'text-[#696c77] hover:bg-[#f0f0f2] hover:text-[#383a42] dark:text-[#7f848e] dark:hover:bg-[#2c313c] dark:hover:text-[#abb2bf]'
          }`}
        >
          すべて
        </button>

        {untaggedOnly && (
          <>
            <ChevronRight className="h-4 w-4 text-[#a0a1a7] dark:text-[#5c6370]" />
            <span className="inline-flex items-center gap-1 rounded-full bg-[#fdf4df] px-2.5 py-0.5 text-xs font-medium text-[#986801] dark:bg-[#3b3325] dark:text-[#e5c07b]">
              未分類
              <button
                type="button"
                onClick={onClearUntagged}
                aria-label="未分類フィルタを解除"
                className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          </>
        )}

        {selectedTags.map((tag, index) => (
          <div key={tag.id} className="flex items-center gap-1.5">
            <ChevronRight className="h-4 w-4 text-[#a0a1a7] dark:text-[#5c6370]" />
            <span className="inline-flex items-center gap-1 rounded-full bg-[#e2e8f8] px-2.5 py-0.5 text-xs font-medium text-[#2850a7] dark:bg-[#2c313c] dark:text-[#61afef]">
              <button
                type="button"
                onClick={() => onNavigateBreadcrumb(index)}
                className="hover:underline"
              >
                {tag.name}
              </button>
              <button
                type="button"
                onClick={() => onRemoveTag(tag.id)}
                aria-label={`${tag.name}を解除`}
                className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          </div>
        ))}
      </nav>
    </div>
  )
}
