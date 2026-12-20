import { createMemo, createSignal, For, onMount, Show } from 'solid-js'
import {
  ArrowDown,
  ArrowUp,
  Ban,
  Filter,
  ListChecks,
  Pencil,
  Pin,
  PinOff,
  Trash2,
} from 'lucide-solid'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { getSidebarTagItemId, useContextMenu } from '../../hooks'
import type { Tag, TagFacet } from '../../types'
import { ContextMenu, MenuItem } from '../ui/ContextMenu'
import { IconButton } from '../ui/IconButton'
import { TagIcon } from '../ui/TagIcon'
import { ConfirmDialog } from '../modal/ConfirmDialog'

export interface SidebarTagListHandle {
  startRename: (tagName: string) => void
  requestDeleteTag: (tagName: string) => void
}

type PendingRenameConfirm = {
  oldName: string
  newName: string
  targetExistingName: string
  isSameTagCaseChange: boolean
}

type TagMenuTarget = {
  type: 'tag'
  tagId: string
  label: string
  isPinned: boolean
}

interface SidebarTagListProps {
  locale?: Locale
  allTags: Tag[]
  tagFacets: TagFacet[]
  untaggedOnly: boolean
  isReadOnly: boolean
  isManagingTags: boolean
  selectedManageTagNames: string[]
  activeCursorId?: string | null
  onToggleManageTags: () => void
  onToggleManageTagName: (tagName: string) => void
  onSelectTag: (tagId: string) => void
  onExcludeTag: (tagId: string) => void
  onPinTags: (tagNames: string[], pinned: boolean) => Promise<void>
  onMovePinnedTag: (tagName: string, direction: 'up' | 'down') => Promise<void>
  onRenameTag: (oldName: string, newName: string) => Promise<void>
  onDeleteTags: (tagNames: string[]) => Promise<void>
  onHandleReady?: (handle: SidebarTagListHandle) => void
}

/**
 * サイドバーの動的タグ一覧・ピン留め・順序変更・整理（一括操作）セクション。
 */
export function SidebarTagList(props: SidebarTagListProps) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const [pendingDeleteTagNames, setPendingDeleteTagNames] = createSignal<
    string[] | null
  >(null)
  const [editingTagName, setEditingTagName] = createSignal<string | null>(null)
  const [editingValue, setEditingValue] = createSignal('')
  const [pendingRenameConfirm, setPendingRenameConfirm] =
    createSignal<PendingRenameConfirm | null>(null)
  const [isMutatingTags, setIsMutatingTags] = createSignal(false)

  const startRename = (tagName: string) => {
    if (props.isReadOnly || isMutatingTags()) return
    setEditingTagName(tagName)
    setEditingValue(tagName)
  }

  onMount(() => {
    props.onHandleReady?.({
      startRename,
      requestDeleteTag: (tagName: string) => {
        if (props.isReadOnly || isMutatingTags()) return
        setPendingDeleteTagNames([tagName])
      },
    })
  })

  const executeRename = async (oldName: string, newName: string) => {
    if (isMutatingTags()) return
    setIsMutatingTags(true)
    try {
      await props.onRenameTag(oldName, newName)
      setPendingRenameConfirm(null)
    } finally {
      setIsMutatingTags(false)
    }
  }

  const commitRename = () => {
    const oldName = editingTagName()
    if (!oldName || isMutatingTags()) return
    const trimmedNew = editingValue().trim()
    setEditingTagName(null)
    if (!trimmedNew || trimmedNew === oldName) return

    const newKey = trimmedNew.toLowerCase()
    const existing = props.allTags.find(
      (t) => t.name.trim().toLowerCase() === newKey,
    )
    if (existing) {
      setPendingRenameConfirm({
        oldName,
        newName: trimmedNew,
        targetExistingName: existing.name,
        isSameTagCaseChange: oldName.trim().toLowerCase() === newKey,
      })
      return
    }

    void executeRename(oldName, trimmedNew)
  }
  const {
    menuState: filterMenu,
    setMenuRef: setFilterMenuRef,
    closeMenu: closeFilterMenu,
    consumeLongPressClick,
    getTriggerProps,
  } = useContextMenu<TagMenuTarget>()

  const handleMenuInclude = () => {
    const current = filterMenu()
    if (!current) return
    const { target } = current
    closeFilterMenu()
    props.onSelectTag(target.tagId)
  }

  const handleMenuExclude = () => {
    const current = filterMenu()
    if (!current) return
    const { target } = current
    closeFilterMenu()
    props.onExcludeTag(target.tagId)
  }

  const handleConfirmDeleteTags = async () => {
    const targetNames = pendingDeleteTagNames()
    if (!targetNames || targetNames.length === 0 || isMutatingTags()) {
      return
    }
    setIsMutatingTags(true)
    try {
      await props.onDeleteTags(targetNames)
      setPendingDeleteTagNames(null)
    } finally {
      setIsMutatingTags(false)
    }
  }

  const pinnedFacets = createMemo(() =>
    props.tagFacets.filter((f) => f.isPinned),
  )
  const unpinnedFacets = createMemo(() =>
    props.tagFacets.filter((f) => !f.isPinned),
  )
  const orderedFacets = createMemo(() => [
    ...pinnedFacets(),
    ...unpinnedFacets(),
  ])
  const orderedTagIds = createMemo(() => orderedFacets().map((f) => f.tag.id))
  const facetById = createMemo(() => {
    const map = new Map<string, TagFacet>()
    for (const f of orderedFacets()) {
      map.set(f.tag.id, f)
    }
    return map
  })
  const selectedManageSet = createMemo(
    () => new Set(props.selectedManageTagNames),
  )

  return (
    <>
      <div class="mt-2 flex min-h-0 flex-1 flex-col">
        <div class="flex min-h-7 items-center justify-between px-4 pb-1.5">
          <span class="text-xs font-semibold tracking-wider text-th-text-muted">
            Tags
          </span>
          <Show when={!props.isReadOnly && props.tagFacets.length > 0}>
            <IconButton
              size="sm"
              active={props.isManagingTags}
              pressed={props.isManagingTags}
              onClick={() => props.onToggleManageTags()}
              title={
                props.isManagingTags ? 'Done managing tags' : 'Manage tags'
              }
              label={
                props.isManagingTags ? 'Done managing tags' : 'Manage tags'
              }
              icon={<ListChecks class="h-3.5 w-3.5" aria-hidden="true" />}
            />
          </Show>
        </div>

        <div class="flex-1 space-y-0.5 overflow-y-auto overscroll-contain px-2 pb-4">
          <Show
            when={props.tagFacets.length > 0}
            fallback={
              <p class="px-3 py-2 text-xs text-th-text-subtle">
                {props.untaggedOnly
                  ? 'Showing untagged cards'
                  : 'No more tags to filter'}
              </p>
            }
          >
            <For each={orderedTagIds()}>
              {(tagId, index) => {
                const facet = createMemo(() => facetById().get(tagId)!)
                const showDivider = () =>
                  pinnedFacets().length > 0 &&
                  unpinnedFacets().length > 0 &&
                  index() === pinnedFacets().length
                const pinnedIndex = () =>
                  facet().isPinned
                    ? pinnedFacets().findIndex((f) => f.tag.id === tagId)
                    : -1
                const isSelectedForManage = () =>
                  selectedManageSet().has(facet().tag.name)

                return (
                  <Show when={facetById().has(tagId)}>
                    <div>
                      <Show when={showDivider()}>
                        <div class="my-1.5 border-t border-th-border/70" />
                      </Show>
                      <Show
                        when={editingTagName() === facet().tag.name}
                        fallback={
                          <Show
                            when={props.isManagingTags && !props.isReadOnly}
                            fallback={
                              <div
                                data-sidebar-focus-id={getSidebarTagItemId(
                                  tagId,
                                )}
                                class={`group flex items-center justify-between gap-1 rounded-lg px-2 py-1 text-sm text-th-text transition-colors hover:bg-th-hover-tint ${
                                  props.activeCursorId ===
                                  getSidebarTagItemId(tagId)
                                    ? 'ring-2 ring-inset ring-th-accent'
                                    : ''
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (consumeLongPressClick()) return
                                    props.onSelectTag(tagId)
                                  }}
                                  {...getTriggerProps({
                                    type: 'tag',
                                    tagId,
                                    label: facet().tag.name,
                                    isPinned: facet().isPinned,
                                  })}
                                  class="flex min-w-0 flex-1 select-none items-center gap-2 py-0.5 pl-1 text-left"
                                >
                                  {facet().isPinned ? (
                                    <Pin
                                      class="h-3.5 w-3.5 shrink-0 fill-th-warning text-th-warning"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <TagIcon
                                      class="h-4 w-4 shrink-0 text-th-text-muted"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span class="truncate">
                                    {facet().tag.name}
                                  </span>
                                </button>

                                <Show
                                  when={!props.isReadOnly && facet().isPinned}
                                >
                                  <div class="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                                    <button
                                      type="button"
                                      disabled={
                                        pinnedIndex() <= 0 || isMutatingTags()
                                      }
                                      onClick={() =>
                                        void props.onMovePinnedTag(
                                          facet().tag.name,
                                          'up',
                                        )
                                      }
                                      title="Move up"
                                      aria-label={`Move ${facet().tag.name} up`}
                                      class="rounded p-1 text-th-text-muted hover:bg-th-hover-tint hover:text-th-text disabled:opacity-30"
                                    >
                                      <ArrowUp
                                        class="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={
                                        pinnedIndex() >=
                                          pinnedFacets().length - 1 ||
                                        isMutatingTags()
                                      }
                                      onClick={() =>
                                        void props.onMovePinnedTag(
                                          facet().tag.name,
                                          'down',
                                        )
                                      }
                                      title="Move down"
                                      aria-label={`Move ${facet().tag.name} down`}
                                      class="rounded p-1 text-th-text-muted hover:bg-th-hover-tint hover:text-th-text disabled:opacity-30"
                                    >
                                      <ArrowDown
                                        class="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                    </button>
                                  </div>
                                </Show>

                                <span class="ml-1 shrink-0 rounded-full bg-th-surface px-2 py-0.5 text-xs font-medium text-th-text-muted shadow-2xs">
                                  {facet().count}
                                </span>
                              </div>
                            }
                          >
                            <button
                              type="button"
                              onClick={() =>
                                props.onToggleManageTagName(facet().tag.name)
                              }
                              aria-pressed={isSelectedForManage()}
                              class={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-sm transition-colors ${
                                isSelectedForManage()
                                  ? 'bg-th-active-tint font-medium text-th-text-strong'
                                  : 'text-th-text hover:bg-th-hover-tint'
                              }`}
                            >
                              <span class="flex min-w-0 items-center gap-2">
                                {facet().isPinned ? (
                                  <Pin
                                    class="h-3.5 w-3.5 shrink-0 fill-th-warning text-th-warning"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <TagIcon
                                    class="h-4 w-4 shrink-0 text-th-text-muted"
                                    aria-hidden="true"
                                  />
                                )}
                                <span class="truncate">{facet().tag.name}</span>
                              </span>
                              <span class="ml-2 shrink-0 rounded-full bg-th-surface px-2 py-0.5 text-xs font-medium text-th-text-muted shadow-2xs">
                                {facet().count}
                              </span>
                            </button>
                          </Show>
                        }
                      >
                        <div class="flex items-center gap-2 rounded-lg bg-th-hover-tint px-2 py-1 text-sm">
                          <span class="pl-1">
                            {facet().isPinned ? (
                              <Pin
                                class="h-3.5 w-3.5 shrink-0 fill-th-warning text-th-warning"
                                aria-hidden="true"
                              />
                            ) : (
                              <TagIcon
                                class="h-4 w-4 shrink-0 text-th-text-muted"
                                aria-hidden="true"
                              />
                            )}
                          </span>
                          <input
                            ref={(el) => {
                              queueMicrotask(() => {
                                el.focus()
                                el.select()
                              })
                            }}
                            type="text"
                            value={editingValue()}
                            aria-label={`Rename tag ${facet().tag.name}`}
                            onInput={(e) =>
                              setEditingValue(e.currentTarget.value)
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.isComposing) {
                                e.preventDefault()
                                commitRename()
                              } else if (e.key === 'Escape') {
                                e.preventDefault()
                                e.stopPropagation()
                                setEditingTagName(null)
                              }
                            }}
                            onBlur={() => {
                              if (editingTagName() !== null) {
                                commitRename()
                              }
                            }}
                            class="min-w-0 flex-1 rounded border border-th-accent bg-th-surface px-1.5 py-0.5 text-sm text-th-text outline-none"
                          />
                        </div>
                      </Show>
                    </div>
                  </Show>
                )
              }}
            </For>
          </Show>
        </div>
      </div>

      <Show when={filterMenu()}>
        {(menu) => (
          <ContextMenu
            x={menu().x}
            y={menu().y}
            setMenuRef={setFilterMenuRef}
            onClose={closeFilterMenu}
            ariaLabel={`Filter actions for ${menu().target.label}`}
          >
            <MenuItem
              onClick={handleMenuInclude}
              icon={<Filter class="h-3.5 w-3.5" aria-hidden="true" />}
            >
              <span>Include</span>
            </MenuItem>
            <MenuItem
              onClick={handleMenuExclude}
              icon={<Ban class="h-3.5 w-3.5" aria-hidden="true" />}
            >
              <span>Exclude</span>
            </MenuItem>
            <Show when={menu().target.type === 'tag' && !props.isReadOnly}>
              {(() => {
                const target = menu().target as Extract<
                  TagMenuTarget,
                  { type: 'tag' }
                >

                return (
                  <>
                    <div class="my-1 border-t border-th-border" />
                    <MenuItem
                      disabled={isMutatingTags()}
                      onClick={() => {
                        closeFilterMenu()
                        void props.onPinTags([target.label], !target.isPinned)
                      }}
                      icon={
                        target.isPinned ? (
                          <PinOff class="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Pin class="h-3.5 w-3.5" aria-hidden="true" />
                        )
                      }
                    >
                      <span>{target.isPinned ? 'Unpin' : 'Pin'}</span>
                    </MenuItem>
                    <MenuItem
                      disabled={isMutatingTags()}
                      onClick={() => {
                        closeFilterMenu()
                        startRename(target.label)
                      }}
                      icon={<Pencil class="h-3.5 w-3.5" aria-hidden="true" />}
                    >
                      <span>Rename</span>
                    </MenuItem>
                    <MenuItem
                      variant="danger"
                      disabled={isMutatingTags()}
                      onClick={() => {
                        closeFilterMenu()
                        setPendingDeleteTagNames([target.label])
                      }}
                      icon={<Trash2 class="h-3.5 w-3.5" aria-hidden="true" />}
                    >
                      <span>Delete</span>
                    </MenuItem>
                  </>
                )
              })()}
            </Show>
          </ContextMenu>
        )}
      </Show>

      <Show when={pendingDeleteTagNames()}>
        {(names) => (
          <ConfirmDialog
            title={
              names().length === 1
                ? getLocalizedText(locale(), {
                    en: `Delete Tag "${names()[0]}"?`,
                    ja: `Tag「${names()[0]}」を削除しますか？`,
                  })
                : getLocalizedText(locale(), {
                    en: `Delete ${names().length} selected Tags?`,
                    ja: `選択した ${names().length} 件の Tag を削除しますか？`,
                  })
            }
            description={getLocalizedText(locale(), {
              en: 'The target Tags will be removed from all Cards (Cards themselves will not be deleted).',
              ja: 'すべての Card から対象 Tag が除去されます（Card 本体は削除されません）。',
            })}
            isSubmitting={isMutatingTags()}
            onConfirm={() => void handleConfirmDeleteTags()}
            onCancel={() => setPendingDeleteTagNames(null)}
          />
        )}
      </Show>

      <Show when={pendingRenameConfirm()}>
        {(confirmInfo) => (
          <ConfirmDialog
            title={
              confirmInfo().isSameTagCaseChange
                ? getLocalizedText(locale(), {
                    en: `Rename Tag "${confirmInfo().oldName}" to "${confirmInfo().newName}"?`,
                    ja: `Tag「${confirmInfo().oldName}」を「${confirmInfo().newName}」に変更しますか？`,
                  })
                : getLocalizedText(locale(), {
                    en: `Merge Tag "${confirmInfo().oldName}" into "${confirmInfo().targetExistingName}"?`,
                    ja: `Tag「${confirmInfo().oldName}」を「${confirmInfo().targetExistingName}」に統合しますか？`,
                  })
            }
            description={
              confirmInfo().isSameTagCaseChange
                ? getLocalizedText(locale(), {
                    en: 'The Tag casing will be updated across all Cards and Decks.',
                    ja: 'すべての Card と Deck で Tag の表記が更新されます。',
                  })
                : getLocalizedText(locale(), {
                    en: `All Cards with "${confirmInfo().oldName}" will be moved to "${confirmInfo().targetExistingName}", and "${confirmInfo().oldName}" will be deleted.`,
                    ja: `「${confirmInfo().oldName}」が付いたすべての Card が「${confirmInfo().targetExistingName}」へ統合され、「${confirmInfo().oldName}」は削除されます。`,
                  })
            }
            confirmLabel={
              confirmInfo().isSameTagCaseChange ? 'Rename' : 'Merge'
            }
            isSubmitting={isMutatingTags()}
            onConfirm={() =>
              void executeRename(
                confirmInfo().oldName,
                confirmInfo().isSameTagCaseChange
                  ? confirmInfo().newName
                  : confirmInfo().targetExistingName,
              )
            }
            onCancel={() => setPendingRenameConfirm(null)}
          />
        )}
      </Show>
    </>
  )
}
