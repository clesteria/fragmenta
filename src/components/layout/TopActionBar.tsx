import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Check,
  CheckSquare,
  Link2,
  Menu,
  MoreVertical,
  Plus,
  Search,
  X,
} from 'lucide-react'
import { useDismissableLayer } from '../../hooks/useDismissableLayer'
import type { PersistentNotification } from '../../hooks/notificationUtils'
import { MENU_SURFACE_CLASS } from '../ui/ContextMenu'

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
  bundleChains?: boolean
  onToggleBundleChains?: () => void
  notifications?: PersistentNotification[]
  onDismissNotification?: (id: string) => void
  onClearAllNotifications?: () => void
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
  bundleChains = true,
  onToggleBundleChains,
  notifications = [],
  onDismissNotification,
  onClearAllNotifications,
  onOpenMobileSidebar,
  onOpenCreateModal,
  onEnterSelectionMode,
  onSelectAllVisible,
  onClearSelection,
  onExitSelectionMode,
}: TopActionBarProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)
  const [isActionMenuOpen, setIsActionMenuOpen] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const notificationMenuRef = useRef<HTMLDivElement>(null)
  const actionMenuRef = useRef<HTMLDivElement>(null)
  const isSearchExpanded = isSearchOpen || searchQuery.length > 0
  const canStartSelection =
    !isReadOnly && visibleNotesCount > 0 && Boolean(onEnterSelectionMode)
  const canOpenActionMenu = Boolean(onToggleBundleChains) || canStartSelection

  useEffect(() => {
    if (notifications.length === 0) {
      setIsNotificationsOpen(false)
    }
  }, [notifications.length])

  useEffect(() => {
    if (isSelectionMode) {
      setIsActionMenuOpen(false)
    }
  }, [isSelectionMode])

  useDismissableLayer({
    isOpen: isNotificationsOpen && notifications.length > 0,
    onDismiss: () => setIsNotificationsOpen(false),
    containerRef: notificationMenuRef,
  })

  useDismissableLayer({
    isOpen: isActionMenuOpen && !isSelectionMode,
    onDismiss: () => setIsActionMenuOpen(false),
    containerRef: actionMenuRef,
  })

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
        {notifications.length > 0 && (
          <div ref={notificationMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsNotificationsOpen((prev) => !prev)}
              title={`通知 (${notifications.length}件)`}
              aria-label={`通知 (${notifications.length}件)`}
              aria-expanded={isNotificationsOpen}
              className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] text-[var(--th-danger)] transition-colors hover:brightness-95"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--th-danger)] px-1 text-[10px] leading-none font-bold text-white">
                {notifications.length > 99 ? '99+' : notifications.length}
              </span>
            </button>

            {isNotificationsOpen && (
              <div
                role="dialog"
                aria-label="通知一覧"
                className="absolute top-full right-0 z-50 mt-2 w-80 max-w-[calc(100vw-1.5rem)] rounded-xl border border-[var(--th-border)] bg-[var(--th-surface)] p-2 shadow-xl"
              >
                <div className="mb-1.5 flex items-center justify-between px-2 py-1">
                  <span className="text-xs font-semibold text-[var(--th-text-strong)]">
                    通知 ({notifications.length})
                  </span>
                  {onClearAllNotifications && (
                    <button
                      type="button"
                      onClick={() => {
                        onClearAllNotifications()
                        setIsNotificationsOpen(false)
                      }}
                      className="rounded px-1.5 py-0.5 text-[11px] font-medium text-[var(--th-text-muted)] transition-colors hover:bg-[var(--th-surface-hover)] hover:text-[var(--th-text)]"
                    >
                      すべてクリア
                    </button>
                  )}
                </div>

                <ul className="max-h-72 space-y-1.5 overflow-y-auto">
                  {notifications.map((item) => {
                    const isWarning = item.variant === 'warning'
                    return (
                      <li
                        key={item.id}
                        className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                          isWarning
                            ? 'border-[var(--th-warning-border)] bg-[var(--th-warning-soft)] text-[var(--th-warning-text)]'
                            : 'border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] text-[var(--th-danger-text)]'
                        }`}
                      >
                        {isWarning ? (
                          <AlertTriangle
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--th-warning)]"
                            aria-hidden="true"
                          />
                        ) : (
                          <AlertCircle
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--th-danger)]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="min-w-0 flex-1 break-words leading-relaxed">
                          {item.message}
                        </span>
                        {onDismissNotification && (
                          <button
                            type="button"
                            onClick={() => onDismissNotification(item.id)}
                            aria-label="通知を削除"
                            className="shrink-0 rounded p-0.5 transition-colors hover:bg-black/10 dark:hover:bg-white/10"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </div>
        )}

        {!isReadOnly && isSelectionMode ? (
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
          canOpenActionMenu && (
            <div ref={actionMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsActionMenuOpen((prev) => !prev)}
                title="表示・操作メニュー"
                aria-label="表示・操作メニュー"
                aria-expanded={isActionMenuOpen}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] text-[var(--th-text)] transition-colors hover:bg-black/5"
              >
                <MoreVertical className="h-4 w-4" aria-hidden="true" />
              </button>

              {isActionMenuOpen && (
                <div
                  role="menu"
                  aria-label="表示・操作メニュー"
                  className={`${MENU_SURFACE_CLASS} absolute top-full right-0 z-50 mt-2 w-56`}
                >
                  {onToggleBundleChains && (
                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={bundleChains}
                      onClick={() => {
                        onToggleBundleChains()
                        setIsActionMenuOpen(false)
                      }}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-medium text-[var(--th-text)] transition-colors hover:bg-[var(--th-surface-hover)]"
                    >
                      <span className="flex items-center gap-2">
                        <Link2 className="h-3.5 w-3.5 text-[var(--th-text-muted)]" aria-hidden="true" />
                        <span>連結付箋を束ねる</span>
                      </span>
                      {bundleChains && (
                        <Check
                          className="h-3.5 w-3.5 text-[var(--th-accent)]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  )}

                  {canStartSelection && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsActionMenuOpen(false)
                        onEnterSelectionMode?.()
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-[var(--th-text)] transition-colors hover:bg-[var(--th-surface-hover)]"
                    >
                      <CheckSquare
                        className="h-3.5 w-3.5 text-[var(--th-text-muted)]"
                        aria-hidden="true"
                      />
                      <span>複数選択</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )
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
