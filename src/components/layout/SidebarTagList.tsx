import { useState } from 'react'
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
import { useContextMenu } from '../../hooks'
import type { NoteColor, TagFacet } from '../../types'
import { ContextMenu, MenuItem } from '../ui/ContextMenu'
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
  isManagingTags: boolean
  selectedManageTagNames: string[]
  onToggleManageTags: () => void
  onToggleManageTagName: (tagName: string) => void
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
  isManagingTags,
  selectedManageTagNames,
  onToggleManageTags,
  onToggleManageTagName,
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
  const [pendingDeleteTagNames, setPendingDeleteTagNames] = useState<
    string[] | null
  >(null)
  const [isMutatingTags, setIsMutatingTags] = useState(false)
  const {
    menuState: filterMenu,
    menuRef: filterMenuRef,
    closeMenu: closeFilterMenu,
    consumeLongPressClick,
    getTriggerProps,
  } = useContextMenu<FilterMenuTarget>()

  const handleMenuInclude = () => {
    if (!filterMenu) return
    const { target } = filterMenu
    closeFilterMenu()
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
    closeFilterMenu()
    if (target.type === 'tag') {
      onExcludeTag(target.tagId)
    } else if (target.type === 'media') {
      onExcludeMediaFilter(target.mode)
    } else {
      onExcludeColorFilter(target.color)
    }
  }

  const handleConfirmDeleteTags = async () => {
    if (
      !pendingDeleteTagNames ||
      pendingDeleteTagNames.length === 0 ||
      isMutatingTags
    ) {
      return
    }
    setIsMutatingTags(true)
    try {
      await onDeleteTags(pendingDeleteTagNames)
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
          <div className="mb-1.5 border-b border-[var(--th-border)]/70 pb-1.5">
            <button
              type="button"
              onClick={onSelectUntagged}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-1 text-sm transition-colors ${
                untaggedOnly
                  ? 'bg-[var(--th-accent-soft)] font-medium text-[var(--th-accent-text)] '
                  : 'text-[var(--th-text-muted)] hover:bg-black/5 hover:text-[var(--th-text)]'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <FolderX className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">未分類</span>
              </span>
              <span className="ml-1 shrink-0 rounded-full bg-[var(--th-surface)] px-2 py-0.5 text-xs font-medium text-[var(--th-text-muted)] shadow-2xs">
                {untaggedCount}
              </span>
            </button>
          </div>

          {/* 画像有無・カラーによる絞り込み（2行構成） */}
          <div className="mb-2.5 space-y-2 border-b border-[var(--th-border)]/70 pb-2.5">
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
                      if (consumeLongPressClick()) return
                      onToggleMediaFilter(mode)
                    }}
                    {...getTriggerProps(
                      { type: 'media', mode, label },
                      { disabled: isDisabled },
                    )}
                    aria-pressed={isIncluded || isExcluded}
                    title={
                      isDisabled
                        ? 'パンくずから解除できます'
                        : 'クリックで絞り込み / 右クリック・長押しで除外'
                    }
                    className={`flex select-none items-center justify-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors ${
                      isIncluded
                        ? 'cursor-default bg-[var(--th-accent-soft)] text-[var(--th-accent-text)] '
                        : isExcluded
                          ? 'cursor-default bg-[var(--th-danger-soft)] text-[var(--th-danger-text)]'
                          : 'bg-[var(--th-surface)]/70 text-[var(--th-text)] hover:bg-black/5'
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
                      if (consumeLongPressClick()) return
                      onToggleColorFilter(c.id)
                    }}
                    {...getTriggerProps(
                      { type: 'color', color: c.id, label: c.label },
                      { disabled: isDisabled },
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
                        ? 'scale-110 cursor-default ring-2 ring-[var(--th-accent)]'
                        : isExcluded
                          ? 'scale-110 cursor-default opacity-75 ring-2 ring-[var(--th-danger)] '
                          : 'hover:scale-105'
                    }`}
                  />
                )
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between px-4 pb-1.5">
          <span className="text-xs font-semibold tracking-wider text-[var(--th-text-muted)] uppercase">
            タグ
          </span>
          {!isReadOnly && tagFacets.length > 0 && (
            <button
              type="button"
              onClick={onToggleManageTags}
              title={isManagingTags ? 'タグ整理を完了' : 'タグを整理'}
              aria-label={isManagingTags ? 'タグ整理を完了' : 'タグを整理'}
              className={`inline-flex items-center gap-1 rounded-md p-1 transition-colors ${
                isManagingTags
                  ? 'bg-[var(--th-accent)] text-[var(--th-on-accent)]'
                  : 'text-[var(--th-text-muted)] hover:bg-black/6 hover:text-[var(--th-text)]'
              }`}
            >
              <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
          {tagFacets.length === 0 ? (
            <p className="px-3 py-2 text-xs text-[var(--th-text-subtle)]">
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
                      <div className="my-1.5 border-t border-[var(--th-border)]/70" />
                    )}
                    {isManagingTags && !isReadOnly ? (
                      <button
                        type="button"
                        onClick={() => onToggleManageTagName(tag.name)}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
                          isSelectedForManage
                            ? 'bg-[var(--th-accent-soft)] text-[var(--th-accent-text)] '
                            : 'text-[var(--th-text)] hover:bg-black/5'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              isSelectedForManage
                                ? 'border-[var(--th-accent)] bg-[var(--th-accent)] text-[var(--th-on-accent)]'
                                : 'border-[var(--th-border-strong)] bg-[var(--th-surface)]'
                            }`}
                          >
                            {isSelectedForManage && (
                              <Check className="h-3 w-3" aria-hidden="true" />
                            )}
                          </span>
                          {isPinned ? (
                            <Pin
                              className="h-3.5 w-3.5 shrink-0 fill-[var(--th-warning)] text-[var(--th-warning)]"
                              aria-hidden="true"
                            />
                          ) : (
                            <TagIcon
                              className="h-4 w-4 shrink-0 text-[var(--th-text-subtle)]"
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate">{tag.name}</span>
                        </span>
                        <span className="ml-2 shrink-0 rounded-full bg-[var(--th-surface)] px-2 py-0.5 text-xs font-medium text-[var(--th-text-muted)] shadow-2xs">
                          {count}
                        </span>
                      </button>
                    ) : (
                      <div className="group flex items-center justify-between gap-1 rounded-lg px-2 py-1 text-sm text-[var(--th-text)] transition-colors hover:bg-black/5">
                        <button
                          type="button"
                          onClick={() => {
                            if (consumeLongPressClick()) return
                            onSelectTag(tag.id)
                          }}
                          {...getTriggerProps({
                            type: 'tag',
                            tagId: tag.id,
                            label: tag.name,
                          })}
                          className="flex min-w-0 flex-1 select-none items-center gap-2 py-0.5 pl-1 text-left"
                        >
                          {isPinned ? (
                            <Pin
                              className="h-3.5 w-3.5 shrink-0 fill-[var(--th-warning)] text-[var(--th-warning)]"
                              aria-hidden="true"
                            />
                          ) : (
                            <TagIcon
                              className="h-4 w-4 shrink-0 text-[var(--th-text-subtle)]"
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
                                  className="rounded p-1 text-[var(--th-text-muted)] hover:bg-black/8 hover:text-[var(--th-text)] disabled:opacity-30 dark:hover:bg-[var(--th-surface)]/10"
                                >
                                  <ArrowUp
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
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
                                  className="rounded p-1 text-[var(--th-text-muted)] hover:bg-black/8 hover:text-[var(--th-text)] disabled:opacity-30 dark:hover:bg-[var(--th-surface)]/10"
                                >
                                  <ArrowDown
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              disabled={isMutatingTags}
                              onClick={() =>
                                void onPinTags([tag.name], !isPinned)
                              }
                              title={
                                isPinned ? 'ピン留めを解除' : 'ピン留めする'
                              }
                              aria-label={
                                isPinned
                                  ? `${tag.name} のピン留めを解除`
                                  : `${tag.name} をピン留めする`
                              }
                              className="rounded p-1 text-[var(--th-text-muted)] hover:bg-black/8 hover:text-[var(--th-text)] disabled:opacity-40 dark:hover:bg-[var(--th-surface)]/10"
                            >
                              {isPinned ? (
                                <PinOff
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Pin className="h-3 w-3" aria-hidden="true" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={isMutatingTags}
                              onClick={() =>
                                setPendingDeleteTagNames([tag.name])
                              }
                              title="このタグを削除"
                              aria-label={`${tag.name} を削除`}
                              className="rounded p-1 text-[var(--th-text-muted)] hover:bg-[var(--th-danger-soft)]0/15 hover:text-[var(--th-danger)] disabled:opacity-40"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        )}

                        <span className="ml-1 shrink-0 rounded-full bg-[var(--th-surface)] px-2 py-0.5 text-xs font-medium text-[var(--th-text-muted)] shadow-2xs">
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
        <ContextMenu
          x={filterMenu.x}
          y={filterMenu.y}
          menuRef={filterMenuRef}
          ariaLabel={`${filterMenu.target.label}の絞り込み操作`}
        >
          <MenuItem
            onClick={handleMenuInclude}
            icon={
              <Filter
                className="h-3.5 w-3.5 text-[var(--th-accent)]"
                aria-hidden="true"
              />
            }
          >
            <span>絞り込む</span>
          </MenuItem>
          <MenuItem
            variant="danger"
            onClick={handleMenuExclude}
            icon={<Ban className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            <span>除外する</span>
          </MenuItem>
        </ContextMenu>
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
