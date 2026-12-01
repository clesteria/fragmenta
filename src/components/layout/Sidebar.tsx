import { useEffect, useRef, useState } from 'react'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import type { MediaFilter } from '../../domain'
import type { Deck, NoteColor, TagFacet, WorkspaceMeta } from '../../types'
import { SidebarDeckSection } from './SidebarDeckSection'
import { SidebarQuickFilters } from './SidebarQuickFilters'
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
  isReadOnly: boolean
  isManagingTags: boolean
  selectedManageTagNames: string[]
  onToggleManageTags: () => void
  onToggleManageTagName: (tagName: string) => void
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
}

const SIDEBAR_TRANSITION_MS = 200

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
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
  isReadOnly,
  isManagingTags,
  selectedManageTagNames,
  onToggleManageTags,
  onToggleManageTagName,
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
}: SidebarProps) {
  // PC 折りたたみ遷移（アニメーション完了後にミニサイドバーへ DOM 切り替え）
  const [showMiniSidebar, setShowMiniSidebar] = useState(isCollapsed)
  const [isPcExpandedWidth, setIsPcExpandedWidth] = useState(!isCollapsed)
  const prevCollapsedRef = useRef(isCollapsed)
  const pcTimerRef = useRef<number | null>(null)
  const pcRafRef = useRef<number | null>(null)

  useEffect(() => {
    if (prevCollapsedRef.current === isCollapsed) return
    prevCollapsedRef.current = isCollapsed

    if (pcTimerRef.current !== null) {
      window.clearTimeout(pcTimerRef.current)
      pcTimerRef.current = null
    }
    if (pcRafRef.current !== null) {
      window.cancelAnimationFrame(pcRafRef.current)
      pcRafRef.current = null
    }

    if (prefersReducedMotion()) {
      setIsPcExpandedWidth(!isCollapsed)
      setShowMiniSidebar(isCollapsed)
      return
    }

    if (isCollapsed) {
      // まず幅を w-14 へ縮め、遷移完了後にミニサイドバー DOM へ切り替える
      setShowMiniSidebar(false)
      setIsPcExpandedWidth(false)
      pcTimerRef.current = window.setTimeout(() => {
        pcTimerRef.current = null
        setShowMiniSidebar(true)
      }, SIDEBAR_TRANSITION_MS)
    } else {
      // 通常サイドバーを w-14 状態でマウントし、次フレームで w-68 へ広げる
      setShowMiniSidebar(false)
      setIsPcExpandedWidth(false)
      pcRafRef.current = window.requestAnimationFrame(() => {
        pcRafRef.current = null
        setIsPcExpandedWidth(true)
      })
    }
  }, [isCollapsed])

  // モバイルドロワーのスライドイン／アウト・バックドロップフェード
  const [isMobileMounted, setIsMobileMounted] = useState(isMobileOpen)
  const [isMobileActive, setIsMobileActive] = useState(isMobileOpen)
  const prevMobileOpenRef = useRef(isMobileOpen)
  const mobileTimerRef = useRef<number | null>(null)
  const mobileRafRef = useRef<number | null>(null)

  useEffect(() => {
    if (prevMobileOpenRef.current === isMobileOpen) return
    prevMobileOpenRef.current = isMobileOpen

    if (mobileTimerRef.current !== null) {
      window.clearTimeout(mobileTimerRef.current)
      mobileTimerRef.current = null
    }
    if (mobileRafRef.current !== null) {
      window.cancelAnimationFrame(mobileRafRef.current)
      mobileRafRef.current = null
    }

    if (prefersReducedMotion()) {
      setIsMobileMounted(isMobileOpen)
      setIsMobileActive(isMobileOpen)
      return
    }

    if (isMobileOpen) {
      setIsMobileMounted(true)
      setIsMobileActive(false)
      mobileRafRef.current = window.requestAnimationFrame(() => {
        mobileRafRef.current = null
        setIsMobileActive(true)
      })
    } else {
      setIsMobileActive(false)
      mobileTimerRef.current = window.setTimeout(() => {
        mobileTimerRef.current = null
        setIsMobileMounted(false)
      }, SIDEBAR_TRANSITION_MS)
    }
  }, [isMobileOpen])

  useEffect(() => {
    return () => {
      if (pcTimerRef.current !== null) window.clearTimeout(pcTimerRef.current)
      if (pcRafRef.current !== null) window.cancelAnimationFrame(pcRafRef.current)
      if (mobileTimerRef.current !== null) {
        window.clearTimeout(mobileTimerRef.current)
      }
      if (mobileRafRef.current !== null) {
        window.cancelAnimationFrame(mobileRafRef.current)
      }
    }
  }, [])

  const handleSelectUntagged = () => {
    onSelectUntagged()
    onCloseMobile?.()
  }

  const handleSelectTag = (tagId: string) => {
    onSelectTag(tagId)
    onCloseMobile?.()
  }

  return (
    <>
      {/* PC折りたたみ完了後のミニサイドバー */}
      {showMiniSidebar && (
        <aside className="hidden h-full w-14 shrink-0 flex-col items-center border-r border-[var(--th-border)] bg-[var(--th-sidebar)] py-3 md:flex">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="サイドバーを開く"
            aria-label="サイドバーを開く"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--th-text-muted)] transition-colors hover:bg-black/6 hover:text-[var(--th-text)]"
          >
            <PanelLeftOpen className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </aside>
      )}

      {/* モバイルドロワー用バックドロップ */}
      {isMobileMounted && (
        <div
          className={`fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px] transition-opacity duration-200 motion-reduce:transition-none md:hidden ${
            isMobileActive ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* 通常サイドバー（PC: スライド幅遷移 / モバイル: 左端スライドドロワー） */}
      <aside
        className={`${
          isMobileMounted
            ? `fixed inset-y-0 left-0 z-50 flex w-[calc(100vw-3.5rem)] min-w-72 max-w-[min(24rem,85vw)] shadow-2xl transition-transform duration-200 ease-out motion-reduce:transition-none ${
                isMobileActive ? 'translate-x-0' : '-translate-x-full'
              }`
            : 'hidden'
        } ${
          showMiniSidebar
            ? 'md:hidden'
            : `md:static md:flex md:min-w-0 md:max-w-none md:translate-x-0 md:overflow-hidden md:shadow-none md:transition-[width] md:duration-200 md:ease-out ${
                isPcExpandedWidth ? 'md:w-68' : 'md:w-14'
              }`
        } h-full shrink-0 flex-col border-r border-[var(--th-border)] bg-[var(--th-sidebar)]`}
      >
        <div className="flex h-full w-full min-w-0 flex-col md:w-68 md:shrink-0">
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
              <PanelLeftClose className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* デッキ・タグ一覧（可変領域） */}
        <div className="flex min-h-0 flex-1 flex-col">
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

          <SidebarTagList
            tagFacets={tagFacets}
            untaggedOnly={untaggedOnly}
            isReadOnly={isReadOnly}
            isManagingTags={isManagingTags}
            selectedManageTagNames={selectedManageTagNames}
            onToggleManageTags={onToggleManageTags}
            onToggleManageTagName={onToggleManageTagName}
            onSelectTag={handleSelectTag}
            onExcludeTag={(tagId) => {
              onExcludeTag(tagId)
              onCloseMobile?.()
            }}
            onPinTags={onPinTags}
            onMovePinnedTag={onMovePinnedTag}
            onDeleteTags={onDeleteTags}
          />
        </div>

        {/* 下部固定属性フィルタ（未分類・画像有無・カラー） */}
        <SidebarQuickFilters
          untaggedCount={untaggedCount}
          untaggedOnly={untaggedOnly}
          mediaFilter={mediaFilter}
          excludedMediaFilter={excludedMediaFilter}
          selectedColors={selectedColors}
          excludedColors={excludedColors}
          onSelectUntagged={handleSelectUntagged}
          onToggleMediaFilter={onToggleMediaFilter}
          onExcludeMediaFilter={onExcludeMediaFilter}
          onToggleColorFilter={onToggleColorFilter}
          onExcludeColorFilter={onExcludeColorFilter}
        />
        </div>
      </aside>
    </>
  )
}
