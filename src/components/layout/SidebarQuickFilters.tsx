import { useRef, useState } from 'react'
import {
  Ban,
  ChevronUp,
  Filter,
  FolderX,
  Image as ImageIcon,
  ImageOff,
  Palette,
} from 'lucide-react'
import type { MediaFilter } from '../../domain'
import { useContextMenu, useDismissableLayer } from '../../hooks'
import type { NoteColor } from '../../types'
import { NOTE_COLORS } from '../noteColors'
import { ContextMenu, MENU_SURFACE_CLASS, MenuItem } from '../ui/ContextMenu'

type QuickFilterMenuTarget =
  | { type: 'media'; mode: MediaFilter; label: string }
  | { type: 'color'; color: NoteColor; label: string }

interface SidebarQuickFiltersProps {
  untaggedCount: number
  untaggedOnly: boolean
  mediaFilter: MediaFilter | null
  excludedMediaFilter: MediaFilter | null
  selectedColors: NoteColor[]
  excludedColors: NoteColor[]
  onSelectUntagged: () => void
  onToggleMediaFilter: (mode: MediaFilter) => void
  onExcludeMediaFilter: (mode: MediaFilter) => void
  onToggleColorFilter: (color: NoteColor) => void
  onExcludeColorFilter: (color: NoteColor) => void
}

/**
 * サイドバー下部に固定配置する属性フィルタ（未分類・画像有無・二段階カラー選択）。
 */
export function SidebarQuickFilters({
  untaggedCount,
  untaggedOnly,
  mediaFilter,
  excludedMediaFilter,
  selectedColors,
  excludedColors,
  onSelectUntagged,
  onToggleMediaFilter,
  onExcludeMediaFilter,
  onToggleColorFilter,
  onExcludeColorFilter,
}: SidebarQuickFiltersProps) {
  const [isColorOpen, setIsColorOpen] = useState(false)
  const colorPopoverRef = useRef<HTMLDivElement>(null)
  const {
    menuState: filterMenu,
    menuRef: filterMenuRef,
    closeMenu: closeFilterMenu,
    consumeLongPressClick,
    getTriggerProps,
  } = useContextMenu<QuickFilterMenuTarget>()

  useDismissableLayer({
    isOpen: isColorOpen,
    onDismiss: () => {
      if (!filterMenu) {
        setIsColorOpen(false)
      }
    },
    containerRef: colorPopoverRef,
  })

  const handleMenuInclude = () => {
    if (!filterMenu) return
    const { target } = filterMenu
    closeFilterMenu()
    if (target.type === 'media') {
      onToggleMediaFilter(target.mode)
    } else {
      onToggleColorFilter(target.color)
    }
  }

  const handleMenuExclude = () => {
    if (!filterMenu) return
    const { target } = filterMenu
    closeFilterMenu()
    if (target.type === 'media') {
      onExcludeMediaFilter(target.mode)
    } else {
      onExcludeColorFilter(target.color)
    }
  }

  const activeColorCount = selectedColors.length + excludedColors.length

  return (
    <>
      <div className="shrink-0 space-y-1.5 border-t border-[var(--th-border)] px-2 py-2.5">
        {/* 未分類 */}
        <button
          type="button"
          onClick={onSelectUntagged}
          className={`flex w-full items-center justify-between rounded-lg px-3 py-1 text-sm transition-[background-color,color,transform] duration-150 active:scale-[0.98] motion-reduce:transition-none ${
            untaggedOnly
              ? 'bg-[var(--th-accent-soft)] font-medium text-[var(--th-accent-text)]'
              : 'text-[var(--th-text-muted)] hover:bg-black/5 hover:text-[var(--th-text)]'
          }`}
        >
          <span className="flex items-center gap-2 truncate">
            <FolderX className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">未分類</span>
          </span>
          <span className="ml-1 shrink-0 rounded-full bg-[var(--th-surface)] px-2 py-0.5 text-xs font-medium text-[var(--th-text-muted)] shadow-2xs">
            {untaggedCount}
          </span>
        </button>

        {/* 画像有無・カラー（二段階） */}
        <div ref={colorPopoverRef} className="relative flex items-center gap-1.5">
          {(
            [
              { mode: 'with_image', label: '画像あり', Icon: ImageIcon },
              { mode: 'without_image', label: '画像なし', Icon: ImageOff },
            ] as const
          ).map(({ mode, label, Icon }) => {
            const isIncluded = mediaFilter === mode
            const isExcluded = excludedMediaFilter === mode
            const isDisabled = isIncluded || isExcluded
            return (
              <button
                key={mode}
                type="button"
                disabled={isDisabled}
                onClick={() => {
                  if (consumeLongPressClick()) return
                  onToggleMediaFilter(mode)
                }}
                {...getTriggerProps(
                  { type: 'media', mode, label },
                  { disabled: isDisabled },
                )}
                aria-pressed={isIncluded || isExcluded}
                title={
                  isDisabled
                    ? 'パンくずから解除できます'
                    : 'クリックで絞り込み / 右クリック・長押しで除外'
                }
                className={`flex min-w-0 flex-1 select-none items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium transition-[background-color,color,transform] duration-150 enabled:active:scale-95 motion-reduce:transition-none ${
                  isIncluded
                    ? 'cursor-default bg-[var(--th-accent-soft)] text-[var(--th-accent-text)]'
                    : isExcluded
                      ? 'cursor-default bg-[var(--th-danger-soft)] text-[var(--th-danger-text)]'
                      : 'bg-[var(--th-surface)]/70 text-[var(--th-text)] hover:bg-black/5'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </button>
            )
          })}

          <button
            type="button"
            onClick={() => setIsColorOpen((prev) => !prev)}
            aria-expanded={isColorOpen}
            aria-label="カラーで絞り込み・除外"
            title="カラーで絞り込み・除外"
            className={`flex shrink-0 select-none items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-[background-color,color,transform] duration-150 active:scale-95 motion-reduce:transition-none ${
              activeColorCount > 0
                ? 'bg-[var(--th-accent-soft)] text-[var(--th-accent-text)]'
                : isColorOpen
                  ? 'bg-black/8 text-[var(--th-text)] dark:bg-[var(--th-surface)]'
                  : 'bg-[var(--th-surface)]/70 text-[var(--th-text)] hover:bg-black/5'
            }`}
          >
            <Palette className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {activeColorCount > 0 ? (
              <span className="rounded-full bg-[var(--th-surface)] px-1 text-[10px] leading-tight font-semibold text-[var(--th-text)]">
                {activeColorCount}
              </span>
            ) : (
              <ChevronUp
                className={`h-3 w-3 shrink-0 transition-transform ${isColorOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            )}
          </button>

          {isColorOpen && (
            <div
              role="dialog"
              aria-label="カラー選択"
              className={`${MENU_SURFACE_CLASS} absolute right-0 bottom-full left-0 z-30 mb-2 p-2.5`}
            >
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-[var(--th-text-muted)]">
                <span>クリックで絞り込み / 右クリックで除外</span>
              </div>
              <div className="flex items-center justify-between gap-1.5 px-0.5">
                {NOTE_COLORS.map((c) => {
                  const isIncluded = selectedColors.includes(c.id)
                  const isExcluded = excludedColors.includes(c.id)
                  const isDisabled = isIncluded || isExcluded
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => {
                        if (consumeLongPressClick()) return
                        onToggleColorFilter(c.id)
                      }}
                      {...getTriggerProps(
                        { type: 'color', color: c.id, label: c.label },
                        { disabled: isDisabled },
                      )}
                      title={
                        isDisabled
                          ? `${c.label}（パンくずから解除できます）`
                          : `${c.label}（クリックで絞り込み / 右クリック・長押しで除外）`
                      }
                      aria-label={`${c.label}で絞り込みまたは除外`}
                      aria-pressed={isIncluded || isExcluded}
                      className={`h-5 w-5 rounded-full border transition-transform ${c.swatchClass} ${
                        isIncluded
                          ? 'scale-110 cursor-default ring-2 ring-[var(--th-accent)]'
                          : isExcluded
                            ? 'scale-110 cursor-default opacity-75 ring-2 ring-[var(--th-danger)]'
                            : 'hover:scale-105'
                      }`}
                    />
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {filterMenu && (
        <ContextMenu
          x={filterMenu.x}
          y={filterMenu.y}
          menuRef={filterMenuRef}
          onClose={closeFilterMenu}
          ariaLabel={`${filterMenu.target.label}の絞り込み操作`}
        >
          <MenuItem
            onClick={handleMenuInclude}
            icon={
              <Filter
                className="h-3.5 w-3.5 text-[var(--th-accent)]"
                aria-hidden="true"
              />
            }
          >
            <span>絞り込む</span>
          </MenuItem>
          <MenuItem
            variant="danger"
            onClick={handleMenuExclude}
            icon={<Ban className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            <span>除外する</span>
          </MenuItem>
        </ContextMenu>
      )}
    </>
  )
}
