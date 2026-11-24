import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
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

interface SidebarTagListProps {
  tagFacets: TagFacet[]
  untaggedCount: number
  untaggedOnly: boolean
  mediaFilter: MediaFilter | null
  selectedColors: NoteColor[]
  isReadOnly: boolean
  onSelectUntagged: () => void
  onToggleMediaFilter: (mode: MediaFilter) => void
  onToggleColorFilter: (color: NoteColor) => void
  onSelectTag: (tagId: string) => void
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
  selectedColors,
  isReadOnly,
  onSelectUntagged,
  onToggleMediaFilter,
  onToggleColorFilter,
  onSelectTag,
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
              <button
                type="button"
                onClick={() => onToggleMediaFilter('with_image')}
                aria-pressed={mediaFilter === 'with_image'}
                className={`flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors ${
                  mediaFilter === 'with_image'
                    ? 'bg-[#e2e8f8] text-[#2850a7] dark:bg-[#2c313c] dark:text-[#61afef]'
                    : 'bg-white/70 text-[#383a42] hover:bg-black/5 dark:bg-[#282c34]/80 dark:text-[#abb2bf] dark:hover:bg-[#2c313c]/70'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>画像あり</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleMediaFilter('without_image')}
                aria-pressed={mediaFilter === 'without_image'}
                className={`flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors ${
                  mediaFilter === 'without_image'
                    ? 'bg-[#e2e8f8] text-[#2850a7] dark:bg-[#2c313c] dark:text-[#61afef]'
                    : 'bg-white/70 text-[#383a42] hover:bg-black/5 dark:bg-[#282c34]/80 dark:text-[#abb2bf] dark:hover:bg-[#2c313c]/70'
                }`}
              >
                <ImageOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>画像なし</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-1 px-1">
              {NOTE_COLORS.map((c) => {
                const isSelected = selectedColors.includes(c.id)
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onToggleColorFilter(c.id)}
                    title={`${c.label}で絞り込む`}
                    aria-label={`${c.label}で絞り込む`}
                    aria-pressed={isSelected}
                    className={`h-5 w-5 rounded-full border transition-transform ${c.swatchClass} ${
                      isSelected
                        ? 'scale-110 ring-2 ring-[#4078f2] dark:ring-[#61afef]'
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
                          onClick={() => onSelectTag(tag.id)}
                          className="flex min-w-0 flex-1 items-center gap-2 py-0.5 pl-1 text-left"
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
