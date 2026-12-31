import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  onSettled,
  Show,
} from 'solid-js'
import { Check, Search } from '@lucide/solid'
import type { DisplayFontSlot } from '../../domain/displayFonts'
import { FieldInput } from '../ui/FieldInput'
import {
  buildFontPickerCandidates,
  getInitialFontPickerIndex,
  getNextFontPickerIndex,
  isImeComposingKeyEvent,
  shouldResyncFontPickerHighlight,
} from './fontPickerUtils'

export interface FontPickerProps {
  slot: DisplayFontSlot
  slotLabel: string
  families: readonly string[]
  selectedValue: string | null
  isLoading?: boolean
  loadError?: string | null
  onSelect: (value: string | null) => void
  onHighlightChange?: (value: string | null | undefined) => void
}

/**
 * フォント設定モーダル下部に常設する検索付きフォントリスト（VS Code 方式）。
 * フォーカスは検索入力欄に留めたまま、部分一致絞り込み・上下キー移動・ホバー・Enter / クリック確定を行う。
 * 単段 Esc の閉鎖制御は親の `FontSettingsModal` 側が担う。
 */
export function FontPicker(props: FontPickerProps) {
  const listboxId = createUniqueId()
  const [query, setQuery] = createSignal('')
  const [highlightedIndex, setHighlightedIndex] = createSignal(0)

  let inputEl: HTMLInputElement | undefined
  let listboxEl: HTMLDivElement | undefined
  let hasUserInteracted = false
  let prevSlot: DisplayFontSlot | undefined
  let prevIsLoading: boolean | undefined

  const candidates = createMemo(() =>
    buildFontPickerCandidates(props.families, query()),
  )
  const hasCandidates = () => candidates().length > 0

  const optionId = (index: number) => `${listboxId}-opt-${index}`

  const activeOptionId = createMemo(() => {
    const idx = highlightedIndex()
    const list = candidates()
    if (idx < 0 || idx >= list.length) return undefined
    return optionId(idx)
  })

  const scrollHighlightedIntoView = (index: number) => {
    if (!listboxEl || index < 0) return
    const target = listboxEl.querySelector<HTMLElement>(
      `[id="${optionId(index)}"]`,
    )
    target?.scrollIntoView({ block: 'nearest' })
  }

  const syncHighlightToSelected = () => {
    const nextCandidates = buildFontPickerCandidates(props.families, query())
    const nextIdx = getInitialFontPickerIndex(
      nextCandidates,
      props.selectedValue,
    )
    setHighlightedIndex(nextIdx)
    queueMicrotask(() => {
      scrollHighlightedIntoView(nextIdx)
    })
  }

  onSettled(() => {
    prevSlot = props.slot
    prevIsLoading = props.isLoading
    syncHighlightToSelected()
    inputEl?.focus()
  })

  // タブ切替時は検索クエリと操作済みフラグをリセットし、切替先区分の現在設定値へ追従する
  createEffect(
    () => props.slot,
    (slot) => {
      if (prevSlot === undefined || prevSlot === slot) return
      prevSlot = slot
      hasUserInteracted = false
      setQuery('')
      const nextCandidates = buildFontPickerCandidates(props.families, '')
      const nextIdx = getInitialFontPickerIndex(
        nextCandidates,
        props.selectedValue,
      )
      setHighlightedIndex(nextIdx)
      queueMicrotask(() => {
        scrollHighlightedIntoView(nextIdx)
      })
    },
  )

  // OS フォント一覧の非同期ロード完了時点で未操作なら、現在設定値へハイライトとスクロールを再同期する
  createEffect(
    () => ({ isLoading: props.isLoading, families: props.families }),
    ({ isLoading }) => {
      const wasLoading = prevIsLoading
      prevIsLoading = isLoading
      if (
        shouldResyncFontPickerHighlight(
          wasLoading,
          isLoading,
          hasUserInteracted,
        )
      ) {
        syncHighlightToSelected()
      }
    },
  )

  // 候補件数の変化（0 件 ↔ 1 件以上含む）に応じてハイライト位置を正規化する
  createEffect(
    () => candidates().length,
    (length) => {
      if (length === 0) {
        setHighlightedIndex(-1)
        return
      }
      setHighlightedIndex((prev) => (prev >= 0 && prev < length ? prev : 0))
    },
  )

  // 現在のハイライト候補を親の仮プレビューへ通知する（0 件時は undefined）
  createEffect(
    () => {
      const idx = highlightedIndex()
      const list = candidates()
      if (idx < 0 || idx >= list.length) return undefined
      return list[idx].value
    },
    (value) => {
      props.onHighlightChange?.(value)
    },
  )

  const handleInputKeyDown = (e: KeyboardEvent) => {
    // IME 変換中の Enter / Esc / 矢印キーは無視する（stopPropagation は付けない）
    if (isImeComposingKeyEvent(e)) return

    const list = candidates()
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (list.length === 0) return
      e.preventDefault()
      hasUserInteracted = true
      const nextIdx = getNextFontPickerIndex(
        highlightedIndex(),
        list.length,
        e.key,
      )
      if (nextIdx === null) return
      setHighlightedIndex(nextIdx)
      scrollHighlightedIntoView(nextIdx)
      return
    }

    if (e.key === 'Enter') {
      if (list.length === 0) return
      const idx = highlightedIndex()
      if (idx < 0 || idx >= list.length) return
      e.preventDefault()
      props.onSelect(list[idx].value)
    }
  }

  return (
    <div class="flex min-h-0 flex-1 flex-col gap-3">
      <div class="shrink-0">
        <div class="relative">
          <Search
            class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-th-text-subtle"
            aria-hidden="true"
          />
          <FieldInput
            ref={(el) => {
              inputEl = el
            }}
            type="text"
            role="combobox"
            aria-expanded={hasCandidates() ? 'true' : 'false'}
            aria-controls={hasCandidates() ? listboxId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId()}
            aria-label={`Search ${props.slotLabel}`}
            placeholder="Search fonts..."
            value={query()}
            onInput={(e) => {
              hasUserInteracted = true
              const nextQuery = e.currentTarget.value
              setQuery(nextQuery)
              const nextCandidates = buildFontPickerCandidates(
                props.families,
                nextQuery,
              )
              setHighlightedIndex(nextCandidates.length > 0 ? 0 : -1)
            }}
            onKeyDown={handleInputKeyDown}
            class="pl-8"
          />
        </div>
        <Show when={props.isLoading}>
          <p class="mt-2 text-2xs text-th-text-muted">
            Loading system fonts...
          </p>
        </Show>
        <Show when={!props.isLoading && props.loadError}>
          {(errorMessage) => (
            <p role="alert" class="mt-2 text-2xs text-th-danger-text">
              {errorMessage()}
            </p>
          )}
        </Show>
      </div>

      {/* 検索件数（0 件〜全件）でモーダル縦幅が変わらないよう、スクロール窓の高さを固定する */}
      <Show
        when={hasCandidates()}
        fallback={
          <div class="flex h-72 min-h-0 items-center justify-center rounded-lg border border-th-border bg-th-bg px-4 text-xs text-th-text-muted">
            No matching fonts
          </div>
        }
      >
        <div
          ref={(el) => {
            listboxEl = el
          }}
          id={listboxId}
          role="listbox"
          aria-label={`${props.slotLabel} options`}
          class="h-72 min-h-0 overflow-y-auto rounded-lg border border-th-border bg-th-bg py-1"
        >
          <For each={candidates()}>
            {(candidate, index) => {
              const isSelected = () => candidate.value === props.selectedValue
              const isActive = () => index() === highlightedIndex()
              return (
                <button
                  id={optionId(index())}
                  type="button"
                  role="option"
                  aria-selected={isSelected() ? 'true' : 'false'}
                  data-active={isActive() ? 'true' : 'false'}
                  tabindex={-1}
                  onMouseEnter={() => {
                    hasUserInteracted = true
                    setHighlightedIndex(index())
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault()
                  }}
                  onClick={() => props.onSelect(candidate.value)}
                  class={[
                    'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors',
                    isSelected()
                      ? isActive()
                        ? 'bg-th-accent-soft font-semibold text-th-accent-text'
                        : 'bg-th-accent-soft/75 font-semibold text-th-accent-text'
                      : isActive()
                        ? 'bg-th-surface-hover text-th-text'
                        : 'text-th-text hover:bg-th-surface-hover',
                  ]}
                >
                  <span class="min-w-0 flex-1 truncate">{candidate.label}</span>
                  <Show when={isSelected()}>
                    <Check class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </Show>
                </button>
              )
            }}
          </For>
        </div>
      </Show>
    </div>
  )
}
