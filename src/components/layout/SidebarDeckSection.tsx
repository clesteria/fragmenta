import { createMemo, createSignal, For, onMount, Show } from 'solid-js'
import {
  ArrowDown,
  ArrowUp,
  Ban,
  Check,
  Filter,
  Layers,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-solid'
import { getReferencingDecks, resolveLocalizedErrorMessage } from '../../domain'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { getSidebarDeckItemId, useContextMenu } from '../../hooks'
import type { Deck } from '../../types'
import { ContextMenu, MenuItem } from '../ui/ContextMenu'
import { IconButton } from '../ui/IconButton'
import { ConfirmDialog } from '../modal/ConfirmDialog'

export interface SidebarDeckSectionHandle {
  openAddDeck: () => boolean
  requestDeleteDeck: (deck: Deck) => void
}

interface SidebarDeckSectionProps {
  locale?: Locale
  decks: Deck[]
  includedDeckIds: string[]
  excludedDeckIds: string[]
  hasActiveFilters: boolean
  isReadOnly: boolean
  activeCursorId?: string | null
  onToggleDeck: (deckId: string) => void
  onSelectDeck: (deckId: string) => void
  onExcludeDeck: (deckId: string) => void
  onSaveCurrentAsDeck: (name: string) => Promise<unknown>
  onCreateDeck?: () => void
  onEditDeck?: (deck: Deck) => void
  onMoveDeckOrder?: (deckId: string, direction: 'up' | 'down') => Promise<void>
  onDeleteDeck: (deckId: string) => Promise<void>
  onHandleReady?: (handle: SidebarDeckSectionHandle) => void
}

/**
 * サイドバー上部の「デッキ」一覧および現在条件からのデッキ保存・操作セクション。
 */
export function SidebarDeckSection(props: SidebarDeckSectionProps) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const [isCreating, setIsCreating] = createSignal(false)
  const [newName, setNewName] = createSignal('')
  const [saveError, setSaveError] = createSignal<string | null>(null)
  const [isSaving, setIsSaving] = createSignal(false)
  const [pendingDeleteDeck, setPendingDeleteDeck] = createSignal<Deck | null>(
    null,
  )
  const [isDeleting, setIsDeleting] = createSignal(false)
  const {
    menuState: contextMenu,
    setMenuRef,
    closeMenu,
    consumeLongPressClick,
    getTriggerProps,
  } = useContextMenu<Deck>()

  const shouldRenderSection = () => props.decks.length > 0 || !props.isReadOnly
  const includedSet = createMemo(() => new Set(props.includedDeckIds))
  const excludedSet = createMemo(() => new Set(props.excludedDeckIds))

  const openAddDeck = (): boolean => {
    if (props.isReadOnly) return false
    if (props.hasActiveFilters) {
      setIsCreating(true)
      setSaveError(null)
      return true
    }
    if (!props.onCreateDeck) return false
    props.onCreateDeck()
    return true
  }

  onMount(() => {
    props.onHandleReady?.({
      openAddDeck,
      requestDeleteDeck: (deck) => setPendingDeleteDeck(deck),
    })
  })

  const handleSaveSubmit = async (e: SubmitEvent) => {
    e.preventDefault()
    if (isSaving()) return
    const trimmed = newName().trim()
    if (!trimmed) {
      setSaveError(
        getLocalizedText(locale(), {
          en: 'Please enter a deck name',
          ja: 'Deck 名を入力してください',
        }),
      )
      return
    }
    setIsSaving(true)
    setSaveError(null)
    try {
      await props.onSaveCurrentAsDeck(trimmed)
      setNewName('')
      setIsCreating(false)
    } catch (err) {
      setSaveError(
        resolveLocalizedErrorMessage(err, locale(), {
          en: 'Failed to save deck',
          ja: 'Deck の保存に失敗しました',
        }),
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    const target = pendingDeleteDeck()
    if (!target || isDeleting()) return
    setIsDeleting(true)
    try {
      await props.onDeleteDeck(target.id)
      setPendingDeleteDeck(null)
    } finally {
      setIsDeleting(false)
    }
  }

  const referencingDecks = createMemo(() => {
    const target = pendingDeleteDeck()
    return target ? getReferencingDecks(props.decks, target.id) : []
  })

  return (
    <Show when={shouldRenderSection()}>
      <div class="flex max-h-[34%] shrink-0 flex-col border-b border-th-border/70 px-2 pb-2 pt-1.5">
        <div class="flex items-center justify-between px-2 py-1">
          <div class="flex items-center text-xs font-semibold tracking-wider text-th-text-muted">
            <span>Decks</span>
          </div>
          <Show when={!props.isReadOnly && !isCreating()}>
            <div class="flex items-center gap-1">
              <Show
                when={props.hasActiveFilters}
                fallback={
                  <Show when={props.onCreateDeck}>
                    <IconButton
                      size="sm"
                      onClick={() => props.onCreateDeck?.()}
                      title="Create new deck"
                      label="Create new deck"
                      icon={<Plus class="h-3.5 w-3.5" aria-hidden="true" />}
                    />
                  </Show>
                }
              >
                <IconButton
                  size="sm"
                  onClick={() => {
                    setIsCreating(true)
                    setSaveError(null)
                  }}
                  title="Save current filters as deck"
                  label="Save current filters as deck"
                  class="text-th-accent-text hover:bg-th-accent-soft hover:text-th-accent-text"
                  icon={<Plus class="h-3.5 w-3.5" aria-hidden="true" />}
                />
              </Show>
            </div>
          </Show>
        </div>

        <Show when={isCreating()}>
          <form
            onSubmit={(e) => void handleSaveSubmit(e)}
            class="mx-1 mb-1.5 space-y-1 rounded-lg border border-th-border bg-th-surface p-1.5"
          >
            <div class="flex items-center gap-1">
              <input
                type="text"
                value={newName()}
                onInput={(e) => setNewName(e.currentTarget.value)}
                placeholder="Enter deck name"
                autofocus
                class="min-w-0 flex-1 rounded border border-th-border bg-th-bg px-2 py-1 text-xs text-th-text outline-none focus:border-th-accent"
              />
              <IconButton
                type="submit"
                variant="primary"
                size="sm"
                disabled={isSaving()}
                active={!isSaving()}
                title="Save"
                label="Save deck"
                icon={<Check class="h-3.5 w-3.5" aria-hidden="true" />}
              />
              <IconButton
                size="sm"
                onClick={() => {
                  setIsCreating(false)
                  setNewName('')
                  setSaveError(null)
                }}
                title="Cancel"
                label="Cancel saving deck"
                icon={<X class="h-3.5 w-3.5" aria-hidden="true" />}
              />
            </div>
            <Show when={saveError()}>
              <p class="px-1 text-2xs text-th-danger-text">{saveError()}</p>
            </Show>
          </form>
        </Show>

        <Show when={props.decks.length > 0}>
          <div class="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain">
            <For each={props.decks}>
              {(deck) => {
                const isIncluded = () => includedSet().has(deck.id)
                const isExcluded = () => excludedSet().has(deck.id)
                const itemId = () => getSidebarDeckItemId(deck.id)
                const isCursorActive = () => props.activeCursorId === itemId()
                return (
                  <button
                    type="button"
                    data-sidebar-focus-id={itemId()}
                    aria-label={
                      isIncluded()
                        ? `Include: ${deck.name}`
                        : isExcluded()
                          ? `Exclude: ${deck.name}`
                          : deck.name
                    }
                    onClick={() => {
                      if (consumeLongPressClick()) return
                      props.onToggleDeck(deck.id)
                    }}
                    {...getTriggerProps(deck)}
                    title="Click to apply/clear, right-click or long-press for menu"
                    class={`flex w-full select-none items-center gap-2 rounded-lg px-3 py-1 text-left text-sm transition-colors ${
                      isIncluded()
                        ? 'bg-th-accent-soft font-medium text-th-accent-text'
                        : isExcluded()
                          ? 'bg-th-danger-soft font-medium text-th-danger-text line-through'
                          : 'text-th-text-muted hover:bg-th-hover-tint hover:text-th-text'
                    } ${isCursorActive() ? 'ring-2 ring-inset ring-th-accent' : ''}`}
                  >
                    {isExcluded() ? (
                      <Ban class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Layers class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span class="truncate">{deck.name}</span>
                  </button>
                )
              }}
            </For>
          </div>
        </Show>
      </div>

      <Show when={contextMenu()}>
        {(menu) => (
          <ContextMenu
            x={menu().x}
            y={menu().y}
            setMenuRef={setMenuRef}
            onClose={closeMenu}
            ariaLabel={`Deck actions for ${menu().target.name}`}
          >
            <MenuItem
              onClick={() => {
                props.onSelectDeck(menu().target.id)
                closeMenu()
              }}
              icon={<Filter class="h-3.5 w-3.5" aria-hidden="true" />}
            >
              <span>Include</span>
            </MenuItem>
            <MenuItem
              onClick={() => {
                props.onExcludeDeck(menu().target.id)
                closeMenu()
              }}
              icon={<Ban class="h-3.5 w-3.5" aria-hidden="true" />}
            >
              <span>Exclude</span>
            </MenuItem>
            <Show when={!props.isReadOnly && props.onMoveDeckOrder}>
              <MenuItem
                disabled={props.decks[0]?.id === menu().target.id}
                onClick={() => {
                  void props.onMoveDeckOrder?.(menu().target.id, 'up')
                  closeMenu()
                }}
                icon={<ArrowUp class="h-3.5 w-3.5" aria-hidden="true" />}
              >
                <span>Move up</span>
              </MenuItem>
              <MenuItem
                disabled={
                  props.decks[props.decks.length - 1]?.id === menu().target.id
                }
                onClick={() => {
                  void props.onMoveDeckOrder?.(menu().target.id, 'down')
                  closeMenu()
                }}
                icon={<ArrowDown class="h-3.5 w-3.5" aria-hidden="true" />}
              >
                <span>Move down</span>
              </MenuItem>
            </Show>
            <Show when={!props.isReadOnly && props.onEditDeck}>
              <MenuItem
                onClick={() => {
                  props.onEditDeck?.(menu().target)
                  closeMenu()
                }}
                icon={<Pencil class="h-3.5 w-3.5" aria-hidden="true" />}
              >
                <span>Edit</span>
              </MenuItem>
            </Show>
            <Show when={!props.isReadOnly}>
              <MenuItem
                variant="danger"
                onClick={() => {
                  setPendingDeleteDeck(menu().target)
                  closeMenu()
                }}
                icon={<Trash2 class="h-3.5 w-3.5" aria-hidden="true" />}
              >
                <span>Delete</span>
              </MenuItem>
            </Show>
          </ContextMenu>
        )}
      </Show>

      <Show when={pendingDeleteDeck()}>
        {(target) => (
          <ConfirmDialog
            title={getLocalizedText(locale(), {
              en: `Delete Deck "${target().name}"?`,
              ja: `Deck「${target().name}」を削除しますか？`,
            })}
            description={
              referencingDecks().length > 0
                ? getLocalizedText(locale(), {
                    en: `This Deck is referenced by other Decks, so it will also be automatically removed from their conditions (${referencingDecks()
                      .map((d) => d.name)
                      .join(' / ')}).`,
                    ja: `この Deck は以下の他 Deck から参照されているため、条件からも自動的に除去されます（${referencingDecks()
                      .map((d) => d.name)
                      .join(' / ')}）。`,
                  })
                : getLocalizedText(locale(), {
                    en: 'Only the saved search filter will be deleted (Cards themselves will not be deleted).',
                    ja: '保存済みの検索条件のみ削除されます（Card 本体は削除されません）。',
                  })
            }
            isSubmitting={isDeleting()}
            onConfirm={() => void handleConfirmDelete()}
            onCancel={() => setPendingDeleteDeck(null)}
          />
        )}
      </Show>
    </Show>
  )
}
