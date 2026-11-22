import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { LayoutMode, Note, NoteChain } from '../../types'
import { NoteChainUnit } from './NoteChainUnit'

interface MasonryGridProps {
  chains: NoteChain[]
  layoutMode: LayoutMode
  onNoteClick: (note: Note) => void
  onTagClick?: (tagId: string) => void
  isReadOnly?: boolean
  isSelectionMode?: boolean
  selectedNoteIds?: Set<string>
}

function getColumnCount(width: number): number {
  if (width >= 1280) return 4
  if (width >= 920) return 3
  if (width >= 580) return 2
  return 1
}

export function MasonryGrid({
  chains,
  layoutMode,
  onNoteClick,
  onTagClick,
  isReadOnly = false,
  isSelectionMode = false,
  selectedNoteIds,
}: MasonryGridProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const prevRectsRef = useRef<Map<string, DOMRect>>(new Map())
  const hasRenderedOnceRef = useRef(false)
  const [responsiveColumns, setResponsiveColumns] = useState(3)

  const columnCount = layoutMode === 'single' ? 1 : responsiveColumns

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const updateColumns = (width: number) => {
      setResponsiveColumns(getColumnCount(width))
    }

    updateColumns(el.clientWidth)

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateColumns(entry.contentRect.width)
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // 絞り込みや列数変更時の位置移動・出現をささやかにアニメーションする（FLIP）
  useLayoutEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    const nextRects = new Map<string, DOMRect>()
    const prevRects = prevRectsRef.current

    for (const [id, el] of itemRefs.current.entries()) {
      const rect = el.getBoundingClientRect()
      nextRects.set(id, rect)

      if (prefersReducedMotion || !hasRenderedOnceRef.current) continue

      const prev = prevRects.get(id)
      if (prev) {
        const dx = prev.left - rect.left
        const dy = prev.top - rect.top
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          el.animate(
            [
              { transform: `translate(${dx}px, ${dy}px)` },
              { transform: 'translate(0, 0)' },
            ],
            {
              duration: 220,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            },
          )
        }
      } else {
        el.animate(
          [
            { opacity: 0, transform: 'translateY(6px) scale(0.985)' },
            { opacity: 1, transform: 'translateY(0) scale(1)' },
          ],
          {
            duration: 200,
            easing: 'ease-out',
          },
        )
      }
    }

    prevRectsRef.current = nextRects
    hasRenderedOnceRef.current = true
  }, [chains, columnCount])

  const setItemRef = (id: string) => (el: HTMLDivElement | null) => {
    if (el) {
      itemRefs.current.set(id, el)
    } else {
      itemRefs.current.delete(id)
    }
  }

  if (chains.length === 0) {
    return (
      <div ref={containerRef} className="px-6 py-16 text-center">
        <p className="text-sm text-[#696c77] dark:text-[#7f848e]">
          条件に一致する付箋がありません。
        </p>
      </div>
    )
  }

  // 左から右への視覚的順序を維持するため、列数に応じてラウンドロビンで振り分ける
  const columns: NoteChain[][] = Array.from({ length: columnCount }, () => [])
  chains.forEach((chain, idx) => {
    columns[idx % columnCount].push(chain)
  })

  return (
    <div ref={containerRef} className="px-3 pt-3 pb-24 md:px-6 md:pt-5 md:pb-24">
      <div
        className={`grid gap-3 md:gap-4 ${
          layoutMode === 'single' ? 'mx-auto max-w-3xl' : ''
        }`}
        style={{
          gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
        }}
      >
        {columns.map((colChains, colIndex) => (
          <div key={colIndex} className="flex flex-col gap-3 md:gap-4">
            {colChains.map((chain) => {
              const id = chain[0].id
              return (
                <div key={id} ref={setItemRef(id)}>
                  <NoteChainUnit
                    chain={chain}
                    onNoteClick={onNoteClick}
                    onTagClick={onTagClick}
                    isReadOnly={isReadOnly}
                    isSelectionMode={isSelectionMode}
                    isSelected={selectedNoteIds?.has(id) ?? false}
                  />
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
