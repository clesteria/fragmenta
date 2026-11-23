import { useRef, useState } from 'react'
import {
  CheckSquare,
  ChevronRight,
  Menu,
  Plus,
  Search,
  X,
} from 'lucide-react'
import type { Tag } from '../../types'

interface BreadcrumbBarProps {
  selectedTags: Tag[]
  untaggedOnly: boolean
  searchQuery: string
  onSearchChange: (query: string) => void
  isReadOnly?: boolean
  isSelectionMode?: boolean
  selectedCount?: number
  visibleNotesCount?: number
  onNavigateBreadcrumb: (index: number) => void
  onRemoveTag: (tagId: string) => void
  onClearUntagged: () => void
  onOpenMobileSidebar?: () => void
  onOpenCreateModal?: () => void
  onEnterSelectionMode?: () => void
  onSelectAllVisible?: () => void
  onClearSelection?: () => void
  onExitSelectionMode?: () => void
}

export function BreadcrumbBar({
  selectedTags,
  untaggedOnly,
  searchQuery,
  onSearchChange,
  isReadOnly = false,
  isSelectionMode = false,
  selectedCount = 0,
  visibleNotesCount = 0,
  onNavigateBreadcrumb,
  onRemoveTag,
  onClearUntagged,
  onOpenMobileSidebar,
  onOpenCreateModal,
  onEnterSelectionMode,
  onSelectAllVisible,
  onClearSelection,
  onExitSelectionMode,
}: BreadcrumbBarProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const isSearchExpanded = isSearchOpen || searchQuery.length > 0

  const handleOpenSearch = () => {
    setIsSearchOpen(true)
    window.requestAnimationFrame(() => {
      searchInputRef.current?.focus()
    })
  }

  const handleCloseOrClearSearch = () => {
    onSearchChange('')
    setIsSearchOpen(false)
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-[#dbdbdc] bg-white px-3 py-2.5 md:px-6 md:py-3 dark:border-[#3e4451] dark:bg-[#21252b]">
      {onOpenMobileSidebar && (
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          title="メニューを開く"
          aria-label="メニューを開く"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#696c77] transition-colors hover:bg-[#f0f0f2] hover:text-[#383a42] md:hidden dark:text-[#9da5b4] dark:hover:bg-[#2c313c] dark:hover:text-[#d7dae0]"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      )}

      {/* 展開式キーワード検索 */}
      <div
        className={`relative flex h-8 shrink-0 items-center overflow-hidden rounded-full border border-[#dbdbdc] bg-[#fafafa] transition-[width] duration-200 ease-out dark:border-[#3e4451] dark:bg-[#282c34] ${
          isSearchExpanded
            ? 'w-44 focus-within:border-[#4078f2] focus-within:ring-2 focus-within:ring-[#4078f2]/20 sm:w-56 dark:focus-within:border-[#61afef] dark:focus-within:ring-[#61afef]/20'
            : 'w-8 hover:bg-[#f0f0f2] dark:hover:bg-[#2c313c]'
        }`}
      >
        <button
          type="button"
          onClick={handleOpenSearch}
          title={isSearchExpanded ? undefined : 'キーワード検索'}
          aria-label={isSearchExpanded ? 'キーワード検索にフォーカス' : 'キーワード検索を開く'}
          className={`flex h-full w-[30px] shrink-0 items-center justify-center transition-colors ${
            isSearchExpanded
              ? 'text-[#a0a1a7] dark:text-[#5c6370]'
              : 'text-[#696c77] hover:text-[#383a42] dark:text-[#9da5b4] dark:hover:text-[#d7dae0]'
          }`}
        >
          <Search className="h-4 w-4" aria-hidden="true" />
        </button>

        {isSearchExpanded && (
          <>
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onBlur={() => {
                if (!searchQuery) {
                  setIsSearchOpen(false)
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  handleCloseOrClearSearch()
                }
              }}
              placeholder="キーワード検索..."
              aria-label="キーワード検索"
              className="min-w-0 flex-1 bg-transparent py-1 pr-7 text-base text-[#383a42] placeholder:text-[#a0a1a7] focus:outline-none md:text-sm dark:text-[#abb2bf] dark:placeholder:text-[#5c6370]"
            />
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleCloseOrClearSearch}
              title="検索をクリアして閉じる"
              aria-label="検索をクリアして閉じる"
              className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full p-0.5 text-[#696c77] hover:bg-black/6 hover:text-[#383a42] dark:text-[#7f848e] dark:hover:bg-white/10 dark:hover:text-[#d7dae0]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      <nav aria-label="パンくずリスト" className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 text-sm">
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
            <ChevronRight className="h-4 w-4 text-[#a0a1a7] dark:text-[#5c6370]" aria-hidden="true" />
            <span className="inline-flex items-center gap-1 rounded-full bg-[#fdf4df] px-2.5 py-0.5 text-xs font-medium text-[#986801] dark:bg-[#3b3325] dark:text-[#e5c07b]">
              未分類
              <button
                type="button"
                onClick={onClearUntagged}
                aria-label="未分類フィルタを解除"
                className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          </>
        )}

        {selectedTags.map((tag, index) => (
          <div key={tag.id} className="flex items-center gap-1.5">
            <ChevronRight className="h-4 w-4 text-[#a0a1a7] dark:text-[#5c6370]" aria-hidden="true" />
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
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          </div>
        ))}
      </nav>

      {!isReadOnly && (
        <div className="flex shrink-0 items-center gap-1.5">
          {isSelectionMode ? (
            <>
              <button
                type="button"
                disabled={visibleNotesCount === 0}
                onClick={onSelectAllVisible}
                className="rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1 text-xs font-medium text-[#383a42] transition-colors hover:bg-black/5 disabled:opacity-45 dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
              >
                すべて選択
              </button>
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={onClearSelection}
                className="rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1 text-xs font-medium text-[#383a42] transition-colors hover:bg-black/5 disabled:opacity-45 dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
              >
                選択解除
              </button>
              <button
                type="button"
                onClick={onExitSelectionMode}
                title="選択終了"
                aria-label="選択モードを終了"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4078f2] text-white transition-colors hover:bg-[#3265d6] dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </>
          ) : (
            visibleNotesCount > 0 &&
            onEnterSelectionMode && (
              <button
                type="button"
                onClick={onEnterSelectionMode}
                title="選択"
                aria-label="選択モードを開始"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#dbdbdc] bg-white text-[#383a42] transition-colors hover:bg-black/5 dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
              >
                <CheckSquare className="h-4 w-4" aria-hidden="true" />
              </button>
            )
          )}
        </div>
      )}

      {onOpenCreateModal && !isSelectionMode && (
        <button
          type="button"
          onClick={onOpenCreateModal}
          title="新しい付箋を作成"
          aria-label="新しい付箋を作成"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#4078f2] text-white shadow-xs transition-colors hover:bg-[#3265d6] md:hidden dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
        >
          <Plus className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
