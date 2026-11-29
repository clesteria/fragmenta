import {
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  X,
} from 'lucide-react'
import type { StorageMode } from '../../byos'
import type { RemoteProviderType } from '../../byos'
import type { MediaFilter } from '../../domain'
import type { Deck, NoteColor, TagFacet, WorkspaceMeta } from '../../types'
import { SidebarDeckSection } from './SidebarDeckSection'
import { SidebarTagList } from './SidebarTagList'
import { SidebarWorkspaceSection } from './SidebarWorkspaceSection'

interface SidebarProps {
  decks: Deck[]
  includedDeckIds: string[]
  excludedDeckIds: string[]
  hasActiveFilters: boolean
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
  storageProvider?: RemoteProviderType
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
  onToggleDeck: (deckId: string) => void
  onSelectDeck: (deckId: string) => void
  onExcludeDeck: (deckId: string) => void
  onSaveCurrentAsDeck: (name: string) => Promise<unknown>
  onCreateDeck?: () => void
  onEditDeck?: (deck: Deck) => void
  onMoveDeckOrder?: (deckId: string, direction: 'up' | 'down') => Promise<void>
  onDeleteDeck: (deckId: string) => Promise<void>
  onSelectTag: (tagId: string) => void
  onExcludeTag: (tagId: string) => void
  onPinTags: (tagNames: string[], pinned: boolean) => Promise<void>
  onMovePinnedTag: (tagName: string, direction: 'up' | 'down') => Promise<void>
  onDeleteTags: (tagNames: string[]) => Promise<void>
  onOpenCreateModal: () => void
  onOpenSettings: () => void
  onSyncNow: () => void
  onDiscardPendingChanges: () => void
}

export function Sidebar({
  decks,
  includedDeckIds,
  excludedDeckIds,
  hasActiveFilters,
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
  storageProvider = 'gitlab',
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
  onToggleDeck,
  onSelectDeck,
  onExcludeDeck,
  onSaveCurrentAsDeck,
  onCreateDeck,
  onEditDeck,
  onMoveDeckOrder,
  onDeleteDeck,
  onSelectTag,
  onExcludeTag,
  onPinTags,
  onMovePinnedTag,
  onDeleteTags,
  onOpenCreateModal,
  onOpenSettings,
  onSyncNow,
  onDiscardPendingChanges,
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
        <aside className="hidden h-full w-14 shrink-0 flex-col items-center border-r border-[var(--th-border)] bg-[var(--th-sidebar)] py-3 transition-all duration-200 md:flex">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="サイドバーを開く"
            aria-label="サイドバーを開く"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--th-text-muted)] transition-colors hover:bg-black/6 hover:text-[var(--th-text)]"
          >
            <PanelLeftOpen className="h-4.5 w-4.5" aria-hidden="true" />
          </button>

          {!isReadOnly && (
            <button
              type="button"
              onClick={onOpenCreateModal}
              title="新しい付箋を作成"
              aria-label="新しい付箋を作成"
              className="mt-3 flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--th-accent)] text-[var(--th-on-accent)] shadow-xs transition-colors hover:bg-[var(--th-accent-hover)]"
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
            ? 'fixed inset-y-0 left-0 z-50 flex w-[calc(100vw-3.5rem)] min-w-72 max-w-[min(24rem,85vw)] shadow-2xl'
            : 'hidden'
        } ${
          isCollapsed
            ? 'md:hidden'
            : 'md:static md:flex md:w-68 md:min-w-0 md:max-w-none md:shadow-none'
        } h-full shrink-0 flex-col border-r border-[var(--th-border)] bg-[var(--th-sidebar)] transition-all duration-200`}
      >
        {/* ヘッダー（ワークスペース選択） */}
        <div className="flex items-center justify-between gap-1.5 border-b border-[var(--th-border)] px-3 py-2.5">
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
            className="hidden shrink-0 rounded-lg p-1.5 text-[var(--th-text-muted)] transition-colors hover:bg-black/6 hover:text-[var(--th-text)] md:inline-flex"
          >
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              title="メニューを閉じる"
              aria-label="メニューを閉じる"
              className="shrink-0 rounded-lg p-1.5 text-[var(--th-text-muted)] transition-colors hover:bg-black/6 hover:text-[var(--th-text)] md:hidden"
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
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--th-accent)] px-3 py-2 text-sm font-semibold text-[var(--th-on-accent)] shadow-xs transition-colors hover:bg-[var(--th-accent-hover)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>新しい付箋を作成</span>
            </button>
          </div>
        )}

        {/* デッキ一覧 */}
        <SidebarDeckSection
          decks={decks}
          includedDeckIds={includedDeckIds}
          excludedDeckIds={excludedDeckIds}
          hasActiveFilters={hasActiveFilters}
          isReadOnly={isReadOnly}
          onToggleDeck={onToggleDeck}
          onSelectDeck={onSelectDeck}
          onExcludeDeck={onExcludeDeck}
          onSaveCurrentAsDeck={onSaveCurrentAsDeck}
          onCreateDeck={onCreateDeck}
          onEditDeck={onEditDeck}
          onMoveDeckOrder={onMoveDeckOrder}
          onDeleteDeck={onDeleteDeck}
          onCloseMobile={onCloseMobile}
        />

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
        <div className="space-y-2 border-t border-[var(--th-border)] px-3 py-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1 px-1 text-[11px] text-[var(--th-text-muted)]">
              <span className="truncate">
                {storageMode === 'local'
                  ? 'このブラウザに保存'
                  : isAuthenticated
                    ? `${storageProviderLabel}連携（編集可能）`
                    : storageProvider === 'webdav'
                      ? `${storageProviderLabel}連携（認証未設定）`
                      : `${storageProviderLabel}連携（閲覧専用）`}
              </span>
              <div className="flex shrink-0 items-center gap-1">
                {storageMode === 'remote' && (
                  <>
                    {isAuthenticated && hasPendingChanges && (
                      <button
                        type="button"
                        disabled={isSyncing}
                        onClick={onDiscardPendingChanges}
                        title="未同期の変更を破棄"
                        aria-label="未同期の変更を破棄"
                        className="rounded p-1 text-[var(--th-text-muted)] transition-colors hover:bg-[var(--th-danger-soft)] hover:text-[var(--th-danger)] disabled:opacity-45"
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
                          ? 'bg-[var(--th-warning)] text-[var(--th-on-warning)] shadow-xs hover:opacity-90'
                          : 'hover:bg-black/6 dark:hover:bg-[var(--th-surface)]/10'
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
                  className="rounded p-1 hover:bg-black/6 dark:hover:bg-[var(--th-surface)]/10"
                >
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
