import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Image as ImageIcon, X } from 'lucide-react'
import { getNoteSummary } from '../../domain'
import type { Note } from '../../types'
import { NoteCard } from '../masonry/NoteCard'
import { getNoteColorClass } from '../noteColors'

interface WirePath {
  id: string
  d: string
  startX: number
  startY: number
  endX: number
  endY: number
}

interface NoteChainFocusModalProps {
  note: Note
  allNotes: Note[]
  loadImageBlob?: (imageId: string) => Promise<Blob | null>
  isReadOnly?: boolean
  onClose: () => void
  onSelectNote: (note: Note) => void
  onEditNote?: (note: Note) => void
  onTogglePinNote?: (note: Note) => void
  onTagClick?: (tagId: string) => void
  onImageClick?: (imageId: string) => void
}

/**
 * 付箋クリック時に中央へアクティブ付箋（シングルカラム幅）、
 * 上下に前後の連結付箋をワイヤー UI 付きで表示するフォーカスビュー。
 */
export function NoteChainFocusModal({
  note,
  allNotes,
  loadImageBlob,
  isReadOnly = false,
  onClose,
  onSelectNote,
  onEditNote,
  onTogglePinNote,
  onTagClick,
  onImageClick,
}: NoteChainFocusModalProps) {
  const canvasRef = useRef<HTMLDivElement>(null)
  const centerCardRef = useRef<HTMLDivElement>(null)
  const prevCardRefs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const nextCardRefs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const [wirePaths, setWirePaths] = useState<WirePath[]>([])
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 })
  const [transitionDirection, setTransitionDirection] = useState<
    'initial' | 'from-prev' | 'from-next'
  >('initial')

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

  // Escapeキーで閉じる
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  // 上下の連結カードと中央カードの位置からワイヤー用 SVG パスを算出
  useLayoutEffect(() => {
    const updateWires = () => {
      const canvasEl = canvasRef.current
      const centerEl = centerCardRef.current
      if (!canvasEl || !centerEl) return

      const canvasRect = canvasEl.getBoundingClientRect()
      const centerRect = centerEl.getBoundingClientRect()
      const centerX = centerRect.left - canvasRect.left + centerRect.width / 2
      const centerTopY = centerRect.top - canvasRect.top
      const centerBottomY = centerRect.bottom - canvasRect.top

      const paths: WirePath[] = []

      for (const prev of prevNotes) {
        const el = prevCardRefs.current.get(prev.id)
        if (!el) continue
        const rect = el.getBoundingClientRect()
        const startX = rect.left - canvasRect.left + rect.width / 2
        const startY = rect.bottom - canvasRect.top
        const endX = centerX
        const endY = centerTopY
        const midY = (startY + endY) / 2
        paths.push({
          id: `prev-${prev.id}`,
          d: `M ${startX} ${startY} C ${startX} ${midY}, ${endX} ${midY}, ${endX} ${endY}`,
          startX,
          startY,
          endX,
          endY,
        })
      }

      for (const next of nextNotes) {
        const el = nextCardRefs.current.get(next.id)
        if (!el) continue
        const rect = el.getBoundingClientRect()
        const startX = centerX
        const startY = centerBottomY
        const endX = rect.left - canvasRect.left + rect.width / 2
        const endY = rect.top - canvasRect.top
        const midY = (startY + endY) / 2
        paths.push({
          id: `next-${next.id}`,
          d: `M ${startX} ${startY} C ${startX} ${midY}, ${endX} ${midY}, ${endX} ${endY}`,
          startX,
          startY,
          endX,
          endY,
        })
      }

      setCanvasSize({
        width: canvasRect.width,
        height: canvasRect.height,
      })
      setWirePaths(paths)
    }

    updateWires()

    const canvasEl = canvasRef.current
    if (!canvasEl || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      updateWires()
    })
    observer.observe(canvasEl)
    if (centerCardRef.current) {
      observer.observe(centerCardRef.current)
    }
    return () => observer.disconnect()
  }, [note.id, note.content, note.image_id, prevNotes, nextNotes])

  const renderLinkedCard = (
    target: Note,
    direction: 'prev' | 'next',
    refMap: React.MutableRefObject<Map<string, HTMLButtonElement>>,
  ) => {
    const summary = getNoteSummary(target.content, 72)
    return (
      <button
        key={`${direction}-${target.id}`}
        ref={(el) => {
          if (el) {
            refMap.current.set(target.id, el)
          } else {
            refMap.current.delete(target.id)
          }
        }}
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setTransitionDirection(direction === 'prev' ? 'from-prev' : 'from-next')
          onSelectNote(target)
        }}
        title={
          direction === 'prev'
            ? 'この付箋へフォーカスを移動（上流）'
            : 'この付箋へフォーカスを移動（下流）'
        }
        className={`relative z-10 flex w-44 flex-col gap-1 rounded-sm border p-2.5 text-left shadow-md transition-all hover:-translate-y-0.5 hover:shadow-lg sm:w-52 ${getNoteColorClass(
          target.color,
        )}`}
      >
        <div className="flex items-center justify-between gap-1 text-[10px] font-medium text-[#696c77] dark:text-[#9da5b4]">
          <span className="inline-flex items-center gap-1">
            {direction === 'prev' ? (
              <>
                <ArrowUp className="h-3 w-3" aria-hidden="true" />
                <span>繋がる元</span>
              </>
            ) : (
              <>
                <ArrowDown className="h-3 w-3 text-[#4078f2] dark:text-[#61afef]" aria-hidden="true" />
                <span>繋がる先</span>
              </>
            )}
          </span>
          {target.image_id && (
            <ImageIcon className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
          )}
        </div>
        <p className="line-clamp-3 text-xs leading-relaxed text-[#383a42] dark:text-[#abb2bf]">
          {summary || (target.image_id ? '（画像のみの付箋）' : '（本文なし）')}
        </p>
      </button>
    )
  }

  const canvasAnimationClass =
    transitionDirection === 'from-prev'
      ? 'animate-focus-from-prev'
      : transitionDirection === 'from-next'
        ? 'animate-focus-from-next'
        : 'animate-focus-enter'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="付箋の連結フォーカスビュー"
      className="animate-focus-overlay fixed inset-0 z-50 overflow-y-auto bg-black/55 p-3 backdrop-blur-[1px] sm:p-6 motion-reduce:animate-none"
      onClick={onClose}
    >
      {/* 右上閉じるボタン */}
      <div className="mx-auto flex w-full max-w-3xl justify-end pb-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onClose()
          }}
          title="閉じる"
          aria-label="フォーカスビューを閉じる"
          className="inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-1.5 text-xs font-medium text-[#383a42] shadow-md transition-colors hover:bg-white dark:bg-[#2c313c]/95 dark:text-[#d7dae0] dark:hover:bg-[#3e4451]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span>閉じる</span>
        </button>
      </div>

      <div className="mx-auto flex min-h-[calc(100%-3rem)] w-full max-w-3xl flex-col items-center justify-center py-2">
        <div
          key={note.id}
          ref={canvasRef}
          className={`relative flex w-full flex-col items-center motion-reduce:animate-none ${canvasAnimationClass}`}
        >
          {/* ワイヤー接続用 SVG レイヤー */}
          {wirePaths.length > 0 && canvasSize.width > 0 && (
            <svg
              aria-hidden="true"
              width={canvasSize.width}
              height={canvasSize.height}
              className="pointer-events-none absolute inset-0 z-0 overflow-visible"
            >
              {wirePaths.map((wire) => (
                <g key={wire.id}>
                  <path
                    d={wire.d}
                    fill="none"
                    className="stroke-white/75 dark:stroke-[#61afef]/65"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                  <circle
                    cx={wire.startX}
                    cy={wire.startY}
                    r={3.5}
                    className="fill-white/90 dark:fill-[#61afef]"
                  />
                  <circle
                    cx={wire.endX}
                    cy={wire.endY}
                    r={3.5}
                    className="fill-[#4078f2] dark:fill-[#98c379]"
                  />
                </g>
              ))}
            </svg>
          )}

          {/* 上流：この付箋へ繋がる付箋 */}
          {prevNotes.length > 0 && (
            <div className="relative z-10 mb-10 flex w-full flex-wrap items-stretch justify-center gap-3">
              {prevNotes.map((prev) =>
                renderLinkedCard(prev, 'prev', prevCardRefs),
              )}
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
              onEdit={onEditNote}
              onTogglePin={onTogglePinNote}
              onTagClick={(tagId) => {
                onClose()
                onTagClick?.(tagId)
              }}
              loadImageBlob={loadImageBlob}
              onImageClick={onImageClick}
              isReadOnly={isReadOnly}
              linkedCount={0}
            />
          </div>

          {/* 下流：この付箋から繋がる付箋 */}
          {nextNotes.length > 0 && (
            <div className="relative z-10 mt-10 flex w-full flex-wrap items-stretch justify-center gap-3">
              {nextNotes.map((next) =>
                renderLinkedCard(next, 'next', nextCardRefs),
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
