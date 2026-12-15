import { Show } from 'solid-js'
import { Ban, Filter, FolderX, Image as ImageIcon, Link2 } from 'lucide-solid'
import { useContextMenu } from '../../hooks'
import { ContextMenu, MenuItem } from '../ui/ContextMenu'

type BuiltinFilterMenuTarget = {
  type: 'untagged' | 'image' | 'chained'
  label: string
}

interface SidebarBuiltinFiltersProps {
  untaggedCount: number
  untaggedOnly: boolean
  excludeUntagged: boolean
  imageCount: number
  hasImageFilter: boolean
  excludeImageFilter: boolean
  chainedCount: number
  chainedOnly: boolean
  excludeChained: boolean
  onSelectUntagged: () => void
  onExcludeUntagged: () => void
  onSelectImage: () => void
  onExcludeImage: () => void
  onSelectChained: () => void
  onExcludeChained: () => void
}

/**
 * サイドバー最上段に配置する組み込み属性フィルタ（見出しなし：Untagged / Image / Chained）。
 */
export function SidebarBuiltinFilters(props: SidebarBuiltinFiltersProps) {
  const {
    menuState: filterMenu,
    setMenuRef: setFilterMenuRef,
    closeMenu: closeFilterMenu,
    consumeLongPressClick,
    getTriggerProps,
  } = useContextMenu<BuiltinFilterMenuTarget>()

  const isUntaggedActive = () => props.untaggedOnly || props.excludeUntagged
  const isImageActive = () => props.hasImageFilter || props.excludeImageFilter
  const isChainedActive = () => props.chainedOnly || props.excludeChained

  const isImageDisabled = () => !isImageActive() && props.imageCount === 0
  const isChainedDisabled = () => !isChainedActive() && props.chainedCount === 0

  const handleMenuInclude = () => {
    const current = filterMenu()
    if (!current) return
    const { target } = current
    closeFilterMenu()
    if (target.type === 'untagged') {
      props.onSelectUntagged()
    } else if (target.type === 'image') {
      props.onSelectImage()
    } else {
      props.onSelectChained()
    }
  }

  const handleMenuExclude = () => {
    const current = filterMenu()
    if (!current) return
    const { target } = current
    closeFilterMenu()
    if (target.type === 'untagged') {
      props.onExcludeUntagged()
    } else if (target.type === 'image') {
      props.onExcludeImage()
    } else {
      props.onExcludeChained()
    }
  }

  return (
    <>
      <div class="shrink-0 space-y-0.5 border-b border-th-border/70 px-2 py-1.5">
        <Show when={props.untaggedCount > 0}>
          <button
            type="button"
            onClick={() => {
              if (consumeLongPressClick()) return
              props.onSelectUntagged()
            }}
            {...getTriggerProps({
              type: 'untagged',
              label: 'Untagged',
            })}
            aria-pressed={isUntaggedActive()}
            title="Click to include / right-click or long-press to exclude"
            class={`flex w-full select-none items-center justify-between gap-1 rounded-lg px-2 py-1 text-sm transition-colors ${
              isUntaggedActive()
                ? 'bg-th-accent-soft font-medium text-th-accent-text'
                : 'text-th-text hover:bg-th-hover-tint'
            }`}
          >
            <span class="flex min-w-0 flex-1 items-center gap-2 py-0.5 pl-1 text-left">
              <FolderX
                class={`h-4 w-4 shrink-0 ${
                  isUntaggedActive() ? '' : 'text-th-text-muted'
                }`}
                aria-hidden="true"
              />
              <span class="truncate">Untagged</span>
            </span>
            <span class="ml-1 shrink-0 rounded-full bg-th-surface px-2 py-0.5 text-xs font-medium text-th-text-muted shadow-2xs">
              {props.untaggedCount}
            </span>
          </button>
        </Show>

        <button
          type="button"
          disabled={isImageDisabled()}
          onClick={() => {
            if (consumeLongPressClick()) return
            props.onSelectImage()
          }}
          {...getTriggerProps(
            { type: 'image', label: 'Image' },
            { disabled: isImageDisabled() },
          )}
          aria-pressed={isImageActive()}
          title={
            isImageDisabled()
              ? 'No cards with image'
              : 'Click to include / right-click or long-press to exclude'
          }
          class={`flex w-full select-none items-center justify-between gap-1 rounded-lg px-2 py-1 text-sm transition-colors ${
            isImageActive()
              ? 'bg-th-accent-soft font-medium text-th-accent-text'
              : isImageDisabled()
                ? 'cursor-not-allowed text-th-text-subtle opacity-50'
                : 'text-th-text hover:bg-th-hover-tint'
          }`}
        >
          <span class="flex min-w-0 flex-1 items-center gap-2 py-0.5 pl-1 text-left">
            <ImageIcon
              class={`h-4 w-4 shrink-0 ${
                isImageActive() ? '' : 'text-th-text-muted'
              }`}
              aria-hidden="true"
            />
            <span class="truncate">Image</span>
          </span>
          <span class="ml-1 shrink-0 rounded-full bg-th-surface px-2 py-0.5 text-xs font-medium text-th-text-muted shadow-2xs">
            {props.imageCount}
          </span>
        </button>

        <button
          type="button"
          disabled={isChainedDisabled()}
          onClick={() => {
            if (consumeLongPressClick()) return
            props.onSelectChained()
          }}
          {...getTriggerProps(
            { type: 'chained', label: 'Chained' },
            { disabled: isChainedDisabled() },
          )}
          aria-pressed={isChainedActive()}
          title={
            isChainedDisabled()
              ? 'No chained cards'
              : 'Click to include / right-click or long-press to exclude'
          }
          class={`flex w-full select-none items-center justify-between gap-1 rounded-lg px-2 py-1 text-sm transition-colors ${
            isChainedActive()
              ? 'bg-th-accent-soft font-medium text-th-accent-text'
              : isChainedDisabled()
                ? 'cursor-not-allowed text-th-text-subtle opacity-50'
                : 'text-th-text hover:bg-th-hover-tint'
          }`}
        >
          <span class="flex min-w-0 flex-1 items-center gap-2 py-0.5 pl-1 text-left">
            <Link2
              class={`h-4 w-4 shrink-0 ${
                isChainedActive() ? '' : 'text-th-text-muted'
              }`}
              aria-hidden="true"
            />
            <span class="truncate">Chained</span>
          </span>
          <span class="ml-1 shrink-0 rounded-full bg-th-surface px-2 py-0.5 text-xs font-medium text-th-text-muted shadow-2xs">
            {props.chainedCount}
          </span>
        </button>
      </div>

      <Show when={filterMenu()}>
        {(menu) => (
          <ContextMenu
            x={menu().x}
            y={menu().y}
            setMenuRef={setFilterMenuRef}
            onClose={closeFilterMenu}
            ariaLabel={`${menu().target.label} filter actions`}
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
