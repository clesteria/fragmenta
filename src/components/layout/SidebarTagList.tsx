import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Ban,
  Filter,
  FolderX,
  ListChecks,
  Pin,
  PinOff,
  Trash2,
} from 'lucide-react'
import { useContextMenu } from '../../hooks'
import type { TagFacet } from '../../types'
import { ContextMenu, MenuItem } from '../ui/ContextMenu'
import { TagIcon } from '../ui/TagIcon'
import { ConfirmDialog } from '../modal/ConfirmDialog'

type TagMenuTarget =
  | {
      type: 'tag'
      tagId: string
      label: string
      isPinned: boolean
    }
  | {
      type: 'untagged'
      label: string
    }

interface SidebarTagListProps {
  tagFacets: TagFacet[]
  untaggedCount: number
  untaggedOnly: boolean
  excludeUntagged: boolean
  isReadOnly: boolean
  isManagingTags: boolean
  selectedManageTagNames: string[]
  onSelectUntagged: () => void
  onExcludeUntagged: () => void
  onToggleManageTags: () => void
  onToggleManageTagName: (tagName: string) => void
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
  excludeUntagged,
  isReadOnly,
  isManagingTags,
  selectedManageTagNames,
  onSelectUntagged,
  onExcludeUntagged,
  onToggleManageTags,
  onToggleManageTagName,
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
  } = useContextMenu<TagMenuTarget>()

  const handleMenuInclude = () => {
    if (!filterMenu) return
    const { target } = filterMenu
    closeFilterMenu()
    if (target.type === 'untagged') {
      onSelectUntagged()
      return
    }
    onSelectTag(target.tagId)
  }

  const handleMenuExclude = () => {
    if (!filterMenu) return
    const { target } = filterMenu
    closeFilterMenu()
    if (target.type === 'untagged') {
      onExcludeUntagged()
      return
    }
    onExcludeTag(target.tagId)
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
        <div className="flex min-h-7 items-center justify-between px-4 pb-1.5">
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

        <div className="flex-1 space-y-0.5 overflow-y-auto overscroll-contain px-2 pb-4">
          {/* 未分類（管理モード中は対象外のため非表示） */}
          {!(isManagingTags && !isReadOnly) && (
            <button
              type="button"
              onClick={() => {
                if (consumeLongPressClick()) return
                onSelectUntagged()
              }}
              {...getTriggerProps({
                type: 'untagged',
                label: '未分類',
              })}
              aria-pressed={untaggedOnly || excludeUntagged}
              title="クリックで絞り込み / 右クリック・長押しで除外"
              className={`flex w-full select-none items-center justify-between gap-1 rounded-lg px-2 py-1 text-sm transition-colors ${
                untaggedOnly
                  ? 'bg-[var(--th-accent-soft)] font-medium text-[var(--th-accent-text)]'
                  : excludeUntagged
                    ? 'bg-[var(--th-danger-soft)] font-medium text-[var(--th-danger-text)]'
                    : 'text-[var(--th-text)] hover:bg-black/6 dark:hover:bg-white/8'
              }`}
            >
              <span className="flex min-w-0 flex-1 items-center gap-2 py-0.5 pl-1 text-left">
                <FolderX
                  className={`h-4 w-4 shrink-0 ${
                    untaggedOnly || excludeUntagged
                      ? ''
                      : 'text-[var(--th-text-muted)]'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">未分類</span>
              </span>
              <span className="ml-1 shrink-0 rounded-full bg-[var(--th-surface)] px-2 py-0.5 text-xs font-medium text-[var(--th-text-muted)] shadow-2xs">
                {untaggedCount}
              </span>
            </button>
          )}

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
                        aria-pressed={isSelectedForManage}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-sm transition-colors ${
                          isSelectedForManage
                            ? 'bg-black/10 font-medium text-[var(--th-text-strong)] dark:bg-white/12'
                            : 'text-[var(--th-text)] hover:bg-black/6 dark:hover:bg-white/8'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          {isPinned ? (
                            <Pin
                              className="h-3.5 w-3.5 shrink-0 fill-[var(--th-warning)] text-[var(--th-warning)]"
                              aria-hidden="true"
                            />
                          ) : (
                            <TagIcon
                              className="h-4 w-4 shrink-0 text-[var(--th-text-muted)]"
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
                      <div className="group flex items-center justify-between gap-1 rounded-lg px-2 py-1 text-sm text-[var(--th-text)] transition-colors hover:bg-black/6 dark:hover:bg-white/8">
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
                            isPinned,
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
                              className="h-4 w-4 shrink-0 text-[var(--th-text-muted)]"
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate">{tag.name}</span>
                        </button>

                        {!isReadOnly && isPinned && (
                          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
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
          onClose={closeFilterMenu}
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
          {filterMenu.target.type === 'tag' && !isReadOnly && (
            <>
              <div className="my-1 border-t border-[var(--th-border)]" />
              <MenuItem
                variant="warning"
                disabled={isMutatingTags}
                onClick={() => {
                  const target = filterMenu.target
                  if (target.type !== 'tag') return
                  closeFilterMenu()
                  void onPinTags([target.label], !target.isPinned)
                }}
                icon={
                  filterMenu.target.isPinned ? (
                    <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                  )
                }
              >
                <span>
                  {filterMenu.target.isPinned ? 'ピン解除' : 'ピン留め'}
                </span>
              </MenuItem>
              <MenuItem
                variant="danger"
                disabled={isMutatingTags}
                onClick={() => {
                  const target = filterMenu.target
                  if (target.type !== 'tag') return
                  closeFilterMenu()
                  setPendingDeleteTagNames([target.label])
                }}
                icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                <span>削除</span>
              </MenuItem>
            </>
          )}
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
