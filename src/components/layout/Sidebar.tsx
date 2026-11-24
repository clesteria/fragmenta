import {
  LogIn,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  X,
} from 'lucide-react'
import type { StorageMode } from '../../byos'
import type { MediaFilter } from '../../domain'
import type { NoteColor, TagFacet, WorkspaceMeta } from '../../types'
import { SidebarTagList } from './SidebarTagList'
import { SidebarWorkspaceSection } from './SidebarWorkspaceSection'

interface SidebarProps {
  untaggedCount: number
  untaggedOnly: boolean
  mediaFilter: MediaFilter | null
  excludedMediaFilter: MediaFilter | null
  selectedColors: NoteColor[]
  excludedColors: NoteColor[]
  tagFacets: TagFacet[]
  isCollapsed: boolean
  isMobileOpen?: boolean
  storageMode: StorageMode
  storageProviderLabel?: string
  isAuthenticated: boolean
  isReadOnly: boolean
  isManagingTags: boolean
  selectedManageTagNames: string[]
  onToggleManageTags: () => void
  onToggleManageTagName: (tagName: string) => void
  isSyncing: boolean
  hasPendingChanges: boolean
  workspaces: WorkspaceMeta[]
  activeWorkspaceId: string
  pendingWorkspaceIds?: string[]
  onSelectWorkspace: (id: string) => void
  onOpenWorkspaceModal: () => void
  onCloseMobile?: () => void
  onToggleCollapse: () => void
  onSelectUntagged: () => void
  onToggleMediaFilter: (mode: MediaFilter) => void
  onExcludeMediaFilter: (mode: MediaFilter) => void
  onToggleColorFilter: (color: NoteColor) => void
  onExcludeColorFilter: (color: NoteColor) => void
  onSelectTag: (tagId: string) => void
  onExcludeTag: (tagId: string) => void
  onPinTags: (tagNames: string[], pinned: boolean) => Promise<void>
  onMovePinnedTag: (tagName: string, direction: 'up' | 'down') => Promise<void>
  onDeleteTags: (tagNames: string[]) => Promise<void>
  onOpenCreateModal: () => void
  onOpenSettings: () => void
  onSyncNow: () => void
  onDiscardPendingChanges: () => void
  onLogin: () => void
}

export function Sidebar({
  untaggedCount,
  untaggedOnly,
  mediaFilter,
  excludedMediaFilter,
  selectedColors,
  excludedColors,
  tagFacets,
  isCollapsed,
  isMobileOpen = false,
  storageMode,
  storageProviderLabel = '外部ストレージ',
  isAuthenticated,
  isReadOnly,
  isManagingTags,
  selectedManageTagNames,
  onToggleManageTags,
  onToggleManageTagName,
  isSyncing,
  hasPendingChanges,
  workspaces,
  activeWorkspaceId,
  pendingWorkspaceIds = [],
  onSelectWorkspace,
  onOpenWorkspaceModal,
  onCloseMobile,
  onToggleCollapse,
  onSelectUntagged,
  onToggleMediaFilter,
  onExcludeMediaFilter,
  onToggleColorFilter,
  onExcludeColorFilter,
  onSelectTag,
  onExcludeTag,
  onPinTags,
  onMovePinnedTag,
  onDeleteTags,
  onOpenCreateModal,
  onOpenSettings,
  onSyncNow,
  onDiscardPendingChanges,
  onLogin,
}: SidebarProps) {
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
        {/* ヘッダー（ワークスペース選択） */}
        <div className="flex items-center justify-between gap-1.5 border-b border-[#dbdbdc] px-3 py-2.5 dark:border-[#3e4451]">
          <SidebarWorkspaceSection
            workspaces={workspaces}
            activeWorkspaceId={activeWorkspaceId}
            pendingWorkspaceIds={pendingWorkspaceIds}
            isReadOnly={isReadOnly}
            onSelectWorkspace={onSelectWorkspace}
            onOpenWorkspaceModal={onOpenWorkspaceModal}
            onCloseMobile={onCloseMobile}
          />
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

        {/* 新規付箋作成ボタン */}
        {!isReadOnly && (
          <div className="p-3">
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#4078f2] px-3 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#3265d6] dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>新しい付箋を作成</span>
            </button>
          </div>
        )}

      {/* 動的タグリスト */}
      <SidebarTagList
        tagFacets={tagFacets}
        untaggedCount={untaggedCount}
        untaggedOnly={untaggedOnly}
        mediaFilter={mediaFilter}
        excludedMediaFilter={excludedMediaFilter}
        selectedColors={selectedColors}
        excludedColors={excludedColors}
        isReadOnly={isReadOnly}
        isManagingTags={isManagingTags}
        selectedManageTagNames={selectedManageTagNames}
        onToggleManageTags={onToggleManageTags}
        onToggleManageTagName={onToggleManageTagName}
        onSelectUntagged={handleSelectUntagged}
        onToggleMediaFilter={onToggleMediaFilter}
        onExcludeMediaFilter={onExcludeMediaFilter}
        onToggleColorFilter={onToggleColorFilter}
        onExcludeColorFilter={onExcludeColorFilter}
        onSelectTag={handleSelectTag}
        onExcludeTag={(tagId) => {
          onExcludeTag(tagId)
          onCloseMobile?.()
        }}
        onPinTags={onPinTags}
        onMovePinnedTag={onMovePinnedTag}
        onDeleteTags={onDeleteTags}
      />

      {/* フッター領域（保存先状態・同期・設定・認証） */}
      <div className="space-y-2 border-t border-[#dbdbdc] px-3 py-3 dark:border-[#3e4451]">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-1 px-1 text-[11px] text-[#696c77] dark:text-[#7f848e]">
            <span className="truncate">
              {storageMode === 'local'
                ? 'このブラウザに保存'
                : isAuthenticated
                  ? `${storageProviderLabel}連携（編集可能）`
                  : `${storageProviderLabel}連携（閲覧専用）`}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              {storageMode === 'byos' && (
                <>
                  {isAuthenticated && hasPendingChanges && (
                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={onDiscardPendingChanges}
                      title="未同期の変更を破棄"
                      aria-label="未同期の変更を破棄"
                      className="rounded p-1 text-[#696c77] transition-colors hover:bg-rose-500/15 hover:text-rose-600 disabled:opacity-45 dark:text-[#9da5b4] dark:hover:text-[#e06c75]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={onSyncNow}
                    title={
                      isAuthenticated && hasPendingChanges
                        ? `未同期の変更を ${storageProviderLabel} へ保存`
                        : '最新の状態に更新'
                    }
                    aria-label={
                      isAuthenticated && hasPendingChanges
                        ? `未同期の変更を ${storageProviderLabel} へ保存`
                        : '最新の状態に更新'
                    }
                    className={`rounded p-1 transition-colors disabled:opacity-45 ${
                      isAuthenticated && hasPendingChanges
                        ? 'bg-[#c18401] text-white shadow-xs hover:bg-[#a67000] dark:bg-[#e5c07b] dark:text-[#21252b] dark:hover:bg-[#ebd09a]'
                        : 'hover:bg-black/6 dark:hover:bg-white/10'
                    }`}
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  onOpenSettings()
                  onCloseMobile?.()
                }}
                title="設定"
                aria-label="設定"
                className="rounded p-1 hover:bg-black/6 dark:hover:bg-white/10"
              >
                <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {storageMode === 'byos' && !isAuthenticated && (
            <div>
              <button
                type="button"
                onClick={onLogin}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#4078f2] px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-xs transition-colors hover:bg-[#3265d6] dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
              >
                <LogIn className="h-3 w-3" aria-hidden="true" />
                <span>ログインして編集</span>
              </button>
            </div>
          )}
        </div>
      </div>
      </aside>
    </>
  )
}
