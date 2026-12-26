import { For, onCleanup, Show } from 'solid-js'
import { ImageOff, Link2, Pin, RotateCcw } from '@lucide/solid'
import {
  formatNoteDate,
  resolveNoteDateFormat,
  resolveShowNoteDate,
} from '../../domain'
import { useNoteImage } from '../../hooks'
import { installGhostClickGuard } from '../../hooks/ghostClickGuard'
import {
  hasExceededMoveThreshold,
  hasTextSelectionWithin,
  LONG_PRESS_DURATION_MS,
  type Point,
} from '../../hooks/menuUtils'
import type { Note } from '../../types'
import { MarkdownRenderer } from '../MarkdownRenderer'
import { getCardColorClass } from '../cardColors'

const SHOW_NOTE_DATE = resolveShowNoteDate(import.meta.env.VITE_SHOW_NOTE_DATE)
const NOTE_DATE_FORMAT = resolveNoteDateFormat(
  import.meta.env.VITE_NOTE_DATE_FORMAT,
)

interface CardItemProps {
  note: Note
  onClick: (
    note: Note,
    modifiers?: { metaKey?: boolean; ctrlKey?: boolean },
  ) => void
  onLongPress?: (note: Note) => void
  onTagClick?: (tagId: string) => void
  loadImageBlob?: (imageId: string) => Promise<Blob | null>
  onImageClick?: (imageId: string) => void
  isReadOnly?: boolean
  isSelected?: boolean
  isFocused?: boolean
  linkedCount?: number
  isLinked?: boolean
  disableHoverLift?: boolean
  disableInnerTabFocus?: boolean
  allowTextSelection?: boolean
  showNoteDate?: boolean
  noteDateFormat?: string
}

const EMPTY_IMAGE_LOADER = async () => null

export function CardItem(props: CardItemProps) {
  const {
    imageUrl,
    hasError: hasImageError,
    retry: retryImageLoad,
    onImageError,
  } = useNoteImage(
    () => props.note.image_id,
    (id) => (props.loadImageBlob ?? EMPTY_IMAGE_LOADER)(id),
  )

  const isReadOnly = () => props.isReadOnly ?? false
  const isSelected = () => props.isSelected ?? false
  const isFocused = () => props.isFocused ?? false
  const linkedCount = () => props.linkedCount ?? 0
  const isLinked = () => props.isLinked ?? false
  const disableHoverLift = () => props.disableHoverLift ?? false
  const disableInnerTabFocus = () => props.disableInnerTabFocus ?? false
  const allowTextSelection = () => props.allowTextSelection ?? false
  const innerTabIndex = () => (disableInnerTabFocus() ? -1 : undefined)

  const effectiveShowNoteDate = () => props.showNoteDate ?? SHOW_NOTE_DATE
  const effectiveNoteDateFormat = () => props.noteDateFormat ?? NOTE_DATE_FORMAT
  const formattedCreatedAt = () =>
    effectiveShowNoteDate()
      ? formatNoteDate(props.note.created_at, effectiveNoteDateFormat())
      : ''
  const hasDateRow = () => formattedCreatedAt().length > 0
  const isStacked = () => linkedCount() > 0
  const hasLinkedNotes = () => isStacked() || isLinked()
  const hasMetadataRow = () =>
    hasLinkedNotes() || props.note.is_pinned || props.note.tags.length > 0

  let longPressTimer: number | null = null
  let longPressOrigin: Point | null = null
  let didLongPress = false
  let releaseLongPressGuard: ((installGhostGuard: boolean) => void) | null =
    null
  let releaseGhostClickGuard: (() => void) | null = null

  const clearLongPress = () => {
    if (longPressTimer !== null) {
      window.clearTimeout(longPressTimer)
      longPressTimer = null
    }
    longPressOrigin = null
  }

  const installActiveLongPressGuard = () => {
    releaseLongPressGuard?.(false)
    releaseGhostClickGuard?.()
    releaseGhostClickGuard = null

    document.body.classList.add('select-none', 'touch-callout-none')

    const suppressEvent = (e: Event) => {
      e.preventDefault()
      e.stopPropagation()
      if (
        'stopImmediatePropagation' in e &&
        typeof e.stopImmediatePropagation === 'function'
      ) {
        e.stopImmediatePropagation()
      }
    }

    const cleanup = (installGhostGuard: boolean, trackGhostGuard = true) => {
      document.body.classList.remove('select-none', 'touch-callout-none')
      window.removeEventListener('selectstart', suppressEvent, {
        capture: true,
      })
      window.removeEventListener('click', suppressEvent, { capture: true })
      window.removeEventListener('contextmenu', suppressEvent, {
        capture: true,
      })
      window.removeEventListener('pointerup', handleRelease, { capture: true })
      window.removeEventListener('pointercancel', handleRelease, {
        capture: true,
      })
      window.removeEventListener('touchend', handleRelease, { capture: true })
      window.removeEventListener('touchcancel', handleRelease, {
        capture: true,
      })
      window.removeEventListener('blur', handleRelease)
      releaseLongPressGuard = null
      if (installGhostGuard) {
        const releaseGhost = installGhostClickGuard(window)
        if (trackGhostGuard) {
          releaseGhostClickGuard = releaseGhost
        }
      }
    }

    const handleRelease = () => {
      cleanup(true, true)
    }

    window.addEventListener('selectstart', suppressEvent, { capture: true })
    window.addEventListener('click', suppressEvent, { capture: true })
    window.addEventListener('contextmenu', suppressEvent, { capture: true })
    window.addEventListener('pointerup', handleRelease, { capture: true })
    window.addEventListener('pointercancel', handleRelease, { capture: true })
    window.addEventListener('touchend', handleRelease, { capture: true })
    window.addEventListener('touchcancel', handleRelease, { capture: true })
    window.addEventListener('blur', handleRelease)

    // アンマウント時に長押し保持中だった場合も、window 側の自動解除に委ねて合成 click を抑止する
    releaseLongPressGuard = (installGhostGuard: boolean) =>
      cleanup(installGhostGuard, false)
  }

  onCleanup(() => {
    clearLongPress()
    releaseLongPressGuard?.(true)
    releaseGhostClickGuard?.()
    releaseGhostClickGuard = null
  })

  return (
    <article
      onPointerDown={(e) => {
        if (isReadOnly() || !props.onLongPress || e.button !== 0) return
        const target = e.target as HTMLElement | null
        const buttonTarget = target?.closest('button')
        if (
          target?.closest('a') ||
          (buttonTarget &&
            !buttonTarget.hasAttribute('data-note-image-trigger'))
        ) {
          return
        }
        clearLongPress()
        didLongPress = false
        const origin = { x: e.clientX, y: e.clientY }
        longPressOrigin = origin
        longPressTimer = window.setTimeout(() => {
          didLongPress = true
          longPressTimer = null
          longPressOrigin = null
          window.getSelection()?.removeAllRanges()
          installActiveLongPressGuard()
          props.onLongPress?.(props.note)
        }, LONG_PRESS_DURATION_MS)
      }}
      onPointerMove={(e) => {
        if (!longPressOrigin) return
        if (
          hasExceededMoveThreshold(longPressOrigin, {
            x: e.clientX,
            y: e.clientY,
          })
        ) {
          clearLongPress()
        }
      }}
      onPointerUp={clearLongPress}
      onPointerCancel={clearLongPress}
      onPointerLeave={clearLongPress}
      onContextMenu={(e) => {
        const target = e.target as HTMLElement | null
        if (
          target?.closest('a') ||
          (allowTextSelection() && target?.closest('.markdown-body'))
        ) {
          return
        }
        e.preventDefault()
      }}
      onClick={(e) => {
        if (didLongPress) {
          didLongPress = false
          return
        }
        if (hasTextSelectionWithin(window.getSelection(), e.currentTarget)) {
          return
        }
        props.onClick(props.note, {
          metaKey: e.metaKey,
          ctrlKey: e.ctrlKey,
        })
      }}
      aria-label={!isReadOnly() && isSelected() ? 'Selected card' : undefined}
      class={[
        'group relative z-10 select-none touch-callout-none rounded-sm py-2.5 pr-2.5 pl-4 transition-transform duration-150',
        isStacked() && 'mt-2',
        !disableHoverLift() &&
          'cursor-pointer hover:z-30 hover:-translate-y-0.5',
      ]}
    >
      {/* 文字を縮小歪みさせないための背面枠線・背景レイヤー */}
      <div
        aria-hidden="true"
        class={[
          'pointer-events-none absolute inset-0 -z-10 transition-transform duration-150',
          !disableHoverLift() && 'group-active:scale-[0.99]',
        ]}
      >
        <Show when={isStacked()}>
          <div
            class={[
              'card-stack-layer-2 absolute inset-x-[17px] top-0 h-10 rounded-t-sm border border-b-0 -translate-y-2 shadow-th-card transition-transform duration-200 ease-out motion-reduce:transition-none',
              !disableHoverLift() &&
                'group-hover:-translate-y-6 motion-reduce:group-hover:-translate-y-2',
            ]}
          />
          <div
            class={[
              'card-stack-layer-1 absolute inset-x-[10px] top-0 h-8 rounded-t-sm border border-b-0 -translate-y-1 shadow-th-card transition-transform duration-200 ease-out motion-reduce:transition-none',
              !disableHoverLift() &&
                'group-hover:-translate-y-3 motion-reduce:group-hover:-translate-y-1',
            ]}
          />
        </Show>
        <div
          class={[
            'relative h-full w-full rounded-sm border shadow-th-card transition-[box-shadow,background-color,border-color] duration-150',
            !disableHoverLift() && 'group-hover:shadow-th-card-hover',
            getCardColorClass(props.note.color),
            !isReadOnly() &&
              isSelected() &&
              'bg-th-selected-bg! shadow-md ring-2 ring-th-accent',
          ]}
        />
        <Show when={isFocused()}>
          <div
            aria-hidden="true"
            class="note-cursor-beam pointer-events-none absolute -inset-0.5 rounded-sm"
          />
        </Show>
      </div>

      {/* メタデータ領域（連結・ピン・タグ） */}
      <Show when={hasMetadataRow()}>
        <div class="flex items-start justify-between gap-2 px-1 pb-2">
          <div class="flex min-w-0 flex-wrap items-center gap-1">
            <Show when={hasLinkedNotes()}>
              <span
                title={
                  linkedCount() > 0
                    ? `Chained cards (+${linkedCount()})`
                    : 'Chained'
                }
                aria-label={
                  linkedCount() > 0
                    ? `Chained cards (${linkedCount()} following)`
                    : 'Chained'
                }
                class="mr-0.5 inline-flex shrink-0 items-center text-th-accent"
              >
                <Link2 class="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Show>
            <Show when={props.note.is_pinned}>
              <span
                title="Pinned"
                aria-label="Pinned"
                class="mr-0.5 inline-flex shrink-0 items-center"
              >
                <Pin
                  class="h-3.5 w-3.5 fill-th-warning text-th-warning"
                  aria-hidden="true"
                />
              </span>
            </Show>
            <For each={props.note.tags}>
              {(tag) => (
                <button
                  type="button"
                  tabindex={innerTabIndex()}
                  onClick={(e) => {
                    e.stopPropagation()
                    props.onTagClick?.(tag.id)
                  }}
                  class="rounded-full border border-th-border bg-th-subbar px-2 py-0.5 text-2xs font-medium text-th-text transition-[background-color,color,border-color,transform] duration-150 hover:border-th-accent/40 hover:bg-th-accent-soft hover:text-th-accent-text active:scale-95"
                >
                  {tag.name}
                </button>
              )}
            </For>
          </div>
        </div>
      </Show>

      {/* 本文（カード本体と一体化した高コントラスト表示 + Markdownレンダリング） */}
      <Show when={props.note.content}>
        <div
          class={[
            'markdown-body line-clamp-12 px-1 py-0.5 text-th-text',
            allowTextSelection() && 'select-text touch-callout-default',
          ]}
        >
          <MarkdownRenderer
            content={props.note.content}
            disableLinkTabFocus={disableInnerTabFocus()}
          />
        </div>
      </Show>

      {/* 添付画像サムネイル */}
      <Show when={props.note.image_id}>
        <div class={props.note.content ? 'mt-2' : ''}>
          <Show
            when={!hasImageError()}
            fallback={
              <button
                type="button"
                tabindex={innerTabIndex()}
                onClick={(e) => {
                  e.stopPropagation()
                  retryImageLoad()
                }}
                aria-label="Failed to load image. Click to retry"
                class="flex h-32 w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-th-border bg-th-subbar px-3 text-center text-xs text-th-text-muted transition-colors hover:border-th-accent/50 hover:text-th-text"
              >
                <ImageOff class="h-5 w-5 opacity-70" aria-hidden="true" />
                <span class="font-medium">Failed to load image</span>
                <span class="inline-flex items-center gap-1 text-2xs text-th-accent-text">
                  <RotateCcw class="h-3 w-3" aria-hidden="true" />
                  Retry
                </span>
              </button>
            }
          >
            <Show
              when={imageUrl()}
              fallback={
                <div class="h-32 w-full animate-pulse rounded-lg bg-th-hover-tint" />
              }
            >
              {(url) => {
                const thumbnailClass = () =>
                  `block h-32 w-full overflow-hidden rounded-lg border border-th-tint-border bg-th-hover-tint transition-transform duration-150 ${
                    disableHoverLift() ? '' : 'group-active:scale-[0.99]'
                  }`
                const thumbnailImg = (
                  <img
                    src={url()}
                    alt="Attachment"
                    onError={onImageError}
                    class={[
                      'h-full w-full object-cover',
                      Boolean(props.onImageClick) &&
                        'transition-transform duration-200 hover:scale-[1.02]',
                    ]}
                  />
                )
                return (
                  <Show
                    when={props.onImageClick}
                    fallback={
                      <div class={thumbnailClass()}>{thumbnailImg}</div>
                    }
                  >
                    <button
                      type="button"
                      data-note-image-trigger
                      tabindex={innerTabIndex()}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (didLongPress) {
                          didLongPress = false
                          return
                        }
                        if (props.note.image_id) {
                          props.onImageClick?.(props.note.image_id)
                        }
                      }}
                      title="Click to expand image"
                      aria-label="Expand attached image"
                      class={thumbnailClass()}
                    >
                      {thumbnailImg}
                    </button>
                  </Show>
                )
              }}
            </Show>
          </Show>
        </div>
      </Show>

      {/* 作成日時フッタ */}
      <Show when={hasDateRow()}>
        <div class="px-1 pt-1.5 text-right">
          <time
            datetime={props.note.created_at}
            class="text-2xs font-medium text-th-text-muted tabular-nums"
          >
            {formattedCreatedAt()}
          </time>
        </div>
      </Show>
    </article>
  )
}
