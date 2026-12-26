import { createEffect, createSignal, untrack } from 'solid-js'
import { Portal, type JSX } from '@solidjs/web'
import { useBackdropScrollLock } from '../../hooks'
import { clampMenuPosition, type Point } from '../../hooks/menuUtils'

/**
 * コンテキストメニュー・ドロップダウンメニュー共通の表面スタイル。
 */
export const MENU_SURFACE_CLASS =
  'rounded-xl border border-th-border bg-th-surface py-1.5 shadow-xl'

export interface ContextMenuProps {
  x: number
  y: number
  ariaLabel: string
  setMenuRef: (el: HTMLDivElement) => void
  onClose: () => void
  children: JSX.Element
  class?: string
}

/**
 * ポインタ座標起点で document.body 直下に Portal 描画される共通コンテキストメニュー。
 */
export function ContextMenu(props: ContextMenuProps) {
  let backdropEl: HTMLDivElement | undefined
  let localMenuEl: HTMLDivElement | undefined
  useBackdropScrollLock(() => backdropEl)

  const [position, setPosition] = createSignal<Point>(
    untrack(() =>
      clampMenuPosition(
        props.x,
        props.y,
        160,
        160,
        window.innerWidth,
        window.innerHeight,
      ),
    ),
  )

  createEffect(
    () => {
      const x = props.x
      const y = props.y
      void props.children
      return { x, y }
    },
    ({ x, y }) => {
      if (!localMenuEl) return
      const rect = localMenuEl.getBoundingClientRect()
      setPosition(
        clampMenuPosition(
          x,
          y,
          rect.width,
          rect.height,
          window.innerWidth,
          window.innerHeight,
        ),
      )
    },
  )

  return (
    <Portal mount={document.body}>
      <div
        ref={(el) => {
          backdropEl = el
        }}
        aria-hidden="true"
        class="fixed inset-0 z-[70] touch-none select-none"
        onPointerDown={(e) => {
          e.stopPropagation()
        }}
        onMouseDown={(e) => {
          e.stopPropagation()
        }}
        onClick={(e) => {
          e.stopPropagation()
          props.onClose()
        }}
        onContextMenu={(e) => {
          e.preventDefault()
          e.stopPropagation()
          props.onClose()
        }}
      />
      <div
        ref={(el) => {
          localMenuEl = el
          props.setMenuRef(el)
        }}
        role="menu"
        aria-label={props.ariaLabel}
        style={{
          left: `${position().x}px`,
          top: `${position().y}px`,
        }}
        class={`fixed z-[71] min-w-42 select-none ${MENU_SURFACE_CLASS} ${props.class ?? ''}`.trim()}
      >
        {props.children}
      </div>
    </Portal>
  )
}

export interface MenuItemProps {
  onClick: (e: MouseEvent) => void
  children: JSX.Element
  icon?: JSX.Element
  variant?: 'default' | 'danger' | 'warning'
  disabled?: boolean
  class?: string
}

/**
 * コンテキストメニューおよびアクションメニュー共通の項目ボタン。
 */
export function MenuItem(props: MenuItemProps) {
  const variantClass = () =>
    props.variant === 'danger'
      ? 'text-th-danger-text hover:bg-th-danger-soft'
      : props.variant === 'warning'
        ? 'text-th-warning hover:bg-th-warning/12'
        : 'text-th-text hover:bg-th-surface-hover'

  return (
    <button
      type="button"
      role="menuitem"
      disabled={props.disabled ?? false}
      onClick={(e) => props.onClick(e)}
      class={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-13 transition-colors disabled:opacity-45 ${variantClass()} ${props.class ?? ''}`.trim()}
    >
      {props.icon}
      {props.children}
    </button>
  )
}
