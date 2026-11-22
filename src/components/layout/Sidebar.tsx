import {
  Download,
  ExternalLink,
  FolderX,
  Layers,
  LogIn,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  Settings,
  StickyNote,
  Tag as TagIcon,
  X,
} from 'lucide-react'
import type { StorageMode } from '../../byos'
import { buildCommitUrl } from '../../domain'
import type { TagFacet, WorkspaceMeta } from '../../types'

interface SidebarProps {
  totalNotesCount: number
  untaggedCount: number
  selectedTagIds: string[]
  untaggedOnly: boolean
  tagFacets: TagFacet[]
  searchQuery: string
  isCollapsed: boolean
  isMobileOpen?: boolean
  storageMode: StorageMode
  isAuthenticated: boolean
  isReadOnly: boolean
  isSyncing: boolean
  hasPendingChanges: boolean
  workspaces: WorkspaceMeta[]
  activeWorkspaceId: string
  onSelectWorkspace: (id: string) => void
  onOpenWorkspaceModal: () => void
  onCloseMobile?: () => void
  onToggleCollapse: () => void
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

export function Sidebar({
  totalNotesCount,
  untaggedCount,
  selectedTagIds,
  untaggedOnly,
  tagFacets,
  searchQuery,
  isCollapsed,
  isMobileOpen = false,
  storageMode,
  isAuthenticated,
  isReadOnly,
  isSyncing,
  hasPendingChanges,
  workspaces,
  activeWorkspaceId,
  onSelectWorkspace,
  onOpenWorkspaceModal,
  onCloseMobile,
  onToggleCollapse,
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
  const commitUrl = buildCommitUrl(__APP_REPO_URL__, __APP_COMMIT_HASH__)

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
            <PanelLeftOpen className="h-4.5 w-4.5" aria-hidden="true" />
          </button>

          {!isReadOnly && (
            <button
              type="button"
              onClick={onOpenCreateModal}
              title="新しい付箋を作成"
              aria-label="新しい付箋を作成"
              className="mt-3 flex h-9 w-9 items-center justify-center rounded-lg bg-[#4078f2] text-white shadow-xs transition-colors hover:bg-[#3265d6] dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
            >
              <Plus className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          )}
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
              <StickyNote className="h-4.5 w-4.5" aria-hidden="true" />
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
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              title="メニューを閉じる"
              aria-label="メニューを閉じる"
              className="shrink-0 rounded-lg p-1.5 text-[#696c77] transition-colors hover:bg-black/6 hover:text-[#383a42] md:hidden dark:text-[#9da5b4] dark:hover:bg-[#2c313c] dark:hover:text-[#d7dae0]"
            >
              <X className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* ワークスペース切り替え */}
        <div className="border-b border-[#e5e5e6] px-3 py-2.5 dark:border-[#181a1f]">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider text-[#696c77] uppercase dark:text-[#7f848e]">
              ワークスペース
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <select
              aria-label="ワークスペースを選択"
              value={activeWorkspaceId}
              onChange={(e) => {
                onSelectWorkspace(e.target.value)
                onCloseMobile?.()
              }}
              className="min-w-0 flex-1 rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 text-sm font-medium text-[#383a42] focus:border-[#4078f2] focus:ring-2 focus:ring-[#4078f2]/20 focus:outline-none dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#d7dae0] dark:focus:border-[#61afef] dark:focus:ring-[#61afef]/20"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
            {!isReadOnly && (
              <button
                type="button"
                onClick={() => {
                  onOpenWorkspaceModal()
                  onCloseMobile?.()
                }}
                title="ワークスペースを管理"
                aria-label="ワークスペースを管理"
                className="shrink-0 rounded-lg border border-[#dbdbdc] bg-white p-1.5 text-[#696c77] transition-colors hover:bg-black/5 hover:text-[#383a42] dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#9da5b4] dark:hover:bg-[#2c313c] dark:hover:text-[#d7dae0]"
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* 新規付箋作成ボタン + キーワード検索 */}
        <div className="space-y-2.5 p-3">
          {!isReadOnly && (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#4078f2] px-3 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#3265d6] dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>新しい付箋を作成</span>
            </button>
          )}

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-[#a0a1a7] dark:text-[#5c6370]" aria-hidden="true" />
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
              <X className="h-3.5 w-3.5" aria-hidden="true" />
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
            <Layers className="h-4 w-4" aria-hidden="true" />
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
            <FolderX className="h-4 w-4" aria-hidden="true" />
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
                  <TagIcon className="h-4 w-4 shrink-0 text-[#a0a1a7] dark:text-[#5c6370]" aria-hidden="true" />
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

      {/* フッター領域（エクスポート・保存先・認証） */}
      <div className="space-y-2 border-t border-[#dbdbdc] px-3 py-3 dark:border-[#3e4451]">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={totalNotesCount === 0}
            onClick={onExportMarkdownZip}
            title="全付箋をMarkdown ZIPでエクスポート"
            className="flex items-center justify-center gap-1 rounded-lg border border-[#dbdbdc] bg-white px-2 py-1.5 text-[11px] font-medium text-[#383a42] transition-colors hover:bg-black/4 disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
          >
            <Download className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Archive</span>
          </button>
          <button
            type="button"
            disabled={totalNotesCount === 0}
            onClick={onExportJson}
            title="全付箋をJSONでエクスポート"
            className="flex items-center justify-center gap-1 rounded-lg border border-[#dbdbdc] bg-white px-2 py-1.5 text-[11px] font-medium text-[#383a42] transition-colors hover:bg-black/4 disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
          >
            <Download className="h-3 w-3 shrink-0" aria-hidden="true" />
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
                  title={
                    isAuthenticated && hasPendingChanges
                      ? '未同期の変更を GitLab へ保存'
                      : '最新の状態に更新'
                  }
                  aria-label={
                    isAuthenticated && hasPendingChanges
                      ? '未同期の変更を GitLab へ保存'
                      : '最新の状態に更新'
                  }
                  className={`relative rounded p-1 hover:bg-black/6 disabled:opacity-45 dark:hover:bg-white/10 ${
                    isAuthenticated && hasPendingChanges
                      ? 'text-[#c18401] dark:text-[#e5c07b]'
                      : ''
                  }`}
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  {isAuthenticated && hasPendingChanges && !isSyncing && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full bg-[#c18401] dark:bg-[#e5c07b]"
                    />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={onOpenByosSettings}
                title="データの保存先設定"
                aria-label="データの保存先設定"
                className="rounded p-1 hover:bg-black/6 dark:hover:bg-white/10"
              >
                <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {storageMode === 'byos' && isAuthenticated && hasPendingChanges && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={onSyncNow}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#c18401] px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-xs transition-colors hover:bg-[#a67000] disabled:opacity-50 dark:bg-[#e5c07b] dark:text-[#21252b] dark:hover:bg-[#ebd09a]"
            >
              <RefreshCw
                className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isSyncing ? '同期中...' : '変更を GitLab へ保存'}</span>
            </button>
          )}

          {storageMode === 'byos' && (
            <div>
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#383a42] transition-colors hover:bg-black/4 dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
                >
                  <LogOut className="h-3 w-3" aria-hidden="true" />
                  <span>ログアウト（閲覧専用へ）</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onLogin}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#4078f2] px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-xs transition-colors hover:bg-[#3265d6] dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
                >
                  <LogIn className="h-3 w-3" aria-hidden="true" />
                  <span>ログインして編集</span>
                </button>
              )}
            </div>
          )}

          {commitUrl ? (
            <a
              href={commitUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={__APP_COMMIT_HASH__}
              className="flex w-full items-center justify-between gap-1.5 rounded px-1 py-0.5 font-mono text-[10px] text-[#a0a1a7] transition-colors hover:bg-black/5 hover:text-[#4078f2] dark:text-[#5c6370] dark:hover:bg-white/5 dark:hover:text-[#61afef]"
            >
              <span className="truncate">Build: {__APP_COMMIT_HASH__}</span>
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
            </a>
          ) : (
            <div
              title={__APP_COMMIT_HASH__}
              className="truncate px-1 py-0.5 font-mono text-[10px] text-[#a0a1a7] dark:text-[#5c6370]"
            >
              Build: {__APP_COMMIT_HASH__}
            </div>
          )}
        </div>
      </div>
      </aside>
    </>
  )
}
