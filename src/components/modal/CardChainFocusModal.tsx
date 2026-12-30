import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  merge,
  onCleanup,
  onSettled,
} from 'solid-js'
import {
  BookOpen,
  CornerDownLeft,
  Image as ImageIcon,
  Waypoints,
  X,
} from '@lucide/solid'
import {
  findRelatedNotes,
  formatNoteDate,
  getNoteSummary,
  resolveFocusNoteDateFormat,
  resolveShowNoteDate,
} from '../../domain'
import {
  createDoubleKeySequence,
  isEditableTarget,
  isInteractiveElementTarget,
  prefersReducedMotion,
  useBackdropScrollLock,
  useModalEscape,
} from '../../hooks'
import { defaultModalStack } from '../../hooks/modalStack'
import type { Note } from '../../types'
import { CardItem } from '../masonry/CardItem'
import { getCardColorClass } from '../cardColors'
import { FloatingPresence } from '../ui/FloatingPresence'
import { IconButton } from '../ui/IconButton'
import { KeyHintBadge } from '../ui/KeyHintBadge'
import { ModalOverlay } from '../ui/ModalOverlay'
import {
  INLINE_ACTION_BTN_CLASS,
  SingleCardActionFabs,
} from '../ui/SingleCardActionFabs'
import { CardRelatedSection } from './CardRelatedSection'
import {
  buildFocusCursorEntries,
  dispatchFocusModalKey,
  moveFocusCursorIndex,
  moveThreeColumnFocusCursorIndex,
} from './focusCursorUtils'
import {
  type WireConnectionGeometry,
  computeColumnCardPositions,
  computeWireConnection,
} from './focusThreeColumnLayout'
import {
  SHEET_FLING_MAX_DURATION_MS,
  clampSheetDragOffsetY,
  computeRelatedSheetBackdropOpacity,
  computeRelatedSheetFlingDurationMs,
  shouldDismissRelatedSheetSwipe,
} from './relatedSheetSwipeUtils'

const SHOW_NOTE_DATE = resolveShowNoteDate(import.meta.env.VITE_SHOW_NOTE_DATE)
const FOCUS_NOTE_DATE_FORMAT = resolveFocusNoteDateFormat(
  import.meta.env.VITE_FOCUS_NOTE_DATE_FORMAT,
)
const LG_BREAKPOINT_QUERY = '(min-width: 1024px)'
const THREE_COLUMN_CARD_HEIGHT = 78

interface CardChainFocusModalProps {
  note: Note
  allNotes: Note[]
  loadImageBlob?: (imageId: string) => Promise<Blob | null>
  isReadOnly?: boolean
  isShareDisabled?: boolean
  onClose: () => void
  onSelectNote: (note: Note) => void
  onShareNote?: (note: Note) => void
  onEditNote?: (note: Note) => void
  onCreateLinkedNote?: (note: Note) => void
  onCopyNote?: (note: Note) => void
  onTagClick?: (tagId: string) => void
  onImageClick?: (imageId: string) => void
  showNoteDate?: boolean
  focusNoteDateFormat?: string
}

/**
 * 付箋クリック時に中央へアクティブ付箋（シングルカラム幅）、
 * 上下に前後の連結付箋を垂直バス配線＋縦リストで表示するフォーカスビュー。
 */
export function CardChainFocusModal(rawProps: CardChainFocusModalProps) {
  const props = merge(
    {
      isReadOnly: false,
      isShareDisabled: false,
    },
    rawProps,
  )

  const effectiveShowNoteDate = () => props.showNoteDate ?? SHOW_NOTE_DATE
  const effectiveFocusNoteDateFormat = () =>
    props.focusNoteDateFormat ?? FOCUS_NOTE_DATE_FORMAT

  let focusRootEl: HTMLDivElement | undefined
  let scrollContainerEl: HTMLDivElement | undefined
  let threeColumnStageEl: HTMLDivElement | undefined
  let leftColumnEl: HTMLDivElement | undefined
  let rightColumnEl: HTMLDivElement | undefined
  let centerCardEl: HTMLDivElement | undefined
  const entryEls = new Map<string, HTMLElement>()
  let relatedOverlayEl: HTMLDivElement | undefined
  let sheetEl: HTMLDivElement | undefined

  const [isDesktopThreeColumn, setIsDesktopThreeColumn] = createSignal(
    typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.(LG_BREAKPOINT_QUERY).matches),
  )
  const [hoveredLinkedKey, setHoveredLinkedKey] = createSignal<string | null>(
    null,
  )
  const [leftColSize, setLeftColSize] = createSignal({
    width: 260,
    height: 520,
  })
  const [rightColSize, setRightColSize] = createSignal({
    width: 260,
    height: 520,
  })
  const [layoutVersion, setLayoutVersion] = createSignal(0)
  const [wireGeometry, setWireGeometry] =
    createSignal<WireConnectionGeometry | null>(null)
  let flingTimer: number | null = null
  let lastPointerType = ''
  let sheetDragStart: {
    pointerId: number
    startY: number
    startTime: number
  } | null = null

  const [transitionDirection, setTransitionDirection] = createSignal<
    'initial' | 'from-prev' | 'from-next'
  >('initial')
  const [isRelatedOpen, setIsRelatedOpen] = createSignal(false)
  const [hasEnteredSheet, setHasEnteredSheet] = createSignal(false)
  const [sheetDragOffsetY, setSheetDragOffsetY] = createSignal(0)
  const [isDraggingSheet, setIsDraggingSheet] = createSignal(false)
  const [isFlingingSheet, setIsFlingingSheet] = createSignal(false)
  const [flingDurationMs, setFlingDurationMs] = createSignal(
    SHEET_FLING_MAX_DURATION_MS,
  )

  const clearFlingTimer = () => {
    if (flingTimer !== null) {
      window.clearTimeout(flingTimer)
      flingTimer = null
    }
  }

  onCleanup(clearFlingTimer)

  // 上流（この付箋へ繋がる付箋）と下流（この付箋から繋がる付箋）を算出
  const prevNotes = createMemo(() =>
    props.allNotes.filter((n) => n.next_note_ids.includes(props.note.id)),
  )

  const nextNotes = createMemo(() => {
    const map = new Map(props.allNotes.map((n) => [n.id, n]))
    return props.note.next_note_ids
      .map((id) => map.get(id))
      .filter((n): n is Note => n !== undefined)
  })

  // 2ホップ関連付箋（最大50件）
  const relatedNotes = createMemo(() =>
    findRelatedNotes(props.note, props.allNotes, 50),
  )

  const cursorEntries = createMemo(() =>
    buildFocusCursorEntries(prevNotes(), props.note, nextNotes()),
  )
  const centerCursorIndex = () => prevNotes().length
  const [cursorIndex, setCursorIndex] = createSignal(centerCursorIndex())
  const [isCursorVisible, setIsCursorVisible] = createSignal(false)

  let prevCursorKey: string | null = null
  createEffect(
    () => [props.note.id, prevNotes().length] as const,
    ([noteId, prevLen]) => {
      const nextKey = `${noteId}:${prevLen}`
      if (prevCursorKey === null) {
        prevCursorKey = nextKey
        return
      }
      if (nextKey === prevCursorKey) return
      prevCursorKey = nextKey
      setIsCursorVisible(false)
      setHoveredLinkedKey(null)
      setCursorIndex(prevLen)
    },
  )

  const activeCursorEntry = createMemo(() =>
    isCursorVisible() ? (cursorEntries()[cursorIndex()] ?? null) : null,
  )
  const isLinkedCursorActive = () => {
    const entry = activeCursorEntry()
    return entry !== null && entry.kind !== 'center'
  }

  const scrollEntryIntoView = (key: string) => {
    const container = scrollContainerEl
    const el =
      key === `center-${props.note.id}` ? centerCardEl : entryEls.get(key)
    if (!container || !el) return

    const margin = 48
    const containerRect = container.getBoundingClientRect()
    const elRect = el.getBoundingClientRect()
    const topDelta = elRect.top - (containerRect.top + margin)
    const bottomDelta = elRect.bottom - (containerRect.bottom - margin)

    if (topDelta < 0) {
      container.scrollTop = Math.max(0, container.scrollTop + topDelta)
    } else if (bottomDelta > 0) {
      container.scrollTop = Math.min(
        container.scrollHeight - container.clientHeight,
        container.scrollTop + bottomDelta,
      )
    }
  }

  const handleNavigateToNote = (target: Note, direction: 'prev' | 'next') => {
    setTransitionDirection(direction === 'prev' ? 'from-prev' : 'from-next')
    props.onSelectNote(target)
  }

  const handleOpenRelated = () => {
    if (relatedNotes().length === 0) return
    clearFlingTimer()
    setHasEnteredSheet(false)
    setSheetDragOffsetY(0)
    setIsDraggingSheet(false)
    setIsFlingingSheet(false)
    setIsRelatedOpen(true)
  }

  const handleCloseRelated = () => {
    clearFlingTimer()
    sheetDragStart = null
    setHasEnteredSheet(false)
    setIsDraggingSheet(false)
    setIsFlingingSheet(false)
    setSheetDragOffsetY(0)
    setIsRelatedOpen(false)
  }

  const handleSheetHeaderPointerDown = (
    e: PointerEvent & { currentTarget: HTMLButtonElement },
  ) => {
    lastPointerType = e.pointerType
    if (e.pointerType === 'mouse' || e.button !== 0 || isFlingingSheet()) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    sheetDragStart = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startTime: performance.now(),
    }
    setHasEnteredSheet(true)
    setIsDraggingSheet(true)
    setSheetDragOffsetY(0)
  }

  const handleSheetHeaderPointerMove = (e: PointerEvent) => {
    const drag = sheetDragStart
    if (!drag || drag.pointerId !== e.pointerId) return
    const nextOffset = clampSheetDragOffsetY(e.clientY - drag.startY)
    setSheetDragOffsetY(nextOffset)
  }

  const finishSheetHeaderDrag = (
    e: PointerEvent & { currentTarget: HTMLButtonElement },
    allowDismiss: boolean,
  ) => {
    const drag = sheetDragStart
    if (!drag || drag.pointerId !== e.pointerId) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    sheetDragStart = null
    setIsDraggingSheet(false)

    const dy = clampSheetDragOffsetY(e.clientY - drag.startY)
    const elapsed = performance.now() - drag.startTime
    if (allowDismiss && shouldDismissRelatedSheetSwipe(dy, elapsed)) {
      if (prefersReducedMotion()) {
        handleCloseRelated()
        return
      }
      const sheetHeight = sheetEl?.offsetHeight ?? 400
      const targetY = Math.max(sheetHeight + 24, dy + 160)
      const remaining = Math.max(0, targetY - dy)
      const duration = computeRelatedSheetFlingDurationMs(
        dy,
        elapsed,
        remaining,
      )
      setFlingDurationMs(duration)
      setIsFlingingSheet(true)
      setSheetDragOffsetY(targetY)
      clearFlingTimer()
      flingTimer = window.setTimeout(() => {
        flingTimer = null
        setIsRelatedOpen(false)
      }, duration)
      return
    }
    setSheetDragOffsetY(0)
  }

  const handleSheetHeaderClick = (e: MouseEvent) => {
    e.stopPropagation()
    if (lastPointerType === 'touch' || isFlingingSheet()) return
    handleCloseRelated()
  }

  // Escapeキーで閉じる（引き出しモーダル表示中は引き出しのみ閉じる）
  useModalEscape({
    onEscape: () => (isRelatedOpen() ? handleCloseRelated() : props.onClose()),
  })

  useBackdropScrollLock(() => relatedOverlayEl, {
    enabled: () => isRelatedOpen() && relatedNotes().length > 0,
    allowInnerScroll: true,
  })

  onSettled(() => {
    const focusRafId = requestAnimationFrame(() => {
      if (
        focusRootEl &&
        (!document.activeElement ||
          !focusRootEl.contains(document.activeElement))
      ) {
        focusRootEl.focus({ preventScroll: true })
      }
    })

    const media = window.matchMedia?.(LG_BREAKPOINT_QUERY)
    let removeMediaListener: (() => void) | undefined
    if (media) {
      setIsDesktopThreeColumn(media.matches)
      const handleMediaChange = (e: MediaQueryListEvent) => {
        setIsDesktopThreeColumn(e.matches)
      }
      media.addEventListener('change', handleMediaChange)
      removeMediaListener = () =>
        media.removeEventListener('change', handleMediaChange)
    }

    const yankSequence = createDoubleKeySequence()

    const handleKeyDown = (e: KeyboardEvent) => {
      if (defaultModalStack.size() > 1) {
        yankSequence.reset()
        return
      }

      const targetInModal =
        e.target instanceof Node && Boolean(focusRootEl?.contains(e.target))

      const cmd = dispatchFocusModalKey({
        key: e.key,
        isComposing: e.isComposing,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        isEditableTarget: isEditableTarget(e.target),
        isInteractiveTarget:
          targetInModal && isInteractiveElementTarget(e.target),
        isRelatedOpen: isRelatedOpen(),
        isLinkedCursorActive: isLinkedCursorActive(),
        isReadOnly: props.isReadOnly,
        isThreeColumn: isDesktopThreeColumn(),
      })
      if (!cmd) {
        yankSequence.reset()
        return
      }

      if (cmd.type !== 'copyBody') {
        yankSequence.reset()
      }

      const entries = cursorEntries()
      const activeEntry = activeCursorEntry()

      if (cmd.type === 'moveCursor') {
        e.preventDefault()
        const moved = isDesktopThreeColumn()
          ? moveThreeColumnFocusCursorIndex({
              currentIndex: cursorIndex(),
              isVisible: isCursorVisible(),
              prevCount: prevNotes().length,
              nextCount: nextNotes().length,
              direction: cmd.direction,
            })
          : moveFocusCursorIndex({
              currentIndex: cursorIndex(),
              isVisible: isCursorVisible(),
              totalCount: entries.length,
              centerIndex: centerCursorIndex(),
              direction: cmd.direction === 'up' ? 'up' : 'down',
            })
        setIsCursorVisible(moved.isVisible)
        setCursorIndex(moved.nextIndex)
        if (!isDesktopThreeColumn()) {
          const targetEntry = entries[moved.nextIndex]
          if (targetEntry) {
            requestAnimationFrame(() => scrollEntryIntoView(targetEntry.key))
          }
        }
        return
      }

      if (cmd.type === 'confirmLinked') {
        if (!activeEntry || activeEntry.kind === 'center') return
        e.preventDefault()
        handleNavigateToNote(activeEntry.note, activeEntry.kind)
        return
      }

      if (cmd.type === 'edit') {
        if (!props.onEditNote) return
        e.preventDefault()
        props.onEditNote(props.note)
        return
      }

      if (cmd.type === 'share') {
        if (!props.onShareNote || props.isShareDisabled) return
        e.preventDefault()
        props.onShareNote(props.note)
        return
      }

      if (cmd.type === 'createLinked') {
        if (props.isReadOnly || !props.onCreateLinkedNote) return
        e.preventDefault()
        props.onCreateLinkedNote(props.note)
        return
      }

      if (cmd.type === 'copyBody') {
        if (!props.onCopyNote || !props.note.content) {
          yankSequence.reset()
          return
        }
        const status = yankSequence.handleTargetKey()
        if (status === 'pending') {
          e.preventDefault()
          return
        }
        if (status === 'triggered') {
          e.preventDefault()
          props.onCopyNote(props.note)
        }
        return
      }

      if (cmd.type === 'openRelated') {
        if (relatedNotes().length === 0) return
        e.preventDefault()
        handleOpenRelated()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      cancelAnimationFrame(focusRafId)
      removeMediaListener?.()
      yankSequence.reset()
      window.removeEventListener('keydown', handleKeyDown)
    }
  })

  // 初期表示時およびフォーカス切り替え時にメイン付箋をビューポート中央付近へ配置（縦1列時のみ）
  createEffect(
    () =>
      [
        isDesktopThreeColumn(),
        props.note.id,
        prevNotes().length,
        nextNotes().length,
      ] as const,
    ([threeCol]) => {
      if (threeCol) return
      const container = scrollContainerEl
      const center = centerCardEl
      if (!container || !center) return

      const alignCenter = () => {
        const containerRect = container.getBoundingClientRect()
        const centerRect = center.getBoundingClientRect()
        const containerHeight = container.clientHeight
        const centerHeight = centerRect.height
        const centerTopInScroll =
          centerRect.top - containerRect.top + container.scrollTop

        const targetTop =
          centerHeight >= containerHeight - 112
            ? Math.max(0, centerTopInScroll - 56)
            : Math.max(
                0,
                centerTopInScroll - (containerHeight - centerHeight) / 2,
              )
        container.scrollTop = targetTop
      }

      alignCenter()
      const rafId = requestAnimationFrame(alignCenter)
      return () => cancelAnimationFrame(rafId)
    },
  )

  const calcThreeColumnCardWidth = (columnWidth: number) =>
    Math.max(160, Math.min(260, Math.floor(columnWidth * 0.72), columnWidth))

  const prevColumnCardWidth = createMemo(() =>
    calcThreeColumnCardWidth(leftColSize().width),
  )
  const nextColumnCardWidth = createMemo(() =>
    calcThreeColumnCardWidth(rightColSize().width),
  )

  const prevColumnPositions = createMemo(() =>
    computeColumnCardPositions({
      seedKey: props.note.id,
      side: 'prev',
      count: prevNotes().length,
      columnWidth: leftColSize().width,
      columnHeight: leftColSize().height,
      cardWidth: prevColumnCardWidth(),
      cardHeight: THREE_COLUMN_CARD_HEIGHT,
    }),
  )

  const nextColumnPositions = createMemo(() =>
    computeColumnCardPositions({
      seedKey: props.note.id,
      side: 'next',
      count: nextNotes().length,
      columnWidth: rightColSize().width,
      columnHeight: rightColSize().height,
      cardWidth: nextColumnCardWidth(),
      cardHeight: THREE_COLUMN_CARD_HEIGHT,
    }),
  )

  const activeWireTarget = createMemo(() => {
    const hovered = hoveredLinkedKey()
    if (hovered) {
      const matched = cursorEntries().find(
        (entry) => entry.kind !== 'center' && entry.key === hovered,
      )
      if (matched) return matched
    }
    const active = activeCursorEntry()
    if (active && active.kind !== 'center') return active
    return null
  })

  // PC 3カラム時のリサイズ監視（cleanup で確実に解放）
  createEffect(
    () =>
      [
        isDesktopThreeColumn(),
        props.note.id,
        prevNotes().length,
        nextNotes().length,
      ] as const,
    ([threeCol]) => {
      if (!threeCol || typeof ResizeObserver === 'undefined') return
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect
          if (entry.target === leftColumnEl && width > 0 && height > 0) {
            setLeftColSize({
              width: Math.round(width),
              height: Math.round(height),
            })
          } else if (
            entry.target === rightColumnEl &&
            width > 0 &&
            height > 0
          ) {
            setRightColSize({
              width: Math.round(width),
              height: Math.round(height),
            })
          }
        }
        setLayoutVersion((v) => v + 1)
      })

      if (threeColumnStageEl) observer.observe(threeColumnStageEl)
      if (leftColumnEl) observer.observe(leftColumnEl)
      if (rightColumnEl) observer.observe(rightColumnEl)
      if (centerCardEl) observer.observe(centerCardEl)

      return () => observer.disconnect()
    },
  )

  // 選択中またはホバー中の連結カードと中央カード間のワイヤー座標を算出
  createEffect(
    () =>
      [
        isDesktopThreeColumn(),
        props.note.id,
        activeWireTarget()?.key ?? null,
        layoutVersion(),
        prevColumnPositions(),
        nextColumnPositions(),
      ] as const,
    ([threeCol, , targetKey]) => {
      if (!threeCol || !targetKey) {
        setWireGeometry(null)
        return
      }
      const target = activeWireTarget()
      if (!target || target.kind === 'center') {
        setWireGeometry(null)
        return
      }
      const side = target.kind
      const rafId = requestAnimationFrame(() => {
        const stage = threeColumnStageEl
        const center = centerCardEl
        const linked = entryEls.get(targetKey)
        if (!stage || !center || !linked) {
          setWireGeometry(null)
          return
        }
        setWireGeometry(
          computeWireConnection(
            side,
            stage.getBoundingClientRect(),
            center.getBoundingClientRect(),
            linked.getBoundingClientRect(),
          ),
        )
      })
      return () => cancelAnimationFrame(rafId)
    },
  )

  const LinkedRow = (rowProps: {
    target: Note
    direction: 'prev' | 'next'
    index: number
    total: number
  }) => {
    const summary = () => getNoteSummary(rowProps.target.content, 80)
    const formattedDate = () =>
      effectiveShowNoteDate()
        ? formatNoteDate(
            rowProps.target.created_at,
            effectiveFocusNoteDateFormat(),
          )
        : ''
    const isPrev = () => rowProps.direction === 'prev'
    const isFirst = () => rowProps.index === 0
    const isLast = () => rowProps.index === rowProps.total - 1
    const trunkClass = () =>
      isPrev()
        ? isFirst() && isLast()
          ? 'top-1/2 -bottom-3'
          : isFirst()
            ? 'top-1/2 bottom-0'
            : isLast()
              ? 'top-0 -bottom-3'
              : 'inset-y-0'
        : isFirst() && isLast()
          ? '-top-5 bottom-1/2'
          : isFirst()
            ? '-top-5 bottom-0'
            : isLast()
              ? 'top-0 bottom-1/2'
              : 'inset-y-0'

    const rowKey = () =>
      `${rowProps.direction}-${rowProps.index}-${rowProps.target.id}`
    const isEntryFocused = () =>
      isCursorVisible() && activeCursorEntry()?.key === rowKey()
    let registeredKey: string | null = null
    let registeredEl: HTMLDivElement | null = null
    onCleanup(() => {
      if (
        registeredKey !== null &&
        registeredEl !== null &&
        entryEls.get(registeredKey) === registeredEl
      ) {
        entryEls.delete(registeredKey)
      }
    })

    return (
      <div class="relative flex items-center py-1 pl-9 sm:pl-10">
        {/* 垂直主幹ワイヤー */}
        <span
          aria-hidden="true"
          class={[
            'bus-wire-vertical-down pointer-events-none absolute left-4 w-0.5',
            trunkClass(),
          ]}
        />
        {/* 分岐接続点と横枝 */}
        <span
          aria-hidden="true"
          class="pointer-events-none absolute top-1/2 left-3.5 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-th-accent"
        />
        <span
          aria-hidden="true"
          class={[
            'pointer-events-none absolute top-1/2 left-4 h-0.5 -translate-y-1/2',
            isPrev()
              ? 'bus-wire-horizontal-left w-5 sm:w-6'
              : 'bus-wire-horizontal-right w-3.5 sm:w-4.5',
          ]}
        />
        <Show when={!isPrev()}>
          <span
            aria-hidden="true"
            class="pointer-events-none absolute top-1/2 left-7 z-20 h-0 w-0 -translate-y-1/2 border-y-[5px] border-l-8 border-y-transparent border-l-th-accent sm:left-8"
          />
        </Show>

        <div
          ref={(el) => {
            const key = rowKey()
            registeredKey = key
            registeredEl = el
            entryEls.set(key, el)
          }}
          class="relative flex min-w-0 flex-1"
        >
          <Show when={isEntryFocused()}>
            <span
              aria-hidden="true"
              class="note-cursor-beam pointer-events-none absolute -inset-0.5 rounded-sm"
            />
          </Show>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              handleNavigateToNote(rowProps.target, rowProps.direction)
            }}
            title={
              isPrev()
                ? 'Move focus to this card (upstream)'
                : 'Move focus to this card (downstream)'
            }
            class={[
              'relative z-10 flex min-w-0 flex-1 items-center justify-between gap-2 rounded-sm border px-3 py-2 text-left shadow-sm transition-all hover:shadow-md hover:ring-1 hover:ring-th-accent/70 hover:brightness-[0.98] dark:hover:brightness-110',
              getCardColorClass(rowProps.target.color),
            ]}
          >
            <p class="min-w-0 flex-1 truncate text-xs font-medium text-th-text">
              {summary() ||
                (rowProps.target.image_id ? '(Image-only card)' : '(No body)')}
            </p>
            <Show when={rowProps.target.image_id}>
              <ImageIcon
                class="h-3.5 w-3.5 shrink-0 text-th-text-muted"
                aria-hidden="true"
              />
            </Show>
            <Show when={formattedDate()}>
              <time
                datetime={rowProps.target.created_at}
                class="shrink-0 text-2xs font-normal text-th-text-muted tabular-nums"
              >
                {formattedDate()}
              </time>
            </Show>
          </button>
        </div>
      </div>
    )
  }

  const ThreeColumnLinkedCard = (cardProps: {
    target: Note
    direction: 'prev' | 'next'
    index: number
    x: number
    y: number
    width: number
  }) => {
    const summary = () => getNoteSummary(cardProps.target.content, 200)
    const formattedDate = () =>
      effectiveShowNoteDate()
        ? formatNoteDate(
            cardProps.target.created_at,
            effectiveFocusNoteDateFormat(),
          )
        : ''
    const isPrev = () => cardProps.direction === 'prev'
    const rowKey = () =>
      `${cardProps.direction}-${cardProps.index}-${cardProps.target.id}`
    const isEntryFocused = () =>
      isCursorVisible() && activeCursorEntry()?.key === rowKey()
    const isHovered = () => hoveredLinkedKey() === rowKey()
    const isHighlighted = () => isEntryFocused() || isHovered()
    let registeredKey: string | null = null
    let registeredEl: HTMLDivElement | null = null
    onCleanup(() => {
      if (
        registeredKey !== null &&
        registeredEl !== null &&
        entryEls.get(registeredKey) === registeredEl
      ) {
        entryEls.delete(registeredKey)
      }
    })

    return (
      <div
        ref={(el) => {
          const key = rowKey()
          registeredKey = key
          registeredEl = el
          entryEls.set(key, el)
        }}
        style={{
          left: `${cardProps.x}px`,
          top: `${cardProps.y}px`,
          width: `${cardProps.width}px`,
        }}
        onMouseEnter={() => setHoveredLinkedKey(rowKey())}
        onMouseLeave={() => {
          if (hoveredLinkedKey() === rowKey()) {
            setHoveredLinkedKey(null)
          }
        }}
        class={[
          'absolute transition-[box-shadow,transform] duration-150',
          isHighlighted() ? 'z-30' : 'z-10',
        ]}
      >
        <Show when={isEntryFocused()}>
          <span
            aria-hidden="true"
            class="note-cursor-beam pointer-events-none absolute -inset-0.5 rounded-sm"
          />
        </Show>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            handleNavigateToNote(cardProps.target, cardProps.direction)
          }}
          title={
            isPrev()
              ? 'Move focus to this card (upstream)'
              : 'Move focus to this card (downstream)'
          }
          class={[
            'relative z-10 flex w-full flex-col gap-1.5 rounded-sm border px-3 py-2 text-left shadow-sm transition-all hover:shadow-md hover:ring-1 hover:ring-th-accent/70 hover:brightness-[0.98] dark:hover:brightness-110',
            getCardColorClass(cardProps.target.color),
          ]}
        >
          <p class="line-clamp-2 text-xs leading-relaxed font-medium text-th-text">
            {summary() ||
              (cardProps.target.image_id ? '(Image-only card)' : '(No body)')}
          </p>
          <Show when={cardProps.target.image_id || formattedDate()}>
            <div class="flex items-center justify-between gap-2">
              <Show when={cardProps.target.image_id} fallback={<span />}>
                <ImageIcon
                  class="h-3.5 w-3.5 shrink-0 text-th-text-muted"
                  aria-hidden="true"
                />
              </Show>
              <Show when={formattedDate()}>
                <time
                  datetime={cardProps.target.created_at}
                  class="shrink-0 text-2xs font-normal text-th-text-muted tabular-nums"
                >
                  {formattedDate()}
                </time>
              </Show>
            </div>
          </Show>
        </button>
      </div>
    )
  }

  const renderCenterCard = (extraClass: string) => (
    <div
      ref={(el) => {
        centerCardEl = el
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      class={`relative z-20 ${extraClass}`}
    >
      <CardItem
        note={props.note}
        onClick={() => {}}
        onTagClick={(tagId) => {
          props.onClose()
          props.onTagClick?.(tagId)
        }}
        loadImageBlob={props.loadImageBlob}
        onImageClick={props.onImageClick}
        isReadOnly={props.isReadOnly}
        isFocused={isCursorVisible() && activeCursorEntry()?.kind === 'center'}
        linkedCount={0}
        disableHoverLift
        allowTextSelection
        showNoteDate={effectiveShowNoteDate()}
        noteDateFormat={effectiveFocusNoteDateFormat()}
      />
    </div>
  )

  const canvasAnimationClass = () =>
    transitionDirection() === 'from-prev'
      ? 'animate-focus-from-prev'
      : transitionDirection() === 'from-next'
        ? 'animate-focus-from-next'
        : 'animate-focus-enter'

  const relatedActionBtnEl = () => {
    const relatedCount = relatedNotes().length
    const hasRelated = relatedCount > 0
    return (
      <button
        type="button"
        disabled={!hasRelated}
        onClick={handleOpenRelated}
        title={
          hasRelated
            ? `Related cards (${relatedCount}) (r)`
            : 'No related cards (r)'
        }
        aria-label={
          hasRelated ? `Related cards (${relatedCount})` : 'No related cards'
        }
        class={INLINE_ACTION_BTN_CLASS}
      >
        <Waypoints class="h-4 w-4" aria-hidden="true" />
        <Show when={hasRelated}>
          <span class="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-th-accent px-1 text-3xs leading-none font-bold text-th-on-accent">
            {relatedCount > 99 ? '99+' : relatedCount}
          </span>
        </Show>
        <KeyHintBadge label="r" />
      </button>
    )
  }

  /**
   * メインカード直下に配置する横並び・右寄せの操作バーを描画する。
   * モバイル縦1列で下流カードがある場合は左端の垂直主幹ワイヤーと共存させる。
   */
  const renderActionBar = (hasDownstreamWire: boolean) => (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      class={[
        'relative z-20 flex w-full items-center justify-end gap-2.5 pt-3 pb-2',
        hasDownstreamWire ? 'pl-9 sm:pl-10' : '',
      ]}
    >
      <Show when={hasDownstreamWire}>
        {/* メインカード下端から下流リストまで途切れず繋ぐ接続起点と垂直主幹ワイヤー */}
        <span
          aria-hidden="true"
          class="pointer-events-none absolute top-0 left-[17px] z-30 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-th-accent"
        />
        <span
          aria-hidden="true"
          class="bus-wire-vertical-down pointer-events-none absolute inset-y-0 left-4 w-0.5"
        />
      </Show>

      <Show
        when={
          isLinkedCursorActive() && activeCursorEntry()
            ? activeCursorEntry()
            : null
        }
        fallback={
          <Show
            when={!props.isReadOnly}
            fallback={
              <Show when={props.onShareNote} fallback={relatedActionBtnEl()}>
                <SingleCardActionFabs
                  note={props.note}
                  layout="inline"
                  isShareDisabled={props.isShareDisabled}
                  topSlot={relatedActionBtnEl()}
                  hints={{ share: 's' }}
                  onShareNote={props.onShareNote}
                />
              </Show>
            }
          >
            <SingleCardActionFabs
              note={props.note}
              layout="inline"
              isShareDisabled={props.isShareDisabled}
              topSlot={relatedActionBtnEl()}
              hints={{
                share: props.onShareNote ? 's' : undefined,
                link: props.onCreateLinkedNote ? 'c' : undefined,
                copy: props.onCopyNote ? 'yy' : undefined,
                edit: props.onEditNote ? 'e' : undefined,
              }}
              onShareNote={props.onShareNote}
              onCreateLinkedNote={props.onCreateLinkedNote}
              onCopyNote={props.onCopyNote}
              onEditNote={props.onEditNote}
            />
          </Show>
        }
      >
        {(entry) => (
          <button
            type="button"
            onClick={() =>
              handleNavigateToNote(
                entry().note,
                entry().kind as 'prev' | 'next',
              )
            }
            title="Go to this card (Enter)"
            aria-label="Go to this card"
            class={INLINE_ACTION_BTN_CLASS}
          >
            <BookOpen class="h-4 w-4" aria-hidden="true" />
            <KeyHintBadge
              label={
                <CornerDownLeft
                  class="h-2.5 w-2.5"
                  stroke-width={2.5}
                  aria-hidden="true"
                />
              }
            />
          </button>
        )}
      </Show>
    </div>
  )

  return (
    <ModalOverlay
      variant="scrollable"
      ariaLabel="Focus"
      class="animate-focus-overlay !overflow-hidden !bg-black/80 !p-0 !backdrop-blur-sm"
      onClose={() => props.onClose()}
    >
      <div
        ref={(el) => {
          focusRootEl = el
        }}
        tabindex={-1}
        class="relative h-full w-full outline-none"
      >
        {/* 上位レイヤー：右上閉じるボタン */}
        <div
          class={[
            'pointer-events-none absolute inset-x-0 top-0 z-30 mx-auto flex w-full justify-end px-3 pt-3 sm:px-6',
            isDesktopThreeColumn() ? 'max-w-screen-2xl' : 'max-w-3xl',
          ]}
        >
          <IconButton
            icon={<X class="h-4.5 w-4.5" aria-hidden="true" />}
            label="Close focus"
            title="Close"
            onClick={(e) => {
              e.stopPropagation()
              props.onClose()
            }}
            class="pointer-events-auto rounded-full bg-th-surface/90 p-2 shadow-md hover:bg-th-surface-hover"
          />
        </div>

        <Show
          when={isDesktopThreeColumn()}
          fallback={
            /* 単一スクロールコンテナ（縦1列：上下端を mask-image でフェード） */
            <div
              ref={(el) => {
                scrollContainerEl = el
              }}
              data-focus-layout="single"
              style={{
                'mask-image':
                  'linear-gradient(to bottom, transparent 0px, black 28px, black calc(100% - 28px), transparent 100%)',
                '-webkit-mask-image':
                  'linear-gradient(to bottom, transparent 0px, black 28px, black calc(100% - 28px), transparent 100%)',
              }}
              class="relative h-full w-full overflow-y-auto overscroll-contain px-3 pt-14 pb-10 sm:px-6"
            >
              <div class="mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center">
                <Show when={props.note.id} keyed>
                  {(_) => (
                    <div
                      class={['flex w-full flex-col', canvasAnimationClass()]}
                    >
                      {/* 上流：この付箋へ繋がる付箋（垂直バス配線＋縦リスト） */}
                      <Show when={prevNotes().length > 0}>
                        <div class="relative w-full pb-5">
                          <div class="flex flex-col">
                            <For each={prevNotes()}>
                              {(prev, idx) => (
                                <LinkedRow
                                  target={prev}
                                  direction="prev"
                                  index={idx()}
                                  total={prevNotes().length}
                                />
                              )}
                            </For>
                          </div>
                          {/* 上流主幹からメイン付箋上端（同一 X 座標）への矢印終点 */}
                          <span
                            aria-hidden="true"
                            class="pointer-events-none absolute bottom-0 left-[17px] z-30 h-0 w-0 -translate-x-1/2 border-x-[6px] border-t-[9px] border-x-transparent border-t-th-accent"
                          />
                        </div>
                      </Show>

                      {/* 中央：アクティブ付箋（シングルカラム幅・一覧カードそのままの見た目） */}
                      {renderCenterCard('w-full max-w-3xl')}

                      {/* カード直下の横並び操作バー（下流カードがある場合は左端配線と共存） */}
                      {renderActionBar(nextNotes().length > 0)}

                      {/* 下流：この付箋から繋がる付箋（垂直バス配線＋縦リスト） */}
                      <Show when={nextNotes().length > 0}>
                        <div class="relative w-full pt-2">
                          <div class="flex flex-col">
                            <For each={nextNotes()}>
                              {(next, idx) => (
                                <LinkedRow
                                  target={next}
                                  direction="next"
                                  index={idx()}
                                  total={nextNotes().length}
                                />
                              )}
                            </For>
                          </div>
                        </div>
                      </Show>
                    </div>
                  )}
                </Show>
              </div>
            </div>
          }
        >
          {/* PC 3カラム左右展開レイアウト（スクロールなし） */}
          <div
            data-focus-layout="three-column"
            class="relative flex h-full w-full items-center justify-center overflow-hidden px-4 pt-14 pb-6 xl:px-6"
          >
            <Show when={props.note.id} keyed>
              {(_) => {
                const hasPrev = () => prevNotes().length > 0
                const hasNext = () => nextNotes().length > 0

                return (
                  <div
                    ref={(el) => {
                      threeColumnStageEl = el
                    }}
                    class={[
                      'relative mx-auto flex h-full w-full max-w-screen-2xl items-center justify-center gap-4 xl:gap-6',
                      canvasAnimationClass(),
                    ]}
                  >
                    {/* 選択・ホバー中連結カードと中央カードを結ぶ SVG ワイヤー */}
                    <svg
                      aria-hidden="true"
                      class="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible"
                    >
                      <Show when={wireGeometry()}>
                        {(wire) => (
                          <g data-focus-wire="active">
                            <path
                              d={wire().path}
                              fill="none"
                              stroke="var(--th-accent)"
                              stroke-width="2"
                              stroke-linecap="round"
                              class="bus-wire-svg"
                            />
                            <circle
                              cx={wire().x1}
                              cy={wire().y1}
                              r="4"
                              fill="var(--th-accent)"
                            />
                            <circle
                              cx={wire().x2}
                              cy={wire().y2}
                              r="4"
                              fill="var(--th-accent)"
                            />
                          </g>
                        )}
                      </Show>
                    </svg>

                    {/* 左カラム（上流 prev）。片側のみ空の場合は半分比率のスペーサーで中央寄りを維持 */}
                    <Show
                      when={hasPrev()}
                      fallback={
                        <Show when={hasNext()}>
                          <div
                            aria-hidden="true"
                            class="pointer-events-none h-full min-w-0 flex-[0.5]"
                          />
                        </Show>
                      }
                    >
                      <div
                        ref={(el) => {
                          leftColumnEl = el
                        }}
                        data-focus-column="prev"
                        class="relative h-full min-w-0 flex-1"
                      >
                        <For each={prevNotes()}>
                          {(prev, idx) => {
                            const pos = () =>
                              prevColumnPositions()[idx()] ?? { x: 0, y: 0 }
                            return (
                              <ThreeColumnLinkedCard
                                target={prev}
                                direction="prev"
                                index={idx()}
                                x={pos().x}
                                y={pos().y}
                                width={prevColumnCardWidth()}
                              />
                            )
                          }}
                        </For>
                      </div>
                    </Show>

                    {/* 中央カラム（アクティブ付箋・十分な可読幅を確保） */}
                    <div
                      data-focus-column="center"
                      class="flex max-h-full w-140 shrink-0 flex-col justify-center xl:w-165"
                    >
                      <div
                        data-focus-scroll="center"
                        class="max-h-[calc(100vh-6rem)] overflow-y-auto p-2"
                      >
                        {renderCenterCard('w-full')}
                        {renderActionBar(false)}
                      </div>
                    </div>

                    {/* 右カラム（下流 next）。片側のみ空の場合は半分比率のスペーサーで中央寄りを維持 */}
                    <Show
                      when={hasNext()}
                      fallback={
                        <Show when={hasPrev()}>
                          <div
                            aria-hidden="true"
                            class="pointer-events-none h-full min-w-0 flex-[0.5]"
                          />
                        </Show>
                      }
                    >
                      <div
                        ref={(el) => {
                          rightColumnEl = el
                        }}
                        data-focus-column="next"
                        class="relative h-full min-w-0 flex-1"
                      >
                        <For each={nextNotes()}>
                          {(next, idx) => {
                            const pos = () =>
                              nextColumnPositions()[idx()] ?? { x: 0, y: 0 }
                            return (
                              <ThreeColumnLinkedCard
                                target={next}
                                direction="next"
                                index={idx()}
                                x={pos().x}
                                y={pos().y}
                                width={nextColumnCardWidth()}
                              />
                            )
                          }}
                        </For>
                      </div>
                    </Show>
                  </div>
                )
              }}
            </Show>
          </div>
        </Show>

        {/* 関連の引き出しモーダル（ボトムシート） */}
        <FloatingPresence
          isOpen={isRelatedOpen() && relatedNotes().length > 0}
          exitDurationMs={isFlingingSheet() ? 0 : 200}
        >
          {({ isExiting }) => {
            const shouldPlaySheetEnterAnimation =
              !isFlingingSheet() &&
              !isExiting &&
              !hasEnteredSheet() &&
              !isDraggingSheet() &&
              sheetDragOffsetY() === 0

            return (
              <div
                ref={(el) => {
                  relatedOverlayEl = el
                }}
                role="dialog"
                aria-modal="true"
                aria-label={`Related (${relatedNotes().length})`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation()
                  handleCloseRelated()
                }}
                style={
                  isFlingingSheet()
                    ? {
                        'background-color': 'rgba(0, 0, 0, 0)',
                        transition: `background-color ${flingDurationMs()}ms ease-out`,
                      }
                    : sheetDragOffsetY() > 0
                      ? {
                          'background-color': `rgba(0, 0, 0, ${computeRelatedSheetBackdropOpacity(sheetDragOffsetY())})`,
                        }
                      : undefined
                }
                class={[
                  'fixed inset-0 z-40 flex items-end justify-center overscroll-contain bg-black/50 px-1.5 backdrop-blur-[1px] sm:px-6',
                  isFlingingSheet()
                    ? isExiting && 'pointer-events-none'
                    : isExiting
                      ? 'animate-focus-overlay-out pointer-events-none'
                      : shouldPlaySheetEnterAnimation &&
                        'animate-focus-overlay',
                ]}
              >
                <div
                  ref={(el) => {
                    sheetEl = el
                  }}
                  onClick={(e) => e.stopPropagation()}
                  onAnimationEnd={(e) => {
                    if (
                      e.target === e.currentTarget &&
                      !isExiting &&
                      !isFlingingSheet()
                    ) {
                      setHasEnteredSheet(true)
                    }
                  }}
                  style={
                    !shouldPlaySheetEnterAnimation &&
                    (!isExiting || isFlingingSheet())
                      ? {
                          transform: `translateY(${sheetDragOffsetY()}px)`,
                          transition: isDraggingSheet()
                            ? 'none'
                            : isFlingingSheet()
                              ? `transform ${flingDurationMs()}ms ease-out`
                              : 'transform 150ms ease-out',
                        }
                      : undefined
                  }
                  class={[
                    'flex max-h-[90dvh] w-full max-w-3xl flex-col rounded-t-2xl border-x border-t border-th-border bg-th-bg px-3 pt-2 pb-6 shadow-2xl will-change-transform sm:max-h-[75vh] sm:px-5',
                    !isFlingingSheet() &&
                      (isExiting
                        ? 'animate-bottom-sheet-down'
                        : shouldPlaySheetEnterAnimation &&
                          'animate-bottom-sheet-up'),
                  ]}
                >
                  <button
                    type="button"
                    onClick={handleSheetHeaderClick}
                    onPointerDown={handleSheetHeaderPointerDown}
                    onPointerMove={handleSheetHeaderPointerMove}
                    onPointerUp={(e) => finishSheetHeaderDrag(e, true)}
                    onPointerCancel={(e) => finishSheetHeaderDrag(e, false)}
                    aria-label={`Close related (${relatedNotes().length})`}
                    class="mb-2 flex w-full cursor-pointer touch-none select-none flex-col items-center gap-1.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-th-hover-tint"
                  >
                    <span
                      aria-hidden="true"
                      class="h-1 w-9 rounded-full bg-th-border-strong"
                    />
                    <span class="flex w-full items-center text-xs font-semibold text-th-text">
                      <span class="inline-flex items-center gap-1.5">
                        <Waypoints
                          class="h-3.5 w-3.5 text-th-accent"
                          aria-hidden="true"
                        />
                        <span>Related ({relatedNotes().length})</span>
                      </span>
                    </span>
                  </button>

                  <CardRelatedSection
                    relatedNotes={relatedNotes()}
                    resetKey={props.note.id}
                    isActive={
                      isRelatedOpen() && !isExiting && relatedNotes().length > 0
                    }
                    onSelectNote={(target) => {
                      handleCloseRelated()
                      setTransitionDirection('from-next')
                      props.onSelectNote(target)
                    }}
                  />
                </div>
              </div>
            )
          }}
        </FloatingPresence>
      </div>
    </ModalOverlay>
  )
}
