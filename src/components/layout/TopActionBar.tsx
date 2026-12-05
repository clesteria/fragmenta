import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Download,
  LayoutGrid,
  Menu,
  Monitor,
  Moon,
  PanelLeftOpen,
  RefreshCw,
  Rows3,
  Search,
  Settings,
  Sun,
  Upload,
  X,
} from 'lucide-react'
import type { StorageMode } from '../../byos'
import { useDismissableLayer } from '../../hooks/useDismissableLayer'
import type { PersistentNotification } from '../../hooks/notificationUtils'
import {
  ACCENT_COLOR_OPTIONS,
  type AccentColor,
  type ThemePreference,
} from '../../hooks/useTheme'
import type { LayoutMode } from '../../types'
import { MENU_SURFACE_CLASS } from '../ui/ContextMenu'

const LAYOUT_OPTIONS: Array<{
  value: LayoutMode
  label: string
  Icon: typeof LayoutGrid
}> = [
  { value: 'masonry', label: 'タイル', Icon: LayoutGrid },
  { value: 'single', label: 'リスト', Icon: Rows3 },
]

const THEME_OPTIONS: Array<{
  value: ThemePreference
  label: string
  Icon: typeof Monitor
}> = [
  { value: 'system', label: 'システム', Icon: Monitor },
  { value: 'light', label: 'ライト', Icon: Sun },
  { value: 'dark', label: 'ダーク', Icon: Moon },
]

export interface TopActionBarHandle {
  focusSearch: () => void
}

interface TopActionBarProps {
  ref?: Ref<TopActionBarHandle>
  searchQuery: string
  onSearchChange: (query: string) => void
  bundleChains?: boolean
  onToggleBundleChains?: () => void
  layoutMode?: LayoutMode
  onChangeLayoutMode?: (mode: LayoutMode) => void
  themePreference?: ThemePreference
  onThemeChange?: (preference: ThemePreference) => void
  accentColor?: AccentColor
  onAccentColorChange?: (color: AccentColor) => void
  storageMode?: StorageMode
  storageProviderLabel?: string
  isAuthenticated?: boolean
  isSyncing?: boolean
  hasPendingChanges?: boolean
  onSyncNow?: () => void
  onOpenAbout?: () => void
  onOpenStorageSettings?: () => void
  totalNotesCount?: number
  onExportRepositoryZip?: () => Promise<void>
  onExportWorkspaceJson?: () => Promise<void>
  onSelectImportFile?: (file: File) => Promise<void>
  isImporting?: boolean
  notifications?: PersistentNotification[]
  onDismissNotification?: (id: string) => void
  onClearAllNotifications?: () => void
  onOpenMobileSidebar?: () => void
}

/**
 * メインエリア上部のグローバル操作バー（モバイルメニュー・検索・表示/システムメニュー）。
 */
export function TopActionBar({
  ref,
  searchQuery,
  onSearchChange,
  bundleChains = true,
  onToggleBundleChains,
  layoutMode = 'masonry',
  onChangeLayoutMode,
  themePreference = 'system',
  onThemeChange,
  accentColor = 'red',
  onAccentColorChange,
  storageMode = 'local',
  storageProviderLabel = '外部ストレージ',
  isAuthenticated = false,
  isSyncing = false,
  hasPendingChanges = false,
  onSyncNow,
  onOpenAbout,
  onOpenStorageSettings,
  totalNotesCount = 0,
  onExportRepositoryZip,
  onExportWorkspaceJson,
  onSelectImportFile,
  isImporting = false,
  notifications = [],
  onDismissNotification,
  onClearAllNotifications,
  onOpenMobileSidebar,
}: TopActionBarProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)
  const [isActionMenuOpen, setIsActionMenuOpen] = useState(false)
  const [isAccentPopoverOpen, setIsAccentPopoverOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const notificationMenuRef = useRef<HTMLDivElement>(null)
  const actionMenuRef = useRef<HTMLDivElement>(null)
  const importInputRef = useRef<HTMLInputElement>(null)
  const isSearchExpanded = isSearchOpen || searchQuery.length > 0
  const hasDisplayGroup =
    Boolean(onToggleBundleChains) ||
    Boolean(onChangeLayoutMode) ||
    Boolean(onThemeChange) ||
    Boolean(onAccentColorChange)
  const currentAccentOption =
    ACCENT_COLOR_OPTIONS.find((opt) => opt.id === accentColor) ??
    ACCENT_COLOR_OPTIONS[0]
  const hasDataGroup =
    Boolean(onExportRepositoryZip) ||
    Boolean(onExportWorkspaceJson) ||
    Boolean(onSelectImportFile)
  const hasSystemGroup =
    Boolean(onOpenAbout) || Boolean(onOpenStorageSettings) || Boolean(storageMode)
  const canOpenActionMenu = hasDisplayGroup || hasDataGroup || hasSystemGroup
  const storageStatusLabel =
    storageMode === 'local'
      ? 'このブラウザに保存'
      : isAuthenticated
        ? `${storageProviderLabel}連携（編集可能）`
        : `${storageProviderLabel}連携（閲覧専用）`

  useEffect(() => {
    if (notifications.length === 0) {
      setIsNotificationsOpen(false)
    }
  }, [notifications.length])

  useDismissableLayer({
    isOpen: isNotificationsOpen && notifications.length > 0,
    onDismiss: () => setIsNotificationsOpen(false),
    containerRef: notificationMenuRef,
  })

  useDismissableLayer({
    isOpen: isActionMenuOpen,
    onDismiss: () => {
      setIsActionMenuOpen(false)
      setIsAccentPopoverOpen(false)
    },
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
    <div className="flex items-center justify-between gap-2 bg-[var(--th-header-bg)] px-3 py-2.5 md:px-6 md:py-3">
      <div className="flex min-w-0 items-center gap-2">
        {onOpenMobileSidebar && (
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            title="メニューを開く"
            aria-label="メニューを開く"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--th-text-muted)] transition-colors hover:bg-[var(--th-sidebar)] hover:text-[var(--th-text)] md:hidden"
          >
            <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
          </button>
        )}

        {/* 展開式キーワード検索 */}
        <div
          className={`relative flex h-8 shrink-0 items-center overflow-hidden rounded-full border-2 border-[var(--th-border-strong)] bg-[var(--th-bg)] transition-[width] duration-200 ease-out ${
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
            className={`flex h-full w-7 shrink-0 items-center justify-center transition-colors ${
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
                className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full p-0.5 text-[var(--th-text-muted)] transition-[background-color,color,transform] duration-150 hover:bg-black/6 hover:text-[var(--th-text)] active:scale-95 motion-reduce:transition-none dark:hover:bg-[var(--th-surface)]/10"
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
              className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] text-[var(--th-danger)] transition-[filter,transform] duration-150 hover:brightness-95 active:scale-95 motion-reduce:transition-none"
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

        {canOpenActionMenu && (
          <div ref={actionMenuRef} className="relative">
            {onSelectImportFile && (
              <input
                ref={importInputRef}
                type="file"
                accept=".json,.zip,application/json,application/zip"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) {
                    void onSelectImportFile(file)
                  }
                  e.target.value = ''
                }}
              />
            )}
            <button
              type="button"
              onClick={() => {
                setIsActionMenuOpen((prev) => {
                  const next = !prev
                  if (!next) setIsAccentPopoverOpen(false)
                  return next
                })
              }}
              title="表示・操作メニュー"
              aria-label="表示・操作メニュー"
              aria-expanded={isActionMenuOpen}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--th-text-muted)] transition-colors hover:bg-[var(--th-sidebar)] hover:text-[var(--th-text)] active:scale-95 motion-reduce:transition-none"
            >
              <Menu className="h-4.5 w-4.5" aria-hidden="true" />
            </button>

            {isActionMenuOpen && (
              <div
                role="menu"
                aria-label="表示・操作メニュー"
                className={`${MENU_SURFACE_CLASS} absolute top-full right-0 z-50 mt-2 w-64`}
              >
                {onOpenAbout && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsActionMenuOpen(false)
                        onOpenAbout()
                      }}
                      className="flex w-full items-center px-3 py-2 text-left text-xs font-medium text-[var(--th-text)] transition-colors hover:bg-[var(--th-surface-hover)]"
                    >
                      このアプリについて
                    </button>
                    {(hasDisplayGroup || hasDataGroup || Boolean(storageMode)) && (
                      <div className="my-1 border-t border-[var(--th-border)]" />
                    )}
                  </>
                )}

                {onToggleBundleChains && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={bundleChains}
                    onClick={onToggleBundleChains}
                    className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs font-medium text-[var(--th-text-muted)] transition-colors hover:bg-[var(--th-surface-hover)] hover:text-[var(--th-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--th-accent)]"
                  >
                    <span>連結付箋を束ねる</span>
                    <span
                      aria-hidden="true"
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors motion-reduce:transition-none ${
                        bundleChains
                          ? 'border-[var(--th-accent)] bg-[var(--th-accent)]'
                          : 'border-[var(--th-border-strong)] bg-[var(--th-sidebar)]'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform motion-reduce:transition-none ${
                          bundleChains ? 'translate-x-[18px]' : 'translate-x-0.5'
                        }`}
                      />
                    </span>
                  </button>
                )}

                {onChangeLayoutMode && (
                  <div className="hidden items-center justify-between gap-2 px-3 py-1.5 md:flex">
                    <span className="text-xs font-medium text-[var(--th-text-muted)]">
                      表示
                    </span>
                    <div
                      role="group"
                      aria-label="表示レイアウト"
                      className="inline-flex items-center rounded-lg border border-[var(--th-border)] bg-[var(--th-sidebar)] p-0.5"
                    >
                      {LAYOUT_OPTIONS.map(({ value, label, Icon }) => {
                        const active = layoutMode === value
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() => onChangeLayoutMode(value)}
                            aria-pressed={active}
                            title={`${label}表示`}
                            aria-label={`${label}表示`}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                              active
                                ? 'bg-[var(--th-accent-soft)] text-[var(--th-accent-text)] shadow-2xs'
                                : 'text-[var(--th-text-muted)] hover:text-[var(--th-text)]'
                            }`}
                          >
                            <Icon
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            {active && <span>{label}</span>}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {onThemeChange && (
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5">
                    <span className="text-xs font-medium text-[var(--th-text-muted)]">
                      テーマ
                    </span>
                    <div
                      role="group"
                      aria-label="カラーテーマ"
                      className="inline-flex items-center rounded-lg border border-[var(--th-border)] bg-[var(--th-sidebar)] p-0.5"
                    >
                      {THEME_OPTIONS.map(({ value, label, Icon }) => {
                        const active = themePreference === value
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() => onThemeChange(value)}
                            aria-pressed={active}
                            title={label}
                            aria-label={label}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                              active
                                ? 'bg-[var(--th-accent-soft)] text-[var(--th-accent-text)] shadow-2xs'
                                : 'text-[var(--th-text-muted)] hover:text-[var(--th-text)]'
                            }`}
                          >
                            <Icon
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            {active && <span>{label}</span>}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {onAccentColorChange && (
                  <div className="relative flex items-center justify-between gap-2 px-3 py-1.5">
                    <span className="text-xs font-medium text-[var(--th-text-muted)]">
                      アクセントカラー
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAccentPopoverOpen((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={isAccentPopoverOpen}
                      aria-label={`アクセントカラーを変更（現在: ${currentAccentOption.label}）`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--th-border)] bg-[var(--th-sidebar)] px-2.5 py-1 text-[11px] font-medium text-[var(--th-text)] transition-colors hover:bg-[var(--th-surface-hover)]"
                    >
                      <span
                        aria-hidden="true"
                        className={`h-3 w-3 shrink-0 rounded-full border ${currentAccentOption.swatchClass}`}
                      />
                      <span>{currentAccentOption.label}</span>
                    </button>

                    {isAccentPopoverOpen && (
                      <div
                        role="listbox"
                        aria-label="アクセントカラーを選択"
                        className="absolute top-full right-3 z-10 mt-1 flex items-center gap-2 rounded-xl border border-[var(--th-border)] bg-[var(--th-surface)] p-2.5 shadow-xl"
                      >
                        {ACCENT_COLOR_OPTIONS.map((option) => {
                          const isSelected = option.id === accentColor
                          return (
                            <button
                              key={option.id}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => {
                                onAccentColorChange(option.id)
                                setIsAccentPopoverOpen(false)
                              }}
                              title={option.label}
                              aria-label={option.label}
                              className={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${option.swatchClass} ${
                                isSelected
                                  ? 'ring-2 ring-[var(--th-accent)] ring-offset-2 ring-offset-[var(--th-surface)]'
                                  : ''
                              }`}
                            />
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}

                {hasDataGroup && (
                  <>
                    {hasDisplayGroup && (
                      <div className="my-1 border-t border-[var(--th-border)]" />
                    )}

                    {(onExportRepositoryZip || onExportWorkspaceJson) && (
                      <div className="flex items-center justify-between gap-2 px-3 py-1.5">
                        <span className="text-xs font-medium text-[var(--th-text-muted)]">
                          エクスポート
                        </span>
                        <div
                          role="group"
                          aria-label="データエクスポート"
                          className="inline-flex items-center gap-1.5"
                        >
                          {onExportRepositoryZip && (
                            <button
                              type="button"
                              disabled={isExporting}
                              onClick={() => {
                                setIsExporting(true)
                                void onExportRepositoryZip().finally(() =>
                                  setIsExporting(false),
                                )
                              }}
                              title="完全バックアップ ZIP をエクスポート"
                              className="inline-flex items-center gap-1 rounded-md border border-[var(--th-border)] bg-[var(--th-surface)] px-2 py-1 text-[11px] font-medium text-[var(--th-text)] shadow-2xs transition-colors hover:border-[var(--th-border-strong)] hover:bg-[var(--th-surface-hover)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <Download
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span>ZIP</span>
                            </button>
                          )}
                          {onExportWorkspaceJson && (
                            <button
                              type="button"
                              disabled={totalNotesCount === 0 || isExporting}
                              onClick={() => {
                                setIsExporting(true)
                                void onExportWorkspaceJson().finally(() =>
                                  setIsExporting(false),
                                )
                              }}
                              title="ワークスペース JSON をエクスポート"
                              className="inline-flex items-center gap-1 rounded-md border border-[var(--th-border)] bg-[var(--th-surface)] px-2 py-1 text-[11px] font-medium text-[var(--th-text)] shadow-2xs transition-colors hover:border-[var(--th-border-strong)] hover:bg-[var(--th-surface-hover)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <Download
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span>JSON</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {onSelectImportFile && (
                      <div className="flex items-center justify-between gap-2 px-3 py-1.5">
                        <span className="text-xs font-medium text-[var(--th-text-muted)]">
                          インポート
                        </span>
                        <button
                          type="button"
                          disabled={isImporting}
                          onClick={() => {
                            setIsActionMenuOpen(false)
                            importInputRef.current?.click()
                          }}
                          title="ZIP または JSON ファイルをインポート"
                          aria-label="ZIP または JSON ファイルをインポート"
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--th-border)] bg-[var(--th-surface)] px-2 py-1 text-[11px] font-medium text-[var(--th-text)] shadow-2xs transition-colors hover:border-[var(--th-border-strong)] hover:bg-[var(--th-surface-hover)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Upload
                            className="h-3 w-3 shrink-0"
                            aria-hidden="true"
                          />
                          <span>ZIP / JSON</span>
                        </button>
                      </div>
                    )}
                  </>
                )}

                {(hasDisplayGroup || hasDataGroup) && (
                  <div className="my-1 border-t border-[var(--th-border)]" />
                )}

                <div className="flex items-center justify-between gap-2 px-3 py-1.5 text-[11px] text-[var(--th-text-muted)]">
                  <span className="truncate">{storageStatusLabel}</span>
                  <div className="flex shrink-0 items-center gap-0.5">
                    {storageMode === 'remote' && onSyncNow && (
                      <button
                        type="button"
                        disabled={isSyncing || hasPendingChanges}
                        onClick={onSyncNow}
                        title={
                          hasPendingChanges
                            ? '未同期の変更を保存または破棄してから更新してください'
                            : '最新の状態に更新'
                        }
                        aria-label={
                          hasPendingChanges
                            ? '未同期の変更を保存または破棄してから更新してください'
                            : '最新の状態に更新'
                        }
                        className="rounded p-1 transition-colors hover:bg-black/6 hover:text-[var(--th-text)] disabled:cursor-not-allowed disabled:opacity-45 dark:hover:bg-[var(--th-surface)]/10"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                    {onOpenStorageSettings && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsActionMenuOpen(false)
                          onOpenStorageSettings()
                        }}
                        title="保存先・外部連携を設定"
                        aria-label="保存先・外部連携を設定"
                        className="rounded p-1 transition-colors hover:bg-black/6 hover:text-[var(--th-text)] dark:hover:bg-[var(--th-surface)]/10"
                      >
                        <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
