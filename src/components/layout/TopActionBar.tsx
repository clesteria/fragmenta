import {
  createEffect,
  createSignal,
  For,
  onCleanup,
  onMount,
  Show,
} from 'solid-js'
import { Dynamic } from 'solid-js/web'
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  Check,
  Download,
  KeyRound,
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
  Zap,
} from 'lucide-solid'
import type { StorageMode } from '../../byos'
import { DEFAULT_LOCALE, type Locale } from '../../domain/i18n'
import {
  focusInitialMenuItem,
  handleMenuArrowNavigation,
  useDismissableLayer,
} from '../../hooks'
import type { PersistentNotification } from '../../hooks/notificationUtils'
import {
  ACCENT_COLOR_OPTIONS,
  type AccentColor,
  type ThemePreference,
} from '../../hooks/useTheme'
import type { LayoutMode, NoteSortBy } from '../../types'
import { ActionButton } from '../ui/ActionButton'
import { MENU_SURFACE_CLASS } from '../ui/ContextMenu'
import {
  FilterBreadcrumbBar,
  type FilterBreadcrumbBarProps,
} from './FilterBreadcrumbBar'
import { countActiveFilterConditions } from './filterBreadcrumbUtils'

const LAYOUT_OPTIONS: Array<{
  value: LayoutMode
  label: string
  ariaLabel: string
  Icon: typeof LayoutGrid
}> = [
  {
    value: 'masonry',
    label: 'Grid',
    ariaLabel: 'Grid layout',
    Icon: LayoutGrid,
  },
  { value: 'single', label: 'List', ariaLabel: 'List layout', Icon: Rows3 },
]

const THEME_OPTIONS: Array<{
  value: ThemePreference
  label: string
  ariaLabel: string
  Icon: typeof Monitor
}> = [
  {
    value: 'system',
    label: 'System',
    ariaLabel: 'System theme',
    Icon: Monitor,
  },
  { value: 'light', label: 'Light', ariaLabel: 'Light theme', Icon: Sun },
  { value: 'dark', label: 'Dark', ariaLabel: 'Dark theme', Icon: Moon },
]

const LOCALE_OPTIONS: Array<{
  value: Locale
  label: string
  ariaLabel: string
}> = [
  { value: 'en', label: 'EN', ariaLabel: 'English' },
  { value: 'ja', label: 'JA', ariaLabel: 'Japanese' },
]

const SORT_OPTIONS: Array<{ value: NoteSortBy; label: string }> = [
  { value: 'custom', label: 'Custom' },
  { value: 'updated_at_desc', label: 'Updated (newest)' },
  { value: 'updated_at_asc', label: 'Updated (oldest)' },
  { value: 'created_at_desc', label: 'Created (newest)' },
  { value: 'created_at_asc', label: 'Created (oldest)' },
]

export interface TopActionBarHandle {
  focusSearch: () => void
  toggleActionMenu: () => boolean
  toggleSortMenu: () => boolean
}

interface TopActionBarProps {
  onHandleReady?: (handle: TopActionBarHandle) => void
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
  locale?: Locale
  onLocaleChange?: (locale: Locale) => void
  storageMode?: StorageMode
  storageProviderLabel?: string
  canAutoSync?: boolean
  autoSyncEnabled?: boolean
  onToggleAutoSync?: () => void
  isAuthenticated?: boolean
  isSyncing?: boolean
  hasPendingChanges?: boolean
  onSyncNow?: () => void
  onOpenAbout?: () => void
  onOpenStorageSettings?: () => void
  totalNotesCount?: number
  cardsCount?: number
  sortBy?: NoteSortBy
  isReadOnly?: boolean
  onSortByChange?: (sort: NoteSortBy) => void
  onOpenSortModal?: () => void
  onSaveCurrentAsDeck?: () => void
  onExportWorkspaceJsonGz?: () => Promise<void>
  onSelectImportFile?: (file: File) => Promise<void>
  isImporting?: boolean
  notifications?: PersistentNotification[]
  onDismissNotification?: (id: string) => void
  onClearAllNotifications?: () => void
  onOpenMobileSidebar?: () => void
  filterProps?: Omit<
    FilterBreadcrumbBarProps,
    'variant' | 'searchQuery' | 'onClearSearchQuery'
  >
}

/**
 * メインエリア上部のグローバル操作バー（モバイルメニュー・検索・表示/システムメニュー）。
 */
export function TopActionBar(props: TopActionBarProps) {
  const [isSearchOpen, setIsSearchOpen] = createSignal(false)
  const [isDesktop, setIsDesktop] = createSignal(
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 768px)').matches
      : true,
  )
  const [isNotificationsOpen, setIsNotificationsOpen] = createSignal(false)
  const [isActionMenuOpen, setIsActionMenuOpen] = createSignal(false)
  const [isSortMenuOpen, setIsSortMenuOpen] = createSignal(false)
  const [isAccentPopoverOpen, setIsAccentPopoverOpen] = createSignal(false)
  const [isExporting, setIsExporting] = createSignal(false)

  let searchTriggerEl: HTMLButtonElement | undefined
  let searchPanelEl: HTMLDivElement | undefined
  let searchInputEl: HTMLInputElement | undefined
  let notificationPanelEl: HTMLDivElement | undefined
  let actionMenuEl: HTMLDivElement | undefined
  let actionMenuButtonEl: HTMLButtonElement | undefined
  let actionMenuPanelEl: HTMLDivElement | undefined
  let sortMenuEl: HTMLDivElement | undefined
  let sortMenuPanelEl: HTMLDivElement | undefined
  let importInputEl: HTMLInputElement | undefined

  const bundleChains = () => props.bundleChains ?? true
  const layoutMode = () => props.layoutMode ?? 'masonry'
  const themePreference = () => props.themePreference ?? 'system'
  const accentColor = () => props.accentColor ?? 'red'
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const storageMode = () => props.storageMode ?? 'local'
  const storageProviderLabel = () =>
    props.storageProviderLabel ?? 'remote storage'
  const isAuthenticated = () => props.isAuthenticated ?? false
  const isSyncing = () => props.isSyncing ?? false
  const hasPendingChanges = () => props.hasPendingChanges ?? false
  const totalNotesCount = () => props.totalNotesCount ?? 0
  const showCardsCount = () => props.cardsCount !== undefined
  const cardsCount = () => props.cardsCount ?? 0
  const cardsUnit = () => (cardsCount() === 1 ? 'card' : 'cards')
  const cardsCountLabel = () => `${cardsCount()} ${cardsUnit()}`
  const canOpenSortMenu = () =>
    !props.isReadOnly &&
    props.sortBy !== undefined &&
    Boolean(props.onSortByChange)
  const currentSortOption = () =>
    SORT_OPTIONS.find((opt) => opt.value === props.sortBy) ?? SORT_OPTIONS[1]
  const sortTriggerLabel = () =>
    `Cards sort order (${currentSortOption().label})`
  const isImporting = () => props.isImporting ?? false
  const notifications = () => props.notifications ?? []
  const hasActionableNotification = () =>
    notifications().some(
      (item) => Array.isArray(item.actions) && item.actions.length > 0,
    )
  const hasDismissibleNotifications = () =>
    notifications().some((item) => item.dismissible !== false)

  const hasActiveSearchQuery = () => props.searchQuery.trim().length > 0
  const mobileConditionCount = () =>
    props.filterProps
      ? countActiveFilterConditions({
          ...props.filterProps,
          searchQuery: props.searchQuery,
        })
      : hasActiveSearchQuery()
        ? 1
        : 0
  const canSaveCurrentAsDeck = () =>
    !props.isReadOnly &&
    Boolean(props.onSaveCurrentAsDeck) &&
    mobileConditionCount() > 0
  const isSearchTriggerActive = () =>
    isDesktop() ? hasActiveSearchQuery() : mobileConditionCount() > 0
  const hasDisplayGroup = () =>
    Boolean(props.onToggleBundleChains) ||
    Boolean(props.onChangeLayoutMode) ||
    Boolean(props.onThemeChange) ||
    Boolean(props.onAccentColorChange) ||
    Boolean(props.onLocaleChange)
  const currentAccentOption = () =>
    ACCENT_COLOR_OPTIONS.find((opt) => opt.id === accentColor()) ??
    ACCENT_COLOR_OPTIONS[0]
  const hasDataGroup = () =>
    Boolean(props.onExportWorkspaceJsonGz) || Boolean(props.onSelectImportFile)
  const hasSystemGroup = () =>
    Boolean(props.onOpenAbout) ||
    Boolean(props.onOpenStorageSettings) ||
    Boolean(storageMode())
  const canOpenActionMenu = () =>
    hasDisplayGroup() || hasDataGroup() || hasSystemGroup()
  const storageStatusLabel = () =>
    storageMode() === 'local'
      ? 'Saved in this browser'
      : isAuthenticated()
        ? `${storageProviderLabel()} (editable)`
        : `${storageProviderLabel()} (read-only)`

  createEffect(() => {
    if (notifications().length === 0) {
      setIsNotificationsOpen(false)
    }
  })

  useDismissableLayer({
    isOpen: () => isNotificationsOpen() && notifications().length > 0,
    onDismiss: () => setIsNotificationsOpen(false),
    containerRef: () => notificationPanelEl,
    ignoreRefs: () => [actionMenuButtonEl],
  })

  useDismissableLayer({
    isOpen: isActionMenuOpen,
    onDismiss: () => {
      setIsActionMenuOpen(false)
      setIsAccentPopoverOpen(false)
    },
    containerRef: () => actionMenuEl,
  })

  useDismissableLayer({
    isOpen: isSortMenuOpen,
    onDismiss: () => setIsSortMenuOpen(false),
    containerRef: () => sortMenuEl,
  })

  const handleOpenSearch = () => {
    setIsSearchOpen(true)
    window.requestAnimationFrame(() => {
      searchInputEl?.focus()
    })
  }

  const handleToggleSearch = () => {
    if (isSearchOpen()) {
      setIsSearchOpen(false)
      return
    }
    handleOpenSearch()
  }

  const handleCloseOrClearSearch = () => {
    props.onSearchChange('')
    setIsSearchOpen(false)
  }

  useDismissableLayer({
    isOpen: isSearchOpen,
    onDismiss: () => setIsSearchOpen(false),
    onEscape: () => {
      if (document.activeElement === searchInputEl) {
        handleCloseOrClearSearch()
      } else {
        setIsSearchOpen(false)
      }
    },
    containerRef: () => searchPanelEl,
    ignoreRefs: () => [searchTriggerEl],
  })

  const handleToggleActionMenu = (): boolean => {
    if (!canOpenActionMenu()) return false
    if (isNotificationsOpen()) {
      setIsNotificationsOpen(false)
    }
    if (isSortMenuOpen()) {
      setIsSortMenuOpen(false)
    }
    const next = !isActionMenuOpen()
    setIsActionMenuOpen(next)
    if (!next) {
      setIsAccentPopoverOpen(false)
    } else {
      window.requestAnimationFrame(() => {
        focusInitialMenuItem(actionMenuPanelEl)
      })
    }
    return true
  }

  const handleToggleSortMenu = (): boolean => {
    if (!canOpenSortMenu()) return false
    if (isNotificationsOpen()) {
      setIsNotificationsOpen(false)
    }
    if (isActionMenuOpen()) {
      setIsActionMenuOpen(false)
      setIsAccentPopoverOpen(false)
    }
    const next = !isSortMenuOpen()
    setIsSortMenuOpen(next)
    if (next) {
      window.requestAnimationFrame(() => {
        focusInitialMenuItem(sortMenuPanelEl)
      })
    }
    return true
  }

  const handleOpenNotificationsFromMenu = () => {
    if (notifications().length === 0) return
    setIsActionMenuOpen(false)
    setIsAccentPopoverOpen(false)
    setIsSortMenuOpen(false)
    setIsNotificationsOpen(true)
    window.requestAnimationFrame(() => {
      focusInitialMenuItem(notificationPanelEl)
      if (
        notificationPanelEl &&
        !notificationPanelEl.contains(document.activeElement)
      ) {
        notificationPanelEl.focus()
      }
    })
  }

  onMount(() => {
    props.onHandleReady?.({
      focusSearch: handleOpenSearch,
      toggleActionMenu: handleToggleActionMenu,
      toggleSortMenu: handleToggleSortMenu,
    })

    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function'
    ) {
      const mediaQuery = window.matchMedia('(min-width: 768px)')
      const handleMediaChange = (e: MediaQueryListEvent) => {
        setIsDesktop(e.matches)
      }
      mediaQuery.addEventListener('change', handleMediaChange)
      onCleanup(() => {
        mediaQuery.removeEventListener('change', handleMediaChange)
      })
    }
  })

  return (
    <div class="relative flex items-center justify-between gap-2 bg-th-header-bg px-3 py-2.5 md:px-6 md:py-3">
      <div class="flex min-w-0 flex-1 items-center gap-2">
        <Show when={props.onOpenMobileSidebar}>
          <button
            type="button"
            onClick={() => props.onOpenMobileSidebar?.()}
            title="Open menu"
            aria-label="Open menu"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-th-text-muted transition-colors hover:bg-th-sidebar hover:text-th-text md:hidden"
          >
            <PanelLeftOpen class="h-5 w-5" aria-hidden="true" />
          </button>
        </Show>

        {/* 検索／条件メニュー トリガーボタン（PC・モバイル共通） */}
        <button
          ref={searchTriggerEl}
          type="button"
          onClick={handleToggleSearch}
          title={isSearchOpen() ? 'Close keyword search' : 'Keyword search'}
          aria-label={
            isSearchOpen() ? 'Close keyword search' : 'Open keyword search'
          }
          aria-expanded={isSearchOpen()}
          class={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
            isSearchTriggerActive()
              ? 'border-th-accent bg-th-accent-soft text-th-accent-text'
              : 'border-th-border-strong bg-th-bg text-th-text-muted hover:bg-th-sidebar hover:text-th-text'
          }`}
        >
          <Search class="h-4 w-4" aria-hidden="true" />
          <Show when={isDesktop() && hasActiveSearchQuery() && !isSearchOpen()}>
            <span
              class="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-th-accent ring-2 ring-th-header-bg"
              aria-hidden="true"
            />
          </Show>
          <Show when={!isDesktop() && mobileConditionCount() > 0}>
            <span
              class="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-th-accent px-1 text-3xs leading-none font-bold text-th-on-accent"
              aria-hidden="true"
            >
              {mobileConditionCount() > 99 ? '99+' : mobileConditionCount()}
            </span>
          </Show>
        </button>

        {/* PC: カード枚数ピル（検索ボタンの右、パンくずの左） */}
        <Show when={isDesktop() && showCardsCount()}>
          <span
            aria-label={cardsCountLabel()}
            class="inline-flex shrink-0 flex-col items-center justify-center rounded-full bg-th-text px-2.5 py-0.5 leading-none text-th-bg shadow-xs"
          >
            <span class="text-sm leading-none font-bold tabular-nums">
              {cardsCount()}{' '}
            </span>
            <span class="text-3xs leading-[0.9] font-medium opacity-85">
              {cardsUnit()}
            </span>
          </span>
        </Show>

        {/* PC: パンくずをトップバー中央へ統合 */}
        <Show when={isDesktop() && props.filterProps}>
          {(fp) => (
            <div class="flex min-w-0 flex-1 items-center md:pl-1.5">
              <FilterBreadcrumbBar
                {...fp()}
                variant="inline"
                onSaveCurrentAsDeck={
                  !props.isReadOnly ? props.onSaveCurrentAsDeck : undefined
                }
              />
            </div>
          )}
        </Show>
      </div>

      {/* モバイル: カード枚数ピル（トップバー中央・1行表示） */}
      <Show when={!isDesktop() && showCardsCount()}>
        <span class="pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full bg-th-text px-2.5 py-0.5 text-2xs font-semibold whitespace-nowrap text-th-bg shadow-xs tabular-nums">
          {cardsCountLabel()}
        </span>
      </Show>

      {/* フローティング検索バー（PC） / 検索＋適用中条件メニュー（モバイル） */}
      <Show when={isSearchOpen()}>
        <div
          ref={searchPanelEl}
          class="absolute top-full right-3 left-3 z-30 mt-1.5 space-y-2.5 rounded-xl border border-th-border bg-th-surface p-2.5 shadow-xl md:right-auto md:left-6 md:w-full md:max-w-md"
        >
          <div class="relative flex items-center gap-1.5 rounded-lg border border-th-border-strong bg-th-bg px-2.5 py-1.5 focus-within:border-th-accent focus-within:ring-2 focus-within:ring-th-accent/20">
            <Search
              class="h-4 w-4 shrink-0 text-th-text-subtle"
              aria-hidden="true"
            />
            <input
              ref={searchInputEl}
              type="text"
              value={props.searchQuery}
              onInput={(e) => props.onSearchChange(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  setIsSearchOpen(false)
                } else if (e.key === 'Escape') {
                  e.stopPropagation()
                  handleCloseOrClearSearch()
                }
              }}
              placeholder="Keyword search..."
              aria-label="Keyword search"
              class="min-w-0 flex-1 bg-transparent pr-6 text-base text-th-text placeholder:text-th-text-subtle focus:outline-none md:text-sm"
            />
            <Show when={props.searchQuery.length > 0 || isDesktop()}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleCloseOrClearSearch}
                title="Clear search and close"
                aria-label="Clear search and close"
                class="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full p-0.5 text-th-text-muted transition-[background-color,color,transform] duration-150 hover:bg-th-hover-tint hover:text-th-text active:scale-95"
              >
                <X class="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </Show>
          </div>

          <Show when={!isDesktop() && props.filterProps}>
            {(fp) => (
              <FilterBreadcrumbBar
                {...fp()}
                variant="vertical"
                searchQuery={props.searchQuery}
                onClearSearchQuery={() => props.onSearchChange('')}
                onClearAll={() => {
                  fp().onClearAll()
                  setIsSearchOpen(false)
                }}
                onSaveCurrentAsDeck={
                  canSaveCurrentAsDeck()
                    ? () => {
                        setIsSearchOpen(false)
                        props.onSaveCurrentAsDeck?.()
                      }
                    : undefined
                }
              />
            )}
          </Show>
        </div>
      </Show>

      <div class="flex shrink-0 items-center gap-1.5">
        <Show when={canOpenSortMenu()}>
          <div ref={sortMenuEl} class="relative">
            <button
              type="button"
              onClick={() => handleToggleSortMenu()}
              aria-haspopup="menu"
              aria-expanded={isSortMenuOpen()}
              title={sortTriggerLabel()}
              aria-label={sortTriggerLabel()}
              class="flex h-8 w-8 items-center justify-center rounded-lg text-th-text-muted transition-colors hover:bg-th-sidebar hover:text-th-text active:scale-95"
            >
              <ArrowUpDown class="h-4.5 w-4.5" aria-hidden="true" />
            </button>

            <Show when={isSortMenuOpen()}>
              <div
                ref={sortMenuPanelEl}
                role="menu"
                tabIndex={-1}
                aria-label="Cards sort order"
                onKeyDown={(e) => {
                  handleMenuArrowNavigation(e, sortMenuPanelEl)
                }}
                class={`absolute top-full right-0 z-50 mt-2 w-52 ${MENU_SURFACE_CLASS} p-1.5`}
              >
                <div class="space-y-0.5">
                  <For each={SORT_OPTIONS}>
                    {(opt) => {
                      const isSelected = () => opt.value === props.sortBy
                      return (
                        <Show
                          when={opt.value === 'custom' && props.onOpenSortModal}
                          fallback={
                            <button
                              type="button"
                              role="menuitemradio"
                              aria-checked={isSelected()}
                              onClick={() => {
                                props.onSortByChange?.(opt.value)
                                setIsSortMenuOpen(false)
                              }}
                              class={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                                isSelected()
                                  ? 'bg-th-accent-soft font-semibold text-th-accent-text'
                                  : 'text-th-text hover:bg-th-surface-hover'
                              }`}
                            >
                              <span>{opt.label}</span>
                              <Show when={isSelected()}>
                                <Check
                                  class="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                              </Show>
                            </button>
                          }
                        >
                          <div class="flex items-center gap-0.5">
                            <button
                              type="button"
                              role="menuitemradio"
                              aria-checked={isSelected()}
                              onClick={() => {
                                props.onSortByChange?.(opt.value)
                                setIsSortMenuOpen(false)
                              }}
                              class={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                                isSelected()
                                  ? 'bg-th-accent-soft font-semibold text-th-accent-text'
                                  : 'text-th-text hover:bg-th-surface-hover'
                              }`}
                            >
                              <span>{opt.label}</span>
                              <Show when={isSelected()}>
                                <Check
                                  class="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                              </Show>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              disabled={cardsCount() <= 1}
                              onClick={() => {
                                setIsSortMenuOpen(false)
                                props.onOpenSortModal?.()
                              }}
                              title="Edit sort order"
                              aria-label="Edit sort order"
                              class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-th-text-muted transition-colors hover:bg-th-surface-hover hover:text-th-text disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <Settings
                                class="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        </Show>
                      )
                    }}
                  </For>
                </div>
              </div>
            </Show>
          </div>
        </Show>

        <Show when={canOpenActionMenu()}>
          <div ref={actionMenuEl} class="relative">
            <Show when={props.onSelectImportFile}>
              <input
                ref={importInputEl}
                type="file"
                accept=".json.gz,.gz,.json,application/gzip,application/json"
                class="hidden"
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0]
                  if (file) {
                    void props.onSelectImportFile?.(file)
                  }
                  e.currentTarget.value = ''
                }}
              />
            </Show>
            <button
              ref={actionMenuButtonEl}
              type="button"
              onClick={() => {
                if (isNotificationsOpen()) {
                  setIsNotificationsOpen(false)
                }
                if (isSortMenuOpen()) {
                  setIsSortMenuOpen(false)
                }
                setIsActionMenuOpen((prev) => {
                  const next = !prev
                  if (!next) setIsAccentPopoverOpen(false)
                  return next
                })
              }}
              title="Display and actions menu"
              aria-label="Display and actions menu"
              aria-expanded={isActionMenuOpen() || isNotificationsOpen()}
              class={`relative flex h-8 w-8 items-center justify-center rounded-lg transition-colors active:scale-95 ${
                hasActionableNotification()
                  ? 'border border-th-danger-border bg-th-danger-soft text-th-danger hover:brightness-95'
                  : 'text-th-text-muted hover:bg-th-sidebar hover:text-th-text'
              }`}
            >
              <Menu class="h-4.5 w-4.5" aria-hidden="true" />
              <Show when={notifications().length > 0}>
                <span
                  aria-hidden="true"
                  class="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-th-danger px-1 text-3xs leading-none font-bold text-th-on-danger"
                >
                  {notifications().length > 99 ? '99+' : notifications().length}
                </span>
              </Show>
            </button>

            <Show when={isNotificationsOpen() && notifications().length > 0}>
              <div
                ref={notificationPanelEl}
                role="dialog"
                aria-label="Notification list"
                tabIndex={-1}
                onKeyDown={(e) => {
                  handleMenuArrowNavigation(e, notificationPanelEl)
                }}
                class="absolute top-full right-0 z-50 mt-2 w-80 max-w-[calc(100vw-1.5rem)] rounded-xl border border-th-border bg-th-surface p-2 shadow-xl focus:outline-none sm:w-96"
              >
                <div class="mb-1.5 flex items-center justify-between px-2 py-1">
                  <span class="text-xs font-semibold text-th-text-strong">
                    Notifications ({notifications().length})
                  </span>
                  <Show
                    when={
                      props.onClearAllNotifications &&
                      hasDismissibleNotifications()
                    }
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const hasLocked = notifications().some(
                          (item) => item.dismissible === false,
                        )
                        props.onClearAllNotifications?.()
                        if (!hasLocked) {
                          setIsNotificationsOpen(false)
                        }
                      }}
                      class="rounded px-1.5 py-0.5 text-2xs font-medium text-th-text-muted transition-colors hover:bg-th-surface-hover hover:text-th-text"
                    >
                      Clear all
                    </button>
                  </Show>
                </div>

                <ul class="max-h-72 space-y-1.5 overflow-y-auto">
                  <For each={notifications()}>
                    {(item) => {
                      const isWarning = () => item.variant === 'warning'
                      return (
                        <li
                          class={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                            isWarning()
                              ? 'border-th-warning-border bg-th-warning-soft text-th-warning-text'
                              : 'border-th-danger-border bg-th-danger-soft text-th-danger-text'
                          }`}
                        >
                          {isWarning() ? (
                            <AlertTriangle
                              class="mt-0.5 h-3.5 w-3.5 shrink-0 text-th-warning"
                              aria-hidden="true"
                            />
                          ) : (
                            <AlertCircle
                              class="mt-0.5 h-3.5 w-3.5 shrink-0 text-th-danger"
                              aria-hidden="true"
                            />
                          )}
                          <div class="min-w-0 flex-1">
                            <Show when={item.title}>
                              <p class="font-semibold break-words">
                                {item.title}
                              </p>
                            </Show>
                            <p
                              class={`break-words leading-relaxed ${item.title ? 'mt-0.5 opacity-90' : ''}`.trim()}
                            >
                              {item.message}
                            </p>
                            <Show
                              when={item.actions && item.actions.length > 0}
                            >
                              <div class="mt-2 flex flex-wrap gap-1.5">
                                <For each={item.actions}>
                                  {(action) => {
                                    const variant = () =>
                                      action.variant ?? 'secondary'
                                    const isDisabled = () =>
                                      typeof action.disabled === 'function'
                                        ? action.disabled()
                                        : Boolean(action.disabled)
                                    return (
                                      <ActionButton
                                        variant={variant()}
                                        size="xs"
                                        disabled={isDisabled()}
                                        onClick={() => action.onClick()}
                                        class={
                                          variant() === 'secondary' &&
                                          isWarning()
                                            ? 'border-th-warning-border bg-th-surface text-th-warning-text hover:bg-th-warning-soft'
                                            : undefined
                                        }
                                      >
                                        {action.label}
                                      </ActionButton>
                                    )
                                  }}
                                </For>
                              </div>
                            </Show>
                          </div>
                          <Show
                            when={
                              props.onDismissNotification &&
                              item.dismissible !== false
                            }
                          >
                            <button
                              type="button"
                              onClick={() =>
                                props.onDismissNotification?.(item.id)
                              }
                              aria-label="Dismiss notification"
                              class="shrink-0 rounded p-0.5 transition-colors hover:bg-th-hover-tint"
                            >
                              <X class="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </Show>
                        </li>
                      )
                    }}
                  </For>
                </ul>
              </div>
            </Show>

            <Show when={isActionMenuOpen()}>
              <div
                ref={actionMenuPanelEl}
                role="menu"
                tabIndex={-1}
                aria-label="Display and actions menu"
                onKeyDown={(e) => {
                  handleMenuArrowNavigation(e, actionMenuPanelEl)
                }}
                class={`${MENU_SURFACE_CLASS} absolute top-full right-0 z-50 mt-2 w-64`}
              >
                <Show when={props.onOpenAbout}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsActionMenuOpen(false)
                      props.onOpenAbout?.()
                    }}
                    class="flex w-full items-center px-3 py-2 text-left text-xs font-medium text-th-text transition-colors hover:bg-th-surface-hover"
                  >
                    About this app
                  </button>
                </Show>

                <button
                  type="button"
                  role="menuitem"
                  disabled={notifications().length === 0}
                  onClick={() => handleOpenNotificationsFromMenu()}
                  class={`flex w-full items-center px-3 py-2 text-left text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                    notifications().length > 0
                      ? 'bg-th-danger-soft text-th-danger-text hover:brightness-95'
                      : 'text-th-text hover:bg-th-surface-hover'
                  }`}
                >
                  Notifications
                </button>

                <Show
                  when={
                    hasDisplayGroup() ||
                    hasDataGroup() ||
                    Boolean(storageMode())
                  }
                >
                  <div class="my-1 border-t border-th-border" />
                </Show>

                <Show when={props.onToggleBundleChains}>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={bundleChains()}
                    onClick={() => props.onToggleBundleChains?.()}
                    class="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs font-medium text-th-text-muted transition-colors hover:bg-th-surface-hover hover:text-th-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-th-accent"
                  >
                    <span>Bundle chained cards</span>
                    <span
                      aria-hidden="true"
                      class={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                        bundleChains()
                          ? 'border-th-accent bg-th-accent'
                          : 'border-th-border-strong bg-th-sidebar'
                      }`}
                    >
                      <span
                        class={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                          bundleChains()
                            ? 'translate-x-[18px]'
                            : 'translate-x-0.5'
                        }`}
                      />
                    </span>
                  </button>
                </Show>

                <Show when={props.onChangeLayoutMode}>
                  <div class="hidden items-center justify-between gap-2 px-3 py-1.5 md:flex">
                    <span class="text-xs font-medium text-th-text-muted">
                      Layout
                    </span>
                    <div
                      role="group"
                      aria-label="Layout"
                      class="inline-flex items-center rounded-lg border border-th-border bg-th-sidebar p-0.5"
                    >
                      <For each={LAYOUT_OPTIONS}>
                        {(opt) => {
                          const active = () => layoutMode() === opt.value
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                props.onChangeLayoutMode?.(opt.value)
                              }
                              aria-pressed={active()}
                              title={`${opt.label} layout`}
                              aria-label={opt.ariaLabel}
                              class={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-2xs font-medium transition-colors ${
                                active()
                                  ? 'bg-th-accent-soft text-th-accent-text shadow-2xs'
                                  : 'text-th-text-muted hover:text-th-text'
                              }`}
                            >
                              <Dynamic
                                component={opt.Icon}
                                class="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <Show when={active()}>
                                <span>{opt.label}</span>
                              </Show>
                            </button>
                          )
                        }}
                      </For>
                    </div>
                  </div>
                </Show>

                <Show when={props.onThemeChange}>
                  <div class="flex items-center justify-between gap-2 px-3 py-1.5">
                    <span class="text-xs font-medium text-th-text-muted">
                      Theme
                    </span>
                    <div
                      role="group"
                      aria-label="Color theme"
                      class="inline-flex items-center rounded-lg border border-th-border bg-th-sidebar p-0.5"
                    >
                      <For each={THEME_OPTIONS}>
                        {(opt) => {
                          const active = () => themePreference() === opt.value
                          return (
                            <button
                              type="button"
                              onClick={() => props.onThemeChange?.(opt.value)}
                              aria-pressed={active()}
                              title={opt.label}
                              aria-label={opt.ariaLabel}
                              class={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-2xs font-medium transition-colors ${
                                active()
                                  ? 'bg-th-accent-soft text-th-accent-text shadow-2xs'
                                  : 'text-th-text-muted hover:text-th-text'
                              }`}
                            >
                              <Dynamic
                                component={opt.Icon}
                                class="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <Show when={active()}>
                                <span>{opt.label}</span>
                              </Show>
                            </button>
                          )
                        }}
                      </For>
                    </div>
                  </div>
                </Show>

                <Show when={props.onAccentColorChange}>
                  <div class="relative flex items-center justify-between gap-2 px-3 py-1.5">
                    <span class="text-xs font-medium text-th-text-muted">
                      Accent color
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAccentPopoverOpen((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={isAccentPopoverOpen()}
                      aria-label={`Change accent color (current: ${currentAccentOption().id})`}
                      class="inline-flex items-center gap-1.5 rounded-lg border border-th-border bg-th-sidebar px-2.5 py-1 text-2xs font-medium text-th-text transition-colors hover:bg-th-surface-hover"
                    >
                      <span
                        aria-hidden="true"
                        class={`h-3 w-3 shrink-0 rounded-full border ${currentAccentOption().swatchClass}`}
                      />
                      <span>{currentAccentOption().label}</span>
                    </button>

                    <Show when={isAccentPopoverOpen()}>
                      <div
                        role="listbox"
                        aria-label="Select accent color"
                        class="absolute top-full right-3 z-10 mt-1 flex items-center gap-2 rounded-xl border border-th-border bg-th-surface p-2.5 shadow-xl"
                      >
                        <For each={ACCENT_COLOR_OPTIONS}>
                          {(option) => {
                            const isSelected = () => option.id === accentColor()
                            return (
                              <button
                                type="button"
                                role="option"
                                aria-selected={isSelected()}
                                onClick={() => {
                                  props.onAccentColorChange?.(option.id)
                                  setIsAccentPopoverOpen(false)
                                }}
                                title={option.label}
                                aria-label={`Select ${option.id} accent color`}
                                class={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${option.swatchClass} ${
                                  isSelected()
                                    ? 'ring-2 ring-th-accent ring-offset-2 ring-offset-th-surface'
                                    : ''
                                }`}
                              />
                            )
                          }}
                        </For>
                      </div>
                    </Show>
                  </div>
                </Show>

                <Show when={props.onLocaleChange}>
                  <div class="flex items-center justify-between gap-2 px-3 py-1.5">
                    <span class="text-xs font-medium text-th-text-muted">
                      Language
                    </span>
                    <div
                      role="group"
                      aria-label="Language"
                      class="inline-flex items-center rounded-lg border border-th-border bg-th-sidebar p-0.5"
                    >
                      <For each={LOCALE_OPTIONS}>
                        {(opt) => {
                          const active = () => locale() === opt.value
                          return (
                            <button
                              type="button"
                              onClick={() => props.onLocaleChange?.(opt.value)}
                              aria-pressed={active()}
                              aria-label={opt.ariaLabel}
                              class={`inline-flex items-center rounded-md px-2 py-1 text-2xs font-medium transition-colors ${
                                active()
                                  ? 'bg-th-accent-soft text-th-accent-text shadow-2xs'
                                  : 'text-th-text-muted hover:text-th-text'
                              }`}
                            >
                              {opt.label}
                            </button>
                          )
                        }}
                      </For>
                    </div>
                  </div>
                </Show>

                <Show when={hasDataGroup()}>
                  <Show when={hasDisplayGroup()}>
                    <div class="my-1 border-t border-th-border" />
                  </Show>

                  <Show when={props.onExportWorkspaceJsonGz}>
                    <div class="flex items-center justify-between gap-2 px-3 py-1.5">
                      <span class="text-xs font-medium text-th-text-muted">
                        Export
                      </span>
                      <button
                        type="button"
                        disabled={totalNotesCount() === 0 || isExporting()}
                        onClick={() => {
                          setIsExporting(true)
                          void props
                            .onExportWorkspaceJsonGz?.()
                            .finally(() => setIsExporting(false))
                        }}
                        title="Export workspace (.json.gz)"
                        aria-label="Export workspace (.json.gz)"
                        class="inline-flex items-center gap-1 rounded-md border border-th-border bg-th-surface px-2 py-1 text-2xs font-medium text-th-text shadow-2xs transition-colors hover:border-th-border-strong hover:bg-th-surface-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Download class="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>.json.gz</span>
                      </button>
                    </div>
                  </Show>

                  <Show when={props.onSelectImportFile}>
                    <div class="flex items-center justify-between gap-2 px-3 py-1.5">
                      <span class="text-xs font-medium text-th-text-muted">
                        Import
                      </span>
                      <button
                        type="button"
                        disabled={isImporting()}
                        onClick={() => {
                          setIsActionMenuOpen(false)
                          importInputEl?.click()
                        }}
                        title="Import workspace (.json.gz)"
                        aria-label="Import workspace (.json.gz)"
                        class="inline-flex items-center gap-1 rounded-md border border-th-border bg-th-surface px-2 py-1 text-2xs font-medium text-th-text shadow-2xs transition-colors hover:border-th-border-strong hover:bg-th-surface-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Upload class="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>.json.gz</span>
                      </button>
                    </div>
                  </Show>
                </Show>

                <Show when={hasDisplayGroup() || hasDataGroup()}>
                  <div class="my-1 border-t border-th-border" />
                </Show>

                <div class="flex items-center justify-between gap-2 px-3 py-1.5 text-2xs text-th-text-muted">
                  <span class="truncate">{storageStatusLabel()}</span>
                  <div class="flex shrink-0 items-center gap-0.5">
                    <Show when={props.canAutoSync && props.onToggleAutoSync}>
                      <button
                        type="button"
                        onClick={() => props.onToggleAutoSync?.()}
                        aria-pressed={props.autoSyncEnabled ?? true}
                        title={
                          (props.autoSyncEnabled ?? true)
                            ? 'Auto sync: On (click to turn off)'
                            : 'Auto sync: Off (click to turn on)'
                        }
                        aria-label={
                          (props.autoSyncEnabled ?? true)
                            ? 'Auto sync: On'
                            : 'Auto sync: Off'
                        }
                        class={`rounded p-1 transition-colors hover:bg-th-hover-tint ${
                          (props.autoSyncEnabled ?? true)
                            ? 'text-th-accent-text'
                            : 'text-th-text-subtle opacity-60 hover:text-th-text'
                        }`}
                      >
                        <Zap class="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </Show>
                    <Show when={storageMode() === 'remote' && props.onSyncNow}>
                      <button
                        type="button"
                        disabled={isSyncing() || hasPendingChanges()}
                        onClick={() => props.onSyncNow?.()}
                        title={
                          hasPendingChanges()
                            ? 'Save or discard unsynced changes before syncing'
                            : 'Sync now'
                        }
                        aria-label={
                          hasPendingChanges()
                            ? 'Save or discard unsynced changes before syncing'
                            : 'Sync now'
                        }
                        class="rounded p-1 transition-colors hover:bg-th-hover-tint hover:text-th-text disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <RefreshCw
                          class={`h-3.5 w-3.5 ${isSyncing() ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    </Show>
                    <Show when={props.onOpenStorageSettings}>
                      <button
                        type="button"
                        onClick={() => {
                          setIsActionMenuOpen(false)
                          props.onOpenStorageSettings?.()
                        }}
                        title="Unlock editing"
                        aria-label="Unlock editing"
                        class="rounded p-1 transition-colors hover:bg-th-hover-tint hover:text-th-text"
                      >
                        <KeyRound class="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </Show>
                  </div>
                </div>
              </div>
            </Show>
          </div>
        </Show>
      </div>
    </div>
  )
}
