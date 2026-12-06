import {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import {
  BrushCleaning,
  CornerDownLeft,
  Maximize2,
  Minus,
  Palette,
  Pin,
  PinOff,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { useDismissableLayer } from '../../hooks'
import type { Note, NoteColor, Tag } from '../../types'
import { ConfirmDialog } from '../modal/ConfirmDialog'
import { NOTE_COLORS } from '../noteColors'
import { KeyHintBadge } from '../ui/KeyHintBadge'
import {
  SUB_FAB_CLASS,
  SingleNoteActionFabs,
} from '../ui/SingleNoteActionFabs'
import { TagIcon } from '../ui/TagIcon'

type ActivePopover = 'addTag' | 'removeTag' | 'color' | null

interface BulkActionBarProps {
  selectedCount: number
  singleSelectedNote: Note | null
  allSelectedPinned: boolean
  allTags: Tag[]
  selectedNotesTags: Tag[]
  hasBottomToast?: boolean
  isExiting?: boolean
  onClearSelection: () => void
  onEditNote?: (note: Note) => void
  onOpenFocus?: (note: Note) => void
  onCreateLinkedNote?: (note: Note) => void
  onCopyNote?: (note: Note) => void
  onAddTag: (tagName: string) => Promise<void>
  onRemoveTag: (tagName: string) => Promise<void>
  onUpdateColor: (color: NoteColor) => Promise<void>
  onUpdatePinned: (isPinned: boolean) => Promise<void>
  onDeleteSelected: () => Promise<void>
}

export interface BulkActionBarHandle {
  /** 表示中のアクションを上から 0 始まりインデックスで実行する */
  triggerActionByIndex: (index: number) => boolean
}

/**
 * 袋文字（縁取り）付きのプラス／マイナスバッジを右下に重ねる。
 */
function OutlinedActionBadge({
  mode,
  isActive = false,
}: {
  mode: 'add' | 'remove'
  isActive?: boolean
}) {
  const Icon = mode === 'add' ? Plus : Minus
  const outlineClass = isActive
    ? 'text-[var(--th-accent)]'
    : 'text-[var(--th-surface)] transition-colors duration-150 group-hover:text-[var(--th-surface-hover)]'

  return (
    <span className="pointer-events-none absolute -right-1 -bottom-1 inline-flex h-3 w-3 items-center justify-center">
      <Icon
        className={`absolute inset-0 h-3 w-3 stroke-[7] ${outlineClass}`}
        aria-hidden="true"
      />
      <Icon className="relative h-3 w-3 stroke-[2.75]" aria-hidden="true" />
    </span>
  )
}

function TagActionIcon({
  mode,
  isActive = false,
}: {
  mode: 'add' | 'remove'
  isActive?: boolean
}) {
  return (
    <span
      className="relative inline-flex h-5 w-5 items-center justify-center"
      aria-hidden="true"
    >
      <TagIcon className="h-4.5 w-4.5" />
      <OutlinedActionBadge mode={mode} isActive={isActive} />
    </span>
  )
}

/**
 * 付箋選択時に右下へ表示する丸アイコン FAB 群（1件時は編集FAB＋単体操作、2件以上時は一括操作）。
 */
export const BulkActionBar = forwardRef<BulkActionBarHandle, BulkActionBarProps>(
  function BulkActionBar(
    {
      selectedCount,
      singleSelectedNote,
      allSelectedPinned,
      allTags,
      selectedNotesTags,
      hasBottomToast = false,
      isExiting = false,
      onClearSelection,
      onEditNote,
      onOpenFocus,
      onCreateLinkedNote,
      onCopyNote,
      onAddTag,
      onRemoveTag,
      onUpdateColor,
      onUpdatePinned,
      onDeleteSelected,
    },
    ref,
  ) {
    const [activePopover, setActivePopover] = useState<ActivePopover>(null)
    const [tagInput, setTagInput] = useState('')
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const popoverContainerRef = useRef<HTMLDivElement>(null)
    const actionHandlersRef = useRef<Array<() => void>>([])

    useDismissableLayer({
      isOpen: activePopover !== null,
      onDismiss: () => setActivePopover(null),
      containerRef: popoverContainerRef,
    })

    useImperativeHandle(
      ref,
      () => ({
        triggerActionByIndex(index: number) {
          if (isSubmitting || isConfirmingDelete || isExiting) return false
          const handler = actionHandlersRef.current[index]
          if (!handler) return false
          handler()
          return true
        },
      }),
      [isSubmitting, isConfirmingDelete, isExiting],
    )

    if (selectedCount === 0) {
      actionHandlersRef.current = []
      return null
    }

    const isSingleSelection = selectedCount === 1 && singleSelectedNote !== null
    const actionHandlers: Array<() => void> = []
    const registerAction = (handler: () => void): string => {
      actionHandlers.push(handler)
      return String(actionHandlers.length)
    }
    actionHandlersRef.current = actionHandlers

  const normalizedQuery = tagInput.trim().toLowerCase()
  const tagSuggestions = normalizedQuery
    ? allTags
        .filter((t) => t.name.toLowerCase().includes(normalizedQuery))
        .slice(0, 8)
    : allTags.slice(0, 8)

  const togglePopover = (target: ActivePopover) => {
    setActivePopover((prev) => (prev === target ? null : target))
  }

  const handleAddTagSubmit = async (name: string) => {
    const trimmed = name.trim()
    if (!trimmed || isSubmitting) return
    setIsSubmitting(true)
    try {
      await onAddTag(trimmed)
      setTagInput('')
      setActivePopover(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRemoveTag = async (name: string) => {
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      await onRemoveTag(name)
      setActivePopover(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSelectColor = async (color: NoteColor) => {
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      await onUpdateColor(color)
      setActivePopover(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleTogglePinned = async () => {
    if (isSubmitting) return
    setActivePopover(null)
    setIsSubmitting(true)
    try {
      await onUpdatePinned(!allSelectedPinned)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      await onDeleteSelected()
      setIsConfirmingDelete(false)
      setActivePopover(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <div
        ref={popoverContainerRef}
        className={`absolute right-6 z-30 flex flex-col items-end gap-2 transition-[bottom] duration-200 ${
          hasBottomToast ? 'bottom-20' : 'bottom-6'
        } ${
          isExiting
            ? 'animate-floating-exit pointer-events-none'
            : 'animate-floating-enter'
        }`}
      >
        {/* 単体選択時: フォーカスビュー＋単体操作（連結先作成・本文コピー・ピン・削除・編集） */}
        {isSingleSelection && (() => {
          const linkHint = onCreateLinkedNote
            ? registerAction(() => {
                setActivePopover(null)
                onCreateLinkedNote(singleSelectedNote)
              })
            : undefined
          const copyHint = onCopyNote
            ? registerAction(() => {
                if (!singleSelectedNote.content) return
                setActivePopover(null)
                onCopyNote(singleSelectedNote)
              })
            : undefined
          const pinHint = registerAction(() => void handleTogglePinned())
          const deleteHint = registerAction(() => {
            setActivePopover(null)
            setIsConfirmingDelete(true)
          })

          const focusButton = onOpenFocus ? (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                setActivePopover(null)
                onOpenFocus(singleSelectedNote)
              }}
              title="フォーカスビューを開く (Enter)"
              aria-label="フォーカスビューを開く"
              className={SUB_FAB_CLASS}
            >
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
              <KeyHintBadge
                label={
                  <CornerDownLeft
                    className="h-2.5 w-2.5"
                    strokeWidth={2.5}
                    aria-hidden="true"
                  />
                }
              />
            </button>
          ) : null

          return (
            <SingleNoteActionFabs
              note={singleSelectedNote}
              isSubmitting={isSubmitting}
              topSlot={focusButton}
              hints={{
                link: linkHint,
                copy: copyHint,
                pin: pinHint,
                delete: deleteHint,
                edit: onEditNote ? 'e' : undefined,
              }}
              onBeforeAction={() => setActivePopover(null)}
              onCreateLinkedNote={onCreateLinkedNote}
              onCopyNote={onCopyNote}
              onTogglePin={() => void handleTogglePinned()}
              onRequestDelete={() => setIsConfirmingDelete(true)}
              onEditNote={onEditNote}
            />
          )
        })()}

        {/* 複数選択時: 選択件数バッジ・選択解除・タグ追加・タグ解除・色変更・ピン・一括削除 */}
        {!isSingleSelection && (() => {
          const handleClear = () => {
            setActivePopover(null)
            onClearSelection()
          }
          return (
            <>
              <span className="rounded-full bg-[var(--th-accent)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--th-on-accent)] shadow-md">
                {selectedCount}件
              </span>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleClear}
                title="選択解除 (Esc)"
                aria-label="選択をすべて解除"
                className={SUB_FAB_CLASS}
              >
                <BrushCleaning className="h-4 w-4" aria-hidden="true" />
                <KeyHintBadge label="Esc" />
              </button>
            </>
          )
        })()}

        {/* 複数選択時のみ: タグ追加（ボタン横にポップオーバー展開） */}
        {!isSingleSelection && (() => {
          const addTagHint = registerAction(() => togglePopover('addTag'))
          return (
            <div className="relative">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => togglePopover('addTag')}
                title={`タグを追加 (${addTagHint})`}
                aria-label="タグを追加"
                aria-expanded={activePopover === 'addTag'}
                className={
                  activePopover === 'addTag'
                    ? 'relative flex h-10 w-10 items-center justify-center rounded-full border border-[var(--th-accent)] bg-[var(--th-accent)] text-[var(--th-on-accent)] shadow-lg transition-transform duration-150 active:scale-95'
                    : SUB_FAB_CLASS
                }
              >
                <TagActionIcon
                  mode="add"
                  isActive={activePopover === 'addTag'}
                />
                <KeyHintBadge label={addTagHint} />
              </button>

            {activePopover === 'addTag' && (
              <div className="absolute right-full bottom-0 mr-2.5 w-64 max-w-[calc(100vw-5.5rem)] rounded-xl border border-[var(--th-border)] bg-[var(--th-surface)] p-3 shadow-2xl">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--th-text)]">
                    タグを追加
                  </span>
                  <button
                    type="button"
                    onClick={() => setActivePopover(null)}
                    title="閉じる"
                    aria-label="閉じる"
                    className="rounded p-0.5 text-[var(--th-text-muted)] hover:bg-black/6 hover:text-[var(--th-text)] dark:hover:bg-[var(--th-surface)]/10"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    void handleAddTagSubmit(tagInput)
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    placeholder="タグ名を入力..."
                    autoFocus
                    disabled={isSubmitting}
                    className="min-w-0 flex-1 rounded-lg border border-[var(--th-border)] bg-[var(--th-bg)] px-2.5 py-1 text-base text-[var(--th-text)] focus:border-[var(--th-accent)] focus:outline-none md:text-xs"
                  />
                  <button
                    type="submit"
                    disabled={!tagInput.trim() || isSubmitting}
                    className="rounded-lg bg-[var(--th-accent)] px-2.5 py-1 text-xs font-semibold text-[var(--th-on-accent)] hover:bg-[var(--th-accent-hover)] disabled:opacity-45"
                  >
                    追加
                  </button>
                </form>
                {tagSuggestions.length > 0 && (
                  <div className="mt-2 flex max-h-32 flex-wrap gap-1 overflow-y-auto">
                    {tagSuggestions.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => void handleAddTagSubmit(t.name)}
                        className="rounded-full bg-black/6 px-2 py-0.5 text-[11px] font-medium text-[var(--th-text)] hover:bg-[var(--th-accent-soft)] hover:text-[var(--th-accent-text)] dark:bg-[var(--th-surface)]/8"
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            </div>
          )
        })()}

        {/* 複数選択時のみ: タグ解除（ボタン横にポップオーバー展開） */}
        {!isSingleSelection && (() => {
          const removeTagHint = registerAction(() => togglePopover('removeTag'))
          return (
            <div className="relative">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => togglePopover('removeTag')}
                title={`タグを解除 (${removeTagHint})`}
                aria-label="タグを解除"
                aria-expanded={activePopover === 'removeTag'}
                className={
                  activePopover === 'removeTag'
                    ? 'relative flex h-10 w-10 items-center justify-center rounded-full border border-[var(--th-accent)] bg-[var(--th-accent)] text-[var(--th-on-accent)] shadow-lg transition-transform duration-150 active:scale-95'
                    : SUB_FAB_CLASS
                }
              >
                <TagActionIcon
                  mode="remove"
                  isActive={activePopover === 'removeTag'}
                />
                <KeyHintBadge label={removeTagHint} />
              </button>

            {activePopover === 'removeTag' && (
              <div className="absolute right-full bottom-0 mr-2.5 w-64 max-w-[calc(100vw-5.5rem)] rounded-xl border border-[var(--th-border)] bg-[var(--th-surface)] p-3 shadow-2xl">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--th-text)]">
                    解除するタグを選択
                  </span>
                  <button
                    type="button"
                    onClick={() => setActivePopover(null)}
                    title="閉じる"
                    aria-label="閉じる"
                    className="rounded p-0.5 text-[var(--th-text-muted)] hover:bg-black/6 hover:text-[var(--th-text)] dark:hover:bg-[var(--th-surface)]/10"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                {selectedNotesTags.length === 0 ? (
                  <p className="text-xs text-[var(--th-text-muted)]">
                    選択中の付箋に付与されているタグはありません。
                  </p>
                ) : (
                  <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                    {selectedNotesTags.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => void handleRemoveTag(t.name)}
                        className="inline-flex items-center gap-1 rounded-full bg-black/6 px-2.5 py-0.5 text-xs font-medium text-[var(--th-text)] hover:bg-[var(--th-danger-soft)] hover:text-[var(--th-danger-text)] dark:bg-[var(--th-surface)]/8"
                      >
                        <span>{t.name}</span>
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            </div>
          )
        })()}

        {/* 複数選択時のみ: 色を変更（ボタン横にポップオーバー展開） */}
        {!isSingleSelection && (() => {
          const colorHint = registerAction(() => togglePopover('color'))
          return (
            <div className="relative">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => togglePopover('color')}
                title={`色を変更 (${colorHint})`}
                aria-label="色を変更"
                aria-expanded={activePopover === 'color'}
                className={
                  activePopover === 'color'
                    ? 'relative flex h-10 w-10 items-center justify-center rounded-full border border-[var(--th-accent)] bg-[var(--th-accent)] text-[var(--th-on-accent)] shadow-lg transition-transform duration-150 active:scale-95'
                    : SUB_FAB_CLASS
                }
              >
                <Palette className="h-4 w-4" aria-hidden="true" />
                <KeyHintBadge label={colorHint} />
              </button>

            {activePopover === 'color' && (
              <div className="absolute right-full bottom-0 mr-2.5 max-w-[calc(100vw-5.5rem)] rounded-xl border border-[var(--th-border)] bg-[var(--th-surface)] p-3 shadow-2xl">
                <div className="mb-2 flex items-center justify-between gap-4">
                  <span className="text-xs font-semibold text-[var(--th-text)]">
                    色を変更
                  </span>
                  <button
                    type="button"
                    onClick={() => setActivePopover(null)}
                    title="閉じる"
                    aria-label="閉じる"
                    className="rounded p-0.5 text-[var(--th-text-muted)] hover:bg-black/6 hover:text-[var(--th-text)] dark:hover:bg-[var(--th-surface)]/10"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  {NOTE_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleSelectColor(c.id)}
                      title={c.label}
                      aria-label={c.label}
                      className={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${c.swatchClass}`}
                    />
                  ))}
                </div>
              </div>
            )}
            </div>
          )
        })()}

        {/* 複数選択時のみ: ピン留め / 解除・一括削除 */}
        {!isSingleSelection && (() => {
          const pinHint = registerAction(() => void handleTogglePinned())
          return (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void handleTogglePinned()}
              title={`${allSelectedPinned ? 'ピン解除' : 'ピン留め'} (${pinHint})`}
              aria-label={allSelectedPinned ? 'ピン解除' : 'ピン留め'}
              className={`${SUB_FAB_CLASS} text-[var(--th-warning)]!`}
            >
              {allSelectedPinned ? (
                <PinOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Pin className="h-4 w-4" aria-hidden="true" />
              )}
              <KeyHintBadge label={pinHint} />
            </button>
          )
        })()}

        {!isSingleSelection && (() => {
          const handleDeleteClick = () => {
            setActivePopover(null)
            setIsConfirmingDelete(true)
          }
          const deleteHint = registerAction(handleDeleteClick)
          return (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleDeleteClick}
              title={`一括削除 (${deleteHint})`}
              aria-label="一括削除"
              className={`${SUB_FAB_CLASS} text-[var(--th-danger)]! hover:border-[var(--th-danger)] hover:bg-[var(--th-danger-soft)]!`}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <KeyHintBadge label={deleteHint} />
            </button>
          )
        })()}
      </div>

      {/* 削除確認ダイアログ */}
      {isConfirmingDelete && (
        <ConfirmDialog
          title={
            isSingleSelection
              ? '選択した付箋を削除しますか？'
              : `選択した ${selectedCount} 件の付箋を削除しますか？`
          }
          description="削除した付箋への連結リンクも残存付箋から自動的に解除されます。この操作は取り消せません。"
          isSubmitting={isSubmitting}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => setIsConfirmingDelete(false)}
        />
      )}
    </>
  )
})
