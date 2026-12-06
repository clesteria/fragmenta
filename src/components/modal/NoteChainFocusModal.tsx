import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Image as ImageIcon, Waypoints, X } from 'lucide-react'
import {
  findRelatedNotes,
  formatNoteDate,
  getNoteSummary,
  resolveNoteDateFormat,
  resolveShowNoteDate,
} from '../../domain'
import {
  prefersReducedMotion,
  useBackdropScrollLock,
  useModalEscape,
} from '../../hooks'
import type { Note } from '../../types'
import { NoteCard } from '../masonry/NoteCard'
import { getNoteColorClass } from '../noteColors'
import { FloatingPresence } from '../ui/FloatingPresence'
import { IconButton } from '../ui/IconButton'
import { ModalOverlay } from '../ui/ModalOverlay'
import {
  SUB_FAB_CLASS,
  SingleNoteActionFabs,
} from '../ui/SingleNoteActionFabs'
import { NoteRelatedSection } from './NoteRelatedSection'
import {
  SHEET_FLING_MAX_DURATION_MS,
  clampSheetDragOffsetY,
  computeRelatedSheetBackdropOpacity,
  computeRelatedSheetFlingDurationMs,
  shouldDismissRelatedSheetSwipe,
} from './relatedSheetSwipeUtils'

const SHOW_NOTE_DATE = resolveShowNoteDate(import.meta.env.VITE_SHOW_NOTE_DATE)
const NOTE_DATE_FORMAT = resolveNoteDateFormat(
  import.meta.env.VITE_NOTE_DATE_FORMAT,
)

interface NoteChainFocusModalProps {
  note: Note
  allNotes: Note[]
  loadImageBlob?: (imageId: string) => Promise<Blob | null>
  isReadOnly?: boolean
  onClose: () => void
  onSelectNote: (note: Note) => void
  onEditNote?: (note: Note) => void
  onCreateLinkedNote?: (note: Note) => void
  onCopyNote?: (note: Note) => void
  onTagClick?: (tagId: string) => void
  onImageClick?: (imageId: string) => void
  showNoteDate?: boolean
  noteDateFormat?: string
}

/**
 * 付箋クリック時に中央へアクティブ付箋（シングルカラム幅）、
 * 上下に前後の連結付箋を垂直バス配線＋縦リストで表示するフォーカスビュー。
 */
export function NoteChainFocusModal({
  note,
  allNotes,
  loadImageBlob,
  isReadOnly = false,
  onClose,
  onSelectNote,
  onEditNote,
  onCreateLinkedNote,
  onCopyNote,
  onTagClick,
  onImageClick,
  showNoteDate,
  noteDateFormat,
}: NoteChainFocusModalProps) {
  const effectiveShowNoteDate = showNoteDate ?? SHOW_NOTE_DATE
  const effectiveNoteDateFormat = noteDateFormat ?? NOTE_DATE_FORMAT
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const centerCardRef = useRef<HTMLDivElement>(null)
  const relatedOverlayRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const flingTimerRef = useRef<number | null>(null)
  const lastPointerTypeRef = useRef<string>('')
  const sheetDragStartRef = useRef<{
    pointerId: number
    startY: number
    startTime: number
  } | null>(null)
  const [transitionDirection, setTransitionDirection] = useState<
    'initial' | 'from-prev' | 'from-next'
  >('initial')
  const [isRelatedOpen, setIsRelatedOpen] = useState(false)
  const [hasEnteredSheet, setHasEnteredSheet] = useState(false)
  const [sheetDragOffsetY, setSheetDragOffsetY] = useState(0)
  const [isDraggingSheet, setIsDraggingSheet] = useState(false)
  const [isFlingingSheet, setIsFlingingSheet] = useState(false)
  const [flingDurationMs, setFlingDurationMs] = useState(
    SHEET_FLING_MAX_DURATION_MS,
  )

  useEffect(() => {
    return () => {
      if (flingTimerRef.current !== null) {
        window.clearTimeout(flingTimerRef.current)
        flingTimerRef.current = null
      }
    }
  }, [])

  // 上流（この付箋へ繋がる付箋）と下流（この付箋から繋がる付箋）を算出
  const prevNotes = useMemo(
    () => allNotes.filter((n) => n.next_note_ids.includes(note.id)),
    [allNotes, note.id],
  )

  const nextNotes = useMemo(() => {
    const map = new Map(allNotes.map((n) => [n.id, n]))
    return note.next_note_ids
      .map((id) => map.get(id))
      .filter((n): n is Note => n !== undefined)
  }, [allNotes, note.next_note_ids])

  // 2ホップ関連付箋（最大10件）
  const relatedNotes = useMemo(
    () => findRelatedNotes(note, allNotes, 10),
    [note, allNotes],
  )

  const clearFlingTimer = () => {
    if (flingTimerRef.current !== null) {
      window.clearTimeout(flingTimerRef.current)
      flingTimerRef.current = null
    }
  }

  const handleOpenRelated = () => {
    if (relatedNotes.length === 0) return
    clearFlingTimer()
    setHasEnteredSheet(false)
    setSheetDragOffsetY(0)
    setIsDraggingSheet(false)
    setIsFlingingSheet(false)
    setIsRelatedOpen(true)
  }

  const handleCloseRelated = () => {
    clearFlingTimer()
    sheetDragStartRef.current = null
    setHasEnteredSheet(false)
    setIsDraggingSheet(false)
    setIsFlingingSheet(false)
    setSheetDragOffsetY(0)
    setIsRelatedOpen(false)
  }

  const handleSheetHeaderPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
  ) => {
    lastPointerTypeRef.current = e.pointerType
    if (e.pointerType === 'mouse' || e.button !== 0 || isFlingingSheet) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    sheetDragStartRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startTime: performance.now(),
    }
    setHasEnteredSheet(true)
    setIsDraggingSheet(true)
    setSheetDragOffsetY(0)
  }

  const handleSheetHeaderPointerMove = (
    e: React.PointerEvent<HTMLDivElement>,
  ) => {
    const drag = sheetDragStartRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    const nextOffset = clampSheetDragOffsetY(e.clientY - drag.startY)
    setSheetDragOffsetY(nextOffset)
  }

  const finishSheetHeaderDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    allowDismiss: boolean,
  ) => {
    const drag = sheetDragStartRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    sheetDragStartRef.current = null
    setIsDraggingSheet(false)

    const dy = clampSheetDragOffsetY(e.clientY - drag.startY)
    const elapsed = performance.now() - drag.startTime
    if (allowDismiss && shouldDismissRelatedSheetSwipe(dy, elapsed)) {
      if (prefersReducedMotion()) {
        handleCloseRelated()
        return
      }
      const sheetHeight = sheetRef.current?.offsetHeight ?? 400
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
      flingTimerRef.current = window.setTimeout(() => {
        flingTimerRef.current = null
        setIsRelatedOpen(false)
      }, duration)
      return
    }
    setSheetDragOffsetY(0)
  }

  const handleSheetHeaderClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation()
    if (lastPointerTypeRef.current === 'touch' || isFlingingSheet) return
    handleCloseRelated()
  }

  // Escapeキーで閉じる（引き出しモーダル表示中は引き出しのみ閉じる）
  useModalEscape({
    onEscape: isRelatedOpen ? handleCloseRelated : onClose,
  })

  useBackdropScrollLock(relatedOverlayRef, {
    enabled: isRelatedOpen && relatedNotes.length > 0,
    allowInnerScroll: true,
  })

  // 初期表示時およびフォーカス切り替え時にメイン付箋をビューポート中央付近へ配置
  useLayoutEffect(() => {
    const container = scrollContainerRef.current
    const center = centerCardRef.current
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
  }, [note.id, prevNotes.length, nextNotes.length])

  const renderLinkedRow = (
    target: Note,
    direction: 'prev' | 'next',
    index: number,
    total: number,
  ) => {
    const summary = getNoteSummary(target.content, 80)
    const formattedDate = effectiveShowNoteDate
      ? formatNoteDate(target.created_at, effectiveNoteDateFormat)
      : ''
    const isPrev = direction === 'prev'
    const isFirst = index === 0
    const isLast = index === total - 1
    const trunkClass = isPrev
      ? isFirst && isLast
        ? 'top-1/2 -bottom-3'
        : isFirst
          ? 'top-1/2 bottom-0'
          : isLast
            ? 'top-0 -bottom-3'
            : 'inset-y-0'
      : isFirst && isLast
        ? '-top-5 bottom-1/2'
        : isFirst
          ? '-top-5 bottom-0'
          : isLast
            ? 'top-0 bottom-1/2'
            : 'inset-y-0'

    return (
      <div
        key={`${direction}-${target.id}`}
        className="relative flex items-center py-1 pl-9 sm:pl-10"
      >
        {/* 垂直主幹ワイヤー */}
        <span
          aria-hidden="true"
          className={`bus-wire-vertical-down pointer-events-none absolute left-4 w-0.5 ${trunkClass}`}
        />
        {/* 分岐接続点と横枝 */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-[14px] h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-[var(--th-accent)]"
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 left-4 h-0.5 -translate-y-1/2 ${
            isPrev
              ? 'bus-wire-horizontal-left w-5 sm:w-6'
              : 'bus-wire-horizontal-right w-3.5 sm:w-4.5'
          }`}
        />
        {!isPrev && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-[28px] z-20 h-0 w-0 -translate-y-1/2 border-y-[5px] border-l-[8px] border-y-transparent border-l-[var(--th-accent)] sm:left-[32px]"
          />
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            setTransitionDirection(isPrev ? 'from-prev' : 'from-next')
            onSelectNote(target)
          }}
          title={
            isPrev
              ? 'この付箋へフォーカスを移動（上流）'
              : 'この付箋へフォーカスを移動（下流）'
          }
          className={`relative z-10 flex min-w-0 flex-1 items-center justify-between gap-2 rounded-sm border px-3 py-2 text-left shadow-sm transition-all hover:shadow-md hover:ring-1 hover:ring-[var(--th-accent)]/70 hover:brightness-[0.98] dark:hover:brightness-110 ${getNoteColorClass(
            target.color,
          )}`}
        >
          <p className="min-w-0 flex-1 truncate text-xs font-medium text-[var(--th-text)]">
            {formattedDate && (
              <time
                dateTime={target.created_at}
                className="mr-1.5 text-[11px] font-normal text-[var(--th-text-muted)] tabular-nums"
              >
                {formattedDate}
              </time>
            )}
            {summary ||
              (target.image_id ? '（画像のみの付箋）' : '（本文なし）')}
          </p>
          {target.image_id && (
            <ImageIcon
              className="h-3.5 w-3.5 shrink-0 text-[var(--th-text-muted)]"
              aria-hidden="true"
            />
          )}
        </button>
      </div>
    )
  }

  const canvasAnimationClass =
    transitionDirection === 'from-prev'
      ? 'animate-focus-from-prev'
      : transitionDirection === 'from-next'
        ? 'animate-focus-from-next'
        : 'animate-focus-enter'

  return (
    <ModalOverlay
      variant="scrollable"
      ariaLabel="付箋の連結フォーカスビュー"
      className="animate-focus-overlay !overflow-hidden !bg-black/75 !p-0 !backdrop-blur-sm"
      onClose={onClose}
    >
      {/* 上位レイヤー：右上閉じるボタン */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 mx-auto flex w-full max-w-3xl justify-end px-3 pt-3 sm:px-6">
        <IconButton
          icon={<X className="h-4.5 w-4.5" aria-hidden="true" />}
          label="フォーカスビューを閉じる"
          title="閉じる"
          onClick={(e) => {
            e.stopPropagation()
            onClose()
          }}
          className="pointer-events-auto rounded-full bg-[var(--th-surface)]/90 p-2 shadow-md hover:bg-[var(--th-surface-hover)]"
        />
      </div>

      {/* 単一スクロールコンテナ（上下端を mask-image でフェード） */}
      <div
        ref={scrollContainerRef}
        style={{
          maskImage:
            'linear-gradient(to bottom, transparent 0px, black 28px, black calc(100% - 28px), transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0px, black 28px, black calc(100% - 28px), transparent 100%)',
        }}
        className="relative h-full w-full overflow-y-auto overscroll-contain px-3 pt-14 pb-24 sm:px-6"
      >
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center">
          <div
            key={note.id}
            className={`flex w-full flex-col ${canvasAnimationClass}`}
          >
            {/* 上流：この付箋へ繋がる付箋（垂直バス配線＋縦リスト） */}
            {prevNotes.length > 0 && (
              <div className="relative w-full pb-5">
                <div className="flex flex-col">
                  {prevNotes.map((prev, idx) =>
                    renderLinkedRow(prev, 'prev', idx, prevNotes.length),
                  )}
                </div>
                {/* 上流主幹からメイン付箋上端（同一 X 座標）への矢印終点 */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 left-[17px] z-30 h-0 w-0 -translate-x-1/2 border-x-[6px] border-t-[9px] border-x-transparent border-t-[var(--th-accent)]"
                />
              </div>
            )}

            {/* 中央：アクティブ付箋（シングルカラム幅・一覧カードそのままの見た目） */}
            <div
              ref={centerCardRef}
              onClick={(e) => e.stopPropagation()}
              className="relative z-20 w-full max-w-3xl"
            >
              <NoteCard
                note={note}
                onClick={() => {}}
                onTagClick={(tagId) => {
                  onClose()
                  onTagClick?.(tagId)
                }}
                loadImageBlob={loadImageBlob}
                onImageClick={onImageClick}
                isReadOnly={isReadOnly}
                linkedCount={0}
                disableHoverLift
                showNoteDate={effectiveShowNoteDate}
                noteDateFormat={effectiveNoteDateFormat}
              />
            </div>

            {/* 下流：この付箋から繋がる付箋（垂直バス配線＋縦リスト） */}
            {nextNotes.length > 0 && (
              <div className="relative w-full pt-5">
                {/* メイン付箋下端から下流主幹（同一 X 座標）への接続起点 */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-[17px] z-30 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--th-accent)]"
                />
                <div className="flex flex-col">
                  {nextNotes.map((next, idx) =>
                    renderLinkedRow(next, 'next', idx, nextNotes.length),
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 上位レイヤー：右下操作 FAB 群 */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-floating-enter absolute right-6 bottom-6 z-30 flex flex-col items-end gap-2"
      >
        {(() => {
          const relatedCount = relatedNotes.length
          const hasRelated = relatedCount > 0
          const relatedFab = (
            <button
              type="button"
              disabled={!hasRelated}
              onClick={handleOpenRelated}
              title={
                hasRelated
                  ? `関連する付箋 (${relatedCount}件)`
                  : '関連する付箋はありません'
              }
              aria-label={
                hasRelated
                  ? `関連する付箋 (${relatedCount}件)`
                  : '関連する付箋はありません'
              }
              className={SUB_FAB_CLASS}
            >
              <Waypoints className="h-4 w-4" aria-hidden="true" />
              {hasRelated && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--th-accent)] px-1 text-[10px] leading-none font-bold text-[var(--th-on-accent)]">
                  {relatedCount > 99 ? '99+' : relatedCount}
                </span>
              )}
            </button>
          )

          if (isReadOnly) {
            return relatedFab
          }

          return (
            <SingleNoteActionFabs
              note={note}
              topSlot={relatedFab}
              onCreateLinkedNote={onCreateLinkedNote}
              onCopyNote={onCopyNote}
              onEditNote={onEditNote}
            />
          )
        })()}
      </div>

      {/* 関連の引き出しモーダル（ボトムシート） */}
      <FloatingPresence
        isOpen={isRelatedOpen && relatedNotes.length > 0}
        exitDurationMs={isFlingingSheet ? 0 : 200}
      >
        {({ isExiting }) => {
          const shouldPlaySheetEnterAnimation =
            !isFlingingSheet &&
            !isExiting &&
            !hasEnteredSheet &&
            !isDraggingSheet &&
            sheetDragOffsetY === 0

          return (
            <div
              ref={relatedOverlayRef}
              role="dialog"
              aria-modal="true"
              aria-label={`関連（${relatedNotes.length}件）`}
              onClick={(e) => {
                e.stopPropagation()
                handleCloseRelated()
              }}
              style={
                isFlingingSheet
                  ? {
                      backgroundColor: 'rgba(0, 0, 0, 0)',
                      transition: `background-color ${flingDurationMs}ms ease-out`,
                    }
                  : sheetDragOffsetY > 0
                    ? {
                        backgroundColor: `rgba(0, 0, 0, ${computeRelatedSheetBackdropOpacity(sheetDragOffsetY)})`,
                      }
                    : undefined
              }
              className={`fixed inset-0 z-40 flex items-end justify-center overscroll-contain bg-black/45 px-1.5 backdrop-blur-[1px] sm:px-6 ${
                isFlingingSheet
                  ? isExiting
                    ? 'pointer-events-none'
                    : ''
                  : isExiting
                    ? 'animate-focus-overlay-out pointer-events-none'
                    : shouldPlaySheetEnterAnimation
                      ? 'animate-focus-overlay'
                      : ''
              }`}
            >
              <div
                ref={sheetRef}
                onClick={(e) => e.stopPropagation()}
                onAnimationEnd={(e) => {
                  if (
                    e.target === e.currentTarget &&
                    !isExiting &&
                    !isFlingingSheet
                  ) {
                    setHasEnteredSheet(true)
                  }
                }}
                style={
                  !shouldPlaySheetEnterAnimation &&
                  (!isExiting || isFlingingSheet)
                    ? {
                        transform: `translateY(${sheetDragOffsetY}px)`,
                        transition: isDraggingSheet
                          ? 'none'
                          : isFlingingSheet
                            ? `transform ${flingDurationMs}ms ease-out`
                            : 'transform 150ms ease-out',
                      }
                    : undefined
                }
                className={`flex max-h-[90dvh] w-full max-w-3xl flex-col rounded-t-2xl border-x border-t border-[var(--th-border)] bg-[var(--th-bg)] px-3 pt-2 pb-6 shadow-2xl will-change-transform sm:max-h-[75vh] sm:px-5 ${
                  isFlingingSheet
                    ? ''
                    : isExiting
                      ? 'animate-bottom-sheet-down'
                      : shouldPlaySheetEnterAnimation
                        ? 'animate-bottom-sheet-up'
                        : ''
                }`}
              >
              <div
                onClick={handleSheetHeaderClick}
                onPointerDown={handleSheetHeaderPointerDown}
                onPointerMove={handleSheetHeaderPointerMove}
                onPointerUp={(e) => finishSheetHeaderDrag(e, true)}
                onPointerCancel={(e) => finishSheetHeaderDrag(e, false)}
                aria-label={`関連（${relatedNotes.length}件）を閉じる`}
                className="mb-2 flex w-full cursor-pointer touch-none select-none flex-col items-center gap-1.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-black/5 dark:hover:bg-white/6"
              >
                <span
                  aria-hidden="true"
                  className="h-1 w-9 rounded-full bg-black/15 dark:bg-white/20"
                />
                <span className="flex w-full items-center text-xs font-semibold text-[var(--th-text)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Waypoints
                      className="h-3.5 w-3.5 text-[var(--th-accent)]"
                      aria-hidden="true"
                    />
                    <span>関連（{relatedNotes.length}件）</span>
                  </span>
                </span>
              </div>

              <NoteRelatedSection
                relatedNotes={relatedNotes}
                onSelectNote={(target) => {
                  handleCloseRelated()
                  setTransitionDirection('from-next')
                  onSelectNote(target)
                }}
              />
            </div>
          </div>
          )
        }}
      </FloatingPresence>
    </ModalOverlay>
  )
}
