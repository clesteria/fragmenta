import { useImperativeHandle, useRef, useState, type Ref } from 'react'
import { CheckSquare, Menu, Plus, Search, X } from 'lucide-react'

export interface TopActionBarHandle {
  focusSearch: () => void
}

interface TopActionBarProps {
  ref?: Ref<TopActionBarHandle>
  searchQuery: string
  onSearchChange: (query: string) => void
  isReadOnly?: boolean
  isSelectionMode?: boolean
  selectedCount?: number
  visibleNotesCount?: number
  onOpenMobileSidebar?: () => void
  onOpenCreateModal?: () => void
  onEnterSelectionMode?: () => void
  onSelectAllVisible?: () => void
  onClearSelection?: () => void
  onExitSelectionMode?: () => void
}

/**
 * メインエリア上部のグローバル操作バー（モバイルメニュー・検索・一括選択・新規作成）。
 */
export function TopActionBar({
  ref,
  searchQuery,
  onSearchChange,
  isReadOnly = false,
  isSelectionMode = false,
  selectedCount = 0,
  visibleNotesCount = 0,
  onOpenMobileSidebar,
  onOpenCreateModal,
  onEnterSelectionMode,
  onSelectAllVisible,
  onClearSelection,
  onExitSelectionMode,
}: TopActionBarProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const isSearchExpanded = isSearchOpen || searchQuery.length > 0

  const handleOpenSearch = () => {
    setIsSearchOpen(true)
    window.requestAnimationFrame(() => {
      searchInputRef.current?.focus()
    })
  }

  useImperativeHandle(ref, () => ({
    focusSearch: handleOpenSearch,
  }))

  const handleCloseOrClearSearch = () => {
    onSearchChange('')
    setIsSearchOpen(false)
  }

  return (
    <div className="flex items-center justify-between gap-2 border-b border-[var(--th-border)] bg-[var(--th-surface)] px-3 py-2.5 md:px-6 md:py-3">
      <div className="flex min-w-0 items-center gap-2">
        {onOpenMobileSidebar && (
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            title="メニューを開く"
            aria-label="メニューを開く"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--th-text-muted)] transition-colors hover:bg-[var(--th-sidebar)] hover:text-[var(--th-text)] md:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        )}

        {/* 展開式キーワード検索 */}
        <div
          className={`relative flex h-8 shrink-0 items-center overflow-hidden rounded-full border border-[var(--th-border)] bg-[var(--th-bg)] transition-[width] duration-200 ease-out ${
            isSearchExpanded
              ? 'w-44 focus-within:border-[var(--th-accent)] focus-within:ring-2 focus-within:ring-[var(--th-accent)]/20 sm:w-64'
              : 'w-8 hover:bg-[var(--th-sidebar)]'
          }`}
        >
          <button
            type="button"
            onClick={handleOpenSearch}
            title={isSearchExpanded ? undefined : 'キーワード検索'}
            aria-label={
              isSearchExpanded
                ? 'キーワード検索にフォーカス'
                : 'キーワード検索を開く'
            }
            className={`flex h-full w-[30px] shrink-0 items-center justify-center transition-colors ${
              isSearchExpanded
                ? 'text-[var(--th-text-subtle)]'
                : 'text-[var(--th-text-muted)] hover:text-[var(--th-text)]'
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
                    e.stopPropagation()
                    handleCloseOrClearSearch()
                  }
                }}
                placeholder="キーワード検索..."
                aria-label="キーワード検索"
                className="min-w-0 flex-1 bg-transparent py-1 pr-7 text-base text-[var(--th-text)] placeholder:text-[var(--th-text-subtle)] focus:outline-none md:text-sm"
              />
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleCloseOrClearSearch}
                title="検索をクリアして閉じる"
                aria-label="検索をクリアして閉じる"
                className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full p-0.5 text-[var(--th-text-muted)] hover:bg-black/6 hover:text-[var(--th-text)] dark:hover:bg-[var(--th-surface)]/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {!isReadOnly && (
          <>
            {isSelectionMode ? (
              <>
                <button
                  type="button"
                  disabled={visibleNotesCount === 0}
                  onClick={onSelectAllVisible}
                  className="rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1 text-xs font-medium text-[var(--th-text)] transition-colors hover:bg-black/5 disabled:opacity-45"
                >
                  すべて選択
                </button>
                <button
                  type="button"
                  disabled={selectedCount === 0}
                  onClick={onClearSelection}
                  className="rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1 text-xs font-medium text-[var(--th-text)] transition-colors hover:bg-black/5 disabled:opacity-45"
                >
                  選択解除
                </button>
                <button
                  type="button"
                  onClick={onExitSelectionMode}
                  title="選択終了"
                  aria-label="選択モードを終了"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--th-accent)] text-[var(--th-on-accent)] transition-colors hover:bg-[var(--th-accent-hover)]"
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
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] text-[var(--th-text)] transition-colors hover:bg-black/5"
                >
                  <CheckSquare className="h-4 w-4" aria-hidden="true" />
                </button>
              )
            )}
          </>
        )}

        {onOpenCreateModal && !isSelectionMode && (
          <button
            type="button"
            onClick={onOpenCreateModal}
            title="付箋作成"
            aria-label="付箋作成"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--th-accent)] text-[var(--th-on-accent)] shadow-xs transition-colors hover:bg-[var(--th-accent-hover)] md:hidden"
          >
            <Plus className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
