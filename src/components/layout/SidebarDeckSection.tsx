import { createMemo, createSignal, For, Show } from 'solid-js'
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
import { getReferencingDecks } from '../../domain'
import { useContextMenu } from '../../hooks'
import type { Deck } from '../../types'
import { ContextMenu, MenuItem } from '../ui/ContextMenu'
import { ConfirmDialog } from '../modal/ConfirmDialog'

interface SidebarDeckSectionProps {
  decks: Deck[]
  includedDeckIds: string[]
  excludedDeckIds: string[]
  hasActiveFilters: boolean
  isReadOnly: boolean
  onToggleDeck: (deckId: string) => void
  onSelectDeck: (deckId: string) => void
  onExcludeDeck: (deckId: string) => void
  onSaveCurrentAsDeck: (name: string) => Promise<unknown>
  onCreateDeck?: () => void
  onEditDeck?: (deck: Deck) => void
  onMoveDeckOrder?: (deckId: string, direction: 'up' | 'down') => Promise<void>
  onDeleteDeck: (deckId: string) => Promise<void>
}

/**
 * サイドバー上部の「デッキ」一覧および現在条件からのデッキ保存・操作セクション。
 */
export function SidebarDeckSection(props: SidebarDeckSectionProps) {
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

  const handleSaveSubmit = async (e: SubmitEvent) => {
    e.preventDefault()
    if (isSaving()) return
    const trimmed = newName().trim()
    if (!trimmed) {
      setSaveError('デッキ名を入力してください')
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
        err instanceof Error ? err.message : 'デッキの保存に失敗しました',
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
            <span>デッキ</span>
          </div>
          <Show when={!props.isReadOnly && !isCreating()}>
            <div class="flex items-center gap-1">
              <Show
                when={props.hasActiveFilters}
                fallback={
                  <Show when={props.onCreateDeck}>
                    <button
                      type="button"
                      onClick={() => props.onCreateDeck?.()}
                      title="新しいデッキを作成"
                      aria-label="新しいデッキを作成"
                      class="rounded p-1 text-th-text-muted transition-colors hover:bg-black/6 hover:text-th-text dark:hover:bg-th-surface/10"
                    >
                      <Plus class="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </Show>
                }
              >
                <button
                  type="button"
                  onClick={() => {
                    setIsCreating(true)
                    setSaveError(null)
                  }}
                  title="現在の絞り込み条件をデッキに保存"
                  aria-label="現在の絞り込み条件をデッキに保存"
                  class="rounded p-1 text-th-accent-text transition-colors hover:bg-th-accent-soft"
                >
                  <Plus class="h-3.5 w-3.5" aria-hidden="true" />
                </button>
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
                placeholder="デッキ名を入力"
                autofocus
                class="min-w-0 flex-1 rounded border border-th-border bg-th-bg px-2 py-1 text-xs text-th-text outline-none focus:border-th-accent"
              />
              <button
                type="submit"
                disabled={isSaving()}
                title="保存"
                aria-label="デッキを保存"
                class="rounded bg-th-accent p-1 text-th-on-accent hover:bg-th-accent-hover disabled:opacity-50"
              >
                <Check class="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCreating(false)
                  setNewName('')
                  setSaveError(null)
                }}
                title="キャンセル"
                aria-label="デッキ保存をキャンセル"
                class="rounded p-1 text-th-text-muted hover:bg-th-hover-tint"
              >
                <X class="h-3.5 w-3.5" aria-hidden="true" />
              </button>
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
                return (
                  <button
                    type="button"
                    onClick={() => {
                      if (consumeLongPressClick()) return
                      props.onToggleDeck(deck.id)
                    }}
                    {...getTriggerProps(deck)}
                    title="クリックで適用／解除、右クリック・長押しでメニュー"
                    class={`flex w-full select-none items-center gap-2 rounded-lg px-3 py-1 text-left text-sm transition-colors ${
                      isIncluded()
                        ? 'bg-th-accent-soft font-medium text-th-accent-text'
                        : isExcluded()
                          ? 'bg-th-danger-soft font-medium text-th-danger-text line-through'
                          : 'text-th-text-muted hover:bg-black/6 hover:text-th-text dark:hover:bg-white/8'
                    }`}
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
            ariaLabel={`${menu().target.name}のデッキ操作`}
          >
            <MenuItem
              onClick={() => {
                props.onSelectDeck(menu().target.id)
                closeMenu()
              }}
              icon={
                <Filter
                  class="h-3.5 w-3.5 text-th-accent"
                  aria-hidden="true"
                />
              }
            >
              <span>絞り込む</span>
            </MenuItem>
            <MenuItem
              variant="danger"
              onClick={() => {
                props.onExcludeDeck(menu().target.id)
                closeMenu()
              }}
              icon={<Ban class="h-3.5 w-3.5" aria-hidden="true" />}
            >
              <span>除外する</span>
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
                <span>上へ移動</span>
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
                <span>下へ移動</span>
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
                <span>編集</span>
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
                <span>削除</span>
              </MenuItem>
            </Show>
          </ContextMenu>
        )}
      </Show>

      <Show when={pendingDeleteDeck()}>
        {(target) => (
          <ConfirmDialog
            title={`デッキ「${target().name}」を削除しますか？`}
            description={
              referencingDecks().length > 0
                ? `このデッキは以下の他デッキから参照されているため、条件からも自動的に除去されます（${referencingDecks()
                    .map((d) => d.name)
                    .join(' / ')}）。`
                : '保存済みの検索条件のみ削除されます（付箋本体は削除されません）。'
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
