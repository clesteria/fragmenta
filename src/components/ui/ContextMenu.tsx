import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { createPortal } from 'react-dom'
import { useBackdropScrollLock } from '../../hooks'
import { clampMenuPosition, type Point } from '../../hooks/menuUtils'

/**
 * コンテキストメニュー・ドロップダウンメニュー共通の表面スタイル。
 */
export const MENU_SURFACE_CLASS =
  'rounded-xl border border-[var(--th-border)] bg-[var(--th-surface)] py-1.5 shadow-xl'

export interface ContextMenuProps {
  x: number
  y: number
  ariaLabel: string
  menuRef: RefObject<HTMLDivElement | null>
  onClose: () => void
  children: ReactNode
  className?: string
}

/**
 * ポインタ座標起点で document.body 直下に Portal 描画される共通コンテキストメニュー。
 * 実寸を計測してビューポート内に収まるよう上下左右へ自動クランプする。
 * メニュー表示中は透明なフルスクリーンバックドロップで背後の操作を遮断する。
 */
export function ContextMenu({
  x,
  y,
  ariaLabel,
  menuRef,
  onClose,
  children,
  className = '',
}: ContextMenuProps) {
  const backdropRef = useRef<HTMLDivElement>(null)
  useBackdropScrollLock(backdropRef)

  const [position, setPosition] = useState<Point>(() =>
    clampMenuPosition(x, y, 160, 160, window.innerWidth, window.innerHeight),
  )

  useLayoutEffect(() => {
    const el = menuRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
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
  }, [x, y, menuRef, children])

  return createPortal(
    <>
      <div
        ref={backdropRef}
        aria-hidden="true"
        className="fixed inset-0 z-[70] touch-none select-none"
        onPointerDown={(e) => {
          e.stopPropagation()
        }}
        onMouseDown={(e) => {
          e.stopPropagation()
        }}
        onClick={(e) => {
          e.stopPropagation()
          onClose()
        }}
        onContextMenu={(e) => {
          e.preventDefault()
          e.stopPropagation()
          onClose()
        }}
      />
      <div
        ref={menuRef}
        role="menu"
        aria-label={ariaLabel}
        style={{
          left: position.x,
          top: position.y,
        }}
        className={`fixed z-[71] min-w-[168px] select-none ${MENU_SURFACE_CLASS} ${className}`.trim()}
      >
        {children}
      </div>
    </>,
    document.body,
  )
}

export interface MenuItemProps {
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void
  children: ReactNode
  icon?: ReactNode
  variant?: 'default' | 'danger' | 'warning'
  disabled?: boolean
  className?: string
}

/**
 * コンテキストメニューおよびアクションメニュー共通の項目ボタン。
 */
export function MenuItem({
  onClick,
  children,
  icon,
  variant = 'default',
  disabled = false,
  className = '',
}: MenuItemProps) {
  const variantClass =
    variant === 'danger'
      ? 'text-[var(--th-danger-text)] hover:bg-[var(--th-danger-soft)]'
      : variant === 'warning'
        ? 'text-[var(--th-warning)] hover:bg-[var(--th-warning)]/12'
        : 'text-[var(--th-text)] hover:bg-[var(--th-surface-hover)]'

  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] transition-colors disabled:opacity-45 ${variantClass} ${className}`.trim()}
    >
      {icon}
      {children}
    </button>
  )
}
