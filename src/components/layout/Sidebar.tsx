import { createEffect, createSignal, onCleanup, Show, untrack } from 'solid-js'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-solid'
import type { Locale } from '../../domain/i18n'
import { useBackdropScrollLock } from '../../hooks'
import type { Deck, NoteColor, Tag, TagFacet, WorkspaceMeta } from '../../types'
import { SidebarBuiltinFilters } from './SidebarBuiltinFilters'
import { SidebarDeckSection } from './SidebarDeckSection'
import { SidebarQuickFilters } from './SidebarQuickFilters'
import { SidebarTagList, type SidebarTagListHandle } from './SidebarTagList'
import {
  SidebarWorkspaceSection,
  type SidebarWorkspaceSectionHandle,
} from './SidebarWorkspaceSection'

interface SidebarProps {
  locale?: Locale
  decks: Deck[]
  includedDeckIds: string[]
  excludedDeckIds: string[]
  hasActiveFilters: boolean
  untaggedCount: number
  untaggedOnly: boolean
  excludeUntagged: boolean
  pinnedCount: number
  pinnedOnly: boolean
  excludePinned: boolean
  imageCount: number
  hasImageFilter: boolean
  excludeImageFilter: boolean
  chainedCount: number
  chainedOnly: boolean
  excludeChained: boolean
  selectedColors: NoteColor[]
  excludedColors: NoteColor[]
  allTags: Tag[]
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
  workspacesEnabled?: boolean
  pendingWorkspaceIds?: string[]
  hasPendingChanges?: boolean
  onSelectWorkspace: (id: string) => void
  onOpenWorkspaceModal: () => void
  onRequireSyncDecision?: (onResolved: () => void) => void
  onCloseMobile?: () => void
  onToggleCollapse: () => void
  onSelectUntagged: () => void
  onExcludeUntagged: () => void
  onSelectPinned: () => void
  onExcludePinned: () => void
  onSelectImage: () => void
  onExcludeImage: () => void
  onSelectChained: () => void
  onExcludeChained: () => void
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
  onRenameTag: (oldName: string, newName: string) => Promise<void>
  onDeleteTags: (tagNames: string[]) => Promise<void>
  onTagListHandleReady?: (handle: SidebarTagListHandle) => void
  onWorkspaceMenuHandleReady?: (handle: SidebarWorkspaceSectionHandle) => void
}

const SIDEBAR_TRANSITION_MS = 200

export function Sidebar(props: SidebarProps) {
  const [showMiniSidebar, setShowMiniSidebar] = createSignal(
    untrack(() => props.isCollapsed),
  )
  const [isPcExpandedWidth, setIsPcExpandedWidth] = createSignal(
    untrack(() => !props.isCollapsed),
  )
  let prevCollapsed = untrack(() => props.isCollapsed)
  let pcTimer: number | null = null
  let pcRaf: number | null = null

  createEffect(() => {
    const collapsed = props.isCollapsed
    if (prevCollapsed === collapsed) return
    prevCollapsed = collapsed

    if (pcTimer !== null) {
      window.clearTimeout(pcTimer)
      pcTimer = null
    }
    if (pcRaf !== null) {
      window.cancelAnimationFrame(pcRaf)
      pcRaf = null
    }

    if (collapsed) {
      setShowMiniSidebar(false)
      setIsPcExpandedWidth(false)
      pcTimer = window.setTimeout(() => {
        pcTimer = null
        setShowMiniSidebar(true)
      }, SIDEBAR_TRANSITION_MS)
    } else {
      setShowMiniSidebar(false)
      setIsPcExpandedWidth(false)
      pcRaf = window.requestAnimationFrame(() => {
        pcRaf = null
        setIsPcExpandedWidth(true)
      })
    }
  })

  const [isMobileMounted, setIsMobileMounted] = createSignal(
    untrack(() => props.isMobileOpen ?? false),
  )
  const [isMobileActive, setIsMobileActive] = createSignal(
    untrack(() => props.isMobileOpen ?? false),
  )
  let prevMobileOpen = untrack(() => props.isMobileOpen ?? false)
  let mobileTimer: number | null = null
  let mobileRaf: number | null = null
  let mobileBackdropEl: HTMLDivElement | undefined

  useBackdropScrollLock(() => mobileBackdropEl, { enabled: isMobileActive })

  createEffect(() => {
    const open = props.isMobileOpen ?? false
    if (prevMobileOpen === open) return
    prevMobileOpen = open

    if (mobileTimer !== null) {
      window.clearTimeout(mobileTimer)
      mobileTimer = null
    }
    if (mobileRaf !== null) {
      window.cancelAnimationFrame(mobileRaf)
      mobileRaf = null
    }

    if (open) {
      setIsMobileMounted(true)
      setIsMobileActive(false)
      mobileRaf = window.requestAnimationFrame(() => {
        mobileRaf = null
        setIsMobileActive(true)
      })
    } else {
      setIsMobileActive(false)
      mobileTimer = window.setTimeout(() => {
        mobileTimer = null
        setIsMobileMounted(false)
      }, SIDEBAR_TRANSITION_MS)
    }
  })

  onCleanup(() => {
    if (pcTimer !== null) window.clearTimeout(pcTimer)
    if (pcRaf !== null) window.cancelAnimationFrame(pcRaf)
    if (mobileTimer !== null) window.clearTimeout(mobileTimer)
    if (mobileRaf !== null) window.cancelAnimationFrame(mobileRaf)
  })

  return (
    <>
      <Show when={showMiniSidebar()}>
        <aside class="hidden h-full w-14 shrink-0 flex-col items-center border-r border-th-border bg-th-sidebar py-3 md:flex">
          <button
            type="button"
            onClick={() => props.onToggleCollapse()}
            title="Open sidebar"
            aria-label="Open sidebar"
            class="flex h-9 w-9 items-center justify-center rounded-lg text-th-text-muted transition-colors hover:bg-th-hover-tint hover:text-th-text"
          >
            <PanelLeftOpen class="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </aside>
      </Show>

      <Show when={isMobileMounted()}>
        <div
          ref={mobileBackdropEl}
          class={`fixed inset-0 z-40 touch-none bg-black/50 backdrop-blur-[1px] transition-opacity duration-200 md:hidden ${
            isMobileActive() ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
          onClick={() => props.onCloseMobile?.()}
          aria-hidden="true"
        />
      </Show>

      <aside
        class={`${
          isMobileMounted()
            ? `fixed inset-y-0 left-0 z-50 flex w-[calc(100vw-3.5rem)] min-w-72 max-w-[min(24rem,85vw)] shadow-2xl transition-transform duration-200 ease-out ${
                isMobileActive() ? 'translate-x-0' : '-translate-x-full'
              }`
            : 'hidden'
        } ${
          showMiniSidebar()
            ? 'md:hidden'
            : `md:static md:flex md:min-w-0 md:max-w-none md:translate-x-0 md:overflow-hidden md:shadow-none md:transition-[width] md:duration-200 md:ease-out ${
                isPcExpandedWidth() ? 'md:w-68' : 'md:w-14'
              }`
        } h-full shrink-0 flex-col border-r border-th-border bg-th-sidebar`}
      >
        <div class="flex h-full w-full min-w-0 flex-col md:w-68 md:shrink-0">
          <div class="flex items-center justify-between gap-1.5 border-b border-th-border px-3 py-2.5">
            <SidebarWorkspaceSection
              onHandleReady={props.onWorkspaceMenuHandleReady}
              workspaces={props.workspaces}
              activeWorkspaceId={props.activeWorkspaceId}
              workspacesEnabled={props.workspacesEnabled}
              pendingWorkspaceIds={props.pendingWorkspaceIds}
              hasPendingChanges={props.hasPendingChanges}
              isReadOnly={props.isReadOnly}
              onSelectWorkspace={props.onSelectWorkspace}
              onOpenWorkspaceModal={props.onOpenWorkspaceModal}
              onRequireSyncDecision={props.onRequireSyncDecision}
              onCloseMobile={props.onCloseMobile}
            />
            <button
              type="button"
              onClick={() => props.onToggleCollapse()}
              title="Close sidebar"
              aria-label="Close sidebar"
              class="hidden shrink-0 rounded-lg p-1.5 text-th-text-muted transition-colors hover:bg-th-hover-tint hover:text-th-text md:inline-flex"
            >
              <PanelLeftClose class="h-4 w-4" aria-hidden="true" />
            </button>
            <Show when={props.onCloseMobile}>
              <button
                type="button"
                onClick={() => props.onCloseMobile?.()}
                title="Close menu"
                aria-label="Close menu"
                class="shrink-0 rounded-lg p-1.5 text-th-text-muted transition-colors hover:bg-th-hover-tint hover:text-th-text md:hidden"
              >
                <PanelLeftClose class="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            </Show>
          </div>

          <div class="flex min-h-0 flex-1 flex-col">
            <SidebarBuiltinFilters
              untaggedCount={props.untaggedCount}
              untaggedOnly={props.untaggedOnly}
              excludeUntagged={props.excludeUntagged}
              pinnedCount={props.pinnedCount}
              pinnedOnly={props.pinnedOnly}
              excludePinned={props.excludePinned}
              imageCount={props.imageCount}
              hasImageFilter={props.hasImageFilter}
              excludeImageFilter={props.excludeImageFilter}
              chainedCount={props.chainedCount}
              chainedOnly={props.chainedOnly}
              excludeChained={props.excludeChained}
              onSelectUntagged={props.onSelectUntagged}
              onExcludeUntagged={props.onExcludeUntagged}
              onSelectPinned={props.onSelectPinned}
              onExcludePinned={props.onExcludePinned}
              onSelectImage={props.onSelectImage}
              onExcludeImage={props.onExcludeImage}
              onSelectChained={props.onSelectChained}
              onExcludeChained={props.onExcludeChained}
            />

            <SidebarDeckSection
              locale={props.locale}
              decks={props.decks}
              includedDeckIds={props.includedDeckIds}
              excludedDeckIds={props.excludedDeckIds}
              hasActiveFilters={props.hasActiveFilters}
              isReadOnly={props.isReadOnly}
              onToggleDeck={props.onToggleDeck}
              onSelectDeck={props.onSelectDeck}
              onExcludeDeck={props.onExcludeDeck}
              onSaveCurrentAsDeck={props.onSaveCurrentAsDeck}
              onCreateDeck={props.onCreateDeck}
              onEditDeck={props.onEditDeck}
              onMoveDeckOrder={props.onMoveDeckOrder}
              onDeleteDeck={props.onDeleteDeck}
            />

            <SidebarTagList
              locale={props.locale}
              allTags={props.allTags}
              tagFacets={props.tagFacets}
              untaggedOnly={props.untaggedOnly}
              isReadOnly={props.isReadOnly}
              isManagingTags={props.isManagingTags}
              selectedManageTagNames={props.selectedManageTagNames}
              onToggleManageTags={props.onToggleManageTags}
              onToggleManageTagName={props.onToggleManageTagName}
              onSelectTag={props.onSelectTag}
              onExcludeTag={props.onExcludeTag}
              onPinTags={props.onPinTags}
              onMovePinnedTag={props.onMovePinnedTag}
              onRenameTag={props.onRenameTag}
              onDeleteTags={props.onDeleteTags}
              onHandleReady={props.onTagListHandleReady}
            />
          </div>

          <SidebarQuickFilters
            selectedColors={props.selectedColors}
            excludedColors={props.excludedColors}
            onToggleColorFilter={props.onToggleColorFilter}
            onExcludeColorFilter={props.onExcludeColorFilter}
          />
        </div>
      </aside>
    </>
  )
}
