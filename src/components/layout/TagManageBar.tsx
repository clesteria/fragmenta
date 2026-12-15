import { createSignal, Show } from 'solid-js'
import { CheckSquare, Pencil, Pin, PinOff, Trash2 } from 'lucide-solid'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { ConfirmDialog } from '../modal/ConfirmDialog'

interface TagManageBarProps {
  locale?: Locale
  selectedCount: number
  totalCount: number
  selectedTagNames: string[]
  allSelectedPinned: boolean
  isExiting?: boolean
  onToggleSelectAll: () => void
  onRename: (tagName: string) => void
  onBulkPin: (pinned: boolean) => Promise<void>
  onBulkDelete: (tagNames: string[]) => Promise<void>
}

/**
 * タグ整理モード中に画面下部へ表示するフローティング操作バー。
 */
export function TagManageBar(props: TagManageBarProps) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const [isConfirmingDelete, setIsConfirmingDelete] = createSignal(false)
  const [isSubmitting, setIsSubmitting] = createSignal(false)

  const allSelected = () =>
    props.totalCount > 0 && props.selectedCount === props.totalCount

  const handleTogglePin = async () => {
    if (props.selectedCount === 0 || isSubmitting()) return
    setIsSubmitting(true)
    try {
      await props.onBulkPin(!props.allSelectedPinned)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (props.selectedCount === 0 || isSubmitting()) return
    setIsSubmitting(true)
    try {
      await props.onBulkDelete(props.selectedTagNames)
      setIsConfirmingDelete(false)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <div
        class={`fixed bottom-4 left-1/2 z-50 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center justify-center gap-1 rounded-2xl border border-th-accent/70 bg-th-dock-bg px-2.5 py-2 text-xs text-th-dock-text shadow-2xl ring-1 ring-th-dock-border backdrop-blur-md sm:gap-2 sm:px-3.5 md:gap-2.5 md:px-4.5 md:py-2.5 md:text-sm ${
          props.isExiting
            ? 'animate-floating-exit pointer-events-none'
            : 'animate-floating-enter'
        }`}
      >
        <button
          type="button"
          disabled={isSubmitting() || props.totalCount === 0}
          onClick={() => props.onToggleSelectAll()}
          class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-th-dock-text transition-[background-color,color,transform] duration-150 hover:bg-th-dock-hover hover:text-th-dock-text enabled:active:scale-95 disabled:opacity-45 sm:px-2.5 sm:py-1.5 md:gap-1.5 md:px-3 md:text-13"
        >
          <CheckSquare class="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
          <span>{allSelected() ? 'Deselect all' : 'Select all'}</span>
        </button>

        <button
          type="button"
          disabled={props.selectedCount !== 1 || isSubmitting()}
          onClick={() => {
            const target = props.selectedTagNames[0]
            if (target) props.onRename(target)
          }}
          class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-th-dock-text transition-[background-color,color,transform] duration-150 hover:bg-th-dock-hover hover:text-th-dock-text enabled:active:scale-95 disabled:opacity-45 sm:px-2.5 sm:py-1.5 md:gap-1.5 md:px-3 md:text-13"
        >
          <Pencil class="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
          <span>Rename</span>
        </button>

        <button
          type="button"
          disabled={props.selectedCount === 0 || isSubmitting()}
          onClick={() => void handleTogglePin()}
          class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-th-dock-text transition-[background-color,color,transform] duration-150 hover:bg-th-dock-hover hover:text-th-dock-text enabled:active:scale-95 disabled:opacity-45 sm:px-2.5 sm:py-1.5 md:gap-1.5 md:px-3 md:text-13"
        >
          {props.allSelectedPinned ? (
            <>
              <PinOff class="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
              <span>Unpin</span>
            </>
          ) : (
            <>
              <Pin class="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
              <span>Pin</span>
            </>
          )}
        </button>

        <button
          type="button"
          disabled={props.selectedCount === 0 || isSubmitting()}
          onClick={() => setIsConfirmingDelete(true)}
          class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-th-danger transition-[background-color,transform] duration-150 hover:bg-th-danger/20 enabled:active:scale-95 disabled:opacity-45 sm:px-2.5 sm:py-1.5 md:gap-1.5 md:px-3 md:text-13"
        >
          <Trash2 class="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
          <span>Delete</span>
        </button>
      </div>

      <Show when={isConfirmingDelete()}>
        <ConfirmDialog
          title={
            props.selectedCount === 1
              ? getLocalizedText(locale(), {
                  en: `Delete Tag "${props.selectedTagNames[0]}"?`,
                  ja: `Tag「${props.selectedTagNames[0]}」を削除しますか？`,
                })
              : getLocalizedText(locale(), {
                  en: `Delete ${props.selectedCount} selected Tags?`,
                  ja: `選択した ${props.selectedCount} 件の Tag を削除しますか？`,
                })
          }
          description={getLocalizedText(locale(), {
            en: 'The target Tags will be removed from all Cards (Cards themselves will not be deleted).',
            ja: 'すべての Card から対象 Tag が除去されます（Card 本体は削除されません）。',
          })}
          isSubmitting={isSubmitting()}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => {
            if (!isSubmitting()) setIsConfirmingDelete(false)
          }}
        />
      </Show>
    </>
  )
}
