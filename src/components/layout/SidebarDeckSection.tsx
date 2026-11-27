import { useCallback, useEffect, useRef, useState } from 'react'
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
} from 'lucide-react'
import { getReferencingDecks } from '../../domain'
import type { Deck } from '../../types'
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
  onCloseMobile?: () => void
}

/**
 * サイドバー上部の「デッキ」一覧および現在条件からのデッキ保存・操作セクション。
 */
export function SidebarDeckSection({
  decks,
  includedDeckIds,
  excludedDeckIds,
  hasActiveFilters,
  isReadOnly,
  onToggleDeck,
  onSelectDeck,
  onExcludeDeck,
  onSaveCurrentAsDeck,
  onCreateDeck,
  onEditDeck,
  onMoveDeckOrder,
  onDeleteDeck,
  onCloseMobile,
}: SidebarDeckSectionProps) {
  const [isCreating, setIsCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [pendingDeleteDeck, setPendingDeleteDeck] = useState<Deck | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [contextMenu, setContextMenu] = useState<{
    deck: Deck
    x: number
    y: number
  } | null>(null)

  const menuRef = useRef<HTMLDivElement>(null)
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
    if (!contextMenu) return
    const handleMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setContextMenu(null)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu(null)
      }
    }
    document.addEventListener('mousedown', handleMouseDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [contextMenu])

  const shouldRenderSection =
    decks.length > 0 || (!isReadOnly && hasActiveFilters)
  if (!shouldRenderSection) {
    return null
  }

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSaving) return
    const trimmed = newName.trim()
    if (!trimmed) {
      setSaveError('デッキ名を入力してください')
      return
    }
    setIsSaving(true)
    setSaveError(null)
    try {
      await onSaveCurrentAsDeck(trimmed)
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
    if (!pendingDeleteDeck || isDeleting) return
    setIsDeleting(true)
    try {
      await onDeleteDeck(pendingDeleteDeck.id)
      setPendingDeleteDeck(null)
    } finally {
      setIsDeleting(false)
    }
  }

  const referencingDecks = pendingDeleteDeck
    ? getReferencingDecks(decks, pendingDeleteDeck.id)
    : []

  return (
    <>
      <div className="border-b border-[var(--th-border)]/70 px-2 pb-2 pt-1.5">
        <div className="flex items-center justify-between px-2 py-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--th-text-muted)]">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>デッキ</span>
          </div>
          {!isReadOnly && !isCreating && (
            <div className="flex items-center gap-1">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsCreating(true)
                    setSaveError(null)
                  }}
                  title="現在の絞り込み条件をデッキに保存"
                  aria-label="現在の絞り込み条件をデッキに保存"
                  className="rounded p-1 text-[var(--th-accent-text)] transition-colors hover:bg-[var(--th-accent-soft)]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                onCreateDeck && (
                  <button
                    type="button"
                    onClick={onCreateDeck}
                    title="新しいデッキを作成"
                    aria-label="新しいデッキを作成"
                    className="rounded p-1 text-[var(--th-text-muted)] transition-colors hover:bg-black/6 hover:text-[var(--th-text)] dark:hover:bg-[var(--th-surface)]/10"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )
              )}
            </div>
          )}
        </div>

        {isCreating && (
          <form
            onSubmit={(e) => void handleSaveSubmit(e)}
            className="mx-1 mb-1.5 space-y-1 rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] p-1.5"
          >
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="デッキ名を入力"
                autoFocus
                className="min-w-0 flex-1 rounded border border-[var(--th-border)] bg-[var(--th-bg)] px-2 py-1 text-xs text-[var(--th-text)] outline-none focus:border-[var(--th-accent)]"
              />
              <button
                type="submit"
                disabled={isSaving}
                title="保存"
                aria-label="デッキを保存"
                className="rounded bg-[var(--th-accent)] p-1 text-[var(--th-on-accent)] hover:bg-[var(--th-accent-hover)] disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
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
                className="rounded p-1 text-[var(--th-text-muted)] hover:bg-black/6 dark:hover:bg-[var(--th-surface)]/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            {saveError && (
              <p className="px-1 text-[11px] text-[var(--th-danger-text)]">
                {saveError}
              </p>
            )}
          </form>
        )}

        {decks.length > 0 && (
          <div className="max-h-40 space-y-0.5 overflow-y-auto">
            {decks.map((deck) => {
              const isIncluded = includedDeckIds.includes(deck.id)
              const isExcluded = excludedDeckIds.includes(deck.id)
              return (
                <button
                  key={deck.id}
                  type="button"
                  onClick={() => {
                    if (didLongPressRef.current) {
                      didLongPressRef.current = false
                      return
                    }
                    onToggleDeck(deck.id)
                    onCloseMobile?.()
                  }}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return
                    clearLongPress()
                    didLongPressRef.current = false
                    const x = e.clientX
                    const y = e.clientY
                    longPressOriginRef.current = { x, y }
                    longPressTimerRef.current = window.setTimeout(() => {
                      didLongPressRef.current = true
                      longPressTimerRef.current = null
                      longPressOriginRef.current = null
                      setContextMenu({ deck, x, y })
                    }, 450)
                  }}
                  onPointerMove={(e) => {
                    const origin = longPressOriginRef.current
                    if (!origin) return
                    if (
                      Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 8
                    ) {
                      clearLongPress()
                    }
                  }}
                  onPointerUp={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    clearLongPress()
                    setContextMenu({ deck, x: e.clientX, y: e.clientY })
                  }}
                  title="クリックで適用／解除、右クリック・長押しでメニュー"
                  className={`flex w-full select-none items-center gap-2 rounded-lg px-3 py-1 text-left text-sm transition-colors ${
                    isIncluded
                      ? 'bg-[var(--th-accent-soft)] font-medium text-[var(--th-accent-text)]'
                      : isExcluded
                        ? 'bg-[var(--th-danger-soft)] font-medium text-[var(--th-danger-text)] line-through'
                        : 'text-[var(--th-text-muted)] hover:bg-black/5 hover:text-[var(--th-text)]'
                  }`}
                >
                  {isExcluded ? (
                    <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Layers
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate">{deck.name}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {contextMenu && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={`${contextMenu.deck.name}のデッキ操作`}
          style={{
            left: Math.min(contextMenu.x, Math.max(8, window.innerWidth - 160)),
            top: Math.min(contextMenu.y, Math.max(8, window.innerHeight - 160)),
          }}
          className="fixed z-50 min-w-[144px] rounded-xl border border-[var(--th-border)] bg-[var(--th-surface)] py-1 shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onSelectDeck(contextMenu.deck.id)
              setContextMenu(null)
              onCloseMobile?.()
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[var(--th-text)] hover:bg-[var(--th-accent-soft)]"
          >
            <Filter
              className="h-3.5 w-3.5 text-[var(--th-accent)]"
              aria-hidden="true"
            />
            <span>絞り込む</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onExcludeDeck(contextMenu.deck.id)
              setContextMenu(null)
              onCloseMobile?.()
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[var(--th-danger-text)] hover:bg-[var(--th-danger-soft)]"
          >
            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
            <span>除外する</span>
          </button>
          {!isReadOnly && onMoveDeckOrder && (
            <>
              <button
                type="button"
                role="menuitem"
                disabled={decks[0]?.id === contextMenu.deck.id}
                onClick={() => {
                  void onMoveDeckOrder(contextMenu.deck.id, 'up')
                  setContextMenu(null)
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[var(--th-text)] hover:bg-black/5 disabled:opacity-40 dark:hover:bg-[var(--th-surface)]/10"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>上へ移動</span>
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={decks[decks.length - 1]?.id === contextMenu.deck.id}
                onClick={() => {
                  void onMoveDeckOrder(contextMenu.deck.id, 'down')
                  setContextMenu(null)
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[var(--th-text)] hover:bg-black/5 disabled:opacity-40 dark:hover:bg-[var(--th-surface)]/10"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>下へ移動</span>
              </button>
            </>
          )}
          {!isReadOnly && onEditDeck && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onEditDeck(contextMenu.deck)
                setContextMenu(null)
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[var(--th-text)] hover:bg-black/5 dark:hover:bg-[var(--th-surface)]/10"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>編集</span>
            </button>
          )}
          {!isReadOnly && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setPendingDeleteDeck(contextMenu.deck)
                setContextMenu(null)
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[var(--th-danger-text)] hover:bg-[var(--th-danger-soft)]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>削除</span>
            </button>
          )}
        </div>
      )}

      {pendingDeleteDeck && (
        <ConfirmDialog
          title={`デッキ「${pendingDeleteDeck.name}」を削除しますか？`}
          description={
            referencingDecks.length > 0
              ? `このデッキは以下の他デッキから参照されているため、条件からも自動的に除去されます（${referencingDecks.map((d) => d.name).join(' / ')}）。`
              : '保存済みの検索条件のみ削除されます（付箋本体は削除されません）。'
          }
          isSubmitting={isDeleting}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => setPendingDeleteDeck(null)}
        />
      )}
    </>
  )
}
