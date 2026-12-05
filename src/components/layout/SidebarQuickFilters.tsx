import {
  Ban,
  Filter,
  Image as ImageIcon,
  ImageOff,
} from 'lucide-react'
import type { MediaFilter } from '../../domain'
import { useContextMenu } from '../../hooks'
import type { NoteColor } from '../../types'
import { NOTE_COLORS } from '../noteColors'
import { ContextMenu, MenuItem } from '../ui/ContextMenu'

type QuickFilterMenuTarget =
  | { type: 'media'; mode: MediaFilter; label: string }
  | { type: 'color'; color: NoteColor; label: string }

interface SidebarQuickFiltersProps {
  mediaFilter: MediaFilter | null
  excludedMediaFilter: MediaFilter | null
  selectedColors: NoteColor[]
  excludedColors: NoteColor[]
  onToggleMediaFilter: (mode: MediaFilter) => void
  onExcludeMediaFilter: (mode: MediaFilter) => void
  onToggleColorFilter: (color: NoteColor) => void
  onExcludeColorFilter: (color: NoteColor) => void
}

/**
 * サイドバー下部に固定配置する属性フィルタ（画像有無・カラー常時展開）。
 */
export function SidebarQuickFilters({
  mediaFilter,
  excludedMediaFilter,
  selectedColors,
  excludedColors,
  onToggleMediaFilter,
  onExcludeMediaFilter,
  onToggleColorFilter,
  onExcludeColorFilter,
}: SidebarQuickFiltersProps) {
  const {
    menuState: filterMenu,
    menuRef: filterMenuRef,
    closeMenu: closeFilterMenu,
    consumeLongPressClick,
    getTriggerProps,
  } = useContextMenu<QuickFilterMenuTarget>()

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

  return (
    <>
      <div className="shrink-0 space-y-2 border-t border-[var(--th-border)] px-2 py-2.5">
        {/* カラー（常時展開） */}
        <div
          role="group"
          aria-label="カラーで絞り込み・除外"
          className="flex items-center justify-between px-2 py-0.5"
        >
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

        {/* 画像有無 */}
        <div className="flex items-center gap-1.5">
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
                      : 'bg-[var(--th-surface)]/70 text-[var(--th-text)] hover:bg-black/6 dark:hover:bg-white/8'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </button>
            )
          })}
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
