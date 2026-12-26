import { createMemo, For, Show } from 'solid-js'
import { Ban, Filter } from '@lucide/solid'
import { useContextMenu } from '../../hooks'
import type { NoteColor } from '../../types'
import { CARD_COLORS } from '../cardColors'
import { ContextMenu, MenuItem } from '../ui/ContextMenu'

type ColorFilterMenuTarget = {
  type: 'color'
  color: NoteColor
  label: string
}

interface SidebarQuickFiltersProps {
  selectedColors: NoteColor[]
  excludedColors: NoteColor[]
  onToggleColorFilter: (color: NoteColor) => void
  onExcludeColorFilter: (color: NoteColor) => void
}

/**
 * サイドバー下部に固定配置するカラーフィルタ（常時展開）。
 */
export function SidebarQuickFilters(props: SidebarQuickFiltersProps) {
  const {
    menuState: filterMenu,
    setMenuRef: setFilterMenuRef,
    closeMenu: closeFilterMenu,
    consumeLongPressClick,
    getTriggerProps,
  } = useContextMenu<ColorFilterMenuTarget>()

  const selectedColorSet = createMemo(() => new Set(props.selectedColors))
  const excludedColorSet = createMemo(() => new Set(props.excludedColors))

  const handleMenuInclude = () => {
    const current = filterMenu()
    if (!current) return
    const { target } = current
    closeFilterMenu()
    props.onToggleColorFilter(target.color)
  }

  const handleMenuExclude = () => {
    const current = filterMenu()
    if (!current) return
    const { target } = current
    closeFilterMenu()
    props.onExcludeColorFilter(target.color)
  }

  return (
    <>
      <div class="shrink-0 border-t border-th-border px-2 py-2.5">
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
                  aria-pressed={isActive() ? 'true' : 'false'}
                  class={[
                    'h-5 w-5 rounded-full border transition-transform',
                    c.swatchClass,
                    isActive()
                      ? 'scale-110 cursor-default ring-2 ring-th-accent'
                      : 'hover:scale-105',
                  ]}
                />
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
            ariaLabel="Color filter actions"
          >
            <MenuItem
              onClick={handleMenuInclude}
              icon={<Filter class="h-3.5 w-3.5" aria-hidden="true" />}
            >
              <span>Include</span>
            </MenuItem>
            <MenuItem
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
