import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  Show,
} from 'solid-js'
import { Portal } from '@solidjs/web'
import { Check, ChevronDown } from '@lucide/solid'
import { useDismissableLayer } from '../../hooks'
import { MENU_SURFACE_CLASS } from './ContextMenu'
import { FIELD_INPUT_CLASS } from './FieldInput'
import {
  computeSelectPopupPosition,
  getInitialSelectOptionIndex,
  getNextSelectOptionIndex,
  type SelectFieldOption,
  type SelectPopupPosition,
} from './selectFieldUtils'

export type { SelectFieldOption }

export interface SelectFieldProps<T extends string = string> {
  id?: string
  value: T
  options: readonly SelectFieldOption<T>[]
  onChange: (value: T) => void
  disabled?: boolean
  placeholder?: string
  ariaLabel?: string
  class?: string
}

/**
 * WAI-ARIA Select-Only Combobox パターンに準拠した共通ドロップダウン選択コンポーネント。
 * モーダル等のスクロールコンテナ内でも見切れないよう document.body 直下へ Portal 描画する。
 */
export function SelectField<T extends string = string>(
  props: SelectFieldProps<T>,
) {
  const listboxId = createUniqueId()
  const [isOpen, setIsOpen] = createSignal(false)
  const [highlightedIndex, setHighlightedIndex] = createSignal(-1)
  const [position, setPosition] = createSignal<SelectPopupPosition>({
    placement: 'bottom',
    top: 0,
    left: 0,
    width: 160,
    maxHeight: 240,
  })

  let triggerEl: HTMLButtonElement | undefined
  let listboxEl: HTMLDivElement | undefined

  const selectedIndex = createMemo(() =>
    props.options.findIndex((opt) => opt.value === props.value),
  )
  const selectedOption = createMemo(() => {
    const idx = selectedIndex()
    return idx >= 0 ? props.options[idx] : undefined
  })

  const optionId = (index: number) => `${listboxId}-opt-${index}`

  const updatePosition = () => {
    if (!triggerEl) return
    const rect = triggerEl.getBoundingClientRect()
    const measuredHeight =
      listboxEl && listboxEl.scrollHeight > 0
        ? Math.min(listboxEl.scrollHeight + 2, 280)
        : Math.min(props.options.length * 36 + 14, 280)
    setPosition(
      computeSelectPopupPosition(
        rect,
        measuredHeight,
        window.innerWidth,
        window.innerHeight,
      ),
    )
  }

  const closePopup = (restoreFocus: boolean) => {
    setIsOpen(false)
    if (restoreFocus) {
      triggerEl?.focus()
    }
  }

  const openPopup = (mode: 'selected' | 'first' | 'last' = 'selected') => {
    if (props.disabled || props.options.length === 0) return
    const nextIndex = getInitialSelectOptionIndex(
      props.options,
      selectedIndex(),
      mode,
    )
    if (nextIndex < 0) return
    setHighlightedIndex(nextIndex)
    setIsOpen(true)
    updatePosition()
  }

  const selectOptionAt = (index: number) => {
    const opt = props.options[index]
    if (!opt || opt.disabled) return
    props.onChange(opt.value)
    closePopup(true)
  }

  const scrollHighlightedIntoView = (index: number) => {
    if (!listboxEl || index < 0) return
    const target = listboxEl.querySelector<HTMLElement>(
      `[id="${optionId(index)}"]`,
    )
    target?.scrollIntoView({ block: 'nearest' })
  }

  useDismissableLayer({
    isOpen,
    onDismiss: () => closePopup(false),
    onEscape: () => closePopup(true),
    containerRef: () => listboxEl,
    ignoreRefs: () => [triggerEl],
  })

  createEffect(
    () => isOpen(),
    (open) => {
      if (!open) return

      const rafId = window.requestAnimationFrame(() => {
        updatePosition()
        scrollHighlightedIntoView(highlightedIndex())
      })

      const handleReposition = () => {
        updatePosition()
      }

      window.addEventListener('resize', handleReposition)
      window.addEventListener('scroll', handleReposition, true)

      return () => {
        window.cancelAnimationFrame(rafId)
        window.removeEventListener('resize', handleReposition)
        window.removeEventListener('scroll', handleReposition, true)
      }
    },
  )

  createEffect(
    () => props.disabled ?? false,
    (disabled) => {
      if (disabled && isOpen()) {
        closePopup(false)
      }
    },
  )

  const handleTriggerKeyDown = (e: KeyboardEvent) => {
    if (props.disabled) return

    if (!isOpen()) {
      if (
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp' ||
        e.key === 'Enter' ||
        e.key === ' '
      ) {
        e.preventDefault()
        openPopup('selected')
      } else if (e.key === 'Home') {
        e.preventDefault()
        openPopup('first')
      } else if (e.key === 'End') {
        e.preventDefault()
        openPopup('last')
      }
      return
    }

    if (e.key === 'Tab') {
      closePopup(false)
      return
    }

    const nextIdx = getNextSelectOptionIndex(
      highlightedIndex(),
      props.options,
      e.key,
    )
    if (nextIdx !== null) {
      e.preventDefault()
      setHighlightedIndex(nextIdx)
      scrollHighlightedIntoView(nextIdx)
      return
    }

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      selectOptionAt(highlightedIndex())
    }
  }

  return (
    <>
      <button
        ref={(el) => {
          triggerEl = el
        }}
        id={props.id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen() ? 'true' : 'false'}
        aria-controls={isOpen() ? listboxId : undefined}
        aria-activedescendant={
          isOpen() && highlightedIndex() >= 0
            ? optionId(highlightedIndex())
            : undefined
        }
        aria-label={props.ariaLabel}
        disabled={props.disabled ?? false}
        onClick={() => {
          if (isOpen()) {
            closePopup(true)
          } else {
            openPopup('selected')
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        class={`${FIELD_INPUT_CLASS} flex items-center justify-between gap-2 text-left disabled:opacity-50 ${props.class ?? ''}`.trim()}
      >
        <span
          class={
            selectedOption()
              ? 'min-w-0 flex-1 truncate'
              : 'min-w-0 flex-1 truncate text-th-text-subtle'
          }
        >
          {selectedOption()?.label ?? props.placeholder ?? ''}
        </span>
        <ChevronDown
          class={
            isOpen()
              ? 'h-4 w-4 shrink-0 rotate-180 text-th-text-muted transition-transform duration-150'
              : 'h-4 w-4 shrink-0 text-th-text-muted transition-transform duration-150'
          }
          aria-hidden="true"
        />
      </button>

      <Show when={isOpen()}>
        <Portal mount={document.body}>
          <div
            ref={(el) => {
              listboxEl = el
            }}
            id={listboxId}
            role="listbox"
            style={{
              top: `${position().top}px`,
              left: `${position().left}px`,
              width: `${position().width}px`,
              'max-height': `${position().maxHeight}px`,
            }}
            class={`fixed z-[80] overflow-y-auto ${MENU_SURFACE_CLASS}`}
          >
            <For each={props.options}>
              {(opt, index) => {
                const isSelected = () => opt.value === props.value
                const isHighlighted = () => index() === highlightedIndex()
                return (
                  <button
                    id={optionId(index())}
                    type="button"
                    role="option"
                    aria-selected={isSelected() ? 'true' : 'false'}
                    disabled={opt.disabled ?? false}
                    tabindex={-1}
                    onMouseEnter={() => {
                      if (!opt.disabled) setHighlightedIndex(index())
                    }}
                    onMouseDown={(e) => {
                      e.preventDefault()
                    }}
                    onClick={() => selectOptionAt(index())}
                    class={[
                      'flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-13 transition-colors disabled:opacity-45',
                      isSelected()
                        ? isHighlighted()
                          ? 'bg-th-accent-soft font-semibold text-th-accent-text'
                          : 'bg-th-accent-soft/75 font-semibold text-th-accent-text'
                        : isHighlighted()
                          ? 'bg-th-surface-hover text-th-text'
                          : 'text-th-text hover:bg-th-surface-hover',
                    ]}
                  >
                    <span class="min-w-0 flex-1 truncate">{opt.label}</span>
                    <Show when={isSelected()}>
                      <Check class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </Show>
                  </button>
                )
              }}
            </For>
          </div>
        </Portal>
      </Show>
    </>
  )
}
