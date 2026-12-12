import { createMemo, For, Show } from 'solid-js'
import { Ban, Filter, Image as ImageIcon, ImageOff } from 'lucide-solid'
import type { MediaFilter } from '../../domain'
import { useContextMenu } from '../../hooks'
import type { NoteColor } from '../../types'
import { CARD_COLORS } from '../cardColors'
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
export function SidebarQuickFilters(props: SidebarQuickFiltersProps) {
  const {
    menuState: filterMenu,
    setMenuRef: setFilterMenuRef,
    closeMenu: closeFilterMenu,
    consumeLongPressClick,
    getTriggerProps,
  } = useContextMenu<QuickFilterMenuTarget>()

  const selectedColorSet = createMemo(() => new Set(props.selectedColors))
  const excludedColorSet = createMemo(() => new Set(props.excludedColors))

  const handleMenuInclude = () => {
    const current = filterMenu()
    if (!current) return
    const { target } = current
    closeFilterMenu()
    if (target.type === 'media') {
      props.onToggleMediaFilter(target.mode)
    } else {
      props.onToggleColorFilter(target.color)
    }
  }

  const handleMenuExclude = () => {
    const current = filterMenu()
    if (!current) return
    const { target } = current
    closeFilterMenu()
    if (target.type === 'media') {
      props.onExcludeMediaFilter(target.mode)
    } else {
      props.onExcludeColorFilter(target.color)
    }
  }

  return (
    <>
      <div class="shrink-0 space-y-2 border-t border-th-border px-2 py-2.5">
        {/* カラー（常時展開） */}
        <div
          role="group"
          aria-label="Filter or exclude by color"
          class="flex items-center justify-between px-2 py-0.5"
        >
          <For each={CARD_COLORS}>
            {(c) => {
              const isActive = () =>
                selectedColorSet().has(c.id) || excludedColorSet().has(c.id)
              return (
                <button
                  type="button"
                  disabled={isActive()}
                  onClick={() => {
                    if (consumeLongPressClick()) return
                    props.onToggleColorFilter(c.id)
                  }}
                  {...getTriggerProps(
                    { type: 'color', color: c.id, label: c.label },
                    { disabled: isActive() },
                  )}
                  title={
                    isActive()
                      ? `${c.label} (clear from breadcrumbs)`
                      : `${c.label} (click to include / right-click or long-press to exclude)`
                  }
                  aria-label={`Filter or exclude by ${c.ariaLabel} color`}
                  aria-pressed={isActive()}
                  class={`h-5 w-5 rounded-full border transition-transform ${c.swatchClass} ${
                    isActive()
                      ? 'scale-110 cursor-default ring-2 ring-th-accent'
                      : 'hover:scale-105'
                  }`}
                />
              )
            }}
          </For>
        </div>

        {/* 画像有無 */}
        <div class="flex items-center gap-1.5">
          <For
            each={[
              {
                mode: 'with_image' as const,
                label: 'With image',
                Icon: ImageIcon,
              },
              {
                mode: 'without_image' as const,
                label: 'No image',
                Icon: ImageOff,
              },
            ]}
          >
            {({ mode, label, Icon }) => {
              const isActive = () =>
                props.mediaFilter === mode || props.excludedMediaFilter === mode
              return (
                <button
                  type="button"
                  disabled={isActive()}
                  onClick={() => {
                    if (consumeLongPressClick()) return
                    props.onToggleMediaFilter(mode)
                  }}
                  {...getTriggerProps(
                    { type: 'media', mode, label },
                    { disabled: isActive() },
                  )}
                  aria-pressed={isActive()}
                  title={
                    isActive()
                      ? 'Clear from breadcrumbs'
                      : 'Click to include / right-click or long-press to exclude'
                  }
                  class={`flex min-w-0 flex-1 select-none items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium transition-[background-color,color,transform] duration-150 enabled:active:scale-95 ${
                    isActive()
                      ? 'cursor-default bg-th-accent-soft text-th-accent-text'
                      : 'bg-th-surface/70 text-th-text hover:bg-th-hover-tint'
                  }`}
                >
                  <Icon class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span class="truncate">{label}</span>
                </button>
              )
            }}
          </For>
        </div>
      </div>

      <Show when={filterMenu()}>
        {(menu) => (
          <ContextMenu
            x={menu().x}
            y={menu().y}
            setMenuRef={setFilterMenuRef}
            onClose={closeFilterMenu}
            ariaLabel="Filter actions"
          >
            <MenuItem
              onClick={handleMenuInclude}
              icon={
                <Filter class="h-3.5 w-3.5 text-th-accent" aria-hidden="true" />
              }
            >
              <span>Include</span>
            </MenuItem>
            <MenuItem
              variant="danger"
              onClick={handleMenuExclude}
              icon={<Ban class="h-3.5 w-3.5" aria-hidden="true" />}
            >
              <span>Exclude</span>
            </MenuItem>
          </ContextMenu>
        )}
      </Show>
    </>
  )
}
