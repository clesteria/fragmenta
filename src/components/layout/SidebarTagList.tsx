import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Ban,
  Check,
  Filter,
  FolderX,
  Image as ImageIcon,
  ImageOff,
  ListChecks,
  Pin,
  PinOff,
  Tag as TagIcon,
  Trash2,
} from 'lucide-react'
import type { MediaFilter } from '../../domain'
import type { NoteColor, TagFacet } from '../../types'
import { NOTE_COLORS } from '../noteColors'
import { ConfirmDialog } from '../modal/ConfirmDialog'

type FilterMenuTarget =
  | { type: 'tag'; tagId: string; label: string }
  | { type: 'media'; mode: MediaFilter; label: string }
  | { type: 'color'; color: NoteColor; label: string }

interface SidebarTagListProps {
  tagFacets: TagFacet[]
  untaggedCount: number
  untaggedOnly: boolean
  mediaFilter: MediaFilter | null
  excludedMediaFilter: MediaFilter | null
  selectedColors: NoteColor[]
  excludedColors: NoteColor[]
  isReadOnly: boolean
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
}

/**
 * サイドバーの動的タグ一覧・ピン留め・順序変更・整理（一括操作）セクション。
 */
export function SidebarTagList({
  tagFacets,
  untaggedCount,
  untaggedOnly,
  mediaFilter,
  excludedMediaFilter,
  selectedColors,
  excludedColors,
  isReadOnly,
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
}: SidebarTagListProps) {
  const [isManagingTags, setIsManagingTags] = useState(false)
  const [selectedManageTagNames, setSelectedManageTagNames] = useState<string[]>([])
  const [pendingDeleteTagNames, setPendingDeleteTagNames] = useState<string[] | null>(
    null,
  )
  const [isMutatingTags, setIsMutatingTags] = useState(false)
  const [filterMenu, setFilterMenu] = useState<{
    target: FilterMenuTarget
    x: number
    y: number
  } | null>(null)
  const filterMenuRef = useRef<HTMLDivElement>(null)
  const longPressTimerRef = useRef<number | null>(null)
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null)
  const didLongPressRef = useRef(false)

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
    longPressOriginRef.current = null
  }, [])

  useEffect(() => clearLongPress, [clearLongPress])

  useEffect(() => {
    if (!filterMenu) return
    const handleMouseDown = (e: MouseEvent) => {
      if (
        filterMenuRef.current &&
        !filterMenuRef.current.contains(e.target as Node)
      ) {
        setFilterMenu(null)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFilterMenu(null)
      }
    }
    document.addEventListener('mousedown', handleMouseDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [filterMenu])

  const createMenuInteractionHandlers = (
    target: FilterMenuTarget,
    disabled = false,
  ) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (disabled || e.button !== 0) return
      clearLongPress()
      didLongPressRef.current = false
      const x = e.clientX
      const y = e.clientY
      longPressOriginRef.current = { x, y }
      longPressTimerRef.current = window.setTimeout(() => {
        didLongPressRef.current = true
        longPressTimerRef.current = null
        longPressOriginRef.current = null
        setFilterMenu({ target, x, y })
      }, 450)
    },
    onPointerMove: (e: React.PointerEvent) => {
      const origin = longPressOriginRef.current
      if (!origin) return
      if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 8) {
        clearLongPress()
      }
    },
    onPointerUp: clearLongPress,
    onPointerCancel: clearLongPress,
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault()
      if (disabled) return
      clearLongPress()
      setFilterMenu({ target, x: e.clientX, y: e.clientY })
    },
  })

  const handleMenuInclude = () => {
    if (!filterMenu) return
    const { target } = filterMenu
    setFilterMenu(null)
    if (target.type === 'tag') {
      onSelectTag(target.tagId)
    } else if (target.type === 'media') {
      onToggleMediaFilter(target.mode)
    } else {
      onToggleColorFilter(target.color)
    }
  }

  const handleMenuExclude = () => {
    if (!filterMenu) return
    const { target } = filterMenu
    setFilterMenu(null)
    if (target.type === 'tag') {
      onExcludeTag(target.tagId)
    } else if (target.type === 'media') {
      onExcludeMediaFilter(target.mode)
    } else {
      onExcludeColorFilter(target.color)
    }
  }

  const toggleManageTag = (tagName: string) => {
    setSelectedManageTagNames((prev) =>
      prev.includes(tagName)
        ? prev.filter((name) => name !== tagName)
        : [...prev, tagName],
    )
  }

  const handleBulkPin = async (pinned: boolean) => {
    if (selectedManageTagNames.length === 0 || isMutatingTags) return
    setIsMutatingTags(true)
    try {
      await onPinTags(selectedManageTagNames, pinned)
      setSelectedManageTagNames([])
    } finally {
      setIsMutatingTags(false)
    }
  }

  const handleConfirmDeleteTags = async () => {
    if (!pendingDeleteTagNames || pendingDeleteTagNames.length === 0 || isMutatingTags) {
      return
    }
    setIsMutatingTags(true)
    try {
      await onDeleteTags(pendingDeleteTagNames)
      setSelectedManageTagNames((prev) =>
        prev.filter((name) => !pendingDeleteTagNames.includes(name)),
      )
      setPendingDeleteTagNames(null)
    } finally {
      setIsMutatingTags(false)
    }
  }

  const pinnedFacets = tagFacets.filter((f) => f.isPinned)
  const unpinnedFacets = tagFacets.filter((f) => !f.isPinned)

  return (
    <>
      <div className="mt-2 flex min-h-0 flex-1 flex-col">
        <div className="px-2">
          {/* 未分類 */}
          <div className="mb-1.5 border-b border-[#dbdbdc]/70 pb-1.5 dark:border-[#3e4451]/70">
            <button
              type="button"
              onClick={onSelectUntagged}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-1 text-sm transition-colors ${
                untaggedOnly
                  ? 'bg-[#e2e8f8] font-medium text-[#2850a7] dark:bg-[#2c313c] dark:text-[#e5c07b]'
                  : 'text-[#696c77] hover:bg-black/5 hover:text-[#383a42] dark:text-[#9da5b4] dark:hover:bg-[#2c313c]/70 dark:hover:text-[#abb2bf]'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <FolderX className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">未分類</span>
              </span>
              <span className="ml-1 shrink-0 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-[#696c77] shadow-2xs dark:bg-[#2c313c] dark:text-[#9da5b4]">
                {untaggedCount}
              </span>
            </button>
          </div>

          {/* 画像有無・カラーによる絞り込み（2行構成） */}
          <div className="mb-2.5 space-y-2 border-b border-[#dbdbdc]/70 pb-2.5 dark:border-[#3e4451]/70">
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { mode: 'with_image', label: '画像あり', Icon: ImageIcon },
                  { mode: 'without_image', label: '画像なし', Icon: ImageOff },
                ] as const
              ).map(({ mode, label, Icon }) => {
                const isIncluded = mediaFilter === mode
                const isExcluded = excludedMediaFilter === mode
                const isDisabled = isIncluded || isExcluded
                return (
                  <button
                    key={mode}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => {
                      if (didLongPressRef.current) {
                        didLongPressRef.current = false
                        return
                      }
                      onToggleMediaFilter(mode)
                    }}
                    {...createMenuInteractionHandlers(
                      { type: 'media', mode, label },
                      isDisabled,
                    )}
                    aria-pressed={isIncluded || isExcluded}
                    title={
                      isDisabled
                        ? 'パンくずから解除できます'
                        : 'クリックで絞り込み / 右クリック・長押しで除外'
                    }
                    className={`flex select-none items-center justify-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors ${
                      isIncluded
                        ? 'cursor-default bg-[#e2e8f8] text-[#2850a7] dark:bg-[#2c313c] dark:text-[#61afef]'
                        : isExcluded
                          ? 'cursor-default bg-rose-50 text-rose-700 dark:bg-[#3f292e] dark:text-[#e06c75]'
                          : 'bg-white/70 text-[#383a42] hover:bg-black/5 dark:bg-[#282c34]/80 dark:text-[#abb2bf] dark:hover:bg-[#2c313c]/70'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                )
              })}
            </div>

            <div className="flex items-center justify-between gap-1 px-1">
              {NOTE_COLORS.map((c) => {
                const isIncluded = selectedColors.includes(c.id)
                const isExcluded = excludedColors.includes(c.id)
                const isDisabled = isIncluded || isExcluded
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => {
                      if (didLongPressRef.current) {
                        didLongPressRef.current = false
                        return
                      }
                      onToggleColorFilter(c.id)
                    }}
                    {...createMenuInteractionHandlers(
                      { type: 'color', color: c.id, label: c.label },
                      isDisabled,
                    )}
                    title={
                      isDisabled
                        ? `${c.label}（パンくずから解除できます）`
                        : `${c.label}（クリックで絞り込み / 右クリック・長押しで除外）`
                    }
                    aria-label={`${c.label}で絞り込みまたは除外`}
                    aria-pressed={isIncluded || isExcluded}
                    className={`h-5 w-5 rounded-full border transition-transform ${c.swatchClass} ${
                      isIncluded
                        ? 'scale-110 cursor-default ring-2 ring-[#4078f2] dark:ring-[#61afef]'
                        : isExcluded
                          ? 'scale-110 cursor-default opacity-75 ring-2 ring-rose-500 dark:ring-[#e06c75]'
                          : 'hover:scale-105'
                    }`}
                  />
                )
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between px-4 pb-1.5">
          <span className="text-xs font-semibold tracking-wider text-[#696c77] uppercase dark:text-[#7f848e]">
            タグ
          </span>
          {!isReadOnly && tagFacets.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setIsManagingTags((v) => !v)
                setSelectedManageTagNames([])
              }}
              title={isManagingTags ? 'タグ整理を完了' : 'タグを整理'}
              aria-label={isManagingTags ? 'タグ整理を完了' : 'タグを整理'}
              className={`inline-flex items-center gap-1 rounded-md p-1 transition-colors ${
                isManagingTags
                  ? 'bg-[#4078f2] text-white dark:bg-[#61afef] dark:text-[#21252b]'
                  : 'text-[#696c77] hover:bg-black/6 hover:text-[#383a42] dark:text-[#9da5b4] dark:hover:bg-[#2c313c] dark:hover:text-[#d7dae0]'
              }`}
            >
              <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {!isReadOnly && isManagingTags && tagFacets.length > 0 && (
          <div className="mx-2 mb-2 space-y-1.5 rounded-lg border border-[#dbdbdc] bg-white p-2 dark:border-[#3e4451] dark:bg-[#282c34]">
            <div className="flex items-center justify-between text-[11px] text-[#696c77] dark:text-[#9da5b4]">
              <span>{selectedManageTagNames.length}件選択中</span>
              <button
                type="button"
                onClick={() => {
                  if (selectedManageTagNames.length === tagFacets.length) {
                    setSelectedManageTagNames([])
                  } else {
                    setSelectedManageTagNames(tagFacets.map((f) => f.tag.name))
                  }
                }}
                className="font-medium text-[#4078f2] hover:underline dark:text-[#61afef]"
              >
                {selectedManageTagNames.length === tagFacets.length
                  ? '全解除'
                  : '全選択'}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                disabled={selectedManageTagNames.length === 0 || isMutatingTags}
                onClick={() => void handleBulkPin(true)}
                className="rounded border border-[#dbdbdc] bg-[#fafafa] px-1.5 py-1 text-[11px] font-medium text-[#383a42] hover:bg-black/5 disabled:opacity-45 dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
              >
                ピン留め
              </button>
              <button
                type="button"
                disabled={selectedManageTagNames.length === 0 || isMutatingTags}
                onClick={() => void handleBulkPin(false)}
                className="rounded border border-[#dbdbdc] bg-[#fafafa] px-1.5 py-1 text-[11px] font-medium text-[#383a42] hover:bg-black/5 disabled:opacity-45 dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
              >
                ピン解除
              </button>
              <button
                type="button"
                disabled={selectedManageTagNames.length === 0 || isMutatingTags}
                onClick={() => setPendingDeleteTagNames(selectedManageTagNames)}
                className="rounded border border-rose-300 bg-rose-50 px-1.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-45 dark:border-[#6e424a] dark:bg-[#3f292e] dark:text-[#e06c75] dark:hover:bg-[#4f3238]"
              >
                削除
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
          {tagFacets.length === 0 ? (
            <p className="px-3 py-2 text-xs text-[#a0a1a7] dark:text-[#5c6370]">
              {untaggedOnly
                ? '未分類表示中です'
                : 'さらに絞り込めるタグはありません'}
            </p>
          ) : (
            [...pinnedFacets, ...unpinnedFacets].map(
              ({ tag, count, isPinned }, index) => {
                const showDivider =
                  pinnedFacets.length > 0 &&
                  unpinnedFacets.length > 0 &&
                  index === pinnedFacets.length
                const pinnedIndex = isPinned
                  ? pinnedFacets.findIndex((f) => f.tag.id === tag.id)
                  : -1
                const isSelectedForManage = selectedManageTagNames.includes(
                  tag.name,
                )

                return (
                  <div key={tag.id}>
                    {showDivider && (
                      <div className="my-1.5 border-t border-[#dbdbdc]/70 dark:border-[#3e4451]/70" />
                    )}
                    {isManagingTags && !isReadOnly ? (
                      <button
                        type="button"
                        onClick={() => toggleManageTag(tag.name)}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
                          isSelectedForManage
                            ? 'bg-[#e2e8f8] text-[#2850a7] dark:bg-[#2c313c] dark:text-[#61afef]'
                            : 'text-[#383a42] hover:bg-black/5 dark:text-[#abb2bf] dark:hover:bg-[#2c313c]/70'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              isSelectedForManage
                                ? 'border-[#4078f2] bg-[#4078f2] text-white dark:border-[#61afef] dark:bg-[#61afef] dark:text-[#21252b]'
                                : 'border-[#c8c8cc] bg-white dark:border-[#4b5263] dark:bg-[#282c34]'
                            }`}
                          >
                            {isSelectedForManage && (
                              <Check className="h-3 w-3" aria-hidden="true" />
                            )}
                          </span>
                          {isPinned ? (
                            <Pin
                              className="h-3.5 w-3.5 shrink-0 fill-[#c18401] text-[#c18401] dark:fill-[#e5c07b] dark:text-[#e5c07b]"
                              aria-hidden="true"
                            />
                          ) : (
                            <TagIcon
                              className="h-4 w-4 shrink-0 text-[#a0a1a7] dark:text-[#5c6370]"
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate">{tag.name}</span>
                        </span>
                        <span className="ml-2 shrink-0 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-[#696c77] shadow-2xs dark:bg-[#2c313c] dark:text-[#9da5b4]">
                          {count}
                        </span>
                      </button>
                    ) : (
                      <div className="group flex items-center justify-between gap-1 rounded-lg px-2 py-1 text-sm text-[#383a42] transition-colors hover:bg-black/5 dark:text-[#abb2bf] dark:hover:bg-[#2c313c]/70">
                        <button
                          type="button"
                          onClick={() => {
                            if (didLongPressRef.current) {
                              didLongPressRef.current = false
                              return
                            }
                            onSelectTag(tag.id)
                          }}
                          {...createMenuInteractionHandlers({
                            type: 'tag',
                            tagId: tag.id,
                            label: tag.name,
                          })}
                          className="flex min-w-0 flex-1 select-none items-center gap-2 py-0.5 pl-1 text-left"
                        >
                          {isPinned ? (
                            <Pin
                              className="h-3.5 w-3.5 shrink-0 fill-[#c18401] text-[#c18401] dark:fill-[#e5c07b] dark:text-[#e5c07b]"
                              aria-hidden="true"
                            />
                          ) : (
                            <TagIcon
                              className="h-4 w-4 shrink-0 text-[#a0a1a7] dark:text-[#5c6370]"
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate">{tag.name}</span>
                        </button>

                        {!isReadOnly && (
                          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                            {isPinned && (
                              <>
                                <button
                                  type="button"
                                  disabled={pinnedIndex <= 0 || isMutatingTags}
                                  onClick={() =>
                                    void onMovePinnedTag(tag.name, 'up')
                                  }
                                  title="上へ移動"
                                  aria-label={`${tag.name} を上へ移動`}
                                  className="rounded p-1 text-[#696c77] hover:bg-black/8 hover:text-[#383a42] disabled:opacity-30 dark:text-[#9da5b4] dark:hover:bg-white/10 dark:hover:text-[#d7dae0]"
                                >
                                  <ArrowUp className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    pinnedIndex >= pinnedFacets.length - 1 ||
                                    isMutatingTags
                                  }
                                  onClick={() =>
                                    void onMovePinnedTag(tag.name, 'down')
                                  }
                                  title="下へ移動"
                                  aria-label={`${tag.name} を下へ移動`}
                                  className="rounded p-1 text-[#696c77] hover:bg-black/8 hover:text-[#383a42] disabled:opacity-30 dark:text-[#9da5b4] dark:hover:bg-white/10 dark:hover:text-[#d7dae0]"
                                >
                                  <ArrowDown className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              disabled={isMutatingTags}
                              onClick={() => void onPinTags([tag.name], !isPinned)}
                              title={isPinned ? 'ピン留めを解除' : 'ピン留めする'}
                              aria-label={
                                isPinned
                                  ? `${tag.name} のピン留めを解除`
                                  : `${tag.name} をピン留めする`
                              }
                              className="rounded p-1 text-[#696c77] hover:bg-black/8 hover:text-[#383a42] disabled:opacity-40 dark:text-[#9da5b4] dark:hover:bg-white/10 dark:hover:text-[#d7dae0]"
                            >
                              {isPinned ? (
                                <PinOff className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <Pin className="h-3 w-3" aria-hidden="true" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={isMutatingTags}
                              onClick={() => setPendingDeleteTagNames([tag.name])}
                              title="このタグを削除"
                              aria-label={`${tag.name} を削除`}
                              className="rounded p-1 text-[#696c77] hover:bg-rose-500/15 hover:text-rose-600 disabled:opacity-40 dark:text-[#9da5b4] dark:hover:text-[#e06c75]"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        )}

                        <span className="ml-1 shrink-0 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-[#696c77] shadow-2xs dark:bg-[#2c313c] dark:text-[#9da5b4]">
                          {count}
                        </span>
                      </div>
                    )}
                  </div>
                )
              },
            )
          )}
        </div>
      </div>

      {filterMenu && (
        <div
          ref={filterMenuRef}
          role="menu"
          aria-label={`${filterMenu.target.label}の絞り込み操作`}
          style={{
            left: Math.min(filterMenu.x, Math.max(8, window.innerWidth - 160)),
            top: Math.min(filterMenu.y, Math.max(8, window.innerHeight - 96)),
          }}
          className="fixed z-50 min-w-[144px] rounded-xl border border-[#dbdbdc] bg-white py-1 shadow-xl dark:border-[#3e4451] dark:bg-[#21252b]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={handleMenuInclude}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[#383a42] hover:bg-[#e2e8f8] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
          >
            <Filter className="h-3.5 w-3.5 text-[#4078f2] dark:text-[#61afef]" aria-hidden="true" />
            <span>絞り込む</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={handleMenuExclude}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-rose-700 hover:bg-rose-50 dark:text-[#e06c75] dark:hover:bg-[#3f292e]"
          >
            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
            <span>除外する</span>
          </button>
        </div>
      )}

      {pendingDeleteTagNames && (
        <ConfirmDialog
          title={
            pendingDeleteTagNames.length === 1
              ? `タグ「${pendingDeleteTagNames[0]}」を削除しますか？`
              : `選択した ${pendingDeleteTagNames.length} 件のタグを削除しますか？`
          }
          description="すべての付箋から対象タグが除去されます（付箋本体は削除されません）。"
          isSubmitting={isMutatingTags}
          onConfirm={() => void handleConfirmDeleteTags()}
          onCancel={() => setPendingDeleteTagNames(null)}
        />
      )}
    </>
  )
}
