import { createSignal, For, onMount, Show } from 'solid-js'
import { ArrowUpDown, Check, ChevronDown } from 'lucide-solid'
import {
  focusInitialMenuItem,
  handleMenuArrowNavigation,
  useDismissableLayer,
} from '../../hooks'
import type { LayoutMode, NoteSortBy } from '../../types'
import { MENU_SURFACE_CLASS } from '../ui/ContextMenu'

const SORT_OPTIONS: Array<{ value: NoteSortBy; label: string }> = [
  { value: 'custom', label: 'Custom' },
  { value: 'updated_at_desc', label: 'Updated (newest)' },
  { value: 'updated_at_asc', label: 'Updated (oldest)' },
  { value: 'created_at_desc', label: 'Created (newest)' },
  { value: 'created_at_asc', label: 'Created (oldest)' },
]

export interface SortBarHandle {
  toggleSortMenu: () => boolean
}

interface SortSelectMenuProps {
  label: string
  value: NoteSortBy
  onChange: (sort: NoteSortBy) => void
  onHandleReady?: (handle: SortBarHandle) => void
}

function SortSelectMenu(props: SortSelectMenuProps) {
  const [isOpen, setIsOpen] = createSignal(false)
  let containerEl: HTMLDivElement | undefined
  let menuEl: HTMLDivElement | undefined

  useDismissableLayer({
    isOpen,
    onDismiss: () => setIsOpen(false),
    containerRef: () => containerEl,
  })

  const toggleMenu = (): boolean => {
    const next = !isOpen()
    setIsOpen(next)
    if (next) {
      window.requestAnimationFrame(() => {
        focusInitialMenuItem(menuEl)
      })
    }
    return true
  }

  onMount(() => {
    props.onHandleReady?.({
      toggleSortMenu: toggleMenu,
    })
  })

  const currentOption = () =>
    SORT_OPTIONS.find((opt) => opt.value === props.value) ?? SORT_OPTIONS[1]

  return (
    <div ref={containerEl} class="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={isOpen()}
        aria-label={props.label}
        class="inline-flex items-center gap-1.5 rounded-lg border border-th-border bg-th-surface px-2.5 py-1 text-xs font-medium text-th-text transition-colors hover:bg-th-surface-hover"
      >
        <span>{currentOption().label}</span>
        <ChevronDown
          class={`h-3.5 w-3.5 shrink-0 text-th-text-muted transition-transform duration-150 ${
            isOpen() ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      <Show when={isOpen()}>
        <div
          ref={menuEl}
          role="menu"
          tabIndex={-1}
          aria-label={props.label}
          onKeyDown={(e) => {
            handleMenuArrowNavigation(e, menuEl)
          }}
          class={`absolute top-full right-0 z-30 mt-1.5 w-48 ${MENU_SURFACE_CLASS} p-1.5`}
        >
          <div class="space-y-0.5">
            <For each={SORT_OPTIONS}>
              {(opt) => {
                const isSelected = () => opt.value === props.value
                return (
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected()}
                    onClick={() => {
                      props.onChange(opt.value)
                      setIsOpen(false)
                    }}
                    class={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                      isSelected()
                        ? 'bg-th-accent-soft font-semibold text-th-accent-text'
                        : 'text-th-text hover:bg-th-surface-hover'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <Show when={isSelected()}>
                      <Check class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </Show>
                  </button>
                )
              }}
            </For>
          </div>
        </div>
      </Show>
    </div>
  )
}

export interface SortBarProps {
  count: number
  layoutMode: LayoutMode
  sortBy: NoteSortBy
  isReadOnly?: boolean
  onSortByChange: (sort: NoteSortBy) => void
  onOpenSortModal: () => void
  onHandleReady?: (handle: SortBarHandle) => void
}

/**
 * 上部固定バー下に追従表示するカード件数・ソート条件バー。
 * Read-Only モード時は件数のみ表示し、ソート操作 UI は非表示とする。
 */
export function SortBar(props: SortBarProps) {
  const countLabel = () =>
    props.count === 1 ? '1 card' : `${props.count} cards`

  return (
    <div class="border-b border-th-border/60 px-3 py-1.5 md:px-4">
      <div
        class={`flex items-center justify-between gap-2 ${
          props.layoutMode === 'single' ? 'mx-auto max-w-3xl' : ''
        }`}
      >
        <span class="px-1 text-xs font-medium text-th-text-muted">
          {countLabel()}
        </span>

        <Show when={!props.isReadOnly}>
          <div class="flex items-center gap-1.5">
            <SortSelectMenu
              label="Cards sort order"
              value={props.sortBy}
              onChange={props.onSortByChange}
              onHandleReady={props.onHandleReady}
            />
            <button
              type="button"
              disabled={props.count <= 1}
              onClick={() => props.onOpenSortModal()}
              title="Edit sort order"
              aria-label="Edit sort order"
              class="inline-flex items-center justify-center rounded-lg border border-th-border bg-th-surface p-1.5 text-th-text-muted transition-colors hover:bg-th-surface-hover hover:text-th-text disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ArrowUpDown class="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </Show>
      </div>
    </div>
  )
}
