import {
  Download,
  FolderX,
  Hash,
  Layers,
  LayoutGrid,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Rows3,
  Search,
  Settings,
  StickyNote,
  Sun,
  X,
} from 'lucide-react'
import type { StorageMode } from '../../byos'
import type { ThemePreference } from '../../hooks'
import type { LayoutMode, TagFacet } from '../../types'

interface SidebarProps {
  totalNotesCount: number
  untaggedCount: number
  selectedTagIds: string[]
  untaggedOnly: boolean
  tagFacets: TagFacet[]
  searchQuery: string
  themePreference: ThemePreference
  layoutMode: LayoutMode
  isCollapsed: boolean
  isMobileOpen?: boolean
  storageMode: StorageMode
  isAuthenticated: boolean
  isReadOnly: boolean
  isSyncing: boolean
  onCloseMobile?: () => void
  onToggleCollapse: () => void
  onToggleLayoutMode: (mode: LayoutMode) => void
  onThemeChange: (preference: ThemePreference) => void
  onSearchChange: (query: string) => void
  onSelectAll: () => void
  onSelectUntagged: () => void
  onSelectTag: (tagId: string) => void
  onOpenCreateModal: () => void
  onExportMarkdownZip: () => void
  onExportJson: () => void
  onOpenByosSettings: () => void
  onSyncNow: () => void
  onLogin: () => void
  onLogout: () => void
}

const APP_TITLE = import.meta.env.VITE_APP_TITLE || 'fragmenta'
const APP_SUBTITLE = import.meta.env.VITE_APP_SUBTITLE || '付箋型ナレッジベース'

const LAYOUT_OPTIONS: {
  value: LayoutMode
  label: string
  title: string
  icon: typeof LayoutGrid
}[] = [
  { value: 'masonry', label: 'タイル', title: 'タイル表示', icon: LayoutGrid },
  { value: 'single', label: 'リスト', title: 'リスト表示', icon: Rows3 },
]

const THEME_OPTIONS: {
  value: ThemePreference
  label: string
  icon: typeof Monitor
}[] = [
  { value: 'system', label: 'システム', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
]

export function Sidebar({
  totalNotesCount,
  untaggedCount,
  selectedTagIds,
  untaggedOnly,
  tagFacets,
  searchQuery,
  themePreference,
  layoutMode,
  isCollapsed,
  isMobileOpen = false,
  storageMode,
  isAuthenticated,
  isReadOnly,
  isSyncing,
  onCloseMobile,
  onToggleCollapse,
  onToggleLayoutMode,
  onThemeChange,
  onSearchChange,
  onSelectAll,
  onSelectUntagged,
  onSelectTag,
  onOpenCreateModal,
  onExportMarkdownZip,
  onExportJson,
  onOpenByosSettings,
  onSyncNow,
  onLogin,
  onLogout,
}: SidebarProps) {
  const isAllActive = !untaggedOnly && selectedTagIds.length === 0

  const handleSelectAll = () => {
    onSelectAll()
    onCloseMobile?.()
  }

  const handleSelectUntagged = () => {
    onSelectUntagged()
    onCloseMobile?.()
  }

  const handleSelectTag = (tagId: string) => {
    onSelectTag(tagId)
    onCloseMobile?.()
  }

  const handleOpenCreateModal = () => {
    onOpenCreateModal()
    onCloseMobile?.()
  }

  return (
    <>
      {/* PC折りたたみ時のミニサイドバー */}
      {isCollapsed && (
        <aside className="hidden h-full w-14 shrink-0 flex-col items-center border-r border-[#dbdbdc] bg-[#f0f0f2] py-3 transition-all duration-200 md:flex dark:border-[#3e4451] dark:bg-[#21252b]">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="サイドバーを開く"
            aria-label="サイドバーを開く"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#696c77] transition-colors hover:bg-black/6 hover:text-[#383a42] dark:text-[#9da5b4] dark:hover:bg-[#2c313c] dark:hover:text-[#d7dae0]"
          >
            <PanelLeftOpen className="h-4.5 w-4.5" />
          </button>

          {!isReadOnly && (
            <button
              type="button"
              onClick={onOpenCreateModal}
              title="新しい付箋を作成"
              aria-label="新しい付箋を作成"
              className="mt-3 flex h-9 w-9 items-center justify-center rounded-lg bg-[#4078f2] text-white shadow-xs transition-colors hover:bg-[#3265d6] dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
            >
              <Plus className="h-4.5 w-4.5" />
            </button>
          )}

          {/* 折りたたみ時の表示切替ボタン */}
          <div
            role="group"
            aria-label="表示レイアウト切替"
            className="mt-auto flex flex-col gap-1 rounded-lg bg-black/5 p-1 dark:bg-[#181a1f]"
          >
            {LAYOUT_OPTIONS.map(({ value, title, icon: Icon }) => {
              const active = layoutMode === value
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => onToggleLayoutMode(value)}
                  title={title}
                  aria-label={title}
                  aria-pressed={active}
                  className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                    active
                      ? 'bg-white text-[#383a42] shadow-2xs dark:bg-[#2c313c] dark:text-[#e5c07b]'
                      : 'text-[#696c77] hover:text-[#383a42] dark:text-[#7f848e] dark:hover:text-[#abb2bf]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              )
            })}
          </div>
        </aside>
      )}

      {/* モバイルドロワー用バックドロップ */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px] md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* 通常サイドバー（PC: 常設ペイン / モバイル: スライドオーバードロワー） */}
      <aside
        className={`${
          isMobileOpen
            ? 'fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] shadow-2xl'
            : 'hidden'
        } ${
          isCollapsed ? 'md:hidden' : 'md:static md:flex md:w-68 md:shadow-none'
        } h-full shrink-0 flex-col border-r border-[#dbdbdc] bg-[#f0f0f2] transition-all duration-200 dark:border-[#3e4451] dark:bg-[#21252b]`}
      >
        {/* ヘッダー */}
        <div className="flex items-center justify-between gap-2 border-b border-[#dbdbdc] px-4 py-3.5 dark:border-[#3e4451]">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#c18401] text-white shadow-xs dark:bg-[#e5c07b] dark:text-[#21252b]">
              <StickyNote className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold tracking-tight text-[#383a42] dark:text-[#d7dae0]">
                {APP_TITLE}
              </h1>
              {APP_SUBTITLE && (
                <p className="truncate text-[11px] text-[#696c77] dark:text-[#7f848e]">
                  {APP_SUBTITLE}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleCollapse}
            title="サイドバーを閉じる"
            aria-label="サイドバーを閉じる"
            className="hidden shrink-0 rounded-lg p-1.5 text-[#696c77] transition-colors hover:bg-black/6 hover:text-[#383a42] md:inline-flex dark:text-[#9da5b4] dark:hover:bg-[#2c313c] dark:hover:text-[#d7dae0]"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              title="メニューを閉じる"
              aria-label="メニューを閉じる"
              className="shrink-0 rounded-lg p-1.5 text-[#696c77] transition-colors hover:bg-black/6 hover:text-[#383a42] md:hidden dark:text-[#9da5b4] dark:hover:bg-[#2c313c] dark:hover:text-[#d7dae0]"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          )}
        </div>

        {/* 新規付箋作成ボタン + キーワード検索 */}
        <div className="space-y-2.5 p-3">
          {!isReadOnly && (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#4078f2] px-3 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#3265d6] dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
            >
              <Plus className="h-4 w-4" />
              <span>新しい付箋を作成</span>
            </button>
          )}

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-[#a0a1a7] dark:text-[#5c6370]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="キーワード検索..."
            className="w-full rounded-lg border border-[#dbdbdc] bg-white py-1.5 pr-8 pl-8 text-sm text-[#383a42] placeholder:text-[#a0a1a7] focus:border-[#4078f2] focus:ring-2 focus:ring-[#4078f2]/20 focus:outline-none dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:placeholder:text-[#5c6370] dark:focus:border-[#61afef] dark:focus:ring-[#61afef]/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="検索をクリア"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-[#696c77] hover:bg-black/5 hover:text-[#383a42] dark:text-[#7f848e] dark:hover:bg-white/10 dark:hover:text-[#d7dae0]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 固定フィルタ */}
      <div className="space-y-1 px-2">
        <button
          type="button"
          onClick={handleSelectAll}
          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            isAllActive
              ? 'bg-[#e2e8f8] text-[#2850a7] dark:bg-[#2c313c] dark:text-[#e5c07b]'
              : 'text-[#383a42] hover:bg-black/5 dark:text-[#abb2bf] dark:hover:bg-[#2c313c]/70'
          }`}
        >
          <span className="flex items-center gap-2">
            <Layers className="h-4 w-4" />
            すべての付箋
          </span>
          <span className="rounded-full bg-black/7 px-2 py-0.5 text-xs font-semibold text-[#696c77] dark:bg-white/8 dark:text-[#9da5b4]">
            {totalNotesCount}
          </span>
        </button>

        <button
          type="button"
          onClick={handleSelectUntagged}
          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            untaggedOnly
              ? 'bg-[#e2e8f8] text-[#2850a7] dark:bg-[#2c313c] dark:text-[#e5c07b]'
              : 'text-[#383a42] hover:bg-black/5 dark:text-[#abb2bf] dark:hover:bg-[#2c313c]/70'
          }`}
        >
          <span className="flex items-center gap-2">
            <FolderX className="h-4 w-4" />
            未分類（タグなし）
          </span>
          <span className="rounded-full bg-black/7 px-2 py-0.5 text-xs font-semibold text-[#696c77] dark:bg-white/8 dark:text-[#9da5b4]">
            {untaggedCount}
          </span>
        </button>
      </div>

      {/* 動的タグリスト */}
      <div className="mt-4 flex min-h-0 flex-1 flex-col">
        <div className="px-4 pb-1.5 text-xs font-semibold tracking-wider text-[#696c77] uppercase dark:text-[#7f848e]">
          共起タグで絞り込み
        </div>
        <div className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
          {tagFacets.length === 0 ? (
            <p className="px-3 py-2 text-xs text-[#a0a1a7] dark:text-[#5c6370]">
              {untaggedOnly
                ? '未分類表示中です'
                : 'さらに絞り込めるタグはありません'}
            </p>
          ) : (
            tagFacets.map(({ tag, count }) => (
              <button
                key={tag.id}
                type="button"
                onClick={() => handleSelectTag(tag.id)}
                className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-sm text-[#383a42] transition-colors hover:bg-black/5 dark:text-[#abb2bf] dark:hover:bg-[#2c313c]/70"
              >
                <span className="flex items-center gap-2 truncate">
                  <Hash className="h-3.5 w-3.5 shrink-0 text-[#a0a1a7] dark:text-[#5c6370]" />
                  <span className="truncate">{tag.name}</span>
                </span>
                <span className="ml-2 shrink-0 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-[#696c77] shadow-2xs dark:bg-[#2c313c] dark:text-[#9da5b4]">
                  {count}
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      {/* フッター領域（表示切替・テーマ切替） */}
      <div className="space-y-2 border-t border-[#dbdbdc] px-3 py-3 dark:border-[#3e4451]">
        <div
          role="group"
          aria-label="表示レイアウト切替"
          className="grid grid-cols-2 gap-1 rounded-lg bg-black/5 p-1 dark:bg-[#181a1f]"
        >
          {LAYOUT_OPTIONS.map(({ value, label, title, icon: Icon }) => {
            const active = layoutMode === value
            return (
              <button
                key={value}
                type="button"
                onClick={() => onToggleLayoutMode(value)}
                title={title}
                aria-pressed={active}
                className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-white text-[#383a42] shadow-2xs dark:bg-[#2c313c] dark:text-[#e5c07b]'
                    : 'text-[#696c77] hover:text-[#383a42] dark:text-[#7f848e] dark:hover:text-[#abb2bf]'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{label}</span>
              </button>
            )
          })}
        </div>

        <div
          role="group"
          aria-label="テーマ設定"
          className="grid grid-cols-3 gap-1 rounded-lg bg-black/5 p-1 dark:bg-[#181a1f]"
        >
          {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
            const active = themePreference === value
            return (
              <button
                key={value}
                type="button"
                onClick={() => onThemeChange(value)}
                className={`flex items-center justify-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-white text-[#383a42] shadow-2xs dark:bg-[#2c313c] dark:text-[#e5c07b]'
                    : 'text-[#696c77] hover:text-[#383a42] dark:text-[#7f848e] dark:hover:text-[#abb2bf]'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{label}</span>
              </button>
            )
          })}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={totalNotesCount === 0}
            onClick={onExportMarkdownZip}
            title="全付箋をMarkdown ZIPでエクスポート"
            className="flex items-center justify-center gap-1 rounded-lg border border-[#dbdbdc] bg-white px-2 py-1.5 text-[11px] font-medium text-[#383a42] transition-colors hover:bg-black/4 disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
          >
            <Download className="h-3 w-3 shrink-0" />
            <span>Archive</span>
          </button>
          <button
            type="button"
            disabled={totalNotesCount === 0}
            onClick={onExportJson}
            title="全付箋をJSONでエクスポート"
            className="flex items-center justify-center gap-1 rounded-lg border border-[#dbdbdc] bg-white px-2 py-1.5 text-[11px] font-medium text-[#383a42] transition-colors hover:bg-black/4 disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
          >
            <Download className="h-3 w-3 shrink-0" />
            <span>JSON</span>
          </button>
        </div>

        <div className="space-y-1.5 border-t border-[#dbdbdc]/70 pt-2 dark:border-[#3e4451]/70">
          <div className="flex items-center justify-between gap-1 px-1 text-[11px] text-[#696c77] dark:text-[#7f848e]">
            <span className="truncate">
              {storageMode === 'local'
                ? 'このブラウザに保存'
                : isAuthenticated
                  ? 'GitLab連携（編集可能）'
                  : 'GitLab連携（閲覧専用）'}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              {storageMode === 'byos' && (
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={onSyncNow}
                  title="最新の状態に更新"
                  aria-label="最新の状態に更新"
                  className="rounded p-1 hover:bg-black/6 disabled:opacity-45 dark:hover:bg-white/10"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                  />
                </button>
              )}
              <button
                type="button"
                onClick={onOpenByosSettings}
                title="データの保存先設定"
                aria-label="データの保存先設定"
                className="rounded p-1 hover:bg-black/6 dark:hover:bg-white/10"
              >
                <Settings className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {storageMode === 'byos' && (
            <div>
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#383a42] transition-colors hover:bg-black/4 dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
                >
                  <LogOut className="h-3 w-3" />
                  <span>ログアウト（閲覧専用へ）</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onLogin}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#4078f2] px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-xs transition-colors hover:bg-[#3265d6] dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
                >
                  <LogIn className="h-3 w-3" />
                  <span>ログインして編集</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      </aside>
    </>
  )
}
